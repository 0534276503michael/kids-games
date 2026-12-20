// המערב הפרוע (העולם השלישי): אותו מנוע ואותה רשת של גושים, אבל עיירת בוקרים במדבר:
// רחובות עפר, מדרכות עץ, בנייני עץ עם חזית גבוהה ומרפסת, קקטוסים, צוקים אדומים ורכבת קיטור.
// במקום מכוניות יש סוסים ועגלות (models.js: buildHorse / buildCar('wagon')).
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';
import { NB, HALF, ROAD, CELL, roadAt, BLOCK, BUILD, blockCenter, doorDir, signTex, PLACES } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function rndW(seed){ let s = seed * 6007 + 211; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

export const WEST_SKY = '#ffd8a8', WEST_FOG = '#f6d3a1';
const WOOD = ['#a0522d', '#8b5a2b', '#b5651d', '#c19a6b', '#9e3b2b', '#5f8a8b', '#7b5e57', '#b08d57'];

// המקומות בעיירה: אותם מקומות כמו בעיר, בשמות ובצבעים של המערב. האורווה במקום סוכנות הרכב, תחנת השריף והבנק
const OVER = {
  home:     { color: '#d7a86e' },
  clothes:  { icon: '🤠', name: 'חנות הבוקרים', color: '#c97b63' },
  pets:     { color: '#9ccc65' },
  homeshop: { icon: '🏪', name: 'החנות הכללית', color: '#e0b25c' },
  cars:     { icon: '🐴', name: 'האורווה', color: '#b23a2e', cats: ['horsecoat', 'saddle'] },
  school:   { name: 'בית הספר הקטן', color: '#d84315' },
  maze:     { icon: '⛏️', name: 'המכרה הישן', color: '#8d6e63' },
  memory:   { color: '#4db6ac' },
  space:    { icon: '🔭', name: 'מצפה הכוכבים', color: '#7986cb' },
  post:     { color: '#c62828' },
  taxi:     { icon: '⭐', name: 'תחנת השריף', color: '#a1887f', kind: 'talk', talk: 'sheriff', job: undefined },
  park3:    { door: 's', kind: 'talk', talk: 'bank', icon: '🏦', name: 'הבנק', color: '#bcaaa4' }
};
export const WEST_PLACES = PLACES.map(p => OVER[p.id] ? { ...p, ...OVER[p.id] } : p);

// ---------- הקרקע: מדבר חולי, רחובות עפר עם פסי גלגלים ומדרכות עץ ----------
let dirtTex = null, sandTex = null;
function dirt(){
  return dirtTex ||= canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#c8a06a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++){ x.fillStyle = Math.random() < .5 ? 'rgba(120,80,40,.18)' : 'rgba(255,240,200,.18)'; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    x.fillStyle = 'rgba(110,70,35,.28)'; [18, 26, 38, 46].forEach(px => x.fillRect(px, 0, 3, h)); });
}
function sand(){
  return sandTex ||= canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#e6c48c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++){ x.fillStyle = Math.random() < .5 ? 'rgba(170,120,60,.15)' : 'rgba(255,245,215,.2)'; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
}
export function buildWestGround(){
  const g = new THREE.Group(), len = HALF * 2 + ROAD;
  const st = sand().clone(); st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(60, 60); st.needsUpdate = true;
  const desert = mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: st, roughness: 1 })); desert.rotation.x = -Math.PI / 2; desert.position.y = -.02; desert.castShadow = false; desert.receiveShadow = true; g.add(desert);
  for (let i = 0; i <= NB; i++){
    const tv = dirt().clone(); tv.wrapS = tv.wrapT = THREE.RepeatWrapping; tv.repeat.set(1, len / 16); tv.needsUpdate = true;
    const rv = mesh(new THREE.PlaneGeometry(ROAD, len), new THREE.MeshStandardMaterial({ map: tv, roughness: 1 })); rv.rotation.x = -Math.PI / 2; rv.position.set(roadAt(i), .01, 0); rv.castShadow = false; rv.receiveShadow = true; g.add(rv);
    const th = dirt().clone(); th.wrapS = th.wrapT = THREE.RepeatWrapping; th.repeat.set(1, len / 16); th.needsUpdate = true;
    const rh = mesh(new THREE.PlaneGeometry(ROAD, len), new THREE.MeshStandardMaterial({ map: th, roughness: 1 })); rh.rotation.set(-Math.PI / 2, 0, Math.PI / 2); rh.position.set(0, .012, roadAt(i)); rh.castShadow = false; rh.receiveShadow = true; g.add(rh);
  }
  return g;
}

