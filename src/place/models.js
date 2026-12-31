// העולם האישי: מודלים בתלת-ממד של הבית, החדרים, מתקני החצר והרהיטים. הכול נבנה כאן מצורות פשוטות.
// משבצת = יחידה אחת. כל פריט נבנה סביב מרכז השטח שלו על הקרקע, והחזית שלו פונה ל-+z.
import * as THREE from 'three';
import { floorMat } from './textures.js';
import { WALLS, FLOORS, styleOf } from './style.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cache = {};
export function mat(color, o = {}){
  const k = color + JSON.stringify(o);
  if (!cache[k]) cache[k] = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .7, metalness: o.m ?? 0, transparent: o.t !== undefined, opacity: o.t ?? 1,
    emissive: o.e || '#000', emissiveIntensity: o.ei ?? 1, side: o.side ?? THREE.FrontSide });
  return cache[k];
}
export function mesh(geo, m, pos, rot, sc){
  const x = new THREE.Mesh(geo, m);
  if (pos) x.position.copy(pos);
  if (rot) x.rotation.set(rot[0], rot[1], rot[2]);
  if (sc) x.scale.set(sc[0], sc[1], sc[2]);
  x.castShadow = true; x.receiveShadow = true;
  return x;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 24) => new THREE.CylinderGeometry(rt, rb, h, s);
const sph = (r, s = 24) => new THREE.SphereGeometry(r, s, Math.round(s * .7));
const cone = (r, h, s = 24) => new THREE.ConeGeometry(r, h, s);
const tor = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 10, 32, arc);
// קורה בין שתי נקודות
function beam(a, b, r, m){
  const d = b.clone().sub(a), len = d.length(), x = mesh(cyl(r, r, len, 10), m, a.clone().add(b).multiplyScalar(.5));
  x.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return x;
}
const WOOD = '#b07a4a', WOOD2 = '#8d5a33', METAL = '#90a4ae';

