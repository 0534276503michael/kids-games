// טקסטורות מצוירות (קנבס) לפנים של בניינים ובתים
import * as THREE from 'three';

export function rnd(seed){ let s = (seed * 9301 + 49297) % 233280 || 7; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

const texCache = {};
export function ctex(key, w, h, draw, rep = [1, 1]){
  const k = key + rep.join('x');
  if (texCache[k]) return texCache[k];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4;
  return texCache[k] = t;
}
export const marble = rep => ctex('marble', 256, 256, (x, w, h) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ x.fillStyle = (i + j) % 2 ? '#eceff1' : '#f7f7f5'; x.fillRect(i * 64, j * 64, 64, 64); }
  x.strokeStyle = 'rgba(120,130,140,.18)'; x.lineWidth = 1.5; for (let k = 0; k < 14; k++){ x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let s = 0; s < 6; s++){ px += (Math.random() - .5) * 60; py += Math.random() * 40; x.lineTo(px, py); } x.stroke(); }
  x.strokeStyle = '#cfd8dc'; x.lineWidth = 2; for (let i = 0; i <= 4; i++){ x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
}, rep);
export const parquet = (rep, tone = '#c8935a') => ctex('parquet' + tone, 256, 256, (x, w, h) => {
  const base = new THREE.Color(tone);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++){
    const col = base.clone().offsetHSL(0, 0, (Math.random() - .5) * .08); x.fillStyle = '#' + col.getHexString();
    const off = r % 2 ? 64 : 0; x.fillRect(((c * 128 + off) % 256), r * 32, 128, 32); if (off) x.fillRect(-64, r * 32, 128, 32);
    x.strokeStyle = 'rgba(60,30,10,.35)'; x.strokeRect(((c * 128 + off) % 256) + .5, r * 32 + .5, 127, 31);
  }
  x.globalAlpha = .08; for (let i = 0; i < 60; i++){ x.fillStyle = '#3e2723'; x.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 60, 1); }
}, rep);
export const carpet = (rep, col = '#8e3b46') => ctex('carpet' + col, 128, 128, (x, w, h) => {
  x.fillStyle = col; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++){ x.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},.06)`; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
  x.strokeStyle = 'rgba(255,215,130,.55)'; x.lineWidth = 4; x.strokeRect(6, -10, w - 12, h + 20);
}, rep);
export const tiles = (rep, a = '#ffffff', b = '#b3e5fc') => ctex('tiles' + a + b, 128, 128, (x, w, h) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * 32, j * 32, 32, 32); }
  x.strokeStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i <= 4; i++){ x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, h); x.moveTo(0, i * 32); x.lineTo(w, i * 32); x.stroke(); }
}, rep);
export const wallpaper = (col, pat) => ctex('wp' + col + pat, 128, 128, (x, w, h) => {
  x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.22)';
  if (pat === 'stripes') for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 12, h);
  else if (pat === 'dots') for (let i = 8; i < w; i += 32) for (let j = 8; j < h; j += 32){ x.beginPath(); x.arc(i, j, 5, 0, 7); x.fill(); x.beginPath(); x.arc(i + 16, j + 16, 3, 0, 7); x.fill(); }
  else if (pat === 'stars'){ x.font = '20px sans-serif'; for (let i = 0; i < 6; i++) x.fillText('★', Math.random() * w, Math.random() * h); }
}, [3, 2]);
export function artTex(seed){
  return ctex('art' + seed, 128, 96, (x, w, h) => {
    const r = rnd(seed * 13 + 5), pal = ['#ef5350', '#ffca28', '#42a5f5', '#66bb6a', '#ab47bc', '#ff7043', '#26c6da'];
    x.fillStyle = ['#fff8e1', '#e3f2fd', '#fce4ec', '#e8f5e9'][Math.floor(r() * 4)]; x.fillRect(0, 0, w, h);
    const kind = Math.floor(r() * 3);
    if (kind === 0){ x.fillStyle = '#81d4fa'; x.fillRect(0, 0, w, h * .6); x.fillStyle = '#ffeb3b'; x.beginPath(); x.arc(w * .75, h * .25, 12, 0, 7); x.fill(); x.fillStyle = '#66bb6a'; x.beginPath(); x.moveTo(0, h); x.lineTo(w * .35, h * .35); x.lineTo(w * .7, h); x.fill(); x.fillStyle = '#43a047'; x.beginPath(); x.moveTo(w * .4, h); x.lineTo(w * .75, h * .45); x.lineTo(w, h); x.fill(); }
    else if (kind === 1) for (let i = 0; i < 7; i++){ x.fillStyle = pal[Math.floor(r() * pal.length)]; x.beginPath(); x.arc(r() * w, r() * h, 8 + r() * 22, 0, 7); x.fill(); }
    else { x.font = '56px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['🐱', '🦄', '🚀', '🌈', '🐬', '🦁', '🌻', '🏰'][Math.floor(r() * 8)], w / 2, h / 2 + 4); }
  });
}
export function labelTex(text, bg = '#263238', fg = '#ffffff', w = 256, h = 96, font = 52){
  return ctex(['lbl', text, bg, fg, w, h, font].join('|'), w, h, (x, W, H) => {
    x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
    x.font = `bold ${font}px Rubik, Arial, "Apple Color Emoji","Segoe UI Emoji",sans-serif`;
    // טקסט ארוך: מקטינים כדי שייכנס כולו
    const fit = Math.min(1, (W - 24) / x.measureText(text).width); x.translate(W / 2, H / 2 + 3); x.scale(fit, fit); x.fillText(text, 0, 0);
  });
}
export const tmat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: o.r ?? .8, metalness: o.m ?? 0, color: o.color || '#ffffff', emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 1 });
// רצפה לפי סוג וצבע (מתוך FLOORS ב-style.js)
export function floorMat([, color, kind]){
  if (kind === 'wood') return tmat(parquet([2, 2], color), { r: .7 });
  if (kind === 'tile') return tmat(tiles([3, 3], '#fafafa', color), { r: .4 });
  return tmat(ctex('plush' + color, 128, 128, (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++){ x.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},.07)`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  }, [3, 3]), { r: 1 });
}
