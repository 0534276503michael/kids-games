// נקודת הכניסה: מחברת בין הכניסה, משחק בלי חשבון, חשבון משפחה והעולם
import './styles.css';
import { $, COLORS, MAXP, clean, show, el, bindBack } from './core/ui.js';
import { store } from './core/store.js';
import { beep, isMuted, setMuted } from './core/fx.js';
import { Cloud } from './cloud.js';
import { World } from './world.js';
import { FamilyUI } from './family-ui.js';
import { DevUI } from './dev-ui.js';
import { AppSettings } from './app-settings.js';
import { showReward } from './reward.js';
import { startEmoji3d } from './core/emoji3d.js';

// אייקוני תלת-ממד במקום אימוג׳י, בכל הדף
startEmoji3d();

// ---------- לוח הנקודות מופיע רק במסכי משחק ----------
document.addEventListener('screen', e => {
  // לוח הנקודות רק כשמשחקים כמה ילדים; לבד הנקודות מופיעות במסך הסיום
  $('scorebar').classList.toggle('on', e.detail.game && World.players.length > 1);
  $('mute').hidden = e.detail.id === 'sk-play';   // בכבישי החלל הכפתור מפריע לשליטה
  if (e.detail.game) World.scorebar();
});

// ---------- משחק בלי חשבון ----------
let names = store.get('kgGuestNames', null) || store.get('mazeBattle', {})?.names || ['', ''];
if (!Array.isArray(names) || !names.length) names = ['', ''];
names = names.slice(0, MAXP).map(String);

function renderPList(){
  const box = $('plist'); box.innerHTML = '';
  names.forEach((n, i) => {
    const inp = el('input', { type: 'text', maxlength: '14', placeholder: 'ילד ' + (i + 1) });
    inp.value = n; inp.oninput = () => names[i] = inp.value;
    box.appendChild(el('div', { class: 'prow' },
      el('span', { class: 'dot', style: { background: COLORS[i] } }), inp,
      names.length > 1 ? el('button', { class: 'ghost xbtn', 'aria-label': 'הסרה', onclick: () => { names.splice(i, 1); beep(300); renderPList(); } }, '✖') : null));
  });
  $('btn-add').style.display = names.length >= MAXP ? 'none' : '';
}
$('btn-guest').onclick = () => { beep(700); renderPList(); show('s-guest'); };
$('btn-guest-back').onclick = () => show('s-login');
$('btn-add').onclick = () => { if (names.length < MAXP){ names.push(''); beep(700); renderPList(); } };
$('btn-guest-go').onclick = () => {
  names = names.map(clean); store.set('kgGuestNames', names); beep(700);
  const players = names.map((n, i) => ({ name: n || 'ילד ' + (i + 1), color: COLORS[i], score: 0, total: 0 }));
  World.open(players, { cloud: false, onBack: () => { renderPList(); show('s-guest'); } });
};

// ---------- חשבון משפחה ----------
$('btn-google').onclick = async () => { beep(700); const err = await Cloud.signIn(); if (err) $('login-note').textContent = 'ההתחברות לא הצליחה: ' + err; };
bindBack();
FamilyUI.bind();
DevUI.bind();
AppSettings.onChange(() => World.refresh());
AppSettings.renderBanner();
const start = Cloud.init({
  ready: fresh => FamilyUI.ready(fresh),
  noFamily: () => show('s-newfamily'),
  updated: () => FamilyUI.refresh(),
  reward: r => showReward(r),
  signedOut: reason => {
    if (reason === 'start'){ if ($('s-loading').classList.contains('active')) show('s-login'); return; }
    $('login-note').textContent = reason === 'kidRemoved' ? 'ההורים שינו את הסיסמה. היכנסו שוב עם קוד המשפחה והסיסמה החדשה.' : '';
    show('s-login');
  },
  offline: () => { $('login-note').textContent = 'אין חיבור לאינטרנט כרגע. אפשר לשחק בלי חשבון.'; if ($('s-loading').classList.contains('active')) show('s-login'); }
});
// מחובר כבר במכשיר הזה: נכנסים מיד. אין חיבור שמור: מסך הכניסה. אחרת מסך טעינה קצר
if (start === 'ready') FamilyUI.ready(false);
else if (start === 'none' || !start) show('s-login');
else setTimeout(() => { if ($('s-loading').classList.contains('active')) show('s-login'); }, 10000);

// ---------- השתקת צלילים ----------
const muteIcon = () => { $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').title = isMuted() ? 'הצלילים כבויים' : 'הצלילים פועלים'; };
$('mute').onclick = () => { setMuted(!isMuted()); muteIcon();
 beep(700); };
muteIcon();
// מסך מלא במחשב: כפתור ⛶ ליד הצלילים (כל האפליקציה), ו-F בעולם ובעיר (התמונה על כל המסך)
const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const fsIcon = () => { $('fsbtn').textContent = fsOn() ? '🗗' : '⛶'; $('fsbtn').title = fsOn() ? 'יציאה ממסך מלא' : 'מסך מלא'; };
$('fsbtn').onclick = async () => {
  beep(650);
  if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else { const r = document.documentElement; try{ await (r.requestFullscreen || r.webkitRequestFullscreen).call(r); }catch(e){} }
};
document.addEventListener('fullscreenchange', fsIcon); document.addEventListener('webkitfullscreenchange', fsIcon);
window.addEventListener('keydown', e => {
  if (e.key?.toLowerCase() !== 'f' && e.key !== 'כ' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || !$('modal').hidden) return;
  const btn = ['s-city', 's-place'].includes(document.querySelector('.screen.active')?.id) && document.querySelector('.screen.active .pl-full');
  if (btn){ e.preventDefault(); btn.click(); }
});

// ---------- התקנה למסך הבית ----------
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('btn-install').style.display = $('btn-install2').style.display = ''; });
async function install(){
  if (!installEvt) return;
  installEvt.prompt(); await installEvt.userChoice; installEvt = null;
  $('btn-install').style.display = $('btn-install2').style.display = 'none';
}
$('btn-install').onclick = $('btn-install2').onclick = install;
const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone) $('ios-hint').style.display = '';
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