// ---------------- מתקני חצר ----------------
// use: מה הדמות עושה. seat = איפה הדמות "יושבת" ביחס לפריט (או נקודת שימוש), face = לאן היא פונה.
export const YARD = {
  swing: { w: 2, d: 2, use: 'swing', build(){
    const g = new THREE.Group(), red = mat('#e53935', { r: .5 }), wood = mat(WOOD);
    [-1, 1].forEach(s => { g.add(beam(V(s * .95, 0, -.6), V(s * .95, 2.3, 0), .07, red)); g.add(beam(V(s * .95, 0, .6), V(s * .95, 2.3, 0), .07, red)); });
    g.add(mesh(cyl(.07, .07, 2.1, 12), red, V(0, 2.3, 0), [0, 0, Math.PI / 2]));
    const piv = new THREE.Group(); piv.position.set(0, 2.3, 0); g.add(piv);
    [-.28, .28].forEach(x => piv.add(mesh(cyl(.015, .015, 1.7, 6), mat('#444'), V(x, -.85, 0))));
    piv.add(mesh(box(.7, .06, .32), wood, V(0, -1.72, 0)));
    const seat = new THREE.Object3D(); seat.position.set(0, -1.68, 0); piv.add(seat);
    g.userData = { piv, seat, anim: (t, on) => { piv.rotation.x = on ? Math.sin(t * 2.6) * .65 : piv.rotation.x * .95; } };
    return g; } },
  slide: { w: 2, d: 3, use: 'slide', build(){
    const g = new THREE.Group(), y = mat('#fdd835', { r: .4 }), b = mat('#1e88e5', { r: .5 });
    [-.45, .45].forEach(x => { g.add(beam(V(x, 0, -1.3), V(x, 1.5, -.9), .05, b)); g.add(mesh(cyl(.06, .06, 1.5, 10), b, V(x, .75, -.55))); });
    for (let i = 1; i < 6; i++) g.add(beam(V(-.45, i * .25, -1.3 + i * .067), V(.45, i * .25, -1.3 + i * .067), .03, b));
    g.add(mesh(box(1, .1, .7), b, V(0, 1.45, -.75)));
    const chute = mesh(box(.8, .06, 2.3), y, V(0, .82, .45), [.62, 0, 0]); g.add(chute);
    [-.42, .42].forEach(x => g.add(mesh(box(.06, .18, 2.3), y, V(x, .9, .45), [.62, 0, 0])));
    g.userData = { path: [V(0, 0, -1.65), V(0, 1.5, -1.0), V(0, 1.5, -.6), V(0, .25, 1.35), V(0, 0, 1.75)] };
    return g; } },
  trampoline: { w: 2, d: 2, use: 'bounce', build(){
    const g = new THREE.Group();
    g.add(mesh(tor(.9, .09), mat('#1e88e5'), V(0, .5, 0), [Math.PI / 2, 0, 0]));
    g.add(mesh(cyl(.88, .88, .03, 32), mat('#263238', { r: .9 }), V(0, .48, 0)));
    for (let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2; g.add(mesh(cyl(.04, .04, .5, 8), mat(METAL, { m: .5 }), V(Math.cos(a) * .85, .25, Math.sin(a) * .85))); }
    g.userData = { seat: V(0, .5, 0) }; return g; } },
  sandbox: { w: 2, d: 2, use: 'dig', build(){
    const g = new THREE.Group(), w = mat(WOOD);
    [[0, .9, 2, .2], [0, -.9, 2, .2], [.9, 0, .2, 2], [-.9, 0, .2, 2]].forEach(([x, z, a, b]) => g.add(mesh(box(a, .3, b), w, V(x, .15, z))));
    g.add(mesh(box(1.6, .2, 1.6), mat('#f3d58a', { r: 1 }), V(0, .12, 0)));
    g.add(mesh(cyl(.13, .1, .22, 16), mat('#e53935'), V(.45, .33, .35)));
    g.add(mesh(sph(.18), mat('#e9c46a', { r: 1 }), V(-.35, .2, -.3), null, [1, .5, 1]));
    g.userData = { seat: V(0, .25, 0) }; return g; } },
  pool: { w: 3, d: 3, use: 'swim', build(){
    const g = new THREE.Group(), edge = mat('#eceff1', { r: .5 });
    [[0, 1.4, 3, .2], [0, -1.4, 3, .2], [1.4, 0, .2, 3], [-1.4, 0, .2, 3]].forEach(([x, z, a, b]) => g.add(mesh(box(a, .35, b), edge, V(x, .17, z))));
    const water = mesh(box(2.6, .25, 2.6), mat('#4fc3f7', { t: .85, r: .1, m: .1 }), V(0, .16, 0)); g.add(water);
    g.add(mesh(tor(.22, .08), mat('#ff7043'), V(.7, .32, .6), [Math.PI / 2, 0, 0]));
    g.userData = { seat: V(0, .1, 0), anim: t => { water.position.y = .16 + Math.sin(t * 2) * .02; } }; return g; } },
  seesaw: { w: 3, d: 1, use: 'seesaw', build(){
    const g = new THREE.Group();
    g.add(mesh(cone(.25, .5, 3), mat('#8e24aa'), V(0, .25, 0)));
    const piv = new THREE.Group(); piv.position.set(0, .5, 0); g.add(piv);
    piv.add(mesh(box(2.8, .08, .3), mat('#ffb300'), V(0, 0, 0)));
    [-1.25, 1.25].forEach(x => piv.add(beam(V(x, 0, -.12), V(x, .3, -.12), .03, mat('#555'))));
    const seat = new THREE.Object3D(); seat.position.set(1.1, .06, 0); piv.add(seat);
    g.userData = { piv, seat, anim: (t, on) => { piv.rotation.z = on ? Math.sin(t * 2) * .32 : piv.rotation.z * .95; } }; return g; } },
  carousel: { w: 2, d: 2, use: 'spin', build(){
    const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
    g.add(mesh(cyl(.1, .1, 1.1, 10), mat(METAL, { m: .6 }), V(0, .55, 0)));
    piv.add(mesh(cyl(.95, .95, .12, 32), mat('#e53935'), V(0, .2, 0)));
    for (let i = 0; i < 4; i++){ const a = i / 4 * Math.PI * 2; piv.add(beam(V(Math.cos(a) * .8, .25, Math.sin(a) * .8), V(0, 1.05, 0), .035, mat('#fdd835'))); }
    const seat = new THREE.Object3D(); seat.position.set(.6, .28, 0); piv.add(seat);
    g.userData = { piv, seat, anim: (t, on, dt) => { piv.rotation.y += (on ? 2.2 : .2) * dt; } }; return g; } },
  hoop: { w: 1, d: 1, use: 'jump', build(){
    const g = new THREE.Group();
    g.add(mesh(cyl(.06, .08, 2.6, 10), mat('#37474f', { m: .5 }), V(0, 1.3, -.3)));
    g.add(mesh(box(.9, .6, .06), mat('#fafafa'), V(0, 2.5, -.25)));
    g.add(mesh(tor(.2, .03), mat('#ff5722'), V(0, 2.3, -.02), [Math.PI / 2, 0, 0]));
    const ball = mesh(sph(.13), mat('#ff7043'), V(.3, .13, .3)); g.add(ball);
    g.userData = { ball, seat: V(0, 0, .5), anim: (t, on) => { if (on){ const k = (t * .8) % 1; ball.position.set(0, .7 + Math.sin(k * Math.PI) * 2, .5 - k * .5); } else ball.position.set(.3, .13, .3); } };
    return g; } },
  bench: { w: 2, d: 1, use: 'sit', build(){
    const g = new THREE.Group(), w = mat(WOOD);
    g.add(mesh(box(1.7, .08, .45), w, V(0, .45, 0))); g.add(mesh(box(1.7, .4, .06), w, V(0, .75, -.2), [-.15, 0, 0]));
    [-.7, .7].forEach(x => g.add(mesh(box(.08, .45, .4), mat('#455a64'), V(x, .22, 0))));
    g.userData = { seat: V(0, .5, .05) }; return g; } },
  tree: { w: 1, d: 1, build(){
    const g = new THREE.Group();
    g.add(mesh(cyl(.12, .16, 1.1, 10), mat(WOOD2), V(0, .55, 0)));
    [[0, 1.45, 0, .62], [.3, 1.2, .2, .42], [-.28, 1.25, -.15, .45], [0, 1.85, 0, .4]].forEach(([x, y, z, r]) => g.add(mesh(sph(r, 16), mat('#43a047', { r: .9 }), V(x, y, z))));
    return g; } },
  appletree: { w: 1, d: 1, build(){
    const g = YARD.tree.build();
    [[.3, 1.5, .4], [-.4, 1.3, .3], [.1, 1.9, .3], [.45, 1.1, -.1]].forEach(p => g.add(mesh(sph(.08), mat('#e53935', { r: .3 }), V(...p))));
    return g; } },
  flowers: { w: 1, d: 1, walk: true, build(){
    const g = new THREE.Group(), cols = ['#f06292', '#ffd54f', '#ba68c8', '#ff8a65'];
    for (let i = 0; i < 7; i++){ const x = (i % 3 - 1) * .28, z = (Math.floor(i / 3) - 1) * .28;
      g.add(mesh(cyl(.015, .015, .3, 5), mat('#388e3c'), V(x, .15, z))); g.add(mesh(sph(.09, 10), mat(cols[i % 4]), V(x, .32, z))); }
    return g; } },
  lamp: { w: 1, d: 1, build(){
    const g = new THREE.Group();
    g.add(mesh(cyl(.05, .07, 1.8, 10), mat('#263238', { m: .5 }), V(0, .9, 0)));
    g.add(mesh(sph(.2, 16), mat('#fff59d', { e: '#ffee58', ei: .8 }), V(0, 1.9, 0)));
    return g; } },
  fountain: { w: 2, d: 2, build(){
    const g = new THREE.Group(), stone = mat('#b0bec5', { r: .8 });
    g.add(mesh(cyl(.9, .95, .35, 32), stone, V(0, .17, 0))); g.add(mesh(cyl(.8, .8, .1, 32), mat('#4fc3f7', { t: .85 }), V(0, .33, 0)));
    g.add(mesh(cyl(.12, .15, .9, 12), stone, V(0, .7, 0))); g.add(mesh(cyl(.4, .2, .15, 24), stone, V(0, 1.15, 0)));
    const drops = [];
    for (let i = 0; i < 8; i++){ const d = mesh(sph(.05, 8), mat('#b3e5fc', { e: '#81d4fa', ei: .3 }), V(0, 1.3, 0)); g.add(d); drops.push(d); }
    g.userData = { anim: t => drops.forEach((d, i) => { const k = (t * .9 + i / 8) % 1, a = i / 8 * Math.PI * 2; d.position.set(Math.cos(a) * k * .55, 1.3 + Math.sin(k * Math.PI) * .35 - k * .9, Math.sin(a) * k * .55); }) };
    return g; } },
  doghouse: { w: 2, d: 2, build(){
    const g = new THREE.Group();
    g.add(mesh(box(1.2, .8, 1.2), mat('#ef6c00'), V(0, .4, 0)));
    [-1, 1].forEach(s => g.add(mesh(box(.85, .08, 1.35), mat('#8d6e63'), V(s * .3, 1.0, 0), [0, 0, -s * .7])));
    g.add(mesh(cyl(.25, .25, .05, 20), mat('#3e2723'), V(0, .35, .61), [Math.PI / 2, 0, 0], [1, 1, 1.4]));
    g.add(mesh(sph(.12), mat('#bcaaa4'), V(.45, .05, .8), null, [1.5, .5, 1]));
    return g; } },
  snowman: { w: 1, d: 1, build(){
    const g = new THREE.Group(), w = mat('#fafafa', { r: .9 });
    g.add(mesh(sph(.42), w, V(0, .4, 0))); g.add(mesh(sph(.3), w, V(0, 1.02, 0))); g.add(mesh(sph(.22), w, V(0, 1.45, 0)));
    g.add(mesh(cone(.05, .25, 8), mat('#ff9800'), V(0, 1.45, .3), [Math.PI / 2, 0, 0]));
    [-.08, .08].forEach(x => g.add(mesh(sph(.03, 8), mat('#111'), V(x, 1.52, .19))));
    g.add(mesh(cyl(.17, .17, .25, 16), mat('#212121'), V(0, 1.72, 0)));
    return g; } },
  tent: { w: 2, d: 2, use: 'sit', build(){
    const g = new THREE.Group(), c = mat('#26a69a', { side: THREE.DoubleSide });
    [-1, 1].forEach(s => g.add(mesh(box(1.1, .05, 1.7), c, V(s * .38, .62, 0), [0, 0, s * -.95])));
    g.add(mesh(cone(.04, .2, 6), mat('#ffca28'), V(0, 1.42, .8)));
    g.userData = { seat: V(0, .2, .5) }; return g; } }
};

