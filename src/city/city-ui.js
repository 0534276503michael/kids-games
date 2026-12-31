// מסך העיר: יוצאים אליו מהחצר (השער הכתום "🏙️ לעיר"). חנויות, משחקים בבניינים, עבודות קטנות ורכבים.
// העיר משותפת לכל המשפחות. עם ילדים שאינם מהמשפחה או ממשפחה חברה מדברים רק במשפטים מוכנים ואימוג׳י.
import { $, show, el, ask, clean } from '../core/ui.js';
import { beep, fanfare } from '../core/fx.js';
import { Cloud } from '../cloud.js';
import { lookOf, wornOf, SLOTS } from '../avatar3d/look.js';
import { avatarEngine, has3d } from '../avatar.js';
import { QUICK, EMO } from '../place/place-ui.js';
import { PLACES, NB, HALF, ROAD, BLOCK, roadAt, blockCenter, HORSE_COATS, SADDLES } from './models.js';
import { TX as TRAIL_X, U_TOT as TRAIL_LEN } from './trail.js';
import { World } from '../world.js';
import { isMuted } from '../core/fx.js';
import { say as speak, hebrewVoice } from '../core/speech.js';
import { flyCoins } from '../reward.js';
import { FutUI, futGoals, futItems, futNotes, futSum } from './futquest-ui.js';
import { WestUI, westGoals, westDoneItems } from './westquest-ui.js';

// הבניין עם המרתף הסודי (אותו מספר בשתי הערים)
const SECRET_BUILDING = 'בניין 52';
const EMOJI_ONLY = /^[\p{Extended_Pictographic}‍️\s]{1,12}$/u;
const CAT_NAMES = { hat: '🧢 כובעים', glasses: '🕶️ משקפיים', outfit: '👕 בגדים', back: '🎒 על הגב', shoes: '👟 נעליים', pet: '🐾 חיות', house: '🏠 בית', yard: '🌳 חצר', furni: '🛋️ רהיטים', car: '🚗 רכבים', tool: '🧭 ציוד', horsecoat: '🐎 הסוס שלי', saddle: '🏇 אוכפים' };


// ---------- משימת אי המטמון ----------
const RIDDLES = {
  2: { who: '🏴‍☠️ הקפטן', q: 'לעכביש יש 8 רגליים. כפלו את זה ב-5, והוסיפו 3. זה המספר של הבניין שבו הסתרתי את המפה!', hint: 'רמז: 8 כפול 5 זה 40. ועוד 3...', ok: '🎉 נכון! המפה בבניין 43, בקומה העליונה, בסוף המסדרון ליד החלון. מספר הבניין כתוב מעל הדלת שלו.' },
  6: { who: '💀 סלע הגולגולת', q: 'אני מספר דו-ספרתי. ספרת העשרות שלי גדולה ב-1 מספרת האחדות, וסכום הספרות שלי הוא 9. מי אני?', hint: 'רמז: מספרים שסכום הספרות שלהם 9: 18, 27, 36, 45, 54, 63...', ok: '💀 הגולגולת צוחקת! חידה 1 נפתרה. לכו לבאר העתיקה (2).' },
  7: { who: '🪣 הבאר העתיקה', q: 'בחצר של הפיראט יש 3 תרנגולות ו-2 כלבים. כמה רגליים יש להם ביחד?', hint: 'רמז: לתרנגולת 2 רגליים, לכלב 4 רגליים.', ok: '🪣 מהבאר עולה בועה! חידה 2 נפתרה. לכו לטוטם (3).' },
  8: { who: '🗿 הטוטם', q: 'המשיכו את הסדרה של הטוטם: 2, 4, 8, 16, ... ?', hint: 'רמז: כל מספר הוא כפליים מהקודם.', ok: '🗿 הטוטם מחייך! חידה 3 נפתרה. לכו לספינה הטרופה (4).' },
  9: { who: '⚓ הספינה הטרופה', q: 'יש לי ידיים אבל אני לא יכול למחוא כפיים. יש לי פנים אבל אין לי אף. מה אני?', hint: 'רמז: אני תלוי על הקיר ומראה לכם מה השעה.', ok: '🗺️ כל החידות נפתרו! על המפה הופיע X. חפרו שם!' }
};
const STATION_NAMES = ['סלע הגולגולת 💀', 'הבאר העתיקה 🪣', 'הטוטם 🗿', 'הספינה הטרופה ⚓'];

// מה כתוב בפתקים שבתיק (רק מה שכבר גילו)
// המשימה הרביעית: הלונה פארק
const VOICE = '📢 קול מהרמקולים';
const LUNA_ORDER = { shoot: 7, coaster: 8, haunted: 9, wheel: 10 };
const LUNA_NAMES = { shoot: '🎯 דוכן הקליעה', coaster: '🎢 רכבת ההרים', haunted: '👻 בית הרפאים', wheel: '🎡 הגלגל הענק' };
export function lunaGoal(l){
  const s = l?.step || 0; if (!s || l.done_at) return '';
  if (s <= 5) return `למצוא כרטיס מוזהב ${s} מתוך 5 🎫 (המצפן יודע איפה)`;
  if (s === 6) return 'להביא את 5 הכרטיסים לשער של הלונה פארק 🎡';
  if (s <= 10) return `לעבור את ${Object.keys(LUNA_ORDER).map(k => LUNA_NAMES[k])[s - 7]}`;
  return 'ללכת לקרוסלה. מישהו מחכה שם... 🎠';
}
function lunaNotes(s, done){
  if (done) return [];
  const n = [];
  if (s >= 1) n.push('📜 פתק על השער: "מי שרוצה להיכנס, יביא 5 כרטיסים מוזהבים. הרוח פיזרה אותם בעיר: על גג רחוק, גבוה מעל טרמפולינה, על הגג הכי גבוה, באי, ובקצה הרציף."');
  if (s >= 7) n.push(`${VOICE}: "ברוכים הבאים! 4 אתגרים, לפי הסדר: קליעה, רכבת הרים, בית רפאים והגלגל הענק. רק מי שיעבור את כולם יפגוש אותי..."`);
  return n;
}

// המשימה השלישית: הכתר
const DANA = '👮 השוטרת דנה';
export function heistGoal(h){
  const s = h?.step || 0; if (!s || h.done_at) return '';
  return { 1: 'לעקוב אחרי העקבות הסגולות לפני שהן נעלמות 🐾', 2: 'להיכנס למחסן 7 ולעבור את הלייזרים 🚨', 3: 'לתפוס את הגנב על הגגות! (בדלת של מחסן 7) 🏃', 4: 'לפתוח את הכספת מתחת למגלשה בגן השעשועים 🔐', 5: 'להחזיר את הכתר לשוטרת דנה בכיכר 👑' }[s] || '';
}
// משימה שהסתיימה: הפתקים שלה נמחקים. נשאר רק הרמז שמוביל למשימה הבאה, עד שמתחילים אותה
function heistNotes(s, done, nextStarted){
  const n = [];
  if (done) return nextStarted ? [] : [`${DANA}: "בתיק של ראקי היה כרטיס ישן ללונה פארק הנטוש, בקצה המזרחי של העיר. אומרים שבלילות נדלקים שם אורות... 🎡 המצפן יראה לכם את הדרך."`];
  if (s >= 1) n.push(`${DANA}: "מישהו גנב את הכתר של העיר מהכיכר! הוא השאיר עקבות סגולות... אבל הן נעלמות מהר!"`);
  if (s >= 2) n.push('🐾 העקבות הובילו למחסן 7, בצד המערבי של העיר.');
  if (s >= 3) n.push('📝 הפתק בשולחן: "חה חה! לא תתפסו אותי! 🦝 — ראקי". הוא ברח על הגגות!');
  if (s >= 4) n.push('🦝 ראקי: "בסדר, בסדר! הכתר בכספת שמתחת למגלשה בגן השעשועים. הכספת מנגנת שיר: תזכרו את הצבעים!"');
  return n;
}

// המשימה של בִּיפּ: מה עושים עכשיו, ומה בִּיפּ אמר
const BIP = '🤖 בִּיפּ';
const PART_LIST = [['📡', 'חיישן', 7, 3, 'החיישן'], ['🔦', 'לייזר', 3, 4, 'הלייזר'], ['🎛️', 'לוח בקרה', 9, 5, 'לוח הבקרה'], ['💎', 'יהלום כוח', 1, 6, 'יהלום הכוח'], ['🔋', 'תא דלק', null, 8, 'תא הדלק']];
export function missionGoal(m){
  const s = m?.step || 0;
  if (!s || m.done_at) return '';
  return { 1: 'לפתור את החידה של בִּיפּ בגן הגדול 🤖', 2: 'למצוא את החלק שנפל לבניין שהמספר שלו הוא תשובת החידה 🏢', 3: 'הגלאי מצפצף! ללכת לפי האותות ולמצוא את החלק הבא 📡', 4: 'הגלאי מצפצף שוב! עוד חלק מחכה איפשהו 📡', 5: 'הגלאי מראה למעלה... גבוה מאוד ⬆️📡', 6: 'לחזור לבִּיפּ עם כל החלקים 🤖', 7: 'למצוא את תא הדלק במעבדה הסודית 🔬', 8: 'לחזור לבִּיפּ ולשגר את החללית 🚀' }[s] || '';
}
function missionNotes(s){
  const n = [];
  if (s >= 1) n.push(`${BIP}: "החללית שלי התרסקה! 5 חלקים עפו לכל עבר. בלי חלקים לא אוכל לחזור הביתה, לכוכב ציפציף."`);
  if (s >= 2) n.push(`${BIP}: "החלק הראשון נפל לבניין 25. הוא עף פנימה מהחלון של הקומה הראשונה!"`);
  if (s >= 3) n.push(`${BIP}: "בכל חלק חרוטה ספרה. תזכרו אותן לפי הסדר שבו מצאתם!"`);
  if (s >= 6) n.push(`${BIP}: "פעם, כשנחתתי פה, בניתי מעבדה סודית מתחת לעיר. נכנסים אליה במעלית שבלובי של כל בניין, עם קוד: הספרות מהחלקים, לפי הסדר."`);
  if (s >= 8) n.push(`${BIP}: "כדי לשגר צריך את מילת הקסם: האות הראשונה של כל חלק, לפי הסדר שבו מצאתם."`);
  return n;
}

function bagNotes(s, found){
  const n = [];
  if (found) return n;
  if (s >= 1) n.push('🏴‍☠️ הקפטן: "קברתי אוצר של 1000 מטבעות באי רחוק, בים הצפון-מערבי. את המפה החבאתי באחד מבנייני העיר."');
  if (s >= 2) n.push('🏴‍☠️ הקפטן: "המפה בבניין 43, בקומה העליונה, בסוף המסדרון ליד החלון."');
  if (s >= 3) n.push('🗺️ על המפה כתוב: "המפתחות על הגג של הבניין הכי גבוה בעיר. אין שם סולם..."');
  if (s >= 3) n.push('🗺️ על המפה כתוב: "הספינה עוגנת במפרץ, בפינה הצפון-מערבית. מפליגים צפון-מערב עד האי."');
  if (s >= 5) n.push('🏝️ באי יש ארבע תחנות, ופותרים אותן לפי הסדר: 💀 ← 🪣 ← 🗿 ← ⚓');
  if (s >= 9) n.push('🪏 יש לי את האת של הקפטן! על המפה הופיע X. צריך לחפור שם!');
  return n;
}
export function questGoal(q){
  const s = q?.step || 0;
  if (s === 0) return '';
  if (s === 1) return 'תגידו לקפטן בנמל את התשובה לחידה 💬⚓';
  if (s === 2) return 'המפה מחכה בבניין 43 🏢, בקומה העליונה, בסוף המסדרון ליד החלון';
  if (s === 3) return 'המפתחות לספינה: על הגג של הבניין הכי גבוה בעיר 🔑. אבל אין שם סולם... צריך להבין איך עולים לשם...';
  if (s === 4) return 'לכו לספינה השחורה במפרץ ⚓, והפליגו צפון-מערב לאי המטמון 🏝️';
  if (s === 8) return 'באי: היכנסו לספינה הטרופה ⚓ וטפסו עד האת';
  if (s < 9) return `באי: פתרו את חידה ${s - 4} מתוך 3, ב${STATION_NAMES[s - 5]}`;
  return q.treasure_at ? '' : 'חפרו במקום שמסומן ב-X באי ⛏️';
}

