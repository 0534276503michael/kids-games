-- עולם המשחקים: מצפן לספינה. מוצר בסוכנות הרכב (קטגוריה חדשה: ציוד), 400 מטבעות
alter table public.shop_items drop constraint if exists shop_items_category_check;
alter table public.shop_items add constraint shop_items_category_check
  check (category in ('hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg', 'house', 'yard', 'furni', 'car', 'tool'));

insert into public.shop_items (id, category, name, icon, style, price, sort) values
  ('compass', 'tool', 'מצפן לספינה', '🧭', null, 400, 1)
on conflict (id) do nothing;