// ---------- פריטים קטנים ----------
export function cactus(s = 1){
  const g = new THREE.Group(), m = mat('#4e8b3a', { r: .8 });
  g.add(mesh(cyl(.28, .32, 2.6, 10), m, V(0, 1.3, 0))); g.add(mesh(new THREE.SphereGeometry(.28, 10, 8), m, V(0, 2.6, 0)));
  [[-1, 1.2, .9], [1, 1.6, .7]].forEach(([sx, y, h]) => { g.add(mesh(cyl(.16, .16, .55, 8), m, V(sx * .38, y, 0), [0, 0, Math.PI / 2])); g.add(mesh(cyl(.16, .18, h, 8), m, V(sx * .62, y + h / 2, 0))); g.add(mesh(new THREE.SphereGeometry(.16, 8, 6), m, V(sx * .62, y + h, 0))); });
  g.scale.setScalar(s); return g;
}
function barrel(){ const g = new THREE.Group(); g.add(mesh(cyl(.32, .32, .8, 12), mat('#8d6e63', { r: .8 }), V(0, .4, 0))); [.15, .65].forEach(y => g.add(mesh(cyl(.335, .335, .06, 12), mat('#424242', { m: .5 }), V(0, y, 0)))); return g; }
function hay(){ const g = new THREE.Group(), m = mat('#e8c547', { r: 1 }); g.add(mesh(box(1.8, .7, 1.2), m, V(0, .35, 0))); g.add(mesh(box(1, .6, 1), m, V(.1, 1, 0))); return g; }
function hitch(){ const g = new THREE.Group(), w = mat('#6d4c41', { r: .9 }); [-1, 1].forEach(x => g.add(mesh(box(.15, 1, .15), w, V(x, .5, 0)))); g.add(mesh(box(2.3, .12, .12), w, V(0, .95, 0))); g.add(mesh(box(1.6, .35, .5), mat('#5d4037'), V(0, .18, .7))); g.add(mesh(box(1.4, .05, .4), mat('#4fc3f7', { r: .2 }), V(0, .34, .7))); return g; }
// בניין עץ עם חזית גבוהה ("חזית מזויפת"), מרפסת עם עמודים וגגון, חלונות ודלת. d = עומק, h = גובה
function falseFront(w, h, d, col, r){
  const g = new THREE.Group(), wall = mat(col, { r: .85 }), trim = mat('#f5e6c8', { r: .8 }), dark = mat('#3e2723', { r: .9 });
  g.add(mesh(box(w, h, d), wall, V(0, h / 2, 0)));
  g.add(mesh(box(w + .1, 1.4, .25), wall, V(0, h + .6, d / 2 - .1)));                           // החזית הגבוהה
  g.add(mesh(box(w + .3, .18, .35), trim, V(0, h + 1.35, d / 2 - .1)));
  for (let i = 0; i < Math.floor(w / 1.2); i++) g.add(mesh(box(.04, h, .02), mat('#000000', { t: .12 }), V(-w / 2 + .6 + i * 1.2, h / 2, d / 2 + .01)));   // קרשים
  const win = mat('#ffe9b0', { r: .3, e: '#ffcc80', ei: .25 });
  [-1, 1].forEach(s => { g.add(mesh(box(1.1, 1, .05), win, V(s * w * .3, h * .62, d / 2 + .03))); g.add(mesh(box(1.25, .12, .08), trim, V(s * w * .3, h * .62 + .58, d / 2 + .05))); });
  if (h > 5.5) [-1, 0, 1].forEach(s => g.add(mesh(box(.9, .9, .05), win, V(s * w * .3, h - 1.3, d / 2 + .03))));
  // מרפסת
  g.add(mesh(box(w, .15, 1.6), mat('#a1887f', { r: .9 }), V(0, .2, d / 2 + .8)));
  g.add(mesh(box(w + .2, .12, 1.8), dark, V(0, 2.8, d / 2 + .85)));
  [-w / 2 + .2, -w / 6, w / 6, w / 2 - .2].forEach(x => g.add(mesh(box(.14, 2.6, .14), trim, V(x, 1.5, d / 2 + 1.55))));
  return g;
}

