// אזור מפתח: רק למי שרשום ב-app_admins. מעבר בין סביבות, סטטיסטיקות, הודעה לכולם,
// הדלקה וכיבוי של משחקים, ניהול החנות ורשימת משפחות. כל שינוי עובר דרך פונקציה בשרת שבודקת שאתה מפתח.
import { $, show, ask, el, clean } from './core/ui.js';
import { beep } from './core/fx.js';
import { Cloud } from './cloud.js';
import { AppSettings, isTestEnv, PROD_URL, TEST_URL } from './app-settings.js';
import { GAMES } from './games/registry.js';

const LINKS = [
  ['▲ Vercel', 'https://vercel.com/michael-1855/kids-games/deployments'],
  ['⚡ Supabase', 'https://supabase.com/dashboard/project/xdcpmfvynyhzabhpjicz'],
  ['🐙 GitHub', 'https://github.com/0534276503michael/kids-games'],
  ['🔑 Google Cloud', 'https://console.cloud.google.com/auth/overview?project=kids-games-517316']
];
const CATS = [['hat', '🎩 כובע'], ['glasses', '👓 משקפיים'], ['outfit', '👕 בגד'], ['back', '🎒 על הגב'], ['shoes', '👟 נעליים'], ['pet', '🐾 חיה'], ['bg', '🖼️ רקע'], ['house', '🏠 בית וחדרים'], ['yard', '🌳 חצר'], ['furni', '🛋️ רהיט']];
const GAME_NAME = Object.fromEntries(GAMES.map(g => [g.id, `${g.icon} ${g.title}`]));
const sum = (id, text) => { const e = $('dsum-' + id); if (e) e.textContent = text; };
const fmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' });

