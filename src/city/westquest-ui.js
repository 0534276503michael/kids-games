// המערב הפרוע: המשימות בעיירה (הצד של המסך). השרת זוכר מתי התחיל הניסיון ונותן את הפרס פעם אחת (west_get / west_start / west_claim).
import { $, ask } from '../core/ui.js';
import { beep, fanfare } from '../core/fx.js';
import { Cloud } from '../cloud.js';
import { flyCoins } from '../reward.js';
import { TX as TRAIL_X } from './trail.js';
import { CHASE_SECS } from './westquest.js';

const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function westGoals(w){
  return w?.m?.[1]?.done_at ? [] : ['להגיע למשרד הרישום 🏛️ לפני שהרוכבים תופסים אתכם. איפה הוא? צריך לחפש בעיירה'];
}
export function westDoneItems(w){
  return w?.m?.[1]?.done_at ? [{ icon: '📜', name: 'תעודת תושב של המערב הפרוע', info: 'תעודת תושב רשמית מהמשרד של העיירה 🏛️\nעכשיו אתם תושבים של המערב הפרוע, ואף אחד לא רודף אחריכם 🤠', done: true }] : [];
}

export const WestUI = {
  westLoad(kidId){
    this.west = this.west?.kid === kidId ? this.west : { kid: kidId, m: {} };
    return Cloud.westGet({ id: kidId }).then(d => { this.west = { kid: kidId, m: d?.m || {} }; this.scene?.westDone?.(this.wd(1)); });
  },
  wd(i){ return !!this.west?.m?.[i]?.done_at; },
  // נכנסו לעיירה על הסוס: מי שעוד לא נרשם, נרדף
  westArrive(){
    if (this.wd(1) || this.world !== 'west') return;
    const sc = this.scene;
    setTimeout(async () => {
      if (this.scene !== sc || this.inside) return;
      beep(300, .2, 'square'); setTimeout(() => beep(240, .3, 'square'), 220);
      await ask({ title: '🤠 עצרו, זרים!', text: 'במערב הפרוע לא אוהבים זרים! 😠\nהרוכבים של העיירה כבר יצאו לתפוס אתכם.\n\nמהרו להירשם במשרד הרישום 🏛️ לפני שתופסים אתכם!\nהמשרד נפתח רק בעוד 7 דקות, ואף אחד לא אומר איפה הוא. חפשו אותו תוך כדי בריחה.\n\n' + (this.joyOn ? '🐎 הכפתור הצהוב: הסוס קופץ מעל ערימות שחת' : '🐎 רווח: הסוס קופץ מעל ערימות שחת'), ok: '🐎 לברוח!' });
      if (this.scene !== sc || this.inside || this.wd(1)) return;
      this.scene.westStart?.(); Cloud.westStart(this.me, 1);
      const m = this.west.m[1] = this.west.m[1] || {}; m.started_at = new Date().toISOString();
    }, 1200);
  },
  westClosed(){ if (this.world !== 'west' || this.wd(1)) return false; beep(200, .12, 'square'); this.msg('🔒 סגור. קודם צריך להירשם במשרד הרישום 🏛️'); return true; },
  westEv(k, info){
    const chip = $('ct-hwy');
    if (k === 'tick'){ const el = CHASE_SECS - info.left, p = Math.round(100 * Math.min(1, el / CHASE_SECS)); chip.hidden = false;
      chip.innerHTML = `${info.opened ? '🏛️ פתוח!' : '⏱️ ' + mmss(info.left)} · ${'🐎'.repeat(info.n)}<i style="--p:${p}%"></i>`; return; }
    if (k === 'join'){ beep(1400, .12); setTimeout(() => beep(1800, .18), 140); if (info.n > 2) this.msg('🤠 עוד רוכב הצטרף למרדף!'); return; }
    if (k === 'open'){ fanfare(); this.msg('📢 משרד הרישום נפתח! מהרו להגיע אליו 🏛️'); return; }
    if (k === 'closed'){ beep(220, .15, 'square'); this.msg(`🔒 משרד הרישום עוד סגור. נפתח בעוד ${mmss(info.left)}. המשיכו לברוח!`); return; }
    if (k === 'noescape'){ beep(220, .15, 'square'); this.msg('🤠 אין לאן לברוח! צריך להגיע למשרד הרישום 🏛️'); return; }
    if (k === 'caught'){
      beep(150, .4, 'sawtooth'); setTimeout(() => beep(100, .5, 'square'), 200); chip.hidden = true;
      this.msg(this.westWord ? '🤠 תפסו אתכם! חוזרים לתחילת המרדף...' : '🤠 תפסו אתכם! חוזרים לתחילת השביל...');
      const E = this.scene?.E ?? 79.5;
      setTimeout(() => { if (this.world !== 'west' || this.inside) return;
        if (this.westWord) return this.westJump();
        this.trailState = { dir: 1, u: 1, horse: this.horseInfo() }; this.switchWorld('future', { x: TRAIL_X, z: -E - 1, ry: Math.PI }, null, false); }, 1800);
      return; }
    if (k === 'office') return this.westOffice();
  },
  async westOffice(){
    const chip = $('ct-hwy'); chip.hidden = true;
    const r = await Cloud.westClaim(this.me, 1);
    if (r?.error){ this.msg(r.error); this.scene?.westStop?.(); return; }
    const m = this.west.m[1] = this.west.m[1] || {}; m.done_at = m.done_at || new Date().toISOString();
    this.scene?.westDone?.(true); this.scene?.westStop?.();
    fanfare(); setTimeout(fanfare, 700);
    const paid = r?.paid ?? 0;
    setTimeout(() => { this.render(); if (paid > 0) flyCoins(paid); this.msg(paid > 0 ? `🏛️ נרשמתם! 🪙 +${paid} מטבעות` : '🏛️ נרשמתם!'); this.questChip?.(); }, 900);
    setTimeout(() => ask({ title: '🏛️ משרד הרישום', text: 'הפקיד מחתים את הטופס בבום! 📜\n\n"ברוכים הבאים לעיירה! מעכשיו אתם תושבים של המערב הפרוע. אף אחד כבר לא ירדוף אחריכם 🤠"\n\n📜 קיבלתם תעודת תושב (היא בתיק)\n🪙 500 מטבעות\n\nעכשיו כל הבניינים בעיירה פתוחים לכם.', ok: '🤠 יאהו!' }), 2400);
  }
};