// ---------- הגושים ----------
export function buildWestBlock(bx, bz, place){
  const g = new THREE.Group(), c = blockCenter(bx, bz), solids = [];
  g.position.copy(c);
  const walk = mesh(box(BLOCK, .16, BLOCK), mat('#b08d6a', { r: 1 })); walk.position.y = .08; walk.castShadow = false; walk.receiveShadow = true; g.add(walk);
  const r = rndW(bx * 13 + bz * 7 + 2), B = BUILD;
  const prop = (o, x, z, hw = .4, s = 1) => { o.position.set(x, .16, z); o.scale.multiplyScalar(s); g.add(o); if (hw) solids.push({ x: c.x + x, z: c.z + z, hw, hd: hw }); return o; };
  // פנסי נפט בפינות
  [[-1, -1], [1, 1]].forEach(([sx, sz]) => { g.add(mesh(box(.12, 3, .12), mat('#3e2723'), V(sx * (BLOCK / 2 - .6), 1.5, sz * (BLOCK / 2 - .6)))); g.add(mesh(box(.35, .45, .35), mat('#ffe082', { e: '#ffb300', ei: .6 }), V(sx * (BLOCK / 2 - .6), 3.1, sz * (BLOCK / 2 - .6)))); });
  if (place?.kind === 'park'){
    if (place.id === 'park1'){   // מכלאה עם סוסים
      const fm = mat('#8d6e63', { r: .9 }), FS = 5.8;
      for (let i = 0; i < 4; i++){ const a = i * Math.PI / 2; const f = new THREE.Group(); f.rotation.y = a; g.add(f);
        [-.5, .5].forEach(y => f.add(mesh(box(FS * 2, .12, .1), fm, V(0, .6 + y * .8, FS)))); for (let k = -2; k <= 2; k++) f.add(mesh(box(.15, 1.3, .15), fm, V(k * FS / 2, .65, FS))); }
      solids.push({ x: c.x, z: c.z - FS, hw: FS, hd: .2 }, { x: c.x, z: c.z + FS, hw: FS, hd: .2 }, { x: c.x - FS, z: c.z, hw: .2, hd: FS }, { x: c.x + FS, z: c.z, hw: .2, hd: FS });
      g.userData.corral = [[-2, -1, 'brown'], [2, 1.5, 'white'], [0, 2.5, 'spotted']];
      prop(hay(), -3.5, -3.5, .9);
    } else if (place.id === 'park2'){   // תחנת הרכבת: רציף עץ, מגדל מים ושלט
      g.add(mesh(box(12, .5, 3.4), mat('#a1887f', { r: .9 }), V(0, .3, 3)));
      g.add(mesh(box(5, 3, 3), mat('#c97b63', { r: .85 }), V(-2, 1.7, -2))); g.add(mesh(new THREE.ConeGeometry(3.6, 1.6, 4), mat('#5d4037'), V(-2, 4, -2), [0, Math.PI / 4, 0]));
      solids.push({ x: c.x - 2, z: c.z - 2, hw: 2.5, hd: 1.5, h: 3.2 });
      const tw = new THREE.Group(); tw.position.set(4, 0, -3); g.add(tw);
      [-1, 1].forEach(sx => [-1, 1].forEach(sz => tw.add(mesh(box(.18, 4, .18), mat('#5d4037'), V(sx * .9, 2, sz * .9)))));
      tw.add(mesh(cyl(1.3, 1.3, 2, 16), mat('#8d6e63', { r: .9 }), V(0, 5, 0))); tw.add(mesh(new THREE.ConeGeometry(1.5, .8, 16), mat('#4e342e'), V(0, 6.4, 0)));
      solids.push({ x: c.x + 4, z: c.z - 3, hw: 1.1, hd: 1.1 });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('🚂', 'תחנת הרכבת', '#fff3e0') })); s.scale.set(8, 2.35, 1); s.position.set(-2, 6.4, -2); g.add(s);
    } else {   // גן קקטוסים וסלעים
      [[-4, -4, 1.1], [4, -3, .9], [-3, 4, 1], [4.5, 4, 1.2], [0, -5, .8], [-5.2, .5, .9], [1, 1, 1.3]].forEach(([x, z, s]) => prop(cactus(), x, z, .4, s));
      [[2.5, -1], [-1.5, 2]].forEach(([x, z]) => { const rk = mesh(new THREE.DodecahedronGeometry(.9, 0), mat('#b5651d', { r: .9 }), V(x, .6, z)); g.add(rk); solids.push({ x: c.x + x, z: c.z + z, hw: .8, hd: .8 }); });
    }
    return { g, solids, place };
  }
  if (place){
    const col = place.color, d = doorDir(place);
    if (place.kind === 'home'){
      // כיכר: באר מים, עמוד קשירה לסוס ושער עץ "הביתה"
      const plaza = mesh(box(BLOCK - 1.4, .2, BLOCK - 1.4), mat('#d9b98a', { r: 1 })); plaza.position.y = .1; plaza.castShadow = false; g.add(plaza);
      const well = new THREE.Group(); well.position.set(0, .2, -1.5); g.add(well);
      well.add(mesh(cyl(1.2, 1.3, 1, 16), mat('#9e9e9e', { r: .9 }), V(0, .5, 0))); well.add(mesh(cyl(1, 1, .05, 16), mat('#4fc3f7', { r: .2 }), V(0, .95, 0)));
      [-1, 1].forEach(x => well.add(mesh(box(.15, 2.2, .15), mat('#6d4c41'), V(x * 1.1, 1.6, 0)))); well.add(mesh(new THREE.ConeGeometry(1.7, .9, 4), mat('#8d3a2a'), V(0, 3.1, 0), [0, Math.PI / 4, 0]));
      solids.push({ x: c.x, z: c.z - 1.5, hw: 1.4, hd: 1.4 });
      const arch = new THREE.Group(), pm = mat('#6d4c41');
      [-1.8, 1.8].forEach(x => arch.add(mesh(box(.4, 3.6, .4), pm, V(x, 1.8, 0)))); arch.add(mesh(box(4.4, .5, .3), mat('#8d5524'), V(0, 3.6, 0)));
      arch.position.copy(d.clone().multiplyScalar(B - .4)); arch.rotation.y = Math.atan2(d.x, d.z); g.add(arch);
      const ht = hitch(); ht.position.set(-4.3, .2, 3.6); g.add(ht); solids.push({ x: c.x - 4.3, z: c.z + 3.6, hw: 1.2, hd: .2 });
      [[-5, -5], [5, -5]].forEach(([x, z]) => prop(cactus(), x, z, .4, .8)); prop(barrel(), 5, 4.5, .4);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(place.icon, place.name, '#fff3e0') })); s.scale.set(9, 2.65, 1); s.position.set(0, 7, -3.5); g.add(s);
      return { g, solids, place };
    }
    // חנות / משחק / מקום: בניין עץ בצבע של המקום, עם שלט. לכמה מקומות צורה מיוחדת
    const w = B * 2 - .4; let h = 5 + Math.floor(r() * 2), top = h + 1.5;
    const front = new THREE.Group(); front.rotation.y = Math.atan2(d.x, d.z); g.add(front);
    if (place.id === 'cars'){   // האורווה: אסם אדום עם גג משולש ודלתות X
      const barn = new THREE.Group(); front.add(barn);
      barn.add(mesh(box(w, 5, w - 2), mat('#b23a2e', { r: .85 }), V(0, 2.5, -1)));
      const roof = mesh(cyl(.01, w * .62, w - 1.6, 4, 1), mat('#4e342e', { r: .9 }), V(0, 5 + w * .2, -1), [Math.PI / 2, Math.PI / 4, 0]); roof.scale.set(1, 1, .55); barn.add(roof);
      [-1, 1].forEach(s => { const dr = new THREE.Group(); dr.position.set(s * .9, 1.6, w / 2 - .95); barn.add(dr); dr.add(mesh(box(1.7, 3.1, .1), mat('#f5f5f5'))); dr.add(mesh(box(.15, 3.4, .12), mat('#b23a2e'), V(0, 0, .02), [0, 0, .5])); dr.add(mesh(box(.15, 3.4, .12), mat('#b23a2e'), V(0, 0, .02), [0, 0, -.5])); });
      barn.add(mesh(box(1.3, 1.1, .1), mat('#3e2723'), V(0, 6.3, w / 2 - .95)));
      prop(hay(), -4.6, 4.2, .9); prop(hay(), 4.7, -4, .9);
      h = 5; top = 5 + w * .35;
    } else if (place.id === 'maze'){   // המכרה: הר סלעים עם פתח בקורות עץ ומסילה
      front.add(mesh(new THREE.ConeGeometry(w * .62, 11, 7), mat('#a0522d', { r: 1 }), V(0, 5.5, -1)));
      front.add(mesh(new THREE.ConeGeometry(w * .45, 7, 6), mat('#8d4a2a', { r: 1 }), V(2.5, 3.5, 1)));
      const tm = mat('#5d4037'); [-1, 1].forEach(x => front.add(mesh(box(.4, 3, .4), tm, V(x * 1.2, 1.5, w / 2 - .3)))); front.add(mesh(box(3, .4, .45), tm, V(0, 3, w / 2 - .3)));
      front.add(mesh(box(2, 2.8, .1), mat('#120a06'), V(0, 1.4, w / 2 - .5)));
      h = 9; top = 12;
    } else {
      const b = falseFront(w, h, w - 2.2, col, r); b.position.z = -1.1; front.add(b);
      if (place.id === 'space'){ front.add(mesh(new THREE.SphereGeometry(2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#cfd8dc', { m: .4 }), V(0, h, -1.5))); front.add(mesh(cyl(.35, .45, 3, 12), mat('#37474f'), V(0, h + 1.8, -1), [-.7, 0, 0])); top = h + 4; }
      if (place.id === 'school'){ front.add(mesh(box(1.6, 1.6, 1.6), mat('#d84315'), V(0, h + 1.2, -1.5))); front.add(mesh(new THREE.ConeGeometry(1.4, 1.4, 4), mat('#5d4037'), V(0, h + 2.7, -1.5), [0, Math.PI / 4, 0])); top = h + 4; }
      if (place.id === 'taxi'){   // תחנת השריף: כוכב זהב גדול על החזית, וסורגים בחלון
        front.add(mesh(new THREE.CylinderGeometry(.8, .8, .12, 5), mat('#ffca28', { m: .7, r: .3, e: '#ffb300', ei: .3 }), V(0, h + .7, w / 2 - 1.1 + .12), [Math.PI / 2, 0, 0]));
        for (let i = 0; i < 4; i++) front.add(mesh(box(.05, 1, .05), mat('#212121'), V(-w * .3 - .4 + i * .27, h * .62, w / 2 - 1.1 + .06))); }
      if (place.id === 'park3'){   // הבנק: אבן עם עמודים
        [-2, -.7, .7, 2].forEach(x => front.add(mesh(cyl(.25, .3, h - .3, 12), mat('#eeeeee'), V(x, (h - .3) / 2 + .2, w / 2 - .6)))); front.add(mesh(new THREE.ConeGeometry(3.6, 1.2, 3), mat('#e0e0e0'), V(0, h + .6, w / 2 - 1), [0, 0, 0])); }
      if (place.id === 'homeshop') prop(barrel(), w / 2 - .8, w / 2 - .2, .4);
    }
    solids.push({ x: c.x, z: c.z, hw: B, hd: B, h: h + .3 });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(place.icon, place.name, '#fff3e0') })); s.scale.set(9, 2.65, 1); s.position.y = top + 1.6; g.add(s);
    return { g, solids, place };
  }
  // בניין רגיל: אחד או שניים, בנייני עץ עם חזית גבוהה. סולם עץ לגג, ועל הגג ערימת שחת (קופצים עליה) או חבית
  const two = r() > .5, W = B * 2 - .4, extras = [], ladders = [];
  const towers = two
    ? [{ z: -B / 2, d: B - .3, h: 4 + Math.floor(r() * 5), col: WOOD[Math.floor(r() * WOOD.length)] }, { z: B / 2, d: B - .3, h: 4 + Math.floor(r() * 5), col: WOOD[Math.floor(r() * WOOD.length)] }]
    : [{ z: 0, d: W, h: 5 + Math.floor(r() * 6), col: WOOD[Math.floor(r() * WOOD.length)] }];
  towers.forEach((tw, i) => { const b = falseFront(W, tw.h, tw.d - (i === towers.length - 1 ? 1.8 : 0), tw.col, r); b.position.z = tw.z - (i === towers.length - 1 ? .9 : 0); g.add(b);
    solids.push({ x: c.x, z: c.z + tw.z, hw: W / 2, hd: tw.d / 2, h: tw.h + .3, roof: true }); });
  const st = towers[towers.length - 1], face = st.z + st.d / 2, lx = W / 2 - .8, lh = st.h + .3;
  const lad = new THREE.Group(), lm = mat('#6d4c41', { r: .9 });
  [-.32, .32].forEach(x => lad.add(mesh(box(.1, lh + .9, .1), lm, V(x, (lh + .9) / 2, 0))));
  for (let y = .35; y < lh + .8; y += .45) lad.add(mesh(box(.64, .07, .07), lm, V(0, y, 0)));
  lad.position.set(lx, 0, face + .12); g.add(lad);
  ladders.push({ x: c.x + lx, zb: c.z + face + .55, zt: c.z + face - .7, h: lh, solid: solids[solids.length - 1], mesh: lad });
  const pick = r(), roofY = lh, rc = V(0, roofY, st.z - .5);
  const roofObj = new THREE.Group(); g.add(roofObj);
  if (pick < .45){ const hy = hay(); hy.position.copy(rc); roofObj.add(hy); extras.push({ kind: 'tramp', x: c.x + rc.x, z: c.z + rc.z, y: roofY, obj: roofObj }); }
  else if (pick < .7){ const br = barrel(); br.position.copy(rc); roofObj.add(br); }
  ladders[ladders.length - 1].roof = { obj: roofObj, at: rc.clone().add(c), kind: pick < .45 ? 'tramp' : 'none' };
  extras.push({ kind: 'roofstar', x: c.x - 2, z: c.z + st.z - 1, y: roofY });
  // דלת עם שתי כנפיים (כמו בסלון במערבונים) ומספר
  const ex = -W / 2 + 1.7, door = new THREE.Group(); door.position.set(ex, 0, face - 1.8 + .01); g.add(door);
  door.add(mesh(box(1.5, 2.4, .1), mat('#2b1a12'), V(0, 1.2, .02)));
  [-.36, .36].forEach(x => door.add(mesh(box(.68, 1.1, .06), mat('#a1887f', { r: .8 }), V(x, 1.3, .1))));
  const plate = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('🏠', String(bx * 10 + bz + 1), '#fff3e0') })); plate.scale.set(1.6, .47, 1); plate.position.set(0, 3.25, 1.9); door.add(plate);
  if (r() < .5) prop(barrel(), W / 2 - 2.6, face + .9, .4);
  const entrances = [{ x: c.x + ex, z: c.z + face + .75, seed: bx * 31 + bz * 7 + 3, name: `בניין ${bx * 10 + bz + 1}` }];
  return { g, solids, place: null, ladders, extras, entrances };
}

