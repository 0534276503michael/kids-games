// עיר העתיד: מה קורה בכל שלב של ארבע המשימות, מה אומרות הדמויות, מה בתיק ולאן המצפן מראה.
// השרת שומר כל שלב ובודק את התשובות (fut_get / fut_step / fut_claim). המשימות סודיות: לא מתעדים את השלבים במסמכים.
import { $, ask } from '../core/ui.js';
import { beep, fanfare } from '../core/fx.js';
import { Cloud } from '../cloud.js';
import { flyCoins } from '../reward.js';
import { lookOf, wornOf } from '../avatar3d/look.js';
import { isMuted } from '../core/fx.js';
import { say as speak, hebrewVoice } from '../core/speech.js';

const ZIP = '🤖 זיפ', NOVA = '📚 נובה', SPARK = '✨ ניצוץ', ORA = '👷‍♀️ אורה', ASTRO = '📡 אסטרו', JACK = '🤠 השריף ג׳ק';
const SHOE_LETTERS = ['ק', 'ר', 'ב'];                         // האותיות על הפרסות, לפי הסדר שמוצאים אותן
export const NO_HORSE = 'עצור, חבר! זה שביל לסוסים בלבד. לך תשיג סוס ותחזור 🤠';
const DIGITS = [3, 8, 1, 6];                                  // המספרים שעל השבבים של זיפ
const WORDS = ['הכוכב', 'הכחול', 'נחת', 'בגן', 'הקריסטל'];   // ההודעה של נובה
const FRAGS = ['שער', 'אל', 'הכוכבים'];                      // מפת הכוכבים של אסטרו
const ENGINES = ['צפון-מערב', 'צפון-מזרח', 'דרום-מזרח', 'דרום-מערב'];
const PRIZE = { 1: 800, 2: 900, 3: 1000, 4: 1100, 5: 0 };
const NAMES = { 1: '🤖 השבבים של זיפ', 2: '✨ הכוכב שנפל', 3: '⚙️ מנועי הענן', 4: '📡 האות מהצפון', 5: '🐎 הסוסה של השריף' };

