-- עולם המשחקים: דמות תלת-ממד שהילד בונה בעצמו
-- הבסיס (עור, שיער, עיניים, פה, צבעי בגדים) בחינם ונשמר ב-kids.avatar.look.
-- פריטים (כובעים, משקפיים, בגדים, על הגב, נעליים, חיות, רקעים) קונים בחנות.

alter table public.shop_items drop constraint if exists shop_items_category_check;
alter table public.shop_items add constraint shop_items_category_check
  check (category in ('hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg'));

create or replace function public.equip_item(k uuid, cat text, item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare av jsonb;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if cat not in ('hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg') then raise exception 'קטגוריה לא מוכרת'; end if;
  if item is not null and not exists (
    select 1 from public.kid_items ki join public.shop_items s on s.id = ki.item_id
     where ki.kid_id = k and ki.item_id = item and s.category = cat) then
    raise exception 'הפריט לא שלך';
  end if;
  update public.kids set avatar = case when item is null then avatar - cat else jsonb_set(avatar, array[cat], to_jsonb(item)) end
   where id = k returning avatar into av;
  return av;
end $$;

-- הבסיס של הדמות: רק מפתחות וערכים מוכרים (אותה רשימה כמו ב-src/avatar3d/look.js)
create or replace function public.set_avatar_look(k uuid, lk jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare av jsonb; allowed jsonb := '{
  "skin": ["#ffe0c7","#f5c9a0","#e8b07f","#c98b5a","#9c6640","#6b4428"],
  "hairColor": ["#2b1d14","#5a3a22","#a0652e","#e0b25a","#f4d98c","#c0392b","#e84393","#3a7bd5","#8e44ad","#ecf0f1"],
  "eyeColor": ["#3b2a1f","#3a7bd5","#2e8b57","#7d5ba6","#8c6d3f"],
  "shirt": ["#ff6b6b","#4dd0e1","#66bb6a","#ffa726","#ab47bc","#ec407a","#5c6bc0","#26a69a","#ffee58","#f5f5f5","#37474f"],
  "pants": ["#3949ab","#263238","#6d4c41","#00897b","#c62828","#8e24aa","#90a4ae"],
  "hair": ["short","spiky","long","ponytail","buns","curly","mohawk","bald"],
  "eyes": ["round","big","happy","sleepy"],
  "mouth": ["smile","grin","open","tongue"]
}'::jsonb; key text; clean jsonb := '{}'::jsonb;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if jsonb_typeof(lk) <> 'object' then raise exception 'דמות לא תקינה'; end if;
  for key in select jsonb_object_keys(lk) loop
    if not allowed ? key or not (allowed -> key) @> jsonb_build_array(lk -> key) then raise exception 'דמות לא תקינה: %', key; end if;
    clean := clean || jsonb_build_object(key, lk -> key);
  end loop;
  update public.kids set avatar = jsonb_set(avatar, '{look}', clean) where id = k returning avatar into av;
  return av;
end $$;

insert into public.shop_items (id, category, name, icon, style, price, sort) values
  ('party',        'hat',     'כובע מסיבה',       '🎉', null, 30, 5),
  ('beanie',       'hat',     'כובע צמר',         '🧶', null, 30, 6),
  ('bunnyears',    'hat',     'אוזני ארנב',       '🐇', null, 45, 7),
  ('cowboy',       'hat',     'כובע בוקרים',      '🤠', null, 60, 8),
  ('viking',       'hat',     'קסדת ויקינג',      '🪖', null, 100, 9),
  ('wizard',       'hat',     'כובע קוסם',        '🧙', null, 120, 10),
  ('round',        'glasses', 'משקפיים עגולים',   '👓', null, 25, 1),
  ('sun',          'glasses', 'משקפי שמש',        '🕶️', null, 40, 2),
  ('starglasses',  'glasses', 'משקפי כוכבים',     '🌟', null, 60, 3),
  ('heartglasses', 'glasses', 'משקפי לבבות',      '💖', null, 60, 4),
  ('hoodie',       'outfit',  'קפוצ׳ון',          '🧥', null, 50, 1),
  ('jersey',       'outfit',  'חולצת כדורגל',     '⚽', null, 50, 2),
  ('dress',        'outfit',  'שמלה',             '👗', null, 60, 3),
  ('tux',          'outfit',  'חליפה ופפיון',     '🤵', null, 90, 4),
  ('hero',         'outfit',  'חליפת גיבור על',   '🦸', null, 120, 5),
  ('astro',        'outfit',  'חליפת אסטרונאוט',  '👨‍🚀', null, 200, 6),
  ('backpack',     'back',    'תיק גב',           '🎒', null, 40, 1),
  ('cape',         'back',    'גלימה',            '🧣', null, 80, 2),
  ('wings',        'back',    'כנפי פיה',         '🧚', null, 150, 3),
  ('jetpack',      'back',    'תרמיל סילון',      '🚀', null, 250, 4),
  ('sneakers',     'shoes',   'נעלי ספורט',       '👟', null, 30, 1),
  ('boots',        'shoes',   'מגפיים',           '🥾', null, 40, 2),
  ('goldshoes',    'shoes',   'נעלי זהב',         '✨', null, 120, 3),
  ('bunny',        'pet',     'ארנב',             '🐰', null, 60, 5),
  ('penguin',      'pet',     'פינגווין',         '🐧', null, 80, 6)
on conflict (id) do nothing;

grant execute on function public.set_avatar_look(uuid, jsonb), public.equip_item(uuid, text, text) to authenticated;
revoke execute on function public.set_avatar_look(uuid, jsonb) from anon;
