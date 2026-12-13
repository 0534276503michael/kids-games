// הלונה פארק הנטוש (המשימה הרביעית): המתחם שמאחורי השער המזרחי, והכרטיסים המוזהבים
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';
import { buildAvatar } from '../avatar3d/build.js';
import { defaultLook } from '../avatar3d/look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);

function label(text, w = 3.4, bg = '#4a148c', fg = '#ffeb3b'){
  const c = document.createElement('canvas'); c.width = 320; c.height = 90; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 320, 90); x.fillStyle = fg; x.font = 'bold 40px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 160, 47);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = mesh(new THREE.PlaneGeometry(w, w * 90 / 320), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); m.castShadow = false; return m;
}

export function buildTicket(){
  const g = new THREE.Group(), gold = mat('#ffd54f', { m: .7, r: .3, e: '#ffab00', ei: .6 });
  const t = mesh(box(.9, .5, .04), gold); t.position.y = 1.2; g.add(t);
  const star = mesh(new THREE.CircleGeometry(.12, 5), mat('#e53935', { e: '#e53935', ei: .5 })); star.position.set(0, 1.2, .03); g.add(star);
  const beam = mesh(new THREE.CylinderGeometry(.45, .45, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd54f', transparent: true, opacity: .14, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 15; beam.castShadow = false; g.add(beam);
  const L = new THREE.PointLight('#ffd54f', 4, 6, 2); L.position.y = 1.2; g.add(L);
  g.userData = { t };
  return g;
}

// המתחם: x0..x1, z0..z1 (השער במערב, בגובה z = gateZ)
export function buildLunaPark(P){
  const g = new THREE.Group(), cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2, W = P.x1 - P.x0, D = P.z1 - P.z0;
  const solids = [], spots = [], anim = {};
  // קרקע: אספלט סגול-כהה עם שבילים צבעוניים
  const gr = mesh(new THREE.PlaneGeometry(W, D), mat('#4e3a5e', { r: .95 })); gr.rotation.x = -Math.PI / 2; gr.position.set(cx, .03, cz); gr.castShadow = false; gr.receiveShadow = true; g.add(gr);
  const path = mesh(new THREE.PlaneGeometry(W - 4, 3), mat('#ffcc80', { r: .9 })); path.rotation.x = -Math.PI / 2; path.position.set(cx + 2, .05, P.gateZ); path.castShadow = false; path.receiveShadow = true; g.add(path);
  // גדר סביב (בלי הצד של השער)
  const fm = mat('#6d4c41');
  for (let x = P.x0; x <= P.x1; x += 2.5){ [P.z0, P.z1].forEach(z => g.add(mesh(box(.15, 1.6, .15), fm, V(x, .8, z)))); }
  for (let z = P.z0; z <= P.z1; z += 2.5){ g.add(mesh(box(.15, 1.6, .15), fm, V(P.x1, .8, z))); }
  [[cx, P.z0, W, .1], [cx, P.z1, W, .1], [P.x1, cz, .1, D]].forEach(([x, z, w, d]) => g.add(mesh(box(w, .12, d), fm, V(x, 1.3, z))));
  solids.push({ x: cx, z: P.z0 - .3, hw: W / 2, hd: .5, h: 3 }, { x: cx, z: P.z1 + .3, hw: W / 2, hd: .5, h: 3 }, { x: P.x1 + .3, z: cz, hw: .5, hd: D / 2, h: 3 });
  // פנסים צבעוניים לאורך השביל
  const lamps = [];
  for (let x = P.x0 + 5; x < P.x1 - 4; x += 7) [-2.4, 2.4].forEach(dz => { g.add(mesh(cyl(.08, .1, 3.4, 8), mat('#37474f'), V(x, 1.7, P.gateZ + dz))); const b = mesh(new THREE.SphereGeometry(.28, 10, 8), mat(['#ff4081', '#ffeb3b', '#40c4ff'][lamps.length % 3], { e: '#222', ei: 0 }), V(x, 3.5, P.gateZ + dz)); g.add(b); lamps.push(b); });
  anim.lamps = lamps;

  // הקרוסלה (מרכז, ליד השער)
  const car = new THREE.Group(); car.position.set(P.x0 + 14, 0, P.gateZ - 9); g.add(car);
  car.add(mesh(cyl(4.2, 4.4, .4, 32), mat('#f8bbd0'), V(0, .2, 0)));
  const top = mesh(new THREE.ConeGeometry(4.8, 2.4, 24), mat('#e91e63'), V(0, 5.4, 0)); car.add(top);
  car.add(mesh(cyl(.35, .35, 4.4, 12), mat('#ffd54f', { m: .6 }), V(0, 2.4, 0)));
  const ring = new THREE.Group(); car.add(ring);
  for (let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2, h = new THREE.Group(); h.position.set(Math.cos(a) * 3, 1, Math.sin(a) * 3); h.rotation.y = -a; ring.add(h);
    h.add(mesh(cyl(.05, .05, 4, 6), mat('#ffd54f', { m: .7 }), V(0, 1.6, 0)));
    const horse = mesh(box(.4, .55, 1.2), mat(['#ffffff', '#90caf9', '#f48fb1', '#fff59d'][i % 4]), V(0, .9, 0)); h.add(horse); h.add(mesh(box(.35, .5, .3), horse.material, V(0, 1.3, .55))); }
  anim.carousel = ring; anim.carTop = top;
  solids.push({ x: car.position.x, z: car.position.z, hw: 4.3, hd: 4.3, h: 6 });
  spots.push({ kind: 'carousel', x: car.position.x, z: car.position.z + 5.6, r: 1.8 });
  // פיפו הליצן (מופיע רק בסוף)
  const pipo = buildAvatar(defaultLook({ id: 'pipo-clown' }), {}, []); pipo.scale.setScalar(.6); pipo.position.set(car.position.x + 1.5, .05, car.position.z + 5); g.add(pipo);
  { const hy = new THREE.Box3().setFromObject(pipo).max.y / .6; const hat = mesh(new THREE.ConeGeometry(.45, 1.1, 14), mat('#7b1fa2'), V(0, hy + .35, 0)); pipo.add(hat); pipo.add(mesh(new THREE.SphereGeometry(.12, 10, 8), mat('#ffeb3b', { e: '#ffeb3b', ei: .6 }), V(0, hy + .95, 0)));
    pipo.add(mesh(new THREE.SphereGeometry(.13, 10, 8), mat('#ff1744', { e: '#ff1744', ei: .4 }), V(0, hy * .82, .55))); }
  pipo.visible = false; anim.pipo = pipo;

  // דוכן הקליעה (דרום-מערב)
  const booth = new THREE.Group(); booth.position.set(P.x0 + 16, 0, P.z1 - 9); booth.rotation.y = Math.PI; g.add(booth);   // החזית פונה דרומה (למצלמה)
  booth.add(mesh(box(7, 3.4, 3.5), mat('#ad1457'), V(0, 1.7, 0)));
  for (let i = 0; i < 8; i++){ const s = mesh(box(.9, .4, 1.6), mat(i % 2 ? '#ffffff' : '#e53935'), V(-3.15 + i * .9, 3.7, -1.9)); s.rotation.x = -.35; booth.add(s); }
  booth.add(mesh(box(6, 1.6, .1), mat('#000000'), V(0, 2, -1.78)));
  const bl = label('🎯 דוכן קליעה', 3.6); bl.position.set(0, 4.5, -1.8); bl.rotation.y = Math.PI; booth.add(bl);
  solids.push({ x: booth.position.x, z: booth.position.z, hw: 3.6, hd: 1.9, h: 4 });
  spots.push({ kind: 'shoot', x: booth.position.x, z: booth.position.z + 3, r: 1.8 });

  // רכבת ההרים (צפון): תחנה ומסילה דקורטיבית
  const st = new THREE.Group(); st.position.set(P.x0 + 18, 0, P.z0 + 9); g.add(st);
  st.add(mesh(box(8, .6, 4), mat('#90a4ae'), V(0, .3, 0)));
  st.add(mesh(box(8.4, .2, 4.4), mat('#ff7043'), V(0, 3.6, 0)));
  [-3.8, 3.8].forEach(x => [-1.8, 1.8].forEach(z => st.add(mesh(cyl(.12, .12, 3.3, 8), mat('#eceff1'), V(x, 1.9, z)))));
  const sl = label('🎢 רכבת הרים', 3.6); sl.position.set(0, 4.3, 2.25); st.add(sl);
  const cart = new THREE.Group(); cart.position.set(-1, .9, 0); st.add(cart); cart.add(mesh(box(1.4, .6, 2), mat('#e53935'), V(0, 0, 0)));
  solids.push({ x: st.position.x, z: st.position.z, hw: 4, hd: 2, h: .7 });
  spots.push({ kind: 'coaster', x: st.position.x, z: st.position.z + 3, r: 1.8 });
  { const pts = []; for (let i = 0; i <= 40; i++){ const u = i / 40, a = u * Math.PI * 2; pts.push(V(P.x0 + 34 + Math.cos(a) * 12, 4 + Math.sin(a * 3) * 3 + 3, P.z0 + 14 + Math.sin(a) * 7)); }
    const tc = new THREE.CatmullRomCurve3(pts, true); g.add(mesh(new THREE.TubeGeometry(tc, 120, .2, 6, true), mat('#ff7043', { m: .4 })));
    for (let i = 0; i < 40; i += 3){ const p = pts[i]; g.add(mesh(cyl(.15, .2, p.y, 6), mat('#eceff1'), V(p.x, p.y / 2, p.z))); } }

  // בית הרפאים (דרום-מזרח)
  const hh = new THREE.Group(); hh.position.set(P.x0 + 38, 0, P.z1 - 10); hh.rotation.y = Math.PI; g.add(hh);
  hh.add(mesh(box(9, 6, 7), mat('#37474f'), V(0, 3, 0)));
  const roof = mesh(new THREE.ConeGeometry(6.6, 3.6, 4), mat('#212121'), V(0, 7.8, 0)); roof.rotation.y = Math.PI / 4; hh.add(roof);
  hh.add(mesh(box(.3, 3.5, 1.2), mat('#263238'), V(-3, 7.5, 1.5)));
  hh.add(mesh(box(1.6, 2.4, .2), mat('#000000'), V(0, 1.2, -3.55)));
  [-2.6, 2.6].forEach(x => { const w = mesh(box(1.1, 1.1, .1), mat('#69f0ae', { e: '#69f0ae', ei: .7 }), V(x, 3.8, -3.55)); hh.add(w); });
  const hl = label('👻 בית הרפאים', 3.6, '#000000', '#b2ff59'); hl.position.set(0, 5.4, -3.6); hl.rotation.y = Math.PI; hh.add(hl);
  solids.push({ x: hh.position.x, z: hh.position.z, hw: 4.6, hd: 3.6, h: 9 });
  spots.push({ kind: 'haunted', x: hh.position.x, z: hh.position.z + 4.8, r: 1.6 });

  // קישוטים: דוכני פופקורן וצמר גפן, צרור בלונים, ספסלים ופחים
  const deco = [[P.x0 + 26, P.gateZ - 7, 'pop'], [P.x0 + 30, P.gateZ + 7, 'candy'], [P.x0 + 48, P.gateZ - 8, 'balloons'], [P.x0 + 52, P.gateZ + 8, 'pop'], [P.x0 + 8, P.gateZ + 8, 'balloons']];
  deco.forEach(([x, z, k]) => { const d = new THREE.Group(); d.position.set(x, 0, z); g.add(d);
    if (k === 'balloons'){ d.add(mesh(cyl(.05, .05, .2, 6), mat('#795548'), V(0, .1, 0))); for (let i = 0; i < 7; i++){ const b = mesh(new THREE.SphereGeometry(.35, 10, 8), mat(['#e53935', '#fdd835', '#1e88e5', '#43a047', '#ab47bc', '#ff7043', '#ec407a'][i], { r: .3 }), V(Math.cos(i) * .5, 2.6 + (i % 3) * .4, Math.sin(i) * .5)); b.scale.y = 1.2; d.add(b); d.add(mesh(cyl(.01, .01, 2.5, 4), mat('#eeeeee'), V(Math.cos(i) * .25, 1.3, Math.sin(i) * .25))); } }
    else { d.add(mesh(box(2, 1.1, 1.2), mat(k === 'pop' ? '#e53935' : '#f48fb1'), V(0, .55, 0))); d.add(mesh(box(2.2, .12, 1.4), mat('#ffffff'), V(0, 2.3, 0)));
      [-.9, .9].forEach(xx => d.add(mesh(cyl(.05, .05, 1.2, 6), mat('#eeeeee'), V(xx, 1.7, .5))));
      d.add(mesh(k === 'pop' ? box(.6, .5, .5) : new THREE.SphereGeometry(.35, 10, 8), mat(k === 'pop' ? '#fff59d' : '#f8bbd0'), V(0, 1.4, 0)));
      solids.push({ x, z, hw: 1.1, hd: .7, h: 2.4 }); } });
  for (let x = P.x0 + 6; x < P.x1 - 4; x += 12){ g.add(mesh(box(1.6, .45, .5), mat('#8d6e63'), V(x, .45, P.gateZ - 3.4))); g.add(mesh(cyl(.3, .3, .8, 10), mat('#455a64'), V(x + 1.8, .4, P.gateZ + 3.4))); }

  // הכניסה לגלגל הענק (הגלגל עצמו נבנה בעיר, x0+45)
  const wg = new THREE.Group(); wg.position.set(P.x0 + 38, 0, P.gateZ + 6); g.add(wg);
  wg.add(mesh(box(4, .3, 3), mat('#ffd54f'), V(0, .15, 0)));
  const wl = label('🎡 הגלגל הענק', 3.4); wl.position.set(0, 3, -1.5); wg.add(wl);
  [-1.8, 1.8].forEach(x => wg.add(mesh(cyl(.1, .1, 3, 6), mat('#eceff1'), V(x, 1.5, -1.5))));
  spots.push({ kind: 'wheel', x: wg.position.x, z: wg.position.z, r: 1.6 });

  return { g, solids, spots, anim, pos: { carousel: car.position.clone().setZ(car.position.z + 5.6), shoot: V(booth.position.x, 0, booth.position.z + 3), coaster: V(st.position.x, 0, st.position.z + 3), haunted: V(hh.position.x, 0, hh.position.z + 4.8), wheel: wg.position.clone() } };
}
