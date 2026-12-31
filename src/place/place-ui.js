// מסך "העולם שלי": החצר והבית של הילד, משחק, סידור, קניות וביקור אצל אחים.
import { $, show, el, ask, updateBack } from '../core/ui.js';
import { beep, fanfare } from '../core/fx.js';
import { Cloud } from '../cloud.js';
import { lookOf, wornOf } from '../avatar3d/look.js';
import { avatarEngine, has3d } from '../avatar.js';
import { say as speak, hebrewVoice } from '../core/speech.js';
import { isMuted } from '../core/fx.js';
import { CityUI } from '../city/city-ui.js';
import { WALLS, FLOORS, styleOf } from './style.js';

// משפטים מהירים: לחיצה אחת, בלי לכתוב (גם לילדים קטנים)
export const QUICK = ['👋 היי!', '😄 בוא נשחק!', '🏃 תופסת! אתה תופס', '🎢 בוא למגלשה!', '🏠 בוא לבית שלי', '😂 חחח', '👍 כן', '👎 לא', '🙏 תודה', '🎉 יש!', '❤️ אוהב אותך', '👋 ביי!'];
export const EMO = ['😀', '😂', '😍', '😮', '😢', '😡', '👍', '❤️', '⭐', '🎉', '🤩', '😴'];

const ROOM_NAMES = { 'room-kids': '🧸 חדר ילדים', 'room-living': '🛋️ סלון', 'room-kitchen': '🍳 מטבח', 'room-bath': '🛁 אמבטיה', 'room-game': '🕹️ חדר משחקים' };
const SHOP = [['house', '🏠 בית'], ['yard', '🌳 חצר'], ['furni', '🛋️ רהיטים']];

