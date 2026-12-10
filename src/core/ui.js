// כלים משותפים לכל המסכים והמשחקים
export const $ = id => document.getElementById(id);
export const COLORS = ['#ff6b6b','#4dd0e1','#66bb6a','#ffa726','#ab47bc','#ec407a','#5c6bc0','#26a69a','#d4e157','#8d6e63'];
export const MAXP = 6;

// שמות מגיעים מהמשתמש: מנקים תווים שיכולים לשבור HTML
export const clean = n => String(n || '').replace(/[<>&"']/g, '').trim().slice(0, 14);
export const mins = s => s < 60 ? `${s} שניות` : s === 60 ? 'דקה' : `${s / 60} דקות`;

// מסך במשחק מסומן במחלקה game, ואז מופיע לוח הנקודות למעלה
export function show(id){
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  const el = $(id);
  document.dispatchEvent(new CustomEvent('screen', { detail: { id, game: !!el && el.classList.contains('game') } }));
  window.scrollTo(0, 0);
}

// חלון שאלה במקום alert/confirm/prompt
export function ask({ title, text = '', input = null, ok = 'אישור' }){
  return new Promise(res => {
    $('m-title').textContent = title; $('m-text').textContent = text; $('m-ok').textContent = ok;
    const inp = $('m-input'); inp.style.display = input === null ? 'none' : ''; inp.value = input || '';
    $('modal').hidden = false; if (input !== null) setTimeout(() => inp.focus(), 50);
    const done = v => { $('modal').hidden = true; $('m-ok').onclick = $('m-cancel').onclick = inp.onkeydown = null; res(v); };
    $('m-ok').onclick = () => done(input === null ? true : inp.value);
    $('m-cancel').onclick = () => done(null);
    inp.onkeydown = e => { if (e.key === 'Enter') done(inp.value); };
  });
}

export function el(tag, props = {}, ...kids){
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)){
    if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e[k] = v;
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== undefined && k !== false));
  return e;
}
