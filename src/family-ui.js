// המסכים של חשבון משפחה: בית (בוחרים ילד), אזור אישי, חנות, אזור הורים, כניסת ילד ממכשיר משלו.
import { $, COLORS, MAXP, clean, show, ask, askForm, el } from './core/ui.js';
import { beep, fanfare } from './core/fx.js';
import { Cloud } from './cloud.js';
import { World } from './world.js';
import { avatar } from './avatar.js';
import { DevUI } from './dev-ui.js';

const MODE_LABEL = { build: '🔨 בנה מבוך', solve: '🏃 פתר מבוך שבנו לו', ready: '🗺️ מבוך מוכן', bonus: '⚡ בונוס מהירות', play: '🎮 שיחק', adjust: '✏️ עריכת הורים' };
const COIN_LABEL = { purchase: '🛒 קנה', parent: '✏️ עריכת מטבעות', daily: '🎁 מתנה יומית' };
const CATS = [['hat', '🎩 כובעים'], ['pet', '🐾 חיות'], ['bg', '🖼️ רקעים']];
const isPin = v => /^[0-9]{4,8}$/.test(v);

export const FamilyUI = {
  current: null,        // המסך הנוכחי, כדי לרענן אותו כשמגיעים נתונים
  kidId: null,          // הילד שבאזור האישי
  together: null,       // בחירת ילדים למשחק משותף
  newColor: COLORS[0],

  // ---------- כניסה ----------
  ready(fresh){
    if (Cloud.isKidDevice) return this.showKid(Cloud.member.kid_id);
    if (!Cloud.member.has_parent_pin){ this.showParent(); this.firstPin(); return; }
    if (fresh) this.showParent(); else this.showHome();
  },
  refresh(){
    if (this.current === 'home') this.renderHome();
    else if (this.current === 'parent') this.renderParent();
    else if (this.current === 'kid') this.renderKid();
    else if (this.current === 'shop') this.renderShop();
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
    const box = $('home-kids'); box.innerHTML = '';
    const tog = this.together;
    $('home-sub').textContent = tog ? 'מי משחק ביחד? כל ילד לוחץ על התמונה שלו ומקליד את הסיסמה שלו, ואז "לעולם"' : 'מי משחק? לחצו על התמונה שלכם';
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
    $('btn-together').textContent = tog ? (tog.size ? `🌍 לעולם (${tog.size})` : 'ביטול') : '🎮 משחק משותף';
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
    this.together.add(k.id); beep(800); this.renderHome();
  },
  togetherBtn(){
    beep(600);
    if (!this.together){ this.together = new Set(); return this.renderHome(); }
    if (!this.together.size){ this.together = null; return this.renderHome(); }
    const players = Cloud.kids.filter(k => this.together.has(k.id)).map(k => ({ id: k.id, name: k.name, color: k.color, score: 0 }));
    this.together = null; this.current = 'world';
    World.open(players, { cloud: true, onBack: () => this.showHome() });
  },
  async enterKid(k){
    beep(600);
    if (k.has_password){
      const ok = await ask({ title: `שלום ${k.name}! 👋`, text: 'מה הסיסמה שלך?', input: '', type: 'password', ok: 'כניסה',
        validate: v => Cloud.checkKidPassword(k, v) });
      if (ok === null) return;
    }
    this.showKid(k.id);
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
    $('kid-avatar').replaceChildren(avatar(k, Cloud.items, 140));
    $('kid-name').textContent = k.name; $('kid-name').style.color = k.color;
    $('kid-stats').replaceChildren(el('span', { class: 'stat' }, `⭐ ${k.total} נקודות`), el('span', { class: 'stat coin' }, `🪙 ${k.coins || 0} מטבעות`));
    const card = (icon, title, desc, fn) => el('button', { class: 'game', onclick: () => { beep(700); fn(); } },
      el('div', { class: 'gi' }, icon), el('div', { class: 'gt' }, title), el('div', { class: 'gd' }, desc));
    $('kid-menu').replaceChildren(
      card('🌍', 'לשחק', 'כל המשחקים בעולם. כל 10 נקודות = מטבע.', () => {
        this.current = 'world';
        World.open([{ id: k.id, name: k.name, color: k.color, score: 0 }], { cloud: true, onBack: () => this.showKid(k.id) });
      }),
      card('🛒', 'החנות', 'כובעים, חיות ורקעים לדמות שלך.', () => this.showShop('hat')),
      card('📜', 'מה עשיתי', 'כל המשחקים, הנקודות והקניות שלך.', () => this.history(k.id, () => this.showKid(k.id))));
    $('kid-exit').textContent = Cloud.isKidDevice ? '🚪 התנתקות' : '🏠 חזרה לבית';
    $('kid-exit').onclick = async () => {
      beep(500);
      if (!Cloud.isKidDevice) return this.showHome();
      const ok = await ask({ title: 'להתנתק?', text: 'כדי להיכנס שוב תצטרכו את קוד המשפחה והסיסמה.', ok: 'התנתקות' });
      if (ok){ await Cloud.signOut(); show('s-login'); }
    };
  },

  // ---------- חנות ----------
  shopTab: 'hat',
  showShop(tab){ this.shopTab = tab || this.shopTab; this.current = 'shop'; this.renderShop(); show('s-shop'); },
  renderShop(){
    const k = Cloud.kid(this.kidId); if (!k) return;
    $('shop-avatar').replaceChildren(avatar(k, Cloud.items, 110));
    $('shop-coins').textContent = `🪙 ${k.coins || 0}`;
    $('shop-tabs').replaceChildren(...CATS.map(([c, label]) => el('button', { class: 'opt tab' + (c === this.shopTab ? ' sel' : ''),
      onclick: () => { beep(600); this.shopTab = c; this.renderShop(); } }, label)));
    const box = $('shop-items'); box.innerHTML = '';
    Cloud.items.filter(i => i.category === this.shopTab && (i.active !== false || Cloud.owns(k.id, i.id))).forEach(i => {
      const mine = Cloud.owns(k.id, i.id), on = k.avatar?.[i.category] === i.id;
      let btn;
      if (on) btn = el('button', { class: 'ghost', onclick: () => this.equip(k, i.category, null) }, '✔️ לבוש · להוריד');
      else if (mine) btn = el('button', { onclick: () => this.equip(k, i.category, i.id) }, 'ללבוש');
      else btn = el('button', { disabled: (k.coins || 0) < i.price ? 'disabled' : null, onclick: () => this.buy(k, i) }, `🪙 ${i.price}`);
      box.appendChild(el('div', { class: 'item' + (on ? ' on' : '') },
        el('div', { class: 'ii', style: i.style ? { background: i.style } : {} }, i.icon),
        el('div', { class: 'in' }, i.name), btn));
    });
  },
  async buy(k, item){
    const ok = await ask({ title: `לקנות ${item.icon} ${item.name}?`, text: `זה עולה 🪙 ${item.price}. יישארו לך 🪙 ${(k.coins || 0) - item.price}.`, ok: 'קנייה!' });
    if (!ok) return;
    const err = await Cloud.buy(k, item);
    if (err){ await ask({ title: 'הקנייה לא הצליחה', text: err }); return; }
    fanfare();
    await Cloud.equip(k, item.category, item.id);
    this.renderShop();
  },
  async equip(k, cat, id){
    beep(700);
    const err = await Cloud.equip(k, cat, id);
    if (err) await ask({ title: 'לא הצלחנו', text: err });
    this.renderShop();
  },

  // ---------- אזור הורים ----------
  showParent(){ this.current = 'parent'; this.renderParent(); show('s-parent'); },
  renderParent(){
    $('par-title').textContent = `👨‍👩‍👧 ${Cloud.member.family_name} · הורים`;
    $('par-code').textContent = Cloud.member.family_code || '';
    $('btn-dev').hidden = !Cloud.isAdmin;
    const box = $('par-kids'); box.innerHTML = '';
    Cloud.kids.forEach(k => {
      const b = (txt, fn, ghost = true) => el('button', { class: ghost ? 'ghost' : '', onclick: () => fn(k) }, txt);
      box.appendChild(el('div', { class: 'pkid' },
        el('div', { class: 'top' }, avatar(k, Cloud.items, 64),
          el('div', {}, el('div', { class: 'nm', style: { color: k.color } }, k.name),
            el('div', {}, `⭐ ${k.total} · 🪙 ${k.coins || 0} · 🎮 ${k.games}`),
            el('div', { style: { opacity: .8, fontSize: '.95em' } }, k.has_password ? '🔑 יש סיסמה' : '🔓 בלי סיסמה'))),
        el('div', { class: 'acts' },
          b('✏️ נקודות ומטבעות', x => this.adjust(x), false),
          b('🔑 סיסמה', x => this.password(x)),
          b('📜', x => this.history(x.id, () => this.showParent())),
          b('🖊️ שם', x => this.rename(x)),
          b('🗑️', x => this.remove(x)))));
    });
    const used = new Set(Cloud.kids.map(k => k.color));
    if (used.has(this.newColor)) this.newColor = COLORS.find(c => !used.has(c)) || COLORS[Cloud.kids.length % COLORS.length];
    $('color-pick').replaceChildren(...COLORS.map(c => el('button', { class: 'cdot' + (c === this.newColor ? ' sel' : ''), style: { background: c }, 'aria-label': 'צבע',
      onclick: () => { this.newColor = c; this.renderParent(); } })));
    const q = Cloud.queue().length;
    $('sync-note').textContent = q ? `⏳ ${q} תוצאות ממתינות לסנכרון, יישלחו כשיהיה אינטרנט` : '';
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
    this.renderParent();
  },
  async remove(k){
    const ok = await ask({ title: `למחוק את ${k.name}?`, text: `כל ${k.total} הנקודות, ${k.coins || 0} המטבעות, הפריטים, השיאים וההיסטוריה של ${k.name} יימחקו, ואי אפשר לשחזר אותם.`, ok: 'מחיקה' });
    if (!ok) return;
    const err = await Cloud.removeKid(k);
    if (err) await ask({ title: 'המחיקה לא הצליחה', text: err });
    this.renderParent();
  },
  async password(k){
    const v = await askForm({ title: `🔑 הסיסמה של ${k.name}`, ok: 'שמירה',
      text: (k.has_password ? 'אפשר לקבוע סיסמה חדשה, או להשאיר ריק כדי לבטל את הסיסמה. ' : 'סיסמה של 4 תווים לפחות. ') + 'שינוי סיסמה מנתק את הילד מהמכשירים שלו.',
      fields: [{ key: 'p', label: 'סיסמה', type: 'text', max: 20 }],
      validate: async v => (v.p && v.p.length < 4) ? 'לפחות 4 תווים' : await Cloud.setKidPassword(k, v.p) });
    if (v) this.renderParent();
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
    if (v){ beep(800); this.renderParent(); }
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
    $('btn-addkid').onclick = () => this.addKid();
    $('new-kid').addEventListener('keydown', e => { if (e.key === 'Enter') this.addKid(); });
    $('btn-invite').onclick = () => this.invite();
    $('btn-pin').onclick = () => this.changePin();
    $('btn-hist').onclick = () => this.history(null, () => this.showParent());
    $('btn-dev').onclick = () => { beep(600); this.current = 'dev'; DevUI.open(() => this.showParent()); };
    $('shop-back').onclick = () => { beep(500); this.showKid(this.kidId); };
    $('btn-logout').onclick = async () => {
      const ok = await ask({ title: 'לצאת מהחשבון?', text: 'כל הנתונים שמורים, ותראו אותם כשתתחברו שוב.', ok: 'יציאה' });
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
