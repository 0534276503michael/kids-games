// עיר העתיד: אותה מפה, אבל במראה אחר: זכוכית כהה, חלונות זוהרים, ניאון, מכוניות מרחפות ושמיים של לילה
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';
import { NB, HALF, ROAD, roadAt } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NEON = ['#00e5ff', '#d500f9', '#76ff03', '#ff4081', '#ffea00'];

// צובעים מחדש: כל חומר מקבל גרסה "עתידנית" (חומר אחד לכל חומר מקורי)
export function futurize(root){
  const done = new Map(); let n = 0;
  root.traverse(m => {
    if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
    let nm = done.get(m.material);
    if (!nm){
      const src = m.material, c = src.color ? src.color.clone() : new THREE.Color('#888'), hsl = {}; c.getHSL(hsl);
      nm = src.clone();
      if (src.map){ nm.color = new THREE.Color('#8aa4ff'); nm.emissive = new THREE.Color('#3b5bff'); nm.emissiveMap = src.map; nm.emissiveIntensity = .55; nm.metalness = .6; nm.roughness = .25; }
      else if (hsl.s < .25){ nm.color = new THREE.Color().setHSL(.66, .35, Math.min(.32, hsl.l * .45)); nm.metalness = .75; nm.roughness = .22; }   // קירות בהירים → זכוכית כהה
      else if (hsl.h > .2 && hsl.h < .45 && hsl.l < .6){ nm.color = new THREE.Color('#0f2f3a'); nm.emissive = new THREE.Color('#00bfa5'); nm.emissiveIntensity = .25; }   // ירוק (עצים, דשא) → צמחייה זוהרת
      else { nm.color = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s + .2), Math.min(.45, hsl.l)); nm.emissive = new THREE.Color().setHSL(hsl.h, 1, .5); nm.emissiveIntensity = .18; nm.metalness = .5; nm.roughness = .3; }
      done.set(src, nm); n++;
    }
    m.material = nm;
  });
  return n;
}

// קישוטים: קשתות ניאון מעל הצמתים, מכוניות מעופפות, מסילת רכבת מרחפת ושלטי הולוגרמה
export function buildFutureDecor(){
  const g = new THREE.Group(), anim = { flyers: [], holos: [], train: null };
  for (let i = 1; i < NB; i++) for (let j = 1; j < NB; j++){ if ((i + j) % 2) continue;
    const x = roadAt(i), z = roadAt(j), col = NEON[(i * 3 + j) % NEON.length];
    const arch = mesh(new THREE.TorusGeometry(5.2, .12, 6, 30, Math.PI), new THREE.MeshBasicMaterial({ color: col }), V(x, 0, z)); arch.rotation.y = (i + j) % 4 ? 0 : Math.PI / 2; arch.castShadow = false; g.add(arch); }
  // פסי ניאון בשולי הכבישים
  for (let i = 0; i <= NB; i++) [-1, 1].forEach(s => { const c = NEON[i % NEON.length];
    const a = mesh(new THREE.BoxGeometry(.12, .06, HALF * 2), new THREE.MeshBasicMaterial({ color: c }), V(roadAt(i) + s * (ROAD / 2 - .2), .04, 0)); a.castShadow = false; g.add(a);
    const b = mesh(new THREE.BoxGeometry(HALF * 2, .06, .12), new THREE.MeshBasicMaterial({ color: c }), V(0, .04, roadAt(i) + s * (ROAD / 2 - .2))); b.castShadow = false; g.add(b); });
  // מכוניות מעופפות שמסתובבות מעל העיר
  for (let i = 0; i < 14; i++){ const f = new THREE.Group(), col = NEON[i % NEON.length];
    f.add(mesh(new THREE.CapsuleGeometry(.6, 1.6, 4, 10), mat('#cfd8dc', { m: .8, r: .2 }))); f.children[0].rotation.x = Math.PI / 2;
    const glow = mesh(new THREE.CircleGeometry(.8, 16), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8 }), V(0, -.65, 0)); glow.rotation.x = Math.PI / 2; f.add(glow);
    f.userData = { r: 20 + (i % 5) * 12, h: 22 + (i % 4) * 7, sp: (.08 + (i % 3) * .03) * (i % 2 ? 1 : -1), a: i }; g.add(f); anim.flyers.push(f); }
  // רכבת מרחפת על טבעת עמודים
  const RR = HALF + 2, RH = 15;
  for (let i = 0; i < 24; i++){ const a = i / 24 * Math.PI * 2; g.add(mesh(new THREE.CylinderGeometry(.35, .45, RH, 8), mat('#263238', { m: .6 }), V(Math.cos(a) * RR, RH / 2, Math.sin(a) * RR))); }
  const ring = mesh(new THREE.TorusGeometry(RR, .35, 8, 96), mat('#37474f', { m: .7, e: '#00e5ff', ei: .3 }), V(0, RH + .3, 0)); ring.rotation.x = Math.PI / 2; g.add(ring);
  const train = new THREE.Group(); g.add(train);
  for (let k = 0; k < 4; k++){ const car = mesh(new THREE.CapsuleGeometry(.9, 3.4, 4, 12), mat('#eceff1', { m: .6, r: .2, e: '#00e5ff', ei: .15 })); car.rotation.z = Math.PI / 2; car.userData.k = k; train.add(car); }
  anim.train = { g: train, RR, RH };
  // שלטי הולוגרמה
  ['🚀 עיר העתיד', '⚡ 2099', '🤖 ברוכים הבאים'].forEach((t, i) => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 100; const x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 320, 100);
    x.strokeStyle = NEON[i]; x.lineWidth = 6; x.strokeRect(4, 4, 312, 92); x.fillStyle = NEON[i]; x.font = 'bold 44px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 160, 52);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const p = mesh(new THREE.PlaneGeometry(9, 2.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }), V(-30 + i * 30, 24 + i * 3, -20 + i * 18)); p.castShadow = false; g.add(p); anim.holos.push(p); });
  return { g, anim };
}
export function stepFutureDecor(anim, t){
  anim.flyers.forEach(f => { const u = f.userData, a = u.a + t * u.sp; f.position.set(Math.cos(a) * u.r, u.h + Math.sin(t + u.a) * 1.5, Math.sin(a) * u.r); f.rotation.y = -a + (u.sp > 0 ? 0 : Math.PI); });
  const T = anim.train; T.g.children.forEach(c => { const a = t * .12 - c.userData.k * .065; c.position.set(Math.cos(a) * T.RR, T.RH + 1.4, Math.sin(a) * T.RR); c.rotation.y = -a; c.rotation.z = Math.PI / 2; });
  anim.holos.forEach((h, i) => { h.material.opacity = .65 + Math.sin(t * 3 + i) * .2; h.rotation.y = Math.sin(t * .3 + i) * .4; });
}
// רכב מרחף: מסתירים גלגלים ומוסיפים אור מתחת
export function hoverize(carG){
  (carG.userData.wheels || []).forEach(w => w.visible = false);
  const glow = mesh(new THREE.CircleGeometry(1.1, 18), new THREE.MeshBasicMaterial({ color: NEON[Math.floor(Math.random() * NEON.length)], transparent: true, opacity: .7 }), V(0, .12, 0)); glow.rotation.x = -Math.PI / 2; glow.scale.set(.9, 1.6, 1); glow.castShadow = false; carG.add(glow);
}

