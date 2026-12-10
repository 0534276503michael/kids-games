// צלילים וקונפטי, משותפים לכל המשחקים
let ac = null;
let muted = (() => { try{ return localStorage.getItem('kgMute') === '1'; }catch(e){ return false; } })();
export const isMuted = () => muted;
export function setMuted(v){ muted = !!v; try{ localStorage.setItem('kgMute', muted ? '1' : '0'); }catch(e){} }
export function beep(f, d = 0.08, type = 'square', vol = 0.06){
  if (muted) return;
  try{
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  }catch(e){}
}
export function fanfare(){ [523,659,784,1047].forEach((f,i) => setTimeout(() => beep(f, .18, 'triangle', .1), i*130)); }
export function sadSound(){ [400,330,260].forEach((f,i) => setTimeout(() => beep(f, .25, 'sawtooth', .06), i*200)); }
export function confetti(){
  const cols = ['#ffcc33','#ff6b6b','#4dd0e1','#81c784','#ba68c8'];
  for (let i = 0; i < 90; i++){
    const d = document.createElement('div'); d.className = 'confetti';
    d.style.left = Math.random()*100 + 'vw'; d.style.background = cols[i % cols.length];
    d.style.animationDuration = (2 + Math.random()*2) + 's'; d.style.animationDelay = Math.random()*.6 + 's';
    document.body.appendChild(d); setTimeout(() => d.remove(), 5000);
  }
}