// ---------- מה כתוב בתיק ----------
export function futGoals(f){
  const m = f?.m || {}, g = [], S = i => m[i]?.step || 0, D = i => !!m[i]?.done_at;
  if (!D(1) && S(1)) g.push(S(1) <= 4 ? `למצוא שבב זיכרון ${S(1)} מתוך 4 💾 (המצפן יודע איפה)` : 'לחזור לזיפ במשטח השיגור, עם הקוד 🤖');
  if (D(1) && !D(2) && S(2)) g.push(S(2) <= 5 ? `לאסוף מילה מרחפת ${S(2)} מתוך 5 📜` : S(2) === 6 ? 'לחזור לנובה ליד בית הספר ולענות על השאלה 📚' : 'למצוא את הכוכב שנפל בגן הקריסטל הגדול ✨');
  if (D(2) && !D(3) && S(3)) g.push({ 1: 'לאסוף 8 כדורי אנרגיה ⚡ בזמן (מתחילים אצל אורה)', 2: 'לחזור לאורה ולפתור את חשבון האנרגיה 🧮', 3: 'להטעין את הכור (אצל אורה) ⚛️' }[S(3)]
    || (S(3) <= 7 ? `להדליק את המנוע ה${ENGINES[S(3) - 4]} ⚙️` : 'לחזור לאורה במשטח השיגור 👷‍♀️'));
  if (D(3) && !D(4) && S(4)) g.push(S(4) === 1 ? 'לפענח את האות של אסטרו 🔢' : S(4) <= 4 ? `למצוא חלק ${S(4) - 1} מתוך 3 של מפת הכוכבים 🗺️` : 'לחזור לאסטרו במצפה הכוכבים בצפון 📡');
  if (D(4) && !D(5) && S(5)) g.push(S(5) <= 3 ? `למצוא פרסת זהב ${S(5)} מתוך 3 🧲 (המצפן יודע איפה)` : S(5) === 4 ? 'לחזור לשריף בשביל הסוסים בצפון 🤠' : S(5) === 5 ? 'למצוא את ברק, הסוסה שברחה 🐎 (המצפן יודע איפה היא)' : S(5) === 6 ? 'להביא את ברק לשריף. היא הולכת אחריכם 🐎' : 'לענות לשריף על השאלה האחרונה 🤠');
  return g;
}
export function futItems(f){
  const m = f?.m || {}, S = i => m[i]?.step || 0, D = i => !!m[i]?.done_at, it = [];
  if (!D(1)) DIGITS.slice(0, Math.max(0, S(1) - 1)).forEach((d, i) => it.push({ icon: '💾', name: `שבב ${i + 1}`, digit: d, info: `שבב זיכרון של זיפ. כתוב עליו המספר ${d}` }));
  if (D(1)) it.push({ icon: '🔩', name: 'בורג מזל מזיפ', info: 'מתנה מזיפ, הרובוט ממשטח השיגור 🤖', done: true });
  if (D(1) && !D(2) && S(2) >= 2){ const w = WORDS.slice(0, Math.min(5, S(2) - 1)).join(' '); it.push({ icon: '📜', name: `המילים: ${w}`, info: `המילים שאספתם, לפי הסדר:\n\n${w}` }); }
  if (D(2)) it.push({ icon: '✨', name: 'נוצה זוהרת מניצוץ', info: 'נוצה זוהרת, מזכרת מניצוץ ✨', done: true });
  if (D(3)) it.push({ icon: '⚙️', name: 'אות הוקרה מאורה', info: 'אות הוקרה מאורה, על שהדלקתם את מנועי הענן ⚙️', done: true });
  const fr = D(3) && !D(4) ? FRAGS.slice(0, S(4) >= 4 ? Math.min(3, S(4) - 2) : S(4) === 3 ? 1 : 0) : [];
  if (fr.length) it.push({ icon: '🗺️', name: `מפת כוכבים: ${fr.join(' · ')}`, info: `החלקים של מפת הכוכבים שמצאתם:\n\n${fr.join(' · ')}` });
  if (D(4)) it.push({ icon: '🛸', name: 'מפתח למכונית המעופפת', info: 'מפתח למכונית המעופפת, מתנה מאסטרו 📡', done: true });
  if (D(4) && !D(5) && S(5) >= 2){ const l = SHOE_LETTERS.slice(0, Math.min(3, S(5) - 1)); it.push({ icon: '🧲', name: `פרסות זהב: ${l.join(' · ')}`, info: `פרסות הזהב שמצאתם. על כל אחת חרוטה אות, לפי הסדר:\n\n${l.join(' · ')}` }); }
  if (D(5)) it.push({ icon: '🐎', name: 'ברק, הסוסה שלך', info: 'ברק מחכה לכם ליד עמוד הקשירה בשביל הסוסים, בצפון עיר העתיד. רוכבים עליה בשביל ובמערב הפרוע 🤠', done: true });
  return it;
}
export function futNotes(f){
  const m = f?.m || {}, S = i => m[i]?.step || 0, D = i => !!m[i]?.done_at, n = [];
  if (S(1) && !D(1)) n.push(`${ZIP}: "השבבים התפזרו! אחד ליד השער הוורוד השני, בקצה הצפוני. אחד עף גבוה מעל משטח קפיצה. אחד על הגג הכי גבוה שיש לו סולם. ואחד בגן קריסטלים במזרח."`);
  if (S(1) >= 5 && !D(1)) n.push(`${ZIP}: "הקוד: כל 4 המספרים מהשבבים, מהגדול לקטן."`);
  if (S(2) && !D(2)) n.push(`${NOVA}: "ההודעה התפרקה ל-5 מילים מרחפות. אחת על כביש במערב, אחת גבוה מעל משטח קפיצה, אחת על גג, אחת ליד השער התכלת במערב, ואחת על כביש בצפון. אספו לפי הסדר, וקראו את המשפט!"`);
  if (S(3) && !D(3)) n.push(`${ORA}: "ארבעת מנועי הענן כבו! צריך אנרגיה, חשבון, כור טעון, ואז להדליק אותם לפי הסדר: ${ENGINES.join(', ')}."`);
  if (S(5) && !D(5)) n.push(`${JACK}: "ברק איבדה 3 פרסות זהב בעיר. אחת ליד הכביש בקצה הדרומי, אחת גבוה מעל משטח קפיצה, ואחת על גג עם סולם."`);
  if (S(5) >= 5 && !D(5)) n.push(`${JACK}: "ברק ביישנית. כשמתקרבים היא בורחת... אבל בסוף היא תעצור."`);
  if (S(4) >= 2 && !D(4)) n.push(`${ASTRO}: "האות הוא מפת כוכבים ב-3 חלקים. הראשון על הגג הכי גבוה בעיר. השני ליד השער הוורוד, בקצה הדרומי. השלישי גבוה מעל משטח קפיצה."`);
  return n;
}
export const futSum = f => [1, 2, 3, 4, 5].reduce((a, i) => a * 20 + (f?.m?.[i]?.step || 0) + (f?.m?.[i]?.done_at ? 1 : 0), 0);

