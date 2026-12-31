// ערכת בנייה לפנים של בניין או בית: קירות עם פתחי דלת, רצפות, חלונות, תמונות, מנורות ושלטים.
// add = מוסיף אובייקט לסצנה, walls = רשימת התנגשויות {x0,x1,z0,z1,y0,y1}, R = מספר אקראי קבוע לפי הבניין
import * as THREE from 'three';
import { mesh, mat } from './models.js';
import { artTex, labelTex, tmat } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);

export function makeKit(add, walls, R = Math.random){
  const wallBox = (x0, x1, z0, z1, y0, y1, m, solid = true) => {
    const b = mesh(box(Math.max(.01, x1 - x0), y1 - y0, Math.max(.01, z1 - z0)), m, V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); b.receiveShadow = true; add(b);
    if (solid) walls.push({ x0, x1, z0, z1, y0, y1 }); return b;
  };
  // קיר לאורך ציר עם פתחי דלת: along 'x' (z קבוע) או 'z' (x קבוע). gaps: [[מרכז, רוחב]]
  const T = .18, DOORH = 2.25;
  function wall(axis, fixed, a0, a1, y0, y1, m, gaps = [], trim = true){
    const segs = []; let cur = a0;
    gaps.slice().sort((p, q) => p[0] - q[0]).forEach(([c, w]) => { segs.push([cur, c - w / 2]); cur = c + w / 2; });
    segs.push([cur, a1]);
    for (const [s0, s1] of segs) if (s1 - s0 > .01){
      if (axis === 'x') wallBox(s0, s1, fixed - T / 2, fixed + T / 2, y0, y1, m); else wallBox(fixed - T / 2, fixed + T / 2, s0, s1, y0, y1, m);
    }
    for (const [c, w] of gaps){
      // משקוף מעל הדלת + מסגרת עץ
      if (axis === 'x') wallBox(c - w / 2, c + w / 2, fixed - T / 2, fixed + T / 2, y0 + DOORH, y1, m, false); else wallBox(fixed - T / 2, fixed + T / 2, c - w / 2, c + w / 2, y0 + DOORH, y1, m, false);
      if (trim){
        const fr = mat('#f5f0e6', { r: .6 });
        [-1, 1].forEach(sd => { const p = c + sd * (w / 2 + .05); if (axis === 'x') add(mesh(box(.1, DOORH, T + .06), fr, V(p, y0 + DOORH / 2, fixed))); else add(mesh(box(T + .06, DOORH, .1), fr, V(fixed, y0 + DOORH / 2, p))); });
        if (axis === 'x') add(mesh(box(w + .3, .12, T + .06), fr, V(c, y0 + DOORH + .05, fixed))); else add(mesh(box(T + .06, .12, w + .3), fr, V(fixed, y0 + DOORH + .05, c)));
      }
    }
    // פס תחתון (פאנל) לאורך הקיר, לעומק ולמראה
    const base = mat('#ffffff', { r: .5 });
    for (const [s0, s1] of segs) if (s1 - s0 > .05) [-1, 1].forEach(sd => {
      if (axis === 'x') add(mesh(box(s1 - s0, .14, .03), base, V((s0 + s1) / 2, y0 + .07, fixed + sd * (T / 2 + .015))));
      else add(mesh(box(.03, .14, s1 - s0), base, V(fixed + sd * (T / 2 + .015), y0 + .07, (s0 + s1) / 2)));
    });
  }
  // רצפה של אזור (מלבן) עם חומר משלו
  function floorRect(x0, x1, z0, z1, y, m){ const f = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, y + .005, (z0 + z1) / 2); f.receiveShadow = true; f.castShadow = false; add(f); }
  // תקרה + מנורות תקרה
  function ceilingLight(x, z, y){ add(mesh(cyl(.32, .32, .05, 24), mat('#fffde7', { e: '#fff8e1', ei: 1.4 }), V(x, y - .03, z))); add(mesh(cyl(.36, .36, .03, 24), mat('#e0e0e0', { m: .5 }), V(x, y - .005, z))); }
  // תמונה ממוסגרת על קיר. normal: לאן התמונה פונה
  function picture(x, y, z, nx, nz, w = 1, h = .75, map = artTex(Math.floor(R() * 1000))){
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(nx, nz);
    g.add(mesh(box(w + .12, h + .12, .05), mat('#6d4c41', { r: .5 }), V(0, 0, 0)));
    const p = mesh(new THREE.PlaneGeometry(w, h), tmat(map, { r: .6 })); p.position.z = .03; p.castShadow = false; g.add(p); add(g); return g;
  }
  // חלון בקיר חיצוני: שמיים בהירים, מסגרת, אדן וווילונות
  function windowOn(x, y, z, nx, nz, w = 1.8, h = 1.3, curtains = true, ccol = '#ef9a9a'){
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(nx, nz);
    const sky = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#cfefff' })); sky.position.z = .1; g.add(sky);
    const fr = mat('#fafafa', { r: .4 });
    g.add(mesh(box(w + .16, .1, .14), fr, V(0, h / 2 + .05, .1))); g.add(mesh(box(w + .3, .08, .3), fr, V(0, -h / 2 - .04, .16)));
    [-1, 0, 1].forEach(s => g.add(mesh(box(.08, h, .12), fr, V(s * w / 2, 0, .12))));
    g.add(mesh(box(w, .06, .1), fr, V(0, 0, .12)));
    if (curtains){ const cm = mat(ccol, { r: 1 }); [-1, 1].forEach(s => g.add(mesh(box(.42, h + .5, .06), cm, V(s * (w / 2 + .12), .05, .22)))); g.add(mesh(cyl(.03, .03, w + 1.1, 8), mat('#8d6e63'), V(0, h / 2 + .35, .24), [0, 0, Math.PI / 2])); }
    add(g); return g;
  }
  function sign(text, x, y, z, nx, nz, w = .9, h = .34, bg = '#37474f', fg = '#fff'){
    const p = mesh(new THREE.PlaneGeometry(w, h), tmat(labelTex(text, bg, fg), { r: .5 })); p.position.set(x + nx * .1, y, z + nz * .1); p.rotation.y = Math.atan2(nx, nz); p.castShadow = false; add(p); return p;
  }
  return { wallBox, wall, floorRect, ceilingLight, picture, windowOn, sign };
}
