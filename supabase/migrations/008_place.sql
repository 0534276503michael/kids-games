-- עולם המשחקים: העולם האישי של כל ילד. חצר, בית שגדל בשלבים, חדרים, מתקנים ורהיטים.
--   shop_items.requires  פריט שצריך לקנות קודם (למשל חדר צריך בית)
--   kid_place            איפה כל דבר עומד: {"yard":[{i,x,z,r}], "rooms":{"room-kids":[{i,x,z,r}]}}

alter table public.shop_items add column if not exists requires text references public.shop_items;
alter table public.shop_items drop constraint if exists shop_items_category_check;
alter table public.shop_items add constraint shop_items_category_check
  check (category in ('hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg', 'house', 'yard', 'furni'));

create or replace function public.buy_item(k uuid, item text)
returns int language plpgsql security definer set search_path = public as $$
declare fid uuid; p int; nm text; bal int; req text; reqname text;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select family_id into fid from public.kids where id = k;
  select price, name, requires into p, nm, req from public.shop_items where id = item;
  if p is null then raise exception 'הפריט לא קיים'; end if;
  perform pg_advisory_xact_lock(hashtext(k::text));
  if exists (select 1 from public.kid_items where kid_id = k and item_id = item) then raise exception 'הפריט כבר שלך'; end if;
  if req is not null and not exists (select 1 from public.kid_items where kid_id = k and item_id = req) then
    select name into reqname from public.shop_items where id = req;
    raise exception 'צריך קודם לקנות: %', reqname;
  end if;
  select coalesce(sum(amount), 0) into bal from public.coin_ledger where kid_id = k;
  if bal < p then raise exception 'אין מספיק מטבעות (יש %, צריך %)', bal, p; end if;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, -p, 'purchase', nm);
  insert into public.kid_items (kid_id, item_id, family_id) values (k, item, fid);
  return bal - p;
end $$;

