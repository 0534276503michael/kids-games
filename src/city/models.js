// העיר: מפה, בניינים, רכבים ושלטים. הכול נבנה כאן מצורות פשוטות, בלי קבצי מודל.
// יחידה אחת = משבצת בחצר. הדמות בגובה של כמעט יחידה אחת. כל רכב פונה ל-+z.
import * as THREE from 'three';
import { mesh, mat, YARD } from '../place/models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 20) => new THREE.CylinderGeometry(rt, rb, h, s);

// ---------------- המפה ----------------
// רשת של 6x6 גושים. בין הגושים כבישים דו-סטריים. גוש = מדרכה + בניין או גן.
export const NB = 6, CELL = 24, HALF = NB * CELL / 2, ROAD = 9, LANE = 1.8, PARK = 3.6;
export const BLOCK = CELL - ROAD;           // 15: הגוש עם המדרכה
export const BUILD = BLOCK / 2 - 1.3;        // חצי רוחב של בניין
export const roadAt = i => -HALF + i * CELL; // מרכז הכביש ה-i (0..NB)
export const blockCenter = (bx, bz) => V(-HALF + CELL * bx + CELL / 2, 0, -HALF + CELL * bz + CELL / 2);
const SIDE = { n: V(0, 0, -1), s: V(0, 0, 1), e: V(1, 0, 0), w: V(-1, 0, 0) };

// מקומות בעיר. kind: home | shop | game | job | park. door: באיזה צד הכניסה
export const PLACES = [
  { id: 'home',    bx: 2, bz: 2, door: 's', kind: 'home', icon: '🏠', name: 'הבית שלי', color: '#ffcc80' },
  { id: 'clothes', bx: 3, bz: 2, door: 's', kind: 'shop', icon: '👕', name: 'חנות בגדים', color: '#f48fb1', cats: ['hat', 'glasses', 'outfit', 'back', 'shoes'] },
  { id: 'pets',    bx: 1, bz: 2, door: 's', kind: 'shop', icon: '🐾', name: 'חנות חיות', color: '#a5d6a7', cats: ['pet'] },
  { id: 'homeshop',bx: 2, bz: 3, door: 's', kind: 'shop', icon: '🛋️', name: 'חנות לבית ולחצר', color: '#ffe082', cats: ['house', 'yard', 'furni'] },
  { id: 'cars',    bx: 3, bz: 3, door: 's', kind: 'shop', icon: '🚗', name: 'סוכנות רכב', color: '#90caf9', cats: ['car', 'tool'] },
  { id: 'school',  bx: 1, bz: 1, door: 's', kind: 'game', icon: '🏫', name: 'בית הספר', color: '#ffab91', game: 'reading' },
  { id: 'maze',    bx: 4, bz: 1, door: 's', kind: 'game', icon: '🧩', name: 'מגדל המבוכים', color: '#ce93d8', game: 'maze' },
  { id: 'memory',  bx: 1, bz: 4, door: 's', kind: 'game', icon: '🃏', name: 'בית הזיכרון', color: '#80deea', game: 'memory' },
  { id: 'space',   bx: 4, bz: 4, door: 's', kind: 'game', icon: '🚀', name: 'תחנת החלל', color: '#b0bec5', game: 'skyroads' },
  { id: 'post',    bx: 2, bz: 1, door: 's', kind: 'job', icon: '📮', name: 'הדואר', color: '#ef9a9a', job: 'delivery' },
  { id: 'taxi',    bx: 3, bz: 4, door: 's', kind: 'job', icon: '🚕', name: 'תחנת מוניות', color: '#fff176', job: 'taxi' },
  { id: 'park1',   bx: 0, bz: 0, kind: 'park', name: 'גן השעשועים' },
  { id: 'park2',   bx: 5, bz: 5, kind: 'park', name: 'הגן הגדול' },
  { id: 'park3',   bx: 3, bz: 1, kind: 'park', name: 'גינה' },
  { id: 'park4',   bx: 0, bz: 3, kind: 'park', name: 'גינה' }
];
// כניסה: נקודה על המדרכה מול הדלת
export function doorOf(p){ const c = blockCenter(p.bx, p.bz), d = SIDE[p.door]; return c.add(d.clone().multiplyScalar(BUILD + .8)); }
export function doorDir(p){ return SIDE[p.door].clone(); }

