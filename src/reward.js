// חגיגה כשמטבעות נכנסים לארנק או כשמשימה הושלמה
import { el } from './core/ui.js';
import { beep } from './core/fx.js';
import { Cloud } from './cloud.js';
import { taskText } from './tasks.js';

export function showReward({ coins = {}, tasks = [] }){
  const lines = [];
  tasks.forEach(t => { const k = Cloud.kid(t.kid_id); lines.push(`📋 ${k ? k.name + ': ' : ''}משימה הושלמה! ${t.note || taskText(t)}` + (t.reward ? ` · +${t.reward} 🪙` : '')); });
  Object.entries(coins).forEach(([id, n]) => { const k = Cloud.kid(id); if (k) lines.push(`🪙 +${n} ${n === 1 ? 'מטבע' : 'מטבעות'} ל${k.name}!`); });
  if (!lines.length) return;
  const box = el('div', { class: 'reward' + (tasks.length ? ' big' : '') }, ...lines.map(l => el('div', {}, l)));
  document.body.appendChild(box);
  // מטבעות עפים אל המונה
  const total = Object.values(coins).reduce((a, b) => a + b, 0);
  if (total > 0) flyCoins(total);
  [880, 1100, 1320].forEach((f, i) => setTimeout(() => beep(f, .08, 'triangle', .08), i * 90));
  setTimeout(() => box.classList.add('out'), tasks.length ? 4200 : 2600);
  setTimeout(() => box.remove(), tasks.length ? 4800 : 3200);
}

// מטבעות קופצים מאמצע המסך ועפים בקשת אל מונה המטבעות שעל המסך, עם שובל של כוכבים. המונה קופץ כשהם מגיעים
const TARGETS = ['#ct-coins', '#pl-coins', '#shop-coins', '#kid-stats .coin', '.coin'];
function coinTarget(){
  for (const q of TARGETS){ for (const e of document.querySelectorAll(q)){ const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && e.offsetParent !== null && r.bottom > 0 && r.top < innerHeight) return e; } }
  return null;
}
export function flyCoins(amount, from){
  const tgt = coinTarget(), tr = tgt?.getBoundingClientRect();
  const tx = tr ? tr.left + Math.min(28, tr.width / 2) : innerWidth - 60, ty = tr ? tr.top + tr.height / 2 : 30;
  const sx = from?.x ?? innerWidth / 2, sy = from?.y ?? innerHeight * .55;
  const n = Math.max(5, Math.min(18, 4 + Math.round(Math.sqrt(amount) * 1.5)));
  const label = el('div', { class: 'coin-plus' }, `+${amount} 🪙`); label.style.left = sx + 'px'; label.style.top = sy + 'px'; document.body.appendChild(label); setTimeout(() => label.remove(), 1600);
  for (let i = 0; i < n; i++){
    const c = el('span', { class: 'coin-fly' }, '🪙'); document.body.appendChild(c);
    const bx = sx + (Math.random() - .5) * 180, by = sy + (Math.random() - .5) * 120, mx = (bx + tx) / 2 + (Math.random() - .5) * 120, my = Math.min(by, ty) - 80 - Math.random() * 90;
    const delay = 120 + i * 70, dur = 950 + Math.random() * 250;
    c.animate([
      { transform: `translate(${sx}px,${sy}px) scale(.2) rotate(0deg)`, opacity: 0 },
      { transform: `translate(${bx}px,${by}px) scale(1.25) rotate(90deg)`, opacity: 1, offset: .22 },
      { transform: `translate(${mx}px,${my}px) scale(1) rotate(260deg)`, offset: .6 },
      { transform: `translate(${tx}px,${ty}px) scale(.55) rotate(400deg)`, opacity: .9 }
    ], { duration: dur, delay, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'both' });
    // שובל של כוכבים
    for (let k = 1; k <= 4; k++){
      const u = .2 + k * .17, ix = u < .6 ? bx + (mx - bx) * ((u - .22) / .38) : mx + (tx - mx) * ((u - .6) / .4), iy = u < .6 ? by + (my - by) * ((u - .22) / .38) : my + (ty - my) * ((u - .6) / .4);
      const st = el('span', { class: 'coin-star' }, ['✨', '⭐', '✦'][k % 3]); document.body.appendChild(st);
      st.animate([{ transform: `translate(${ix}px,${iy}px) scale(0)`, opacity: 0 }, { transform: `translate(${ix + (Math.random() - .5) * 30}px,${iy + (Math.random() - .5) * 30}px) scale(1.1) rotate(90deg)`, opacity: 1, offset: .3 }, { transform: `translate(${ix}px,${iy + 20}px) scale(0) rotate(180deg)`, opacity: 0 }],
        { duration: 650, delay: delay + dur * u, fill: 'both' });
      setTimeout(() => st.remove(), delay + dur * u + 700);
    }
    setTimeout(() => { c.remove(); if (tgt){ tgt.classList.remove('coin-pop'); void tgt.offsetWidth; tgt.classList.add('coin-pop'); } beep(1500 + (i % 4) * 120, .035, 'triangle', .05); }, delay + dur);
  }
  // נצנוץ גדול במונה בסוף
  setTimeout(() => { for (let k = 0; k < 8; k++){ const st = el('span', { class: 'coin-star' }, '✨'); document.body.appendChild(st); const a = k / 8 * Math.PI * 2;
    st.animate([{ transform: `translate(${tx}px,${ty}px) scale(.3)`, opacity: 1 }, { transform: `translate(${tx + Math.cos(a) * 46}px,${ty + Math.sin(a) * 46}px) scale(1.2) rotate(180deg)`, opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'both' }); setTimeout(() => st.remove(), 750); } }, 120 + n * 70 + 1100);
}