const WEST_CODE = 3964819739;
export const CityUI = {
  ...FutUI,
  ...WestUI,
  kidId: null, scene: null, back: null, spawn: null, info: {}, lastSay: {},

  get me(){ return Cloud.kid(this.kidId); },
  get touch(){ return window.matchMedia?.('(pointer: coarse)').matches; },
  // מסך מגע (גם במחשב עם מסך מגע): מראים ג'ויסטיק וכפתורים
  get joyOn(){ return !!(window.matchMedia?.('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0); },

  open(kidId, back, opts = {}){
    this.quest = this.quest?.kid === kidId ? this.quest : { kid: kidId, step: 0 };
    Cloud.questGet({ id: kidId }).then(q => { this.quest = { ...q, kid: kidId }; this.scene?.setQuest?.(q.step || 0); this.questChip(); });
    this.mission = this.mission?.kid === kidId ? this.mission : { kid: kidId, step: 0 };
    this.heist = this.heist?.kid === kidId ? this.heist : { kid: kidId, step: 0 };
    this.luna = this.luna?.kid === kidId ? this.luna : { kid: kidId, step: 0 };
    Cloud.lunaGet({ id: kidId }).then(l => { this.luna = { ...l, kid: kidId }; this.scene?.setLuna?.(l.step || 0, l.done_at); this.cTgL = undefined; this.questChip(); });
    Cloud.heistGet({ id: kidId }).then(h => { this.heist = { ...h, kid: kidId }; this.scene?.setHeist?.(h.step || 0, h.done_at); this.questChip(); });
    this.futLoad(kidId); this.westLoad(kidId);
    Cloud.missionGet({ id: kidId }).then(m => { this.mission = { ...m, kid: kidId }; this.scene?.setMission?.(m.step || 0, m.done_at); this.questChip(); });
    this.world = opts.world || 'main'; this.westWord = false;
    if (opts.westWord){ this.world = 'west'; this.westWord = true; if (!this.hasHorse()) this.tempHorse = kidId; }
    Cloud.city.world = this.world;
    this.inside = false; this.kidId = kidId; this.back = back; this.spawn = null;
    if (opts.westWord){ const w = this.westEntry(); this.trailState = w.state; this.spawn = w.spawn; } this.startCar = opts.car || null; this.resumeJob = null; this.actK = null;
    if (window.__kgTestClient) window.__kgCity = this;
    show('s-city'); this.render(); this.mount();
  },
  render(){
    const k = this.me; if (!k) return;
    $('ct-title').textContent = this.world === 'future' ? '🚀 עיר העתיד' : this.world === 'west' ? '🤠 המערב הפרוע' : '🏙️ העיר';
    // בתוך בניין: בלי מפה, כוכבים, צופר ודיבור; רואים באיזו קומה
    ['ct-map', 'ct-stars', 'ct-chatbtn'].forEach(id => $(id).hidden = !!this.inside); $('ct-floor').hidden = !this.inside; this.questChip?.();
    if (this.inside){ $('ct-horn').hidden = true; $('ct-job').hidden = true; $('ct-arrow').hidden = true; }
    $('ct-coins').textContent = `🪙 ${k.coins || 0}`;
    if (this.inside){ $('ct-hint').textContent = this.touch ? 'העיגול: למעלה הולכים קדימה, לצדדים מסתובבים. הכפתור הצהוב: לשבת, לשכב, להדליק טלוויזיה או מנורה, לנגן, או לקפוץ. יוצאים מהדלת בלובי'
      : 'חיצים: למעלה ולמטה הולכים, ימינה ושמאלה מסתובבים. רווח או הכפתור הצהוב: לשבת, לשכב, להדליק טלוויזיה או מנורה, לנגן, או לקפוץ. ליד הדלפק: לדבר עם הפקידה 💬. F: מסך מלא. יוצאים מהדלת בלובי'; const on = this.joyOn; $('ct-joy').hidden = !on; $('ct-act').hidden = !on; $('ct-act').classList.remove('desk'); return; }
    $('ct-hint').textContent = this.touch ? 'הולכים עם העיגול. הכפתור הצהוב: 🚗 להיכנס לרכב, 🚶 לצאת, 🦘 לקפוץ. יש סולמות צהובים לגגות, וכל יום מסתתרים בעיר 12 כוכבים ⭐'
      : 'חיצים: הולכים ונוהגים. רווח: נכנסים לרכב או יוצאים, ובכל מקום אחר קופצים. H: צופר. Enter: לדבר. F: מסך מלא. יש סולמות צהובים לגגות, וכל יום מסתתרים בעיר 12 כוכבים ⭐';
    const on = this.joyOn; $('ct-joy').hidden = !on; $('ct-act').hidden = !on; $('ct-act').classList.remove('desk');
  },
  async mount(){
    const tok = this.tok = {};
    this.scene?.dispose(); this.scene = null;
    await avatarEngine(); if (tok !== this.tok) return;
    if (!has3d()){ $('ct-stage').replaceChildren(el('p', { class: 'pl-no3d' }, 'המכשיר הזה לא תומך בתלת-ממד 😕')); return; }
    const { mountCity } = await import('./city.js'); if (tok !== this.tok) return;
    const me = this.me;
    const keep = !!this.oldScene;
    this.scene = mountCity($('ct-stage'), {
      look: lookOf(me), worn: wornOf(me), items: Cloud.items, spawn: this.spawn, startCar: this.spawn ? null : this.startCar, familyColor: me.color, shipIsland: !!this.shipIsland, world: this.world, spawnCar: this.spawnCar || null, hwState: this.hwState || null, keep, held: this.oldScene?.held?.() || this.held || null, onHighway: (k, info) => this.highwayEvent(k, info), onPortal: () => { beep(400, .1); setTimeout(() => beep(1200, .15), 100); this.msg('🌀 ווווש! שער טלפורטציה'); }, onPad: () => { beep(500, .05); setTimeout(() => beep(1000, .1), 60); },
      ownedCars: Cloud.items.filter(i => i.category === 'car' && Cloud.owns(me.id, i.id)).map(i => i.id),
      onPlace: p => this.enter(p), onEnterApt: e => this.enterApt(e), onMsg: t => this.msg(t), onChat: () => this.openChat(),
      onJob: label => this.jobBar(label), onJobDone: kind => this.jobDone(kind), onHud: h => this.hud(h),
      onDigStroke: (n, N) => { beep(180 + n * 25, .12, 'square'); setTimeout(() => beep(120, .08, 'triangle'), 120); this.msg(n < N ? `🪏 חופרים... ${n}/${N}` + (n === N - 2 ? ' עוד קצת!' : '') : '💥 בום! פגעתם במשהו קשה!'); },
      onBump: () => beep(140, .08, 'square'), onHorn: () => { beep(440, .18, 'square'); setTimeout(() => beep(440, .18, 'square'), 220); },
      onJump: () => beep(620, .06), onPara: () => this.once('para', '☂️ המטרייה נפתחה! אפשר לרחף ולכוון'), onRoof: () => this.once('roof', '🏙️ על הגג! אפשר לקפוץ ולרחף למטה עם מטרייה'),
      stars: { seed: this.today(), got: this.starsGot() }, onStar: id => this.star(id),
      quest: this.quest, onQuest: k => this.questEvent(k), mission: this.mission, onMission: id => this.missionPart(id), heist: this.heist, onTrail: (k, i) => this.trailEvent(k, i), luna: this.luna, onLuna: (k, i) => this.lunaEvent(k, i), fut: this.fut ? { m: this.fut.m, wait4: this.futWait() } : null, onFut: (k, i) => this.futEvent(k, i),
      hints: () => this.hints(), onSkip: () => this.capSkip?.(),
      horse: this.horseInfo(), trailState: this.trailState || null, onRide: (k, info) => this.trailEv(k, info),
      kidSeed: this.kidId, onWest: (k, info) => this.westEv(k, info)
    });
    this.trailState = null; this.scene.westDone?.(this.wd(1));
    if (this.arriveAt){ const en = this.scene.entranceOf?.(this.arriveAt); this.arriveAt = null; if (en) this.scene.placeAt?.(en.x, en.z + .9, 0); }
    this.startPresence();
    if (this.resumeJob){ this.scene.startJob(this.resumeJob.kind, this.resumeJob); this.resumeJob = null; }
    this.shipIsland = false; this.spawnCar = null; this.hwState = null; this.held = null;
    if (this.oldScene){ const os = this.oldScene, oc = this.oldCanvas; this.oldScene = this.oldCanvas = null; requestAnimationFrame(() => requestAnimationFrame(() => { os.dispose(); oc?.remove(); })); }
    if (window.__kgTestClient) window.__kgCityScene = this.scene;
    this.starsChip(); this.questChip();
  },
  today(){ const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },
  starsKey(){ return `kgStars_${this.kidId}_${this.today()}`; },
  starsGot(){ try{ return new Set(JSON.parse(localStorage.getItem(this.starsKey()) || '[]')); }catch(e){ return new Set(); } },
  star(id){
    const got = this.starsGot(); got.add(id); try{ localStorage.setItem(this.starsKey(), JSON.stringify([...got])); }catch(e){}
    const info = this.scene?.starsInfo(); fanfare();
    this.msg(info && info.got >= info.total ? '🌟 מצאת את כל הכוכבים של היום! מחר יהיו חדשים' : `⭐ מצאת כוכב! ${info?.got}/${info?.total}`);
    this.starsChip();
  },
  starsChip(){ const i = this.scene?.starsInfo(); $('ct-stars').textContent = i ? `⭐ ${i.got}/${i.total}` : ''; },
  once(k, t){ const key = 'kgCityTip_' + k; if (localStorage.getItem(key)) return; try{ localStorage.setItem(key, '1'); }catch(e){} this.msg(t); },
  msg(t){ const m = $('ct-msg'); m.textContent = t; m.classList.add('on'); clearTimeout(this.msgT); this.msgT = setTimeout(() => m.classList.remove('on'), 2800); },

  // ---------- בתוך בניין מגורים ----------
  async enterApt(e){
    const me = this.me;
    if (this.westClosed()) return;
    beep(700); this.spawn = { x: e.x, z: e.z + .6, ry: 0 }; this.resumeJob = this.scene?.jobState(); this.stopPresence(); this.closeChat(); this.toggleMap(false);
    this.scene?.dispose(); this.scene = null; this.inside = true; this.render();
    const tok = this.tok = {};
    const { mountInterior } = await import('./interior.js'); if (tok !== this.tok) return;
    this.scene = mountInterior($('ct-stage'), {
      seed: e.seed, name: e.name, look: lookOf(me), worn: wornOf(me), items: Cloud.items,
      treasure: e.name === 'בניין 43' ? { step: this.quest.step || 0 } : null, onChest: cb => this.mapChest(cb),
      mission: this.mission.done_at ? null : { step: this.mission.step || 0 }, onPart: (id, cb) => this.missionPart(id, cb), onElevator: cb => this.elevator(cb),
      secret: e.name === SECRET_BUILDING && this.world !== 'west', onTalk: cb => this.clerkTalk(e, cb),
      onCellar: down => setTimeout(() => this.msg(down ? '🕯️ מרתף ישן וחשוך... יש פה ארון עץ גדול' : '🏢 חזרתם ללובי'), 400),
      onWardrobe: () => { beep(300, .3, 'sawtooth'); setTimeout(() => beep(200, .4, 'sawtooth'), 300); this.msg('😮 הארון נפתח... ומאחוריו יש מערה!'); },
      onSecret: () => this.secretPassage(),
      onLab: inLab => setTimeout(() => this.msg(inLab ? '🔬 המעבדה הסודית! כדי לחזור: המעלית הירוקה מאחוריכם 🛗' : '🛗 חזרתם ללובי. היציאה לעיר בדלת הראשית 🚪'), 700),
      onExit: () => { beep(600); this.inside = false; this.scene?.dispose(); this.scene = null; this.render(); this.mount(); },
      onHud: h => this.insideHud(h), onNote: f => beep(f, .35, 'triangle'),
      onAct: k => k === 'jump' ? beep(620, .06) : beep({ sit: 500, sleep: 300, tv: 900, lamp: 1000, play: 700, bathe: 400 }[k] || 600, .08)
    });
    if (window.__kgTestClient) window.__kgCityScene = this.scene;
    this.once('inside', '🏢 נכנסת לבניין! למעלה/למטה הולכים, ימינה/שמאלה מסתובבים. המדרגות בצד ימין של הלובי');
  },
  // שואלים את הפקידה שאלה. רק בבניין אחד בכל עיר, שאלה עם המילה "מרתף" חושפת את הדלת
  async clerkTalk(e, cb){
    const q = await ask({ title: '💁 הפקידה', text: 'שלום! במה אפשר לעזור? אפשר לשאול אותי כל שאלה 😊', input: '', ok: '💬 לשאול' });
    if (!q){ cb(false); return; }
    const secret = e.name === SECRET_BUILDING && this.world !== 'west', cellar = /מרתף/.test(q);   // במערב אין (כרגע) מעבר סודי
    let ans;
    if (cellar && secret) ans = '🤫 ששש... איך ידעתם על המרתף? הדלת שם, בקיר ליד המדרגות. רק אל תספרו לאף אחד!';
    else if (cellar) ans = '🤔 מרתף? בבניין הזה אין מרתף...';
    else if (/מעלית/.test(q)) ans = '🛗 המעלית בצד, ליד תיבות הדואר.';
    else if (/מדרגות|קומה/.test(q)) ans = '🪜 המדרגות בצד ימין של הלובי. יש פה 2 קומות.';
    else if (/שלום|היי|מה נשמע|מה שלומך/.test(q)) ans = '😊 שלום גם לך! הכול טוב, תודה ששאלת.';
    else ans = ['😊 שאלה טובה! אני לא בטוחה...', '☕ אני כאן כל יום מהבוקר. אין לי מושג!', '🤷‍♀️ את זה כדאי לשאול את השכנים למעלה.'][Math.floor(Math.random() * 3)];
    await ask({ title: '💁 הפקידה', text: ans, ok: '👍' });
    if (cellar && secret){ beep(400, .2); setTimeout(() => beep(260, .3), 200); }
    cb(cellar && secret);
  },
  // סוף המערה: עוברים לעולם השני, ויוצאים מהדלת של אותו בניין שם
  secretPassage(){
    if (!this.inside) return;
    beep(500, .2); setTimeout(() => beep(900, .2), 150); setTimeout(() => beep(1400, .4), 300);
    const to = this.world === 'future' ? 'main' : 'future';
    this.inside = false; this.scene?.dispose(); this.scene = null; this.resumeJob = null;
    this.world = to; Cloud.city.world = to; this.spawn = null; this.arriveAt = SECRET_BUILDING; this.hwState = null; this.spawnCar = null;
    this.render(); this.mount();
    setTimeout(() => this.msg(to === 'future' ? '🌀 ווווש... יצאתם בעיר העתיד! 🚀' : '🌀 ווווש... חזרתם לעיר הישנה! 🏙️'), 900);
  },
  insideHud(h){
    // במחשב: הכפתור הצהוב מופיע גם בתוך הבניין (בלי העיגול), אפשר ללחוץ עליו בעכבר, וכתוב עליו רווח
    if (!this.joyOn && $('ct-act').hidden){ $('ct-act').hidden = false; $('ct-act').classList.add('desk'); }
    const icons = { talk: '💬', knock: '✊', cellar: '🚪', part: '✋', elevator: '🛗', chest: '🧰', stand: '🧍', sit: '🪑', sleep: '🛏️', play: '🎮', bathe: '🛁', tv: '📺', lamp: '💡', jump: '🦘' };
    if (h.act !== this.actK){ this.actK = h.act; $('ct-act').textContent = icons[h.act] || '✋'; }
    $('ct-floor').textContent = h.cellar ? '🕯️ מרתף' : h.lab ? '🔬 מעבדה' : h.floor ? `🏢 קומה ${h.floor}` : '🏢 לובי';
  },

  // ---------- משימת אי המטמון ----------
  // 🎒 התיק: תמיד בפינה. מהבהב כשנכנס אליו משהו חדש
  questChip(){
    const s = (this.quest?.step || 0) + (this.mission?.step || 0) * 100 + (this.heist?.step || 0) * 10000 + (this.luna?.step || 0) * 1e6 + futSum(this.fut) * 1e8, seen = +(localStorage.getItem('kgBag_' + this.kidId) || 0);
    $('ct-quest').hidden = false; $('ct-quest').classList.toggle('new', s > seen);
  },
  async advance(to, answer){
    const r = await Cloud.questStep(this.me, to, answer);
    if (r?.ok){ this.quest.step = r.step; this.scene?.setQuest?.(r.step); this.questChip(); }
    return r;
  },
  // חידה עם תשובה: השרת בודק. אחרי 2 טעויות מופיע רמז
  async riddle(to){
    const R = RIDDLES[to]; let wrong = 0;
    const ans = await ask({ title: R.who, text: R.q, input: '', ok: 'זאת התשובה!',
      validate: async v => { const r = await this.advance(to, v); if (r?.ok) return null; if (r?.error) return r.error; wrong++; return wrong >= 2 ? `לא נכון. ${R.hint}` : 'לא נכון, נסו שוב 🤔'; } });
    if (ans === null || ans === undefined || this.quest.step < to) return false;
    fanfare(); this.msg(R.ok); return true;
  },
  // הקפטן מדבר בבועות, ורק אחרי שאומרים לו משהו (💬). את התשובה לחידה אומרים לו בבועה
  captain(){
    const now = Date.now(); if (now - (this.parrotT || 0) < 15000) return; this.parrotT = now;
    this.scene?.captainSay?.('🦜 קראאא! אהוי! אהוי!'); beep(1300, .05, 'square'); setTimeout(() => beep(1600, .05, 'square'), 120);
  },
  // רמזים מהולכי רגל: רק למשימה שעוד לא התחילה, וכשאין משימה אחרת באמצע
  hints(){
    if (this.world !== 'main') return {};
    const q = this.quest?.step || 0, m = this.mission?.step || 0, h = this.heist?.step || 0, qOn = q > 0 && !this.quest?.treasure_at, mOn = m > 0 && !this.mission?.done_at, hOn = h > 0 && !this.heist?.done_at;
    const l = this.luna?.step || 0, lOn = l > 0 && !this.luna?.done_at;
    return { pirate: q === 0 && !mOn && !hOn && !lOn, bip: m === 0 && !qOn && !hOn && !lOn, crown: h === 0 && !qOn && !mOn && !lOn, luna: !!this.heist?.done_at && l === 0 && !qOn && !mOn };
  },
  // הקפטן מדבר: הדמות לא זזה עד שהוא מסיים. הכפתור הצהוב / רווח מדלגים לבועה הבאה
  capTalk(lines){
    clearTimeout(this.capT); const seq = [...lines]; window.speechSynthesis?.cancel?.();
    this.scene?.freeze?.(true);
    const next = () => { clearTimeout(this.capT); const t = seq.shift(); if (!t || !this.scene?.captainSay){ this.capSkip = null; this.scene?.freeze?.(false); return; } this.scene.captainSay(t);
      if (!isMuted() && hebrewVoice()) speak(t.replace(/\p{Extended_Pictographic}/gu, ''), .95);
      this.capT = setTimeout(next, Math.min(9000, 3500 + t.length * 90) + 300); };
    this.capSkip = () => { window.speechSynthesis?.cancel?.(); beep(800, .04); next(); };
    next();
  },
  async captainHear(text){
    const s = this.quest.step || 0, R = RIDDLES[2];
    if (s === 0){
      await this.advance(1); this.capWrong = 0;
      return this.capTalk(['🏴‍☠️ אהוי, מלח צעיר! אני הקפטן זקן-כסף.', 'לפני הרבה שנים קברתי אוצר של 1000 מטבעות באי רחוק, בים הצפון-מערבי! 💰', 'את מפת המטמון החבאתי באחד מבנייני העיר...', 'רק מי שפותר את החידה שלי יגלה איפה. 🤔', R.q, 'נו? תגיד לי את התשובה! 💬']);
    }
    if (s === 1){
      if (!/\d/.test(text)) return this.capTalk(['🏴‍☠️ החידה שלי, מלח:', R.q, 'תגיד לי מספר! 💬']);
      const r = await this.advance(2, text.replace(/[^\d]/g, ''));
      if (r?.ok){ fanfare(); return this.capTalk(['🏴‍☠️ אהההוי! נכון מאוד! 🎉', 'המפה בבניין 43, בקומה העליונה, בסוף המסדרון ליד החלון.', 'מספר הבניין כתוב מעל הדלת שלו. 🏢']); }
      this.capWrong = (this.capWrong || 0) + 1; beep(160, .25, 'square');
      return this.capTalk(this.capWrong >= 2 ? ['🏴‍☠️ לא נכון, מלח...', R.hint] : ['🏴‍☠️ חה! לא נכון. נסה שוב! 🦜']);
    }
    const say = { 2: ['🏴‍☠️ לכו לבניין 43!', 'המפה בקומה העליונה, בסוף המסדרון ליד החלון.'], 3: ['🏴‍☠️ מצאתם את המפה? יופי!', 'את המפתחות של הספינה השארתי על הגג של הבניין הכי גבוה בעיר...', 'אבל אין שם סולם... תצטרכו להבין איך עולים לשם... 🤔'], 4: ['🏴‍☠️ יש לכם את המפתחות! 🔑', 'הספינה השחורה שלי עוגנת ליד הרציף הצפוני.', 'הפליגו צפון-מערב עד שתראו אי עם דקלים! 🏝️'] }[s]
      || (s < 8 ? ['🏴‍☠️ באי יש חידות, לפי הסדר. כל חידה פותחת את הבאה.', 'בהצלחה, מלח! ⚓'] : s === 8 ? ['🏴‍☠️ הספינה הטרופה! היכנסו לתוכה...', 'האת שלי מחכה למעלה, על הסיפון. אבל זהירות מהקרשים הרקובים! 🪵'] : this.quest.treasure_at ? ['🏴‍☠️ מצאת את האוצר שלי!', 'אתה פיראט אמיתי! 🏆'] : ['🏴‍☠️ יש לכם את האת!', 'עכשיו חפרו ב-X שעל המפה, באי! ⛏️']);
    this.capTalk(say);
  },
  async station(n){
    const s = this.quest.step || 0, to = 5 + n;
    if (s < 5){ this.msg('🗿 על האבן חרוטה חידה... אבל קודם צריך להגיע לאי עם מפת המטמון'); return; }
    if (n === 4 && s >= 8) return this.enterWreck();
    if (s >= to){ this.msg(n === 4 ? '⚓ את האת כבר לקחתם מהספינה הטרופה 🪏' : `✅ החידה של ${STATION_NAMES[n - 1]} כבר נפתרה`); return; }
    if (s < to - 1){ this.msg(`🔒 קודם צריך לפתור את חידה ${s - 4}, ב${STATION_NAMES[s - 5]}`); return; }
    await this.riddle(to);
  },
  async dig(){
    if ((this.quest.step || 0) < 9){ this.msg('⛏️ אין פה שום סימן... ואין לכם גם במה לחפור'); return; }
    const ok = await ask({ title: '🪏 לחפור כאן?', text: 'זה המקום שמסומן ב-X! יש לכם את האת של הקפטן.', ok: '🪏 לחפור!' }); if (!ok) return;
    this.msg(this.joyOn ? '🪏 לחצו על הכפתור הצהוב שוב ושוב כדי לחפור!' : '🪏 לחצו על רווח שוב ושוב כדי לחפור!');
    await new Promise(res => this.scene?.startDig ? this.scene.startDig(res) : res());
    beep(300, .2, 'square'); setTimeout(() => beep(200, .3, 'square'), 200);
    const r = await Cloud.claimTreasure(this.me);
    if (r.error){ this.msg(r.error); return; }
    this.scene?.openChest?.(r.paid);
    setTimeout(() => {
      if (r.paid > 0){ fanfare(); setTimeout(fanfare, 600); flyCoins(r.paid); this.quest.treasure_at = new Date().toISOString(); this.render(); this.msg('🏆 מצאתם את המטמון של הקפטן! 🪙 +1000 מטבעות!'); }
      else this.msg(`📦 התיבה ריקה... את המטמון כבר מצאתם${r.found_at ? ' ב-' + new Date(r.found_at).toLocaleDateString('he-IL') : ''}. 😉`);
    }, 1900);
  },
  async questEvent(k){
    const s = this.quest.step || 0;
    if (k === 'keys' && s === 3){ const r = await this.advance(4); if (r?.ok){ fanfare(); this.msg('🔑 מצאתם את המפתחות של הספינה! עכשיו למפרץ ⚓'); } }
    if (k === 'island' && s === 4){ const r = await this.advance(5); if (r?.ok){ fanfare(); this.msg('🏝️ הגעתם לאי המטמון! חפשו את ארבע התחנות, לפי הסדר, ופתחו את המפה 📜'); } }
  },
  async mapChest(cb){
    const s = this.quest.step || 0;
    if (s < 2){ this.msg('🔒 תיבה נעולה, ישנה מאוד... אולי מישהו בנמל יודע משהו עליה'); cb(false); return; }
    if (s > 2){ this.msg('📦 התיבה ריקה. את המפה כבר לקחתם 🗺️'); cb(false); return; }
    const r = await this.advance(3);
    if (!r?.ok){ cb(false); return; }
    cb(true); fanfare(); this.msg('🗺️ מצאתם את מפת המטמון!');
    setTimeout(() => this.showMap(), 1300);
  },
  // 🎒 התיק: שלוש לשוניות (עכשיו, חפצים, פתקים). רק מה ששייך לעולם הנוכחי; פתקים של משימה שהסתיימה נמחקים.
  // כל חפץ הוא כפתור: חפץ עם שימוש עושה אותו (מפה, מצפן, גלאי), וכל השאר פותחים כרטיס קטן. נקודה אדומה = חדש
  openQuest(tab){
    beep(650);
    const s = this.quest.step || 0, found = !!this.quest.treasure_at;
    const ms = this.mission?.step || 0, mDone = !!this.mission?.done_at;
    const hs = this.heist?.step || 0, hDone = !!this.heist?.done_at, ls = this.luna?.step || 0, lDone = !!this.luna?.done_at;
    try{ localStorage.setItem('kgBag_' + this.kidId, String(s + ms * 100 + hs * 10000 + ls * 1e6 + futSum(this.fut) * 1e8)); }catch(e){} this.questChip();
    const fut = this.world !== 'main', wst = this.world === 'west';
    const goals = (wst ? westGoals(this.west) : fut ? futGoals(this.fut) : [questGoal(this.quest), missionGoal(this.mission), heistGoal(this.heist), lunaGoal(this.luna)]).filter(Boolean);
    // החפצים: בכל עולם רק החפצים של המשימות שלו, והמזכרות ממשימות שהסתיימו בשני העולמות
    const st = this.scene?.starsInfo?.(), on = k => this.toolOn(k);
    const main = [
      s >= 3 && !found && { icon: '🗺️', name: 'מפת המטמון', fn: () => this.showMap() },
      s >= 4 && !found && { icon: '🔑', name: 'מפתחות הספינה', info: 'המפתחות של הספינה השחורה ⚓' },
      ms >= 1 && !mDone && { icon: '📡', name: 'הגלאי של בִּיפּ', tool: 'det', fn: () => this.toolToggle('det', '📡 הגלאי') },
      ...(mDone ? [] : PART_LIST.filter(p => ms >= p[3]).map(p => ({ icon: p[0], name: p[1], digit: p[2], info: p[2] != null ? `חלק מהחללית של בִּיפּ. חרוטה עליו הספרה ${p[2]}` : 'חלק מהחללית של בִּיפּ 🚀' }))),
      hs >= 3 && !hDone && { icon: '📝', name: 'הפתק של הגנב', info: '"חה חה! לא תתפסו אותי! 🦝 — ראקי"' },
      hs >= 5 && !hDone && { icon: '👑', name: 'הכתר של העיר', info: 'הכתר של העיר! צריך להחזיר אותו למקום 👑' },
      ls >= 2 && !lDone && { icon: '🎫', name: `כרטיסים מוזהבים: ${Math.min(5, ls - 1)}/5`, info: `כרטיסים מוזהבים ללונה פארק: ${Math.min(5, ls - 1)} מתוך 5 🎡` }
    ];
    const done = [
      found && { icon: '🏆', name: 'מטבע זהב מהאוצר', info: 'מטבע זהב מהאוצר של הקפטן. אתם פיראטים אמיתיים! 🏴‍☠️' },
      mDone && { icon: '🛸', name: 'מזכרת מכוכב ציפציף', info: 'מזכרת מבִּיפּ, שחזר הביתה לכוכב ציפציף 🚀' },
      hDone && { icon: '🏅', name: 'מדליית בלש מהמשטרה', info: 'מדליית בלש מהשוטרת דנה. אתם הבלשים הכי טובים בעיר!' },
      lDone && { icon: '🎪', name: 'כרטיס VIP ללונה פארק', info: 'כל המתקנים בלונה פארק שלכם, מתי שתרצו 🎡' }
    ];
    const fi = futItems(this.fut);
    const items = [
      Cloud.owns(this.me?.id, 'compass') && { icon: '🧭', name: 'מצפן', tool: 'compass', fn: () => this.toolToggle('compass', '🧭 המצפן') },
      ...(wst ? [] : fut ? fi.filter(i => !i.done) : main), ...done, ...fi.filter(i => i.done), ...westDoneItems(this.west),
      st && { icon: '⭐', name: `כוכבי היום ${st.got}/${st.total}`, info: `כל יום מסתתרים בעיר ${st.total} כוכבים חדשים. היום מצאתם ${st.got} ⭐`, keep: true },
      { icon: '🪙', name: `${this.me?.coins || 0} מטבעות`, info: `יש לכם ${this.me?.coins || 0} מטבעות. קונים בהם בחנויות בעיר ובארון שלי 👕`, keep: true }
    ].filter(Boolean);
    const notes = wst ? [] : fut ? futNotes(this.fut) : [...bagNotes(s, found), ...heistNotes(hs, hDone, ls > 0), ...lunaNotes(ls, lDone), ...(mDone ? [] : missionNotes(ms))];
    // מה חדש: מה שעוד לא נראה בתיק (המטבעות והכוכבים משתנים כל הזמן, אז לא נחשבים)
    const key = 'kgBagSeen_' + this.kidId; let seen;
    try{ seen = new Set(JSON.parse(localStorage.getItem(key) || '[]')); }catch(e){ seen = new Set(); }
    const first = !seen.size, ik = it => 'i' + it.icon + it.name, isNew = k => !first && !seen.has(k);
    const newItems = items.filter(it => !it.keep && isNew(ik(it))).length, newNotes = notes.filter(t => isNew('n' + t)).length;
    try{ localStorage.setItem(key, JSON.stringify([...new Set([...seen, ...items.filter(it => !it.keep).map(ik), ...notes.map(t => 'n' + t)])].slice(-300))); }catch(e){}
    $('ct-qtext').replaceChildren(...(goals.length ? goals.map(g => el('div', {}, `🎯 ${g}`)) : [el('div', { class: 'muted' }, 'אין משימה כרגע... אולי כדאי לדבר עם אנשים בעיר 👀')]));
    $('ct-bag').replaceChildren(...items.map(it => {
      const off = it.tool && !on(it.tool);
      return el('button', { class: 'ct-bagit' + (it.fn ? ' click' : '') + (off ? ' off' : '') + (!it.keep && isNew(ik(it)) ? ' new' : ''), onclick: () => this.useItem(it) },
        el('span', { class: 'ic' }, it.icon), el('span', { class: 'nm' }, it.name),
        ...(it.digit != null ? [el('span', { class: 'dg' }, String(it.digit))] : []),
        ...(it.tool ? [el('span', { class: 'sw' }, off ? 'כבוי' : 'דלוק')] : []));
    }));
    $('ct-notes').replaceChildren(...(notes.length ? notes.map(t => el('p', { class: isNew('n' + t) ? 'new' : '' }, t)) : [el('p', { class: 'muted' }, 'עוד אין כאן פתקים... אולי כדאי לדבר עם אנשים בעיר 👀')]));
    const dots = { now: false, items: newItems > 0, notes: newNotes > 0 };
    document.querySelectorAll('#ct-tabs button').forEach(b => { b.classList.toggle('new', dots[b.dataset.t]); b.onclick = () => { beep(600, .04); this.bagTab(b.dataset.t); }; });
    this.bagTab(tab || this.bagT || 'now');
    $('ct-qbox').hidden = false;
  },
  bagTab(t){
    this.bagT = t;
    document.querySelectorAll('#ct-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    document.querySelectorAll('#ct-qbox .ct-pane').forEach(p => p.hidden = p.dataset.t !== t);
  },
  // לחיצה על חפץ בתיק
  async useItem(it){
    beep(700);
    if (it.fn) return it.fn();
    $('ct-qbox').hidden = true;
    await ask({ title: `${it.icon} ${it.name}`, text: it.info || it.name, ok: '👍' });
    this.openQuest('items');
  },
  // מצפן וגלאי: אפשר לכבות ולהדליק מהתיק
  toolOn(k){ try{ return localStorage.getItem(`kgTool_${k}_${this.kidId}`) !== 'off'; }catch(e){ return true; } },
  toolToggle(k, name){
    const on = !this.toolOn(k);
    try{ localStorage.setItem(`kgTool_${k}_${this.kidId}`, on ? 'on' : 'off'); }catch(e){}
    this.msg(on ? `${name} דלוק ✅` : `${name} כבוי. מדליקים אותו שוב בתיק 🎒`);
    this.openQuest('items');
  },
  showMap(){
    $('ct-qbox').hidden = true; $('ct-tmap').hidden = false;
    const c = $('ct-tmapc'), x = c.getContext('2d'), W = c.width, H = c.height, s = this.quest.step || 0;
    // קלף ישן
    const grd = x.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * .7); grd.addColorStop(0, '#f8e7c0'); grd.addColorStop(1, '#d9b779'); x.fillStyle = grd; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#8d6e63'; x.lineWidth = 6; x.strokeRect(8, 8, W - 16, H - 16);
    x.fillStyle = 'rgba(79,179,232,.25)'; x.fillRect(16, 16, W - 32, H - 32);
    x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#4e342e'; x.font = 'bold 24px Rubik, Arial, sans-serif'; x.fillText('🏴‍☠️ מפת המטמון של זקן-כסף', W / 2, 44);
    // האי
    const cx = W / 2, cy = H / 2 + 10, r = 92;
    x.fillStyle = '#f2d79b'; x.beginPath(); for (let i = 0; i <= 40; i++){ const a = i / 40 * Math.PI * 2, rr = r + Math.sin(a * 5) * 7; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill();
    x.fillStyle = '#9ccc65'; x.beginPath(); x.arc(cx, cy, r * .65, 0, 7); x.fill();
    x.font = '22px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    [[-40, -30], [30, -45], [45, 25], [-20, 40], [0, -5]].forEach(([dx, dy]) => x.fillText('🌴', cx + dx, cy + dy));
    // התחנות (המיקומים כמו באי): מספר, וסימן ✅ למה שנפתר
    const pos = [[205, 16], [290, 14], [15, 15], [120, 18]];
    pos.forEach(([deg, rr], i) => { const a = deg * Math.PI / 180, px = cx + Math.cos(a) * rr / 24 * r, py = cy + Math.sin(a) * rr / 24 * r;
      x.font = '24px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; x.fillText(['💀', '🪣', '🗿', '⚓'][i], px, py + 8);
      x.font = 'bold 16px Rubik, Arial'; x.fillStyle = '#b71c1c'; x.fillText(String(i + 1) + (s >= 6 + i ? '✅' : ''), px, py - 14); x.fillStyle = '#4e342e'; });
    if (s >= 9){ const a = 160 * Math.PI / 180, px = cx + Math.cos(a) * 5 / 24 * r, py = cy + Math.sin(a) * 5 / 24 * r; x.strokeStyle = '#c62828'; x.lineWidth = 6; x.beginPath(); x.moveTo(px - 12, py - 12); x.lineTo(px + 12, py + 12); x.moveTo(px + 12, py - 12); x.lineTo(px - 12, py + 12); x.stroke(); }
    // שושנת רוחות והוראות
    x.font = '30px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; x.fillText('🧭', W - 44, H - 40);
    x.font = 'bold 15px Rubik, Arial, sans-serif'; x.fillStyle = '#4e342e';
    const lines = ['🔑 המפתחות: על הגג הכי גבוה (אין סולם...)', '⚓ הספינה: במפרץ, בפינה הצפון-מערבית', '🏝️ מפליגים צפון-מערב עד האי', '1→2→3: חידות לפי הסדר. 4: נכנסים לספינה ⚓'];
    lines.forEach((l, i) => x.fillText(l, W / 2, H - 92 + i * 20));
  },

  // ---------- בתוך הספינה הטרופה: מטפסים על קרשים נופלים עד האת ----------
  async enterWreck(){
    const me = this.me;
    ['ct-compass', 'ct-trail', 'ct-det'].forEach(id => $(id).hidden = true);
    beep(500); this.spawn = this.scene?.where(); if (this.spawn){ const dx = -190 - this.spawn.x, dz = -190 - this.spawn.z, d = Math.hypot(dx, dz) || 1; this.spawn.x += dx / d * 2.4; this.spawn.z += dz / d * 2.4; } this.shipIsland = this.scene?.shipAtIsland?.() ?? true; this.stopPresence(); this.closeChat(); this.toggleMap(false);
    this.scene?.dispose(); this.scene = null; this.inside = true; this.render(); $('ct-floor').textContent = '⚓ 0%';
    $('ct-hint').textContent = this.touch ? 'העיגול: ימינה ושמאלה הולכים, למעלה קופצים. הכפתור הצהוב: לקפוץ. יוצאים מהדלת למטה משמאל' : 'ימינה ושמאלה הולכים. רווח או למעלה: לקפוץ. יוצאים מהדלת למטה משמאל';
    const tok = this.tok = {};
    const { mountWreck } = await import('./wreck.js'); if (tok !== this.tok) return;
    const back = () => { if (!this.inside) return; beep(600); this.inside = false; this.shipIsland = true; this.scene?.dispose(); this.scene = null; this.render(); this.mount(); };
    this.scene = mountWreck($('ct-stage'), {
      look: lookOf(me), worn: wornOf(me), items: Cloud.items,
      onJump: () => beep(620, .06), onLand: () => beep(220, .04, 'triangle'), onCreak: () => { beep(140, .15, 'sawtooth'); }, onBreak: () => beep(90, .25, 'square'),
      onFall: () => this.msg('💦 אופס! נפלתם... הקרשים חוזרים, נסו שוב!'),
      onHud: h => { $('ct-floor').textContent = `⚓ ${Math.max(0, Math.min(100, h.h))}%`; },
      onExit: back,
      onShovel: async () => { if ((this.quest.step || 0) >= 9){ fanfare(); this.msg('🏆 כל הכבוד! טיפסתם שוב עד הסיפון!'); setTimeout(back, 2600); return; }
        const r = await this.advance(9); fanfare(); this.msg(r?.ok ? '🪏 מצאתם את האת של הקפטן! עכשיו לחפור ב-X!' : (r?.error || 'משהו השתבש')); setTimeout(back, 2600); }
    });
    if (window.__kgTestClient) window.__kgCityScene = this.scene;
    this.msg(this.touch ? '⚓ בתוך הספינה! ימינה ושמאלה הולכים, הכפתור הצהוב קופץ. האת למעלה!' : '⚓ בתוך הספינה! ימינה ושמאלה הולכים, רווח או למעלה קופצים. האת למעלה!');
  },

  // ---------- הכביש המהיר לעיר העתיד ----------
  allDone(){ return !!(this.quest?.treasure_at && this.mission?.done_at && this.heist?.done_at && this.luna?.done_at); },
  async highwayGate(){
    if (this.world === 'future'){ this.once('hw-back', '🛣️ נוסעים צפונה על הגשר, עד הסוף, כדי לחזור לעיר הישנה'); return; }
    const list = [['🏴‍☠️ אי המטמון', !!this.quest?.treasure_at], ['🚀 החללית של בִּיפּ', !!this.mission?.done_at], ['👑 הכתר של העיר', !!this.heist?.done_at], ['🎡 הלונה פארק', !!this.luna?.done_at]];
    if (list.some(([, d]) => !d)){
      beep(200, .3, 'square');
      await ask({ title: '🚧 הכביש המהיר סגור', text: 'המחסום נפתח רק למי שהשלים את כל המשימות של העיר:\n\n' + list.map(([n, d]) => `${d ? '✅' : '⬜'} ${n}`).join('\n'), ok: '👍 הבנתי' });
      return;
    }
    const now = Date.now(); if (now - (this.hwMsgT || 0) < 20000) return; this.hwMsgT = now;
    this.msg('🛣️ המחסום פתוח! נוסעים צפונה על הגשר לעיר העתיד. זהירות: כל המכוניות באות מולכם, וכל התנגשות מחזירה להתחלה!');
  },
  highwayEvent(k, info){
    const chip = $('ct-hwy');
    if (k === 'prog'){ const p = info.pct; chip.hidden = p < 0; if (p >= 0){ chip.innerHTML = `🛣️ ${p}%<i style="--p:${p}%"></i>`; } return; }
    if (k === 'arrived'){ chip.hidden = true; this.render(); fanfare(); this.msg(this.fd(1) ? '🚀 הגעתם לעיר העתיד!' : '🚀 הגעתם לעיר העתיד! 🤖 מישהו מנופף לכם במשטח השיגור...'); return; }
    if (k === 'home'){ this.msg('🏙️ חזרתם לעיר הישנה'); return; }
    if (k === 'crash'){ beep(120, .5, 'sawtooth'); setTimeout(() => beep(90, .4, 'square'), 150); this.msg('💥 בום! חוזרים לתחילת הכביש');
      // בחלק של הכביש שכבר בעיר העתיד: חוזרים לתחילת הכביש בעיר הישנה
      if (info?.far) setTimeout(() => { if (this.world !== 'future' || this.inside) return; const E = this.scene?.E ?? 79.5;
        this.switchWorld('main', { x: 0, z: -E - 3, ry: Math.PI }, { dir: 0, car: info.car }, false); }, 900);
      return; }
    if (k !== 'end' || this.inside) return;
    // ממשיכים בעולם השני מאותה נקודה בדיוק: אותו מקום על הגשר, אותה מהירות, אותה תנועה ואותה מצלמה
    const go = info.dir > 0, s = this.scene, E = s?.E ?? 79.5, HWF = s?.HWF ?? 170, HWS = s?.HWS ?? 300;
    const z = go ? E + HWF - (info.u - HWS) : -E - info.u;
    this.switchWorld(go ? 'future' : 'main', { x: info.x, z, ry: info.ry }, { dir: info.dir, car: info.car, cars: info.cars, cam: info.cam }, true);
  },
  // ---------- שביל הסוסים: עיר העתיד ⟷ המערב הפרוע ----------
  get backTip(){ return this.joyOn ? '🐎 דוהרים לעיר העתיד. התחרטתם? הכפתור הצהוב ↩️ או העיגול למטה: מסתובבים' : '🐎 דוהרים לעיר העתיד. התחרטתם? רווח או למטה: מסתובבים'; },
  trailEv(k, info){
    const chip = $('ct-hwy'), E = this.scene?.E ?? 79.5;
    if (k === 'prog'){ const p = info.pct; chip.hidden = p < 0; if (p >= 0) chip.innerHTML = `🐎 ${p}%<i style="--p:${p}%"></i>`; return; }
    if (k === 'nohorse' || k === 'hashorse' || k === 'nohorse-west') return this.trailZone(k);
    if (k === 'ride'){ beep(500, .08); setTimeout(() => beep(700, .1), 100);
      $('ct-hint').textContent = info.dir > 0 ? (this.joyOn ? '🐎 העיגול ימינה ושמאלה: עוקפים סלעים וקקטוסים. הכפתור הצהוב: קופצים מעל גזעים' : '🐎 ימינה ושמאלה: עוקפים סלעים וקקטוסים. רווח או למעלה: קופצים מעל גזעים') : this.backTip;
      this.msg(info.dir > 0 ? (this.joyOn ? '🐎 דוהרים צפונה! העיגול לצדדים: עוקפים סלעים. הכפתור הצהוב: קופצים מעל גזעים' : '🐎 דוהרים צפונה! ימינה/שמאלה: עוקפים סלעים. רווח או למעלה: קופצים מעל גזעים') : this.backTip); return; }
    if (k === 'turn'){ beep(700, .08); setTimeout(() => beep(500, .1), 100); $('ct-hint').textContent = '🐎 חוזרים למערב הפרוע...'; this.msg('↩️ הסתובבתם! חוזרים למערב הפרוע 🤠'); return; }
    if (k === 'jump'){ beep(620, .06); return; }
    if (k === 'lane'){ beep(480, .03); return; }
    if (k === 'crash'){ beep(120, .5, 'sawtooth'); setTimeout(() => beep(90, .4, 'square'), 150); this.msg(info?.kind === 'log' ? '💥 אוי! נתקלתם בגזע. צריך לקפוץ! חוזרים לתחילת השביל' : '💥 אוי! נתקלתם בסלע. צריך לעקוף! חוזרים לתחילת השביל');
      if (info?.far) setTimeout(() => { if (this.world !== 'west' || this.inside) return; chip.hidden = true;
        this.trailState = { dir: 1, u: 1, horse: info?.horse || this.horseInfo() }; this.switchWorld('future', { x: TRAIL_X, z: -E - 1, ry: Math.PI }, null, false); }, 900);
      return; }
    if (k === 'restart'){ this.msg('🐎 שוב! קדימה...'); return; }
    if (k === 'arrived'){ chip.hidden = true; this.render(); fanfare(); if (this.wd(1)) this.msg('🤠 ברוכים הבאים למערב הפרוע! 🌵 רוכבים בעיירה, ו-✋ / רווח כדי לרדת מהסוס'); else this.westArrive(); return; }
    if (k === 'home'){ chip.hidden = true; this.render(); this.msg(this.horseInfo() ? '🚀 חזרתם לעיר העתיד. ברק מחכה ליד העמוד 🐎' : '🚀 חזרתם לעיר העתיד'); return; }
    if (k !== 'end' || this.inside) return;
    // ממשיכים בעולם השני מאותה נקודה בדיוק על השביל
    const go = info.dir > 0, z = go ? E + (TRAIL_LEN - info.u) : -E - info.u;
    this.trailState = info;
    this.switchWorld(go ? 'west' : 'future', { x: info.x, z, ry: go ? Math.PI : 0 }, info.cam ? { cam: info.cam } : null, true);
  },
  onHorse(){ if (this.inside || !this.scene) return; setTimeout(() => { if (this.inside || !this.scene) return; this.spawn = this.scene.where(); this.mount(); }, 3500); },
  switchWorld(world, spawn, hwState, seamless){
    const stage = $('ct-stage'), oc = stage.querySelector('canvas');
    this.stopPresence(); this.closeChat(); this.toggleMap(false); $('ct-hwy').hidden = !seamless || $('ct-hwy').hidden;
    if (seamless && this.scene && oc){ stage.style.position = stage.style.position || 'relative'; Object.assign(oc.style, { position: 'absolute', inset: '0', zIndex: '3' }); this.oldScene = this.scene; this.oldCanvas = oc; this.held = this.scene.held?.(); }
    else this.scene?.dispose();
    this.scene = null;
    this.world = world; Cloud.city.world = world; if (world !== 'west') this.westWord = false;
    this.spawn = spawn; this.hwState = hwState; this.spawnCar = null;
    this.render(); this.mount();
  },
  async enterHighway(go){
    if (this.inside) return;
    const me = this.me; beep(500);
    this.stopPresence(); this.closeChat(); this.toggleMap(false);
    ['ct-compass', 'ct-trail', 'ct-det'].forEach(id => $(id).hidden = true);
    this.scene?.dispose(); this.scene = null; this.inside = true; this.render(); $('ct-act').hidden = true;
    $('ct-floor').textContent = '🛣️ 0%';
    $('ct-hint').textContent = go ? (this.joyOn ? 'העיגול לצדדים = עוברים נתיב. לא להתנגש!' : 'ימינה/שמאלה = עוברים נתיב. לא להתנגש!') : 'נוסעים הביתה... 🏙️';
    const tok = this.tok = {};
    const { mountHighway } = await import('./highway.js'); if (tok !== this.tok) return;
    const arrive = () => { if (!this.inside) return; this.inside = false; this.scene?.dispose(); this.scene = null;
      this.world = go ? 'future' : 'main'; Cloud.city.world = this.world; this.spawn = { x: 0, z: -(72 + 4.5 + 3) + 5, ry: 0 }; this.startCar = null;
      this.render(); this.mount(); setTimeout(() => this.msg(go ? '🚀 ברוכים הבאים לעיר העתיד! 🤖 מישהו מנופף לכם במשטח השיגור...' : '🏙️ חזרתם לעיר הישנה'), 900); };
    const car = Cloud.items.filter(i => i.category === 'car' && Cloud.owns(me.id, i.id)).map(i => i.id)[0] || 'sedan';
    this.scene = mountHighway($('ct-stage'), { look: lookOf(me), worn: wornOf(me), items: Cloud.items, calm: !go, car, color: me.color || '#e53935',
      onLane: () => beep(500, .03),
      onCrash: n => { beep(120, .5, 'sawtooth'); setTimeout(() => beep(90, .4, 'square'), 150); this.msg(`💥 בום! חוזרים לתחילת הכביש (ניסיון ${n})`); },
      onRestart: () => this.msg('🚗 שוב! תסתכלו רחוק קדימה...'),
      onHud: h => { $('ct-floor').textContent = `🛣️ ${h.pct}%`; },
      onArrive: () => { fanfare(); this.msg(go ? '🌆 הגעתם!' : '🏙️ הגעתם'); setTimeout(arrive, go ? 1800 : 600); } });
    if (window.__kgTestClient) window.__kgCityScene = this.scene;
    if (go) this.msg('🚗 יוצאים לכביש המהיר!');
  },

  // ---------- המשימה הרביעית: הלונה פארק ----------
  async ladvance(to){
    const r = await Cloud.lunaStep(this.me, to);
    if (r?.ok){ this.luna.step = r.step; this.scene?.setLuna?.(r.step, this.luna.done_at); this.cTgL = undefined; this.questChip(); }
    return r;
  },
  lunaTarget(){
    if (this.world !== 'main') return null;
    const P = this.scene?.lunaPos?.(), s = this.luna?.step || 0, gate = this.scene?.lunaGate;
    if (!P || this.luna?.done_at){ return null; }
    if (!this.heist?.done_at) return null;
    if (s === 0 || s === 6) return { ...gate, label: '🎡 השער' };
    if (s <= 5){ const t = P.tickets[s - 1]; return { x: t.x, z: t.z, label: `🎫 ${s}/5` }; }
    const k = Object.keys(LUNA_ORDER).find(k2 => LUNA_ORDER[k2] === s);
    if (k) return { x: P[k].x, z: P[k].z, label: LUNA_NAMES[k] };
    return { x: P.carousel.x, z: P.carousel.z, label: '🎠 הקרוסלה' };
  },
  async lunaGateTalk(){
    const s = this.luna.step || 0;
    if (!this.heist?.done_at){ this.msg('🎡 שער ישן וחלוד. השלט אומר: לונה פארק. סגור.'); return; }
    if (this.luna.done_at || s >= 7) return;
    if (s === 0){
      const ok = await ask({ title: '📜 פתק על השער', text: 'מישהו תלה פה פתק, בכתב יד מסולסל:\n\n"מי שרוצה להיכנס ללונה פארק שלי, יוכיח שהוא אמיץ ועקשן. הרוח פיזרה 5 כרטיסים מוזהבים בעיר: 🎫 על גג רחוק, 🎫 גבוה מעל טרמפולינה, 🎫 על הגג הכי גבוה, 🎫 בצד הרחוק של אי המטמון, 🎫 ובקצה הרציף. מצאו את כולם, לפי הסדר, והשער ייפתח. — ?"', ok: '🎫 אני אמצא אותם!' });
      if (!ok) return;
      await this.ladvance(1); beep(800); this.msg('🧭 המצפן מראה איפה הכרטיס הראשון!'); return;
    }
    if (s < 6){ this.msg(`🔒 השער נעול. יש לכם ${s - 1} מתוך 5 כרטיסים 🎫`); return; }
    beep(500, .2); setTimeout(() => beep(700, .2), 300); setTimeout(() => beep(1000, .4), 600);
    await this.ladvance(7); fanfare();
    this.msg('🔓 קליק... קליק... השרשראות נופלות והשער נפתח!');
    setTimeout(() => ask({ title: VOICE, text: '"קריייייק... בדיקה, בדיקה... 🎤 ברוכים הבאים ללונה פארק שלי! אף אחד לא ביקר כאן כבר שנים... אם אתם רוצים לפגוש אותי, תצטרכו לעבור 4 אתגרים, לפי הסדר: 🎯 דוכן הקליעה, 🎢 רכבת ההרים, 👻 בית הרפאים, ו-🎡 הגלגל הענק. בהצלחה... חה חה חה!"', ok: '😮 יאללה!' }), 1800);
  },
  lunaEvent(k, i){
    if (k === 'ticket'){ const s = this.luna.step || 0; if (s !== i + 1) return;
      this.ladvance(s + 1).then(r => { if (!r?.ok) return; fanfare(); this.msg(s + 1 >= 6 ? '🎫 כרטיס 5 מתוך 5! מהר, לשער של הלונה פארק! 🎡' : `🎫 מצאתם כרטיס מוזהב! ${s} מתוך 5. המצפן כבר מראה את הבא`); }); }
  },
  async attraction(kind){
    const s = this.luna.step || 0, done = !!this.luna.done_at;
    if (kind === 'carousel'){
      if (done){ this.msg('🎠 הקרוסלה מסתובבת, והמוזיקה מתנגנת. 🤡 פיפו מנופף לכם!'); return; }
      if (s < 11){ this.msg('🎠 הקרוסלה עומדת. נראה שמישהו מפעיל אותה רק בלילות...'); return; }
      return this.lunaFinish();
    }
    const need = LUNA_ORDER[kind];
    if (!done && s < need){ this.msg(`🔒 ${LUNA_NAMES[kind]} עוד סגור. קודם: ${LUNA_NAMES[Object.keys(LUNA_ORDER).find(k2 => LUNA_ORDER[k2] === s)] || 'השער'}`); return; }
    const replay = done || s > need;
    const cm = kind === 'coaster' ? await import('./coaster.js') : null;
    const info = { shoot: `יש 60 שניות. לוחצים על המטרות (או מכוונים בחיצים ויורים ברווח): ברווז 1, דוב 2, בלון 3, ברווז זהב 8. לא לפגוע בפצצות! צריך ${'100'} נקודות.`, coaster: `שני סיבובים מהירים! ימינה ושמאלה עוברים נתיב, למטה מתכופפים מתחת לקורות. צריך לאסוף ${cm?.GOAL} כוכבים (מתוך ${cm?.STARS}). פגיעה = מינוס 3.`, haunted: 'מבוך חשוך עם פנס. מצאו 3 מפתחות וחזרו לדלת. אם רוח נוגעת בכם, המפתח האחרון חוזר למקום שלו! מי שאוסף את כל 3 המפתחות מקבל ❤️ חיים אחד לדרך חזרה.', wheel: 'עולים על קרון. הקרונות מתנדנדים, אז הולכים נגד הכיוון כדי לא להחליק! אוספים 3 נתיכים ⚡ שמרחפים ליד המסלול (קופצים אליהם מהקרון ונוחתים בחזרה), קופצים מעל עטלפים, ובסוף קופצים לחדר הבקרה למעלה מימין. עטלף שפוגע לוקח נתיך אחד, ומי שנופל לרצפה מאבד את כל הנתיכים!' }[kind];
    const ok = await ask({ title: LUNA_NAMES[kind], text: (replay ? '🔁 כבר עברתם את זה! רוצים עוד סיבוב, בשביל הכיף?\n\n' : '') + info, ok: '▶️ מתחילים!' });
    if (ok) this.enterMini(kind);
  },
  async lunaWin(kind){
    const need = LUNA_ORDER[kind], s = this.luna.step || 0;
    if (this.luna.done_at || s !== need){ fanfare(); return '🏆 כל הכבוד! עברתם שוב!'; }
    await this.ladvance(need + 1); fanfare(); setTimeout(fanfare, 600);
    return need + 1 >= 11 ? '🎉 עברתם את כל 4 האתגרים! 🎠 הקרוסלה... מישהו מחכה שם' : `🎉 עברתם! הבא בתור: ${LUNA_NAMES[Object.keys(LUNA_ORDER).find(k2 => LUNA_ORDER[k2] === need + 1)]}`;
  },
  async lunaFinish(){
    await ask({ title: '🤡 פיפו', text: 'הו-הו-הו! 🎈 הנה אתם! אני פיפו, הליצן שבנה את הלונה פארק הזה לפני הרבה שנים. כשסגרו אותו, התחבאתי פה והפעלתי את המתקנים רק בלילות... חיכיתי למישהו אמיץ מספיק לעבור את כל האתגרים שלי. ועכשיו... הלונה פארק נפתח מחדש! בשבילכם! 🎪', ok: '🎉 יששש!' });
    const r = await Cloud.lunaClaim(this.me);
    if (r.error){ this.msg(r.error); return; }
    this.luna.done_at = this.luna.done_at || new Date().toISOString(); this.cTgL = undefined;
    this.scene?.setLuna?.(this.luna.step, this.luna.done_at);
    const P = this.scene?.lunaPos?.(); if (P) this.scene?.celebrate?.(P.carousel, 18);
    fanfare(); setTimeout(fanfare, 700); setTimeout(fanfare, 1400);
    setTimeout(() => { this.render(); this.questChip(); if (r.paid > 0) flyCoins(r.paid);
      this.msg(r.paid > 0 ? '🎪 הלונה פארק פתוח! 🤡 פיפו: "תודה, חבר!" 🪙 +700 מטבעות!' : '🎪 הלונה פארק פתוח! 🤡'); }, 1000);
  },

  // ---------- המשימה השלישית: הכתר ----------
  async hadvance(to){
    const r = await Cloud.heistStep(this.me, to);
    if (r?.ok){ this.heist.step = r.step; this.scene?.setHeist?.(r.step, this.heist.done_at); this.questChip(); }
    return r;
  },
  async dana(){
    const s = this.heist.step || 0;
    if (this.heist.done_at){ this.msg(`${DANA}: "שלום, בלש! הכתר שמור עכשיו היטב 👑"`); return; }
    beep(900, .05);
    if (s === 0){
      const ok = await ask({ title: DANA, text: '🚨 אוי, טוב שבאת! מישהו גנב בלילה את הכתר של העיר! 👑 שבר את התיבה וברח. הוא השאיר עקבות סגולות זוהרות... אבל הן נעלמות מהר מאוד! תעזור לי לתפוס אותו?', ok: '🕵️ אני בפנים!' });
      if (!ok) return;
      await this.hadvance(1);
    }
    if (s <= 1){
      await ask({ title: DANA, text: 'מהר! עקוב אחרי העקבות לפני שהן נעלמות. יש לך 50 שניות! ⏱️ אפשר גם ברכב 🚗', ok: '🐾 יוצאים!' });
      this.scene?.startTrail?.(); beep(700); setTimeout(() => beep(1000), 120); return;
    }
    if (s === 5) return this.heistFinish();
    await ask({ title: DANA, text: { 2: 'העקבות הובילו למחסן 7, בצד המערבי של העיר. היזהר, שמעתי שיש שם מערכת אזעקה! 🚨', 3: 'הגנב ברח על הגגות! חזור לדלת של מחסן 7 ורדוף אחריו! 🏃', 4: 'הוא אמר שהכתר בכספת מתחת למגלשה בגן השעשועים? רוץ לשם! 🔐' }[s], ok: '👍 בדרך!' });
  },
  trailEvent(k, i){
    if (k === 'paw'){ beep(900 + i * 60, .06); return; }
    if (k === 'fail'){ beep(200, .4, 'sawtooth'); this.msg('💨 העקבות נעלמו... חזרו לשוטרת דנה בכיכר ונסו שוב!'); return; }
    if (k === 'done'){ this.hadvance(2).then(() => { fanfare(); this.msg('🐾 העקבות מובילות למחסן 7! היכנסו בזהירות... 🚨'); }); }
  },
  trailHud(){
    const ti = this.scene?.trailInfo?.(), el2 = $('ct-trail');
    if (!ti){ el2.hidden = true; return; }
    el2.hidden = false; el2.firstElementChild.textContent = this.world === 'future' ? '⚡' : '🐾'; $('ct-trail-n').textContent = `${ti.got}/${ti.n}`; $('ct-trail-t').textContent = ti.left; el2.classList.toggle('hurry', ti.left <= 10);
    if (ti.left <= 10 && ti.left !== this.tickL){ this.tickL = ti.left; beep(1200, .03); }
  },
  warehouse(){
    const s = this.heist.step || 0;
    if (s < 2 || this.heist.done_at){ this.msg('🏚️ מחסן 7. הדלת נעולה... ושקט פה. מוזר.'); return; }
    if (s === 2) return this.enterMini('heist');
    if (s === 3) return this.enterMini('runner');
    this.msg('🏚️ המחסן ריק. הגנב כבר נתפס! 🦝');
  },
  // נכנסים למשחקון פעולה (פריצה / מרדף), וחוזרים לעיר ליד המחסן
  async enterMini(kind){
    if (this.inside) return;
    const me = this.me; beep(500);
    if (this.scene?.where){ this.spawn = this.scene.where(); if (LUNA_ORDER[kind]) this.spawn.z += 2.6; else this.spawn.x += 2.4; }   // חוזרים קצת רחוק מהדלת, כדי לא להיכנס שוב מיד
    this.stopPresence(); this.closeChat(); this.toggleMap(false);
    this.scene?.dispose(); this.scene = null; this.inside = true; this.render(); $('ct-floor').textContent = kind === 'heist' ? '🚨 0%' : '🦝 …';
    if (LUNA_ORDER[kind]) return this.enterLunaMini(kind);
    $('ct-hint').textContent = kind === 'heist'
      ? (this.joyOn ? 'העיגול: ימינה ושמאלה הולכים, למעלה קופצים. אל תיגעו בלייזרים האדומים!' : 'ימינה ושמאלה הולכים. רווח או למעלה: לקפוץ. אל תיגעו בלייזרים האדומים!')
      : (this.joyOn ? 'רצים לבד! העיגול לצדדים = מחליפים נתיב, למעלה או הכפתור הצהוב = קפיצה' : 'רצים לבד! ימינה/שמאלה = מחליפים נתיב, רווח או למעלה = קפיצה');
    const tok = this.tok = {};
    ['ct-compass', 'ct-trail', 'ct-det'].forEach(id => $(id).hidden = true);
    const back = (after) => { if (!this.inside) return; this.inside = false; this.scene?.dispose(); this.scene = null; this.render(); this.mount(); if (after) setTimeout(after, 600); };
    const common = { look: lookOf(me), worn: wornOf(me), items: Cloud.items, onJump: () => beep(620, .05), onLand: () => beep(220, .04, 'triangle') };
    if (kind === 'heist'){
      const { mountHeist } = await import('./heist.js'); if (tok !== this.tok) return;
      this.scene = mountHeist($('ct-stage'), { ...common,
        onHud: h => { $('ct-floor').textContent = `🚨 ${h.pct}%`; },
        onAlarm: n => { [0, 180, 360].forEach(t => setTimeout(() => beep(n % 2 ? 900 : 700, .15, 'square'), t)); this.msg(n < 3 ? '🚨 אזעקה! חוזרים לדגל האחרון...' : '🚨 אזעקה! תסתכלו מתי הלייזר כבה ⏱️'); },
        onFlag: () => { beep(1000, .08); setTimeout(() => beep(1300, .1), 100); this.msg('🚩 נקודת שמירה!'); },
        onWin: async () => { fanfare(); await this.hadvance(3); this.msg('📝 מצאתם פתק: "חה חה! לא תתפסו אותי! 🦝 — ראקי"');
          setTimeout(() => back(async () => { const go = await ask({ title: '🦝 הנה הוא!', text: 'דביבון עם מסכה ותיק סגול קפץ מהחלון של המחסן ורץ על הגגות! הכתר בתיק שלו! 👑', ok: '🏃 לרדוף אחריו!' }); if (go) this.enterMini('runner'); }), 2200); }
      });
      this.msg('🚨 שששש... נכנסנו למחסן. אל תיגעו בלייזרים!');
    } else {
      const { mountRunner } = await import('./runner.js'); if (tok !== this.tok) return;
      this.scene = mountRunner($('ct-stage'), { ...common,
        onLane: () => beep(500, .03), onJump: () => beep(700, .05),
        onHud: h => { $('ct-floor').textContent = `🦝 ${h.gap} מ׳`; $('ct-floor').style.color = h.gap > h.lose - 12 ? '#ff8a80' : ''; },
        onHit: kind2 => { beep(140, .25, 'square'); this.msg(kind2 === 'chimney' ? '💥 בום! ארובה! הוא מתרחק...' : '💥 אאוץ׳! מזגן! קופצים מעליהם'); },
        onFall: () => { beep(110, .4, 'sawtooth'); this.msg('😵 נפלתם בין הגגות! קופצים כשמגיעים לקצה'); },
        onWin: async () => { fanfare(); await this.hadvance(4); this.msg('🎉 תפסתם אותו!');
          setTimeout(() => back(() => ask({ title: '🦝 ראקי נתפס!', text: '"בסדר, בסדר! מודה! 😩 אין לי את הכתר... החבאתי אותו בכספת מתחת למגלשה בגן השעשועים. אבל הקוד? הכספת מנגנת שיר של צבעים, ואני תמיד שוכח אותו!"', ok: '🔐 לגן השעשועים!' })), 2400); },
        onLose: () => { beep(200, .5, 'sawtooth'); this.msg('💨 הוא ברח! חזרו לדלת של מחסן 7 ונסו שוב'); setTimeout(() => back(), 2600); }
      });
      this.msg('🏃 תפסו אותו! מחליפים נתיב מול ארובות, קופצים מעל מזגנים ורווחים!');
    }
    if (window.__kgTestClient) window.__kgCityScene = this.scene;
  },
  async enterLunaMini(kind){
    const me = this.me, tok = this.tok = {};
    ['ct-compass', 'ct-trail', 'ct-det'].forEach(id => $(id).hidden = true);
    if (kind === 'haunted' || kind === 'coaster') $('ct-act').hidden = true;
    $('ct-floor').style.color = '';
    $('ct-hint').textContent = { shoot: this.joyOn ? 'נוגעים במטרות כדי לירות. לא בפצצות!' : 'לוחצים על המטרות עם העכבר (או חיצים + רווח). לא בפצצות!', coaster: this.joyOn ? 'העיגול: לצדדים = נתיב, למטה = להתכופף' : 'ימינה/שמאלה = נתיב. חץ למטה = להתכופף', haunted: this.joyOn ? 'העיגול = הולכים. מוצאים 3 מפתחות וחוזרים לדלת' : 'חיצים = הולכים. מוצאים 3 מפתחות וחוזרים לדלת', wheel: this.joyOn ? 'העיגול: ימינה ושמאלה, למעלה או הכפתור הצהוב = קפיצה' : 'ימינה ושמאלה הולכים. רווח או למעלה = קפיצה' }[kind];
    const back = (after) => { if (!this.inside) return; this.inside = false; this.scene?.dispose(); this.scene = null; $('ct-floor').style.color = ''; this.render(); this.mount(); if (after) setTimeout(after, 700); };
    const common = { look: lookOf(me), worn: wornOf(me), items: Cloud.items, onJump: () => beep(620, .05), onLand: () => beep(220, .04, 'triangle') };
    const lose = text => { beep(200, .5, 'sawtooth'); this.msg(text); setTimeout(() => back(), 2800); };
    const win = async () => { const m = await this.lunaWin(kind); this.msg(m); setTimeout(() => back(() => this.msg(m)), 2600); };
    let mod;
    if (kind === 'shoot'){ mod = await import('./shooting.js'); if (tok !== this.tok) return;
      this.scene = mod.mountShooting($('ct-stage'), { ...common, onShot: () => beep(900, .03, 'square'),
        onHit: (k, pts, sc) => { beep(pts > 0 ? 1200 + pts * 60 : 120, pts > 0 ? .06 : .3, pts > 0 ? 'triangle' : 'sawtooth'); if (k === 'gold') this.msg('✨ ברווז זהב! +8'); if (k === 'bomb') this.msg('💣 בום! מינוס 5'); },
        onHud: h => { $('ct-floor').textContent = `🎯 ${h.score}/${h.goal} ⏱️ ${h.left}`; },
        onEnd: (ok, sc) => ok ? win() : lose(`⏱️ נגמר הזמן! ${sc} נקודות (צריך ${mod.GOAL}). נסו שוב!`) });
    } else if (kind === 'coaster'){ mod = await import('./coaster.js'); if (tok !== this.tok) return;
      this.scene = mod.mountCoaster($('ct-stage'), { ...common, onLane: () => beep(500, .03), onStar: (n, at) => { beep(1500, .03, 'triangle'); this.flyStar(at); },
        onHit: k => { beep(130, .3, 'square'); this.msg(k === 'bar' ? '💥 קורה! מתכופפים (למטה) מתחת לקורות האדומות' : '💥 שלט! עוברים נתיב'); },
        onLap: n => { if (n === 2) this.msg('🔁 סיבוב שני! מהר יותר...'); },
        onHud: h => { $('ct-floor').textContent = `⭐ ${h.got}/${h.goal} · ${h.pct}%`; },
        onEnd: (ok, got) => ok ? win() : lose(`🎢 אספתם ${got} כוכבים (צריך ${mod.GOAL}). עוד ניסיון!`) });
    } else if (kind === 'haunted'){ mod = await import('./haunted.js'); if (tok !== this.tok) return;
      this.scene = mod.mountHaunted($('ct-stage'), { ...common,
        onKey: n => { beep(1300, .1); setTimeout(() => beep(1700, .1), 120); this.msg(n >= mod.KEYS ? '🗝️ כל המפתחות! עכשיו חזרה לדלת (הירוקה)' : `🗝️ מפתח! ${n}/${mod.KEYS}`); },
        onBoo: n => { beep(90, .6, 'sawtooth'); this.msg(`👻 בּוּ! הרוח לקחה מפתח והחזירה אתכם להתחלה (${n}/${mod.KEYS})`); },
        onHud: h => { $('ct-floor').textContent = `🗝️ ${h.have}/${h.of}` + (h.life ? ' ❤️' : h.lifeUsed ? ' 💔' : ''); },
        onLife: () => { beep(1000, .1); setTimeout(() => beep(1500, .15), 120); setTimeout(() => this.msg('❤️ קיבלתם חיים אחד! רוח אחת שתתפוס אתכם תתפוצץ'), 1600); },
        onPop: () => { beep(300, .1, 'square'); setTimeout(() => beep(900, .2, 'triangle'), 80); this.msg('💥 פוף! הרוח התפוצצה! 💔 החיים נוצלו, תמשיכו'); },
        onWin: () => win() });
    } else { mod = await import('./wheelclimb.js'); if (tok !== this.tok) return;
      this.scene = mod.mountWheel($('ct-stage'), { ...common,
        onBat: (lost, n) => { beep(160, .25, 'square'); this.msg(lost ? `🦇 עטלף! הוא לקח נתיך ⚡ (נשארו ${n}/3)` : '🦇 עטלף!'); }, onFall: n => { beep(110, .4, 'sawtooth'); this.msg(n ? '😵 נפלתם לרצפה! כל הנתיכים חזרו למקום. עולים על הקרון הבא' : '😵 נפלתם! עולים על הקרון הבא'); },
        onFuse: n => { beep(1400, .08); setTimeout(() => beep(1800, .1), 100); this.msg(n >= 3 ? '⚡ כל 3 הנתיכים! עכשיו לחדר הבקרה למעלה מימין' : `⚡ נתיך ${n}/3!`); },
        onNeedFuses: n => { beep(200, .3, 'square'); this.msg(`🔒 חדר הבקרה בלי חשמל! צריך 3 נתיכים ⚡ (יש ${n})`); },
        onHud: h => { $('ct-floor').textContent = `🎡 ${h.pct}% · ⚡ ${h.fuses}/3`; },
        onWin: () => win() });
    }
    if (window.__kgTestClient) window.__kgCityScene = this.scene;
    this.msg({ shoot: '🎯 מוכנים... ירייה!', coaster: '🎢 החגורה סגורה? יוצאים!', haunted: '👻 חושך... הדליקו את הפנס', wheel: '🎡 עלו על קרון כשהוא למטה!' }[kind]);
  },
  // כוכב שנאסף עף מהמקום שלו על המסך אל המונה למעלה, והמונה קופץ
  flyStar(at){
    const tgt = $('ct-floor'), tr = tgt.getBoundingClientRect(); if (!at || !tr.width) return;
    const e = document.createElement('span'); e.className = 'coin-fly'; e.textContent = '⭐'; document.body.appendChild(e);
    const tx = tr.left + 22, ty = tr.top + tr.height / 2;
    e.animate([{ transform: `translate(${at.x}px,${at.y}px) scale(1.3)`, opacity: 1 }, { transform: `translate(${(at.x + tx) / 2}px,${Math.min(at.y, ty) - 40}px) scale(1)`, offset: .5 }, { transform: `translate(${tx}px,${ty}px) scale(.5)`, opacity: .8 }], { duration: 550, easing: 'ease-in', fill: 'both' });
    setTimeout(() => { e.remove(); tgt.classList.remove('coin-pop'); void tgt.offsetWidth; tgt.classList.add('coin-pop'); }, 560);
  },
  // הכספת: "שמעון אומר" עם 4 צבעים. 4 סיבובים (3, 4, 5, 6 צבעים). טעות = מתחילים מהתחלה עם שיר חדש
  safe(){
    const s = this.heist.step || 0;
    if (s !== 4){ this.msg(s > 4 ? '🔓 הכספת פתוחה וריקה.' : '🔒 כספת קטנה וכבדה מתחת למגלשה... מה היא עושה פה?'); return; }
    const box2 = $('ct-simon'), btns = [...box2.querySelectorAll('.ct-simon-grid button')], TONES = [330, 440, 554, 659], LENS = [3, 4, 5, 6];
    let round = 0, seq = [], pos = 0, busy = true, closed = false;
    const say = t => $('ct-simon-msg').textContent = t;
    const flash = (i, ms) => { btns[i].classList.add('lit'); beep(TONES[i], ms / 1000 * .9, 'triangle'); setTimeout(() => btns[i].classList.remove('lit'), ms); };
    const play = () => { busy = true; pos = 0; say(`🎵 סיבוב ${round + 1} מתוך ${LENS.length}: הקשיבו...`); const ms = Math.max(330, 560 - round * 60);
      seq.forEach((c, k) => setTimeout(() => { if (!closed) flash(c, ms - 90); }, 700 + k * ms)); setTimeout(() => { if (closed) return; busy = false; say('👆 עכשיו אתם: לחצו לפי אותו סדר'); }, 700 + seq.length * ms); };
    const newSeq = () => { seq = Array.from({ length: LENS[round] }, () => Math.floor(Math.random() * 4)); };
    const close = () => { closed = true; box2.hidden = true; btns.forEach(b => b.onclick = null); };
    btns.forEach(b => b.onclick = () => { if (busy) return; const i = +b.dataset.i; flash(i, 220);
      if (i !== seq[pos]){ busy = true; beep(110, .5, 'sawtooth'); say('❌ אוי! צליל לא נכון... הכספת מתאפסת. מתחילים מההתחלה'); round = 0; newSeq(); setTimeout(() => !closed && play(), 1600); return; }
      pos++; if (pos < seq.length) return;
      busy = true; round++;
      if (round >= LENS.length){ say('🔓 קליק! הכספת נפתחה!'); setTimeout(async () => { close(); fanfare(); await this.hadvance(5); this.msg('👑 מצאתם את הכתר! מהר, החזירו אותו לשוטרת דנה בכיכר!'); }, 1100); return; }
      say('✅ נכון! עוד סיבוב...'); beep(1200, .08); newSeq(); setTimeout(() => !closed && play(), 1100); });
    $('ct-simon-x').onclick = () => { close(); this.msg('🔐 אפשר לחזור לכספת מתי שרוצים'); };
    box2.hidden = false; newSeq(); play();
  },
  async heistFinish(){
    await ask({ title: DANA, text: '👑 הכתר! מצאת אותו! אני לא מאמינה! בוא נחזיר אותו למקום...', ok: '👑 להחזיר את הכתר' });
    const r = await Cloud.heistClaim(this.me);
    if (r.error){ this.msg(r.error); return; }
    this.heist.done_at = this.heist.done_at || new Date().toISOString();
    this.cTgL = undefined;
    this.scene?.setHeist?.(this.heist.step, this.heist.done_at); this.scene?.celebrate?.();
    fanfare(); setTimeout(fanfare, 700);
    setTimeout(async () => { this.render(); this.questChip(); if (r.paid > 0) flyCoins(r.paid);
      this.msg(r.paid > 0 ? `🏅 ${DANA}: "אתה הבלש הכי טוב בעיר!" 🪙 +600 מטבעות!` : `${DANA}: "הכתר כבר במקום. תודה שוב! 🏅"`);
      if (r.paid > 0){
        await new Promise(res => setTimeout(res, 2600));
        await ask({ title: DANA, text: (r.gift ? 'רגע, יש לי עוד משהו בשבילך: 🧭 מצפן של בלשים! הוא מראה את הדרך בים, וגם לכל מקום שהמשימה הבאה תדרוש. ' : 'ואת המצפן שלך תשמור קרוב: 🧭 הוא יראה לך את הדרך. ')
          + 'ועוד משהו... בתיק של ראקי מצאנו כרטיס ישן ללונה פארק הנטוש, בקצה המזרחי של העיר. 🎡 אומרים שבלילות נדלקים שם אורות, ושומעים מוזיקה של קרוסלה... אבל הוא סגור כבר שנים! 👀', ok: '🧭 תודה!' });
        if (r.gift){ beep(900, .06); setTimeout(() => beep(1300, .1), 120); this.msg('🧭 קיבלתם מצפן! הוא בתיק, והמחט מראה לאן ללכת'); }
      }
    }, 900);
  },

  // ---------- המשימה של בִּיפּ ----------
  async madvance(to, answer){
    const r = await Cloud.missionStep(this.me, to, answer);
    if (r?.ok){ this.mission.step = r.step; this.scene?.setMission?.(r.step, this.mission.done_at); this.questChip(); }
    return r;
  },
  async mriddle(to, title, q, hint, okMsg){
    let wrong = 0;
    const ans = await ask({ title, text: q, input: '', ok: 'זאת התשובה!',
      validate: async v => { const r = await this.madvance(to, v); if (r?.ok) return null; if (r?.error) return r.error; wrong++; beep(160, .25, 'square'); return wrong >= 2 ? `לא נכון. ${hint}` : 'בִּיפּ-בּוּפּ... לא נכון 🤖 נסו שוב'; } });
    if (ans === null || ans === undefined || (this.mission.step || 0) < to) return false;
    fanfare(); this.msg(okMsg); return true;
  },
  async bip(){
    const s = this.mission.step || 0;
    if (this.mission.done_at) return;
    beep(1200, .05); setTimeout(() => beep(1500, .05), 90); setTimeout(() => beep(1000, .08), 180);
    if (s === 0){
      const ok = await ask({ title: BIP, text: 'בִּיפּ! בּוּפּ! 👽 שלום, יצור אדמה! אני בִּיפּ, מכוכב ציפציף. החללית שלי נפגעה ממטאור והתרסקה פה, בגן! חמישה חלקים חשובים עפו לכל עבר... בלעדיהם לא אוכל לחזור הביתה 😢 תעזרו לי?', ok: '🚀 בטח שאעזור!' });
      if (!ok) return;
      await this.madvance(1); fanfare();
      await ask({ title: BIP, text: 'יופי! קחו את הגלאי שלי 📡 (הוא בתיק 🎒). כשתתקרבו לחלק, הוא יצפצף. אבל קודם... בכוכב שלי לא אומרים מספרים סתם. רק מי שפותר חידה יודע לאן עף החלק הראשון!', ok: 'מוכנים לחידה!' });
      return this.mriddle(2, BIP, 'לתמנון יש רגליים. כמה רגליים יש לשלושה תמנונים, ועוד רגל אחת של ציפור? 🐙🐙🐙 + 🐦', 'לתמנון יש 8 רגליים. 3 תמנונים = 8 + 8 + 8', '🏢 החלק הראשון עף לבניין עם המספר הזה! הוא נכנס מהחלון של הקומה הראשונה');
    }
    if (s === 1) return this.mriddle(2, BIP, 'לתמנון יש רגליים. כמה רגליים יש לשלושה תמנונים, ועוד רגל אחת של ציפור? 🐙🐙🐙 + 🐦', 'לתמנון יש 8 רגליים. 3 תמנונים = 8 + 8 + 8', '🏢 החלק הראשון עף לבניין עם המספר הזה! הוא נכנס מהחלון של הקומה הראשונה');
    if (s === 6){
      await ask({ title: BIP, text: 'וואו! 4 חלקים! 🤩 חסר רק תא הדלק 🔋... ואותו אני שמרתי במקום הכי סודי: מעבדה שבניתי מתחת לעיר, כשנחתתי פה לפני מאה שנה! נכנסים אליה דרך המעלית שבלובי של הבניינים. המעלית תבקש קוד... בכל חלק חרוטה ספרה. לפי הסדר שמצאתם! 🔢', ok: '🛗 יוצאים לדרך!' });
      return;
    }
    if (s === 8){
      await ask({ title: BIP, text: 'תא הדלק! 🔋 אתם גאונים! עכשיו אני מרכיב הכול... 🔧🔩 רגע אחרון: החללית נדלקת רק עם מילת קסם. ⚡', ok: 'מה המילה?' });
      const ok = await this.mriddle(9, BIP, 'המילה היא האות הראשונה של כל חלק, לפי הסדר שבו מצאתם אותם. מה המילה? 🔤', 'החלקים הם: חיישן, לייזר, לוח בקרה, יהלום, תא דלק. מה האות הראשונה של כל אחד?', '🚀 החללית נדלקת!!!');
      if (ok) this.launch();
      return;
    }
    if (s >= 9) return this.launch();
    const say = { 2: 'בִּיפּ! החלק הראשון עף לבניין 25. הוא נכנס מהחלון של הקומה הראשונה! 🏢', 3: 'החיישן חזר! עכשיו הגלאי עובד 📡 ככל שהוא מצפצף מהר יותר, אתם קרובים יותר! לכו לפי הפסים.', 4: 'עוד חלק! הגלאי שוב קולט משהו... עקבו אחריו 📡', 5: 'הגלאי מצביע למעלה ⬆️... החלק הזה תקוע גבוה גבוה בשמיים! איך מגיעים לשם? 🤔', 7: 'הקוד עבד?! 🤩 תא הדלק מחכה במעבדה הסודית. מהר! 🔋' }[s];
    await ask({ title: BIP, text: say, ok: '👍 בדרך!' });
  },
  async missionPart(id, cb){
    const s = this.mission.step || 0, need = { sensor: 2, laser: 3, board: 4, gem: 5, fuel: 7 }[id];
    if (s !== need){ cb?.(false); return; }
    const r = await this.madvance(s + 1);
    if (!r?.ok){ cb?.(false); this.msg(r?.error || 'משהו השתבש, נסו שוב'); return; }
    cb?.(true); fanfare(); setTimeout(() => beep(1400, .06), 300);
    const P = PART_LIST.find(p => p[3] === s + 1);
    setTimeout(() => this.msg(P[2] != null ? `${P[0]} מצאתם את ${P[4]}! חרוטה עליו הספרה ${P[2]} ✨` : `${P[0]} מצאתם את ${P[4]}! מהר, בחזרה לבִּיפּ 🚀`), 50);
  },
  async elevator(cb){
    const s = this.mission.step || 0;
    if (s < 6){ beep(200, .2, 'square'); this.msg('🛗 המעלית לא זזה... יש לוח מקשים מוזר עם 4 משבצות 🤔'); cb(false); return; }
    if (s >= 7){ beep(900); setTimeout(() => beep(1200), 150); beep(900); cb(true); return; }
    let wrong = 0;
    const ans = await ask({ title: '🛗 מעלית', text: 'על לוח המקשים כתוב: "הקוד: 4 ספרות" 🔢', input: '', ok: '⏎ אישור',
      validate: async v => { const r = await this.madvance(7, v); if (r?.ok) return null; if (r?.error) return r.error; wrong++; beep(160, .3, 'square'); return wrong >= 2 ? 'טעות. הספרות חרוטות על החלקים שבתיק 🎒, לפי הסדר שבו מצאתם' : 'טעות! 🚫 נסו שוב'; } });
    if (ans === null || ans === undefined || (this.mission.step || 0) < 7){ cb(false); return; }
    fanfare(); this.msg('🛗 הקוד נכון! יורדים... יורדים... 🔬'); cb(true);
  },
  async launch(){
    const r = await Cloud.missionClaim(this.me);
    if (r.error){ this.msg(r.error); return; }
    this.mission.done_at = this.mission.done_at || new Date().toISOString();
    this.scene?.launchPod?.();
    [0, 400, 800, 1200, 1600].forEach((t, i) => setTimeout(() => beep(300 + i * 150, .15, 'sawtooth'), t));
    setTimeout(() => { fanfare(); setTimeout(fanfare, 700); this.render(); this.questChip(); if (r.paid > 0) flyCoins(r.paid);
      this.msg(r.paid > 0 ? '🚀 בִּיפּ חזר הביתה! "תודה, חבר!" 🪙 +500 מטבעות!' : '🚀 בִּיפּ כבר חזר הביתה... הוא שולח לכם שלום מהחלל 👋'); }, 2200);
    this.scene?.setMission?.(this.mission.step, this.mission.done_at);
  },
  // הגלאי: פסים לפי כמה קרוב, וצפצוף שמהיר יותר כשמתקרבים
  detector(){
    const sig = this.toolOn('det') ? this.scene?.signal?.() : null, d = $('ct-det');
    if (!sig){ d.hidden = true; return; }
    d.hidden = false;
    const n = sig.dist < 8 ? 5 : sig.dist < 25 ? 4 : sig.dist < 55 ? 3 : sig.dist < 100 ? 2 : 1;
    if (this.detN !== n){ this.detN = n; $('ct-det-bars').replaceChildren(...[1, 2, 3, 4, 5].map(i => el('i', { class: i <= n ? 'on' : '', style: `height:${4 + i * 3.5}px` }))); }
    d.classList.toggle('hot', n >= 5);
    $('ct-det-t').textContent = sig.up && n >= 3 ? '⬆️' : '';
    const now = performance.now(), gap = [0, 2400, 1500, 900, 450, 200][n];
    if (now - (this.detBeep || 0) > gap){ this.detBeep = now; beep(600 + n * 180, .04); }
  },

  // ---------- נכנסים לבניין ----------
  async enter(p){
    const me = this.me;
    if (this.westClosed()) return;
    if (p.kind === 'captain') return this.captain();
    if (p.kind === 'station') return this.station(p.n);
    if (p.kind === 'dig') return this.dig();
    if (p.kind === 'bip') return this.bip();
    if (p.kind === 'dana') return this.dana();
    if (p.kind === 'warehouse') return this.warehouse();
    if (p.kind === 'safe') return this.safe();
    if (p.kind === 'luna') return this.lunaGateTalk();
    if (p.kind === 'highway') return this.highwayGate();
    if (p.kind === 'fut') return this.futSpot(p);
    if (['carousel', 'shoot', 'coaster', 'haunted', 'wheel'].includes(p.kind)) return this.attraction(p.kind);
    if (p.kind === 'home'){
      if (await ask({ title: '🏠 לחזור הביתה?', text: this.scene?.inCar ? 'משאירים את הרכב בחניה וחוזרים לעולם שלך, לחצר.' : 'חוזרים לעולם שלך, לחצר.', ok: 'הביתה' })) this.leave();
      return;
    }
    if (p.kind === 'shop') return this.openShop(p);
    if (p.kind === 'talk') return this.westTalk(p);
    if (p.kind === 'game'){
      const ok = await ask({ title: `${p.icon} ${p.name}`, text: { reading: 'כאן קוראים סיפורים ועונים על שאלות. לשחק?', maze: 'מגדל של מבוכים. לשחק?', memory: 'משחק זיכרון עם קלפים. לשחק?', skyroads: 'נוסעים בחללית בכבישי החלל. לשחק?' }[p.game] || 'לשחק?', ok: '🎮 לשחק' });
      if (!ok) return;
      this.spawn = this.scene?.where(); this.resumeJob = this.scene?.jobState(); this.stopPresence(); this.scene?.dispose(); this.scene = null;
      const started = await World.playSolo(me, p.game, () => { show('s-city'); this.render(); this.mount(); });
      if (!started){ show('s-city'); this.mount(); this.msg('המשחק הזה סגור כרגע'); }
      return;
    }
    if (p.kind === 'job'){
      const cur = this.scene?.job;
      const text = p.job === 'delivery' ? 'לוקחים חבילה ומביאים אותה לבניין אחר בעיר. אפשר ברגל או ברכב. 🪙 6 מטבעות על כל משלוח.'
        : 'אוספים נוסע ומסיעים אותו ליעד. צריך מכונית (לא קטנוע). 🪙 8 מטבעות על כל נסיעה.';
      const ok = await ask({ title: `${p.icon} ${p.name}`, text: (cur ? 'יש לך כבר עבודה, והיא תתבטל. ' : '') + text + ' (עד 60 מטבעות ביום מעבודות)', ok: 'מתחילים!' });
      if (ok){ beep(800); this.scene?.startJob(p.job); }
    }
  },
  jobBar(label){ $('ct-job').hidden = !label; $('ct-job-t').textContent = label || ''; },
  hud(h){
    if (this.inside) return;
    $('ct-horn').hidden = !this.scene?.inCar;
    // הכפתור מראה מה הוא יעשה: 🚗 להיכנס לרכב, 🚶 לצאת, 🦘 לקפוץ
    const k = this.scene?.actionKind();
    if (k && k !== this.actK){ this.actK = k; $('ct-act').textContent = { car: '🚗', heli: '🚁', land: '🛬', exit: '🚶', jump: '🦘', dig: '🪏', horse: '🐎', back: '↩️' }[k]; $('ct-act').setAttribute('aria-label', { car: 'להיכנס לרכב', heli: 'לעלות למסוק', land: 'לנחות', exit: 'לצאת', jump: 'לקפוץ', horse: 'לעלות על הסוס', back: 'להסתובב ולחזור למערב' }[k]);
      if (k === 'heli') this.once('heli', this.touch ? '🚁 מסוק! לחצו על הכפתור כדי לעלות' : '🚁 מסוק! רווח כדי לעלות');
      if (k === 'car') this.once('car', this.touch ? '🚗 לחצו על הכפתור כדי להיכנס לרכב' : '🚗 רווח: להיכנס לרכב'); }
    this.detector(); this.trailHud();
    this.scene?.setHighwayOpen?.(this.allDone());
    if (this.scene?.setCompassTarget){ const tg = this.world === 'future' ? this.futTarget() : this.world === 'west' ? null : this.lunaTarget(); if ((tg && tg.label) !== this.cTgL){ this.cTgL = tg && tg.label; this.scene.setCompassTarget(tg); } }
    if (this.scene?.chase) this.once('island-cam', this.joyOn ? '🏝️ באי המצלמה מאחוריכם: העיגול למעלה = קדימה, לצדדים = מסתובבים' : '🏝️ באי המצלמה מאחוריכם: למעלה = קדימה, ימינה ושמאלה = מסתובבים');
    let cp = h?.compass;
    if (cp && !Cloud.owns(this.me?.id, 'compass')){ const ship = h.to === 'harbor' || h.to === 'island'; cp = false; h = null; if (ship) this.once('compass-tip', '🧭 טיפ: בסוכנות הרכב אפשר לקנות מצפן שמראה את הדרך בים'); }
    if (cp && !this.toolOn('compass')){ cp = false; h = null; }
    $('ct-compass').hidden = !cp;
    if (cp){ $('ct-needle').style.transform = `rotate(${h.angle}rad)`; $('ct-cto').textContent = h.to === 'harbor' ? '⚓ הנמל' : h.to === 'island' ? '🏝️ האי' : h.to; $('ct-cdist').textContent = h.dist < 25 ? 'כמעט שם!' : `${h.dist} מ׳`; h = null; }
    $('ct-arrow').hidden = !h;
    if (h){ $('ct-arrow').firstElementChild.style.transform = `rotate(${h.angle}rad)`; $('ct-dist').textContent = `${h.dist} מ׳`; }
  },
  async jobDone(kind){
    const me = this.me, r = await Cloud.jobDone(me, kind);
    if (r.error){ this.msg(r.error); return; }
    if (r.paid > 0){ fanfare(); this.msg(`🎉 כל הכבוד! 🪙 +${r.paid} מטבעות`); this.render(); flyCoins(r.paid); }
    else this.msg(r.why === 'cap' ? '🎉 כל הכבוד! היום כבר הרווחתם את כל המטבעות מעבודות. מחר אפשר עוד' : '🎉 כל הכבוד! (קצת מהר מדי, הפעם בלי מטבעות)');
  },

  // ---------- מפה קטנה: העיר מלמעלה, ואיפה אני ----------
  toggleMap(on = $('ct-mapbox').hidden){
    $('ct-mapbox').hidden = !on; clearInterval(this.mapT);
    if (on){ beep(650); this.drawMap(); this.mapT = setInterval(() => this.drawMap(), 250); }
  },
  drawMap(){
    const c = $('ct-mapc'), x = c.getContext('2d'), S = c.width, E = HALF + ROAD / 2 + 3, k = S / (E * 2), P = (vx, vz) => [(vx + E) * k, (vz + E) * k];
    x.fillStyle = '#7cc855'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#5a5f66';
    for (let i = 0; i <= NB; i++){ const r = roadAt(i); x.fillRect(...P(r - ROAD / 2, -E + 3), ROAD * k, (E * 2 - 6) * k); x.fillRect(...P(-E + 3, r - ROAD / 2), (E * 2 - 6) * k, ROAD * k); }
    const byB = new Map((this.scene?.places || PLACES).map(p => [p.bx + ',' + p.bz, p]));
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++){
      const c0 = blockCenter(bx, bz), p = byB.get(bx + ',' + bz), h = BLOCK / 2;
      x.fillStyle = p?.kind === 'park' ? '#8bd16a' : p?.kind === 'home' ? '#ffcc80' : p ? '#ffffff' : '#cfd8dc';
      x.fillRect(...P(c0.x - h, c0.z - h), BLOCK * k, BLOCK * k);
      if (p && p.icon){ x.font = `${Math.round(BLOCK * k * .5)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.fillText(p.icon, ...P(c0.x, c0.z)); }
    }
    const sc = this.scene; if (!sc) return;
    const dot = (vx, vz, r, fill, stroke = '#fff') => { x.beginPath(); x.arc(...P(vx, vz), r, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); x.lineWidth = 2; x.strokeStyle = stroke; x.stroke(); };
    // מנחתי מסוקים (H) והמסוק
    x.font = `bold ${Math.round(k * 4)}px Arial`; sc.pads?.().forEach(p => { dot(p.x, p.z, 6, '#37474f', '#ffd54f'); x.fillStyle = '#fff'; x.fillText('H', ...P(p.x, p.z)); });
    const hp = sc.heliAt?.(); if (hp){ x.font = '16px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; x.fillText('🚁', ...P(hp.x, hp.z - 4)); }
    const t = sc.jobTarget(); if (t) dot(t.x, t.z, 7, '#ffd54f', '#263238');
    sc.othersPos().forEach(o => dot(o.x, o.z, 5, o.color || '#90a4ae'));
    // אני: חץ בכיוון שאני פונה
    const w = sc.where(), [mx, my] = P(w.x, w.z);
    x.save(); x.translate(mx, my); x.rotate(Math.PI - w.ry); x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 8); x.lineTo(0, 4); x.lineTo(-8, 8); x.closePath();
    x.fillStyle = '#e53935'; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); x.restore();
  },

  // ---------- חנות ----------
  openShop(p){
    this.shop = p; this.shopCat = p.cats[0]; this.renderShop(); $('ct-shop').hidden = false;
  },
  closeShop(){ $('ct-shop').hidden = true; this.shop = null; if (this.needRemount && !this.inside){ this.needRemount = false; this.spawn = this.scene?.where?.() || this.spawn; this.mount(); } },
  renderShop(){
    const p = this.shop; if (!p) return;
    const me = this.me, list = Cloud.items.filter(i => i.category === this.shopCat && i.active !== false);
    if (this.shopCat === 'horsecoat' || this.shopCat === 'saddle') return this.renderStable(p);
    $('ct-shop-t').textContent = `${p.icon} ${p.name} · 🪙 ${me.coins || 0}`;
    $('ct-shop-tabs').replaceChildren(...(p.cats.length > 1 ? p.cats.map(c => el('button', { class: 'opt tab' + (c === this.shopCat ? ' sel' : ''), onclick: () => { this.shopCat = c; this.renderShop(); } }, CAT_NAMES[c] || c)) : []));
    const wearable = SLOTS.includes(this.shopCat);
    $('ct-shop-list').replaceChildren(...list.map(it => {
      const owned = Cloud.owns(me.id, it.id), worn = wearable && me.avatar?.[this.shopCat] === it.id;
      const btn = owned
        ? (wearable ? el('button', { class: worn ? 'ghost' : '', onclick: () => this.wear(it, !worn) }, worn ? 'להוריד' : (this.shopCat === 'pet' ? '🐾 לקחת' : '👕 ללבוש')) : el('span', { class: 'tag' }, it.category === 'car' ? '✔️ בחניה' : '✔️ שלך'))
        : el('button', { onclick: () => this.buy(it) }, `🪙 ${it.price}`);
      return el('div', { class: 'ct-item' }, el('div', { class: 'ct-ic' }, it.icon), el('div', { class: 'ct-nm' }, it.name), btn);
    }));
  },
  // ---------- האורווה (במערב): בוחרים צבע לסוס (בחינם) וקונים אוכפים ----------
  horsePrefs(){ try{ return JSON.parse(localStorage.getItem('kgHorse_' + this.kidId) || '{}'); }catch(e){ return {}; } },
  setHorsePrefs(v){ try{ localStorage.setItem('kgHorse_' + this.kidId, JSON.stringify({ ...this.horsePrefs(), ...v })); }catch(e){} },
  // סוס: פרס של משימה 5, או סוס זמני ממילת קוד סודית (רק עד שסוגרים את המשחק)
  hasHorse(){ const me = this.me; return !!me && (Cloud.owns(me.id, 'horse') || this.tempHorse === me.id); },
  isHorseCode(t){ let h = 5381; for (const c of t) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h === 3341559525; },
  // מילת קוד סודית שניה: קופצים ישר לכניסה למערב הפרוע, על סוס (גם בלי סוס), ומי שלא נרשם מתחיל את המרדף
  isWestCode(t){ let h = 5381; for (const c of t) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h === WEST_CODE; },
  westEntry(){ return { state: { dir: 1, u: TRAIL_LEN - 2, x: TRAIL_X, lane: 1, v: 12, horse: this.horseInfo() }, spawn: { x: TRAIL_X, z: 79.5 + 2, ry: Math.PI } }; },
  westJump(){
    if (this.inside || !this.me) return;
    if (!this.hasHorse()) this.tempHorse = this.me.id;
    this.westWord = true; beep(500, .1); setTimeout(() => beep(900, .15), 120); this.msg('🤠 יי-הא! דוהרים למערב הפרוע...');
    const w = this.westEntry(); this.trailState = w.state; this.switchWorld('west', w.spawn, null, false);
  },
  horseCode(){
    this.closeChat(); $('ct-chat-in').value = '';
    if (this.hasHorse()){ this.msg('🐎 כבר יש לכם סוס!'); return; }
    this.tempHorse = this.me.id; fanfare();
    if (this.world === 'future'){ this.msg('🐎 הופ! סוס חיכה לכם ליד העמוד של השריף, בשביל הסוסים בצפון. דהרו למערב הפרוע! 🤠'); setTimeout(() => { if (this.inside || !this.scene || this.world !== 'future') return; this.spawn = this.scene.where(); this.mount(); }, 1500); }
    else this.msg('🐎 הופ! יש לכם סוס. הוא מחכה ליד העמוד של השריף, בשביל הסוסים בצפון עיר העתיד 🤠');
  },
  horseInfo(){
    const me = this.me; if (!me || !this.hasHorse()) return null;
    const pr = this.horsePrefs(), sd = pr.saddle && Cloud.owns(me.id, pr.saddle) ? pr.saddle : null;
    return { coat: HORSE_COATS[pr.coat] ? pr.coat : 'gold', saddle: SADDLES[sd] || '#c62828', saddleId: sd };
  },
  renderStable(p){
    const me = this.me, has = this.hasHorse(), h = this.horseInfo(), cat = this.shopCat;
    $('ct-shop-t').textContent = `${p.icon} ${p.name} · 🪙 ${me.coins || 0}`;
    $('ct-shop-tabs').replaceChildren(...p.cats.map(c => el('button', { class: 'opt tab' + (c === cat ? ' sel' : ''), onclick: () => { this.shopCat = c; this.renderShop(); } }, CAT_NAMES[c] || c)));
    const again = () => { this.renderShop(); this.spawn = this.scene?.where?.() || this.spawn; };
    if (cat === 'horsecoat'){
      if (!has){ $('ct-shop-list').replaceChildren(el('p', { class: 'muted' }, '🐎 עוד אין לך סוס. השריף ג׳ק, בעיר העתיד, יודע איך משיגים אחד 🤠')); return; }
      $('ct-shop-list').replaceChildren(...Object.entries(HORSE_COATS).map(([id, [col, mane, name]]) => el('div', { class: 'ct-item' },
        el('div', { class: 'ct-ic' }, el('span', { style: `display:inline-block;width:1.3em;height:1.3em;border-radius:50%;background:${col};border:.25em solid ${mane}` })), el('div', { class: 'ct-nm' }, `סוס ${name}`),
        h.coat === id ? el('span', { class: 'tag' }, '✔️ שלך') : el('button', { onclick: () => { this.setHorsePrefs({ coat: id }); beep(800); this.msg(`🐎 הסוס שלך עכשיו ${name}! הוא מחכה ליד הבית`); again(); this.remountSoon(); } }, '🐎 לבחור'))));
      return;
    }
    const list = Cloud.items.filter(i => i.category === 'saddle' && i.active !== false);
    $('ct-shop-list').replaceChildren(...(list.length ? list.map(it => { const owned = Cloud.owns(me.id, it.id), on = h?.saddleId === it.id;
      const btn = owned ? (on ? el('span', { class: 'tag' }, '✔️ על הסוס') : el('button', { onclick: () => { if (!has){ this.msg('🐎 קודם צריך סוס'); return; } this.setHorsePrefs({ saddle: it.id }); beep(800); this.msg(`${it.icon} ה${it.name} על הסוס!`); again(); this.remountSoon(); } }, '🏇 לשים')) : el('button', { onclick: () => this.buy(it) }, `🪙 ${it.price}`);
      return el('div', { class: 'ct-item' }, el('div', { class: 'ct-ic' }, el('span', { style: `display:inline-block;width:1.5em;height:.9em;border-radius:.5em .5em .2em .2em;background:${SADDLES[it.id] || '#6d4c41'}` })), el('div', { class: 'ct-nm' }, it.name), btn); }) : [el('p', { class: 'muted' }, 'האוכפים בדרך מהעיר הגדולה... 🏇')]));
  },
  // אחרי שינוי בסוס: בונים את העיירה מחדש באותו מקום (כשסוגרים את החנות)
  remountSoon(){ this.needRemount = true; },
  // מקומות שמדברים: תחנת השריף והבנק במערב
  async westTalk(p){
    beep(700);
    if (p.talk === 'sheriff') await ask({ title: '⭐ תחנת השריף', text: 'הסגן של השריף ג׳ק מרים את הראש מהשולחן 🤠\n\n"השריף? הוא נסע לעיר העתיד עם ברק, הסוסה שלו. מאז שקט פה... רק כדורי קוצים מתגלגלים ברחוב 🌵"', ok: '👍' });
    else await ask({ title: '🏦 הבנק', text: 'הבנק של העיירה. הכספת סגורה במנעול ענק 🔒\n\n"את המטבעות שלכם אנחנו שומרים בכיס, בוקרים!" אומר הפקיד עם החליפה והכובע 🎩', ok: '👍' });
  },
  async buy(it){
    const me = this.me;
    if ((me.coins || 0) < it.price){ beep(150, .1, 'sawtooth'); this.msg(`חסרים ${it.price - (me.coins || 0)} מטבעות. אפשר להרוויח בעבודות 📮🚕 ובמשחקים`); return; }
    const ok = await ask({ title: `לקנות ${it.icon} ${it.name}?`, text: `זה עולה 🪙 ${it.price}. יישאר לך 🪙 ${(me.coins || 0) - it.price}.`, ok: 'קונים!' });
    if (!ok) return;
    const err = await Cloud.buy(me, it);
    if (err){ this.msg(err); return; }
    fanfare(); this.render();
    if (it.category === 'car'){ this.scene?.addOwnedCar(it.id); this.msg(`🚗 ה${it.name} מחכה לך בחניה ליד הבית!`); }
    else if (it.category === 'saddle'){ if (this.hasHorse()){ this.setHorsePrefs({ saddle: it.id }); this.remountSoon(); } this.msg(`${it.icon} ה${it.name} שלך! ${this.hasHorse() ? 'הוא כבר על הסוס 🐎' : ''}`); }
    else if (SLOTS.includes(it.category)) await this.wear(it, true);
    else this.msg(`${it.icon} ${it.name} מחכה במחסן בעולם שלך`);
    this.renderShop();
  },
  async wear(it, on){
    const me = this.me, err = await Cloud.equip(me, it.category, on ? it.id : null);
    if (err){ this.msg(err); return; }
    beep(800); this.scene?.setLook(lookOf(me), wornOf(me)); this.renderShop();
  },

  // ---------- ילדים אחרים בעיר ----------
  startPresence(){
    clearInterval(this.presT);
    Cloud.city.join(m => this.onLive(m));
    let lastKey = '', lastAt = 0, lastInfo = 0;
    this.presT = setInterval(() => {
      if (!this.scene || document.hidden || !$('s-city').classList.contains('active')) return;
      const st = this.scene.getState(), key = JSON.stringify(st), now = Date.now();
      if (key === lastKey && now - lastAt < 2000) return;
      lastKey = key; lastAt = now;
      const me = this.me, msg = { k: me.id, ...st };
      if (now - lastInfo > 1900){ lastInfo = now; const w = wornOf(me); delete w.bg; msg.i = { n: me.name, c: me.color, lk: lookOf(me), wn: w }; }
      Cloud.city.send(msg);
    }, 250);
  },
  stopPresence(){ clearInterval(this.presT); this.presT = null; if (this.me) Cloud.city.send({ k: this.me.id, gone: true }); Cloud.city.leave(); },
  // מי זה: ילד מהמשפחה או ממשפחה חברה (מכירים), או ילד אחר בעיר
  who(k, i){
    const known = Cloud.anyKid(k);
    if (known) return this.info[k] = { name: known.name, color: known.color, look: lookOf(known), worn: wornOf(known), known: true };
    if (i){
      const worn = {}; if (i.wn && typeof i.wn === 'object') SLOTS.forEach(s => { if (typeof i.wn[s] === 'string' && i.wn[s].length < 40 && s !== 'bg') worn[s] = i.wn[s]; });
      this.info[k] = { name: clean(String(i.n || '')).slice(0, 14) || 'ילד', color: /^#[0-9a-f]{6}$/i.test(i.c) ? i.c : '#90a4ae', look: lookOf({ id: k, avatar: { look: i.lk || {} } }), worn, known: false };
    }
    return this.info[k];
  },
  onLive(m){
    if (!this.scene || !m || typeof m.k !== 'string' || m.k === this.me?.id) return;
    if (m.gone){ this.scene.removeOther(m.k); return; }
    const info = this.who(m.k, m.i); if (!info) return;
    if (m.say){
      if (!this.scene.hasOther(m.k)) return;
      const text = String(m.say).slice(0, 60), now = Date.now();
      if (now - (this.lastSay[m.k] || 0) < 700) return; this.lastSay[m.k] = now;
      // ילד שלא מכירים: רק משפטים מוכנים ואימוג׳י
      if (!info.known && !QUICK.includes(text) && !EMOJI_ONLY.test(text)) return;
      this.scene.say(m.k, text);
      if (!isMuted() && hebrewVoice()) speak(`${info.name} אומר: ${text.replace(/\p{Extended_Pictographic}/gu, '')}`, 1);
      return;
    }
    if (!Array.isArray(m.p) || m.p.length !== 14 || !m.p.every(Number.isFinite)) return;
    this.scene.updateOther(m.k, info, m);
  },

  // ---------- בועות דיבור ----------
  openChat(){ $('ct-chat').hidden = false; $('ct-chatbtn').hidden = true; if (!this.touch) setTimeout(() => $('ct-chat-in').focus(), 30); },
  closeChat(){ $('ct-chat').hidden = true; $('ct-chatbtn').hidden = false; $('ct-chat-in').blur(); },
  sendSay(text){
    text = String(text || '').replace(/[<>]/g, '').trim().slice(0, 60);
    if (!text || !this.scene) return;
    if (this.isHorseCode(text)) return this.horseCode();
    if (this.isWestCode(text)){ this.closeChat(); $('ct-chat-in').value = ''; return this.westJump(); }
    const now = Date.now(); if (now - (this.mySay || 0) < 700) return; this.mySay = now;
    beep(700); this.scene.say('me', text); Cloud.city.send({ k: this.me.id, say: text });
    $('ct-chat-in').value = ''; this.closeChat();
    if (!this.inside && this.scene?.nearCaptain?.()) setTimeout(() => this.captainHear(text), 900);
  },

  shutdown(){
    if (!this.scene && !this.inside && !this.oldScene) return;
    this.closeShop(); this.closeChat(); this.toggleMap(false); this.exitFull?.(); this.stopPresence();
    this.inside = false; this.oldScene?.dispose(); this.oldCanvas?.remove(); this.oldScene = this.oldCanvas = null;
    this.scene?.dispose(); this.scene = null;
  },
  leave(){
    beep(500); this.closeShop(); this.closeChat(); this.toggleMap(false); this.exitFull?.();
    this.stopPresence(); this.scene?.dispose(); this.scene = null;
    (this.back || (() => {}))();
  },

  bind(){
    $('ct-map').onclick = () => this.toggleMap();
    $('ct-quest').onclick = () => this.openQuest();
    $('ct-qclose').onclick = () => { $('ct-qbox').hidden = true; };
    $('ct-tmap').onclick = () => { $('ct-tmap').hidden = true; };
    $('ct-horn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.scene?.horn(); });
    $('ct-mapbox').onclick = () => this.toggleMap(false);
    $('ct-shop-x').onclick = () => { beep(500); this.closeShop(); };
    $('ct-job-x').onclick = () => { beep(500); this.scene?.cancelJob(); };
    $('ct-quick').replaceChildren(...QUICK.map(q => el('button', { class: 'pl-q', onclick: () => this.sendSay(q) }, q)));
    $('ct-emo').replaceChildren(...EMO.map(e => el('button', { class: 'pl-e', onclick: () => this.sendSay(e) }, e)));
    $('ct-chatbtn').onclick = () => { beep(650); this.openChat(); };
    $('ct-chat-x').onclick = () => this.closeChat();
    $('ct-chat-send').onclick = () => this.sendSay($('ct-chat-in').value);
    $('ct-chat-in').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') this.sendSay($('ct-chat-in').value); if (e.key === 'Escape') this.closeChat(); };
    // ג'ויסטיק
    const j = $('ct-joy'), knob = j.querySelector('.knob'); let id = null;
    const set = e => {
      const r = j.getBoundingClientRect(), R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const l = Math.hypot(dx, dy);
      if (l > R){ dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`; this.scene?.setJoy(dx / R, -dy / R);
    };
    j.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; j.setPointerCapture(id); j.classList.add('on'); set(e); });
    j.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; j.classList.remove('on'); knob.style.transform = ''; this.scene?.setJoy(0, 0); };
    j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
    $('ct-act').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); beep(700); this.scene?.action(); });
    // מסך מלא
    const wrap = $('ct-wrap'), fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const setFull = on => { wrap.classList.toggle('full', on); document.body.classList.toggle('sk-noscroll', on); $('ct-full').textContent = on ? '✕' : '⛶'; };
    $('ct-full').onclick = async () => {
      beep(600);
      if (wrap.classList.contains('full')){ if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); setFull(false); return; }
      // כל הדף (כך גם חלונות שאלה וחנות נראים)
      const root = document.documentElement, req = root.requestFullscreen || root.webkitRequestFullscreen; if (req){ try{ await req.call(root); }catch(e){} }
      setFull(true);
    };
    const onFs = () => { if (!fsEl() && wrap.classList.contains('full')) setFull(false); };
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
    this.exitFull = () => { if (wrap.classList.contains('full')){ if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); setFull(false); } };
    window.addEventListener('pagehide', () => { if (this.presT) this.stopPresence(); });
  }
};
