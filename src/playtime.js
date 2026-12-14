// הגבלת זמן: בזמן משחק המכשיר מדווח לשרת כל 20 שניות כמה זמן שיחקו.
// השרת מחליט אם נגמר הזמן להיום או שצריך הפסקה. בלי אינטרנט לא חוסמים.
import { $, show, el } from './core/ui.js';
import { beep } from './core/fx.js';
import { Cloud } from './cloud.js';

const EVERY = 20000;
const tfmt = new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit' });
export const fmtLeft = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} שעות` : m === 1 ? 'דקה' : m ? `${m} דקות` : `${s} שניות`; };

export const PlayTime = {
  ids: [], timer: null, last: 0, warned: {}, onBlock: null, mode: null,
  bg: null,   // שוטטות בעולם (חצר, כפר, עיר, בניינים): נספרת ברקע, ומשחק שנפתח מתוך העולם "מחליף" אותה עד שנגמר

  // נכנסים לעולם: הזמן נספר כמו במשחק, ואם נגמר הזמן onBlock סוגר את העולם
  enterWorld(id, onBlock){ this.bg = { ids: [id], onBlock }; if (!this.timer) this.start([id], null, 'world'); },
  leaveWorld(){ const was = this.bg; this.bg = null; if (was && this.mode === 'world') this.stop(); },

  // מי מהילדים חסום עכשיו (הראשון), או null
  async blocked(ids){
    for (const id of ids){
      const st = await Cloud.playStatus(id);
      if (st && st.blocked) return { kid: Cloud.kid(id), status: st };
    }
    return null;
  },
  start(ids, onBlock, mode = 'game'){
    this.stop(true, true);   // הזמן של מה שרץ קודם (למשל שוטטות בעולם) נספר עד הרגע הזה
    this.ids = ids;   // זמן נספר לכל ילד (לסיכום השבועי), וחוסמים רק מי שיש לו הגבלה
    if (!this.ids.length) return;
    this.onBlock = onBlock; this.mode = mode; this.last = Date.now(); this.warned = {};
    this.timer = setInterval(() => this.tick(), EVERY);
    document.addEventListener('visibilitychange', this.onVis);
  },
  onVis: () => {
    const P = PlayTime;
    if (document.hidden) P.tick(); else P.last = Date.now();
  },
  async tick(){
    if (!this.ids.length) return;
    const now = Date.now(), secs = Math.round((now - this.last) / 1000); this.last = now;
    if (secs <= 0) return;
    for (const id of this.ids){
      const st = await Cloud.playTick(id, secs);
      if (!st || !this.timer) continue;
      const k = Cloud.kid(id);
      if (st.blocked){ const cb = this.onBlock, bg = this.bg; this.bg = null; this.stop(false, true); cb?.(k, st); bg?.onBlock?.(k, st); return; }
      const left = Math.min(...[st.daily_left, st.session_left].filter(x => x !== null && x !== undefined));
      if (left <= 120 && !this.warned[id] && k){ this.warned[id] = true; toast(`⏳ ${k.name}, נשארו לך ${fmtLeft(left)} משחק${st.session_left === left ? ' לפני הפסקה' : ' להיום'}`); }
      // כשנשאר פחות מהזמן עד הדיווח הבא, בודקים בדיוק כשנגמר
      if (left > 0 && left * 1000 < EVERY) setTimeout(() => this.tick(), left * 1000 + 500);
    }
  },
  stop(final = true, noResume = false){
    document.removeEventListener('visibilitychange', this.onVis);
    const wasGame = this.mode === 'game'; this.mode = null;
    if (!this.timer){ this.ids = []; return; }
    clearInterval(this.timer); this.timer = null;
    // הזמן מאז הדיווח האחרון נספר גם הוא
    const secs = Math.round((Date.now() - this.last) / 1000);
    if (final && secs > 0 && !document.hidden) this.ids.forEach(id => Cloud.playTick(id, secs));
    this.ids = [];
    // משחק שנפתח מתוך העולם נגמר: ממשיכים לספור את השוטטות
    if (!noResume && wasGame && this.bg) this.start(this.bg.ids, null, 'world');
  }
};

export function toast(text){
  const t = el('div', { class: 'toast' }, text);
  document.body.appendChild(t); beep(660, .1, 'triangle');
  setTimeout(() => t.classList.add('out'), 3800); setTimeout(() => t.remove(), 4400);
}

// מסך "נגמר הזמן" עם ספירה לאחור
let tickT = null;
export function showTimeout(kid, st, back){
  clearInterval(tickT);
  const daily = st.reason === 'daily';
  const until = st.wait_until ? new Date(st.wait_until) : null;
  const skew = st.now ? Date.now() - new Date(st.now).getTime() : 0;   // הפרש בין השעון במכשיר לשרת
  $('to-emoji').textContent = daily ? '🌙' : '🧃';
  $('to-title').textContent = daily ? `${kid?.name || ''}, נגמר זמן המשחק להיום` : `${kid?.name || ''}, זמן להפסקה!`;
  $('to-text').textContent = daily ? 'שיחקת יפה היום! מחר יש עוד זמן משחק. בינתיים אפשר להיכנס לחנות ולראות מה עשית.'
    : `שיחקת ${st.session_minutes} דקות ברצף. ההורים ביקשו הפסקה של ${st.break_minutes} דקות: לשתות, לזוז, להסתכל רחוק 👀`;
  const render = () => {
    if (!until){ $('to-count').textContent = ''; return; }
    const left = (until.getTime() + skew - Date.now()) / 1000;
    if (left <= 0 && !daily){ $('to-count').textContent = '✅ ההפסקה נגמרה, אפשר לשחק!'; clearInterval(tickT); return; }
    $('to-count').textContent = daily ? `אפשר לשחק שוב מחר` : `אפשר לחזור לשחק בעוד ${fmtLeft(left)} (ב-${tfmt.format(new Date(until.getTime() + skew))})`;
  };
  render(); tickT = setInterval(render, 1000);
  $('to-back').onclick = () => { beep(500); clearInterval(tickT); back(); };
  beep(300, .15); show('s-timeout');
}
