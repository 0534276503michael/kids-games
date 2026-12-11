// הדמות של ילד: רקע, פרצוף בצבע שלו, כובע וחיית מחמד מהחנות
import { el } from './core/ui.js';

export function avatar(kid, items = [], size = 96, { lock = false } = {}){
  const av = kid.avatar || {};
  const it = id => items.find(x => x.id === id);
  const bg = it(av.bg)?.style || `radial-gradient(circle at 50% 30%, ${kid.color}66, #1e2a4a 75%)`;
  // הדמות עומדת לבד על הרקע; הצבע של הילד הוא מסגרת דקה
  const face = el('div', { class: 'av-face', style: { fontSize: size * .5 + 'px' } }, av.base || '🙂');
  return el('div', { class: 'avatar', style: { width: size + 'px', height: size + 'px', background: bg, boxShadow: `0 0 0 ${Math.max(2, Math.round(size / 32))}px ${kid.color}, 0 5px 0 ${Math.max(2, Math.round(size / 32)) + 2}px #0005` } },
    face,
    it(av.hat) ? el('span', { class: 'av-hat', style: { fontSize: size * .38 + 'px' } }, it(av.hat).icon) : null,
    it(av.pet) ? el('span', { class: 'av-pet', style: { fontSize: size * .34 + 'px' } }, it(av.pet).icon) : null,
    lock ? el('span', { class: 'av-lock' }, '🔒') : null);
}
