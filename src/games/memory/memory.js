// משחק זיכרון: הופכים שני קלפים ומחפשים זוגות. לבד או כמה ילדים בתורות.
// ערכות נושא: חיות, אגדות וקסמים, חלל, אוכל, תחבורה, או הכול מעורבב.
import { $, show, el } from '../../core/ui.js';
import { beep, fanfare, confetti } from '../../core/fx.js';
import { store } from '../../core/store.js';

const THEMES = [
  { id: 'animals', icon: '🦁', name: 'חיות', cards: [['🐶','כלב'],['🐱','חתול'],['🦁','אריה'],['🐘','פיל'],['🦒','ג׳ירפה'],['🐵','קוף'],['🐼','פנדה'],['🐯','נמר'],['🐸','צפרדע'],['🐧','פינגווין'],['🦊','שועל'],['🐰','ארנב'],['🐻','דוב'],['🦓','זברה'],['🐢','צב'],['🦉','ינשוף']] },
  { id: 'magic', icon: '🧚', name: 'אגדות וקסמים', cards: [['🧚','פיה'],['🧜‍♀️','בת ים'],['🦄','חד-קרן'],['🐉','דרקון'],['🧙','קוסם'],['👑','כתר'],['🏰','טירה'],['🧞','ג׳יני'],['🪄','שרביט קסמים'],['👸','נסיכה'],['🤴','נסיך'],['🔮','כדור בדולח'],['🗝️','מפתח קסום'],['🦸','גיבור על'],['🧌','טרול'],['🌈','קשת בענן']] },
  { id: 'space', icon: '🚀', name: 'חלל', cards: [['🚀','טיל'],['🌍','כדור הארץ'],['🌙','ירח'],['☀️','שמש'],['⭐','כוכב'],['🪐','כוכב לכת'],['👽','חייזר'],['🛸','צלחת מעופפת'],['☄️','שביט'],['👨‍🚀','אסטרונאוט'],['🛰️','לוויין'],['🌌','גלקסיה'],['🔭','טלסקופ'],['🌠','כוכב נופל'],['🌑','ירח מלא בצל'],['🌞','שמש מחייכת']] },
  { id: 'food', icon: '🍕', name: 'אוכל', cards: [['🍕','פיצה'],['🍔','המבורגר'],['🍦','גלידה'],['🍉','אבטיח'],['🍓','תות'],['🍌','בננה'],['🍎','תפוח'],['🍩','סופגנייה'],['🥕','גזר'],['🌽','תירס'],['🍪','עוגייה'],['🧀','גבינה'],['🍇','ענבים'],['🥐','קרואסון'],['🍒','דובדבן'],['🥑','אבוקדו']] },
  { id: 'vehicles', icon: '🚒', name: 'תחבורה', cards: [['🚗','מכונית'],['🚌','אוטובוס'],['🚒','כבאית'],['🚑','אמבולנס'],['🚓','ניידת משטרה'],['🚜','טרקטור'],['🚂','רכבת'],['✈️','מטוס'],['🚁','מסוק'],['🚢','ספינה'],['🚲','אופניים'],['🛵','קטנוע'],['⛵','סירת מפרש'],['🚕','מונית'],['🏍️','אופנוע'],['🚛','משאית']] },
  { id: 'mix', icon: '🎲', name: 'הכול מעורבב', cards: null }
];
const SIZES = [[6, 'קל', '12 קלפים'], [8, 'בינוני', '16 קלפים'], [12, 'קשה', '24 קלפים'], [15, 'אלוף', '30 קלפים']];

const TEMPLATE = `
<div class="screen gscreen" id="mm-setup">
  <div class="topnav"><button class="ghost xbtn" id="mm-back">🌍 לעולם</button></div>
  <h1>🃏 זיכרון</h1>
  <div class="card">
    <label>🎨 איזה קלפים?</label>
    <div class="themes" id="mm-themes"></div>
    <label>📏 כמה קלפים?</label>
    <div class="row" id="mm-sizes"></div>
    <div id="mm-order-wrap">
      <label>👧👦 מי מתחיל?</label>
      <div class="row" id="mm-first"></div>
    </div>
  </div>
  <p id="mm-best" style="opacity:.85"></p>
  <div class="row"><button class="big" id="mm-go">מתחילים! 🃏</button></div>
</div>

<div class="screen gscreen" id="mm-play" style="max-width:1000px">
  <div class="spread">
    <div class="mm-turn" id="mm-turn"></div>
    <div class="row" style="gap:6px"><span class="tag" id="mm-info"></span><button class="ghost xbtn" id="mm-quit">✕</button></div>
  </div>
  <div class="mm-grid" id="mm-grid"></div>
  <p id="mm-msg" class="pts" style="min-height:1.4em"></p>
</div>

<div class="screen gscreen" id="mm-done">
  <div class="emoji" id="mm-done-emoji">🏆</div>
  <h1 id="mm-done-title"></h1>
  <div class="card" id="mm-done-body" style="text-align:center"></div>
  <div class="row"><button class="big" id="mm-again">🔁 עוד משחק</button><button class="ghost" id="mm-to-world">🌍 חזרה לעולם</button></div>
</div>`;