// ---------------- רהיטים ----------------
export const FURNI = {
  bed: { w: 2, d: 3, use: 'sleep', build(){
    const g = new THREE.Group();
    g.add(mesh(box(1.6, .45, 2.6), mat(WOOD), V(0, .22, 0)));
    g.add(mesh(box(1.5, .2, 2.4), mat('#fafafa'), V(0, .55, .05)));
    g.add(mesh(box(1.52, .12, 1.6), mat('#64b5f6', { r: .9 }), V(0, .65, .45)));
    g.add(mesh(box(.9, .18, .45), mat('#fff'), V(0, .7, -.85)));
    g.add(mesh(box(1.6, .9, .1), mat(WOOD2), V(0, .7, -1.3)));
    g.userData = { seat: V(0, .75, -.2) }; return g; } },
  desk: { w: 2, d: 1, use: 'sit', build(){
    const g = new THREE.Group(), w = mat('#90caf9');
    g.add(mesh(box(1.7, .07, .8), mat(WOOD), V(0, .75, -.1)));
    [[-.75, -.4], [.75, -.4], [-.75, .25], [.75, .25]].forEach(([x, z]) => g.add(mesh(box(.07, .75, .07), w, V(x, .37, z))));
    g.add(mesh(box(.5, .35, .05), mat('#263238'), V(.3, .98, -.3))); g.add(mesh(box(.44, .28, .01), mat('#4fc3f7', { e: '#29b6f6', ei: .4 }), V(.3, .98, -.27)));
    g.add(mesh(box(.3, .04, .22), mat('#fff176'), V(-.4, .8, -.1)));
    g.add(mesh(box(.5, .06, .5), mat('#ef5350'), V(0, .45, .5))); g.add(mesh(box(.5, .5, .06), mat('#ef5350'), V(0, .72, .73)));
    g.userData = { seat: V(0, .5, .45), face: Math.PI }; return g; } },
  chair: { w: 1, d: 1, use: 'sit', build(){
    const g = new THREE.Group(), w = mat('#ffb74d');
    g.add(mesh(box(.6, .07, .6), w, V(0, .45, 0))); g.add(mesh(box(.6, .6, .07), w, V(0, .78, -.27)));
    [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]].forEach(([x, z]) => g.add(mesh(cyl(.03, .03, .45, 6), mat(WOOD2), V(x, .22, z))));
    g.userData = { seat: V(0, .5, .05) }; return g; } },
  beanbag: { w: 1, d: 1, use: 'sit', build(){
    const g = new THREE.Group(); g.add(mesh(sph(.45), mat('#ab47bc', { r: .95 }), V(0, .3, 0), null, [1, .7, 1]));
    g.userData = { seat: V(0, .45, .05) }; return g; } },
  sofa: { w: 2, d: 1, use: 'sit', build(){
    const g = new THREE.Group(), c = mat('#5c6bc0', { r: .95 });
    g.add(mesh(box(1.8, .4, .8), c, V(0, .25, 0))); g.add(mesh(box(1.8, .6, .25), c, V(0, .6, -.3)));
    [-.85, .85].forEach(x => g.add(mesh(box(.2, .55, .8), c, V(x, .4, 0))));
    [-.4, .4].forEach(x => g.add(mesh(box(.7, .12, .55), mat('#7986cb', { r: .95 }), V(x, .5, .08))));
    g.userData = { seat: V(0, .55, .1) }; return g; } },
  tv: { w: 2, d: 1, build(){
    const g = new THREE.Group();
    g.add(mesh(box(1.5, .45, .45), mat(WOOD2), V(0, .22, -.1)));
    g.add(mesh(box(1.3, .75, .06), mat('#111', { r: .3 }), V(0, .9, -.15)));
    const scr = mesh(box(1.2, .66, .01), mat('#2196f3', { e: '#64b5f6', ei: .7 }), V(0, .9, -.11)); g.add(scr);
    g.userData = { anim: t => scr.material.emissiveIntensity = .5 + Math.sin(t * 3) * .2 }; return g; } },
  bookshelf: { w: 2, d: 1, build(){
    const g = new THREE.Group(), w = mat(WOOD);
    g.add(mesh(box(1.4, 1.8, .4), w, V(0, .9, -.25)));
    const cols = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#ff7043'];
    [.4, .95, 1.5].forEach((y, r) => { for (let i = 0; i < 6; i++) g.add(mesh(box(.14, .38, .3), mat(cols[(i + r) % 6]), V(-.5 + i * .2, y, -.05))); });
    return g; } },
  toybox: { w: 1, d: 1, build(){
    const g = new THREE.Group();
    g.add(mesh(box(.8, .5, .6), mat('#ff7043'), V(0, .25, 0))); g.add(mesh(box(.84, .08, .64), mat('#ffca28'), V(0, .52, 0)));
    g.add(mesh(sph(.12), mat('#42a5f5'), V(-.2, .65, .05))); g.add(mesh(box(.2, .2, .2), mat('#66bb6a'), V(.2, .65, 0), [0, .5, 0]));
    return g; } },
  rug: { w: 2, d: 2, walk: true, build(){
    const g = new THREE.Group(); g.add(mesh(cyl(.95, .95, .03, 40), mat('#f48fb1', { r: 1 }), V(0, .02, 0), null, [1, 1, .8]));
    g.add(mesh(tor(.7, .03), mat('#fff'), V(0, .04, 0), [Math.PI / 2, 0, 0], [1, .8, 1])); return g; } },
  floorlamp: { w: 1, d: 1, build(){ const g = new THREE.Group();
    g.add(mesh(cyl(.2, .2, .05, 16), mat('#455a64'), V(0, .03, 0))); g.add(mesh(cyl(.03, .03, 1.5, 8), mat('#455a64'), V(0, .75, 0)));
    g.add(mesh(cyl(.18, .3, .35, 20, 1, true), mat('#fff3e0', { e: '#ffe082', ei: .6, side: THREE.DoubleSide }), V(0, 1.55, 0))); return g; } },
  plant: { w: 1, d: 1, build(){ const g = new THREE.Group();
    g.add(mesh(cyl(.22, .17, .4, 16), mat('#d84315'), V(0, .2, 0)));
    for (let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2; g.add(mesh(sph(.16, 10), mat('#2e7d32'), V(Math.cos(a) * .15, .6 + (i % 2) * .15, Math.sin(a) * .15), null, [.6, 1.4, .6])); }
    return g; } },
  table: { w: 2, d: 2, build(){ const g = new THREE.Group();
    g.add(mesh(cyl(.8, .8, .07, 32), mat(WOOD), V(0, .7, 0))); g.add(mesh(cyl(.08, .12, .7, 10), mat(WOOD2), V(0, .35, 0)));
    g.add(mesh(cyl(.12, .1, .12, 12), mat('#fff'), V(.2, .8, .1))); g.add(mesh(sph(.12), mat('#e53935'), V(-.25, .8, -.1)));
    return g; } },
  fridge: { w: 1, d: 1, build(){ const g = new THREE.Group();
    g.add(mesh(box(.8, 1.8, .7), mat('#eceff1', { r: .3 }), V(0, .9, -.1)));
    [1.35, .55].forEach(y => g.add(mesh(box(.04, .3, .04), mat('#90a4ae', { m: .7 }), V(.3, y, .27))));
    g.add(mesh(box(.8, .02, .02), mat('#b0bec5'), V(0, 1.12, .26))); return g; } },
  stove: { w: 1, d: 1, build(){ const g = new THREE.Group();
    g.add(mesh(box(.85, .9, .7), mat('#fafafa', { r: .4 }), V(0, .45, -.1)));
    g.add(mesh(box(.6, .35, .02), mat('#263238', { t: .8 }), V(0, .4, .26)));
    [[-.2, -.2], [.2, -.2], [-.2, .05], [.2, .05]].forEach(([x, z]) => g.add(mesh(cyl(.1, .1, .02, 16), mat('#37474f'), V(x, .91, z))));
    g.add(mesh(cyl(.17, .15, .2, 16), mat('#e53935', { m: .4 }), V(.2, 1.02, -.2))); return g; } },
  bathtub: { w: 2, d: 1, use: 'bathe', build(){ const g = new THREE.Group(), w = mat('#fafafa', { r: .3 });
    g.add(mesh(box(1.7, .55, .85), w, V(0, .28, 0))); g.add(mesh(box(1.5, .1, .65), mat('#81d4fa', { t: .9 }), V(0, .48, 0)));
    const bubbles = []; for (let i = 0; i < 8; i++){ const b = mesh(sph(.1, 10), mat('#ffffff', { t: .8 }), V(-.6 + i * .17, .55, (i % 2 - .5) * .3)); g.add(b); bubbles.push(b); }
    g.userData = { seat: V(0, .35, 0), anim: t => bubbles.forEach((b, i) => b.position.y = .55 + Math.abs(Math.sin(t * 2 + i)) * .06) }; return g; } },
  piano: { w: 2, d: 1, use: 'play', build(){ const g = new THREE.Group(), bl = mat('#212121', { r: .25 });
    g.add(mesh(box(1.6, 1.1, .55), bl, V(0, .55, -.2))); g.add(mesh(box(1.5, .06, .3), mat('#fafafa'), V(0, .78, .18)));
    for (let i = 0; i < 10; i++) g.add(mesh(box(.06, .07, .16), bl, V(-.65 + i * .15, .82, .12)));
    g.add(mesh(box(.8, .45, .35), bl, V(0, .22, .7)));
    g.userData = { seat: V(0, .48, .7), face: Math.PI }; return g; } },
  console: { w: 1, d: 1, use: 'play', build(){ const g = new THREE.Group();
    g.add(mesh(sph(.42), mat('#e53935', { r: .9 }), V(0, .3, 0), null, [1, .7, 1]));
    g.add(mesh(box(.35, .12, .18), mat('#37474f'), V(0, .62, .25)));
    [-.1, .1].forEach(x => g.add(mesh(sph(.03, 8), mat(x < 0 ? '#43a047' : '#1e88e5'), V(x, .69, .3))));
    g.userData = { seat: V(0, .45, .05) }; return g; } },
  aquarium: { w: 2, d: 1, build(){ const g = new THREE.Group();
    g.add(mesh(box(1.4, .5, .5), mat(WOOD2), V(0, .25, -.1)));
    g.add(mesh(box(1.3, .7, .45), mat('#4fc3f7', { t: .55, r: .05 }), V(0, .86, -.1)));
    const fish = ['#ff7043', '#fdd835', '#ab47bc'].map((c, i) => { const f = mesh(sph(.07, 10), mat(c), V(0, .75 + i * .15, -.1), null, [1.6, 1, .6]); g.add(f); return f; });
    g.userData = { anim: t => fish.forEach((f, i) => { f.position.x = Math.sin(t * (.8 + i * .3) + i) * .5; f.rotation.y = Math.cos(t * (.8 + i * .3) + i) > 0 ? 0 : Math.PI; }) };
    return g; } },
  easel: { w: 1, d: 1, build(){ const g = new THREE.Group(), w = mat(WOOD);
    g.add(beam(V(-.3, 0, .15), V(0, 1.6, -.05), .03, w)); g.add(beam(V(.3, 0, .15), V(0, 1.6, -.05), .03, w)); g.add(beam(V(0, 0, -.35), V(0, 1.5, -.05), .03, w));
    g.add(mesh(box(.75, .6, .03), mat('#fffde7'), V(0, 1.15, .05), [-.1, 0, 0]));
    [['#e53935', -.15, 1.2], ['#1e88e5', .1, 1.05], ['#fdd835', .15, 1.3]].forEach(([c, x, y]) => g.add(mesh(sph(.08, 10), mat(c), V(x, y, .08), null, [1, 1, .2])));
    return g; } },
  trainset: { w: 2, d: 2, walk: true, build(){ const g = new THREE.Group();
    g.add(mesh(tor(.75, .04), mat('#8d6e63'), V(0, .03, 0), [Math.PI / 2, 0, 0]));
    const train = new THREE.Group(); g.add(train);
    train.add(mesh(box(.25, .18, .16), mat('#e53935'), V(.75, .13, 0))); train.add(mesh(cyl(.05, .05, .1, 8), mat('#212121'), V(.8, .27, 0)));
    g.userData = { anim: t => train.rotation.y = -t * .8 }; return g; } }
};

