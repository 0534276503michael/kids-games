// המסכים של חשבון משפחה: בית (בוחרים ילד), אזור אישי, חנות, אזור הורים, כניסת ילד ממכשיר משלו.
import { $, COLORS, MAXP, clean, show, ask, askForm, el, onBack, updateBack } from './core/ui.js';
import { beep, fanfare } from './core/fx.js';
import { Cloud } from './cloud.js';
import { World } from './world.js';
import { avatar, avatarStage } from './avatar.js';
import { BUILDER, lookOf, wornOf } from './avatar3d/look.js';
import { PlaceUI } from './place/place-ui.js';
import { CityUI } from './city/city-ui.js';
import { DevUI } from './dev-ui.js';
import { isTestEnv, PROD_URL, TEST_URL } from './app-settings.js';
import { PlayTime, showTimeout, fmtLeft } from './playtime.js';
import { taskCard, taskGames } from './tasks.js';

const MODE_LABEL = { build: '🔨 בנה מבוך', solve: '🏃 פתר מבוך שבנו לו', ready: '🗺️ מבוך מוכן', bonus: '⚡ בונוס מהירות', play: '🎮 שיחק', adjust: '✏️ עריכת הורים' };
const COIN_LABEL = { purchase: '🛒 קנה', parent: '✏️ עריכת מטבעות', daily: '🎁 מתנה יומית' };
// הארון: הדמות (בחינם), מה שלובשים, ומה שקונים לעולם (נשמר במחסן או בחניה)
const CATS = [['look', '🎨 הדמות שלי'], ['hat', '🎩 כובעים'], ['glasses', '👓 משקפיים'], ['outfit', '👕 בגדים'], ['back', '🎒 על הגב'], ['shoes', '👟 נעליים'], ['pet', '🐾 חיות'], ['bg', '🖼️ רקעים'],
  ['house', '🏠 בית'], ['yard', '🌳 חצר'], ['furni', '🛋️ רהיטים'], ['car', '🚗 רכבים']];
const WEAR = ['hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg'];
const GNAME = { maze: '🧩 מבוכים', reading: '📖 קריאה', skyroads: '🚀 כבישי החלל', memory: '🃏 זיכרון' };
const isPin = v => /^[0-9]{4,8}$/.test(v);
// מה מצב הזמן, במילים
function timeText(st, kid = false){
  if (!st) return '';
  if (st.blocked) return st.reason === 'daily' ? '🌙 נגמר זמן המשחק להיום.' : `🧃 בהפסקה עד ${new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit' }).format(new Date(st.wait_until))}.`;
  const parts = [];
  if (st.daily_left !== null && st.daily_left !== undefined) parts.push(`${fmtLeft(st.daily_left)} להיום`);
  if (st.session_left !== null && st.session_left !== undefined) parts.push(`${fmtLeft(st.session_left)} עד ההפסקה`);
  return parts.length ? (kid ? '⏳ נשארו לך ' : '⏳ נשארו ') + parts.join(' · ') : '';
}