// הכביש המהיר: גשר מקצה העיר הצפוני אל הים, עם שער ושלט
export function buildHighwayBridge(E, future, L = 220){
  const g = new THREE.Group();
  const deck = mesh(new THREE.BoxGeometry(12, .6, L + 10), mat(future ? '#2b3a5c' : '#455a64', future ? { e: '#1a237e', ei: .3 } : {}), V(0, -.25, -E - L / 2 - 5)); deck.receiveShadow = true; g.add(deck);
  for (let z = -E - 8; z > -E - L - 8; z -= 24) g.add(mesh(new THREE.BoxGeometry(2, 6, 2), mat('#546e7a'), V(0, -3.4, z)));
  [-6, 6].forEach(x => g.add(mesh(new THREE.BoxGeometry(.3, 1, L + 10), future ? new THREE.MeshBasicMaterial({ color: '#00e5ff' }) : mat('#b0bec5', { m: .5 }), V(x, .45, -E - L / 2 - 5))));
  for (let z = -E - 4; z > -E - L - 8; z -= 8) [-1.7, 1.7].forEach(x => { const l = mesh(new THREE.PlaneGeometry(.18, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), V(x, .06, z)); l.rotation.x = -Math.PI / 2; l.castShadow = false; g.add(l); });
  // שער אגרה עם מחסום
  [-6.4, 6.4].forEach(x => g.add(mesh(new THREE.BoxGeometry(.6, 5, .6), mat('#37474f'), V(x, 2.5, -E + .5))));
  g.add(mesh(new THREE.BoxGeometry(13.4, .8, .8), mat(future ? '#00e5ff' : '#1565c0', future ? { e: '#00e5ff', ei: .6 } : {}), V(0, 5, -E + .5)));
  const bar = new THREE.Group(); bar.position.set(-5.8, 1.1, -E + .2); g.add(bar);
  for (let i = 0; i < 6; i++) bar.add(mesh(new THREE.BoxGeometry(2, .25, .15), mat(i % 2 ? '#ffffff' : '#e53935'), V(1 + i * 2, 0, 0)));
  const c = document.createElement('canvas'); c.width = 400; c.height = 90; const x = c.getContext('2d'); x.fillStyle = '#0d47a1'; x.fillRect(0, 0, 400, 90); x.fillStyle = '#ffffff'; x.font = 'bold 40px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(future ? '🛣️ לעיר הישנה ⬆️' : '🛣️ כביש מהיר · עיר העתיד ⬆️', 200, 47);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = mesh(new THREE.PlaneGeometry(9, 2), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), V(0, 6.6, -E + .5)); s.castShadow = false; g.add(s);
  return { g, bar };
}

// שער טלפורטציה: טבעת ניאון עם מערבולת. pair = צבע
export function buildPortal(color){
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(3.2, .35, 12, 40), new THREE.MeshBasicMaterial({ color }), V(0, 3.4, 0)); g.add(ring);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 6; i++){ x.strokeStyle = color; x.globalAlpha = .5; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 10 + i * 9, i, i + 4); x.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const disc = mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }), V(0, 3.4, 0)); disc.castShadow = false; g.add(disc);
  [-3.4, 3.4].forEach(z => g.add(mesh(new THREE.BoxGeometry(.6, .5, .6), mat('#263238', { m: .8 }), V(0, .25, z))));
  const L = new THREE.PointLight(color, 10, 12, 1.5); L.position.y = 3.4; g.add(L);
  g.userData = { disc, ring };
  return g;
}
export function buildJumpPad(){
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1, 1.1, .15, 24), mat('#263238', { m: .7 }), V(0, .08, 0)));
  const top = mesh(new THREE.CircleGeometry(.85, 24), new THREE.MeshBasicMaterial({ color: '#76ff03' }), V(0, .17, 0)); top.rotation.x = -Math.PI / 2; top.castShadow = false; g.add(top);
  const arrow = mesh(new THREE.ConeGeometry(.35, .6, 3), new THREE.MeshBasicMaterial({ color: '#ccff90' }), V(0, .8, 0)); g.add(arrow);
  g.userData = { top, arrow };
  return g;
}