// ---------------- טקסטורות ----------------
function canvasTex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let roadTexH = null, roadTexV = null, winTex = null;
function roadTex(vertical){
  // אספלט עם קו מקווקו באמצע וקווים לבנים בצדדים
  return canvasTex(64, 256, (x, w, h) => {
    x.fillStyle = '#4a4f57'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++){ x.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    x.fillStyle = '#ffd54f'; for (let y = 0; y < h; y += 64) x.fillRect(w / 2 - 2, y + 8, 4, 36);
    x.fillStyle = '#eceff1'; x.fillRect(3, 0, 2, h); x.fillRect(w - 5, 0, 2, h);
  });
}
function windowsTex(){
  return winTex ||= canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#5c7a99'; [[8, 10], [36, 10], [8, 38], [36, 38]].forEach(([a, b]) => x.fillRect(a, b, 20, 18));
    x.fillStyle = '#9ec9ef'; [[10, 12], [38, 12], [10, 40], [38, 40]].forEach(([a, b]) => x.fillRect(a, b, 7, 6));
  });
}
export function signTex(icon, text, color = '#ffffff'){
  return canvasTex(512, 150, (x, w, h) => {
    x.fillStyle = color; x.strokeStyle = '#263238'; x.lineWidth = 10;
    if (x.roundRect){ x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 30); x.fill(); x.stroke(); } else { x.fillRect(6, 6, w - 12, h - 12); x.strokeRect(6, 6, w - 12, h - 12); }
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#263238';
    x.font = 'bold 60px Rubik, Arial, sans-serif'; x.fillText(`${icon} ${text}`, w / 2, h / 2 + 4);
  });
}
function sign(icon, text, color, y, scale = 1){
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(icon, text, color), depthTest: true }));
  s.scale.set(9 * scale, 2.65 * scale, 1); s.position.y = y; return s;
}

// ---------------- הקרקע והכבישים ----------------
export function buildGround(){
  const g = new THREE.Group(), E = HALF + ROAD / 2;
  const water = mesh(new THREE.PlaneGeometry(600, 600), mat('#4fb3e8', { r: .3 })); water.rotation.x = -Math.PI / 2; water.position.y = -.6; water.castShadow = false; g.add(water);
  const land = mesh(box(E * 2 + 16, 1, E * 2 + 16), mat('#7cc855', { r: 1 })); land.position.y = -.5; land.castShadow = false; g.add(land);
  roadTexH ||= roadTex(); roadTexV ||= roadTex();
  const len = E * 2;
  for (let i = 0; i <= NB; i++){
    const tz = roadTexV.clone(); tz.wrapS = tz.wrapT = THREE.RepeatWrapping; tz.repeat.set(1, len / 12); tz.needsUpdate = true;
    const rv = mesh(new THREE.PlaneGeometry(ROAD, len), new THREE.MeshStandardMaterial({ map: tz, roughness: .95 }));
    rv.rotation.x = -Math.PI / 2; rv.position.set(roadAt(i), .01, 0); rv.castShadow = false; g.add(rv);
    const tx = roadTexH.clone(); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, len / 12); tx.needsUpdate = true;
    const rh = mesh(new THREE.PlaneGeometry(ROAD, len), new THREE.MeshStandardMaterial({ map: tx, roughness: .95 }));
    rh.rotation.set(-Math.PI / 2, 0, Math.PI / 2); rh.position.set(0, .012, roadAt(i)); rh.castShadow = false; g.add(rh);
  }
  // צמתים: אספלט נקי (בלי קווים) ומעברי חצייה
  const plain = mat('#4a4f57', { r: .95 }), zebra = mat('#f5f5f5', { r: .8 });
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++){
    const p = mesh(new THREE.PlaneGeometry(ROAD, ROAD), plain); p.rotation.x = -Math.PI / 2; p.position.set(roadAt(i), .02, roadAt(j)); p.castShadow = false; g.add(p);
    for (let k = -3; k <= 3; k++) [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dz]) => {
      const z = mesh(new THREE.PlaneGeometry(dx ? .9 : .5, dx ? .5 : .9), zebra); z.rotation.x = -Math.PI / 2; z.castShadow = false;
      const off = ROAD / 2 + .5;
      if (dx) z.position.set(roadAt(i) + dx * off, .021, roadAt(j) + k * .9); else z.position.set(roadAt(i) + k * .9, .021, roadAt(j) + dz * off);
      g.add(z);
    });
  }
  return g;
}