// ---------------- הבית ----------------
// הבית עומד בפינה האחורית-שמאלית של החצר: 5x4 משבצות. הדלת באמצע החזית.
export const HOUSE = { x: 0, z: 0, w: 5, d: 4 };
export const ROOMS = {
  'room-kids':    { name: 'חדר ילדים', icon: '🧸' },
  'room-living':  { name: 'סלון', icon: '🛋️' },
  'room-kitchen': { name: 'מטבח', icon: '🍳' },
  'room-bath':    { name: 'אמבטיה', icon: '🛁' },
  'room-game':    { name: 'חדר משחקים', icon: '🕹️' }
};
export function buildHouse(owned){
  const g = new THREE.Group(), W = HOUSE.w, D = HOUSE.d, wall = mat('#ffe0b2', { r: .9 }), trim = mat('#fafafa');
  const rooms = Object.keys(ROOMS).filter(r => owned.has(r)).length, two = owned.has('floor2');
  const H = 1.9;
  g.add(mesh(box(W, .15, D), mat('#bcaaa4'), V(0, .07, 0)));
  g.add(mesh(box(W - .3, H, D - .3), wall, V(0, H / 2 + .1, 0)));
  // דלת וחלונות (חלון לכל חדר)
  g.add(mesh(box(.75, 1.25, .08), mat('#6d4c41'), V(0, .72, D / 2 - .12)));
  g.add(mesh(sph(.05, 8), mat('#ffd54f', { m: .8 }), V(.22, .72, D / 2 - .06)));
  const win = (x, y, z, ry = 0) => { const w = new THREE.Group(); w.position.set(x, y, z); w.rotation.y = ry;
    w.add(mesh(box(.75, .65, .06), trim)); w.add(mesh(box(.62, .52, .07), mat('#81d4fa', { e: '#b3e5fc', ei: .25 })));
    w.add(mesh(box(.06, .52, .08), trim)); w.add(mesh(box(.62, .06, .08), trim)); g.add(w); };
  const spots = [[-1.45, 1.2], [1.45, 1.2], [-1.45, 1.2, 'side'], [1.45, 1.2, 'side2'], [0, 1.6, 'back']];
  for (let i = 0; i < Math.max(2, rooms); i++){
    const [x, y, k] = spots[i] || spots[0];
    if (!k) win(x, y, D / 2 - .12); else if (k === 'side') win(-W / 2 + .12, y, 0, Math.PI / 2); else if (k === 'side2') win(W / 2 - .12, y, 0, -Math.PI / 2); else win(0, y, -D / 2 + .12, Math.PI);
  }
  let top = H + .1;
  if (two){
    g.add(mesh(box(W - .3, 1.6, D - .3), mat('#ffccbc', { r: .9 }), V(0, top + .8, 0)));
    [-1.2, 0, 1.2].forEach(x => win(x, top + .85, D / 2 - .12));
    if (owned.has('balcony')){
      g.add(mesh(box(2.4, .1, .9), mat('#bcaaa4'), V(0, top + .05, D / 2 + .3)));
      for (let i = 0; i < 9; i++) g.add(mesh(cyl(.025, .025, .5, 6), trim, V(-1.15 + i * .29, top + .35, D / 2 + .72)));
      g.add(mesh(box(2.4, .05, .05), trim, V(0, top + .6, D / 2 + .72)));
    }
    top += 1.6;
  } else if (owned.has('balcony')){
    g.add(mesh(box(W, .1, 1.1), mat('#bcaaa4'), V(0, .12, D / 2 + .45)));
    for (let i = 0; i < 6; i++) g.add(mesh(cyl(.05, .05, 1.8, 8), trim, V(-2.2 + i * .88, 1.0, D / 2 + .95)));
    g.add(mesh(box(W + .2, .1, 1.3), mat('#a1887f'), V(0, 1.95, D / 2 + .4)));
  }
  // גג
  const roofShape = new THREE.Shape(); roofShape.moveTo(-W / 2 - .3, 0); roofShape.lineTo(0, 1.5); roofShape.lineTo(W / 2 + .3, 0); roofShape.lineTo(-W / 2 - .3, 0);
  const roof = mesh(new THREE.ExtrudeGeometry(roofShape, { depth: D + .3, bevelEnabled: false }), mat('#d84315', { r: .6 }), V(0, top, -D / 2 - .15)); g.add(roof);
  const ch = new THREE.Group(); ch.position.set(1.4, top + .6, -.6); g.add(ch);
  ch.add(mesh(box(.45, 1.1, .45), mat('#8d6e63')));
  const smoke = []; for (let i = 0; i < 4; i++){ const s = mesh(sph(.15, 10), mat('#eceff1', { t: .6 }), V(0, .8, 0)); ch.add(s); smoke.push(s); }
  g.userData = { roofTop: top + 1.5, anim: t => smoke.forEach((s, i) => { const k = (t * .35 + i / 4) % 1; s.position.set(Math.sin(k * 6) * .1, .7 + k * 1.3, 0); s.scale.setScalar(.6 + k); s.material.opacity = .6 * (1 - k); }) };
  return g;
}

