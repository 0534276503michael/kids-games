// לובי העולם: מי משחק, כמה נקודות ומטבעות יש לכל אחד, ואילו משחקים אפשר לפתוח.
// כאן גם נמצא ה"חוזה" בין העולם למשחקים (ctx). ראו docs/ARCHITECTURE.md
import { $, show, el, setGameExit, MAXP } from './core/ui.js';
import { store } from './core/store.js';
import { beep } from './core/fx.js';
import { Cloud } from './cloud.js';
import { GAMES } from './games/registry.js';
import { AppSettings } from './app-settings.js';
import { PlayTime, showTimeout } from './playtime.js';
import { say, hebrewVoice } from './core/speech.js';

export const World = {
  players: [], cloud: false, game: null, unmount: null,
  onBack: null, backLabel: null,
  onAdd: null,          // "להוסיף ילד": מחזיר לבחירת ילדים עם מי שכבר משחק (נקבע ב-FamilyUI)

  open(players, { cloud, onBack, backLabel = null }){
    this.returnTo = null; this.players = players; this.cloud = cloud; this.onBack = onBack; this.backLabel = backLabel;
    this.render(); show('s-world');
  },
  refresh(){ if ($('s-world').classList.contains('active')) this.render(); },

  render(){
    const party = $('party'); party.innerHTML = '';
    this.players.forEach(p => {
      const kid = this.cloud && p.id ? Cloud.kid(p.id) : null;
      const stars = kid ? kid.total : p.total || 0;
      party.appendChild(el('div', { class: 'member' },
        el('span', { class: 'av', style: { background: p.color } }),
        el('span', {}, p.name),
        el('span', {}, `⭐ ${stars}`),
        kid ? el('span', { class: 'coin' }, `🪙 ${kid.coins || 0}`) : null));
    });
    const box = $('games'); box.innerHTML = '';
    // כמה ילדים ביחד: רק משחקים שבנויים לתורות / קרב
    const group = this.players.length > 1;
    const talk = !!hebrewVoice();
    GAMES.filter(g => !g.soon && (!AppSettings.isDisabled(g.id) || Cloud.isAdmin) && (!group || g.multi)).forEach(g => {
      const off = AppSettings.isDisabled(g.id);
      const tooFew = !g.soon && this.players.length < (g.minPlayers || 1);
      // משימות פתוחות של מי שמשחק עכשיו, במשחק הזה
      const open = this.cloud && !g.soon ? Cloud.tasks.filter(t => !t.done && (t.game === g.id || t.game === 'any') && this.players.some(p => p.id === t.kid_id)) : [];
      box.appendChild(el('button', { class: 'game' + (g.soon ? ' soon' : ''), onclick: () => this.launch(g), ...(g.soon ? { 'aria-disabled': 'true' } : {}) },
        // 🔊 מקריא את שם המשחק וההסבר, לילדים שעוד לא קוראים
        talk ? el('span', { class: 'speak', role: 'button', 'aria-label': 'הקראה', onclick: e => { e.stopPropagation(); say(`${g.title}. ${g.desc}`); } }, '🔊') : null,
        el('div', { class: 'gi' }, g.icon),
        el('div', { class: 'gt' }, g.title),
        el('div', { class: 'gd' }, g.desc),
        open.length ? el('span', { class: 'tag task-tag' }, `📋 ${open.length > 1 ? open.length + ' משימות' : 'משימה'}`) : null,
        g.soon ? el('span', { class: 'tag' }, 'בקרוב') : off ? el('span', { class: 'tag' }, '🔒 כבוי למשתמשים') : tooFew ? el('span', { class: 'tag' }, `צריך ${g.minPlayers} ילדים`) : null));
    });
    // משחקים שעוד לא קיימים: שורה קטנה בסוף
    const soon = group ? [] : GAMES.filter(g => g.soon);
    $('games-soon').replaceChildren(...(soon.length ? [el('span', {}, '🔜 בקרוב: '), ...soon.map(g => el('span', { class: 'soon-pill' }, `${g.icon} ${g.title}`))] : []));
    $('world-note').textContent = (group ? `🎮 משחק משותף של ${this.players.length} ילדים: מוצגים רק משחקים לכמה ילדים. ` : '') + (this.cloud ? 'כל 10 נקודות = מטבע 🪙 (עד 100 מטבעות ביום בכל משחק)' : 'במשחק בלי חשבון המטבעות לא נשמרים. התחברו עם Google כדי לצבור אותם.');
    $('btn-world-back').textContent = this.backLabel || (this.cloud ? '🏠 מי משחק' : '🚪 יציאה');
    // משחק משותף: במכשיר המשפחתי אפשר לצרף עוד אחים
    const canAdd = this.cloud && !Cloud.isKidDevice && this.onAdd && this.players.length < MAXP && Cloud.kids.length > this.players.length;
    $('btn-world-add').hidden = !canAdd;
    $('btn-world-add').onclick = () => { beep(600); this.onAdd(this.players.map(p => p.id)); };
    $('btn-world-back').onclick = () => { beep(500); this.onBack?.(); };
  },

  // משחק לילד אחד מתוך העיר: בסיום חוזרים לעיר
  async playSolo(kid, gameId, onDone){
    const g = GAMES.find(x => x.id === gameId);
    if (!g || g.soon || (AppSettings.isDisabled(g.id) && !Cloud.isAdmin)) return false;
    this.players = [{ id: kid.id, name: kid.name, color: kid.color, score: 0 }]; this.cloud = true; this.returnTo = onDone;
    await this.launch(g); return true;
  },
  backTo(){ if (this.returnTo){ const r = this.returnTo; this.returnTo = null; r(); } else { this.render(); show('s-world'); } },
  async launch(g){
    if (g.soon){ beep(300, .08); return; }
    if (this.players.length < (g.minPlayers || 1)){ beep(150, .1, 'sawtooth'); return; }
    if (this.players.length > 1 && !g.multi){ beep(150, .1, 'sawtooth'); return; }
    beep(700);
    const ids = this.cloud ? this.players.map(p => p.id).filter(Boolean) : [];
    const stop = ids.length ? await PlayTime.blocked(ids) : null;
    if (stop) return showTimeout(stop.kid, stop.status, () => this.backTo());
    const mod = await g.load();
    this.game = g;
    this.players.forEach(p => p.score = 0);
    const root = $('game-root'); root.innerHTML = '';
    this.unmount = mod.mount(root, this.ctx(g));
    root.querySelectorAll('[data-exit]').forEach(b => b.onclick = () => { beep(500); this.exit(); });
    setGameExit(() => this.exit());
    // נגמר הזמן באמצע משחק: סוגרים את המשחק ומראים למה
    if (ids.length) PlayTime.start(ids, (kid, st) => { this.close(); showTimeout(kid, st, () => this.backTo()); });
  },

  ctx(g){
    const W = this;
    return {
      players: W.players,
      cloud: W.cloud,
      // "הילד i הרוויח נקודות": מעדכנים את הלוח ושולחים לשרת, שמחשב את המטבעות
      award(i, points, meta = {}){
        const p = W.players[i]; if (!p) return;
        p.score += points; p.total = (p.total || 0) + points;
        W.scorebar();
        if (W.cloud && p.id) Cloud.record({
          kid_id: p.id, game: g.id, mode: meta.mode || 'play', points, best_key: meta.key ?? null,
          maze_size: meta.size ?? null, level: meta.level ?? null,
          solved: meta.solved ?? null, seconds_left: meta.left ?? null, steps: meta.steps ?? null
        });
      },
      best(i, key){
        const p = W.players[i];
        if (W.cloud && p.id) return Cloud.best(p.id, g.id === 'maze' ? key : `${g.id}:${key}`);
        return +store.get(g.id === 'maze' ? 'mazeBest_' + key : `kgBest_${g.id}_${key}`, 0) || 0;
      },
      setBest(i, key, v){
        const p = W.players[i];
        if (W.cloud && p.id) Cloud.setBest(p.id, g.id === 'maze' ? key : `${g.id}:${key}`, v);
        else store.set(g.id === 'maze' ? 'mazeBest_' + key : `kgBest_${g.id}_${key}`, v);
      },
      scorebar: () => W.scorebar(),
      exit: () => W.exit()
    };
  },

  close(){
    PlayTime.stop();
    try{ this.unmount?.(); }catch(e){}
    this.unmount = null; this.game = null;
    $('game-root').innerHTML = '';
    if (this.cloud) Cloud.load();
  },
  exit(){ this.close(); this.backTo(); },

  scorebar(){
    const bar = $('scorebar'); bar.innerHTML = '';
    this.players.forEach(p => bar.appendChild(el('div', { class: 'chip', style: { background: p.color } },
      el('span', {}, p.name), el('span', {}, p.score + ' ⭐'))));
  }
};