// ---------------- בניינים ----------------
const FILL = ['#ffcdd2', '#c5cae9', '#b2dfdb', '#fff9c4', '#d7ccc8', '#cfd8dc', '#f8bbd0', '#dcedc8', '#ffe0b2', '#b3e5fc'];
function rnd(seed){ let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
// בניין דירות רגיל: כמה קומות עם חלונות
function tower(w, h, d, color){
  const t = windowsTex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2))); t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ color, map: t, roughness: .8 });
  const g = new THREE.Group(), b = mesh(box(w, h, d), [m, m, mat(color), mat(color), m, m]); b.position.y = h / 2; g.add(b);
  const roof = mesh(box(w + .3, .3, d + .3), mat('#78909c')); roof.position.y = h + .15; g.add(roof);
  return g;
}
// בלוק אחד: מדרכה, ואז בניין מיוחד, גן או בניין רגיל. מחזיר גם את המכשולים (קופסאות) של הבלוק
export function buildBlock(bx, bz, place){
  const g = new THREE.Group(), c = blockCenter(bx, bz), solids = [];
  g.position.copy(c);
  const walk = mesh(box(BLOCK, .16, BLOCK), mat('#cfd3d6', { r: .95 })); walk.position.y = .08; walk.castShadow = false; g.add(walk);
  const r = rnd(bx * 7 + bz * 13 + 1), B = BUILD;
  const tree = (x, z, s = 1) => { const t = YARD.tree.build(); t.position.set(x, .16, z); t.scale.setScalar(1.4 * s); g.add(t); solids.push({ x: c.x + x, z: c.z + z, hw: .45, hd: .45 }); };
  // פנסי רחוב בפינות
  [[-1, -1], [1, 1]].forEach(([sx, sz]) => { const l = YARD.lamp.build(); l.position.set(sx * (BLOCK / 2 - .6), .16, sz * (BLOCK / 2 - .6)); l.scale.setScalar(1.6); g.add(l); });
  if (place?.kind === 'park'){
    const grass = mesh(box(BLOCK - 2, .2, BLOCK - 2), mat('#8bd16a', { r: 1 })); grass.position.y = .1; grass.castShadow = false; g.add(grass);
    const items = place.id === 'park1' ? ['swing', 'slide', 'carousel', 'seesaw'] : ['park2', 'park3', 'park4'].includes(place.id) ? [] : ['bench', 'fountain'];
    items.forEach((id, i) => { const it = YARD[id].build(); const a = i / items.length * Math.PI * 2 + .6; it.position.set(Math.cos(a) * 3.2, .2, Math.sin(a) * 3.2); it.scale.setScalar(1.1); g.add(it); });
    [[-5.4, -5.4], [5.4, -5.4], [-5.4, 5.4], [5.4, 5.4], [0, -5.6], [-5.6, 0]].forEach(([x, z]) => tree(x, z, 1.1));
    return { g, solids, place };
  }
  if (place){
    const col = place.color, d = doorDir(place);
    let h = 6;
    const body = new THREE.Group(); g.add(body);
    if (place.kind === 'home'){
      // כיכר עם שער גדול "הביתה" ומזרקה
      const plaza = mesh(box(BLOCK - 1.4, .2, BLOCK - 1.4), mat('#f3e5ab', { r: .9 })); plaza.position.y = .1; plaza.castShadow = false; g.add(plaza);
      const f = YARD.fountain.build(); f.scale.setScalar(1.6); f.position.set(0, .2, -1.5); g.add(f); solids.push({ x: c.x, z: c.z - 1.5, hw: 1.6, hd: 1.6 });
      const arch = new THREE.Group(), pm = mat('#8d6e63');
      [-1.6, 1.6].forEach(x => arch.add(mesh(box(.5, 3.4, .5), pm, V(x, 1.7, 0))));
      arch.add(mesh(new THREE.TorusGeometry(1.6, .28, 10, 24, Math.PI), mat('#ff8a65'), V(0, 3.4, 0)));
      arch.position.copy(d.clone().multiplyScalar(B - .4)); arch.rotation.y = Math.atan2(d.x, d.z); g.add(arch);
      [[-4.8, 4.8], [4.8, 4.8], [-4.8, -4.8], [4.8, -4.8]].forEach(([x, z]) => tree(x, z));
      const s = sign(place.icon, place.name, col, 7, .8); s.position.z = -3.5; g.add(s);
      return { g, solids, place };
    }
    // חנות / משחק / עבודה: בניין צבעוני עם גגון, חלון ראווה, דלת ושלט
    const w = B * 2 - .4;
    if (place.id === 'maze'){ h = 13; } else if (place.id === 'space'){ h = 7; } else if (place.id === 'school'){ h = 7; }
    const b = tower(w, h, w, col); body.add(b);
    solids.push({ x: c.x, z: c.z, hw: B, hd: B, h: h + .3 });
    const front = new THREE.Group(); front.rotation.y = Math.atan2(d.x, d.z); front.position.copy(d.clone().multiplyScalar(w / 2)); g.add(front);
    front.add(mesh(box(1.8, 2.4, .2), mat('#5d4037'), V(0, 1.2, .05)));
    front.add(mesh(box(5.6, .25, 1.4), mat(col, { r: .5 }), V(0, 2.9, .6)));
    [-2.4, 2.4].forEach(x => front.add(mesh(box(1.8, 1.6, .12), mat('#b3e5fc', { r: .1, m: .2 }), V(x, 1.4, .1))));
    if (place.id === 'space'){ const r2 = mesh(new THREE.ConeGeometry(1.2, 4, 16), mat('#eceff1'), V(0, h + 2, 0)); body.add(r2); body.add(mesh(cyl(1.2, 1.2, 3), mat('#ef5350'), V(0, h + -.5 + 1, 0))); }
    if (place.id === 'school'){ const bell = mesh(box(2, 2, 2), mat('#d84315'), V(0, h + 1, 0)); body.add(bell); body.add(mesh(new THREE.ConeGeometry(1.7, 1.6, 4), mat('#bf360c'), V(0, h + 2.8, 0), [0, Math.PI / 4, 0])); h += 3; }
    if (place.id === 'taxi'){ body.add(mesh(box(3, 1, 1.2), mat('#ffeb3b', { e: '#ffeb3b', ei: .3 }), V(0, h + .6, 0))); }
    const s = sign(place.icon, place.name, '#ffffff', h + 2.4, 1); g.add(s);
    return { g, solids, place };
  }
  // בניין רגיל: אחד או שניים, בגבהים שונים. על הבניין הדרומי (שרואים) יש סולם לגג, ועל הגג הפתעות
  const two = r() > .5, color = FILL[Math.floor(r() * FILL.length)], W = B * 2 - .4, extras = [], ladders = [];
  const towers = two
    ? [{ z: -B / 2, d: B - .3, h: 5 + Math.floor(r() * 8), col: color }, { z: B / 2, d: B - .3, h: 5 + Math.floor(r() * 8), col: FILL[Math.floor(r() * FILL.length)] }]
    : [{ z: 0, d: W, h: 6 + Math.floor(r() * 9), col: color }];
  towers.forEach(tw => {
    const t = tower(W, tw.h, tw.d, tw.col); t.position.z = tw.z; g.add(t);
    solids.push({ x: c.x, z: c.z + tw.z, hw: W / 2, hd: tw.d / 2, h: tw.h + .3, roof: true });
  });
  // הסולם: על הפנים הדרומיים של הבניין הדרומי, בצד ימין
  const st = towers[towers.length - 1], face = st.z + st.d / 2, lx = W / 2 - 1.2, lh = st.h + .3;
  const lad = new THREE.Group(), lm = mat('#ffb300', { r: .5, m: .3 });
  [-.32, .32].forEach(x => lad.add(mesh(box(.09, lh + .9, .09), lm, V(x, (lh + .9) / 2, 0))));
  for (let y = .35; y < lh + .8; y += .45) lad.add(mesh(box(.64, .06, .07), lm, V(0, y, 0)));
  [-.32, .32].forEach(x => lad.add(mesh(new THREE.TorusGeometry(.32, .045, 8, 16, Math.PI), lm, V(0, lh + .9, .0), [0, 0, 0])));
  lad.position.set(lx, 0, face + .12); g.add(lad);
  ladders.push({ x: c.x + lx, zb: c.z + face + .55, zt: c.z + face - .7, h: lh, solid: solids[solids.length - 1], mesh: lad });
  // על הגג: טרמפולינה, מנחת מסוקים או בריכה (לפעמים)
  const pick = r(), roofY = lh, rc = V(0, roofY, st.z - .5);
  const roofObj = new THREE.Group(); g.add(roofObj);
  if (pick < .35){ const tr = YARD.trampoline.build(); tr.scale.setScalar(1.6); tr.position.copy(rc); roofObj.add(tr); extras.push({ kind: 'tramp', x: c.x + rc.x, z: c.z + rc.z, y: roofY, obj: roofObj }); }
  else if (pick < .6){ roofObj.add(helipad(rc)); extras.push({ kind: 'helipad', x: c.x + rc.x, z: c.z + rc.z, y: roofY, solid: solids[solids.length - 1] }); }
  else if (pick < .75){ const pl = YARD.pool.build(); pl.scale.setScalar(1.3); pl.position.copy(rc); roofObj.add(pl); }
  ladders[ladders.length - 1].roof = { obj: roofObj, at: rc.clone().add(c), kind: pick < .35 ? 'tramp' : pick < .6 ? 'helipad' : pick < .75 ? 'pool' : 'none' };
  extras.push({ kind: 'roofstar', x: c.x - 2, z: c.z + st.z - 1, y: roofY });
  // כניסה לבניין: דלת עץ עם זכוכית, גגון, שטיח, מספר ומנורה. נכנסים פשוט בהליכה לדלת
  const ex = -W / 2 + 1.7, door = new THREE.Group(); door.position.set(ex, 0, face); g.add(door);
  door.add(mesh(box(1.5, 2.3, .12), mat('#5d4037', { r: .5 }), V(0, 1.15, .02)));
  door.add(mesh(box(1.2, 2.1, .06), mat('#3e2723', { r: .6 }), V(0, 1.05, .07)));
  [-.28, .28].forEach(x => door.add(mesh(box(.42, 1.1, .02), mat('#b3e5fc', { r: .1, m: .2 }), V(x, 1.35, .11))));
  door.add(mesh(new THREE.SphereGeometry(.05, 8, 6), mat('#ffd54f', { m: .8, r: .2 }), V(.45, 1.05, .13)));
  door.add(mesh(box(2, .12, .9), mat(st.col, { r: .5 }), V(0, 2.55, .45))); door.add(mesh(box(2.1, .05, .95), mat('#455a64'), V(0, 2.62, .45)));
  door.add(mesh(box(1.4, .03, .8), mat('#6d4c41', { r: 1 }), V(0, .17, .55)));
  door.add(mesh(box(.3, .3, .05), mat('#ffe082', { e: '#ffca28', ei: .7 }), V(1.05, 2.1, .08)));
  const plate = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('🏢', String(bx * 10 + bz + 1), '#ffffff') })); plate.scale.set(1.6, .47, 1); plate.position.set(0, 3.05, .2); door.add(plate);
  const entrances = [{ x: c.x + ex, z: c.z + face + .75, seed: bx * 31 + bz * 7 + 3, name: `בניין ${bx * 10 + bz + 1}` }];
  return { g, solids, place: null, ladders, extras, entrances };
}