// אתר בנייה: לפני שקונים בית
export function buildPlot(){
  const g = new THREE.Group();
  g.add(mesh(box(HOUSE.w, .06, HOUSE.d), mat('#a1887f', { r: 1 }), V(0, .03, 0)));
  [[-2.2, -1.7], [2.2, -1.7], [-2.2, 1.7], [2.2, 1.7]].forEach(([x, z]) => g.add(mesh(cone(.12, .45, 8), mat('#ff9800'), V(x, .25, z))));
  const sign = new THREE.Group(); sign.position.set(0, 0, 1.4); g.add(sign);
  sign.add(mesh(cyl(.04, .04, 1.1, 6), mat(WOOD2), V(0, .55, 0))); sign.add(mesh(box(1, .45, .05), mat('#fff8e1'), V(0, 1.1, 0)));
  sign.add(mesh(box(.9, .1, .06), mat('#ff9800'), V(0, 1.15, 0)));
  return g;
}

// חדר מבפנים (מצב סידור): רצפה 6x6, שני קירות מאחור, חלון ודלת. st = { w, f } מתוך style.js
export const ROOM_N = 6;
export const ROOM_DOOR = { x: 0, z: 4 };     // המשבצת שליד הדלת, בקיר השמאלי. בבית הדלת נמצאת באותו מקום
export function buildRoom(id, st = styleOf(null, id)){
  const g = new THREE.Group(), N = ROOM_N, wall = WALLS[st.w][1], wall2 = '#' + new THREE.Color(wall).multiplyScalar(.9).getHexString();
  const floor = mesh(box(N, .1, N), floorMat(FLOORS[st.f]), V(0, -.05, 0)); g.add(floor);
  for (let i = 0; i < N; i++) g.add(mesh(box(N, .005, .02), mat('#0000001a', { t: .08 }), V(0, .002, -N / 2 + i + 1)));
  g.add(mesh(box(N, 3, .15), mat(wall, { r: .9 }), V(0, 1.5, -N / 2 - .07)));
  g.add(mesh(box(.15, 3, N), mat(wall2, { r: .9 }), V(-N / 2 - .07, 1.5, 0)));
  g.add(mesh(box(N, .15, .18), mat('#fafafa'), V(0, .07, -N / 2 + .02)));
  g.add(mesh(box(.18, .15, N), mat('#fafafa'), V(-N / 2 + .02, .07, 0)));
  const w = new THREE.Group(); w.position.set(1, 1.7, -N / 2 + .02); g.add(w);
  w.add(mesh(box(1.4, 1.1, .06), mat('#fafafa'))); w.add(mesh(box(1.25, .95, .07), mat('#b3e5fc', { e: '#e1f5fe', ei: .4 })));
  w.add(mesh(box(.06, .95, .08), mat('#fafafa'))); w.add(mesh(box(1.25, .06, .08), mat('#fafafa')));
  g.add(mesh(box(.08, 1.9, .95), mat('#8d6e63'), V(-N / 2 + .02, .95, ROOM_DOOR.z - N / 2 + .5)));
  return g;
}
