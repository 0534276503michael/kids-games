// כלים משותפים לכל המסכים והמשחקים
export const $ = id => document.getElementById(id);
export const COLORS = ['#ff6b6b','#4dd0e1','#66bb6a','#ffa726','#ab47bc','#ec407a','#5c6bc0','#26a69a','#d4e157','#8d6e63'];
export const MAXP = 6;

// שמות מגיעים מהמשתמש: מנקים תווים שיכולים לשבור HTML
export const clean = n => String(n || '').replace(/[<>&"']/g, '').trim().slice(0, 14);
export const mins = s => s < 60 ? `${s} שניות` : s === 60 ? 'דקה' : `${s / 60} דקות`;

// מסך במשחק מסומן במחלקה gscreen, ואז מופיע לוח הנקודות למעלה
// כפתור "חזרה" אחד לכל האפליקציה, תמיד באותו מקום למעלה.
// מה הוא עושה: לוחץ על הכפתור המוסתר [data-back] של המסך, או פעולה שנרשמה למסך (onBack),
// ובמסך של משחק בלי כפתור כזה: יציאה לעולם (עם שאלה באמצע משחק).
const backFns = {};
export function onBack(id, fn){ backFns[id] = fn; updateBack(); }
let gameExit = null;
export function setGameExit(fn){ gameExit = fn; }
function backAction(){
  const sc = document.querySelector('.screen.active'); if (!sc) return null;
  const b = sc.querySelector('[data-back]');
  if (b) return () => b.click();
  if (backFns[sc.id]) return backFns[sc.id];
  if (sc.classList.contains('gscreen') && gameExit){
    const done = sc.querySelector('[id$="to-world"]');
    return done ? () => done.click() : async () => {
      const ok = await ask({ title: 'לצאת מהמשחק?', text: 'חוזרים לעולם המשחקים. הנקודות שכבר קיבלתם נשמרות.', ok: 'יציאה' });
      if (ok) gameExit();
    };
  }
  return null;
}
export function updateBack(){ const bar = $('back-bar'); if (bar) bar.classList.toggle('on', !!backAction()); }
export function bindBack(){ $('backbtn').onclick = () => { const f = backAction(); if (f) f(); }; }

export function show(id){
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  updateBack();
  const el = $(id);
  document.dispatchEvent(new CustomEvent('screen', { detail: { id, game: !!el && el.classList.contains('gscreen') } }));
  window.scrollTo(0, 0);
}

// חלון שאלה במקום alert/confirm/prompt.
// ask({title, text, ok})                    -> true / null
// ask({title, input:'ערך', type, label})    -> מחרוזת / null
// askForm({title, fields:[{key,label,type,value,placeholder}], validate}) -> {key:value} / null
export function askForm({ title, text = '', fields = [], ok = 'אישור', validate = null }){
  return new Promise(res => {
    $('m-title').textContent = title; $('m-text').textContent = text; $('m-ok').textContent = ok; $('m-err').textContent = '';
    const box = $('m-fields'); box.innerHTML = '';
    const inputs = fields.map(f => {
      const inp = el('input', { type: f.type === 'pin' ? 'password' : (f.type || 'text'), maxlength: String(f.max || 20), placeholder: f.placeholder || '', autocomplete: 'off' });
      if (f.type === 'pin' || f.type === 'number'){ inp.setAttribute('inputmode', 'numeric'); }
      if (f.type === 'pin') inp.style.cssText = 'text-align:center;letter-spacing:.4em;font-size:1.6em';
      if (f.type === 'number') inp.type = 'text';
      inp.value = f.value ?? '';
      box.append(f.label ? el('label', {}, f.label) : '', inp);
      return inp;
    });
    $('modal').hidden = false; if (inputs[0]) setTimeout(() => inputs[0].focus(), 50);
    const done = v => { $('modal').hidden = true; $('m-ok').onclick = $('m-cancel').onclick = null; inputs.forEach(i => i.onkeydown = null); res(v); };
    const submit = async () => {
      const v = Object.fromEntries(fields.map((f, i) => [f.key, inputs[i].value.trim()]));
      if (validate){
        $('m-ok').disabled = true;
        const err = await validate(v);
        $('m-ok').disabled = false;
        if (err){ $('m-err').textContent = err; inputs[0]?.select(); return; }
      }
      done(v);
    };
    $('m-ok').onclick = submit;
    $('m-cancel').onclick = () => done(null);
    inputs.forEach(i => i.onkeydown = e => { if (e.key === 'Enter') submit(); });
  });
}
export async function ask({ title, text = '', input = null, ok = 'אישור', type, label, validate }){
  if (input === null) return askForm({ title, text, ok });
  const v = await askForm({ title, text, ok, fields: [{ key: 'v', value: input, type, label }], validate: validate ? x => validate(x.v) : null });
  return v ? v.v : null;
}

export function el(tag, props = {}, ...kids){
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)){
    if (v === null || v === undefined || v === false) continue;
    if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e[k] = v;
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== undefined && k !== false));
  return e;
}