export const DevUI = {
  back: null,

  async open(back){
    if (!Cloud.isAdmin) return;
    this.back = back;
    document.querySelectorAll('#s-dev details').forEach(d => d.open = false);
    show('s-dev');
    this.renderEnv(); this.renderAnn(); this.renderGames();
    await Promise.all([this.renderStats(), this.renderShop(), this.renderFamilies()]);
  },

  renderEnv(){
    const test = isTestEnv();
    $('dev-env').replaceChildren(
      el('h3', {}, test ? '🧪 אתה בגרסת הבדיקה' : '🌍 אתה באתר הראשי'),
      el('p', { style: { opacity: .8 } }, test ? 'שינויים כאן עוד לא אצל הילדים. מסד הנתונים משותף לשתי הסביבות.' : 'זו הגרסה שהילדים רואים. מסד הנתונים משותף לשתי הסביבות.'),
      el('div', { class: 'dev-links' },
        el('a', { href: PROD_URL, class: test ? '' : 'main' }, '🌍 אתר ראשי'),
        el('a', { href: TEST_URL, class: test ? 'main' : '' }, '🧪 גרסת בדיקה')),
      el('div', { class: 'dev-links' }, ...LINKS.map(([t, u]) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t))));
    sum('env', test ? '🧪 גרסת בדיקה' : '🌍 אתר ראשי');
  },

  async renderStats(){
    const box = $('dev-stats'); box.textContent = 'טוען…';
    const { data: s, error } = await Cloud.sb.rpc('admin_stats');
    if (error){ box.textContent = error.message; sum('stats', '⚠️ שגיאה'); return; }
    sum('stats', `${s.families} משפחות · ${s.kids} ילדים · ${s.plays_today} משחקים היום`);
    const stat = (n, label) => el('div', { class: 'dev-stat' }, el('b', {}, String(n)), label);
    const byGame = Object.entries(s.by_game_7d || {}).sort((a, b) => b[1] - a[1]);
    const items = Object.fromEntries(Cloud.items.map(i => [i.id, `${i.icon} ${i.name}`]));
    box.replaceChildren(
      el('div', { class: 'dev-stats' },
        stat(s.families, 'משפחות'), stat(s.parents, 'הורים'), stat(s.kids, 'ילדים'), stat(s.kid_devices, 'מכשירי ילדים'),
        stat(s.plays_today, 'משחקים היום'), stat(s.plays_7d, 'משחקים ב-7 ימים'), stat(s.active_families_7d, 'משפחות פעילות (7 ימים)'),
        stat(s.coins_earned, '🪙 נצברו'), stat(s.coins_spent, '🪙 הוצאו'), stat(s.purchases, 'קניות')),
      el('p', { style: { marginTop: '10px', textAlign: 'right' } }, '🎮 משחקים ב-7 ימים: ' + (byGame.length ? byGame.map(([g, n]) => `${GAME_NAME[g] || g} ${n}`).join(' · ') : 'עוד אין')),
      el('p', { style: { textAlign: 'right' } }, '🛒 הכי נקנים: ' + ((s.top_items || []).length ? s.top_items.map(t => `${items[t.id] || t.id} ${t.n}`).join(' · ') : 'עוד אין')));
  },

  renderAnn(){
    $('dev-ann').value = AppSettings.announcement.text || '';
    sum('ann', AppSettings.announcement.text ? '🟢 מפורסמת' : 'אין הודעה');
    $('dev-ann-save').onclick = async () => {
      const text = $('dev-ann').value.trim();
      if (!text){ $('dev-ann').focus(); return; }
      await this.setSetting('announcement', { text, at: new Date().toISOString() });
    };
    $('dev-ann-clear').onclick = async () => { $('dev-ann').value = ''; await this.setSetting('announcement', {}); };
  },
  async setSetting(key, value){
    const { error } = await Cloud.sb.rpc('set_app_setting', { k: key, v: value });
    if (error){ await ask({ title: 'לא נשמר', text: error.message }); return false; }
    beep(800); await AppSettings.load(Cloud.sb); this.renderGames(); this.renderAnn(); return true;
  },

  renderGames(){
    const box = $('dev-games'); box.innerHTML = '';
    GAMES.filter(g => !g.soon).forEach(g => {
      const cb = el('input', { type: 'checkbox' }); cb.checked = !AppSettings.isDisabled(g.id);
      cb.onchange = async () => {
        const set = new Set(AppSettings.disabled);
        cb.checked ? set.delete(g.id) : set.add(g.id);
        if (!await this.setSetting('games', { disabled: [...set] })) cb.checked = !cb.checked;
      };
      box.appendChild(el('div', { class: 'dev-row' },
        el('label', { class: 'switch grow' }, cb, `${g.icon} ${g.title}`),
        el('span', { style: { opacity: .8 } }, cb.checked ? 'פעיל' : 'כבוי')));
    });
    const live = GAMES.filter(g => !g.soon), off = live.filter(g => AppSettings.isDisabled(g.id)).length;
    sum('games', `${live.length - off} פעילים` + (off ? ` · ${off} כבויים` : ''));
    box.appendChild(el('p', { style: { opacity: .7, fontSize: '.95em' } }, 'משחקים שמסומנים "בקרוב" עוד לא קיימים, ולכן לא מופיעים כאן.'));
  },

  async renderShop(){
    const box = $('dev-shop'); box.textContent = 'טוען…';
    const { data, error } = await Cloud.sb.from('shop_items').select('id,category,name,icon,style,price,sort,active').order('category').order('sort');
    if (error){ box.textContent = error.message; return; }
    box.innerHTML = '';
    const row = (it, isNew) => {
      const id = el('input', { class: 'i-id', value: it.id || '', placeholder: 'id באנגלית', ...(isNew ? {} : { disabled: 'disabled' }) });
      const icon = el('input', { class: 'i-icon', value: it.icon || '', maxlength: '8' });
      const name = el('input', { class: 'i-name', value: it.name || '', maxlength: '30', placeholder: 'שם' });
      const price = el('input', { class: 'i-price', value: String(it.price ?? 50), inputmode: 'numeric' });
      const cat = el('select', {}, ...CATS.map(([v, t]) => { const o = el('option', { value: v }, t); if (v === (it.category || 'hat')) o.selected = true; return o; }));
      const style = el('input', { class: 'grow', value: it.style || '', placeholder: 'רקע (CSS) — רק לרקעים', style: { direction: 'ltr' } });
      const active = el('input', { type: 'checkbox' }); active.checked = it.active !== false;
      const save = el('button', {}, isNew ? '➕ הוספה' : '💾');
      save.onclick = async () => {
        save.disabled = true;
        const { error } = await Cloud.sb.rpc('admin_upsert_item', {
          item_id: id.value.trim(), cat: cat.value, item_name: name.value.trim(), item_icon: icon.value.trim(),
          item_style: style.value.trim(), item_price: parseInt(price.value, 10), item_sort: it.sort ?? 99, is_active: active.checked });
        save.disabled = false;
        if (error){ await ask({ title: 'לא נשמר', text: error.message }); return; }
        beep(800); await Cloud.load(); this.renderShop();
      };
      return el('div', { class: 'dev-row' }, id, icon, name, cat, el('span', {}, '🪙'), price,
        el('label', { class: 'switch' }, active, 'פעיל'), style, save);
    };
    const offItems = data.filter(i => i.active === false).length;
    sum('shop', `${data.length} פריטים` + (offItems ? ` · ${offItems} כבויים` : ''));
    // כל קטגוריה מקופלת בנפרד
    CATS.forEach(([c, title]) => {
      const list = data.filter(i => i.category === c);
      if (!list.length) return;
      box.appendChild(el('details', { class: 'dsub' }, el('summary', {}, `${title} (${list.length})`), ...list.map(it => row(it, false))));
    });
    data.filter(i => !CATS.some(([c]) => c === i.category)).forEach(it => box.appendChild(row(it, false)));
    box.appendChild(el('details', { class: 'dsub' }, el('summary', {}, '➕ פריט חדש'), row({ category: 'hat', price: 50, sort: 99, active: true }, true)));
  },

  async renderFamilies(){
    const box = $('dev-families'); box.textContent = 'טוען…';
    const { data, error } = await Cloud.sb.rpc('admin_families');
    if (error){ box.textContent = error.message; return; }
    box.innerHTML = '';
    sum('families', `${data.length} משפחות`);
    if (!data.length){ box.textContent = 'אין עדיין משפחות.'; return; }
    data.forEach(f => box.appendChild(el('div', { class: 'dev-row' },
      el('b', { class: 'grow' }, clean(f.name) + (f.id === Cloud.member?.family_id ? ' (שלך)' : '')),
      el('span', { style: { direction: 'ltr' } }, f.code),
      el('span', {}, `👨‍👩‍👧 ${f.parents} · 👧 ${f.kids} · 📱 ${f.kid_devices}`),
      el('span', {}, `⭐ ${f.points} · 🎮 ${f.plays}`),
      el('span', { style: { opacity: .8 } }, f.last_play ? 'אחרון: ' + fmt.format(new Date(f.last_play)) : 'עוד לא שיחקו'),
      el('span', { style: { opacity: .6, fontSize: '.9em' } }, 'נפתחה ' + fmt.format(new Date(f.created_at))))));
  },

  bind(){
    $('dev-back').onclick = () => { beep(500); this.back?.(); };
    $('dev-refresh').onclick = () => { beep(600); this.renderStats(); this.renderFamilies(); this.renderShop(); };
    const all = open => document.querySelectorAll('#s-dev details').forEach(d => d.open = open);
    $('dev-open-all').onclick = () => { beep(600); all(true); };
    $('dev-close-all').onclick = () => { beep(500); all(false); };
  }
};
