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
  // מטבעות עפים למעלה
  const n = Math.min(14, 4 + Object.values(coins).reduce((a, b) => a + b, 0));
  for (let i = 0; i < n; i++){
    const c = el('span', { class: 'coinfly', style: { left: (35 + Math.random() * 30) + '%', animationDelay: (i * 60) + 'ms' } }, '🪙');
    c.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    document.body.appendChild(c); setTimeout(() => c.remove(), 1800 + i * 60);
  }
  [880, 1100, 1320].forEach((f, i) => setTimeout(() => beep(f, .08, 'triangle', .08), i * 90));
  setTimeout(() => box.classList.add('out'), tasks.length ? 4200 : 2600);
  setTimeout(() => box.remove(), tasks.length ? 4800 : 3200);
}
