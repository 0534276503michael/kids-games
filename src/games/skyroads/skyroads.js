// כבישי החלל: SkyRoads המקורי (BlueMoon, 1993, פריוור) בגרסת הדפדפן OpenRoads (MIT).
// המשחק עצמו נמצא ב-public/skyroads ורץ בתוך iframe. כשמסיימים כביש, המשחק שולח הודעה
// (postMessage) והעולם נותן נקודות. כפתורי המגע מדמים מקשים, כדי שאפשר יהיה לשחק גם בטלפון.
import { $, show, el } from '../../core/ui.js';
import { beep, fanfare } from '../../core/fx.js';

const WORLDS = ['Sun', 'Into the Sun', 'Blue Planet', 'Satellite', 'Misty', 'Asteroid Belt', 'Crab Nebula', 'Over the Base', 'The Earth', 'Druidia'];
const KEY = { left: 37, up: 38, right: 39, down: 40, jump: 32, enter: 13, back: 27 };

const TEMPLATE = `
<div class="screen gscreen" id="sk-who">
  <div class="topnav"><button class="ghost xbtn" id="sk-who-back">🌍 לעולם</button></div>
  <h1>🚀 כבישי החלל</h1>
  <p>מי נוהג עכשיו?</p>
  <div class="row" id="sk-who-list"></div>
</div>

<div class="screen gscreen" id="sk-play" style="max-width:1100px">
  <div class="spread">
    <h2 id="sk-title">🚀 כבישי החלל</h2>
    <div class="row">
      <button class="xbtn" id="sk-full">⛶ מסך מלא</button>
      <button class="ghost xbtn" id="sk-exit">🌍 חזרה לעולם</button>
    </div>
  </div>
  <div class="sk-stage" id="sk-stage">
  <button class="sk-unfull" id="sk-unfull" aria-label="יציאה ממסך מלא">✕</button>
  <div class="sk-frame" id="sk-frame-box"></div>
  <p id="sk-toast" class="pts" style="min-height:1.4em"></p>
  <div class="sk-pad" id="sk-pad">
    <div class="sk-group">
      <button data-k="left" aria-label="שמאלה">⬅️</button>
      <button data-k="right" aria-label="ימינה">➡️</button>
    </div>
    <div class="sk-group sk-mid">
      <button data-k="up" aria-label="מהר יותר">⏫</button>
      <button data-k="down" aria-label="לאט יותר">⏬</button>
    </div>
    <div class="sk-group">
      <button data-k="jump" class="sk-jump" aria-label="קפיצה">🦘 קפיצה</button>
    </div>
    <div class="sk-group">
      <button data-k="enter" aria-label="בחירה">✔️</button>
      <button data-k="back" aria-label="חזרה">↩️</button>
    </div>
  </div>
  </div>
  <div class="card rules" style="font-size:.95em">
    <b>🎮 איך משחקים</b>: נוסעים קדימה כל הזמן. <b>רווח</b> = קפיצה, <b>חיצים ימינה ושמאלה</b> = לזוז, <b>חץ למעלה/למטה</b> = מהר/לאט.
    לא ליפול לחורים ולא לנגוע באריחים הוורודים! במסך הבחירה זזים עם החיצים ובוחרים ב-<b>Enter</b>.
    כל כביש שמסיימים = נקודות (כבישים מתקדמים שווים יותר).
    <div style="opacity:.7;margin-top:6px;font-size:.9em">SkyRoads © 1993 BlueMoon, שוחרר כמשחק חינמי. מנוע הדפדפן: OpenRoads (רישיון MIT).</div>
  </div>
</div>`;

export function mount(root, ctx){
  root.innerHTML = TEMPLATE;
  const P = ctx.players;
  let who = 0, frame = null, toastTimer = null;

  function chooseDriver(){
    if (P.length === 1){ who = 0; return start(); }
    $('sk-who-list').replaceChildren(...P.map((p, i) => el('button', { class: 'pbtn', style: { background: p.color },
      onclick: () => { beep(700); who = i; start(); } }, '🚀 ' + p.name)));
    show('sk-who');
  }

  function start(){
    $('sk-title').textContent = `🚀 כבישי החלל · ${P[who].name} נוהג/ת`;
    frame = el('iframe', { src: '/skyroads/index.html', title: 'SkyRoads', allow: 'autoplay; fullscreen', tabindex: '0' });
    frame.onload = () => focusGame();
    $('sk-frame-box').replaceChildren(frame);
    show('sk-play');
  }
  function focusGame(){ try{ frame.focus(); frame.contentWindow.focus(); }catch(e){} }

  // כפתורי מגע -> מקשים בתוך המשחק
  function press(k, down){
    try{
      const body = frame.contentDocument.body;
      const h = down ? body.onkeydown : body.onkeyup;
      if (h) h({ keyCode: KEY[k] });
    }catch(e){}
  }
  root.querySelectorAll('#sk-pad button').forEach(b => {
    const k = b.dataset.k;
    const down = e => { e.preventDefault(); b.classList.add('on'); press(k, true); };
    const up = e => { e.preventDefault(); b.classList.remove('on'); press(k, false); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });

  // הודעה מהמשחק: כביש הושלם
  function onMessage(e){
    if (!frame || e.source !== frame.contentWindow) return;
    const d = e.data || {};
    if (d.source !== 'skyroads' || d.type !== 'won') return;
    const lvl = Math.max(0, Math.min(29, d.level | 0));
    const pts = 40 + lvl * 5;
    ctx.award(who, pts, { mode: 'play', level: lvl + 1, solved: true });
    fanfare();
    $('sk-toast').textContent = `🏁 ${P[who].name} סיים/ה את ${WORLDS[Math.floor(lvl / 3)]} · כביש ${lvl % 3 + 1}! +${pts} ⭐`;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('sk-toast').textContent = ''; }, 8000);
    focusGame();
  }
  window.addEventListener('message', onMessage);

  $('sk-frame-box').addEventListener('click', focusGame);

  // מסך מלא: במחשב ובאנדרואיד דרך Fullscreen API. באייפון אין תמיכה, אז ממלאים את החלון עם CSS
  const stage = $('sk-stage');
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function setFull(on){
    stage.classList.toggle('full', on);
    document.body.classList.toggle('sk-noscroll', on);
    $('sk-full').textContent = on ? '⛶ יציאה ממסך מלא' : '⛶ מסך מלא';
    setTimeout(focusGame, 100);
  }
  async function enterFull(){
    beep(600);
    const req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (req){ try{ await req.call(stage); setFull(true); return; }catch(e){} }
    setFull(true);
  }
  function exitFull(){
    beep(500);
    if (fsEl()){ (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
    setFull(false);
  }
  const onFsChange = () => { if (!fsEl() && stage.classList.contains('full')) setFull(false); };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  $('sk-full').onclick = () => stage.classList.contains('full') ? exitFull() : enterFull();
  $('sk-unfull').onclick = exitFull;
  $('sk-exit').onclick = $('sk-who-back').onclick = () => { beep(500); ctx.exit(); };

  chooseDriver();
  return () => {
    window.removeEventListener('message', onMessage);
    document.removeEventListener('fullscreenchange', onFsChange);
    document.removeEventListener('webkitfullscreenchange', onFsChange);
    if (fsEl()) try{ (document.exitFullscreen || document.webkitExitFullscreen).call(document); }catch(e){}
    document.body.classList.remove('sk-noscroll');
    clearTimeout(toastTimer);
    if (frame){ try{ frame.src = 'about:blank'; }catch(e){} frame.remove(); frame = null; }
  };
}
