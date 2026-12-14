// עיר העתיד: אותה מפה, אבל במראה אחר: זכוכית כהה, חלונות זוהרים, ניאון, מכוניות מרחפות ושמיים של לילה
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';
import { NB, HALF, ROAD, roadAt, BLOCK, BUILD, blockCenter, doorDir, signTex, helipad } from './models.js';
import { YARD } from '../place/models.js';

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
// בעיר הישנה, בהמשך הגשר: הים נעלם בהדרגה מתחת לענני העתיד, כך שבנקודת המעבר רואים בדיוק מה שרואים בעיר העתיד
export function buildSkyBlend(E, S, L){
  const g = new THREE.Group(), z0 = -E - 90, z1 = -E - S + 20;
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(243,229,255,1)'); gr.addColorStop(1, 'rgba(243,229,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const fade = mesh(new THREE.PlaneGeometry(700, z0 - z1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); fade.rotation.x = -Math.PI / 2; fade.position.set(0, -.45, (z0 + z1) / 2); fade.castShadow = false; g.add(fade);
  const solid = mesh(new THREE.PlaneGeometry(900, 500), new THREE.MeshBasicMaterial({ color: '#f3e5ff' })); solid.rotation.x = -Math.PI / 2; solid.position.set(0, -.45, z1 - 250); solid.castShadow = false; g.add(solid);
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#f8e1ff', emissiveIntensity: .35 });
  for (let i = 0; i < 26; i++){ const cl = new THREE.Group(), side = i % 2 ? 1 : -1; cl.position.set(side * (14 + (i * 17) % 50), -3 - (i % 3) * 2, z0 - 40 - i * 15);
    for (let k = 0; k < 3; k++){ const sp = mesh(new THREE.SphereGeometry(4 + (k * 3 + i) % 5, 12, 8), cm, V((k - 1) * 5, (k % 2) * 1.5, (k % 3) * 2)); sp.castShadow = false; cl.add(sp); } g.add(cl); }
  return g;
}
export function buildHighwayBridge(E, future, L = 220){
  const g = new THREE.Group();
  const deck = mesh(new THREE.BoxGeometry(12, .6, L + 10), mat('#2b3a5c', { e: '#1a237e', ei: .3 }), V(0, -.25, -E - L / 2 - 5)); deck.receiveShadow = true; g.add(deck);
  for (let z = -E - 8; z > -E - L - 8; z -= 24) g.add(mesh(new THREE.BoxGeometry(2, 6, 2), mat('#546e7a'), V(0, -3.4, z)));
  [-6, 6].forEach(x => g.add(mesh(new THREE.BoxGeometry(.3, 1, L + 10), new THREE.MeshBasicMaterial({ color: '#00e5ff' }), V(x, .45, -E - L / 2 - 5))));
  for (let z = -E - 4; z > -E - L - 8; z -= 8) [-1.7, 1.7].forEach(x => { const l = mesh(new THREE.PlaneGeometry(.18, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), V(x, .06, z)); l.rotation.x = -Math.PI / 2; l.castShadow = false; g.add(l); });
  // שער אגרה עם מחסום
  [-6.4, 6.4].forEach(x => g.add(mesh(new THREE.BoxGeometry(.6, 5, .6), mat('#37474f'), V(x, 2.5, -E + .5))));
  g.add(mesh(new THREE.BoxGeometry(13.4, .8, .8), mat(future ? '#00e5ff' : '#1565c0', future ? { e: '#00e5ff', ei: .6 } : {}), V(0, 5, -E + .5)));
  const bar = new THREE.Group(); bar.position.set(-5.8, 1.1, -E + .2); g.add(bar);
  for (let i = 0; i < 6; i++) bar.add(mesh(new THREE.BoxGeometry(2, .25, .15), mat(i % 2 ? '#ffffff' : '#e53935'), V(1 + i * 2, 0, 0)));
  const c = document.createElement('canvas'); c.width = 400; c.height = 90; const x = c.getContext('2d'); x.fillStyle = '#0d47a1'; x.fillRect(0, 0, 400, 90); x.fillStyle = '#ffffff'; x.font = 'bold 40px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(future ? '🛣️ לעיר הישנה ⬇️' : '🛣️ כביש מהיר · עיר העתיד ⬆️', 200, 47);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = mesh(new THREE.PlaneGeometry(9, 2), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), V(0, 6.6, -E + .5)); s.castShadow = false; g.add(s);
  // בעיר העתיד הגשר יוצא מאמצע הקצה הדרומי (העולם הקודם "למטה"); השלט נשאר פונה למצלמה
  if (future){ g.rotation.y = Math.PI; s.rotation.y = Math.PI; }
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

// ================= מפה שונה לגמרי: עיר שמרחפת מעל העננים =================

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let glassTex = null, roadTexF = null;
function glassWindows(){
  return glassTex ||= canvasTex(64, 128, (x, w, h) => { x.fillStyle = '#c9e7ff'; x.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 16){ x.fillStyle = '#7fb8ff'; x.fillRect(2, y, w - 4, 9); x.fillStyle = Math.random() < .5 ? '#fff8c4' : '#e3f6ff'; x.fillRect(6 + (y * 7) % 30, y + 2, 14, 5); } });
}
function futureRoad(){
  return roadTexF ||= canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#2b2f63'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#383d7a'; for (let y = 0; y < h; y += 32) x.fillRect(0, y, w, 2);
    x.fillStyle = '#29b6f6'; x.fillRect(w / 2 - 2, 0, 4, h); x.fillStyle = '#7c4dff'; x.fillRect(1, 0, 3, h); x.fillRect(w - 4, 0, 3, h); });
}

