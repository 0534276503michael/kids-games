// הבנת הנקרא: סיפור קצר עם ניקוד ותמונות, לוחצים על מילה ושומעים אותה, ובסוף שאלות אמריקאיות.
// מקבל מהעולם ctx (שחקנים, award, best/setBest, exit), כמו כל משחק.
import { $, show, el } from '../../core/ui.js';
import { beep, fanfare, sadSound, confetti } from '../../core/fx.js';
import { STORIES } from './stories.js';

const TEMPLATE = `
<div class="screen gscreen" id="rd-who">
  <div class="topnav"><button class="ghost xbtn" id="rd-who-back">🌍 לעולם</button></div>
  <h1>📖 הבנת הנקרא</h1>
  <p>מי קורא עכשיו?</p>
  <div class="row" id="rd-who-list"></div>
</div>

<div class="screen gscreen" id="rd-list">
  <div class="topnav"><button class="ghost xbtn" id="rd-list-back">🌍 לעולם</button></div>
  <h1>📖 הבנת הנקרא</h1>
  <p id="rd-list-sub"></p>
  <div class="games" id="rd-stories"></div>
  <p id="rd-voice-note" style="opacity:.8"></p>
</div>

<div class="screen gscreen" id="rd-read">
  <div class="spread"><h2 id="rd-title"></h2><span id="rd-pageno" class="tag"></span></div>
  <div class="scene" id="rd-scene"></div>
  <div class="card story-text" id="rd-text"></div>
  <p style="opacity:.75;margin-top:-4px">👆 לחצו על מילה כדי לשמוע אותה</p>
  <div class="row">
    <button class="ghost" id="rd-prev">➡️ הקודם</button>
    <button class="ghost" id="rd-say">🔊 קראו לי</button>
    <button class="big" id="rd-next">הבא ⬅️</button>
  </div>
</div>

<div class="screen gscreen" id="rd-quiz">
  <div class="spread"><h2 id="rd-qno"></h2><button class="ghost xbtn" id="rd-peek">📖 להציץ בסיפור</button></div>
  <div class="card story-text" id="rd-q" style="text-align:center"></div>
  <div class="answers" id="rd-answers"></div>
  <p id="rd-feedback" class="pts"></p>
  <button class="big" id="rd-qnext" style="display:none">הבא ⬅️</button>
</div>

<div class="screen gscreen" id="rd-done">
  <div class="emoji" id="rd-done-emoji"></div>
  <h1 id="rd-done-title"></h1>
  <div class="card" id="rd-done-points" style="text-align:center"></div>
  <div class="row">
    <button class="big" id="rd-again">📚 עוד סיפור</button>
    <button class="ghost" id="rd-to-world">🌍 חזרה לעולם</button>
  </div>
</div>`;

// ---------- הקראה בקול: הקול העברי של המכשיר ----------
const synth = window.speechSynthesis;
let heVoice = null;
function pickVoice(){
  if (!synth) return null;
  const vs = synth.getVoices();
  heVoice = vs.find(v => /^(he|iw)/i.test(v.lang) && /google/i.test(v.name)) || vs.find(v => /^(he|iw)/i.test(v.lang)) || null;
  return heVoice;
}
function speak(text, { onWord, onEnd } = {}){
  if (!synth) return false;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'he-IL'; u.rate = 0.8;
  if (heVoice || pickVoice()) u.voice = heVoice;
  if (onWord) u.onboundary = e => { if (e.name === 'word' || e.charIndex !== undefined) onWord(e.charIndex); };
  u.onend = u.onerror = () => onEnd?.();
  synth.speak(u);
  return true;
}

