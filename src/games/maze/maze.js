// קרב מבוכים: המשחק הראשון בעולם.
// מקבל מהעולם ctx (שחקנים, award, best/setBest, exit) ולא יודע כלום על שרת או מטבעות.
import { $, show, mins, el } from '../../core/ui.js';
import { store } from '../../core/store.js';
import { emojiImage } from '../../core/emoji3d.js';
import { beep, fanfare, sadSound, confetti } from '../../core/fx.js';

const TEMPLATE = `
<div class="screen gscreen" id="mz-choose">
  <div class="topnav"><button class="ghost xbtn" data-exit>🌍 לעולם</button></div>
  <h2 id="mz-choose-title"></h2>
  <div class="card" style="text-align:center">
    <h2>🗺️ מבוך מוכן</h2>
    <p>המחשב בונה לכל אחד מבוך משלו, באותה רמת קושי. מי משחק?</p>
    <div class="row" id="mz-rpick"></div>
    <div class="row" style="margin-top:12px"><button class="big" id="mz-rgo">שחקו! 🚀</button></div>
  </div>
  <div class="card" style="text-align:center" id="mz-build-box"></div>
  <div class="row">
    <button class="ghost" id="mz-settings-btn">⚙️ הגדרות</button>
    <button class="ghost" id="mz-end1">🏆 סיום המשחק</button>
  </div>
</div>

<div class="screen" id="mz-settings">
  <h1>⚙️ הגדרות המבוך</h1>
  <div class="card">
    <label>📏 גודל מבוך שבונים</label><div class="row" id="opt-size"></div>
    <label>🔨 זמן בנייה</label><div class="row" id="opt-build"></div>
    <label>🏃 זמן פתירה (מבוך שבנו)</label><div class="row" id="opt-solve"></div>
    <label>🗺️ גודל מבוך מוכן</label><div class="row" id="opt-rsize"></div>
    <label>⏳ זמן פתירה למבוך מוכן</label><div class="row" id="opt-rtime"></div>
    <label>🌑 מבוך חשוך (רואים רק מה שקרוב)</label><div class="row" id="opt-fog"></div>
  </div>
  <div class="card rules">
    <b>📜 איך משחקים</b>
    <ul>
      <li><b>🔨 בונים ופותרים (2 ילדים ומעלה):</b> ילד אחד מצייר קירות, וחייבת להישאר דרך מההתחלה 🟢 ליעד ⭐. ילד אחר מנסה לפתור לפני שהזמן נגמר.</li>
      <li>הפותר הצליח: הוא מקבל 50 + 2 נקודות על כל שנייה שנשארה. הבונה מקבל נקודה על כל שנייה שהפותר בזבז, ועוד נקודה על כל צעד באורך הדרך הקצרה ביותר.</li>
      <li>הפותר לא הספיק: הבונה מקבל 100 + אורך הדרך הקצרה ביותר. הבונה חסם את הדרך: הפותר מקבל 50 מתנה 😅</li>
      <li><b>🗺️ מבוך מוכן (גם לילד אחד):</b> כל ילד מקבל בתורו מבוך אחר, באותה רמת קושי. מי שמגיע ליעד מקבל 50 + 2 על כל שנייה שנשארה. מי שלא הספיק מקבל עד 40 לפי כמה התקרב. הכי מהיר מקבל עוד 25 בונוס. לכל ילד נשמר שיא אישי 🏅</li>
      <li>זזים עם החיצים, WASD, הכפתורים או לחיצה על המבוך.</li>
    </ul>
  </div>
  <button class="big" id="mz-settings-done">שמירה ✔️</button>
</div>

<div class="screen gscreen" id="mz-handoff">
  <div class="emoji" id="ho-emoji"></div>
  <h2 id="ho-title"></h2>
  <p id="ho-text"></p>
  <button class="big" id="ho-btn"></button>
</div>

<div class="screen gscreen" id="mz-build">
  <div class="row"><h2 id="build-title"></h2><div class="timer"></div></div>
  <div class="row">
    <button class="tool sel" data-tool="wall">🧱 קיר</button>
    <button class="tool" data-tool="erase">🧽 מחק</button>
    <button class="tool" data-tool="start">🟢 התחלה</button>
    <button class="tool" data-tool="goal">⭐ יעד</button>
    <button class="ghost" id="btn-clear">🗑️ נקה</button>
  </div>
  <div class="board" id="board-build"></div>
  <div class="row"><span class="status" id="path-status"></span><button id="btn-done">✅ סיימתי!</button></div>
</div>

<div class="screen gscreen" id="mz-solve">
  <div class="row"><h2 id="solve-title"></h2><div class="timer"></div></div>
  <div class="board" id="board-solve"></div>
  <div class="row">
    <span class="status ok" id="steps"></span>
    <div class="dpad">
      <span></span><button data-d="up" aria-label="למעלה">⬆️</button><span></span>
      <button data-d="left" aria-label="שמאלה">⬅️</button><button data-d="down" aria-label="למטה">⬇️</button><button data-d="right" aria-label="ימינה">➡️</button>
    </div>
  </div>
</div>

<div class="screen gscreen" id="mz-result">
  <div class="emoji" id="res-emoji"></div>
  <h2 id="res-title"></h2>
  <div class="board" id="board-result"></div>
  <p style="opacity:.8">הקו הצהוב מראה את הדרך הקצרה ביותר</p>
  <div class="card" id="res-points" style="text-align:center"></div>
  <div class="row"><button class="big" id="btn-next">סיבוב הבא ➡️</button><button class="ghost" id="mz-end2">🏆 סיום המשחק</button></div>
</div>

<div class="screen gscreen" id="mz-final">
  <div class="emoji">🏆</div>
  <h1 id="final-title"></h1>
  <div class="card" id="final-scores" style="text-align:center;font-size:1.4em"></div>
  <p id="final-saved" style="opacity:.8"></p>
  <div class="row"><button class="big" id="btn-again">משחק חדש 🔁</button><button class="ghost" id="btn-to-world">🌍 חזרה לעולם</button></div>
</div>`;