// הקרקע: פלטפורמה לבנה שמרחפת מעל ים של עננים, כבישים מזכוכית עם פסי אור
export function buildFutureGround(){
  const g = new THREE.Group(), E = HALF + ROAD / 2, anim = { clouds: [] };
  const sky = mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ color: '#f3e5ff' })); sky.rotation.x = -Math.PI / 2; sky.position.y = -40; sky.castShadow = false; g.add(sky);
  // עננים מתחת לעיר
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#f8e1ff', emissiveIntensity: .35 });
  for (let i = 0; i < 70; i++){ const a = i * 2.4, r = 95 + (i * 37) % 160; const cl = new THREE.Group(); cl.position.set(Math.cos(a) * r, -14 - (i % 5) * 4, Math.sin(a) * r);
    for (let k = 0; k < 4; k++){ const s = mesh(new THREE.SphereGeometry(5 + (k * 3 + i) % 6, 12, 8), cm, V((k - 1.5) * 6, (k % 2) * 2, (k % 3) * 3)); s.castShadow = false; cl.add(s); }
    g.add(cl); anim.clouds.push(cl); }
  // הפלטפורמה: לבנה, עם שפה זוהרת וחרוטים שמחזיקים אותה באוויר
  const plat = mesh(box(E * 2 + 14, 2, E * 2 + 14), mat('#f5f7fb', { r: .5, m: .2 }), V(0, -1, 0)); plat.castShadow = false; plat.receiveShadow = true; g.add(plat);
  const RW = E + 7.2, rimM = new THREE.MeshBasicMaterial({ color: '#00e5ff' });
  [[0, -RW, RW * 2, .5], [0, RW, RW * 2, .5], [-RW, 0, .5, RW * 2], [RW, 0, .5, RW * 2]].forEach(([x, z, w, d]) => { const r2 = mesh(new THREE.BoxGeometry(w, .5, d), rimM, V(x, -.2, z)); r2.castShadow = false; g.add(r2); });
  const under = mesh(new THREE.ConeGeometry(E * 1.2, 50, 8), mat('#cfd8ff', { r: .4, m: .3, e: '#7c4dff', ei: .15 }), V(0, -27, 0)); under.rotation.x = Math.PI; under.rotation.y = Math.PI / 8; under.castShadow = false; g.add(under);
  for (let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2, eng = mesh(new THREE.CylinderGeometry(3, 2, 6, 16), mat('#90a4ae', { m: .8 }), V(Math.cos(a) * E * .8, -6, Math.sin(a) * E * .8)); g.add(eng);
    const fl = mesh(new THREE.ConeGeometry(2, 8, 16), new THREE.MeshBasicMaterial({ color: '#40c4ff', transparent: true, opacity: .6 }), V(Math.cos(a) * E * .8, -13, Math.sin(a) * E * .8)); fl.rotation.x = Math.PI; fl.castShadow = false; g.add(fl); }
  // כבישים
  const len = E * 2;
  for (let i = 0; i <= NB; i++){
    const tz = futureRoad().clone(); tz.wrapS = tz.wrapT = THREE.RepeatWrapping; tz.repeat.set(1, len / 16); tz.needsUpdate = true;
    const rv = mesh(new THREE.PlaneGeometry(ROAD, len), new THREE.MeshStandardMaterial({ map: tz, roughness: .3, metalness: .2 })); rv.rotation.x = -Math.PI / 2; rv.position.set(roadAt(i), .01, 0); rv.castShadow = false; rv.receiveShadow = true; g.add(rv);
    const tx = futureRoad().clone(); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, len / 16); tx.needsUpdate = true;
    const rh = mesh(new THREE.PlaneGeometry(ROAD, len), new THREE.MeshStandardMaterial({ map: tx, roughness: .3, metalness: .2 })); rh.rotation.set(-Math.PI / 2, 0, Math.PI / 2); rh.position.set(0, .012, roadAt(i)); rh.castShadow = false; rh.receiveShadow = true; g.add(rh);
  }
  // צמתים: עיגולי אור
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++){ const p = mesh(new THREE.CircleGeometry(ROAD / 2, 28), mat('#3a3f7a', { r: .3 })); p.rotation.x = -Math.PI / 2; p.position.set(roadAt(i), .02, roadAt(j)); p.castShadow = false; g.add(p);
    const r2 = mesh(new THREE.RingGeometry(ROAD / 2 - .5, ROAD / 2 - .2, 32), new THREE.MeshBasicMaterial({ color: NEON[(i + j) % NEON.length] })); r2.rotation.x = -Math.PI / 2; r2.position.set(roadAt(i), .025, roadAt(j)); r2.castShadow = false; g.add(r2); }
  g.userData.anim = anim;
  return g;
}