// מנחת מסוקים: עיגול כהה עם טבעת צהובה ו-H גדולה
export function helipad(at){
  const g = new THREE.Group(); g.position.set(at.x, at.y, at.z);
  const hp = mesh(new THREE.CircleGeometry(2.4, 32), mat('#37474f', { r: .9 })); hp.rotation.x = -Math.PI / 2; hp.position.y = .02; hp.castShadow = false; g.add(hp);
  const hh = mesh(new THREE.RingGeometry(1.8, 2.05, 32), mat('#ffd54f')); hh.rotation.x = -Math.PI / 2; hh.position.y = .03; hh.castShadow = false; g.add(hh);
  const w = mat('#fafafa'); [[-.55, 0, .22, 1.6], [.55, 0, .22, 1.6], [0, 0, 1.1, .22]].forEach(([x, z, a, b]) => { const pl = mesh(new THREE.PlaneGeometry(a, b), w); pl.rotation.x = -Math.PI / 2; pl.position.set(x, .035, z); pl.castShadow = false; g.add(pl); });
  return g;
}
// מסוק: גוף עגול, תא זכוכית, זנב עם רוטור קטן, להבים ומגלשיים
export function buildHeli(color = '#e53935'){
  const g = new THREE.Group(), body = mat(color, { r: .35, m: .2 }), dark = mat('#263238', { r: .6 });
  const b = mesh(new THREE.SphereGeometry(1, 20, 14), body, V(0, 1.25, 0)); b.scale.set(1, .85, 1.5); g.add(b);
  const gl = mesh(new THREE.SphereGeometry(.8, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#81d4fa', { r: .05, m: .3, t: .8 }), V(0, 1.3, .75)); gl.rotation.x = Math.PI / 2.6; g.add(gl);
  g.add(mesh(new THREE.CylinderGeometry(.14, .25, 3.2, 10), body, V(0, 1.45, -2.3), [Math.PI / 2, 0, 0]));
  g.add(mesh(box(.08, .9, .6), body, V(0, 1.85, -3.8)));
  const tr = new THREE.Group(); tr.position.set(.12, 1.85, -3.8); g.add(tr); [0, Math.PI / 2].forEach(r => tr.add(mesh(box(.04, 1, .12), dark, V(0, 0, 0), [r, 0, 0])));
  g.add(mesh(new THREE.CylinderGeometry(.08, .08, .4, 8), dark, V(0, 2.2, 0)));
  const rot = new THREE.Group(); rot.position.set(0, 2.42, 0); g.add(rot);
  for (let i = 0; i < 4; i++){ const bl = mesh(box(.22, .04, 3.6), dark, V(0, 0, 1.8)); const arm = new THREE.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(bl); rot.add(arm); }
  [-.75, .75].forEach(x => { g.add(mesh(new THREE.CylinderGeometry(.06, .06, 2.6, 8), dark, V(x, .1, .1), [Math.PI / 2, 0, 0])); [-.6, .7].forEach(z => g.add(mesh(new THREE.CylinderGeometry(.04, .04, .55, 6), dark, V(x * .8, .38, z), [0, 0, x > 0 ? -.3 : .3]))); });
  g.add(mesh(box(.3, .3, .05), mat('#fffde7', { e: '#fff59d', ei: .8 }), V(0, 1, 1.45)));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData = { rotor: rot, tail: tr, wheels: [], T: { len: 4.4, w: 2, max: 20, name: 'מסוק', heli: true } };
  return g;
}

// ---------------- רכבים ----------------
// סוגים: מכונית רגילה, קטנה, טנדר, אוטובוס (רק תנועה) ורכבים שקונים בחנות
export const CAR_TYPES = {
  sedan:          { len: 3.2, w: 1.6, max: 13, name: 'מכונית' },
  hatch:          { len: 2.7, w: 1.5, max: 12, name: 'מכונית קטנה' },
  van:            { len: 3.6, w: 1.7, max: 11, name: 'טנדר' },
  bus:            { len: 6.5, w: 2.1, max: 8, name: 'אוטובוס' },
  'car-scooter':  { len: 1.7, w: .7, max: 12, open: true, name: 'קטנוע' },
  'car-jeep':     { len: 3.3, w: 1.8, max: 15, name: "ג'יפ" },
  'car-sport':    { len: 3.4, w: 1.7, max: 20, name: 'מכונית מרוץ' },
  'car-icecream': { len: 3.8, w: 1.8, max: 11, name: 'משאית גלידה' },
  'car-fire':     { len: 4.4, w: 1.9, max: 13, name: 'כבאית' },
  'car-monster':  { len: 3.6, w: 2.2, max: 15, name: 'מכונית מפלצת' },
  // הפרס של המשימה הרביעית בעיר העתיד: טסה כמו מסוק, ונוחתת בכל מקום פנוי
  skycar:         { len: 3.4, w: 1.8, max: 22, name: 'מכונית מעופפת', heli: true, sky: true },
  // המערב הפרוע: סוס (רוכבים עליו, כמו קטנוע) ועגלה מכוסה שסוס מושך (רק תנועה בעיר)
  horse:          { len: 2, w: .8, max: 13, open: true, horse: true, name: 'סוס' },
  wagon:          { len: 5, w: 1.9, max: 8, name: 'עגלה' }
};
// צבעי הסוסים (אפשר להחליף באורווה) והאוכפים
export const HORSE_COATS = { brown: ['#8d5524', '#3e2723', 'חום'], black: ['#2b2b2b', '#111111', 'שחור'], white: ['#f2efe9', '#bdbdbd', 'לבן'], gold: ['#d4a24c', '#fff3e0', 'זהוב'], spotted: ['#f5f5f5', '#5d4037', 'מנומר'] };
export const SADDLES = { 'saddle-brown': '#6d4c41', 'saddle-red': '#c62828', 'saddle-blue': '#1565c0', 'saddle-gold': '#ffb300' };
export const CAR_COLORS = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#fb8c00', '#00acc1', '#f5f5f5', '#37474f', '#ec407a'];

// המכונית המעופפת: גוף מעוגל עם כיפת זכוכית, וארבעה מנועי טבעת זוהרים (במקום גלגלים)
function buildSkycar(color){
  const g = new THREE.Group(), paint = mat(color, { r: .3, m: .4 }), T = CAR_TYPES.skycar;
  const b = mesh(new THREE.SphereGeometry(1, 24, 16), paint, V(0, .75, 0)); b.scale.set(.95, .45, 1.7); g.add(b);
  const dome = mesh(new THREE.SphereGeometry(.75, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#b3e5fc', { r: .05, m: .3, t: .7 }), V(0, .95, -.1)); dome.scale.set(1, .8, 1.3); g.add(dome);
  const rotor = new THREE.Group(); g.add(rotor);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => { const r = mesh(new THREE.TorusGeometry(.38, .09, 8, 24), mat('#eceff1', { m: .6, r: .3 }), V(x * 1.05, .55, z * 1.15), [Math.PI / 2, 0, 0]); g.add(r);
    const glow = mesh(new THREE.CircleGeometry(.32, 20), new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: .8, side: THREE.DoubleSide }), V(x * 1.05, .5, z * 1.15), [Math.PI / 2, 0, 0]); rotor.add(glow); });
  [-.4, .4].forEach(x => g.add(mesh(box(.3, .1, .06), mat('#fffde7', { e: '#fff59d', ei: .8 }), V(x, .8, 1.68))));
  const tail = new THREE.Group(); g.add(tail);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData = { rotor, tail, wheels: [], T };
  return g;
}

// סוס: גוף, צוואר, ראש, רעמה, זנב ו-4 רגליים שזזות בדהירה (userData.legs). color = צבע הפרווה (או מפתח של HORSE_COATS)
export function buildHorse(color = 'brown', saddle = '#6d4c41'){
  const coat = HORSE_COATS[color] || [color, '#3e2723'], fur = mat(coat[0], { r: .8 }), hair = mat(coat[1], { r: .9 }), hoof = mat('#212121', { r: .9 });
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const torso = mesh(new THREE.CapsuleGeometry(.3, .75, 6, 14), fur, V(0, .82, 0), [Math.PI / 2, 0, 0]); body.add(torso);
  if (color === 'spotted') [[.2, .9, .2], [-.22, .85, -.25], [.15, .75, -.4], [-.1, 1, .35]].forEach(([x, y, z]) => body.add(mesh(new THREE.SphereGeometry(.13, 10, 8), hair, V(x, y, z))));
  const neck = new THREE.Group(); neck.position.set(0, .98, .5); neck.rotation.x = .65; body.add(neck);
  neck.add(mesh(cyl(.13, .2, .62, 12), fur, V(0, .26, 0)));
  neck.add(mesh(box(.07, .5, .2), hair, V(0, .3, -.12)));                       // רעמה
  const head = new THREE.Group(); head.position.set(0, .58, .04); head.rotation.x = 1; neck.add(head);
  head.add(mesh(box(.22, .5, .26), fur, V(0, .18, .05)));
  head.add(mesh(box(.2, .16, .22), mat(coat[1] === '#111111' ? '#424242' : '#5d4037', { r: .8 }), V(0, .45, .07)));
  [-1, 1].forEach(s => { head.add(mesh(new THREE.ConeGeometry(.05, .16, 6), fur, V(s * .08, -.12, -.02), [-.3, 0, 0])); head.add(mesh(new THREE.SphereGeometry(.035, 8, 6), mat('#111111'), V(s * .115, .12, .12))); });
  const tail = mesh(cyl(.05, .1, .6, 8), hair, V(0, .82, -.8), [-.5, 0, 0]); body.add(tail);
  // האוכף והמושכות
  body.add(mesh(box(.5, .08, .45), mat(saddle, { r: .6 }), V(0, 1.13, -.05)));
  body.add(mesh(box(.54, .3, .05), mat(saddle, { r: .6 }), V(0, .98, -.05)));
  body.add(mesh(box(.2, .12, .06), mat(saddle, { r: .6 }), V(0, 1.2, .14)));
  const legs = [[-.16, .42], [.16, .42], [-.16, -.42], [.16, -.42]].map(([x, z]) => {
    const l = new THREE.Group(); l.position.set(x, .72, z); body.add(l);
    l.add(mesh(cyl(.07, .055, .62, 8), fur, V(0, -.31, 0))); l.add(mesh(cyl(.07, .075, .1, 8), hoof, V(0, -.64, 0))); return l; });
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData = { wheels: [], legs, body, head: neck, tail, seat: V(0, 1.17, -.05), T: CAR_TYPES.horse, coat: color, saddle };
  return g;
}
// הדהירה: רגליים, ראש וזנב לפי המהירות. gait נצבר עם המרחק
export function stepHorse(g, speed, dt, jumpY = 0){
  const u = g.userData; if (!u.legs) return;
  const a = Math.min(1, Math.abs(speed) / 9); u.gait = (u.gait || 0) + dt * (4 + Math.abs(speed) * .9);
  const ph = [0, Math.PI, Math.PI * .5, Math.PI * 1.5];
  u.legs.forEach((l, i) => l.rotation.x = jumpY > .05 ? (i < 2 ? -.9 : .8) : Math.sin(u.gait + ph[i]) * .7 * a);
  u.body.position.y = jumpY > .05 ? 0 : Math.abs(Math.sin(u.gait)) * .06 * a;
  u.head.rotation.x = .65 + Math.sin(u.gait * 2) * .08 * a; u.tail.rotation.x = -.5 - a * .5 + Math.sin(u.gait * 1.3) * .1;
}
// עגלה מכוסה (בד לבן), 4 גלגלי עץ, וסוס מקדימה
function buildWagon(color){
  const g = new THREE.Group(), wood = mat('#8d6e63', { r: .8 }), dark = mat('#5d4037', { r: .9 }), wheels = [];
  g.add(mesh(box(1.5, .45, 2.6), wood, V(0, .85, -1.1)));
  const cover = mesh(cyl(.85, .85, 2.5, 18, 1, true, -Math.PI / 2, Math.PI), mat('#fbf6e9', { r: .9, side: THREE.DoubleSide }), V(0, 1.08, -1.1), [Math.PI / 2, 0, 0]); cover.rotation.set(Math.PI / 2, Math.PI / 2, 0); g.add(cover);
  [-1, 1].forEach(s => [-.15, -2.05].forEach(z => { const w = new THREE.Group(); w.position.set(s * .8, .5, z); const m = mesh(cyl(.5, .5, .1, 14), dark, V(0, 0, 0), [0, 0, Math.PI / 2]); w.add(m);
    for (let k = 0; k < 4; k++) w.add(mesh(box(.06, .9, .04), wood, V(0, 0, 0), [k * Math.PI / 4, 0, 0])); g.add(w); wheels.push(w); }));
  g.add(mesh(box(.08, .08, 1.2), dark, V(-.3, .75, .6))); g.add(mesh(box(.08, .08, 1.2), dark, V(.3, .75, .6)));
  const h = buildHorse(color || 'brown'); h.position.z = 1.4; g.add(h);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData = { wheels: wheels.map(w => w), wheelSpin: true, horse: h, T: CAR_TYPES.wagon };
  return g;
}

export function buildCar(type, color = '#e53935'){
  if (type === 'skycar') return buildSkycar(color);
  if (type === 'horse') return buildHorse(HORSE_COATS[color] ? color : 'brown');
  if (type === 'wagon') return buildWagon(HORSE_COATS[color] ? color : ['brown', 'black', 'white', 'gold'][Math.floor(Math.random() * 4)]);
  const T = CAR_TYPES[type] || CAR_TYPES.sedan, g = new THREE.Group(), L = T.len, W = T.w;
  const paint = mat(color, { r: .35, m: .2 }), glass = mat('#90caf9', { r: .1, m: .3 }), dark = mat('#263238', { r: .8 }), tire = mat('#212121', { r: .9 });
  const wheels = [];
  const wheel = (x, z, r = .34, wd = .26) => { const p = new THREE.Group(); p.position.set(x, r, z); const m = mesh(cyl(r, r, wd, 16), tire); m.rotation.z = Math.PI / 2; p.add(m); const hub = mesh(cyl(r * .45, r * .45, wd + .02, 10), mat('#cfd8dc', { m: .5 })); hub.rotation.z = Math.PI / 2; p.add(hub); g.add(p); wheels.push(m); return p; };
  const lights = () => { [-W / 2 + .3, W / 2 - .3].forEach(x => { g.add(mesh(box(.3, .16, .06), mat('#fffde7', { e: '#fff59d', ei: .6 }), V(x, .65, L / 2 + .01))); g.add(mesh(box(.28, .14, .06), mat('#e53935', { e: '#e53935', ei: .4 }), V(x, .65, -L / 2 - .01))); }); };
  if (type === 'car-scooter'){
    g.add(mesh(box(.5, .3, 1.3), paint, V(0, .5, 0)));
    g.add(mesh(box(.45, .5, .25), paint, V(0, .75, .5)));
    g.add(mesh(cyl(.04, .04, .7), dark, V(0, 1.1, .6)));
    g.add(mesh(box(.7, .05, .05), dark, V(0, 1.42, .6)));
    g.add(mesh(box(.42, .14, .6), dark, V(0, .72, -.25)));
    wheel(0, .6, .26, .14); wheel(0, -.55, .26, .14);
    g.userData = { wheels, seat: V(0, .78, -.2), T }; return g;
  }
  if (type === 'bus'){
    g.add(mesh(box(W, 1.9, L), mat('#fdd835', { r: .4 }), V(0, 1.4, 0)));
    for (let i = 0; i < 5; i++) [-1, 1].forEach(s => g.add(mesh(box(.04, .6, .9), glass, V(s * (W / 2 + .01), 1.75, -2.4 + i * 1.15))));
    g.add(mesh(box(W - .2, .8, .05), glass, V(0, 1.7, L / 2 + .01)));
    [[-.9, 2.2], [.9, 2.2], [-.9, -2.2], [.9, -2.2]].forEach(([x, z]) => wheel(x, z, .42, .3));
    lights(); g.userData = { wheels, T }; return g;
  }
  const lift = type === 'car-monster' ? .7 : 0, r = type === 'car-monster' ? .7 : type === 'car-jeep' ? .42 : .34;
  const bodyH = type === 'car-sport' ? .42 : type === 'van' || type === 'car-icecream' || type === 'car-fire' ? .9 : .55;
  const by = r + .05 + lift;
  g.add(mesh(box(W, bodyH, L), paint, V(0, by + bodyH / 2, 0)));
  if (type === 'car-sport'){
    g.add(mesh(box(W - .3, .38, L * .38), glass, V(0, by + bodyH + .17, -.2)));
    g.add(mesh(box(W, .08, .5), dark, V(0, by + bodyH + .42, -L / 2 + .25)));
    [-.25, .25].forEach(x => g.add(mesh(box(.06, .3, .06), dark, V(x * W, by + bodyH + .2, -L / 2 + .25))));
    g.add(mesh(box(.3, .02, L * .9), mat('#ffffff'), V(0, by + bodyH + .005, 0)));
  } else if (type === 'van' || type === 'car-icecream' || type === 'car-fire'){
    g.add(mesh(box(W - .1, .55, L * .3), glass, V(0, by + bodyH + .26, L * .3)));
    g.add(mesh(box(W, .55, L * .62), paint, V(0, by + bodyH + .27, -L * .16)));
    if (type === 'car-icecream'){
      const cone = mesh(new THREE.ConeGeometry(.35, 1, 14), mat('#ffcc80'), V(0, by + bodyH + 1.1, -L * .15), [Math.PI, 0, 0]); g.add(cone);
      g.add(mesh(new THREE.SphereGeometry(.42, 14, 10), mat('#f48fb1'), V(0, by + bodyH + 1.65, -L * .15)));
      [-1, 1].forEach(s => g.add(mesh(box(.02, .4, L * .5), mat('#80deea'), V(s * (W / 2 + .01), by + bodyH * .6, -L * .15))));
    }
    if (type === 'car-fire'){
      const lad = new THREE.Group(); lad.position.set(0, by + bodyH + .6, -L * .2); lad.rotation.x = -.08; g.add(lad);
      [-.3, .3].forEach(x => lad.add(mesh(box(.06, .06, L * .7), mat('#cfd8dc', { m: .5 }), V(x, 0, 0))));
      for (let i = 0; i < 8; i++) lad.add(mesh(box(.6, .05, .05), mat('#cfd8dc', { m: .5 }), V(0, 0, -L * .33 + i * L * .09)));
      g.add(mesh(box(.5, .14, .2), mat('#2196f3', { e: '#2196f3', ei: .8 }), V(0, by + bodyH + .62, L * .32)));
      [-1, 1].forEach(s => g.add(mesh(box(.02, .1, L * .9), mat('#ffffff'), V(s * (W / 2 + .01), by + bodyH * .5, 0))));
    }
  } else {
    // מכונית רגילה, קטנה, ג'יפ ומפלצת: תא נוסעים עם חלונות
    const cl = type === 'hatch' ? L * .55 : L * .5, cz = type === 'hatch' ? -L * .08 : -L * .05;
    g.add(mesh(box(W - .18, .5, cl), paint, V(0, by + bodyH + .25, cz)));
    g.add(mesh(box(W - .12, .38, cl * .9), glass, V(0, by + bodyH + .27, cz)));
    g.add(mesh(box(W - .3, .06, cl - .1), paint, V(0, by + bodyH + .5, cz)));
    if (type === 'car-jeep'){ g.add(mesh(cyl(.4, .4, .3, 16), tire, V(0, by + .5, -L / 2 - .18), [Math.PI / 2, 0, 0])); [-1, 1].forEach(s => g.add(mesh(box(.06, .06, cl), dark, V(s * (W / 2 - .15), by + bodyH + .58, cz)))); }
  }
  const wx = W / 2 - (type === 'car-monster' ? -.1 : .05), wz = L / 2 - (type === 'car-monster' ? .7 : .6);
  [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]].forEach(([x, z]) => wheel(x, z, r, type === 'car-monster' ? .55 : .26));
  if (type === 'car-monster') [-1, 1].forEach(s => g.add(mesh(box(.12, .12, L * .8), dark, V(s * .4, r + .2, 0))));
  lights();
  g.userData = { wheels, T };
  return g;
}

// נוסע / הולך רגל: דמות מוכנה מבחוץ, כאן רק "סימן" מעל הראש
export function marker(color = '#ffd54f'){
  const g = new THREE.Group();
  const ring = mesh(new THREE.RingGeometry(1.05, 1.35, 40), mat(color, { t: .85, side: THREE.DoubleSide, e: color, ei: .6 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .2; ring.castShadow = false; g.add(ring);
  const beam = mesh(cyl(1.05, 1.05, 2.4, 32, 1), mat(color, { t: .18, side: THREE.DoubleSide, e: color, ei: .4 })); beam.position.y = 1.3; beam.castShadow = false; g.add(beam);
  g.userData.ring = ring; return g;
}