// ---------- מתווסף ל-CityUI ----------
export const FutUI = {
  futLoad(kidId){
    this.fut = this.fut?.kid === kidId ? this.fut : { kid: kidId, m: {} };
    return Cloud.futGet({ id: kidId }).then(d => { this.fut = { kid: kidId, m: d?.m || {}, today: d?.today }; this.futSync(); });
  },
  // פעם היה צריך לחכות יום בין חלקי המפה במשימה 4. הוסר (20.12.2026), אין יותר המתנה
  futWait(){ return false; },
  futSync(){ if (!this.fut) return; this.fut.wait4 = this.futWait(); this.scene?.setFut?.(this.fut.m, this.fut.wait4); this.cTgL = undefined; this.questChip?.(); },
  fs(i){ return this.fut?.m?.[i]?.step || 0; }, fd(i){ return !!this.fut?.m?.[i]?.done_at; },
  async fadvance(m, to, answer){
    const r = await Cloud.futStep(this.me, m, to, answer);
    if (r?.ok){ const x = this.fut.m[m] = this.fut.m[m] || {}; if (r.step !== x.step){ x.step = r.step; x.day = this.fut.today; } this.futSync(); }
    return r;
  },
  // חידה: השרת בודק. אחרי 2 טעויות מופיע רמז
  async friddle(m, to, who, q, hint){
    let wrong = 0;
    const ans = await ask({ title: who, text: q, input: '', ok: 'זאת התשובה!',
      validate: async v => { const r = await this.fadvance(m, to, v); if (r?.ok) return null; if (r?.error) return r.error; wrong++; beep(160, .2, 'square'); return wrong >= 2 ? `לא נכון. ${hint}` : 'לא נכון, נסו שוב 🤔'; } });
    if (ans === null || ans === undefined || this.fs(m) < to) return false;
    fanfare(); return true;
  },
  async fclaim(m, who, text){
    const r = await Cloud.futClaim(this.me, m);
    if (r?.error){ this.msg(r.error); return null; }
    const x = this.fut.m[m] = this.fut.m[m] || {}; x.done_at = x.done_at || new Date().toISOString(); this.futSync();
    const at = this.scene?.futPos?.()?.[{ 1: 'zip', 2: 'nova', 3: 'ora', 4: 'astro', 5: 'sheriff' }[m]]; if (at) this.scene?.celebrate?.(at, 14);
    fanfare(); setTimeout(fanfare, 700);
    setTimeout(() => { this.render(); if (r.paid > 0) flyCoins(r.paid); this.msg(r.paid > 0 ? `${NAMES[m]}: הושלמה! 🪙 +${r.paid} מטבעות!` : `${NAMES[m]} 🏆`); }, 900);
    if (text) setTimeout(() => ask({ title: who, text, ok: '👍' }), 2600);
    return r;
  },

  // ---------- לאן המצפן מראה ----------
  futTarget(){
    const P = this.scene?.futPos?.(); if (!P || !this.fut) return null;
    const at = (p, label) => ({ x: p.x, z: p.z, label });
    if (!this.fd(1)){ const s = this.fs(1); return s >= 1 && s <= 4 ? at(P.chips[s - 1], `💾 ${s}/4`) : at(P.zip, ZIP); }
    if (!this.fd(2)){ const s = this.fs(2); return s >= 1 && s <= 5 ? at(P.words[s - 1], `📜 ${s}/5`) : s >= 7 ? at(P.star, '✨ הגן הגדול') : at(P.nova, NOVA); }
    if (!this.fd(3)){ const s = this.fs(3); return s >= 4 && s <= 7 ? at(P.engines[s - 4], `⚙️ ${ENGINES[s - 4]}`) : at(P.ora, ORA); }
    if (!this.fd(4)){ const s = this.fs(4); if (s >= 2 && s <= 4) return at(P.frags[s - 2], `🗺️ ${s - 1}/3`); return at(P.astro, ASTRO); }
    if (!this.fd(5)){ const s = this.fs(5); if (s >= 1 && s <= 3) return at(P.shoes[s - 1], `🧲 ${s}/3`); if (s === 5){ const b = this.scene?.futBarak?.(); if (b) return { x: b.x, z: b.z, label: '🐎 ברק' }; } return at(P.sheriff, JACK); }
    return null;
  },

  // ---------- כשמגיעים לדמות או למכונה ----------
  async futSpot(p){
    if (!this.fut) return;
    beep(900, .05);
    if (p.id === 'zip') return this.zip();
    if (p.id === 'nova') return this.nova();
    if (p.id === 'star') return this.spark();
    if (p.id === 'ora') return this.ora();
    if (p.id === 'engine') return this.engine(p.n);
    if (p.id === 'astro') return this.astro();
    if (p.id === 'sheriff') return this.sheriff();
  },
  futEvent(k, i){
    if (k === 'chip'){ const s = this.fs(1); if (s !== i + 1) return;
      this.fadvance(1, s + 1).then(r => { if (!r?.ok) return; fanfare(); this.msg(s >= 4 ? `💾 שבב 4 מתוך 4! כתוב עליו ${DIGITS[i]}. חזרו לזיפ 🤖` : `💾 שבב ${s} מתוך 4! כתוב עליו המספר ${DIGITS[i]}`); }); return; }
    if (k === 'word'){ const s = this.fs(2); if (s !== i + 1) return;
      this.fadvance(2, s + 1).then(r => { if (!r?.ok) return; fanfare(); this.msg(s >= 5 ? `📜 מילה 5 מתוך 5: "${WORDS[i]}". חזרו לנובה 📚` : `📜 מילה ${s} מתוך 5: "${WORDS[i]}"`); }); return; }
    if (k === 'frag'){ const s = this.fs(4); if (s !== i + 2) return;
      this.fadvance(4, s + 1).then(r => { if (!r?.ok) return; fanfare();
        this.msg(s + 1 >= 5 ? `🗺️ החלק האחרון: "${FRAGS[i]}"! חזרו לאסטרו 📡` : `🗺️ חלק ${i + 1} מתוך 3: "${FRAGS[i]}". המצפן יראה לכם את החלק הבא 🧭`); }); return; }
    if (k === 'shoe'){ const s = this.fs(5); if (s !== i + 1) return;
      this.fadvance(5, s + 1).then(r => { if (!r?.ok) return; fanfare(); this.msg(s >= 3 ? `🧲 פרסה 3 מתוך 3! חרוטה עליה האות "${SHOE_LETTERS[i]}". חזרו לשריף 🤠` : `🧲 פרסת זהב ${s} מתוך 3! חרוטה עליה האות "${SHOE_LETTERS[i]}"`); }); return; }
    if (k === 'barak-run'){ beep(500, .1); setTimeout(() => beep(350, .15), 120); this.msg(i === 1 ? '🐎 היהההה! ברק נבהלה וברחה! המצפן יראה לאן' : '🐎 שוב ברחה! אבל היא כבר מתעייפת...'); this.cTgL = undefined; return; }
    if (k === 'barak-caught'){ this.fadvance(5, 6).then(r => { if (!r?.ok) return; fanfare(); this.msg('🐎 ברק עצרה ונתנה לכם ללטף אותה. עכשיו היא תלך אחריכם: הביאו אותה לשריף! 🤠'); }); return; }
    if (k === 'barak-home'){ this.fadvance(5, 7).then(r => { if (!r?.ok) return; fanfare(); this.msg('🤠 ברק חזרה! דברו עם השריף'); }); return; }
    if (k === 'orb'){ beep(900 + i * 80, .06); this.msg(`⚡ ${i}/8`); return; }
    if (k === 'trial-done'){ this.fadvance(3, 2).then(() => { fanfare(); this.msg('⚡ כל 8 הכדורים! חזרו לאורה במשטח השיגור 👷‍♀️'); }); return; }
    if (k === 'trial-fail'){ beep(200, .4, 'sawtooth'); this.msg('⏱️ נגמר הזמן... האנרגיה התפזרה. חזרו לאורה ונסו שוב!'); }
  },

  // ---------- משימה 1: זיפ ----------
  async zip(){
    const s = this.fs(1);
    if (this.fd(1)){ this.msg(`${ZIP}: "בִּיפ! אני זוכר הכול! ${this.fd(2) ? 'תודה, חבר 🤖' : 'נובה הספרנית מחפשת עזרה, ליד בית הספר 📚'}"`); return; }
    if (s === 0){
      const ok = await ask({ title: ZIP, text: 'בִּיפ-בּוּפ! 😵 שלום, אורח! אני זיפ, רובוט השיגור של עיר העתיד.\n\nאתמול נפלתי דרך שער ורוד, ו-4 שבבי זיכרון עפו לי בכל העיר! בלי השבבים אני לא זוכר כלום... אפילו לא איך קוראים לי. רגע, איך קוראים לי? 🤔\n\nתעזור לי למצוא אותם?', ok: '🤖 בטח!' });
      if (!ok) return;
      await this.fadvance(1, 1); beep(800); this.msg('🧭 המצפן מראה איפה השבב הראשון! הרמזים בתיק 🎒'); return;
    }
    if (s <= 4){ this.msg(`${ZIP}: "עוד ${5 - s} שבבים... המצפן יודע איפה! 🧭"`); return; }
    const ok = await this.friddle(1, 6, ZIP, 'מצאתם את כל השבבים! 💾💾💾💾\n\nכדי להפעיל אותי מחדש צריך קוד סודי: כל 4 המספרים שכתובים על השבבים, מהגדול לקטן. (הם בתיק 🎒)\n\nמה הקוד?', `רמז: המספרים הם ${DIGITS.join(', ')}. מתחילים מהכי גדול.`);
    if (!ok) return;
    this.msg('🔄 מפעיל מחדש... בִּיפ... בּוּפ...');
    await new Promise(r => setTimeout(r, 1500));
    await this.fclaim(1, ZIP, 'אני זוכר! אני זוכר הכול! 🤖🎉 קוראים לי זיפ, ואני מכיר כל פינה בעיר.\n\nאגב... נובה, הספרנית ההולוגרמה, מחפשת מישהו חכם. היא עומדת ליד בית הספר. 📚');
  },

  // ---------- משימה 2: נובה וניצוץ ----------
  async nova(){
    const s = this.fs(2);
    if (!this.fd(1)){ this.msg(`${NOVA}: "שלום! 📚 אני קצת עסוקה עכשיו... אולי מאוחר יותר"`); return; }
    if (this.fd(2)){ this.msg(`${NOVA}: "ניצוץ לומד אצלי לקרוא! ✨📚 ${this.fd(3) ? '' : 'שמעתי שאורה המהנדסת צריכה עזרה, במשטח השיגור.'}"`); return; }
    if (s === 0){
      const ok = await ask({ title: NOVA, text: 'שלום! אני נובה, הספרנית ההולוגרמה של עיר העתיד. 📚\n\nאתמול בלילה נפל כוכב מהשמיים! המצלמות שלי ראו לאן הוא נפל... אבל ההודעה התפרקה ל-5 מילים מרחפות, והן התפזרו בעיר.\n\nתאספו אותן לפי הסדר, כדי שנוכל לקרוא את ההודעה?', ok: '📜 יוצאים לחפש!' });
      if (!ok) return;
      await this.fadvance(2, 1); beep(800); this.msg('🧭 המצפן מראה איפה המילה הראשונה!'); return;
    }
    if (s <= 5){ this.msg(`${NOVA}: "עוד ${6 - s} מילים... 📜"`); return; }
    if (s === 6){
      const ok = await this.friddle(2, 7, NOVA, `מצאתם את כל המילים! זה המשפט:\n\n"${WORDS.join(' ')}"\n\nקראו אותו טוב, וענו: איפה נחת הכוכב הכחול?`, 'רמז: קראו את סוף המשפט. "בגן ה..."');
      if (ok) this.msg('📚 נכון! גן הקריסטל הגדול, בפינה הצפון-מערבית. לכו לשם! ✨');
      return;
    }
    this.msg(`${NOVA}: "הכוכב בגן הקריסטל הגדול, בפינה הצפון-מערבית! ✨"`);
  },
  async spark(){
    const s = this.fs(2);
    if (this.fd(2) || s < 7) return;
    const first = s === 7;
    const ok = await ask({ title: SPARK, text: first ? 'זה לא כוכב... זה רחפן קטן ועצוב! 🥺\n\n"ביפ... אני ניצוץ. טסתי בין הכוכבים, ונגמרה לי האנרגיה. נפלתי לפה ושכחתי את הדרך הביתה.\n\nתעזרו לי לטוס? צריך לעבור דרך טבעות האור. כל טבעת נותנת לי כוח!"' : '"ביפ... ננסה שוב? 🥺 צריך לעבור דרך מספיק טבעות אור!"', ok: '🛸 טסים!' });
    if (!ok) return;
    if (first) await this.fadvance(2, 8);
    this.futMini('drone', 'easy', async () => {
      await this.fadvance(2, 9);
      return this.fclaim(2, NOVA, 'ניצוץ חזר אלינו, מלא באנרגיה! ✨ הוא החליט להישאר בעיר העתיד וללמוד אצלי לקרוא. 📚\n\nתודה! אה, ושמעתי שאורה המהנדסת צריכה עזרה דחופה. היא במשטח השיגור. 👷‍♀️');
    });
  },

  // ---------- משימה 3: אורה ומנועי הענן ----------
  async ora(){
    const s = this.fs(3);
    if (!this.fd(2)){ this.msg(`${ORA}: "שלום! 👷‍♀️ אני בודקת את המנועים. הכול בסדר... בינתיים"`); return; }
    if (this.fd(3)){ this.msg(`${ORA}: "המנועים עובדים מצוין, בזכותך! ⚙️ ${this.fd(4) ? '' : 'אסטרו, במצפה הכוכבים בצפון, קולט אות מוזר... 📡'}"`); return; }
    if (s === 0){
      const ok = await ask({ title: ORA, text: 'אוי, טוב שבאת! 🚨 אני אורה, המהנדסת של העיר.\n\nארבעת מנועי הענן, שמחזיקים את כל עיר העתיד באוויר, כבו בבת אחת! אם לא נדליק אותם, העיר תתחיל לרדת לאט לאט אל העננים... ☁️\n\nצריך הרבה אנרגיה, ומהר. תעזור לי?', ok: '⚙️ אני איתך!' });
      if (!ok) return;
      await this.fadvance(3, 1);
    }
    if (this.fs(3) === 1){
      const ok = await ask({ title: ORA, text: 'ברחובות מרחפים 8 כדורי אנרגיה ⚡\n\nיש לכם 100 שניות לאסוף את כולם, בכל סדר שתרצו. אפשר ברגל, ברכב, וגם דרך השערים הזוהרים!', ok: '⚡ יוצאים!' });
      if (!ok) return;
      this.scene?.startTrial?.(); beep(700); setTimeout(() => beep(1000), 120); return;
    }
    if (this.fs(3) === 2){
      const ok = await this.friddle(3, 3, ORA, 'כל הכבוד! עכשיו חשבון קטן 🧮\n\nכל מנוע צריך 15 יחידות אנרגיה, ויש 4 מנועים. כל כדור שאספתם נותן 5 יחידות, ואספתם 8 כדורים.\n\nכמה יחידות אנרגיה עוד חסרות?', 'רמז: 4 כפול 15 = 60. 8 כפול 5 = 40. כמה חסר מ-40 עד 60?');
      if (!ok) return;
    }
    if (this.fs(3) === 3){
      const ok = await ask({ title: ORA, text: 'נכון, חסרות 20! את החסר נטען בכור האנרגיה ⚛️\n\nבתוך הכור נופלים ניצוצות: תפסו את הכחולים, והתרחקו מהאדומים! צריך למלא את הכור עד הסוף.', ok: '⚛️ לכור!' });
      if (!ok) return;
      this.futMini('reactor', 'easy', async () => { await this.fadvance(3, 4); this.msg(`⚛️ הכור מלא! עכשיו להדליק את המנועים לפי הסדר. הראשון: ${ENGINES[0]} ⚙️`); });
      return;
    }
    if (this.fs(3) <= 7){ this.msg(`${ORA}: "עכשיו להדליק את המנוע ה${ENGINES[this.fs(3) - 4]}! המצפן יראה לכם 🧭"`); return; }
    await this.fadvance(3, 9);
    await this.fclaim(3, ORA, 'שומעים את זה? 🔊 כל ארבעת המנועים עובדים! העיר בטוחה שוב, בזכותך. ⚙️🎉\n\nאה, ועוד משהו: אסטרו, הרובוט שבמצפה הכוכבים בקצה הצפוני, קולט אות מוזר כבר כמה ימים... 📡');
  },
  async engine(n){
    const s = this.fs(3);
    if (!this.fd(2) || this.fd(3) || s < 4){ this.msg(this.fd(3) ? '⚙️ המנוע עובד. רררררר...' : '⚙️ עמדת ההפעלה של מנוע הענן. היא נעולה בלי אנרגיה מהכור.'); return; }
    if (s >= 5 + n){ this.msg(`⚙️ המנוע ה${ENGINES[n]} כבר דולק ✅`); return; }
    if (s !== 4 + n){ beep(200, .3, 'square'); this.msg(`🔒 קודם המנוע ה${ENGINES[s - 4]}!`); return; }
    const r = await this.fadvance(3, 5 + n); if (!r?.ok) return;
    beep(300, .2, 'square'); setTimeout(() => beep(600, .2), 200); setTimeout(() => beep(1000, .4), 400); fanfare();
    this.msg(n >= 3 ? '⚙️ כל 4 המנועים דולקים! חזרו לאורה 👷‍♀️' : `⚙️ ווווום! המנוע ה${ENGINES[n]} דולק! הבא: ${ENGINES[n + 1]}`);
  },

  // ---------- משימה 4: אסטרו והאות מהצפון ----------
  async astro(){
    const s = this.fs(4);
    if (!this.fd(3)){ this.msg(`${ASTRO}: "שששש... 📡 אני מקשיב לכוכבים"`); return; }
    if (this.fd(4)){ this.msg(`${ASTRO}: "${this.fd(5) ? 'שמעתי שרכבת על סוס למערב הפרוע! 🐎' : 'השריף ג׳ק, בשביל העפר בצפון, מחפש עזרה 🤠'}"`); return; }
    if (s === 0){
      const ok = await ask({ title: ASTRO, text: 'שששש... 📡 אני אסטרו, ואני מקשיב לכוכבים.\n\nכבר שבוע אני קולט אות מוזר מהצפון, מעבר לעננים. אף אחד לא מצליח לפענח אותו.\n\nזו המשימה הכי ארוכה. מוכנים?', ok: '🔭 מוכנים!' });
      if (!ok) return;
      await this.fadvance(4, 1);
    }
    if (this.fs(4) === 1){
      const ok = await this.friddle(4, 2, ASTRO, 'האות חוזר על סדרה של מספרים:\n\n1, 1, 2, 3, 5, 8, ...\n\nמה המספר הבא?', 'רמז: כל מספר הוא החיבור של שני המספרים שלפניו. 3 + 5 = 8. אז 5 + 8 = ?');
      if (!ok) return;
      await ask({ title: ASTRO, text: 'פענחתם! 🎉 האות הוא מפת כוכבים, והיא התפרקה ל-3 חלקים.\n\nהחלק הראשון נמצא על הגג הכי גבוה בעיר... זה שאין לו סולם. 🤔', ok: '🗺️ בדרך!' });
      return;
    }
    const s2 = this.fs(4);
    if (s2 <= 4){ this.msg(`${ASTRO}: "המצפן יראה לכם את החלק הבא של המפה 🧭"`); return; }
    if (s2 === 5){
      const ok = await ask({ title: ASTRO, text: 'כל 3 החלקים! 🗺️ אבל כדי לחבר אותם, ניצוץ צריך להביא אותם למשדר, דרך שדה האסטרואידים. ☄️\n\nהפעם זה קשה יותר: יש סלעים שמסתובבים בחלל. אל תיתקעו בהם!', ok: '🛸 טסים!' });
      if (!ok) return;
      this.futMini('drone', 'hard', async () => { await this.fadvance(4, 6); this.msg('☄️ עברתם את שדה האסטרואידים! חזרו לאסטרו 📡'); });
      return;
    }
    if (s2 === 6){
      const ok = await ask({ title: ASTRO, text: 'המפה במשדר! עכשיו צריך הרבה כוח כדי לשלוח תשובה לצפון. ⚛️\n\nהכור הגדול, והפעם מהר יותר. תפסו כחולים, התרחקו מאדומים!', ok: '⚛️ לכור!' });
      if (!ok) return;
      this.futMini('reactor', 'hard', async () => { await this.fadvance(4, 7); this.msg('⚛️ המשדר טעון! חזרו לאסטרו 📡'); });
      return;
    }
    if (s2 === 7){
      const ok = await this.friddle(4, 8, ASTRO, `המפה מחוברת! על שלושת החלקים כתוב:\n\n"${FRAGS.join(' ')}"\n\nלאן מוביל השער?`, 'רמז: קראו את המילה האחרונה. "שער אל ה..."');
      if (!ok) return;
    }
    await this.fadvance(4, 9);
    const r = await this.fclaim(4, ASTRO, 'השער אל הכוכבים! 🌌 בקצה הצפוני של העיר, איפה שמתחיל שביל העפר, מחכה השריף ג׳ק. נראה שהוא צריך עזרה... 🤠\n\nובינתיים, מתנה ממני: מכונית מעופפת! 🛸 היא מחכה לכם בחניה, וטסים בה כמו במסוק, ונוחתים איפה שרוצים.');
    if (r?.gift){ this.scene?.addOwnedCar?.('skycar'); }
  },

  // ---------- משימה 5: השריף ג׳ק והסוסה ברק ----------
  async sheriff(){
    const s = this.fs(5), say = t => { this.scene?.sheriffSay?.(t); };
    if (this.fd(5)){ this.msg(`${JACK}: "ברק אוהבת אותך! היא מחכה ליד העמוד. ✋ / רווח כדי לעלות, ודוהרים למערב הפרוע 🐎"`); return; }
    if (!this.fd(4)){ say('🤠 הוֹוּדִי! אני השריף ג׳ק. השביל הזה מוביל למערב הפרוע, אבל רק על סוס 🐎'); return; }
    if (s === 0){
      const ok = await ask({ title: JACK, text: 'הוֹוּדִי, חבר! 🤠 אני השריף ג׳ק, מהמערב הפרוע. באתי בשביל הזה עם הסוסה שלי, ברק.\n\nאבל ברק נבהלה מהמכוניות המעופפות, ודהרה לתוך העיר! בדרך היא איבדה את פרסות הזהב שלה... 😟\n\nתעזור לי למצוא אותה? מי שמחזיר את ברק, מקבל ממני פרס של בוקרים אמיתיים!', ok: '🤠 בטח, שריף!' });
      if (!ok) return;
      await this.fadvance(5, 1); beep(800); this.msg('🧭 המצפן מראה איפה פרסת הזהב הראשונה! הרמזים בתיק 🎒'); return;
    }
    if (s <= 3){ this.msg(`${JACK}: "עוד ${4 - s} פרסות... המצפן יודע איפה! 🧭"`); return; }
    if (s === 4){
      const ok = await this.friddle(5, 5, JACK, 'מצאתם את כל 3 הפרסות! 🧲 אבל לפני שנחפש את ברק, צריך לפרזל את כל הסוסים בחווה שלי.\n\nלכל סוס יש 4 רגליים, ובכל פרסה 8 מסמרים. בחווה שלי יש 3 סוסים.\n\nכמה מסמרים צריך בשביל כל הסוסים?', 'רמז: כמה מסמרים לסוס אחד? 4 כפול 8 = 32. ועכשיו כפול 3 סוסים.');
      if (!ok) return;
      this.cTgL = undefined;
      await ask({ title: JACK, text: 'נכון, 96 מסמרים! אתה בוקר חכם 🤠\n\nעכשיו, ברק. היא מסתובבת איפשהו בעיר. המצפן יראה לכם איפה.\n\nזהירות: היא ביישנית ובורחת כשמתקרבים. אבל אל תוותרו, בסוף היא תתעייף ותעצור!', ok: '🐎 יוצאים!' });
      return;
    }
    if (s === 5){ this.msg(`${JACK}: "ברק בעיר! המצפן יראה לכם איפה היא 🧭"`); return; }
    if (s === 6){ this.msg(`${JACK}: "תביאו את ברק לכאן, היא הולכת אחריכם 🐎"`); return; }
    const ok = await this.friddle(5, 8, JACK, 'ברק חזרה! 🐎❤️ תודה, חבר!\n\nשאלה אחרונה, כדי לראות שאתה בוקר אמיתי: על שלוש הפרסות חרוטות אותיות, והן מתערבבות. (הן בתיק 🎒)\n\nסדרו אותן כך שיהיה כתוב השם של הסוסה. מה השם?', `רמז: האותיות הן ${SHOE_LETTERS.join(', ')}. השם שלה מופיע בשאלה 😉`);
    if (!ok) return;
    const r = await this.fclaim(5, JACK, 'יִיהָא! 🤠🎉 נכון, ברק!\n\nואתה יודע מה? ברק בחרה בך. מהיום היא הסוסה שלך! 🐎\n\nהיא מחכה ליד עמוד הקשירה, בכניסה לשביל. עלו עליה (✋ / רווח) ודהרו צפונה למערב הפרוע. רק זהירות מהגזעים והסלעים בדרך!');
    if (r?.gift) this.onHorse?.();
  },
  // מגיעים לכניסה לשביל (בלי לרכוב): השריף עוצר את מי שאין לו סוס
  trailZone(k){
    const now = Date.now(); if (now - (this.zoneT || 0) < 6000) return; this.zoneT = now;
    if (k === 'nohorse'){ this.scene?.sheriffSay?.('🤠 ' + NO_HORSE); beep(300, .15, 'square'); if (!isMuted() && hebrewVoice()) speak(NO_HORSE.replace(/\p{Extended_Pictographic}/gu, ''), .95); this.msg(`🤠 ${NO_HORSE}`); return; }
    if (k === 'hashorse'){ this.msg('🐎 ברק מחכה לכם ליד העמוד! ✋ / רווח כדי לעלות עליה'); return; }
    if (k === 'nohorse-west') this.msg('🐎 חוזרים לעיר העתיד רק על סוס. רכבו על סוס אל השביל בדרום');
  },

  // ---------- משחקוני הפעולה של עיר העתיד: רחפן וכור ----------
  async futMini(kind, level, onWin){
    if (this.inside) return;
    const me = this.me; beep(500);
    if (this.scene?.where){ this.spawn = this.scene.where(); this.spawn.z += 2.4; }
    this.stopPresence(); this.closeChat(); this.toggleMap(false);
    this.scene?.dispose(); this.scene = null; this.inside = true; this.render();
    ['ct-compass', 'ct-trail', 'ct-det'].forEach(id => $(id).hidden = true);
    if (kind === 'drone') $('ct-act').hidden = true;
    $('ct-floor').style.color = '';
    $('ct-hint').textContent = kind === 'drone' ? (this.joyOn ? 'העיגול: לכל הכיוונים. עוברים דרך הטבעות!' : 'חיצים: למעלה, למטה, ימינה ושמאלה. עוברים דרך הטבעות!')
      : (this.joyOn ? 'העיגול: ימינה ושמאלה. תופסים כחולים, בורחים מאדומים' : 'ימינה ושמאלה (חיצים). תופסים כחולים, בורחים מאדומים');
    const tok = this.tok = {};
    const back = after => { if (!this.inside) return; this.inside = false; this.scene?.dispose(); this.scene = null; $('ct-floor').style.color = ''; this.render(); this.mount(); if (after) setTimeout(after, 800); };
    const lose = t => { beep(200, .5, 'sawtooth'); this.msg(t); setTimeout(() => back(), 2800); };
    const win = () => { fanfare(); setTimeout(fanfare, 500); this.msg('🎉 הצלחתם!'); setTimeout(() => back(onWin), 2400); };
    const common = { look: lookOf(me), worn: wornOf(me), items: Cloud.items, level };
    if (kind === 'drone'){
      const mod = await import('./drone.js'); if (tok !== this.tok) return;
      this.scene = mod.mountDrone($('ct-stage'), { ...common,
        onRing: () => beep(1200, .05, 'triangle'), onHit: () => { beep(130, .3, 'square'); this.msg('💥 אאוץ׳! סלע!'); },
        onHud: h => { $('ct-floor').textContent = `💫 ${h.got}/${h.goal} · ${h.pct}%`; },
        onEnd: (ok, got, goal) => ok ? win() : lose(`🛸 עברתם ${got} טבעות (צריך ${goal}). עוד ניסיון!`) });
      this.msg(level === 'hard' ? '☄️ שדה האסטרואידים! זהירות...' : '🛸 ניצוץ ממריא! דרך הטבעות!');
    } else {
      const mod = await import('./reactor.js'); if (tok !== this.tok) return;
      this.scene = mod.mountReactor($('ct-stage'), { ...common,
        onCatch: good => good ? beep(1000, .05, 'triangle') : (beep(120, .3, 'sawtooth'), this.msg('⚡ אאוץ׳! ניצוץ אדום')),
        onHud: h => { $('ct-floor').textContent = `⚛️ ${h.pct}% ⏱️ ${h.left}`; },
        onEnd: ok => ok ? win() : lose('⏱️ נגמר הזמן והכור לא התמלא. עוד ניסיון!') });
      this.msg('⚛️ הכור נדלק! תפסו את הניצוצות הכחולים');
    }
    if (window.__kgTestClient) window.__kgCityScene = this.scene;
  }
};
