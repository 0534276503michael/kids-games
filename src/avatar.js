// הדמות של ילד בתמונה קטנה (בית, הורים, כניסת ילד): דיוקן תלת-ממד שנוצר פעם אחת ונשמר בזיכרון.
// מנוע התלת-ממד נטען רק כשצריך. במכשיר בלי WebGL: פרצוף אימוג׳י כמו פעם.
import { el } from './core/ui.js';
import { lookOf, wornOf } from './avatar3d/look.js';

let engine = null, gl = null;
export function avatarEngine(){
  if (!engine) engine = import('./avatar3d/view.js').then(m => { gl = m.webglOK(); return m; });
  return engine;
}
export const has3d = () => gl !== false;

export function avatar(kid, items = [], size = 96, { lock = false } = {}){
  const it = id => items.find(x => x.id === id);
  const worn = wornOf(kid);
  const bg = it(worn.bg)?.style || `radial-gradient(circle at 50% 30%, ${kid.color}66, #1e2a4a 75%)`;
  const ring = Math.max(2, Math.round(size / 32));
  const face = el('div', { class: 'av-face', style: { fontSize: size * .5 + 'px' } }, kid.avatar?.base || '🙂');
  const box = el('div', { class: 'avatar', style: { width: size + 'px', height: size + 'px', background: bg,
      boxShadow: `0 0 0 ${ring}px ${kid.color}, 0 5px 0 ${ring + 2}px #0005` } },
    face,
    it(worn.pet) ? el('span', { class: 'av-pet', style: { fontSize: size * .3 + 'px' } }, it(worn.pet).icon) : null,
    lock ? el('span', { class: 'av-lock' }, '🔒') : null);
  // דיוקן תלת-ממד (בלי חיית המחמד והרקע, שמוצגים בנפרד)
  avatarEngine().then(m => {
    if (!gl) return;
    const { pet, bg: _bg, ...w } = worn;
    try{
      const img = el('img', { class: 'av3d', alt: kid.name || '', src: m.snapshot(lookOf(kid), w, items, false) });
      face.replaceWith(img);
    }catch(e){}
  });
  return box;
}

// תצוגה חיה גדולה (אזור אישי, חנות, בניית דמות). מחזיר פונקציה לעדכון.
const stages = new WeakMap();
export function avatarStage(host, kid, items = [], override = null, turn = null){
  const look = override?.look || lookOf(kid), worn = override?.worn || wornOf(kid);
  const bg = items.find(x => x.id === worn.bg)?.style || `radial-gradient(circle at 50% 35%, ${kid.color}55, #1e2a4a 78%), #1e2a4a`;
  host.style.background = bg;
  const live = stages.get(host);
  if (live){ live.update(look, worn); if (turn !== null) live.turn(turn); return; }
  avatarEngine().then(m => {
    if (stages.get(host)) return stages.get(host).update(look, worn);
    if (!gl){ host.replaceChildren(avatar(kid, items, 160)); return; }
    const s = m.mountAvatar(host, look, worn, items); stages.set(host, s); if (turn !== null) s.turn(turn);
  });
}