export const PlaceUI = {
  kidId: null, visitor: null, area: 'yard', mode: 'play', layout: null, scene: null, saveT: null, shopCat: 'yard', back: null,
  nav: null,            // כפתורי העולם שלי: { wardrobe, games, me } (נקבע ב-FamilyUI)

  // owner = של מי העולם, visitor = מי מבקר (null = הבעלים עצמו)
  async open(ownerId, visitorId = null, back = null, fromKid = null, hub = false){
    this.fromKid = fromKid; this.hub = hub;
    if (window.__kgTestClient) window.__kgPlace = this;   // לבדיקות אוטומטיות
    this.kidId = ownerId; this.visitor = visitorId; this.back = back; this.area = 'yard'; this.mode = 'play'; this.shopOpen = false; this.visitOpen = false; this.dirty = false;
    this.layout = JSON.parse(JSON.stringify(Cloud.placeOf(ownerId) || {}));
    this.layout.yard = this.layout.yard || []; this.layout.rooms = this.layout.rooms || {};
    this.spawn = null; this.guests = new Map(); this.openedAt = Date.now();
    // מעבר בשער: המסך כבר פתוח, אז לא קופצים למעלה, ובונים את העולם פעם אחת בלבד (מאחורי מסך מעבר)
    const viaGate = this.fading;
    this.holdMount = viaGate;
    if (!$('s-place').classList.contains('active')) show('s-place');
    this.render();
    const token = this.token = {};
    const before = JSON.stringify([this.layout, this.gates()]);
    const loaded = Promise.all([Cloud.loadPlaces(), Cloud.loadGates(), Cloud.loadFriends()]);
    // לא מחכים לנצח לשרת: אחרי 2.5 שניות בונים ממה שיש
    (viaGate ? Promise.race([loaded, new Promise(r => setTimeout(r, 2500))]) : loaded).then(async () => {
      if (this.token !== token || this.dirty) return;
      this.layout = JSON.parse(JSON.stringify(Cloud.placeOf(ownerId) || { yard: [], rooms: {} })); this.layout.yard ||= []; this.layout.rooms ||= {};
      this.holdMount = false;
      // בונים מחדש רק אם משהו השתנה (או שעוד לא נבנה)
      if (!this.scene || JSON.stringify([this.layout, this.gates()]) !== before) await this.mount();
      if (viaGate) this.fadeIn();
      setTimeout(() => { if (this.token === token) this.fromKid = null; }, 1500);
      // פעם ראשונה בעולם: מספרים על המתנה
      const wk = 'kgPlaceWelcome_' + ownerId;
      if (this.own && !localStorage.getItem(wk) && Cloud.owns(ownerId, 'house')){
        try{ localStorage.setItem(wk, '1'); }catch(e){}
        setTimeout(() => this.msg('🎁 מתנה! בית קטן, חדר ילדים, נדנדה, ארגז חול ועוד. עכשיו תמשיכו לבנות!'), 1200);
      }
    });
  },
  get owner(){ return Cloud.anyKid(this.kidId); },
  // עולם של ילד ממשפחה חברה
  get foreign(){ return !Cloud.kid(this.kidId); },
  get me(){ return Cloud.kid(this.visitor || this.kidId); },
  get wkey(){ return this.hub ? 'hub' : this.kidId; },
  // כל הבית הוא מקום אחד: גם מי שמסדר חדר (area = room-...) נמצא "בבית"
  get akey(){ return this.hub ? 'hub' : this.area === 'yard' ? 'yard' : 'house'; },
  get arranging(){ return this.area.startsWith('room-'); },
  get own(){ return !this.visitor; },
  owned(){ return new Set(Cloud.items.filter(i => Cloud.owns(this.kidId, i.id)).map(i => i.id)); },
  rooms(){ const o = this.owned(); return Object.keys(ROOM_NAMES).filter(r => o.has(r)); },

  render(){
    const k = this.owner; if (!k) return;
    if (this.hub){
      $('pl-title').textContent = '🌉 כפר הביקורים'; $('pl-coins').textContent = ''; $('pl-areas').replaceChildren();
      ['pl-nav', 'pl-modes', 'pl-shopbtn', 'pl-visit', 'pl-tools', 'pl-style', 'pl-store', 'pl-shop'].forEach(id => { if ($(id)) $(id).hidden = true; });
      if (!this.scene && !this.holdMount) this.mount();
      return;
    }
    $('pl-store').hidden = false;
    // בעולם שלי: 👕 הארון, 🎮 משחקים, 👤 הדף שלי
    $('pl-nav').hidden = !(this.own && this.nav);
    $('pl-title').textContent = this.own ? `🏡 העולם של ${k.name}` : `👋 ביקור אצל ${k.name}` + (this.foreign ? ` (משפחת ${Cloud.familyName(k.family_id)})` : '');
    $('pl-coins').textContent = this.own ? `🪙 ${k.coins || 0}` : '';
    // לשוניות: חצר וחדרים, רק בזמן סידור. במשחק הולכים בבית ברגל
    if (this.mode !== 'edit') $('pl-areas').replaceChildren();
    else $('pl-areas').replaceChildren(el('button', { class: 'opt tab' + (this.area === 'yard' ? ' sel' : ''), onclick: () => this.go('yard') }, '🌳 חצר'),
      ...this.rooms().map(r => el('button', { class: 'opt tab' + (this.area === r ? ' sel' : ''), onclick: () => this.go(r) }, ROOM_NAMES[r])));
    // מצב משחק או סידור (רק בעולם שלי)
    $('pl-modes').hidden = !this.own;
    $('pl-play').classList.toggle('sel', this.mode === 'play'); $('pl-edit').classList.toggle('sel', this.mode === 'edit');
    $('pl-shopbtn').hidden = !this.own;
    $('pl-visit').hidden = !this.own;
    this.renderTools(); this.renderStyle(); this.renderStore(); this.renderShop();
    if (!this.scene && !this.holdMount) this.mount();
  },
  hint(){
    const how = this.touch ? 'הולכים עם העיגול, ✋ כדי לשחק במתקן, 💬 כדי לדבר' : 'הולכים עם החיצים, רווח כדי לשחק במתקן, Enter כדי לדבר, F למסך מלא';
    if (this.area === 'house') return (this.touch ? 'העיגול: למעלה הולכים, ימינה ושמאלה מסתובבים. ✋ משתמשים במה שקרוב' : 'חץ למעלה הולכים, ימינה ושמאלה מסתובבים, רווח משתמשים במה שקרוב, Enter כדי לדבר') + '. יוצאים לחצר בדלת האדומה';
    if (this.hub) return how + '. נכנסים לבית של מי שרוצים לבקר. הגשר מימין מחזיר הביתה';
    if (!this.own) return how + '. הגשר "לבקר" מחזיר לכפר הביקורים';
    if (this.mode === 'edit') return 'גוררים פריט למקום אחר. בוחרים פריט כדי לסובב אותו או להחזיר למחסן';
    const o = this.owned();
    if (this.area === 'yard' && !o.has('house')) return how + '. בחנות 🛒 אפשר לקנות בית, מתקנים ועוד';
    return how + (this.area === 'yard' ? '. נכנסים בדלת הבית, ובשערים מבקרים אצל אחים' : '') + '. אפשר גם ללחוץ על המסך';
  },
  async mount(){
    const tok = this.mountTok = {};
    this.scene?.dispose(); this.scene = null;
    const m = await avatarEngine();
    if (tok !== this.mountTok) return;     // בינתיים התחיל בנייה חדשה
    if (!has3d()){ $('pl-stage').replaceChildren(el('p', { class: 'pl-no3d' }, 'המכשיר הזה לא תומך בתלת-ממד, ולכן אי אפשר להציג כאן את העולם 😕')); return; }
    const { mountPlace } = await import('./scene.js'), house = this.area === 'house' ? await import('./house.js') : null;
    this.toHouse = this.arranging ? (await import('./house.js')).poseInHouse : null;
    if (tok !== this.mountTok) return;
    this.scene?.dispose();
    if (house) this.mountHouse(house, m);
    else {
    const me = this.me, list = this.hub ? [] : this.area === 'yard' ? this.layout.yard : (this.layout.rooms[this.area] || []);
    this.scene = mountPlace($('pl-stage'), {
      area: this.hub ? 'hub' : this.area, owned: this.hub ? new Set() : this.owned(), placed: list, items: Cloud.items, look: lookOf(me), worn: wornOf(me), editable: this.own,
      onChange: l => this.changed(l), onSelect: () => this.renderTools(), onMsg: t => this.msg(t), onEnter: () => this.enterHouse(),
      gates: this.gates(), spawnGate: this.fromKid, onGate: id => this.throughGate(id), onExit: () => this.go('yard'), onChat: () => this.openChat(), style: styleOf(this.layout, this.area)
    });
    }
    if (window.__kgTestClient) window.__kgPlaceScene = this.scene;
    this.scene.setMode(this.mode);
    this.startPresence();
    $('pl-hint').textContent = this.hint();
    this.renderJoy();
  },
  // הבית מבפנים: הולכים במסדרון ובחדרים
  mountHouse(house, engine){
    const me = this.me, fam = this.foreign ? Cloud.friends.kids.filter(k => k.family_id === this.owner.family_id) : Cloud.kids;
    const photo = k => { const { pet, bg, ...w } = wornOf(k); try{ return engine.snapshot(lookOf(k), w, Cloud.items, false); }catch(e){ return null; } };
    this.scene = house.mountHouse($('pl-stage'), {
      owner: this.owner.name, own: this.own, owned: this.owned(), rooms: this.layout.rooms, styles: Object.fromEntries(Object.keys(ROOM_NAMES).map(r => [r, styleOf(this.layout, r)])),
      photos: fam.map(k => ({ name: k.name, color: k.color, img: photo(k) })), items: Cloud.items, look: lookOf(me), worn: wornOf(me), spawn: this.spawn,
      onExit: () => this.go('yard'), onBuy: id => this.buyRoom(id), onChat: () => this.openChat(), onMsg: t => this.msg(t), onNote: f => beep(f, .35, 'triangle'),
      onAct: k => k === 'jump' ? beep(620, .06) : beep({ sit: 500, sleep: 300, tv: 900, lamp: 1000, play: 700, bathe: 400 }[k] || 600, .08), onHud: h => this.houseHud(h)
    });
    this.spawn = null;
  },
  houseHud({ act }){ $('pl-act').textContent = { exit: '🌳', buy: '🛒', stand: '🧍', sit: '🪑', sleep: '🛏️', play: '🎮', bathe: '🛁', tv: '📺', lamp: '💡', jump: '🦘' }[act] || '✋'; },
  // דלת נעולה, חבל במדרגות או מרפסת: מציעים לקנות
  buyRoom(id){
    if (this.buying) return;
    const item = Cloud.items.find(i => i.id === id), k = this.owner, need = item?.requires && !this.owned().has(item.requires) ? Cloud.items.find(i => i.id === item.requires) : null;
    if (!this.own) return this.msg('🔒 זה עוד לא נבנה כאן');
    if (!item || item.active === false) return this.msg('🔒 אי אפשר לקנות את זה עכשיו');
    if (need) return this.msg(`צריך קודם: ${need.icon} ${need.name}`);
    if ((k.coins || 0) < item.price) return this.msg(`${item.icon} ${item.name} עולה 🪙 ${item.price}. חסרים לך ${item.price - (k.coins || 0)} 🪙`);
    this.buying = true; this.buy(item).finally(() => this.buying = false);
  },
  go(area){ if (area === this.area) return; beep(600); this.area = area; this.render(); this.mount(); },
  setMode(m){
    // מסדרים במבט מלמעלה, חדר אחד בכל פעם. חוזרים לשחק: בתוך הבית, באותו חדר
    if (m === 'edit' && this.area === 'house'){
      const r = this.scene?.room?.() || this.rooms()[0], id = this.owned().has(r) ? r : this.rooms()[0];
      if (!id) return this.msg('עוד אין חדרים. קנו חדר ליד אחת הדלתות');
      this.mode = m; this.go(id); return;
    }
    if (m === 'play' && this.arranging){ this.mode = m; this.spawn = this.area; this.go('house'); return; }
    beep(600); this.mode = m; this.scene?.setMode(m); this.render(); $('pl-hint').textContent = this.hint(); this.renderJoy(); },
  enterHouse(){
    if (!this.owned().has('house')) return this.msg(this.own ? 'עוד אין בית. אפשר לקנות בית בחנות 🛒' : 'עוד אין כאן בית');
    this.go('house');
  },
  msg(t){ const m = $('pl-msg'); m.textContent = t; m.classList.add('on'); clearTimeout(this.msgT); this.msgT = setTimeout(() => m.classList.remove('on'), 2600); },

  // ---------- שמירה ----------
  changed(list){
    if (this.area === 'yard') this.layout.yard = list; else this.layout.rooms[this.area] = list;
    this.renderStore(); this.renderTools(); this.save();
  },
  save(){
    this.dirty = true;
    clearTimeout(this.saveT); $('pl-saved').textContent = '…';
    this.saveT = setTimeout(async () => {
      const err = await Cloud.savePlace(this.owner, this.layout);
      this.dirty = false; $('pl-saved').textContent = err ? '⚠️ ' + err : '✔️ נשמר';
    }, 800);
  },
  placedIds(){ return new Set([...this.layout.yard, ...Object.values(this.layout.rooms).flat()].map(p => p.i)); },

  // ---------- כלים במצב סידור ----------
  renderTools(){
    const on = this.own && this.mode === 'edit', sel = on && this.scene?.selected();
    $('pl-tools').hidden = !on;
    $('pl-rot').disabled = !sel; $('pl-del').disabled = !sel;
    const it = sel && Cloud.items.find(i => i.id === sel);
    $('pl-sel').textContent = it ? `${it.icon} ${it.name}` : 'בחרו פריט כדי לסובב או להחזיר למחסן';
  },
  // צבע הקירות והרצפה של החדר שמסדרים
  renderStyle(){
    const box = $('pl-style'), on = this.own && this.mode === 'edit' && this.arranging; box.hidden = !on; if (!on) return;
    const st = styleOf(this.layout, this.area);
    const row = (title, key, list) => [el('div', { class: 'pl-sub' }, title), el('div', { class: 'pl-row pl-sws' }, ...Object.entries(list).map(([id, [name, color, kind]]) =>
      el('button', { class: 'pl-sw' + (kind ? ' ' + kind : '') + (st[key] === id ? ' sel' : ''), style: { backgroundColor: color }, title: name, 'aria-label': name, 'aria-pressed': String(st[key] === id), onclick: () => {
        beep(750); const next = { ...st, [key]: id }; (this.layout.style ||= {})[this.area] = next; this.scene?.setStyle(next); this.save(); this.renderStyle(); } })))];
    box.replaceChildren(...row('🎨 צבע הקירות', 'w', WALLS), ...row('🟫 הרצפה', 'f', FLOORS));
  },
  // המחסן: מה שקנינו ועוד לא שמנו
  renderStore(){
    const box = $('pl-store'); if (!this.own || this.mode !== 'edit'){ box.hidden = true; return; }
    const cat = this.area === 'yard' ? 'yard' : 'furni', placed = this.placedIds();
    const list = Cloud.items.filter(i => i.category === cat && Cloud.owns(this.kidId, i.id) && !placed.has(i.id));
    box.hidden = false;
    box.replaceChildren(el('div', { class: 'pl-sub' }, this.area === 'yard' ? '📦 המחסן: מה שקניתם לחצר' : '📦 המחסן: רהיטים'),
      list.length ? el('div', { class: 'pl-row' }, ...list.map(i => el('button', { class: 'pl-chip', onclick: () => { beep(700); this.scene?.add(i.id); } }, i.icon, el('span', {}, i.name))))
        : el('p', { class: 'pl-empty' }, 'המחסן ריק. אפשר לקנות עוד בחנות 🛒'));
  },

  // ---------- חנות לעולם ----------
  renderShop(){
    const box = $('pl-shop'); box.hidden = !(this.own && this.shopOpen); if (box.hidden) return;
    const k = this.owner, o = this.owned();
    $('pl-shop-tabs').replaceChildren(...SHOP.map(([c, t]) => el('button', { class: 'opt tab' + (this.shopCat === c ? ' sel' : ''), onclick: () => { beep(600); this.shopCat = c; this.renderShop(); } }, t)));
    const list = Cloud.items.filter(i => i.category === this.shopCat && (i.active !== false || o.has(i.id)));
    $('pl-shop-items').replaceChildren(...list.map(i => {
      const mine = o.has(i.id), need = i.requires && !o.has(i.requires) ? Cloud.items.find(x => x.id === i.requires) : null;
      const missing = !mine && (k.coins || 0) < i.price ? i.price - (k.coins || 0) : 0;
      return el('div', { class: 'item' + (mine ? ' on' : '') },
        el('div', { class: 'ii' }, i.icon), el('div', { class: 'in' }, i.name),
        mine ? el('div', { class: 'pl-own' }, '✔️ שלי')
          : need ? el('div', { class: 'miss' }, `צריך קודם: ${need.icon} ${need.name}`)
          : el('button', { disabled: missing ? 'disabled' : null, onclick: () => this.buy(i) }, `🪙 ${i.price}`),
        missing && !need ? el('div', { class: 'miss' }, `חסרים לך ${missing} 🪙`) : null);
    }));
  },
  async buy(item){
    const k = this.owner;
    const ok = await ask({ title: `לקנות ${item.icon} ${item.name}?`, text: `זה עולה 🪙 ${item.price}. יישארו לך 🪙 ${(k.coins || 0) - item.price}.`, ok: 'קנייה!' });
    if (!ok) return;
    const err = await Cloud.buy(k, item);
    if (err){ await ask({ title: 'הקנייה לא הצליחה', text: err }); return; }
    fanfare();
    // בית וחדרים: בונים מחדש. חדר חדש: נכנסים אליו ברגל. מתקן או רהיט: שמים אותו ועוברים לסידור
    if (item.category === 'house'){
      this.shopOpen = false;
      if (item.id.startsWith('room-') || this.area === 'house'){ this.area = 'house'; this.mode = 'play'; this.spawn = item.id; }
      this.render(); this.mount(); this.msg(`${item.icon} ${item.name}: מוכן!` + (item.id.startsWith('room-') ? ' ב"🛠️ לסדר" שמים רהיטים' : ''));
      return;
    }
    const want = item.category === 'yard' ? 'yard' : (this.arranging ? this.area : this.scene?.room?.() || this.rooms()[0]);
    if (!want){ this.shopOpen = false; this.render(); this.msg('הרהיט במחסן. קנו חדר כדי לשים אותו'); return; }
    this.shopOpen = false; this.mode = 'edit';
    if (want !== this.area){ this.area = want; this.render(); await this.mount(); } else { this.render(); this.scene?.setMode('edit'); }
    this.scene?.add(item.id); this.renderTools();
  },

  // ---------- ביקור ----------
  // בעולם: גשר אחד "לבקר" שמוביל לכפר הביקורים, ובעולם שלי גם יציאה לעיר (חניה עם רכב, בלי שלט).
  // בכפר: בית לכל אח ואחות ולכל ילד ממשפחה חברה, וגשר הביתה.
  familyCar(){
    const me = this.me, own = Cloud.items.find(i => i.category === 'car' && Cloud.owns(me.id, i.id));
    return own ? { type: own.id, color: { 'car-scooter': '#29b6f6', 'car-jeep': '#558b2f', 'car-sport': '#e53935', 'car-icecream': '#ffffff', 'car-fire': '#d32f2f', 'car-monster': '#7b1fa2' }[own.id] } : { type: 'sedan', color: me.color || '#1e88e5' };
  },
  gates(){
    const me = this.me;
    if (this.hub){
      const list = [{ kid: '@home', side: 'right', t: 7, label: '🏠 הביתה', sub: `לעולם של ${me.name}` }];
      const kids = [...Cloud.kids.filter(k => k.id !== me.id), ...Cloud.friends.kids];
      const slots = []; for (const side of ['top', 'left', 'bottom']) for (const t of [2, 5, 8, 11]) slots.push([side, t]);
      const shown = kids.length > slots.length ? kids.slice(0, slots.length - 1) : kids;
      shown.forEach((k, i) => {
        const lock = Cloud.isLocked(k.id), fam = !Cloud.kid(k.id);
        list.push({ kid: k.id, type: 'house', side: slots[i][0], t: slots[i][1], label: (lock ? '🔒 ' : '') + k.name, sub: fam ? `משפחת ${Cloud.familyName(k.family_id)}` : (lock ? 'צריך קוד' : 'פתוח לביקור'), color: k.color, locked: lock });
      });
      if (shown.length < kids.length){ const [side, t] = slots[slots.length - 1]; list.push({ kid: '@more', type: 'house', side, t, label: '➕ עוד חברים', sub: 'לבחור מהרשימה', color: '#90a4ae' }); }
      return list;
    }
    const list = [{ kid: '@hub', side: 'left', t: 7, label: '🌉 לבקר', sub: 'אחים וחברים' }];
    if (this.own) list.push({ kid: '@city', type: 'drive', side: 'right', t: 11, car: this.familyCar() });
    return list;
  },
  openHub(from){ const me = this.me; this.open(me.id, null, () => this.throughGate('@home'), from, true); },
  // מעבר רך לעולם אחר: מחשיכים, מחליפים מאחורי המסך, ומאירים כשמוכן
  async travel(text, fn){
    beep(800); this.fading = true; this.fadeOut(text);
    await new Promise(r => setTimeout(r, 320));
    this.scene?.dispose(); this.scene = null; fn(); return true;
  },
  // בחירת חבר לביקור: לפי משפחה, עם מנעול למי שבחר קוד
  pickFriend(){
    return new Promise(res => {
      const fams = Cloud.friends.families;
      const done = v => { box.remove(); res(v); };
      const box = el('div', { class: 'pl-pick' },
        el('div', { class: 'pl-chat-top' }, el('span', {}, '🌍 לאן הולכים?'), el('button', { class: 'ghost xbtn', 'aria-label': 'סגירה', onclick: () => done(null) }, '✕')),
        ...(fams.length ? fams.map(f => el('div', { class: 'pl-pick-fam' }, el('b', {}, `משפחת ${f.name}`),
          el('div', { class: 'pl-pick-kids' }, ...Cloud.friends.kids.filter(k => k.family_id === f.id).map(k =>
            el('button', { class: 'pl-pick-kid', style: `--c:${k.color || '#7cc'}`, onclick: () => done(k.id) }, `${Cloud.isLocked(k.id) ? '🔒 ' : ''}${k.name}`)))))
          : [el('p', {}, 'עוד אין משפחות חברות. הורה יכול לחבר משפחה באזור ההורים, ב"🌍 משפחות חברות".')]));
      $('pl-stage').parentElement.append(box);
    });
  },
  async throughGate(id){
    const me = this.me;
    if (id === '@more' || id === '@friends'){ const pick = await this.pickFriend(); if (!pick) return false; return this.throughGate(pick); }
    if (id === '@hub'){ if (this.own && !this.hub) this.homeBack = this.back; const from = this.own ? '@home' : this.kidId; return this.travel('🌉 הולכים לבקר…', () => this.openHub(from)); }
    if (id === '@home'){ const back = this.homeBack || this.back; return this.travel('🏠 חוזרים הביתה…', () => this.open(me.id, null, back, '@hub')); }
    if (id === '@city' || id === '@city-car' || id === '@west'){
      beep(800); this.fading = true; this.fadeOut(id === '@west' ? '🤠 דוהרים למערב הפרוע…' : id === '@city-car' ? '🚗 נוסעים לעיר…' : '🏙️ יוצאים לעיר…');
      await new Promise(r => setTimeout(r, 320));
      const back = this.back, car = id === '@city-car' ? this.familyCar() : null; this.scene?.dispose(); this.scene = null; this.stopPresence();
      $('pl-fade').classList.remove('on'); this.fading = false; clearTimeout(this.fadeT);
      CityUI.open(me.id, () => { this.fading = true; this.fadeOut('🏠 חוזרים הביתה…'); show('s-place'); this.open(me.id, null, back, '@city'); }, { car, westWord: id === '@west' });
      return true;
    }
    const target = Cloud.anyKid(id); if (!target) return false;
    // מגיעים לעולם דרך הגשר "לבקר", וחוזרים ממנו לכפר, ליד הבית שלו
    const go = () => this.travel(id === me.id ? '🏠 חוזרים הביתה…' : `🏡 נכנסים לעולם של ${target.name}…`, () => {
      if (id === me.id) this.open(me.id, null, this.homeBack || this.back, '@hub');
      else this.open(id, me.id, () => this.throughGate('@hub'), '@hub');
    });
    if (id === me.id) return go();
    if (!Cloud.isLocked(id)) return go();      // בלי קוד: העולם פתוח
    const key = `kgGate_${me.id}_${id}`, saved = localStorage.getItem(key);
    if (saved && await Cloud.openGate(id, saved)) return go();
    const code = await ask({ title: `🔒 השער לעולם של ${target.name}`, text: `מה קוד הכניסה? (${target.name} יכול/ה לתת לך אותו)`, input: '', type: 'pin', ok: 'פתיחה',
      validate: async v => (await Cloud.openGate(id, v)) ? null : 'הקוד לא נכון' });
    if (!code){ return false; }
    try{ localStorage.setItem(key, code); }catch(e){}
    return go();
  },
  fadeOut(text){
    const f = $('pl-fade'); f.textContent = text; f.classList.add('on');
    clearTimeout(this.fadeT); this.fadeT = setTimeout(() => this.fadeIn(), 6000);   // ביטחון: לא נשארים תקועים
  },
  fadeIn(){
    clearTimeout(this.fadeT); this.fading = false;
    // מחכים שהעולם החדש יצויר לפחות פעמיים, ואז מאירים
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => $('pl-fade').classList.remove('on'))));
  },
  async setCode(){
    const k = this.owner, has = Cloud.gateCodes.has(k.id);
    const code = await ask({ title: '🔑 קוד הכניסה לעולם שלי', text: (has ? 'יש לך קוד, ורק מי שיודע אותו נכנס. אפשר לבחור קוד חדש, או להשאיר ריק כדי לפתוח את העולם לכולם.' : 'עכשיו העולם שלך פתוח לכל האחים. כדי לנעול, בוחרים 4 ספרות ונותנים אותן רק למי שרוצים שיבקר.'),
      input: '', type: 'pin', ok: 'שמירה', validate: v => /^[0-9]{4}$/.test(v) || (has && v === '') ? null : 'בדיוק 4 ספרות' });
    if (code === null || (code === '' && !has)) return;
    const err = await Cloud.setGateCode(k, code || null);
    if (err){ await ask({ title: 'לא נשמר', text: err }); return; }
    beep(800); this.msg(code ? '🔑 הקוד נשמר. תנו אותו למי שרוצים שיבקר' : '🔓 העולם שלך פתוח לכל האחים');
    this.mount();
  },

  // ---------- נוכחות: רואים ילדים אחרים שנמצאים באותו עולם ובאותו מקום ----------
  startPresence(){
    clearInterval(this.presT);
    Cloud.live.join(msg => this.onLive(msg), this.foreign ? this.owner?.family_id : null);
    let last = null, lastAt = 0;
    this.presT = setInterval(() => {
      if (!this.scene || document.hidden || document.getElementById('s-place')?.classList.contains('active') === false) return;
      const raw = this.scene.getPose(), pose = this.toHouse && this.arranging ? this.toHouse(this.area, raw) : raw, now = Date.now(), moved = !last || pose.some((v, i) => Math.abs(v - last[i]) > .02);
      if (!moved && now - lastAt < 2000) return;
      last = pose; lastAt = now;
      Cloud.live.send({ k: this.me.id, w: this.wkey, a: this.akey, p: pose });
    }, 250);
    this.startResident();
  },
  // מי שגר בעולם תמיד "בבית": גם כשהוא לא מחובר, הדמות שלו עומדת ליד הדלת ומנופפת למבקרים.
  // כשהוא מחובר באמת, רואים את הדמות האמיתית שלו זזה במקומה.
  startResident(){
    clearInterval(this.resT); this.ownerLiveAt = 0;
    if (this.own || this.area !== 'yard') return;
    const k = this.owner; if (!k) return;
    const info = { look: lookOf(k), worn: wornOf(k), name: `🏠 ${k.name}`, color: k.color };
    let t = 0;
    const tick = () => {
      if (!this.scene || Date.now() - this.ownerLiveAt < 5000) return;
      t += .5;
      const wave = (t % 6) < 1.5, w = wave ? Math.sin(t * 9) * .25 : 0;
      // ליד הדלת, פונה לחצר: [x,y,z, סיבוב x,y,z, רגליים, ידיים, עיניים, נשימה]
      this.scene.updateOther(k.id, info, [-3.5, 0, -1.2, 0, .3, 0, 0, 0, 0, -.32, wave ? -.2 : 0, wave ? 2.5 + w : .32, (t % 4) < .5 ? .15 : 1, Math.sin(t * 2.2) * .02]);
    };
    tick(); this.resT = setInterval(tick, 500);
  },
  onLive(m){
    if (!this.scene || !m || m.k === this.me?.id) return;
    if (m.k === this.kidId && !m.gone && !m.say) this.ownerLiveAt = Date.now();
    this.doorbell(m);
    if (this.arranging) return;      // במצב סידור לא רואים אחרים (הם רואים אותי בבית)
    if (m.say){
      // בועה של ילד אחר שנמצא כאן, ומקריאים אותה בקול (לילדים שעוד לא קוראים)
      if (m.w !== this.wkey || m.a !== this.akey || !this.scene.hasOther(m.k)) return;
      this.scene.say(m.k, m.say);
      const k = Cloud.anyKid(m.k);
      if (!isMuted() && hebrewVoice()) speak(`${k?.name || ''} אומר: ${m.say.replace(/\p{Extended_Pictographic}/gu, '')}`, 1);
      return;
    }
    if (m.gone || m.w !== this.wkey || m.a !== this.akey){ this.scene.removeOther(m.k); return; }
    const k = Cloud.anyKid(m.k); if (!k) return;
    this.scene.updateOther(m.k, { look: lookOf(k), worn: wornOf(k), name: k.name, color: k.color }, m.p);
  },
  // פעמון: אח או חבר נכנס לעולם שלי. מי שכבר היה כאן כשנכנסתי לא מצלצל
  doorbell(m){
    if (!this.own || this.hub || m.say) return;
    const now = Date.now(), here = m.w === this.wkey && !m.gone, seen = this.guests.get(m.k);
    if (!here){ this.guests.delete(m.k); return; }
    this.guests.set(m.k, now);
    if ((seen && now - seen < 30000) || now - this.openedAt < 4000) return;
    const k = Cloud.anyKid(m.k); if (!k) return;
    beep(988, .5, 'sine', .14); setTimeout(() => beep(784, .7, 'sine', .14), 380);
    this.msg(`🔔 דינג דונג! ${k.name} בביקור אצלך`);
  },
  // ---------- בועות דיבור ----------
  openChat(){
    if (this.mode !== 'play') return;
    $('pl-chat').hidden = false; $('pl-chatbtn').hidden = true;
    if (!this.touch) setTimeout(() => $('pl-chat-in').focus(), 30);
  },
  closeChat(){ $('pl-chat').hidden = true; $('pl-chatbtn').hidden = this.mode !== 'play'; $('pl-chat-in').blur(); },
  sendSay(text){
    text = String(text || '').replace(/[<>]/g, '').trim().slice(0, 60);
    if (!text || !this.scene) return;
    // מילת הקוד של המערב הפרוע: קופצים לשם מכל מקום (לא נשלחת לאחרים)
    if (CityUI.isWestCode(text)){ $('pl-chat-in').value = ''; this.closeChat(); if (!this.fading) this.throughGate('@west'); return; }
    const now = Date.now(); if (now - (this.lastSay || 0) < 700) return; this.lastSay = now;   // לא מציפים
    beep(880, .05, 'triangle');
    this.scene.say(null, text);
    Cloud.live.send({ k: this.me.id, w: this.wkey, a: this.akey, say: text });
    $('pl-chat-in').value = ''; this.closeChat();
  },
  bindChat(){
    $('pl-quick').replaceChildren(...QUICK.map(q => el('button', { class: 'pl-q', onclick: () => this.sendSay(q) }, q)));
    $('pl-emo').replaceChildren(...EMO.map(e => el('button', { class: 'pl-e', onclick: () => this.sendSay(e) }, e)));
    $('pl-chatbtn').onclick = () => { beep(650); this.openChat(); };
    $('pl-chat-x').onclick = () => this.closeChat();
    $('pl-chat-send').onclick = () => this.sendSay($('pl-chat-in').value);
    $('pl-chat-in').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') this.sendSay($('pl-chat-in').value); if (e.key === 'Escape') this.closeChat(); };
    // מדברים במקום לכתוב (אם הדפדפן תומך)
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR){
      $('pl-mic').hidden = false;
      $('pl-mic').onclick = () => {
        try{
          const r = new SR(); r.lang = 'he-IL'; r.interimResults = false; r.maxAlternatives = 1;
          $('pl-mic').classList.add('on'); $('pl-chat-in').placeholder = 'מקשיבים… 🎤';
          r.onresult = e => { $('pl-chat-in').value = e.results[0][0].transcript.slice(0, 60); };
          r.onend = () => { $('pl-mic').classList.remove('on'); $('pl-chat-in').placeholder = 'לכתוב משהו…'; };
          r.start();
        }catch(e){}
      };
    }
  },
  // נגמר זמן המשחק: סוגרים את העולם (וגם את העיר, אם היינו שם)
  shutdown(){ CityUI.shutdown?.(); this.exitFull?.(); this.scene?.dispose(); this.scene = null; this.stopPresence(); },
  stopPresence(){ clearInterval(this.presT); clearInterval(this.resT); this.presT = null; if (this.me) Cloud.live.send({ k: this.me.id, gone: true }); },

  // ---------- ג'ויסטיק ומסך מלא ----------
  get touch(){ return window.matchMedia?.('(pointer: coarse)').matches; },
  // מסך מגע (גם במחשב עם מסך מגע): מראים ג'ויסטיק וכפתורים
  get joyOn(){ return !!(window.matchMedia?.('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0); },
  renderJoy(){ const on = this.joyOn && this.mode === 'play'; $('pl-joy').hidden = !on; $('pl-act').hidden = !on; $('pl-out').hidden = this.area === 'yard'; if (this.area !== 'house') $('pl-act').textContent = '✋'; if (this.mode !== 'play') this.closeChat(); else if ($('pl-chat').hidden) $('pl-chatbtn').hidden = false; },
  bindJoy(){
    const j = $('pl-joy'), knob = j.querySelector('.knob'); let id = null;
    const set = e => {
      const r = j.getBoundingClientRect(), R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const l = Math.hypot(dx, dy);
      if (l > R){ dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.scene?.setJoy(dx / R, -dy / R);
    };
    j.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; j.setPointerCapture(id); j.classList.add('on'); set(e); });
    j.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; j.classList.remove('on'); knob.style.transform = ''; this.scene?.setJoy(0, 0); };
    j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
    $('pl-act').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); beep(700); this.scene?.action(); });
    // מסך מלא: Fullscreen API, ובאייפון (בלי תמיכה) ממלאים את החלון עם CSS
    const wrap = document.querySelector('.pl-stagewrap');
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const setFull = on => { wrap.classList.toggle('full', on); document.body.classList.toggle('sk-noscroll', on); $('pl-full').textContent = on ? '✕' : '⛶'; $('pl-full').setAttribute('aria-label', on ? 'יציאה ממסך מלא' : 'מסך מלא'); };
    $('pl-full').onclick = async () => {
      beep(600);
      if (wrap.classList.contains('full')){ if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); setFull(false); return; }
      // כל הדף (כך גם חלונות שאלה וחנות נראים)
      const root = document.documentElement, req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req){ try{ await req.call(root); }catch(e){} }
      setFull(true);
    };
    const onFs = () => { if (!fsEl() && wrap.classList.contains('full')) setFull(false); };
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
    this.exitFull = () => { if (wrap.classList.contains('full')){ if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); setFull(false); } };
  },

  bind(){
    this.bindJoy(); this.bindChat();
    window.addEventListener('pagehide', () => this.stopPresence());
    $('pl-out').onclick = () => this.go('yard');
    $('pl-play').onclick = () => this.setMode('play');
    $('pl-edit').onclick = () => this.setMode('edit');
    $('pl-rot').onclick = () => { beep(650); this.scene?.rotate(); };
    $('pl-del').onclick = () => { beep(500); this.scene?.remove(); };
    $('pl-shopbtn').onclick = () => { beep(600); this.shopOpen = !this.shopOpen; this.shopCat = this.area === 'yard' ? (this.owned().has('house') ? 'yard' : 'house') : 'furni'; this.renderShop(); if (this.shopOpen) $('pl-shop').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    $('pl-visit').onclick = () => { beep(600); this.setCode(); };
    // יוצאים מהעולם לארון, למשחקים או לדף שלי (ומשם חוזרים לחצר)
    const leaveTo = key => () => { beep(600); this.exitFull?.(); this.closeChat?.(); this.scene?.dispose(); this.scene = null; this.stopPresence(); this.nav?.[key]?.(); };
    $('pl-wardrobe').onclick = leaveTo('wardrobe');
    $('pl-games').onclick = leaveTo('games');
    $('pl-me').onclick = leaveTo('me');
    $('pl-back').onclick = () => {
      beep(500); this.exitFull?.();
      if (this.area !== 'yard'){ this.go('yard'); return; }       // מחדר: חוזרים לחצר
      this.scene?.dispose(); this.scene = null; this.stopPresence();
      (this.back || (() => {}))();
    };
  }
};