export function mount(root, ctx){
  root.innerHTML = TEMPLATE;
  const P = ctx.players;
  const S = { size:12, buildTime:90, solveTime:60, fog:false, rsize:41, rtime:180,
    builder:0, solver:1, round:0, lastBuilder:-1, mode:'build', rQueue:[], rIdx:0, rRes:[], rMazes:[] };
  const saved = store.get('mazeBattle', null);
  if (saved) for (const k of ['size','buildTime','solveTime','fog','rsize','rtime']) if (saved[k] !== undefined) S[k] = saved[k];
  const save = () => store.set('mazeBattle', { ...(store.get('mazeBattle', {}) || {}), size:S.size, buildTime:S.buildTime, solveTime:S.solveTime, fog:S.fog, rsize:S.rsize, rtime:S.rtime });

  let N, grid, start, goal, phase = '', tool = 'wall', paintVal = 1, painting = false;
  let pos, trail, seen, steps = 0, timer = null, endAt = 0, lastLeft = -1, rSel = [];
  let cs = 30, dpr = 1;
  const cv = el('canvas'), cx = cv.getContext('2d');
  const nm = i => P[i].name, col = i => P[i].color;
  const award = (i, pts, meta) => ctx.award(i, pts, { size: N, ...meta });

  // ---------- הגדרות ----------
  function options(id, list, key){
    const box = $(id); box.innerHTML = '';
    list.forEach(([val, txt]) => {
      const b = el('button', { class: 'opt' + (S[key] === val ? ' sel' : '') }, txt);
      b.onclick = () => { S[key] = val; [...box.children].forEach(x => x.classList.remove('sel')); b.classList.add('sel'); beep(600); save(); };
      box.appendChild(b);
    });
  }
  function openSettings(){
    options('opt-size', [[8,'קטן 8×8'],[12,'בינוני 12×12'],[16,'גדול 16×16'],[20,'ענק 20×20']], 'size');
    options('opt-build', [[60,'דקה'],[90,'דקה וחצי'],[120,'2 דקות'],[180,'3 דקות']], 'buildTime');
    options('opt-solve', [[30,'30 שניות'],[60,'דקה'],[90,'דקה וחצי'],[120,'2 דקות']], 'solveTime');
    options('opt-rsize', [[21,'בינוני 21×21'],[31,'גדול 31×31'],[41,'ענק כפול 41×41']], 'rsize');
    options('opt-rtime', [[120,'2 דקות'],[180,'3 דקות'],[300,'5 דקות'],[600,'10 דקות']], 'rtime');
    options('opt-fog', [[false,'☀️ רגיל'],[true,'🌑 חשוך']], 'fog');
    show('mz-settings');
  }

  // ---------- מסכים ----------
  function handoff(emoji, title, text, btn, next){
    $('ho-emoji').textContent = emoji; $('ho-title').textContent = title; $('ho-text').textContent = text;
    $('ho-btn').textContent = btn; $('ho-btn').onclick = () => { beep(700); next(); };
    show('mz-handoff');
  }
  function pbtn(i, icon, fn){
    return el('button', { class: 'pbtn', style: { background: col(i) }, onclick: () => { beep(700); fn(); } }, icon + ' ' + nm(i));
  }
  function chooseScreen(next = true){
    if (next) S.round++;
    $('mz-choose-title').textContent = `🧩 קרב מבוכים · סיבוב ${S.round}`;
    const n = P.length, box = $('mz-build-box');
    box.style.display = n < 2 ? 'none' : '';   // לבד אין "בונים ופותרים"
    box.innerHTML = '<h2>🔨 בונים ופותרים</h2>';
    if (n < 2){
      box.appendChild(el('p', {}, 'צריך לפחות 2 ילדים כדי שאחד יבנה ואחר יפתור 🙂'));
    } else {
      box.insertAdjacentHTML('beforeend', '<p>מי בונה את המבוך?</p><div class="row" id="bpick"></div><div id="spick-wrap" style="display:none"><p style="margin-top:10px">ומי פותר?</p><div class="row" id="spick"></div></div><p id="choose-hint" style="opacity:.8"></p>');
      P.forEach((p, i) => $('bpick').appendChild(pbtn(i, '🔨', () => pickBuilder(i))));
      if (S.lastBuilder >= 0) $('choose-hint').textContent = `טיפ: עכשיו תורו של ${nm((S.lastBuilder + 1) % n)} לבנות 😉`;
    }
    rSel = P.map(() => true);
    renderRSel();
    show('mz-choose');
  }
  function pickBuilder(i){
    S.builder = i;
    const others = P.map((_, j) => j).filter(j => j !== i);
    if (others.length === 1) return goBuild(others[0]);
    [...$('bpick').children].forEach((b, j) => b.classList.toggle('dim', j !== i));
    $('spick-wrap').style.display = '';
    const sp = $('spick'); sp.innerHTML = '';
    others.forEach(j => sp.appendChild(pbtn(j, '🏃', () => goBuild(j))));
  }
  function goBuild(s){
    S.solver = s; S.lastBuilder = S.builder;
    handoff('🙈', `${nm(S.builder)} בונה!`, `${nm(s)}, תסתובב/י ואל תציץ/י! יש ${mins(S.buildTime)} לבנייה.`, 'מתחילים לבנות 🔨', startBuild);
  }
  function renderRSel(){
    const box = $('mz-rpick'); box.innerHTML = '';
    P.forEach((p, i) => box.appendChild(el('button', { class: 'pbtn' + (rSel[i] ? '' : ' off'), style: { background: col(i) },
      onclick: () => { rSel[i] = !rSel[i]; beep(600); renderRSel(); } }, (rSel[i] ? '✔️ ' : '') + p.name)));
    const k = rSel.filter(Boolean).length;
    $('mz-rgo').disabled = !k;
    $('mz-rgo').textContent = k <= 1 ? 'שחק! 🚀' : `שחקו! (${k} ילדים) 🚀`;
  }

  // ---------- טיימר ----------
  function startTimer(sec, onEnd){
    stopTimer(); endAt = Date.now() + sec*1000; lastLeft = -1; tick();
    timer = setInterval(() => { tick(); if (Date.now() >= endAt){ stopTimer(); onEnd(); } }, 200);
  }
  function stopTimer(){ if (timer) clearInterval(timer); timer = null; }
  const timeLeft = () => Math.max(0, Math.ceil((endAt - Date.now())/1000));
  function tick(){
    const l = timeLeft(), m = Math.floor(l/60), s = String(l%60).padStart(2,'0');
    root.querySelectorAll('.timer').forEach(t => { t.textContent = `⏱️ ${m}:${s}`; t.classList.toggle('low', l <= 10); });
    if (l !== lastLeft && l <= 10 && l > 0) beep(900, .05);
    lastLeft = l;
  }

  // ---------- מבוך ----------
  const K = (r,c) => r*N + c;
  function bfs(from){
    from = from || start;
    const prev = new Int32Array(N*N).fill(-1), sk = K(from.r,from.c), gk = K(goal.r,goal.c);
    const q = [sk]; prev[sk] = sk;
    for (let i = 0; i < q.length; i++){
      const k = q[i]; if (k === gk) break;
      const r = Math.floor(k/N), c = k%N;
      for (const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nr = r+dr, nc = c+dc; if (nr<0||nc<0||nr>=N||nc>=N) continue;
        const nk = K(nr,nc); if (grid[nk] || prev[nk] !== -1) continue;
        prev[nk] = k; q.push(nk);
      }
    }
    if (prev[gk] === -1) return null;
    const path = [gk]; let k = gk; while (k !== sk){ k = prev[k]; path.push(k); }
    return path.reverse();
  }
  function fitCanvas(boardId){
    $(boardId).appendChild(cv);
    const reserve = (phase === 'build' ? 250 : phase === 'solve' ? 290 : 330) + (P.length > 2 ? 50 : 0);
    const w = Math.min(window.innerWidth - 28, 640), h = Math.max(240, window.innerHeight - reserve);
    cs = Math.max(N > 25 ? 8 : 12, Math.floor(Math.min(w, h) / N));
    dpr = window.devicePixelRatio || 1;
    cv.style.width = cv.style.height = cs*N + 'px';
    cv.width = cv.height = Math.round(cs*N*dpr);
    draw();
  }
  function emojiAt(e, r, c, scale = .78){
    const im = emojiImage(e);
    if (im){ const s = cs * scale * 1.1; cx.drawImage(im, c*cs + (cs - s) / 2, r*cs + (cs - s) / 2, s, s); return; }
    cx.font = `${Math.floor(cs*scale)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(e, c*cs + cs/2, r*cs + cs/2 + cs*.05);
  }
  function draw(){
    if (!grid) return;
    cx.setTransform(dpr,0,0,dpr,0,0);
    cx.fillStyle = '#f6f2e6'; cx.fillRect(0,0,cs*N,cs*N);
    const solverColor = col(S.solver);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
      const k = K(r,c), x = c*cs, y = r*cs;
      if (phase === 'solve' && S.fog && !seen.has(k)){ cx.fillStyle = '#14142a'; cx.fillRect(x,y,cs,cs); continue; }
      if (grid[k]){
        cx.fillStyle = '#4a3f6b'; cx.fillRect(x,y,cs,cs);
        cx.fillStyle = '#6b5f96'; cx.fillRect(x+2,y+2,cs-4,Math.max(2,cs*.25));
      } else if ((phase === 'solve' || phase === 'reveal') && trail && trail.has(k)){
        cx.fillStyle = solverColor + '66'; cx.fillRect(x,y,cs,cs);
      }
    }
    if (phase === 'build'){
      cx.strokeStyle = '#00000018'; cx.lineWidth = 1;
      for (let i = 0; i <= N; i++){ cx.beginPath(); cx.moveTo(i*cs,0); cx.lineTo(i*cs,N*cs); cx.moveTo(0,i*cs); cx.lineTo(N*cs,i*cs); cx.stroke(); }
    }
    if (phase === 'reveal'){
      const p = bfs();
      if (p){ cx.strokeStyle = '#ffb300'; cx.lineWidth = Math.max(3, cs*.18); cx.lineCap = cx.lineJoin = 'round';
        cx.beginPath(); p.forEach((k,i) => { const x = (k%N)*cs+cs/2, y = Math.floor(k/N)*cs+cs/2; i ? cx.lineTo(x,y) : cx.moveTo(x,y); }); cx.stroke(); }
    }
    emojiAt('🟢', start.r, start.c, .65);
    emojiAt('⭐', goal.r, goal.c);
    if ((phase === 'solve' || phase === 'reveal') && pos){
      const x = pos.c*cs+cs/2, y = pos.r*cs+cs/2;
      cx.fillStyle = solverColor; cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, cs*.08);
      cx.beginPath(); cx.arc(x, y, cs*.36, 0, Math.PI*2); cx.fill(); cx.stroke();
      cx.fillStyle = '#222'; cx.beginPath(); cx.arc(x-cs*.12, y-cs*.06, cs*.05, 0, 7); cx.arc(x+cs*.12, y-cs*.06, cs*.05, 0, 7); cx.fill();
    }
  }
  function cellAt(e){
    const b = cv.getBoundingClientRect();
    const c = Math.floor((e.clientX - b.left) / cs), r = Math.floor((e.clientY - b.top) / cs);
    return (r<0||c<0||r>=N||c>=N) ? null : {r,c};
  }
  function setPoints(lines, extra){
    $('res-points').innerHTML = lines.map(l => `<div class="pts">${l}</div>`).join('') + (extra ? `<div style="opacity:.85;margin-top:6px">${extra}</div>` : '');
  }

  // ---------- בנייה ----------
  function startBuild(){
    S.mode = 'build';
    N = S.size; grid = new Uint8Array(N*N); start = {r:0,c:0}; goal = {r:N-1,c:N-1}; trail = null; pos = null;
    phase = 'build'; setTool('wall');
    $('build-title').replaceChildren('🔨 ', el('span', { style: { color: col(S.builder) } }, nm(S.builder)), ' בונה');
    show('mz-build'); fitCanvas('board-build'); updatePathStatus();
    startTimer(S.buildTime, finishBuild);
  }
  function setTool(t){ tool = t; root.querySelectorAll('.tool').forEach(b => b.classList.toggle('sel', b.dataset.tool === t)); }
  function updatePathStatus(){
    const p = bfs(), st = $('path-status');
    if (p){ st.textContent = `✔️ יש דרך (${p.length-1} צעדים)`; st.className = 'status ok'; }
    else { st.textContent = '❌ אין דרך ליעד!'; st.className = 'status bad'; }
    $('btn-done').disabled = !p;
  }
  function applyTool(cell){
    const {r,c} = cell, k = K(r,c);
    const isStart = r===start.r && c===start.c, isGoal = r===goal.r && c===goal.c;
    if (tool === 'wall' || tool === 'erase'){
      if (isStart || isGoal) return;
      const v = tool === 'erase' ? 0 : paintVal; if (grid[k] === v) return;
      grid[k] = v; beep(v ? 300 : 500, .03);
    } else if (tool === 'start'){ if (isGoal) return; grid[k] = 0; start = {r,c}; beep(650); }
    else if (tool === 'goal'){ if (isStart) return; grid[k] = 0; goal = {r,c}; beep(800); }
    updatePathStatus(); draw();
  }
  function finishBuild(){
    stopTimer();
    if (!bfs()){ builderBlocked(); return; }
    beep(700);
    handoff('🏃', `${nm(S.solver)}, תורך לפתור!`, `יש לך ${mins(S.solveTime)} להגיע ל-⭐. ${nm(S.builder)}, אסור לעזור! 🤐`, 'קדימה! 🚀', startSolve);
  }
  function builderBlocked(){
    phase = 'reveal'; pos = {...start}; trail = new Set();
    award(S.solver, 50, { mode: 'solve', solved: false });
    $('res-emoji').textContent = '🚧'; $('res-title').textContent = 'אופס! המבוך נחסם ואין דרך ליעד';
    setPoints([`${nm(S.solver)}: <b>+50</b> 🎁`, `${nm(S.builder)}: <b>+0</b>`]);
    $('btn-next').textContent = 'סיבוב הבא ➡️';
    sadSound(); show('mz-result'); fitCanvas('board-result');
  }

  // ---------- פתירה ----------
  function reveal(){ for (let dr=-2; dr<=2; dr++) for (let dc=-2; dc<=2; dc++){ const r=pos.r+dr, c=pos.c+dc; if (r>=0&&c>=0&&r<N&&c<N) seen.add(K(r,c)); } }
  function startSolve(){
    phase = 'solve'; pos = {...start}; steps = 0; trail = new Set([K(pos.r,pos.c)]); seen = new Set(); reveal();
    $('solve-title').replaceChildren('🏃 ', el('span', { style: { color: col(S.solver) } }, nm(S.solver)), ' פותר/ת');
    $('steps').textContent = 'צעדים: 0';
    show('mz-solve'); fitCanvas('board-solve');
    startTimer(S.mode === 'ready' ? S.rtime : S.solveTime, () => endSolve(false));
  }
  function move(dr, dc){
    if (phase !== 'solve') return;
    const r = pos.r+dr, c = pos.c+dc;
    if (r<0||c<0||r>=N||c>=N||grid[K(r,c)]){ beep(120, .06, 'sawtooth', .04); return; }
    pos = {r,c}; steps++; trail.add(K(r,c)); reveal(); beep(440 + (steps%5)*40, .04, 'triangle');
    $('steps').textContent = 'צעדים: ' + steps; draw();
    if (r === goal.r && c === goal.c) endSolve(true);
  }
  function endSolve(solved){
    if (S.mode === 'ready') return endReady(solved);
    const left = timeLeft(); stopTimer(); phase = 'reveal';
    const s = S.solver, b = S.builder, len = bfs().length - 1;
    let sp, bp, lines;
    if (solved){
      sp = 50 + left*2; bp = (S.solveTime - left) + len;
      $('res-emoji').textContent = '🎉'; $('res-title').textContent = `${nm(s)} פתר/ה את המבוך!`;
      lines = [`${nm(s)}: <b>+${sp}</b> (50 על הפתרון + ${left*2} על ${left} שניות שנשארו)`,
               `${nm(b)}: <b>+${bp}</b> (${S.solveTime-left} שניות של בלבול + ${len} באורך הדרך)`];
      fanfare(); confetti();
    } else {
      sp = 0; bp = 100 + len;
      $('res-emoji').textContent = '⏰'; $('res-title').textContent = `נגמר הזמן! המבוך של ${nm(b)} ניצח`;
      lines = [`${nm(b)}: <b>+${bp}</b> (100 על ניצחון + ${len} באורך הדרך)`, `${nm(s)}: <b>+0</b>, בפעם הבאה! 💪`];
      sadSound();
    }
    award(s, sp, { mode: 'solve', solved, left, steps });
    award(b, bp, { mode: 'build' });
    setPoints(lines, `${steps} צעדים`);
    $('btn-next').textContent = 'סיבוב הבא ➡️';
    setTimeout(() => { show('mz-result'); fitCanvas('board-result'); }, solved ? 500 : 0);
  }

  // ---------- מבוך מוכן ----------
  function genMaze(n){
    const g = new Uint8Array(n*n).fill(1), m = (n-1)/2;
    const stack = [[0,0]], vis = new Uint8Array(m*m); vis[0] = 1; g[1*n+1] = 0;
    while (stack.length){
      const [r,c] = stack[stack.length-1];
      const nb = [[1,0],[-1,0],[0,1],[0,-1]].map(([dr,dc]) => [r+dr,c+dc,dr,dc]).filter(([a,b]) => a>=0&&b>=0&&a<m&&b<m&&!vis[a*m+b]);
      if (!nb.length){ stack.pop(); continue; }
      const [a,b,dr,dc] = nb[Math.floor(Math.random()*nb.length)];
      vis[a*m+b] = 1; g[(2*r+1+dr)*n + (2*c+1+dc)] = 0; g[(2*a+1)*n + (2*b+1)] = 0; stack.push([a,b]);
    }
    // פותחים כמה קירות כדי שיהיו גם לולאות ודרכים מבלבלות
    for (let i = 0; i < m*m*0.06; i++){
      const r = 1 + Math.floor(Math.random()*(n-2)), c = 1 + Math.floor(Math.random()*(n-2));
      if (g[r*n+c] && ((r%2===1 && c%2===0) || (r%2===0 && c%2===1))) g[r*n+c] = 0;
    }
    return g;
  }
  function deadEnds(g){
    let n = 0;
    for (let r = 1; r < N-1; r++) for (let c = 1; c < N-1; c++){
      const k = r*N + c; if (g[k]) continue;
      if (!g[k-1] + !g[k+1] + !g[k-N] + !g[k+N] === 1) n++;
    }
    return n;
  }
  function startReady(){
    const sel = P.map((_, i) => i).filter(i => rSel[i]), k = sel.length;
    if (!k) return;
    const shift = (S.round - 1) % k;
    S.rQueue = sel.slice(shift).concat(sel.slice(0, shift));
    S.mode = 'ready'; S.rIdx = 0; S.rRes = [];
    N = S.rsize; start = {r:1,c:1}; goal = {r:N-2,c:N-2};
    if (k === 1){ S.rMazes = [genMaze(N)]; }
    else {
      // מייצרים הרבה מבוכים ובוחרים קבוצה שאורך הדרך שלהם הכי דומה, כדי שהקושי יהיה שווה
      const cands = [];
      for (let i = 0; i < Math.max(16, k*6); i++){ grid = genMaze(N); cands.push({ g: grid, len: bfs().length - 1, dead: deadEnds(grid) }); }
      cands.sort((a,b) => a.len - b.len);
      let best = 0, bestD = Infinity;
      for (let i = 0; i + k <= cands.length; i++){
        const w = cands.slice(i, i+k), L = w.map(x => x.len), D = w.map(x => x.dead);
        const d = (Math.max(...L) - Math.min(...L)) / Math.min(...L) + (Math.max(...D) - Math.min(...D)) / Math.max(1, Math.min(...D));
        if (d < bestD){ bestD = d; best = i; }
      }
      S.rMazes = cands.slice(best, best + k).map(x => x.g).sort(() => Math.random() - .5);
    }
    readyHandoff();
  }
  function readyHandoff(){
    const p = S.rQueue[S.rIdx], k = S.rQueue.length; S.solver = p; grid = S.rMazes[S.rIdx];
    const txt = k === 1 ? `יש לך ${mins(S.rtime)} להגיע ל-⭐. בהצלחה!`
      : `יש לך ${mins(S.rtime)}. ${S.rIdx === 0 ? 'כל אחד יקבל מבוך אחר באותה רמת קושי 💪' : 'כולם מעודדים! 📣'}`;
    handoff('🗺️', `${nm(p)}, תורך!`, txt, 'קדימה! 🚀', startSolve);
  }
  function bestLine(p, pts){
    // שיא אישי: בחשבון משפחה נשמר לכל ילד, בלי חשבון רק כשמשחקים לבד
    if (!ctx.cloud && S.rQueue.length !== 1) return null;
    const best = ctx.best(p, N);
    if (!pts && !best) return null;
    const who = ctx.cloud ? ` של ${nm(p)}` : '';
    if (pts > best){ ctx.setBest(p, N, pts); return best ? `🏅 שיא אישי חדש${who}! (הקודם: ${best})` : `🏅 השיא הראשון${who} במבוך ${N}×${N}`; }
    return `🏅 השיא${who} במבוך ${N}×${N}: ${best}`;
  }
  function endReady(solved){
    const left = timeLeft(); stopTimer(); phase = 'reveal';
    const p = S.solver, total = bfs().length - 1;
    let pts, line;
    if (solved){ pts = 50 + left*2; line = `${nm(p)} הגיע/ה ליעד! <b>+${pts}</b> (50 + ${left*2} על ${left} שניות שנשארו)`; fanfare(); confetti(); }
    else {
      const remain = bfs(pos).length - 1, prog = Math.max(0, 1 - remain/total);
      pts = Math.round(40*prog);
      line = `${nm(p)} עבר/ה ${Math.round(prog*100)}% מהדרך: <b>+${pts}</b>`; sadSound();
    }
    award(p, pts, { mode: 'ready', solved, left, steps });
    const bl = bestLine(p, pts);
    S.rRes.push({ p, solved, left, pts, line });
    const last = S.rIdx === S.rQueue.length - 1;
    $('res-emoji').textContent = solved ? '🎉' : '⏰';
    $('res-title').textContent = solved ? `${nm(p)} יצא/ה מהמבוך!` : 'נגמר הזמן!';
    const lines = last ? S.rRes.map(r => r.line) : [line];
    if (last && S.rRes.length > 1){
      const sol = S.rRes.filter(r => r.solved).sort((a,b) => b.left - a.left);
      if (sol.length && (sol.length === 1 || sol[0].left > sol[1].left)){
        award(sol[0].p, 25, { mode: 'bonus' }); lines.push(`⚡ בונוס מהירות ל${nm(sol[0].p)}: <b>+25</b>`);
      }
    }
    if (bl) lines.push(bl);
    setPoints(lines, `${steps} צעדים`);
    $('btn-next').textContent = last ? 'סיבוב הבא ➡️' : `עכשיו תור של ${nm(S.rQueue[S.rIdx+1])} ➡️`;
    setTimeout(() => { show('mz-result'); fitCanvas('board-result'); }, solved ? 500 : 0);
  }

  // ---------- סיום ----------
  function finalScreen(){
    stopTimer();
    const ranked = P.map((p, i) => ({ ...p, i })).sort((a,b) => b.score - a.score);
    const medals = ['🥇','🥈','🥉'];
    if (ranked.length === 1) $('final-title').textContent = `כל הכבוד ${ranked[0].name}! 🎉`;
    else if (ranked[0].score === ranked[1].score) $('final-title').textContent = 'תיקו בראש! 🤝';
    else $('final-title').textContent = `${ranked[0].name} ניצח/ה! 🎉`;
    const fs = $('final-scores'); fs.innerHTML = '';
    ranked.forEach((p, idx) => fs.appendChild(el('div', { style: { color: col(p.i), margin: '6px 0' } }, `${medals[idx] || '⭐'} ${p.name}: ${p.score}`)));
    fs.appendChild(el('div', { style: { opacity: .7, fontSize: '.7em' } }, `${S.round} סיבובים`));
    $('final-saved').textContent = ctx.cloud ? 'הנקודות נשמרו, והמטבעות 🪙 נכנסים לארנק של כל ילד ✔️' : '';
    fanfare(); confetti(); show('mz-final');
  }

  // ---------- אירועים ----------
  $('mz-rgo').onclick = () => { beep(700); startReady(); };
  $('mz-settings-btn').onclick = () => { beep(600); openSettings(); };
  $('mz-settings-done').onclick = () => { beep(700); save(); chooseScreen(false); };
  $('btn-next').onclick = () => { beep(700);
    if (S.mode === 'ready' && S.rIdx < S.rQueue.length - 1){ S.rIdx++; readyHandoff(); }
    else chooseScreen(); };
  $('mz-end1').onclick = $('mz-end2').onclick = finalScreen;
  $('btn-again').onclick = () => { P.forEach(p => p.score = 0); ctx.scorebar(); S.round = 0; S.lastBuilder = -1; chooseScreen(); };
  $('btn-to-world').onclick = () => { beep(500); ctx.exit(); };
  $('btn-done').onclick = finishBuild;
  $('btn-clear').onclick = () => { grid.fill(0); updatePathStatus(); draw(); beep(250, .15); };
  root.querySelectorAll('.tool').forEach(b => b.onclick = () => { setTool(b.dataset.tool); beep(600); });
  const DIRS = { up:[-1,0], down:[1,0], left:[0,-1], right:[0,1] };
  root.querySelectorAll('.dpad button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); move(...DIRS[b.dataset.d]); }));

  const KEYS = { ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', w:'up', s:'down', a:'left', d:'right', W:'up', S:'down', A:'left', D:'right' };
  const onKey = e => { if (phase === 'solve' && KEYS[e.key]){ e.preventDefault(); move(...DIRS[KEYS[e.key]]); } };
  const onResize = () => { if (grid && cv.parentElement && cv.parentElement.id) fitCanvas(cv.parentElement.id); };
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);

  cv.addEventListener('pointerdown', e => {
    const cell = cellAt(e); if (!cell) return;
    if (phase === 'build'){
      painting = true; cv.setPointerCapture(e.pointerId);
      if (tool === 'wall') paintVal = grid[K(cell.r,cell.c)] ? 0 : 1;
      applyTool(cell);
    } else if (phase === 'solve'){
      const dr = cell.r - pos.r, dc = cell.c - pos.c; if (!dr && !dc) return;
      if (Math.abs(dr) >= Math.abs(dc)) move(Math.sign(dr), 0); else move(0, Math.sign(dc));
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!painting || phase !== 'build' || (tool !== 'wall' && tool !== 'erase')) return;
    const cell = cellAt(e); if (cell) applyTool(cell);
  });
  const stopPaint = () => painting = false;
  cv.addEventListener('pointerup', stopPaint); cv.addEventListener('pointercancel', stopPaint);

  chooseScreen();
  // כשאייקוני התלת-ממד של ההתחלה והיעד נטענים, מציירים שוב
  const onIcons = () => draw();
  window.addEventListener('emoji3d-load', onIcons);
  emojiImage('🟢'); emojiImage('⭐');

  // יציאה מהמשחק: מנקים טיימרים ומאזינים
  return () => {
    window.removeEventListener('emoji3d-load', onIcons);
    stopTimer(); phase = '';
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
  };
}