// בניינים: מגדלים עגולים עם טבעות, כיפות, צריחים מחודדים ומגדלים מדורגים. אותה טביעת רגל ואותם מכשולים כמו בעיר הישנה
const FUT = ['#e3f2fd', '#ede7f6', '#e0f7fa', '#f3e5f5', '#e8eaf6', '#fffde7'];
function rndF(seed){ let s = seed * 7919 + 1013; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
function futTower(w, h, d, col, r, style){
  const g = new THREE.Group(), t = glassWindows().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 4))); t.needsUpdate = true;
  const glass = new THREE.MeshStandardMaterial({ color: col, map: t, emissive: '#5c9dff', emissiveMap: t, emissiveIntensity: .25, roughness: .2, metalness: .35 });
  const white = mat('#fafbff', { r: .4, m: .1 }), neon = new THREE.MeshBasicMaterial({ color: NEON[Math.floor(r() * NEON.length)] });
  const rr = Math.min(w, d) / 2;
  if (style === 0){   // מגדל עגול עם טבעות אור
    g.add(mesh(cyl(rr * .92, rr, h, 28), glass, V(0, h / 2, 0)));
    for (let y = 3; y < h; y += 3.2) g.add(mesh(new THREE.TorusGeometry(rr * .96, .12, 6, 40), neon, V(0, y, 0), [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.SphereGeometry(rr * .75, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), white, V(0, h, 0)));
  } else if (style === 1){   // מגדל מדורג: שלוש קופסאות שמסתובבות זו על זו
    let y = 0; const parts = [h * .45, h * .33, h * .22];
    parts.forEach((ph, i) => { const s = 1 - i * .18, m2 = mesh(box(w * s, ph, d * s), glass, V(0, y + ph / 2, 0)); m2.rotation.y = i * .35; g.add(m2);
      const band = mesh(box(w * s + .2, .25, d * s + .2), neon, V(0, y + ph, 0)); band.rotation.y = i * .35; g.add(band); y += ph; });
  } else if (style === 2){   // צריח מחודד עם כדור בראש
    g.add(mesh(cyl(rr * .45, rr, h * .85, 6), glass, V(0, h * .425, 0)));
    g.add(mesh(new THREE.ConeGeometry(rr * .45, h * .3, 6), white, V(0, h * .85 + h * .15, 0)));
    g.add(mesh(new THREE.SphereGeometry(.6, 14, 10), neon, V(0, h * 1.15 + .4, 0)));
  } else {   // כיפת זכוכית רחבה עם בסיס
    g.add(mesh(cyl(rr, rr, h * .5, 32), white, V(0, h * .25, 0)));
    g.add(mesh(new THREE.SphereGeometry(rr, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b3e5fc', transparent: true, opacity: .55, roughness: .05, metalness: .3 }), V(0, h * .5, 0)));
    g.add(mesh(new THREE.TorusGeometry(rr, .15, 6, 40), neon, V(0, h * .5, 0), [Math.PI / 2, 0, 0]));
  }
  // גג שטוח שאפשר לעמוד עליו (בגובה h, כמו המכשול)
  g.add(mesh(cyl(rr * .55, rr * .55, .25, 24), white, V(0, h + .02, 0)));
  return g;
}
// עץ קריסטל זוהר
function crystalTree(){ const g = new THREE.Group(), c = NEON[Math.floor(Math.random() * NEON.length)];
  g.add(mesh(cyl(.08, .14, 1.6, 6), mat('#eceff1', { m: .6 }), V(0, .8, 0)));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.OctahedronGeometry(.55 - i * .12, 0), mat(c, { e: c, ei: .6, t: .85, m: .3, r: .1 }), V(0, 1.8 + i * .55, 0)));
  return g; }

export function buildFutureBlock(bx, bz, place){
  const g = new THREE.Group(), c = blockCenter(bx, bz), solids = [];
  g.position.copy(c);
  const walk = mesh(box(BLOCK, .16, BLOCK), mat('#ffffff', { r: .5 })); walk.position.y = .08; walk.castShadow = false; walk.receiveShadow = true; g.add(walk);
  const edge = mesh(box(BLOCK + .1, .05, BLOCK + .1), new THREE.MeshBasicMaterial({ color: NEON[(bx + bz) % NEON.length] })); edge.position.y = .02; edge.castShadow = false; g.add(edge);
  const r = rndF(bx * 11 + bz * 17 + 5), B = BUILD;
  const tree = (x, z) => { const t = crystalTree(); t.position.set(x, .16, z); t.scale.setScalar(1.2); g.add(t); solids.push({ x: c.x + x, z: c.z + z, hw: .4, hd: .4 }); };
  // עמודי אור בפינות
  [[-1, -1], [1, 1]].forEach(([sx, sz]) => { const l = mesh(cyl(.1, .14, 4, 8), mat('#eceff1', { m: .6 }), V(sx * (BLOCK / 2 - .6), 2.1, sz * (BLOCK / 2 - .6))); g.add(l); g.add(mesh(new THREE.SphereGeometry(.3, 10, 8), new THREE.MeshBasicMaterial({ color: '#e0f7fa' }), V(sx * (BLOCK / 2 - .6), 4.2, sz * (BLOCK / 2 - .6)))); });
  if (place?.kind === 'park'){
    // גן קריסטלים עם מזרקת הולוגרמה
    const pad = mesh(cyl(6.5, 6.5, .2, 40), mat('#e1f5fe', { r: .3 }), V(0, .1, 0)); pad.castShadow = false; g.add(pad);
    const holo = mesh(new THREE.ConeGeometry(1.4, 4, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false }), V(0, 2.2, 0)); holo.rotation.x = Math.PI; g.add(holo);
    g.add(mesh(new THREE.IcosahedronGeometry(.9, 0), mat('#d500f9', { e: '#d500f9', ei: .8 }), V(0, 4.6, 0)));
    solids.push({ x: c.x, z: c.z, hw: 1.2, hd: 1.2 });
    [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, -5.6], [-5.6, 0], [5.6, 0]].forEach(([x, z]) => tree(x, z));
    return { g, solids, place };
  }
  if (place){
    const col = place.color, d = doorDir(place);
    let h = 7;
    if (place.kind === 'home'){
      // פלטפורמת טלפורט ביתה
      const pl = mesh(cyl(5, 5, .3, 40), mat('#ede7f6', { r: .3 }), V(0, .15, 0)); pl.castShadow = false; g.add(pl);
      g.add(mesh(new THREE.TorusGeometry(4.2, .15, 8, 50), new THREE.MeshBasicMaterial({ color: '#76ff03' }), V(0, .35, 0), [Math.PI / 2, 0, 0]));
      const arch = mesh(new THREE.TorusGeometry(2, .25, 10, 30, Math.PI), new THREE.MeshBasicMaterial({ color: '#76ff03' }), V(0, 0, 0));
      arch.position.copy(d.clone().multiplyScalar(B - .4)); arch.rotation.y = Math.atan2(d.x, d.z); g.add(arch);
      [[-5, 5], [5, 5], [-5, -5], [5, -5]].forEach(([x, z]) => tree(x, z));
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(place.icon, place.name, '#e0f7fa') })); s.scale.set(9, 2.65, 1); s.position.set(0, 7, -3.5); g.add(s);
      return { g, solids, place };
    }
    // חנות / משחק: כיפה זוהרת בצבע של המקום, עם פתח וטבעת ניאון
    const w = B * 2 - .4; if (place.id === 'maze') h = 13;
    const dome = new THREE.Group(); g.add(dome);
    dome.add(mesh(cyl(w / 2, w / 2, h * .45, 32), mat('#fafbff', { r: .3 }), V(0, h * .225, 0)));
    dome.add(mesh(new THREE.SphereGeometry(w / 2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(col, { r: .25, m: .3, e: col, ei: .25 }), V(0, h * .45, 0)));
    dome.add(mesh(new THREE.TorusGeometry(w / 2 + .05, .18, 8, 48), new THREE.MeshBasicMaterial({ color: col }), V(0, h * .45, 0), [Math.PI / 2, 0, 0]));
    if (place.id === 'maze') dome.add(mesh(cyl(1.5, 2.5, h * .6, 6), mat(col, { e: col, ei: .3 }), V(0, h * .7, 0)));
    solids.push({ x: c.x, z: c.z, hw: B, hd: B, h: h * .45 + w / 2 });
    const front = new THREE.Group(); front.rotation.y = Math.atan2(d.x, d.z); front.position.copy(d.clone().multiplyScalar(w / 2)); g.add(front);
    front.add(mesh(box(2.2, 2.6, .2), new THREE.MeshBasicMaterial({ color: '#0d1b2a' }), V(0, 1.3, .05)));
    front.add(mesh(new THREE.TorusGeometry(1.4, .12, 8, 30, Math.PI), new THREE.MeshBasicMaterial({ color: col }), V(0, 2.4, .15)));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(place.icon, place.name, '#ffffff') })); s.scale.set(9, 2.65, 1); s.position.y = h * .45 + w / 2 + 2; g.add(s);
    return { g, solids, place };
  }
  // בניין רגיל: צורה עתידנית (עגול / מדורג / צריח / כיפה). על הדרומי: "סולם אור" לגג, ועל הגג הפתעות
  const two = r() > .55, W = B * 2 - .4, extras = [], ladders = [];
  const towers = two
    ? [{ z: -B / 2, d: B - .3, h: 6 + Math.floor(r() * 10), col: FUT[Math.floor(r() * FUT.length)] }, { z: B / 2, d: B - .3, h: 5 + Math.floor(r() * 9), col: FUT[Math.floor(r() * FUT.length)] }]
    : [{ z: 0, d: W, h: 8 + Math.floor(r() * 14), col: FUT[Math.floor(r() * FUT.length)] }];
  towers.forEach(tw => { const t = futTower(W, tw.h, tw.d, tw.col, r, Math.floor(r() * 4)); t.position.z = tw.z; g.add(t);
    solids.push({ x: c.x, z: c.z + tw.z, hw: W / 2, hd: tw.d / 2, h: tw.h + .3, roof: true }); });
  // הגג: לוח עגול שאפשר לעמוד עליו (כדי שהגג "השטוח" יהיה נראה)
  const st = towers[towers.length - 1], face = st.z + st.d / 2, lx = W / 2 - 1.2, lh = st.h + .3;
  g.add(mesh(cyl(W / 2 - .2, W / 2 - .2, .2, 32), mat('#ffffff', { r: .4 }), V(0, lh - .1, st.z)));
  const lad = new THREE.Group(), lm = new THREE.MeshBasicMaterial({ color: '#00e5ff' });
  [-.32, .32].forEach(x => lad.add(mesh(box(.07, lh + .9, .07), lm, V(x, (lh + .9) / 2, 0))));
  for (let y = .35; y < lh + .8; y += .45) lad.add(mesh(box(.64, .05, .05), lm, V(0, y, 0)));
  lad.position.set(lx, 0, face + .12); g.add(lad);
  ladders.push({ x: c.x + lx, zb: c.z + face + .55, zt: c.z + face - .7, h: lh, solid: solids[solids.length - 1], mesh: lad });
  const pick = r(), roofY = lh, rc = V(0, roofY, st.z - .5);
  const roofObj = new THREE.Group(); g.add(roofObj);
  if (pick < .35){ const tr = YARD.trampoline.build(); tr.scale.setScalar(1.6); tr.position.copy(rc); roofObj.add(tr); extras.push({ kind: 'tramp', x: c.x + rc.x, z: c.z + rc.z, y: roofY, obj: roofObj }); }
  else if (pick < .62){ roofObj.add(helipad(rc)); extras.push({ kind: 'helipad', x: c.x + rc.x, z: c.z + rc.z, y: roofY, solid: solids[solids.length - 1] }); }
  ladders[ladders.length - 1].roof = { obj: roofObj, at: rc.clone().add(c), kind: pick < .35 ? 'tramp' : pick < .62 ? 'helipad' : 'none' };
  extras.push({ kind: 'roofstar', x: c.x - 2, z: c.z + st.z - 1, y: roofY });
  // דלת הזזה מזכוכית עם מסגרת אור ומספר
  const ex = -W / 2 + 1.7, door = new THREE.Group(); door.position.set(ex, 0, face); g.add(door);
  door.add(mesh(box(1.6, 2.4, .1), new THREE.MeshBasicMaterial({ color: '#1a237e' }), V(0, 1.2, .02)));
  [-.42, .42].forEach(x => door.add(mesh(box(.7, 2.2, .05), mat('#b3e5fc', { t: .7, r: .05, m: .3 }), V(x, 1.1, .08))));
  door.add(mesh(new THREE.TorusGeometry(.95, .07, 6, 24, Math.PI), new THREE.MeshBasicMaterial({ color: '#76ff03' }), V(0, 2.3, .1)));
  const plate = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('🏢', String(bx * 10 + bz + 1), '#e0f7fa') })); plate.scale.set(1.6, .47, 1); plate.position.set(0, 3.2, .2); door.add(plate);
  const entrances = [{ x: c.x + ex, z: c.z + face + .75, seed: bx * 31 + bz * 7 + 3, name: `בניין ${bx * 10 + bz + 1}` }];
  return { g, solids, place: null, ladders, extras, entrances };
}
export function stepFutureGround(groundG, t){ (groundG.userData.anim?.clouds || []).forEach((c, i) => { c.position.x += Math.sin(t * .05 + i) * .01; }); }
