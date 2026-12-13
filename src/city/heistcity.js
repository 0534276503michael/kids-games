// המשימה השלישית בעיר: הדגמים (כיכר עם כן ריק, מחסן ישן, כספת, עקבות, כתר)
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);

export function buildCrown(){
  const g = new THREE.Group(), gold = mat('#ffc107', { m: .85, r: .25, e: '#ff8f00', ei: .25 });
  g.add(mesh(cyl(.42, .38, .32, 24, 1), gold, V(0, .16, 0)));
  for (let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2; g.add(mesh(new THREE.ConeGeometry(.1, .32, 8), gold, V(Math.cos(a) * .37, .46, Math.sin(a) * .37)));
    g.add(mesh(new THREE.SphereGeometry(.06, 8, 6), mat(['#e53935', '#1e88e5', '#43a047'][i % 3], { e: ['#e53935', '#1e88e5', '#43a047'][i % 3], ei: .6 }), V(Math.cos(a) * .4, .16, Math.sin(a) * .4))); }
  return g;
}

// הכיכר: כן שיש עם תיבת זכוכית שבורה, סרט משטרה מסביב
export function buildPlaza(){
  const g = new THREE.Group();
  g.add(mesh(cyl(3.2, 3.4, .2, 32), mat('#e0e0e0', { r: .6 }), V(0, .2, 0)));
  g.add(mesh(box(1.1, 1.3, 1.1), mat('#f5f5f5', { r: .3 }), V(0, .95, 0)));
  g.add(mesh(box(1.3, .12, 1.3), mat('#bdbdbd'), V(0, 1.66, 0)));
  // זכוכית שבורה: שברים על הרצפה וקצת על הכן
  const glass = mat('#b3e5fc', { t: .5, r: .05 });
  for (let i = 0; i < 10; i++){ const s = mesh(box(.25 + (i % 3) * .1, .02, .18), glass, V(Math.cos(i * 1.9) * (1 + (i % 4) * .4), .32, Math.sin(i * 1.9) * (1 + (i % 4) * .4))); s.rotation.y = i; g.add(s); }
  [[-.55, .55], [.55, -.55]].forEach(([x, z]) => g.add(mesh(box(.04, .6, .04), glass, V(x, 2, z))));
  const crown = buildCrown(); crown.position.set(0, 1.72, 0); crown.visible = false; g.add(crown);
  // סרט משטרה
  const tape = mat('#ffeb3b', { r: .6 });
  [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]].forEach(([x, z]) => g.add(mesh(cyl(.06, .08, 1, 8), mat('#ff6f00'), V(x, .7, z))));
  [[0, -2.4, 4.8, 0], [2.4, 0, 4.8, Math.PI / 2], [0, 2.4, 4.8, 0], [-2.4, 0, 4.8, Math.PI / 2]].forEach(([x, z, l, r]) => { const t = mesh(box(l, .12, .02), tape, V(x, 1.05, z)); t.rotation.y = r; t.castShadow = false; g.add(t); });
  g.userData = { crown };
  return g;
}

// המחסן הישן: קירות פח, גג משופע, דלת גלילה גדולה, שלט
export function buildWarehouse(){
  const g = new THREE.Group(), tin = mat('#78909c', { m: .4, r: .6 }), rust = mat('#8d6e63', { r: .9 });
  g.add(mesh(box(9, 5, 10), tin, V(0, 2.5, 0)));
  const roof = mesh(new THREE.CylinderGeometry(5.3, 5.3, 10.4, 3, 1), rust, V(0, 5.6, 0)); roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); roof.scale.set(1, 1, .38); g.add(roof);
  for (let z = -4.6; z <= 4.6; z += .6) g.add(mesh(box(.06, 5, .06), mat('#607d8b'), V(4.52, 2.5, z)));
  // דלת גלילה בצד המזרחי (פונה לכביש), פתוחה קצת למטה: חושך בפנים
  g.add(mesh(box(.12, 3.4, 3.6), mat('#b0bec5', { m: .5, r: .4 }), V(4.56, 2.35, 0)));
  g.add(mesh(box(.14, .6, 3.6), mat('#000000'), V(4.6, .3, 0)));
  const sign = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#3e2723'; x.fillRect(0, 0, 256, 80); x.fillStyle = '#ffcc80'; x.font = 'bold 40px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('מחסן 7', 128, 42); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const s = mesh(new THREE.PlaneGeometry(2.4, .75), new THREE.MeshBasicMaterial({ map: sign })); s.position.set(4.62, 4.4, 0); s.rotation.y = Math.PI / 2; s.castShadow = false; g.add(s);
  const lamp = mesh(new THREE.SphereGeometry(.18, 10, 8), mat('#fff59d', { e: '#ffee58', ei: 1.2 }), V(4.9, 3.9, 1.6)); g.add(lamp);
  [[5.4, -2.6], [5.6, 2.6], [5.2, 3.4]].forEach(([x, z], i) => g.add(mesh(box(.9, .9 - i * .2, .9), mat('#a1887f'), V(x, .45 - i * .1, z))));
  return g;
}

// כספת קטנה מתחת למגלשה
export function buildSafe(){
  const g = new THREE.Group();
  g.add(mesh(box(.8, .8, .7), mat('#455a64', { m: .7, r: .35 }), V(0, .4, 0)));
  const dial = mesh(cyl(.16, .16, .06, 20), mat('#cfd8dc', { m: .9, r: .2 }), V(0, .45, .37)); dial.rotation.x = Math.PI / 2; g.add(dial);
  g.add(mesh(box(.06, .3, .06), mat('#ffd54f', { m: .8 }), V(.25, .45, .37)));
  const glint = mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), V(-.3, .78, .3)); g.add(glint);
  g.userData = { dial, glint };
  return g;
}

// טביעת כף רגל של דביבון, זוהרת
export function buildPaw(){
  const g = new THREE.Group(), m2 = new THREE.MeshBasicMaterial({ color: '#d500f9', transparent: true, opacity: .9 });
  const pad = new THREE.Mesh(new THREE.CircleGeometry(.32, 16), m2); pad.rotation.x = -Math.PI / 2; pad.scale.set(1, 1.2, 1); g.add(pad);
  for (let i = 0; i < 4; i++){ const t = new THREE.Mesh(new THREE.CircleGeometry(.12, 10), m2); t.rotation.x = -Math.PI / 2; t.position.set(-.3 + i * .2, 0, .42 + (i % 3 ? .08 : 0)); g.add(t); }
  // חץ קטן לפני האצבעות: לאן ממשיכים
  const arr = new THREE.Mesh(new THREE.CircleGeometry(.26, 3), m2); arr.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); arr.position.set(0, .01, 1.05); g.add(arr);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.7, .85, 28), new THREE.MeshBasicMaterial({ color: '#ea80fc', transparent: true, opacity: .6, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 6, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ea80fc', transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 3; g.add(beam);
  g.traverse(m => { m.castShadow = false; });
  g.position.y = .06;
  g.userData = { ring, beam };
  return g;
}
