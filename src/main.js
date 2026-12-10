// נקודת הכניסה: כניסה, אורחים, משפחה ועולם
import './styles.css';
import { $, COLORS, MAXP, clean, show, el } from './core/ui.js';
import { store } from './core/store.js';
import { beep } from './core/fx.js';
import { Cloud } from './cloud.js';
import { World } from './world.js';

// ---------- לוח הנקודות מופיע רק במסכי משחק ----------
document.addEventListener('screen', e => {
  $('scorebar').classList.toggle('on', e.detail.game);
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
$('btn-google').onclick = () => { beep(700); Cloud.signIn(); };
Cloud.init({
  signedOut: () => show('s-login'),
  play: players => World.open(players, { cloud: true, onBack: () => { Cloud.showFamily(); Cloud.load(); } }),
  updated: () => World.refresh()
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
