// הים: המפרץ בפינה הצפון-מערבית של העיר (רציפים, יאכטות, ספינת משא, מגדלור, הקפטן) ו"אי המטמון" הרחוק.
// כאן רק בונים ומגדירים איפה אפשר ללכת ולשוט. המשימה עצמה מנוהלת במנוע העיר ובמסך.
import * as THREE from 'three';
import { mesh, mat, YARD } from '../place/models.js';
import { HALF, ROAD } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);

export const LAND = HALF + ROAD / 2 + 8;                 // קצה היבשה של העיר
export const ISLAND = { x: -190, z: -190, r: 24 };       // אי המטמון
// רציף ראשי (מערבה מהעיר) ורציף אצבע (צפונה ממנו)
export const PIERS = [{ x0: -114, x1: -78, z0: -70, z1: -66 }, { x0: -102, x1: -98, z0: -96, z1: -70 }];
export const HARBOR_DOCK = { x: -100, z: -95, boatX: -104.6, boatZ: -88, boatRy: 0 };
const toHarbor = (() => { const dx = -100 - ISLAND.x, dz = -68 - ISLAND.z, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
export const ISLAND_PIER = { from: ISLAND.r - 2, to: ISLAND.r + 9, w: 3, dir: toHarbor };
export const ISLAND_DOCK = (() => { const [dx, dz] = toHarbor, s = ISLAND.r + 8.5; return { x: ISLAND.x + dx * s, z: ISLAND.z + dz * s, boatX: ISLAND.x + dx * s - dz * 3.6, boatZ: ISLAND.z + dz * s + dx * 3.6, boatRy: Math.atan2(dx, dz) }; })();
// תחנות החידות באי ומקום החפירה
const at = (deg, r) => ({ x: ISLAND.x + Math.cos(deg * Math.PI / 180) * r, z: ISLAND.z + Math.sin(deg * Math.PI / 180) * r });
export const STATIONS = [
  { n: 1, ...at(205, 16), icon: '💀', name: 'סלע הגולגולת' },
  { n: 2, ...at(290, 14), icon: '🪣', name: 'הבאר העתיקה' },
  { n: 3, ...at(15, 15), icon: '🗿', name: 'הטוטם' },
  { n: 4, ...at(120, 18), icon: '⚓', name: 'הספינה הטרופה' }
];
export const DIG = at(160, 5);

function inPier(x, z){ return PIERS.some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1); }
function inIslandPier(x, z){
  const [dx, dz] = toHarbor, rx = x - ISLAND.x, rz = z - ISLAND.z, along = rx * dx + rz * dz, side = Math.abs(rx * dz - rz * dx);
  return along > ISLAND_PIER.from && along < ISLAND_PIER.to && side < ISLAND_PIER.w / 2;
}
export const onIsland = (x, z) => Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r - .8;
// אפשר ללכת כאן (מחוץ לעיר): רציפים, הדשא שמחבר לרציף, האי והרציף שלו
export function seaWalk(x, z){ return inPier(x, z) || (x < -78 && x > -86 && z > -71 && z < -65) || onIsland(x, z) || inIslandPier(x, z); }
// מים פתוחים לשיט (לא יבשה, לא אי, לא רציף)
export function isWater(x, z){
  if (Math.abs(x) < LAND + .5 && Math.abs(z) < LAND + .5) return false;
  if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r + .5) return false;
  if (inPier(x, z) || inIslandPier(x, z)) return false;
  return Math.abs(x) < 300 && Math.abs(z) < 300;
}