// השם של הקלף בקול, כשמוצאים זוג (אם יש במכשיר קול בעברית)
function say(text){
  try{
    const s = window.speechSynthesis; if (!s) return;
    const v = s.getVoices().find(x => /^(he|iw)/i.test(x.lang)); if (!v) return;
    s.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'he-IL'; u.voice = v; u.rate = .9; s.speak(u);
  }catch(e){}
}
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function mount(root, ctx){
  root.innerHTML = TEMPLATE;
  const P = ctx.players, multi = P.length > 1;
  // זוכרים את הבחירה האחרונה
  const saved = store.get('kgMemory', {});
  let theme = THEMES.find(t => t.id === saved.theme) || THEMES[0], pairs = SIZES.some(s => s[0] === saved.pairs) ? saved.pairs : 8, first = 0;
  // 🏅 על ערכה שכבר הצלחתם בה (לבד)
  const medal = t => !multi && SIZES.some(([n]) => ctx.best(0, `mem-${t.id}-${n}`) > 0);
  let deck = [], open = [], lock = false, turn = 0, found = [], moves = 0, misses = 0, startAt = 0, tick = null, done = 0;

  // ---------- הגדרות ----------
  function setup(){
    stopClock();
    $('mm-themes').replaceChildren(...THEMES.map(t => el('button', { class: 'theme' + (t === theme ? ' sel' : ''),
      onclick: () => { beep(600); theme = t; setup(); } }, el('span', { class: 'ti' }, t.icon), t.name + (medal(t) ? ' 🏅' : ''))));
    $('mm-sizes').replaceChildren(...SIZES.map(([n, label, sub]) => el('button', { class: 'opt' + (n === pairs ? ' sel' : ''),
      onclick: () => { beep(600); pairs = n; setup(); } }, `${label} · ${sub}`)));
    $('mm-order-wrap').style.display = multi ? '' : 'none';
    if (multi) $('mm-first').replaceChildren(...P.map((p, i) => el('button', { class: 'pbtn' + (i === first ? '' : ' off'), style: { background: p.color },
      onclick: () => { beep(600); first = i; setup(); } }, (i === first ? '▶️ ' : '') + p.name)));
    const best = multi ? 0 : ctx.best(0, `mem-${theme.id}-${pairs}`);
    $('mm-best').textContent = best ? `🏅 השיא שלך בערכה ובגודל האלה: ${best} נקודות` : '';
    show('mm-setup');
  }

  // ---------- משחק ----------
  function start(){
    beep(700); store.set('kgMemory', { theme: theme.id, pairs });
    const pool = theme.cards || shuffle(THEMES.filter(t => t.cards).flatMap(t => t.cards));
    const chosen = shuffle(pool).slice(0, pairs);
    deck = shuffle(chosen.flatMap((c, i) => [{ id: i, icon: c[0], name: c[1] }, { id: i, icon: c[0], name: c[1] }]))
      .map(c => ({ ...c, el: null, matched: false }));
    open = []; lock = false; turn = first; found = P.map(() => 0); moves = 0; misses = 0; done = 0;
    const cols = pairs <= 8 ? 4 : 6;
    const grid = $('mm-grid'); grid.style.setProperty('--cols', cols); grid.innerHTML = '';
    // הלוח צריך להיכנס בגובה המסך: רוחב מקסימלי לפי מספר השורות (קלף ביחס 3:4)
    const vcols = window.innerWidth <= 600 ? 4 : cols, rows = Math.ceil(pairs * 2 / vcols);
    grid.style.maxWidth = `max(300px, calc((100vh - 190px) * ${(vcols * 3 / (4 * rows)).toFixed(3)}))`;
    deck.forEach((c, i) => {
      c.el = el('button', { class: 'mcard', 'aria-label': 'קלף', onclick: () => flip(i) },
        el('div', { class: 'mc-in' }, el('div', { class: 'mc-back' }, '🌍'), el('div', { class: 'mc-front' }, el('span', { class: 'mi' }, c.icon), el('span', { class: 'mn' }, c.name))));
      grid.appendChild(c.el);
    });
    $('mm-msg').textContent = '';
    renderTurn(); show('mm-play');
    startAt = Date.now(); stopClock(); tick = setInterval(renderInfo, 1000); renderInfo();
  }
  function stopClock(){ if (tick) clearInterval(tick); tick = null; }
  const secs = () => Math.round((Date.now() - startAt) / 1000);
  function renderInfo(){
    const s = secs();
    $('mm-info').textContent = multi ? `נמצאו ${done} מתוך ${pairs} זוגות` : `⏱️ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · 🔄 ${moves} תורות · ${done}/${pairs}`;
  }
  function renderTurn(){
    const p = P[turn];
    $('mm-turn').replaceChildren(
      multi ? el('span', { class: 'mm-who', style: { background: p.color } }, `תורו של ${p.name}`) : el('span', { class: 'mm-who', style: { background: p.color } }, `🃏 ${p.name}`),
      ...(multi ? P.map((q, i) => el('span', { class: 'mm-score', style: { borderColor: q.color, opacity: i === turn ? 1 : .6 } }, `${q.name} ${found[i]}`)) : []));
  }

  function flip(i){
    const c = deck[i];
    if (lock || c.matched || open.includes(i)) return;
    c.el.classList.add('up'); beep(520, .05, 'triangle');
    open.push(i);
    if (open.length < 2) return;
    moves++; lock = true;
    const [a, b] = open.map(k => deck[k]);
    if (a.id === b.id){
      setTimeout(() => {
        a.matched = b.matched = true; a.el.classList.add('done'); b.el.classList.add('done');
        a.el.style.setProperty('--pc', P[turn].color); b.el.style.setProperty('--pc', P[turn].color);
        found[turn]++; done++; open = []; lock = false;
        beep(880, .12, 'triangle', .1); say(a.name);
        $('mm-msg').textContent = multi ? `🎉 ${P[turn].name} מצא/ה זוג: ${a.icon} ${a.name}! עוד תור` : `🎉 ${a.icon} ${a.name}!`;
        renderTurn(); renderInfo();
        if (done === pairs) setTimeout(finish, 700);
      }, 350);
    } else {
      misses++;
      setTimeout(() => {
        a.el.classList.remove('up'); b.el.classList.remove('up'); open = []; lock = false;
        if (multi){ turn = (turn + 1) % P.length; beep(330, .08); $('mm-msg').textContent = `התור עובר ל${P[turn].name}`; }
        else $('mm-msg').textContent = '';
        renderTurn(); renderInfo();
      }, 950);
    }
  }

  // ---------- סיום ----------
  function finish(){
    stopClock();
    const s = secs();
    const lines = [];
    if (!multi){
      // 10 לכל זוג + בונוס על מעט טעויות (המינימום האפשרי הוא תור אחד לכל זוג)
      const bonus = Math.max(0, pairs * 2 - misses) * 3;
      const pts = pairs * 10 + bonus;
      ctx.award(0, pts, { mode: 'play', level: pairs, solved: true, left: s, steps: moves, key: `mem-${theme.id}-${pairs}` });
      const key = `mem-${theme.id}-${pairs}`, best = ctx.best(0, key);
      if (pts > best) ctx.setBest(0, key, pts);
      $('mm-done-emoji').textContent = misses <= pairs / 2 ? '🏆' : '🎉';
      $('mm-done-title').textContent = `כל הכבוד ${P[0].name}!`;
      lines.push(`🃏 מצאת את כל ${pairs} הזוגות ב-${moves} תורות`, `⏱️ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} דקות`,
        `⭐ +${pts} נקודות` + (bonus ? ` (כולל ${bonus} בונוס על זיכרון טוב)` : ''));
      if (pts > best && best) lines.push(`🏅 שיא חדש! (הקודם: ${best})`);
    } else {
      const max = Math.max(...found), winners = P.map((_, i) => i).filter(i => found[i] === max);
      P.forEach((p, i) => {
        const pts = found[i] * 10 + (winners.length === 1 && winners[0] === i ? 20 : 0);
        if (pts) ctx.award(i, pts, { mode: 'play', level: pairs, solved: winners.includes(i) });
        lines.push(`${winners.includes(i) ? '🥇' : '⭐'} ${p.name}: ${found[i]} זוגות · +${pts} נקודות`);
      });
      $('mm-done-emoji').textContent = '🏆';
      $('mm-done-title').textContent = winners.length === 1 ? `${P[winners[0]].name} ניצח/ה!` : 'תיקו! 🤝';
      if (winners.length === 1) lines.push('🏅 20 נקודות בונוס למנצח/ת');
    }
    if (ctx.cloud) lines.push('🪙 המטבעות נכנסים לארנק');
    $('mm-done-body').replaceChildren(...lines.map(l => el('div', { class: 'pts' }, l)));
    fanfare(); confetti();
    show('mm-done');
  }

  $('mm-go').onclick = start;
  $('mm-again').onclick = () => { beep(700); setup(); };
  $('mm-quit').onclick = () => { beep(500); setup(); };
  $('mm-back').onclick = $('mm-to-world').onclick = () => { beep(500); ctx.exit(); };

  setup();
  return () => { stopClock(); try{ window.speechSynthesis?.cancel(); }catch(e){} };
}