// ---------- מסביב לעיירה: צוקים אדומים, קקטוסים, טחנת רוח, כדורי קוצים מתגלגלים ורכבת קיטור ----------
export function buildWestDecor(E){
  const g = new THREE.Group(), anim = { weeds: [], train: null, mill: null }, r = rndW(77);
  const rock = mat('#b5562a', { r: 1 }), rock2 = mat('#9c4a24', { r: 1 });
  for (let i = 0; i < 26; i++){ const a = i / 26 * Math.PI * 2 + r() * .2, R = 190 + r() * 90; if (Math.abs(Math.cos(a)) < .2 && Math.sin(a) > 0) continue;   // לא מסתירים את השביל מדרום
    const w = 14 + r() * 26, h = 14 + r() * 30, m = new THREE.Group(); m.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.add(m);
    m.add(mesh(cyl(w * .8, w, h, 7), i % 2 ? rock : rock2, V(0, h / 2, 0))); m.add(mesh(cyl(w * .85, w * .8, 1.2, 7), mat('#c8743a', { r: 1 }), V(0, h + .6, 0))); }
  for (let i = 0; i < 90; i++){ const a = r() * Math.PI * 2, R = E + 10 + r() * 120, x = Math.cos(a) * R, z = Math.sin(a) * R;
    if (Math.abs(x) < 16 && z > E) continue; if (x > E + 4 && x < E + 20) continue;
    const cc = cactus(.7 + r() * .8); cc.position.set(x, 0, z); cc.rotation.y = r() * 6; g.add(cc); }
  // טחנת רוח
  const mill = new THREE.Group(); mill.position.set(-E - 14, 0, -30); g.add(mill);
  [-1, 1].forEach(s => mill.add(mesh(box(.2, 9, .2), mat('#6d4c41'), V(s * .9, 4.5, 0), [0, 0, -s * .1])));
  const blades = new THREE.Group(); blades.position.set(0, 9, .4); mill.add(blades);
  for (let k = 0; k < 8; k++) blades.add(mesh(box(.3, 2.6, .05), mat('#eeeeee'), V(Math.cos(k * Math.PI / 4) * 1.3, Math.sin(k * Math.PI / 4) * 1.3, 0), [0, 0, k * Math.PI / 4 - Math.PI / 2]));
  anim.mill = blades;
  // כדורי קוצים
  for (let i = 0; i < 6; i++){ const w = mesh(new THREE.IcosahedronGeometry(.45, 1), mat('#b08d57', { r: 1, t: .9 })); w.userData = { z: -E + i * 30, x0: -E - 30, sp: 3 + i % 3, ph: i * 40 }; g.add(w); anim.weeds.push(w); }
  // רכבת קיטור על מסילה ישרה מזרחית לעיירה
  const RX = E + 12;
  for (let z = -400; z < 400; z += 1.4) g.add(mesh(box(2.6, .12, .3), mat('#5d4037'), V(RX, .06, z)));
  [-.7, .7].forEach(x => g.add(mesh(box(.12, .16, 800), mat('#90a4ae', { m: .7 }), V(RX + x, .2, 0))));
  const train = new THREE.Group(); g.add(train);
  const loco = new THREE.Group(); train.add(loco);
  loco.add(mesh(cyl(.8, .8, 3.6, 16), mat('#212121', { m: .4 }), V(0, 1.6, .6), [Math.PI / 2, 0, 0]));
  loco.add(mesh(box(1.9, 2.2, 1.8), mat('#b71c1c', { r: .6 }), V(0, 1.9, -1.6)));
  loco.add(mesh(cyl(.25, .4, 1.2, 10), mat('#212121'), V(0, 2.9, 1.7)));
  loco.add(mesh(new THREE.ConeGeometry(1, .8, 3), mat('#ffca28', { m: .6 }), V(0, .6, 2.6), [Math.PI / 2, 0, 0]));
  const smoke = []; for (let k = 0; k < 5; k++){ const p = mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshStandardMaterial({ color: '#eeeeee', transparent: true, opacity: .7, roughness: 1 })); p.castShadow = false; train.add(p); smoke.push(p); }
  for (let k = 1; k <= 3; k++){ const car = mesh(box(1.9, 1.8, 4), mat(['#795548', '#4e342e', '#8d6e63'][k - 1], { r: .8 }), V(0, 1.4, -1.6 - k * 4.6)); train.add(car); }
  train.position.x = RX; anim.train = { g: train, smoke };
  return { g, anim };
}
export function stepWestDecor(anim, t, E){
  if (anim.mill) anim.mill.rotation.z = t * 1.2;
  anim.weeds.forEach(w => { const u = w.userData, x = u.x0 + ((t * u.sp + u.ph) % (2 * E + 60)); w.position.set(x, .45 + Math.abs(Math.sin(t * 4 + u.ph)) * .5, u.z); w.rotation.z = -x / .45; });
  const T = anim.train; if (T){ T.g.position.z = 400 - ((t * 9) % 800); T.smoke.forEach((p, k) => { const a = ((t * 1.5 + k / 5) % 1); p.position.set(0, 3.4 + a * 4, 1.7 + a * 4); p.scale.setScalar(.5 + a * 1.8); p.material.opacity = .7 * (1 - a); }); }
}