create table if not exists public.kid_place (
  kid_id uuid primary key references public.kids on delete cascade,
  family_id uuid not null references public.families on delete cascade,
  layout jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.kid_place enable row level security;
drop policy if exists "place: family reads" on public.kid_place;
create policy "place: family reads" on public.kid_place for select to authenticated using (family_id = public.my_family_id());
revoke all on public.kid_place from anon;
revoke insert, update, delete on public.kid_place from authenticated;
grant select on public.kid_place to authenticated;

-- שמירה: רק פריטים שהילד קנה, כל פריט פעם אחת, בתוך הגבולות
create or replace function public.save_place(k uuid, lay jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare fid uuid; e jsonb; room text; seen text[] := '{}'; n int;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select family_id into fid from public.kids where id = k;
  if jsonb_typeof(lay) <> 'object' then raise exception 'סידור לא תקין'; end if;
  if lay ? 'yard' then
    if jsonb_typeof(lay -> 'yard') <> 'array' or jsonb_array_length(lay -> 'yard') > 80 then raise exception 'סידור לא תקין'; end if;
    for e in select * from jsonb_array_elements(lay -> 'yard') loop
      if not public._place_ok(k, e, 'yard', 13) or (e ->> 'i') = any(seen) then raise exception 'סידור לא תקין: %', e ->> 'i'; end if;
      seen := seen || (e ->> 'i');
    end loop;
  end if;
  if lay ? 'rooms' then
    if jsonb_typeof(lay -> 'rooms') <> 'object' then raise exception 'סידור לא תקין'; end if;
    for room in select jsonb_object_keys(lay -> 'rooms') loop
      if not exists (select 1 from public.kid_items ki join public.shop_items s on s.id = ki.item_id
                     where ki.kid_id = k and ki.item_id = room and s.category = 'house' and room like 'room-%') then
        raise exception 'החדר לא שלך'; end if;
      if jsonb_typeof(lay -> 'rooms' -> room) <> 'array' or jsonb_array_length(lay -> 'rooms' -> room) > 40 then raise exception 'סידור לא תקין'; end if;
      for e in select * from jsonb_array_elements(lay -> 'rooms' -> room) loop
        if not public._place_ok(k, e, 'furni', 5) or (e ->> 'i') = any(seen) then raise exception 'סידור לא תקין: %', e ->> 'i'; end if;
        seen := seen || (e ->> 'i');
      end loop;
    end loop;
  end if;
  insert into public.kid_place (kid_id, family_id, layout, updated_at) values (k, fid, lay, now())
  on conflict (kid_id) do update set layout = excluded.layout, updated_at = now();
end $$;

create or replace function public._place_ok(k uuid, e jsonb, cat text, maxc int) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'x') <> 'number' or jsonb_typeof(e -> 'z') <> 'number' then return false; end if;
  if (e ->> 'x')::numeric not between 0 and maxc or (e ->> 'z')::numeric not between 0 and maxc
     or (e ->> 'x')::numeric % 1 <> 0 or (e ->> 'z')::numeric % 1 <> 0
     or coalesce((e ->> 'r')::numeric, 0) not in (0, 1, 2, 3) then return false; end if;
  return exists (select 1 from public.kid_items ki join public.shop_items s on s.id = ki.item_id
                 where ki.kid_id = k and ki.item_id = e ->> 'i' and s.category = cat);
end $$;

insert into public.shop_items (id, category, name, icon, style, price, sort, requires) values
  ('house',        'house', 'בית',              '🏠', null, 300, 1, null),
  ('room-kids',    'house', 'חדר ילדים',        '🧸', null, 150, 2, 'house'),
  ('room-living',  'house', 'סלון',             '🛋️', null, 200, 3, 'house'),
  ('room-kitchen', 'house', 'מטבח',             '🍳', null, 200, 4, 'house'),
  ('room-bath',    'house', 'אמבטיה',           '🛁', null, 150, 5, 'house'),
  ('balcony',      'house', 'מרפסת',            '🪟', null, 150, 6, 'house'),
  ('floor2',       'house', 'קומה שנייה',       '🏢', null, 400, 7, 'house'),
  ('room-game',    'house', 'חדר משחקים',       '🕹️', null, 300, 8, 'floor2'),
  ('flowers',      'yard',  'ערוגת פרחים',      '🌷', null, 15, 1, null),
  ('tree',         'yard',  'עץ',               '🌳', null, 30, 2, null),
  ('appletree',    'yard',  'עץ תפוחים',        '🍎', null, 50, 3, null),
  ('lamp',         'yard',  'פנס',              '💡', null, 30, 4, null),
  ('bench',        'yard',  'ספסל',             '🪑', null, 40, 5, null),
  ('snowman',      'yard',  'איש שלג',          '⛄', null, 40, 6, null),
  ('sandbox',      'yard',  'ארגז חול',         '🏖️', null, 60, 7, null),
  ('doghouse',     'yard',  'מלונה',            '🐕', null, 70, 8, null),
  ('swing',        'yard',  'נדנדה',            '🎡', null, 80, 9, null),
  ('seesaw',       'yard',  'נדנדת שקל',        '⚖️', null, 90, 10, null),
  ('tent',         'yard',  'אוהל',             '⛺', null, 90, 11, null),
  ('hoop',         'yard',  'סל כדורסל',        '🏀', null, 100, 12, null),
  ('slide',        'yard',  'מגלשה',            '🛝', null, 120, 13, null),
  ('trampoline',   'yard',  'טרמפולינה',        '🤸', null, 150, 14, null),
  ('carousel',     'yard',  'קרוסלה',           '🎠', null, 180, 15, null),
  ('fountain',     'yard',  'מזרקה',            '⛲', null, 200, 16, null),
  ('pool',         'yard',  'בריכה',            '🏊', null, 250, 17, null),
  ('plant',        'furni', 'עציץ',             '🪴', null, 20, 1, null),
  ('chair',        'furni', 'כיסא',             '🪑', null, 25, 2, null),
  ('rug',          'furni', 'שטיח',             '🌸', null, 30, 3, null),
  ('floorlamp',    'furni', 'מנורה',            '🕯️', null, 30, 4, null),
  ('beanbag',      'furni', 'פוף',              '🟣', null, 35, 5, null),
  ('toybox',       'furni', 'ארגז צעצועים',     '🪀', null, 40, 6, null),
  ('easel',        'furni', 'כן ציור',          '🎨', null, 45, 7, null),
  ('desk',         'furni', 'שולחן כתיבה',      '🖥️', null, 50, 8, null),
  ('bookshelf',    'furni', 'מדף ספרים',        '📚', null, 50, 9, null),
  ('table',        'furni', 'שולחן אוכל',       '🍽️', null, 50, 10, null),
  ('bed',          'furni', 'מיטה',             '🛏️', null, 60, 11, null),
  ('fridge',       'furni', 'מקרר',             '🧊', null, 70, 12, null),
  ('stove',        'furni', 'כיריים',           '🔥', null, 70, 13, null),
  ('sofa',         'furni', 'ספה',              '🛋️', null, 80, 14, null),
  ('bathtub',      'furni', 'אמבטיה',           '🛀', null, 80, 15, null),
  ('trainset',     'furni', 'רכבת צעצוע',       '🚂', null, 90, 16, null),
  ('tv',           'furni', 'טלוויזיה',         '📺', null, 120, 17, null),
  ('aquarium',     'furni', 'אקווריום',         '🐠', null, 120, 18, null),
  ('console',      'furni', 'קונסולת משחקים',   '🎮', null, 150, 19, null),
  ('piano',        'furni', 'פסנתר',            '🎹', null, 200, 20, null)
on conflict (id) do nothing;

grant execute on function public.save_place(uuid, jsonb), public.buy_item(uuid, text) to authenticated;
revoke execute on function public.save_place(uuid, jsonb) from anon;
revoke execute on function public._place_ok(uuid, jsonb, text, int) from public, anon, authenticated;