// טקסט עם ניקוד -> מילים שאפשר ללחוץ עליהן. סימני פיסוק נשארים מחוץ למילה.
const HEB = /[א-ת]/;
function words(text, onTap){
  const box = document.createDocumentFragment(), spans = [];
  let pos = 0;
  text.split(/(\s+)/).forEach(tok => {
    if (!tok) return;
    if (/^\s+$/.test(tok)){ box.append(tok); pos += tok.length; return; }
    const m = tok.match(/^([^א-ת]*)(.*?)([^א-ת֑-ׇ]*)$/);
    const [, pre, word, post] = m || ['', '', tok, ''];
    if (pre) box.append(pre);
    if (word && HEB.test(word)){
      const s = el('span', { class: 'w', role: 'button', tabindex: '0' }, word);
      s.dataset.start = pos + pre.length;
      s.onclick = () => onTap(word, s);
      s.onkeydown = e => { if (e.key === 'Enter') onTap(word, s); };
      spans.push(s); box.append(s);
    } else if (word) box.append(word);
    if (post) box.append(post);
    pos += tok.length;
  });
  return { box, spans };
}
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function mount(root, ctx){
  root.innerHTML = TEMPLATE;
  const P = ctx.players;
  let who = 0, story = null, page = 0, qi = 0, tries = 0, score = 0, firstTry = 0, order = [], spans = [];

  // ---------- מי קורא ----------
  function chooseReader(){
    if (P.length === 1){ who = 0; return storyList(); }
    $('rd-who-list').replaceChildren(...P.map((p, i) => el('button', { class: 'pbtn', style: { background: p.color },
      onclick: () => { beep(700); who = i; storyList(); } }, '📖 ' + p.name)));
    show('rd-who');
  }

  // ---------- רשימת סיפורים ----------
  function storyList(){
    stop();
    $('rd-list-sub').textContent = `${P[who].name}, איזה סיפור נקרא היום?`;
    $('rd-stories').replaceChildren(...STORIES.map(s => {
      const best = ctx.best(who, 'story-' + s.id);
      return el('button', { class: 'game', onclick: () => { beep(700); openStory(s); } },
        el('div', { class: 'gi' }, s.icon),
        el('div', { class: 'gt story-font' }, s.title),
        el('span', { class: 'tag story-font' }, s.level),
        best ? el('div', { class: 'gd' }, `✔️ קראת · השיא: ${best}`) : el('div', { class: 'gd' }, `${s.pages.length} עמודים · ${s.questions.length} שאלות`));
    }));
    const noVoice = !synth || !pickVoice();
    $('rd-voice-note').textContent = noVoice ? 'במכשיר הזה לא מצאנו קול בעברית, אז ההקראה אולי לא תעבוד. הסיפורים והשאלות עובדים כרגיל.' : '';
    show('rd-list');
  }

  // ---------- קריאה ----------
  function openStory(s){ story = s; page = 0; renderPage(); show('rd-read'); }
  function tap(word, span){
    spans.forEach(x => x.classList.remove('on')); span.classList.add('on');
    speak(word, { onEnd: () => span.classList.remove('on') });
  }
  function renderPage(){
    stop();
    const pg = story.pages[page];
    $('rd-title').textContent = `${story.icon} ${story.title}`;
    $('rd-pageno').textContent = `עמוד ${page + 1} מתוך ${story.pages.length}`;
    const scene = $('rd-scene'); scene.style.background = pg.bg;
    scene.replaceChildren(...pg.art.map((a, i) => el('span', { class: 'sc' + i }, a)));
    const w = words(pg.text, tap); spans = w.spans;
    $('rd-text').replaceChildren(w.box);
    $('rd-prev').style.visibility = page ? 'visible' : 'hidden';
    $('rd-next').textContent = page < story.pages.length - 1 ? 'הבא ⬅️' : 'לשאלות ❓';
  }
  function readAloud(){
    beep(600);
    const pg = story.pages[page];
    let boundaries = false;
    $('rd-say').textContent = '⏹️ עצור';
    const ok = speak(pg.text, {
      onWord: ci => {
        boundaries = true;
        spans.forEach(s => s.classList.toggle('on', +s.dataset.start <= ci && ci < +s.dataset.start + s.textContent.length));
      },
      onEnd: () => { spans.forEach(s => s.classList.remove('on')); $('rd-say').textContent = '🔊 קראו לי'; }
    });
    if (!ok) $('rd-say').textContent = '🔊 קראו לי';
  }
  function stop(){ try{ synth?.cancel(); }catch(e){} const b = $('rd-say'); if (b) b.textContent = '🔊 קראו לי'; }

  // ---------- שאלות ----------
  function startQuiz(){ qi = 0; score = 0; firstTry = 0; renderQ(); show('rd-quiz'); }
  function renderQ(){
    stop();
    const q = story.questions[qi]; tries = 0;
    $('rd-qno').textContent = `❓ שאלה ${qi + 1} מתוך ${story.questions.length}`;
    const w = words(q.q, tap); spans = w.spans;
    $('rd-q').replaceChildren(w.box, ' ', el('button', { class: 'ghost xbtn', 'aria-label': 'הקראת השאלה', onclick: () => speak(q.q) }, '🔊'));
    order = shuffle(q.options.map((t, i) => i));
    $('rd-answers').replaceChildren(...order.map(i => el('button', { class: 'ans story-font', onclick: e => answer(i, e.currentTarget) }, q.options[i])));
    $('rd-feedback').textContent = ''; $('rd-qnext').style.display = 'none';
  }
  function answer(i, btn){
    const q = story.questions[qi];
    if ($('rd-qnext').style.display !== 'none') return;
    speak(q.options[i]);
    if (i === q.answer){
      const pts = tries === 0 ? 20 : 10;
      score += pts; if (tries === 0) firstTry++;
      btn.classList.add('right'); beep(880, .12, 'triangle', .1);
      $('rd-feedback').textContent = tries === 0 ? `🎉 נכון! +${pts}` : `👍 נכון! +${pts}`;
      lockAnswers();
    } else {
      tries++; btn.classList.add('wrong'); btn.disabled = true; beep(160, .15, 'sawtooth', .05);
      if (tries >= 2){
        $('rd-answers').children[order.indexOf(q.answer)].classList.add('right');
        $('rd-feedback').textContent = '💡 זו התשובה הנכונה. בפעם הבאה!';
        lockAnswers();
      } else $('rd-feedback').textContent = '🤔 לא בדיוק. נסו שוב! אפשר גם להציץ בסיפור.';
    }
  }
  function lockAnswers(){
    [...$('rd-answers').children].forEach(b => b.disabled = true);
    $('rd-qnext').textContent = qi < story.questions.length - 1 ? 'השאלה הבאה ⬅️' : 'סיום 🏁';
    $('rd-qnext').style.display = '';
  }
  function finish(){
    stop();
    const n = story.questions.length, all = firstTry === n;
    if (all) score += 20;
    ctx.award(who, score, { mode: 'play', level: STORIES.indexOf(story) + 1, solved: all, key: 'story-' + story.id });
    const key = 'story-' + story.id, best = ctx.best(who, key);
    if (score > best) ctx.setBest(who, key, score);
    $('rd-done-emoji').textContent = all ? '🏆' : firstTry >= n / 2 ? '🎉' : '💪';
    $('rd-done-title').textContent = all ? `מושלם, ${P[who].name}!` : firstTry >= n / 2 ? `כל הכבוד, ${P[who].name}!` : `יפה שקראת, ${P[who].name}!`;
    const lines = [`✔️ ${firstTry} מתוך ${n} תשובות נכונות בניסיון הראשון`, `⭐ +${score} נקודות` + (all ? ' (כולל 20 בונוס על הכול נכון)' : '')];
    if (score > best && best) lines.push(`🏅 שיא חדש בסיפור הזה! (הקודם: ${best})`);
    if (ctx.cloud) lines.push('🪙 המטבעות נכנסים לארנק');
    $('rd-done-points').replaceChildren(...lines.map(l => el('div', { class: 'pts' }, l)));
    if (all){ fanfare(); confetti(); } else if (firstTry >= n / 2) fanfare(); else sadSound();
    show('rd-done');
  }

  // ---------- אירועים ----------
  $('rd-who-back').onclick = $('rd-list-back').onclick = $('rd-to-world').onclick = () => { beep(500); ctx.exit(); };
  $('rd-prev').onclick = () => { if (page > 0){ beep(500); page--; renderPage(); } };
  $('rd-next').onclick = () => { beep(700); if (page < story.pages.length - 1){ page++; renderPage(); } else startQuiz(); };
  $('rd-say').onclick = () => { if ($('rd-say').textContent.startsWith('⏹️')) stop(); else readAloud(); };
  $('rd-peek').onclick = async () => {
    beep(500);
    const txt = story.pages.map(p => p.text).join('\n\n');
    const box = el('div', { class: 'card story-text', style: { position: 'fixed', inset: '5vh 4vw', zIndex: 60, overflow: 'auto', whiteSpace: 'pre-line' } },
      el('button', { class: 'big', style: { display: 'block', margin: '0 auto 10px' }, onclick: () => box.remove() }, 'חזרה לשאלה ✔️'), txt);
    document.body.appendChild(box);
  };
  $('rd-qnext').onclick = () => { beep(700); if (qi < story.questions.length - 1){ qi++; renderQ(); } else finish(); };
  $('rd-again').onclick = () => { beep(700); P.length > 1 ? chooseReader() : storyList(); };
  if (synth && 'onvoiceschanged' in synth) synth.onvoiceschanged = () => pickVoice();

  chooseReader();
  return () => { stop(); if (synth) synth.onvoiceschanged = null; document.querySelectorAll('.story-text[style*="fixed"]').forEach(x => x.remove()); };
}