// ---------- ספינות ----------
function sailTex(skull){
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = skull ? '#212121' : '#fafafa'; x.fillRect(0, 0, 128, 128);
  if (skull){ x.font = '76px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('☠️', 64, 70); }
  else { x.fillStyle = '#90caf9'; x.fillRect(0, 96, 128, 10); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function hull(len, w, h, color, deck = '#a1887f'){
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2 * .7, -h); sh.lineTo(-w / 2 * .7, -h); sh.closePath();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: len * .78, bevelEnabled: false }), mat(color, { r: .5 })); body.position.z = -len / 2; body.castShadow = true; g.add(body);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(w / 2, len * .26, 4, 1), mat(color, { r: .5 })); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, h / (w / 2) * .75); bow.position.set(0, -h / 2 + .05, len * .28 + len * .13); bow.castShadow = true; g.add(bow);
  g.add(mesh(box(w - .1, .1, len * .78), mat(deck, { r: .8 }), V(0, .02, -len / 2 + len * .39)));
  return g;
}
export function buildShip(kind){
  const g = new THREE.Group();
  if (kind === 'pirate'){
    const h = hull(8, 3, 1.4, '#3e2723', '#8d6e63'); h.position.y = .9; g.add(h);
    g.add(mesh(box(3, .9, 1.8), mat('#4e342e'), V(0, 1.4, -3)));                          // תא הקפטן
    [[0, 0, 6], [0, -2.2, 4.6]].forEach(([x, z, mh]) => {
      g.add(mesh(cyl(.09, .12, mh, 8), mat('#5d4037'), V(x, .9 + mh / 2, z)));
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, mh * .5), new THREE.MeshStandardMaterial({ map: sailTex(true), side: THREE.DoubleSide, roughness: .9 })); s.position.set(x, .9 + mh * .62, z + .15); g.add(s);
      g.add(mesh(cyl(.04, .04, 2.8, 6), mat('#5d4037'), V(x, .9 + mh * .88, z + .1), [0, 0, Math.PI / 2]));
    });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), new THREE.MeshStandardMaterial({ map: sailTex(true), side: THREE.DoubleSide })); flag.position.set(.4, 7.2, 0); g.add(flag);
    for (let i = -1; i <= 1; i++) [-1, 1].forEach(s => g.add(mesh(cyl(.13, .13, .5, 10), mat('#212121'), V(s * 1.45, .75, i * 1.6), [0, 0, Math.PI / 2])));
    g.userData = { T: { len: 8, w: 3, max: 16, name: 'ספינת הפיראטים', boat: true }, wheels: [] };
  } else if (kind === 'yacht'){
    const h = hull(6, 2.2, .9, '#fafafa', '#d7ccc8'); h.position.y = .6; g.add(h);
    g.add(mesh(box(1.8, .7, 2.4), mat('#eceff1'), V(0, 1, -.5))); g.add(mesh(box(1.7, .3, 2.2), mat('#4fc3f7', { r: .1 }), V(0, 1.2, -.5)));
    g.add(mesh(cyl(.05, .05, 5, 8), mat('#cfd8dc'), V(0, 3, .6)));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.6), new THREE.MeshStandardMaterial({ map: sailTex(false), side: THREE.DoubleSide })); s.position.set(0, 3.1, 1.3); s.rotation.y = Math.PI / 2; g.add(s);
    g.add(mesh(box(2.3, .12, .05), mat('#1e88e5'), V(0, .45, 0)));
  } else {
    // ספינת משא עם מכולות צבעוניות
    const h = hull(16, 5, 2, '#c62828', '#78909c'); h.position.y = 1.4; g.add(h);
    g.add(mesh(box(4, 3, 3), mat('#eceff1'), V(0, 3, -5.5))); g.add(mesh(box(4.2, .4, 3.2), mat('#37474f'), V(0, 4.6, -5.5)));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.add(mesh(box(2.2, 1.2, 2.6), mat(['#1e88e5', '#fb8c00', '#43a047', '#fdd835', '#8e24aa', '#00acc1'][(i * 2 + j) % 6]), V(j ? 1.1 : -1.1, 2.1 + (i % 2) * 1.2, -1 + i * 2.8)));
    g.add(mesh(cyl(.4, .4, 2, 12), mat('#212121'), V(0, 6, -5.5)));
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

// ---------- המפרץ ----------
export function buildHarbor(){
  const g = new THREE.Group(), plank = mat('#a1887f', { r: .9 }), post = mat('#6d4c41', { r: .9 });
  // רציפים מעץ עם עמודים, קורות וקשירות
  PIERS.forEach(p => {
    g.add(mesh(box(p.x1 - p.x0, .3, p.z1 - p.z0), plank, V((p.x0 + p.x1) / 2, .05, (p.z0 + p.z1) / 2)));
    const lenX = p.x1 - p.x0 > p.z1 - p.z0;
    for (let s = 0; s <= (lenX ? p.x1 - p.x0 : p.z1 - p.z0); s += 1.2) g.add(mesh(box(lenX ? .06 : p.x1 - p.x0, .02, lenX ? p.z1 - p.z0 : .06), mat('#795548'), lenX ? V(p.x0 + s, .21, (p.z0 + p.z1) / 2) : V((p.x0 + p.x1) / 2, .21, p.z0 + s)));
    for (let s = 2; s < (lenX ? p.x1 - p.x0 : p.z1 - p.z0); s += 5) [0, 1].forEach(side => {
      const x = lenX ? p.x0 + s : (side ? p.x1 : p.x0), z = lenX ? (side ? p.z1 : p.z0) : p.z0 + s;
      g.add(mesh(cyl(.18, .18, 2.2, 8), post, V(x, -.6, z)));
      if (s % 10 === 2) g.add(mesh(cyl(.16, .2, .45, 10), mat('#37474f'), V(x, .42, z)));    // עמוד קשירה
    });
  });
  // מגדלור בקצה הרציף הראשי: פסים אדומים-לבנים ואור מסתובב
  const lh = new THREE.Group(); lh.position.set(-112, 0, -68); g.add(lh);
  for (let i = 0; i < 6; i++) lh.add(mesh(cyl(1.1 - i * .07, 1.15 - i * .07, 1.5, 20), mat(i % 2 ? '#fafafa' : '#e53935', { r: .5 }), V(0, .2 + i * 1.5 + .75, 0)));
  lh.add(mesh(cyl(.9, .9, 1.2, 16), mat('#fff59d', { e: '#ffee58', ei: 1.2, t: .85 }), V(0, 9.8, 0)));
  lh.add(mesh(new THREE.ConeGeometry(1.1, 1.2, 16), mat('#b71c1c'), V(0, 11, 0)));
  const beam = mesh(new THREE.ConeGeometry(1.2, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff9c4', transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false }), V(7, 9.8, 0), [0, 0, Math.PI / 2]);
  beam.castShadow = false; const rot = new THREE.Group(); rot.position.y = 0; rot.add(beam); lh.add(rot); g.userData.beam = rot;
  // ארגזים, חביות, רשת דייגים, חבלים
  [[-86, -67.2], [-87, -68.8], [-95, -67], [-101, -72], [-99, -80]].forEach(([x, z], i) => g.add(mesh(i % 2 ? cyl(.4, .4, .9, 12) : box(.9, .9, .9), mat(i % 2 ? '#8d6e63' : '#bcaaa4', { r: .9 }), V(x, .65, z))));
  g.add(mesh(cyl(.5, .5, .25, 18), mat('#5d4037'), V(-90, .32, -69)));
  // שלט בכניסה
  const c = document.createElement('canvas'); c.width = 512; c.height = 150; const x = c.getContext('2d');
  x.fillStyle = '#5d4037'; x.fillRect(0, 0, 512, 150); x.strokeStyle = '#ffd54f'; x.lineWidth = 8; x.strokeRect(6, 6, 500, 138); x.fillStyle = '#fff8e1'; x.font = 'bold 64px Rubik, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText('⚓ המפרץ', 256, 80);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx })); sign.scale.set(6, 1.75, 1); sign.position.set(-82, 3.6, -68); g.add(sign);
  [-70.4, -65.6].forEach(z => g.add(mesh(cyl(.12, .12, 3, 8), post, V(-82, 1.5, z))));
  // סירות ראווה (קישוט)
  [[-92, -74, .2, 'yacht'], [-108, -62, -1.5, 'yacht'], [-95.5, -86, 0, 'yacht'], [-124, -84, .5, 'cargo'], [-88, -62.5, 1.57, 'yacht']].forEach(([px, pz, ry, k]) => { const s = buildShip(k); s.position.set(px, 0, pz); s.rotation.y = ry; s.userData.bob = Math.random() * 6; g.add(s); (g.userData.boats ||= []).push(s); });
  return g;
}

// ---------- אי המטמון ----------
function palm(h = 5, lean = .25){
  const g = new THREE.Group(), tm = mat('#8d6e63', { r: .9 });
  let y = 0, x = 0; for (let i = 0; i < 6; i++){ const s = mesh(cyl(.17 - i * .015, .2 - i * .015, h / 6 + .05, 8), tm, V(x, y + h / 12, 0)); s.rotation.z = -lean * (i / 6); g.add(s); y += h / 6; x += Math.sin(lean * i / 6) * h / 6; }
  for (let i = 0; i < 7; i++){ const l = mesh(new THREE.ConeGeometry(.35, 2.6, 4, 1), mat(i % 2 ? '#43a047' : '#2e7d32', { r: .8 }), V(x, y, 0)); l.rotation.set(0, i / 7 * Math.PI * 2, 1.25); l.translateY(1.1); g.add(l); }
  [0, 1, 2].forEach(i => g.add(mesh(new THREE.SphereGeometry(.18, 8, 6), mat('#6d4c41'), V(x + Math.cos(i * 2) * .2, y - .2, Math.sin(i * 2) * .2))));
  return g;
}
function stoneTex(text){
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#9e9e9e'; x.fillRect(0, 0, 128, 128); x.font = '74px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function buildIsland(){
  const g = new THREE.Group(), solids = [];
  g.position.set(ISLAND.x, 0, ISLAND.z);
  const sand = mesh(cyl(ISLAND.r, ISLAND.r + 3, 1.2, 48), mat('#f2d79b', { r: 1 }), V(0, -.6, 0)); sand.receiveShadow = true; g.add(sand);
  const grass = mesh(cyl(ISLAND.r - 7, ISLAND.r - 5, .3, 40), mat('#7cb342', { r: 1 }), V(0, .02, 0)); grass.receiveShadow = true; g.add(grass);
  // רציף לאי
  const [dx, dz] = toHarbor, pier = new THREE.Group(); pier.rotation.y = Math.atan2(dx, dz); g.add(pier);
  pier.add(mesh(box(ISLAND_PIER.w, .3, ISLAND_PIER.to - ISLAND_PIER.from), mat('#a1887f', { r: .9 }), V(0, .05, (ISLAND_PIER.from + ISLAND_PIER.to) / 2)));
  for (let s = ISLAND_PIER.from + 2; s < ISLAND_PIER.to; s += 3) [-1, 1].forEach(sd => pier.add(mesh(cyl(.16, .16, 2, 8), mat('#6d4c41'), V(sd * ISLAND_PIER.w / 2, -.5, s))));
  // דקלים, סלעים, שיחים, צדפים וגחלי מדורה
  const rnd = (() => { let s = 42; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
  for (let i = 0; i < 16; i++){
    const a = rnd() * Math.PI * 2, r = 6 + rnd() * 15, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if ([...STATIONS, DIG].some(s => Math.hypot(s.x - ISLAND.x - x, s.z - ISLAND.z - z) < 3.5)) continue;
    const p = palm(4 + rnd() * 3, .15 + rnd() * .35); p.position.set(x, 0, z); p.rotation.y = rnd() * 6.3; g.add(p);
    solids.push({ x: ISLAND.x + x, z: ISLAND.z + z, hw: .35, hd: .35 });
  }
  for (let i = 0; i < 10; i++){
    const a = rnd() * Math.PI * 2, r = 10 + rnd() * 12, x = Math.cos(a) * r, z = Math.sin(a) * r, s = .6 + rnd() * 1.2;
    if ([...STATIONS, DIG].some(st => Math.hypot(st.x - ISLAND.x - x, st.z - ISLAND.z - z) < 3.5) || Math.abs(Math.atan2(z, x) - Math.atan2(dz, dx)) < .3) continue;
    const rk = mesh(new THREE.DodecahedronGeometry(s, 0), mat('#8d8d8d', { r: 1 }), V(x, s * .4, z)); rk.rotation.set(rnd(), rnd(), rnd()); g.add(rk);
    solids.push({ x: ISLAND.x + x, z: ISLAND.z + z, hw: s * .8, hd: s * .8 });
  }
  for (let i = 0; i < 14; i++){ const a = rnd() * 6.3, r = ISLAND.r - 2 - rnd() * 3; g.add(mesh(new THREE.SphereGeometry(.15, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(['#ffccbc', '#f8bbd0', '#fff9c4'][i % 3]), V(Math.cos(a) * r, .02, Math.sin(a) * r))); }
  const fire = new THREE.Group(); fire.position.set(4, 0, 4); g.add(fire);
  for (let i = 0; i < 5; i++) fire.add(mesh(cyl(.08, .08, 1, 6), mat('#5d4037'), V(0, .2, 0), [Math.PI / 2, i / 5 * Math.PI, 0]));
  const flame = mesh(new THREE.ConeGeometry(.35, .9, 10), mat('#ff9800', { e: '#ff6d00', ei: 1.5 }), V(0, .55, 0)); fire.add(flame); g.userData.flame = flame;
  // התחנות
  const st = {};
  STATIONS.forEach(s => {
    const o = new THREE.Group(); o.position.set(s.x - ISLAND.x, 0, s.z - ISLAND.z); o.rotation.y = Math.atan2(-(s.x - ISLAND.x), -(s.z - ISLAND.z)); g.add(o);
    if (s.n === 1){ const sk = mesh(new THREE.SphereGeometry(1.6, 18, 14), mat('#bdbdbd', { r: 1 }), V(0, 1.4, -1.2)); sk.scale.set(1, 1.1, .9); o.add(sk); [-.55, .55].forEach(x => o.add(mesh(new THREE.SphereGeometry(.42, 12, 10), mat('#212121'), V(x, 1.7, .1)))); o.add(mesh(new THREE.ConeGeometry(.25, .4, 3), mat('#212121'), V(0, 1.15, .2), [Math.PI, 0, 0])); }
    if (s.n === 2){ o.add(mesh(cyl(1.1, 1.2, 1, 18, 1), mat('#9e9e9e', { r: 1 }), V(0, .5, -1.2))); o.add(mesh(cyl(.9, .9, .05, 18), mat('#1565c0', { r: .1 }), V(0, .9, -1.2))); [-1, 1].forEach(x => o.add(mesh(box(.15, 2, .15), mat('#6d4c41'), V(x, 1.5, -1.2)))); o.add(mesh(box(2.4, .2, .2), mat('#6d4c41'), V(0, 2.5, -1.2))); o.add(mesh(cyl(.25, .2, .35, 10), mat('#8d6e63'), V(0, 1.7, -1.2))); }
    if (s.n === 3){ for (let i = 0; i < 3; i++){ const b = mesh(box(1.2, 1.2, 1.2), mat(['#8d6e63', '#a1887f', '#795548'][i], { r: .9 }), V(0, .6 + i * 1.2, -1.2)); o.add(b); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshStandardMaterial({ map: stoneTex(['😠', '😮', '😁'][i]) })); f.position.set(0, .6 + i * 1.2, -.59); o.add(f); } }
    if (s.n === 4){ const h = hull(7, 2.6, 1.3, '#5d4037', '#6d4c41'); h.position.set(0, .3, -2); h.rotation.set(.2, .6, .35); o.add(h); const m = mesh(cyl(.1, .12, 3.5, 8), mat('#4e342e'), V(.3, 1.6, -2), [0, 0, .7]); o.add(m); }
    // לוח אבן עם החידה, ונקודת מגע מולו
    const tab = mesh(box(1.4, 1, .2), mat('#a1887f', { r: 1 }), V(0, .7, .6), [-.2, 0, 0]); o.add(tab);
    const glow = mesh(new THREE.RingGeometry(1, 1.25, 32), mat('#ffd54f', { e: '#ffca28', ei: 1, t: .9, side: THREE.DoubleSide }), V(0, .08, 1.8), [-Math.PI / 2, 0, 0]); o.add(glow);
    const num = new THREE.Sprite(new THREE.SpriteMaterial({ map: stoneTex(['1️⃣', '2️⃣', '3️⃣', '4️⃣'][s.n - 1]), transparent: true })); num.scale.set(1, 1, 1); num.position.set(0, 4.3, -1); o.add(num);
    st[s.n] = { glow, tab, obj: o, front: V(s.x, 0, s.z).add(V(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y)).multiplyScalar(1.8)) };
    solids.push({ x: s.x - Math.sin(o.rotation.y) * 1.2, z: s.z - Math.cos(o.rotation.y) * 1.2, hw: 1.2, hd: 1.2 });
  });
  // מקום החפירה (X), והתיבה מתחת לאדמה
  const X = new THREE.Group(); X.position.set(DIG.x - ISLAND.x, .04, DIG.z - ISLAND.z); g.add(X);
  [Math.PI / 4, -Math.PI / 4].forEach(r => X.add(mesh(box(2.2, .05, .35), mat('#c62828', { e: '#b71c1c', ei: .5 }), V(0, 0, 0), [0, r, 0])));
  X.visible = false;
  const chest = new THREE.Group(); chest.position.set(DIG.x - ISLAND.x, -1.2, DIG.z - ISLAND.z); g.add(chest);
  chest.add(mesh(box(1.4, .8, .9), mat('#6d4c41', { r: .7 }), V(0, .4, 0))); chest.add(mesh(box(1.45, .12, .95), mat('#ffb300', { m: .7, r: .3 }), V(0, .2, 0)));
  const lid = new THREE.Group(); lid.position.set(0, .8, -.45); chest.add(lid);
  lid.add(mesh(cyl(.45, .45, 1.4, 14, 1), mat('#5d4037', { r: .7 }), V(0, 0, .45), [0, 0, Math.PI / 2]));
  const gold = new THREE.Group(); chest.add(gold);
  for (let i = 0; i < 30; i++) gold.add(mesh(cyl(.1, .1, .03, 12), mat('#ffd54f', { m: .9, r: .25, e: '#ffb300', ei: .3 }), V((Math.random() - .5) * 1.1, .8 + Math.random() * .1, (Math.random() - .5) * .6), [Math.random(), Math.random(), 0]));
  chest.visible = false;
  return { g, solids, stations: st, X, chest, lid, gold };
}
