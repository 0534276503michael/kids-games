-- עולם המשחקים: ערכת התחלה לכל ילד, כדי שהעולם לא יהיה ריק בהתחלה.
-- כל ילד (גם מי שכבר קיים וגם כל ילד חדש) מקבל בחינם: בית קטן עם חדר ילדים (מיטה, ארגז צעצועים, שטיח),
-- ובחצר נדנדה, ארגז חול, ספסל, עץ וערוגת פרחים, כבר מסודרים במקום.

create or replace function public._starter_layout() returns jsonb language sql immutable as $$
  select '{
    "yard": [
      {"i": "swing",   "x": 6,  "z": 1, "r": 0},
      {"i": "sandbox", "x": 9,  "z": 4, "r": 0},
      {"i": "bench",   "x": 5,  "z": 7, "r": 0},
      {"i": "tree",    "x": 12, "z": 2, "r": 0},
      {"i": "flowers", "x": 4,  "z": 5, "r": 0}
    ],
    "rooms": {
      "room-kids": [
        {"i": "bed",    "x": 0, "z": 0, "r": 0},
        {"i": "toybox", "x": 4, "z": 0, "r": 0},
        {"i": "rug",    "x": 2, "z": 3, "r": 0}
      ]
    }
  }'::jsonb
$$;

create or replace function public._grant_starter(k uuid) returns void
language plpgsql security definer set search_path = public as $$
declare fid uuid; lay jsonb;
begin
  select family_id into fid from public.kids where id = k;
  if fid is null then return; end if;
  insert into public.kid_items (kid_id, item_id, family_id)
  select k, s.id, fid from public.shop_items s
   where s.id in ('house', 'room-kids', 'bed', 'toybox', 'rug', 'swing', 'sandbox', 'bench', 'tree', 'flowers')
  on conflict do nothing;
  -- סידור התחלתי רק למי שעוד לא סידר כלום
  select layout into lay from public.kid_place where kid_id = k;
  if lay is null then
    insert into public.kid_place (kid_id, family_id, layout) values (k, fid, public._starter_layout());
  elsif coalesce(jsonb_array_length(lay -> 'yard'), 0) = 0 and (lay -> 'rooms' is null or lay -> 'rooms' = '{}'::jsonb) then
    update public.kid_place set layout = public._starter_layout(), updated_at = now() where kid_id = k;
  end if;
end $$;

create or replace function public._starter_on_new_kid() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public._grant_starter(new.id);
  return new;
exception when others then
  return new;   -- תקלה בערכה לעולם לא תמנע הוספת ילד
end $$;
drop trigger if exists kids_starter on public.kids;
create trigger kids_starter after insert on public.kids for each row execute function public._starter_on_new_kid();

-- כל הילדים שכבר קיימים
select public._grant_starter(id) from public.kids;

revoke execute on function public._grant_starter(uuid), public._starter_on_new_kid() from public, anon, authenticated;