export const FamilyUI = {
  current: null,        // המסך הנוכחי, כדי לרענן אותו כשמגיעים נתונים
  kidId: null,          // הילד שבאזור האישי
  together: null,       // בחירת ילדים למשחק משותף
  newColor: COLORS[0],

  // ---------- כניסה ----------
  ready(fresh){
    if (Cloud.isKidDevice) return this.openWorld(Cloud.member.kid_id);
    if (!Cloud.member.has_parent_pin){ this.showParent(); this.firstPin(); return; }
    if (fresh) this.showParent(); else this.showHome();
  },
  refresh(){
    if (this.current === 'home') this.renderHome();
    else if (this.current === 'parent') this.renderParent();
    else if (this.current === 'kid') this.renderKid();
    else if (this.current === 'shop') this.renderShop();
    else if (this.current === 'place') PlaceUI.render();
    else if (this.current === 'pkid') this.renderPKid(false);
    World.refresh();
  },

  async firstPin(){
    const v = await askForm({ title: '🔒 קוד הורים', ok: 'שמירה',
      text: 'בחרו קוד של 4 ספרות. עם הקוד הזה נכנסים לאזור ההורים, כדי שהילדים לא יוכלו לשנות לעצמם נקודות ומטבעות.',
      fields: [{ key: 'a', label: 'קוד', type: 'pin', max: 8 }, { key: 'b', label: 'שוב, לאימות', type: 'pin', max: 8 }],
      validate: async v => !isPin(v.a) ? 'הקוד הוא 4 עד 8 ספרות' : v.a !== v.b ? 'שני הקודים לא זהים' : await Cloud.setPin(v.a) });
    if (!v && !Cloud.member.has_parent_pin) setTimeout(() => this.firstPin(), 300);
  },

  // ---------- בית: בוחרים ילד ----------
  showHome(){ this.current = 'home'; this.together = null; this.renderHome(); show('s-home'); },
  renderHome(){
    $('home-title').textContent = `🏠 ${Cloud.member.family_name}`;
    // רק למפתח: מעבר מהיר בין האתר הראשי לגרסת הבדיקה
    const env = $('btn-env'); env.hidden = !Cloud.isAdmin;
    if (Cloud.isAdmin){ const test = isTestEnv(); env.textContent = test ? '🏠 לאתר הראשי' : '🧪 לגרסת הבדיקה'; env.onclick = () => { beep(600); location.href = test ? PROD_URL : TEST_URL; }; }
    const box = $('home-kids'); box.innerHTML = '';
    const tog = this.together;
    $('home-sub').textContent = tog ? 'מי משחק? בוחרים ילד אחד או כמה (כל ילד עם הסיסמה שלו), ואז "למשחקים"' : 'מי משחק? לחצו על התמונה שלכם';
    Cloud.kids.forEach(k => {
      const sel = tog && tog.has(k.id);
      const t = el('button', { class: 'kidtile' + (sel ? ' sel' : '') + (tog && !sel ? ' dim' : '') },
        avatar(k, Cloud.items, 96, { lock: !sel && k.has_password }),
        el('div', { class: 'kn', style: { color: k.color } }, k.name),
        el('div', {}, `⭐ ${k.total}  ·  🪙 ${k.coins || 0}`));
      t.onclick = () => tog ? this.toggleTogether(k) : this.enterKid(k);
      box.appendChild(t);
    });
    $('home-empty').textContent = Cloud.kids.length ? '' : 'עוד אין ילדים. ההורים מוסיפים ילדים באזור ההורים 🔒';
    $('btn-together').textContent = tog ? (tog.size ? `🎮 למשחקים (${tog.size})` : 'ביטול') : '🎮 משחקים';
  },
  async toggleTogether(k){
    if (this.together.has(k.id)){ this.together.delete(k.id); beep(500); return this.renderHome(); }
    if (this.together.size >= MAXP){ beep(150, .1, 'sawtooth'); return; }
    beep(600);
    // במשחק משותף כל ילד מצטרף עם הסיסמה שלו (אם ההורים קבעו לו סיסמה)
    if (k.has_password){
      const ok = await ask({ title: `${k.name}, מצטרף/ת למשחק? 🎮`, text: 'הקלידו את הסיסמה שלכם', input: '', type: 'password', ok: 'הצטרפות',
        validate: v => Cloud.checkKidPassword(k, v) });
      if (ok === null || !this.together) return;
    }
    const stop = await PlayTime.blocked([k.id]);
    if (stop){ await ask({ title: `⏳ ${k.name} לא יכול/ה להצטרף עכשיו`, text: timeText(stop.status) }); return; }
    if (!this.together) return;
    this.together.add(k.id); beep(800); this.renderHome();
  },
  // מהעולם או מהמשחקים: "להוסיף ילד" פותח את הבחירה עם מי שכבר משחק
  addPlayers(ids){ this.current = 'home'; this.together = new Set(ids); this.renderHome(); show('s-home'); },
  togetherBtn(){
    beep(600);
    if (!this.together){ this.together = new Set(); return this.renderHome(); }
    if (!this.together.size){ this.together = null; return this.renderHome(); }
    const players = Cloud.kids.filter(k => this.together.has(k.id)).map(k => ({ id: k.id, name: k.name, color: k.color, score: 0 }));
    this.together = null; this.current = 'world';
    World.open(players, { cloud: true, onBack: () => this.showHome(), backLabel: '🏠 מי משחק' });
  },
  async enterKid(k){
    beep(600);
    if (k.has_password){
      const ok = await ask({ title: `שלום ${k.name}! 👋`, text: 'מה הסיסמה שלך?', input: '', type: 'password', ok: 'כניסה',
        validate: v => Cloud.checkKidPassword(k, v) });
      if (ok === null) return;
    }
    this.openWorld(k.id);
  },

  // ---------- העולם: הבית של הילד ----------
  // אחרי הסיסמה נכנסים ישר לחצר. משם: 👕 הארון, 🎮 משחקים, 👤 הדף שלי
  async openWorld(id){
    const k = Cloud.kid(id); if (!k) return;
    this.kidId = id;
    // ההגבלה של ההורים חלה גם על שוטטות בעולם
    const stop = await PlayTime.blocked([id]);
    if (stop) return showTimeout(k, stop.status, () => this.outOfWorld(id));
    this.current = 'place';
    PlayTime.enterWorld(id, (kid, st) => { PlaceUI.shutdown(); showTimeout(kid, st, () => this.outOfWorld(id)); });
    PlaceUI.nav = {
      wardrobe: () => { PlayTime.leaveWorld(); this.showShop('look'); },
      games: () => { PlayTime.leaveWorld(); this.openGames(id); },
      me: () => { PlayTime.leaveWorld(); this.showKid(id); }
    };
    PlaceUI.open(id, null, () => { PlayTime.leaveWorld(); this.outOfWorld(id); });
  },
  // יציאה מהעולם: במכשיר המשפחתי חוזרים לבחירת ילד, במכשיר של ילד לדף שלו
  outOfWorld(id){ if (Cloud.isKidDevice) this.showKid(id); else this.showHome(); },
  // המשחקים של ילד אחד; משם אפשר להוסיף אחים למשחק משותף
  async openGames(id){
    const k = Cloud.kid(id); if (!k) return;
    const stop = await PlayTime.blocked([k.id]);
    if (stop) return showTimeout(k, stop.status, () => this.outOfWorld(id));
    this.current = 'world';
    World.open([{ id: k.id, name: k.name, color: k.color, score: 0 }], { cloud: true, onBack: () => this.openWorld(id), backLabel: '🌍 חזרה לעולם' });
  },
  async toParent(){
    beep(500);
    const ok = await ask({ title: '🔒 אזור הורים', text: 'הקלידו את קוד ההורים', input: '', type: 'pin', ok: 'כניסה',
      validate: v => Cloud.verifyPin(v) });
    if (ok !== null) this.showParent();
  },

  // ---------- האזור האישי ----------
  showKid(id){ this.kidId = id; this.current = 'kid'; this.renderKid(); show('s-kid'); },
  renderKid(){
    const k = Cloud.kid(this.kidId);
    if (!k){ if (Cloud.isKidDevice) return; return this.showHome(); }
    avatarStage($('kid-stage'), k, Cloud.items);
    // רצף ימים ואתגר היום
    const dy = Cloud.daily[k.id];
    $('kid-daily').replaceChildren(...(dy ? [
      el('span', { class: 'stat' }, dy.streak > 1 ? `🔥 ${dy.streak} ימים ברצף` : dy.played_today ? '🔥 שיחקת היום!' : '🔥 שחקו היום כדי להתחיל רצף'),
      el('span', { class: 'stat' + (dy.daily_done ? ' ok' : '') }, dy.daily_done ? '🎯 אתגר היום הושלם! +5 🪙' : `🎯 אתגר היום: לשחק ב-2 משחקים שונים (${Math.min(dy.games_today, 2)}/2) · +5 🪙`)] : []));
    $('kid-name').textContent = k.name; $('kid-name').style.color = k.color;
    $('kid-stats').replaceChildren(el('span', { class: 'stat' }, `⭐ ${k.total} נקודות`), el('span', { class: 'stat coin' }, `🪙 ${k.coins || 0} מטבעות`));
    const card = (icon, title, desc, fn, cls = '') => el('button', { class: 'game' + cls, onclick: () => { beep(700); fn(); } },
      el('div', { class: 'gi' }, icon), el('div', { class: 'gt' }, title), el('div', { class: 'gd' }, desc));
    $('kid-menu').replaceChildren(
      card('🌍', 'לעולם', 'החצר, הבית, הכפר והעיר.', () => this.openWorld(k.id), ' main'),
      card('👕', 'הארון שלי', 'הדמות, בגדים, חיות ודברים לעולם.', () => this.showShop('look')),
      card('🎮', 'משחקים', 'כל המשחקים, גם ביחד עם אחים. כל 10 נקודות = מטבע.', () => this.openGames(k.id)),
      card('📜', 'מה עשיתי', 'כל המשחקים, הנקודות והקניות שלך.', () => this.history(k.id, () => this.showKid(k.id))));
    // משימות מההורים: קודם הפתוחות
    const tasks = Cloud.tasksOf(k.id).slice().sort((a, b) => a.done - b.done);
    $('kid-tasks').replaceChildren(...(tasks.length ? [el('h3', {}, '📋 המשימות שלי'), ...tasks.map(t => taskCard(t))] : []));
    // כמה זמן משחק נשאר
    $('kid-time').textContent = '';
    if (Cloud.hasLimits(k.id)) Cloud.playStatus(k.id).then(st => { if (st && this.kidId === k.id) $('kid-time').textContent = timeText(st, true); });
    // "חזרה" מהדף שלי = חזרה לעולם. במכשיר של ילד יש כאן גם התנתקות
    $('kid-back').onclick = () => { beep(500); this.openWorld(k.id); };
    $('kid-logout').hidden = !Cloud.isKidDevice;
    $('kid-logout').onclick = async () => {
      beep(500);
      const ok = await ask({ title: 'להתנתק?', text: 'כדי להיכנס שוב תצטרכו את קוד המשפחה והסיסמה.', ok: 'התנתקות' });
      if (ok){ await Cloud.signOut(); show('s-login'); }
    };
    updateBack();
  },

  // ---------- חנות ----------
  shopTab: 'hat', tryOn: null,
  showShop(tab){
    const k = Cloud.kid(this.kidId); if (!k) return;
    this.shopTab = tab || this.shopTab; this.tryOn = null; this.draft = lookOf(k); this.shopMsg = ''; this.current = 'shop'; this.renderShop(); show('s-shop');
  },
  renderShop(){
    const k = Cloud.kid(this.kidId); if (!k) return;
    if (this.shopTab === 'look') return this.renderBuilder();
    $('shop-parts').hidden = true; $('shop-items').hidden = false;
    // מדידה: הדמות בתלת-ממד לובשת את הפריט לפני שקונים
    const t = this.tryOn && Cloud.items.find(i => i.id === this.tryOn);
    const worn = { ...wornOf(k) }; if (t) worn[t.category] = t.id;
    // פריט על הגב: מסובבים את הדמות כדי שיראו אותו
    avatarStage($('shop-stage'), k, Cloud.items, { look: lookOf(k), worn }, t ? (t.category === 'back' ? Math.PI * .8 : 0) : null);
    $('shop-try').replaceChildren(t ? el('span', { class: 'try-tag' }, `👀 מודדים: ${t.name}`) : '');
    this.shopHead(k);
    const box = $('shop-items'); box.innerHTML = '';
    const wear = WEAR.includes(this.shopTab);
    $('shop-note').textContent = this.shopMsg || (wear ? 'לחצו על פריט כדי למדוד אותו על הדמות' : this.shopTab === 'car' ? 'רכב שקונים מחכה בחניה ליד הבית' : 'מה שקונים מחכה במחסן בעולם שלך (🛠️ לסדר)');
    const o = new Set(Cloud.items.filter(i => Cloud.owns(k.id, i.id)).map(i => i.id));
    Cloud.items.filter(i => i.category === this.shopTab && (i.active !== false || o.has(i.id))).forEach(i => {
      const mine = o.has(i.id), on = wear && k.avatar?.[i.category] === i.id;
      const need = !mine && i.requires && !o.has(i.requires) ? Cloud.items.find(x => x.id === i.requires) : null;
      let btn;
      if (!wear){
        btn = mine ? el('div', { class: 'pl-own' }, i.category === 'car' ? '✔️ בחניה' : '✔️ שלי')
          : need ? el('div', { class: 'miss' }, `צריך קודם: ${need.icon} ${need.name}`)
          : el('button', { disabled: (k.coins || 0) < i.price ? 'disabled' : null, onclick: e => { e.stopPropagation(); this.buy(k, i); } }, `🪙 ${i.price}`);
      }
      else if (on) btn = el('button', { class: 'ghost', onclick: e => { e.stopPropagation(); this.equip(k, i.category, null); } }, '✔️ לבוש · להוריד');
      else if (mine) btn = el('button', { onclick: e => { e.stopPropagation(); this.equip(k, i.category, i.id); } }, 'ללבוש');
      else btn = el('button', { disabled: (k.coins || 0) < i.price ? 'disabled' : null, onclick: e => { e.stopPropagation(); this.buy(k, i); } }, `🪙 ${i.price}`);
      const missing = !mine && !need && (k.coins || 0) < i.price ? i.price - (k.coins || 0) : 0;
      box.appendChild(el('div', { class: 'item' + (on || (!wear && mine) ? ' on' : '') + (this.tryOn === i.id ? ' trying' : ''),
          onclick: () => { if (on || !wear) return; beep(650); this.tryOn = this.tryOn === i.id ? null : i.id; this.renderShop(); } },
        el('div', { class: 'ii', style: i.style ? { background: i.style } : {} }, i.icon),
        el('div', { class: 'in' }, i.name), btn,
        missing ? el('div', { class: 'miss' }, `חסרים לך ${missing} 🪙`) : null));
    });
  },

  // כותרת הארון: מטבעות ולשוניות
  shopHead(k){
    $('shop-coins').textContent = `🪙 ${k.coins || 0}`;
    $('shop-tabs').replaceChildren(...CATS.map(([c, label]) => el('button', { class: 'opt tab' + (c === this.shopTab ? ' sel' : ''),
      onclick: () => { beep(600); this.shopTab = c; this.tryOn = null; this.shopMsg = ''; this.renderShop(); } }, label)));
  },

  // ---------- הדמות שלי (בחינם): לשונית ראשונה בארון ----------
  draft: null, saveT: null,
  renderBuilder(){
    const k = Cloud.kid(this.kidId); if (!k) return;
    this.draft ||= lookOf(k);
    avatarStage($('shop-stage'), k, Cloud.items, { look: this.draft, worn: wornOf(k) });
    $('shop-try').replaceChildren();
    this.shopHead(k);
    $('shop-items').hidden = true; $('shop-parts').hidden = false;
    $('shop-note').textContent = this.shopMsg || 'גררו את הדמות כדי לסובב אותה, ולחצו עליה כדי שתנפנף 👋 · הכול כאן בחינם';
    $('shop-parts').replaceChildren(...BUILDER.map(([key, title, kind, opts]) => el('div', { class: 'bd-part' },
      el('div', { class: 'bd-title' }, title),
      el('div', { class: 'bd-opts' }, ...(kind === 'color'
        ? opts.map(c => el('button', { class: 'cdot' + (this.draft[key] === c ? ' sel' : ''), style: { background: c }, 'aria-label': title, onclick: () => this.pick(key, c) }))
        : opts.map(([v, label]) => el('button', { class: 'opt' + (this.draft[key] === v ? ' sel' : ''), onclick: () => this.pick(key, v) }, label)))))));
  },
  pick(key, v){
    beep(650); this.draft = { ...this.draft, [key]: v }; this.renderBuilder();
    // שומרים לבד, רגע אחרי הבחירה האחרונה
    clearTimeout(this.saveT); this.shopMsg = '…'; $('shop-note').textContent = '…';
    const k = Cloud.kid(this.kidId), look = this.draft;
    this.saveT = setTimeout(async () => {
      const err = await Cloud.setLook(k, look);
      this.shopMsg = err ? '⚠️ לא נשמר: ' + err : '✔️ נשמר';
      if (this.current === 'shop' && this.shopTab === 'look') $('shop-note').textContent = this.shopMsg;
    }, 700);
  },
  async buy(k, item){
    const ok = await ask({ title: `לקנות ${item.icon} ${item.name}?`, text: `זה עולה 🪙 ${item.price}. יישארו לך 🪙 ${(k.coins || 0) - item.price}.`, ok: 'קנייה!' });
    if (!ok) return;
    this.tryOn = null;
    const err = await Cloud.buy(k, item);
    if (err){ await ask({ title: 'הקנייה לא הצליחה', text: err }); return; }
    fanfare();
    if (WEAR.includes(item.category)) await Cloud.equip(k, item.category, item.id);
    else this.shopMsg = item.category === 'car' ? `🚗 ה${item.name} מחכה לך בחניה ליד הבית!` : item.category === 'house' ? `${item.icon} ${item.name} מוכן! תראו בעולם` : `📦 ${item.icon} ${item.name} מחכה במחסן בעולם שלך (🛠️ לסדר)`;
    this.renderShop();
  },
  async equip(k, cat, id){
    beep(700);
    const err = await Cloud.equip(k, cat, id);
    if (err) await ask({ title: 'לא הצלחנו', text: err });
    this.renderShop();
  },

  // ---------- אזור הורים ----------
  showParent(){ this.current = 'parent'; this.renderParent(); const em = document.getElementById('acct-email'); if (em) em.textContent = Cloud.user?.email ? `👤 ${Cloud.user.email}` : ''; show('s-parent'); },
  renderParent(){
    $('par-title').textContent = `👨‍👩‍👧 ${Cloud.member.family_name} · הורים`;
    $('par-code').textContent = Cloud.member.family_code || '';
    this.renderFriends(); Cloud.loadFriends().then(() => { if (this.current === 'parent') this.renderFriends(); });
    $('btn-dev').hidden = !Cloud.isAdmin;
    const box = $('par-kids'); box.innerHTML = '';
    Cloud.kids.forEach(k => {
      const open = Cloud.tasksOf(k.id).filter(t => !t.done).length, lim = Cloud.limits[k.id];
      const limTxt = lim && (lim.daily_minutes || lim.session_minutes)
        ? '⏳ ' + [lim.daily_minutes && `${lim.daily_minutes} דק׳ ביום`, lim.session_minutes && `${lim.session_minutes} ברצף`].filter(Boolean).join(' · ') : '⏳ בלי הגבלה';
      box.appendChild(el('button', { class: 'pkid', onclick: () => { beep(600); this.showPKid(k.id); } },
        el('div', { class: 'top' }, avatar(k, Cloud.items, 64),
          el('div', { class: 'grow' }, el('div', { class: 'nm', style: { color: k.color } }, k.name),
            el('div', {}, `⭐ ${k.total} · 🪙 ${k.coins || 0} · 🎮 ${k.games}`),
            el('div', { class: 'pk-meta' }, `${k.has_password ? '🔑' : '🔓'} · 📋 ${open ? open + ' משימות פתוחות' : 'אין משימות'} · ${limTxt}`)),
          el('span', { class: 'chev' }, '‹'))));
    });
    const used = new Set(Cloud.kids.map(k => k.color));
    if (used.has(this.newColor)) this.newColor = COLORS.find(c => !used.has(c)) || COLORS[Cloud.kids.length % COLORS.length];
    $('color-pick').replaceChildren(...COLORS.map(c => el('button', { class: 'cdot' + (c === this.newColor ? ' sel' : ''), style: { background: c }, 'aria-label': 'צבע',
      onclick: () => { this.newColor = c; this.renderParent(); } })));
    this.renderWeek();
    const q = Cloud.queue().length;
    $('sync-note').textContent = q ? `⏳ ${q} תוצאות ממתינות לסנכרון, יישלחו כשיהיה אינטרנט` : '';
  },
  // ---------- הורים: הכרטיס של ילד ----------
  pkId: null,
  showPKid(id){ this.pkId = id; this.current = 'pkid'; this.renderPKid(true); show('s-pkid'); },
  renderPKid(fresh){
    const k = Cloud.kid(this.pkId); if (!k) return this.showParent();
    $('pk-title').textContent = `👧 ${k.name}`;
    $('pk-head').replaceChildren(avatar(k, Cloud.items, 72), el('div', {},
      el('div', { class: 'nm', style: { color: k.color } }, k.name),
      el('div', {}, `⭐ ${k.total} נקודות · 🪙 ${k.coins || 0} מטבעות · 🎮 ${k.games} משחקים`),
      el('div', { style: { opacity: .8 } }, k.has_password ? '🔑 יש סיסמה' : '🔓 בלי סיסמה')));
    // משימות
    const tasks = Cloud.tasksOf(k.id);
    $('pk-sum-tasks').textContent = tasks.length ? `${tasks.filter(t => !t.done).length} פתוחות · ${tasks.filter(t => t.done).length} הושלמו` : 'אין';
    $('pk-tasks').replaceChildren(...(tasks.length ? tasks.map(t => taskCard(t, el('button', { class: 'ghost xbtn', 'aria-label': 'מחיקה', onclick: () => this.delTask(t) }, '✕')))
      : [el('p', { style: { opacity: .75 } }, 'עוד אין משימות. משימה שהושלמה נותנת לילד את הפרס אוטומטית.')]));
    if (fresh){
      $('tk-game').replaceChildren(...taskGames().map(([v, t]) => el('option', { value: v }, t)));
      $('tk-err').textContent = $('lim-err').textContent = '';
      const l = Cloud.limits[k.id] || {};
      $('lim-daily').value = l.daily_minutes || ''; $('lim-sess').value = l.session_minutes || ''; $('lim-break').value = l.break_minutes || '';
    }
    const l = Cloud.limits[k.id];
    $('pk-sum-time').textContent = Cloud.hasLimits(k.id) ? [l.daily_minutes && `${l.daily_minutes} דק׳ ביום`, l.session_minutes && `${l.session_minutes} ברצף, הפסקה ${l.break_minutes}`].filter(Boolean).join(' · ') : 'בלי הגבלה';
    $('pk-time-now').textContent = '';
    if (Cloud.hasLimits(k.id)) Cloud.playStatus(k.id).then(st => { if (st && this.pkId === k.id) $('pk-time-now').textContent = `היום שיחק/ה ${fmtLeft(st.used_today)}. ` + timeText(st); });
  },
  async addTask(){
    const k = Cloud.kid(this.pkId); if (!k) return;
    const target = parseInt($('tk-target').value, 10), reward = $('tk-reward').value.trim() === '' ? 0 : parseInt($('tk-reward').value, 10);
    if (!(target >= 1 && target <= 10000)){ $('tk-err').textContent = 'כמה פעמים / נקודות: מספר בין 1 ל-10000'; return; }
    if (!(reward >= 0 && reward <= 500)){ $('tk-err').textContent = 'הפרס: בין 0 ל-500 מטבעות'; return; }
    $('tk-add').disabled = true;
    const err = await Cloud.addTask(k, { game: $('tk-game').value, goal: $('tk-goal').value, target, reward, repeat: $('tk-repeat').value, note: clean($('tk-note').value) });
    $('tk-add').disabled = false;
    $('tk-err').textContent = err || '';
    if (!err){ beep(800); $('tk-note').value = ''; this.renderPKid(false); }
  },
  async delTask(t){
    const ok = await ask({ title: 'למחוק את המשימה?', text: 'פרסים שכבר התקבלו נשארים אצל הילד.', ok: 'מחיקה' });
    if (!ok) return;
    const err = await Cloud.deleteTask(t.id);
    if (err) await ask({ title: 'לא נמחקה', text: err });
    this.renderPKid(false);
  },
  async saveLimits(){
    const k = Cloud.kid(this.pkId); if (!k) return;
    const num = (id, max) => { const v = $(id).value.trim(); if (v === '') return null; const n = parseInt(v, 10); return n >= 1 && n <= max ? n : NaN; };
    const daily = num('lim-daily', 1440), sess = num('lim-sess', 600), brk = num('lim-break', 1440);
    if ([daily, sess, brk].some(Number.isNaN)){ $('lim-err').textContent = 'רק מספרים שלמים של דקות (או ריק = בלי הגבלה)'; return; }
    if (sess && !brk){ $('lim-err').textContent = 'כשמגבילים דקות ברצף, צריך לקבוע גם כמה דקות הפסקה'; return; }
    $('lim-save').disabled = true;
    const err = await Cloud.setLimits(k, daily, sess, sess ? brk : null);
    $('lim-save').disabled = false;
    $('lim-err').textContent = err || '';
    if (!err){ beep(800); this.renderPKid(false); }
  },
  async giftTime(){
    const k = Cloud.kid(this.pkId); if (!k) return;
    const r = await Cloud.giveTime(k, 15);
    if (r.error){ $('lim-err').textContent = r.error; return; }
    beep(800); $('lim-err').textContent = ''; this.renderPKid(false);
  },

  // ---------- סיכום שבועי ----------
  weekAt: 0, weekData: null,
  async renderWeek(){
    const box = $('par-week');
    if (Date.now() - this.weekAt > 60000){
      this.weekAt = Date.now();
      const r = await Cloud.week();
      if (r.error){ box.textContent = 'הסיכום יופיע כשיהיה חיבור.'; return; }
      this.weekData = r.data;
    }
    const W = this.weekData || {};
    const hm = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} שעות` : `${m} דק׳`; };
    const dn = new Intl.DateTimeFormat('he-IL', { weekday: 'narrow' });
    let total = 0;
    box.replaceChildren(...Cloud.kids.map(k => {
      const w = W[k.id]; if (!w) return '';
      const secs = w.days.reduce((a, d) => a + d.seconds, 0), plays = w.days.reduce((a, d) => a + d.plays, 0), pts = w.days.reduce((a, d) => a + d.points, 0);
      total += plays;
      const fav = Object.entries(w.games || {}).sort((a, b) => b[1] - a[1])[0];
      const useTime = w.days.some(d => d.seconds), val = d => useTime ? d.seconds : d.plays, max = Math.max(1, ...w.days.map(val));
      return el('div', { class: 'wk' },
        el('div', { class: 'wk-head' }, el('b', { style: { color: k.color } }, k.name),
          el('span', {}, [useTime && `⏱️ ${hm(secs)}`, `🎮 ${plays} משחקים`, `⭐ ${pts}`, w.tasks_done && `✅ ${w.tasks_done} משימות`].filter(Boolean).join(' · '))),
        fav ? el('div', { class: 'wk-fav' }, `הכי אהב/ה: ${GNAME[fav[0]] || fav[0]} (${fav[1]})`) : null,
        el('div', { class: 'wk-bars', title: useTime ? 'דקות משחק בכל יום' : 'משחקים בכל יום' }, ...w.days.map(d => el('div', { class: 'wk-day' },
          el('i', { style: { height: Math.round(100 * val(d) / max) + '%', background: k.color } }),
          el('span', {}, dn.format(new Date(d.day + 'T12:00:00'))))))
      );
    }));
    $('par-week-sum').textContent = `${total} משחקים ב-7 ימים`;
  },

  async addKid(){
    const name = clean($('new-kid').value);
    if (!name){ $('new-kid').focus(); return; }
    $('btn-addkid').disabled = true;
    const err = await Cloud.addKid(name, this.newColor);
    $('btn-addkid').disabled = false;
    if (err){ await ask({ title: 'לא הצלחנו להוסיף', text: err }); return; }
    $('new-kid').value = ''; beep(800); this.renderParent();
  },
  async rename(k){
    const v = await ask({ title: 'שינוי שם', input: k.name, ok: 'שמירה' });
    if (!clean(v) || clean(v) === k.name) return;
    const err = await Cloud.renameKid(k, v);
    if (err) await ask({ title: 'השינוי לא נשמר', text: err });
    this.refresh();
  },
  async remove(k){
    const ok = await ask({ title: `למחוק את ${k.name}?`, text: `כל ${k.total} הנקודות, ${k.coins || 0} המטבעות, הפריטים, השיאים וההיסטוריה של ${k.name} יימחקו, ואי אפשר לשחזר אותם.`, ok: 'מחיקה' });
    if (!ok) return;
    const err = await Cloud.removeKid(k);
    if (err){ await ask({ title: 'המחיקה לא הצליחה', text: err }); return; }
    this.showParent();
  },
  async password(k){
    const v = await askForm({ title: `🔑 הסיסמה של ${k.name}`, ok: 'שמירה',
      text: (k.has_password ? 'אפשר לקבוע סיסמה חדשה, או להשאיר ריק כדי לבטל את הסיסמה. ' : 'סיסמה של 4 תווים לפחות. ') + 'שינוי סיסמה מנתק את הילד מהמכשירים שלו.',
      fields: [{ key: 'p', label: 'סיסמה', type: 'text', max: 20 }],
      validate: async v => (v.p && v.p.length < 4) ? 'לפחות 4 תווים' : await Cloud.setKidPassword(k, v.p) });
    if (v) this.refresh();
  },
  async adjust(k){
    const num = s => (s === '' ? 0 : Number(s));
    const v = await askForm({ title: `✏️ ${k.name}: נקודות ומטבעות`, ok: 'עדכון',
      text: `עכשיו: ⭐ ${k.total} נקודות · 🪙 ${k.coins || 0} מטבעות. כתבו כמה להוסיף, או מספר עם מינוס כדי להוריד.`,
      fields: [{ key: 'p', label: '⭐ נקודות (למשל 50 או ‎-20)', type: 'number', max: 7 },
               { key: 'c', label: '🪙 מטבעות (למשל 30 או ‎-10)', type: 'number', max: 7 },
               { key: 'why', label: 'סיבה (לא חובה)', placeholder: 'למשל: עזר בבית', max: 60 }],
      validate: async v => {
        const p = num(v.p), c = num(v.c);
        if (!Number.isInteger(p) || !Number.isInteger(c)) return 'רק מספרים שלמים';
        if (!p && !c) return 'כתבו כמה להוסיף או להוריד';
        return await Cloud.adjust(k, p, c, v.why);
      } });
    if (v){ beep(800); this.refresh(); }
  },
  // משפחות חברות
  renderFriends(){
    const fams = Cloud.friends.families;
    $('fr-list').replaceChildren(...(fams.length ? fams.map(f => el('div', { class: 'spread', style: 'margin:6px 0' },
      el('span', {}, `🤝 משפחת ${f.name} · ${Cloud.friends.kids.filter(k => k.family_id === f.id).map(k => k.name).join(', ') || 'עוד אין ילדים'}`),
      el('button', { class: 'ghost', onclick: () => this.removeFriend(f) }, 'ביטול'))) : [el('p', { style: 'opacity:.7' }, 'עוד אין משפחות חברות')]));
  },
  async makeFriendCode(){
    beep(600);
    const r = await Cloud.friendCode();
    $('fr-note').textContent = r.error ? r.error : `קוד החברות: ${r.code} · שלחו אותו להורה במשפחה השנייה. הוא נכנס לאזור ההורים, לוחץ "➕ יש לי קוד מהורה אחר" ומקליד אותו. בתוקף לשבוע ולשימוש אחד.`;
  },
  async addFriend(){
    let name = null;
    const code = await ask({ title: '➕ חיבור למשפחה חברה', text: 'הקלידו את קוד החברות שקיבלתם מההורה במשפחה השנייה (8 תווים)', input: '', ok: 'חיבור',
      validate: async v => { const r = await Cloud.addFriend(v); if (r.error) return r.error; name = r.name; return null; } });
    if (!code || !name) return;
    beep(800); this.renderFriends(); $('fr-note').textContent = `🎉 מחוברים למשפחת ${name}! הילדים יכולים לבקר דרך השער הכחול בעולם שלהם.`;
  },
  async removeFriend(f){
    const ok = await ask({ title: `לבטל את החברות עם משפחת ${f.name}?`, text: 'הילדים לא יוכלו לבקר זה אצל זה. אפשר להתחבר שוב עם קוד חדש.', ok: 'ביטול חברות', cancel: 'השארה' });
    if (!ok) return;
    const err = await Cloud.removeFriend(f.id);
    $('fr-note').textContent = err || `החברות עם משפחת ${f.name} בוטלה`; this.renderFriends();
  },
  async invite(){
    beep(600);
    const r = await Cloud.invite();
    $('par-invite').textContent = r.error ? r.error
      : `קוד ההזמנה: ${r.code} · ההורה השני מתחבר עם Google, בוחר "הצטרפות כהורה שני" ומקליד את הקוד. הקוד בתוקף לשבוע ולשימוש אחד.`;
  },
  async changePin(){
    await askForm({ title: '🔒 שינוי קוד הורים', ok: 'שמירה',
      text: 'שכחתם את הקוד? התנתקו והתחברו שוב עם Google, ואז אפשר לקבוע קוד חדש בלי הקוד הישן.',
      fields: [{ key: 'old', label: 'הקוד הנוכחי', type: 'pin', max: 8 }, { key: 'a', label: 'קוד חדש', type: 'pin', max: 8 }, { key: 'b', label: 'שוב, לאימות', type: 'pin', max: 8 }],
      validate: async v => !isPin(v.a) ? 'הקוד הוא 4 עד 8 ספרות' : v.a !== v.b ? 'שני הקודים החדשים לא זהים' : await Cloud.setPin(v.a, v.old) });
  },

  // ---------- היסטוריה ----------
  async history(kidId, back){
    this.current = 'history';
    const k = kidId ? Cloud.kid(kidId) : null;
    $('hist-title').textContent = k ? `📜 ${k.name}` : '📜 היסטוריה';
    $('btn-hist-back').onclick = () => { beep(500); back(); };
    const box = $('hist'); box.textContent = 'טוען…'; show('s-history');
    const r = await Cloud.history(kidId);
    box.innerHTML = '';
    if (r.error){ box.textContent = r.error; return; }
    if (!r.rows.length){ box.textContent = 'עוד אין כלום. זה הזמן להתחיל! 🚀'; return; }
    const fmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    r.rows.forEach(x => {
      const kk = Cloud.kid(x.kid_id) || { name: '?', color: '#fff' };
      let what, big, sub = fmt.format(new Date(x.created_at));
      if (x.kind === 'result'){
        what = (MODE_LABEL[x.mode] || x.mode) + (x.solved === true ? ' ✔️' : x.solved === false ? ' ✖️' : '');
        big = (x.points >= 0 ? '+' : '') + x.points + ' ⭐';
        if (x.maze_size) sub += ` · מבוך ${x.maze_size}×${x.maze_size}`;
        if (x.coins) sub += ` · 🪙 +${x.coins}`;
      } else {
        what = (COIN_LABEL[x.reason] || x.reason);
        big = (x.amount >= 0 ? '+' : '') + x.amount + ' 🪙';
      }
      if (x.note) what += ` · ${clean(x.note)}`;
      box.appendChild(el('div', { class: 'hrow' },
        el('div', {}, k ? '' : el('b', { style: { color: kk.color } }, kk.name + ' · '), what),
        el('div', { class: 'hp' }, big),
        el('div', { class: 'hm' }, sub)));
    });
  },

  // ---------- כניסת ילד ממכשיר משלו ----------
  klCode: '',
  showKidLogin(){
    $('kl-step1').style.display = ''; $('kl-step2').style.display = 'none'; $('kl-err').textContent = '';
    $('kl-code').value = this.klCode; show('s-kidlogin'); setTimeout(() => $('kl-code').focus(), 50);
  },
  async kidLoginNext(){
    const code = $('kl-code').value.trim().toUpperCase();
    if (code.length !== 6){ $('kl-err').textContent = 'קוד המשפחה הוא 6 אותיות ומספרים'; return; }
    $('kl-next').disabled = true;
    const r = await Cloud.familyKids(code);
    $('kl-next').disabled = false;
    if (r.error){ $('kl-err').textContent = r.error; return; }
    this.klCode = code;
    $('kl-step1').style.display = 'none'; $('kl-step2').style.display = '';
    const box = $('kl-kids'); box.innerHTML = '';
    r.kids.forEach(k => {
      const t = el('button', { class: 'kidtile' }, avatar(k, Cloud.items, 90, { lock: k.has_password }), el('div', { class: 'kn', style: { color: k.color } }, k.name));
      t.onclick = async () => {
        beep(600);
        if (k.has_password){
          await ask({ title: `שלום ${k.name}! 👋`, text: 'מה הסיסמה שלך?', input: '', type: 'password', ok: 'כניסה',
            validate: p => Cloud.kidLogin(code, k.id, p) });
        } else {
          const err = await Cloud.kidLogin(code, k.id, '');
          if (err) await ask({ title: 'הכניסה לא הצליחה', text: err });
        }
      };
      box.appendChild(t);
    });
  },

  // ---------- חיבור הכפתורים ----------
  bind(){
    $('btn-kidlogin').onclick = () => { beep(600); this.showKidLogin(); };
    $('kl-next').onclick = () => this.kidLoginNext();
    $('kl-code').addEventListener('keydown', e => { if (e.key === 'Enter') this.kidLoginNext(); });
    $('kl-back').onclick = () => { beep(500); show('s-login'); };
    $('btn-together').onclick = () => this.togetherBtn();
    $('btn-parents').onclick = () => this.toParent();
    $('btn-kidsmode').onclick = () => { beep(600); this.showHome(); };
    onBack('s-parent', () => { beep(500); this.showHome(); });
    $('btn-addkid').onclick = () => this.addKid();
    $('new-kid').addEventListener('keydown', e => { if (e.key === 'Enter') this.addKid(); });
    $('btn-invite').onclick = () => this.invite();
    $('fr-make').onclick = () => this.makeFriendCode();
    $('fr-add').onclick = () => this.addFriend();
    $('btn-pin').onclick = () => this.changePin();
    $('btn-hist').onclick = () => this.history(null, () => this.showParent());
    const pk = fn => () => { const k = Cloud.kid(this.pkId); if (k) fn(k); };
    $('pk-back').onclick = () => { beep(500); this.showParent(); };
    $('pk-adjust').onclick = pk(k => this.adjust(k));
    $('pk-pass').onclick = pk(k => this.password(k));
    $('pk-rename').onclick = pk(k => this.rename(k));
    $('pk-hist').onclick = pk(k => this.history(k.id, () => this.showPKid(k.id)));
    $('pk-remove').onclick = pk(k => this.remove(k));
    $('tk-add').onclick = () => this.addTask();
    $('tk-goal').onchange = () => { $('tk-target-l').textContent = $('tk-goal').value === 'plays' ? 'כמה פעמים' : 'כמה נקודות'; $('tk-target').value = $('tk-goal').value === 'plays' ? '3' : '100'; };
    $('lim-save').onclick = () => this.saveLimits();
    $('lim-gift').onclick = () => this.giftTime();
    $('btn-dev').onclick = () => { beep(600); this.current = 'dev'; DevUI.open(() => this.showParent()); };
    // מהארון חוזרים לעולם
    $('shop-back').onclick = () => { beep(500); this.openWorld(this.kidId); };
    World.onAdd = ids => this.addPlayers(ids);
    PlaceUI.bind(); CityUI.bind();
    $('btn-logout').onclick = async () => {
      const ok = await ask({ title: 'להתנתק?', text: `מחוברים עכשיו עם ${Cloud.user?.email || 'חשבון Google'}.\n\nכל הנתונים שמורים. אחרי ההתנתקות לוחצים "התחברות עם Google" ובוחרים חשבון אחר (או את אותו חשבון).`, ok: '🔄 התנתקות' });
      if (ok){ await Cloud.signOut(); show('s-login'); }
    };
    $('nf-create').onclick = async () => {
      $('nf-create').disabled = true; const err = await Cloud.createFamily($('nf-name').value); $('nf-create').disabled = false;
      $('nf-err').textContent = err || '';
    };
    $('nf-join').onclick = async () => {
      $('nf-join').disabled = true; const err = await Cloud.joinFamily($('nf-invite').value); $('nf-join').disabled = false;
      $('nf-err').textContent = err || '';
    };
    $('nf-logout').onclick = async () => { await Cloud.signOut(); show('s-login'); };
  }
};
