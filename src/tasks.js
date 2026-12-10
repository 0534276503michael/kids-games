// משימות שההורים נותנים: איך מציגים אותן (התוכן והבדיקה נמצאים בשרת)
import { el } from './core/ui.js';
import { GAMES } from './games/registry.js';

export const gameName = id => id === 'any' ? '🎮 כל משחק' : (g => g ? `${g.icon} ${g.title}` : id)(GAMES.find(g => g.id === id));
export const taskGames = () => [['any', '🎮 כל משחק'], ...GAMES.filter(g => !g.soon).map(g => [g.id, `${g.icon} ${g.title}`])];

export function taskText(t){
  const what = t.goal === 'plays'
    ? (t.target === 1 ? 'לשחק פעם אחת' : `לשחק ${t.target} פעמים`)
    : `לצבור ${t.target} נקודות`;
  return `${what} ב${t.game === 'any' ? 'משחק כלשהו' : gameName(t.game)}` + (t.repeat === 'daily' ? ' · כל יום' : '');
}

// כרטיס משימה עם פס התקדמות
export function taskCard(t, extra = null){
  const pct = Math.min(100, Math.round(100 * (t.progress || 0) / t.target));
  return el('div', { class: 'task' + (t.done ? ' done' : '') },
    el('div', { class: 'tk-top' },
      el('div', { class: 'tk-txt' }, (t.done ? '✅ ' : '📋 ') + (t.note ? t.note + ' · ' : '') + taskText(t)),
      t.reward ? el('span', { class: 'tk-rew' }, `🪙 ${t.reward}`) : null, extra),
    el('div', { class: 'tk-bar' }, el('i', { style: { width: (t.done ? 100 : pct) + '%' } })),
    el('div', { class: 'tk-sub' }, t.done ? (t.repeat === 'daily' ? 'הושלמה היום! מחר יש עוד אחת' : 'הושלמה! 🎉')
      : `${Math.min(t.progress || 0, t.target)} מתוך ${t.target}` + (t.goal === 'points' ? ' נקודות' : '')));
}
