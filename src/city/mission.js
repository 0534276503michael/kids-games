// המשימה השנייה: חללית קטנה התרסקה בגן הגדול. כאן רק הדגמים והאפקטים (מכתש, רובוט, חלקים, זיקוקים).
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);

// הרובוט בִּיפּ: גוף עגול, כיפת זכוכית, עיניים גדולות, אנטנה עם נורה מהבהבת
export function buildBip(){
  const g = new THREE.Group(), metal = mat('#cfd8dc', { m: .7, r: .25 }), accent = mat('#26c6da', { e: '#00e5ff', ei: .4 });
  const body = mesh(new THREE.SphereGeometry(.55, 20, 14), metal, V(0, .75, 0)); body.scale.set(1, 1.05, .95); g.add(body);
  g.add(mesh(cyl(.56, .56, .12, 24), accent, V(0, .75, 0)));
  const head = new THREE.Group(); head.position.y = 1.35; g.add(head);
  head.add(mesh(new THREE.SphereGeometry(.38, 18, 12), metal, V(0, 0, 0)));
  head.add(mesh(new THREE.SphereGeometry(.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#b3e5fc', { t: .45, r: .05 }), V(0, .02, 0)));
  const eyes = new THREE.Group(); head.add(eyes);
  [-.14, .14].forEach(x => { eyes.add(mesh(new THREE.SphereGeometry(.1, 12, 10), mat('#ffffff'), V(x, .02, .32))); eyes.add(mesh(new THREE.SphereGeometry(.055, 10, 8), mat('#00bcd4', { e: '#00e5ff', ei: .8 }), V(x, .02, .41))); });
  head.add(mesh(cyl(.02, .02, .45, 6), mat('#90a4ae'), V(0, .55, 0)));
  const bulb = mesh(new THREE.SphereGeometry(.08, 10, 8), mat('#ff1744', { e: '#ff1744', ei: 1.5 }), V(0, .8, 0)); head.add(bulb);
  [-1, 1].forEach(s => { const arm = new THREE.Group(); arm.position.set(s * .58, .85, 0); g.add(arm); arm.add(mesh(cyl(.05, .05, .5, 8), metal, V(0, -.22, 0))); arm.add(mesh(new THREE.SphereGeometry(.09, 10, 8), accent, V(0, -.48, 0))); g.userData[s < 0 ? 'armL' : 'armR'] = arm; });
  g.add(mesh(cyl(.25, .35, .3, 16), mat('#90a4ae', { m: .6 }), V(0, .17, 0)));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  Object.assign(g.userData, { head, bulb, eyes });
  return g;
}

// החללית הקטנה של בִּיפּ (שבורה, ואחר כך מתוקנת וממריאה)
export function buildPod(){
  const g = new THREE.Group(), white = mat('#eceff1', { m: .4, r: .3 }), red = mat('#e53935', { r: .4 });
  g.add(mesh(cyl(.9, 1.1, 2.4, 20), white, V(0, 1.4, 0)));
  g.add(mesh(new THREE.ConeGeometry(.9, 1.4, 20), red, V(0, 3.3, 0)));
  g.add(mesh(new THREE.SphereGeometry(.35, 14, 10), mat('#81d4fa', { t: .8, r: .05 }), V(0, 2, .85)));
  for (let i = 0; i < 3; i++){ const f = mesh(new THREE.BoxGeometry(.12, 1, .8), red, V(0, .5, 0)); f.position.set(Math.sin(i * 2.1) * 1, .6, Math.cos(i * 2.1) * 1); f.rotation.y = i * 2.1; g.add(f); }
  const flame = mesh(new THREE.ConeGeometry(.6, 2.2, 14), mat('#ff9100', { e: '#ff6d00', ei: 2, t: .9 }), V(0, -.9, 0), [Math.PI, 0, 0]); flame.visible = false; g.add(flame);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData.flame = flame;
  return g;
}

// המכתש: טבעת אדמה חרוכה, אבנים ועשן
export function buildCrater(){
  const g = new THREE.Group();
  const pit = mesh(new THREE.CircleGeometry(3.2, 32), mat('#3e2723', { r: 1 })); pit.rotation.x = -Math.PI / 2; pit.position.y = .22; pit.castShadow = false; g.add(pit);
  const rim = mesh(new THREE.TorusGeometry(3.3, .35, 8, 32), mat('#5d4037', { r: 1 })); rim.rotation.x = Math.PI / 2; rim.position.y = .25; g.add(rim);
  for (let i = 0; i < 9; i++){ const a = i / 9 * Math.PI * 2; g.add(mesh(new THREE.DodecahedronGeometry(.25 + (i % 3) * .1, 0), mat('#616161', { r: 1 }), V(Math.cos(a) * 3.9, .3, Math.sin(a) * 3.9))); }
  const smoke = [];
  for (let i = 0; i < 7; i++){ const s = mesh(new THREE.SphereGeometry(.5, 10, 8), new THREE.MeshBasicMaterial({ color: '#9e9e9e', transparent: true, opacity: .35, depthWrite: false })); s.castShadow = false; s.userData.ph = i / 7; g.add(s); smoke.push(s); }
  const glow = mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: .25, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = .24; g.add(glow);
  g.userData = { smoke, glow };
  return g;
}
export function stepCrater(c, t, on){
  c.userData.smoke.forEach(s => { const k = (t * .25 + s.userData.ph) % 1; s.visible = on; s.position.set(Math.sin(s.userData.ph * 9) * .8, .5 + k * 5, Math.cos(s.userData.ph * 9) * .8); s.scale.setScalar(.6 + k * 1.6); s.material.opacity = .4 * (1 - k); });
  c.userData.glow.material.opacity = on ? .2 + Math.sin(t * 3) * .08 : 0;
}

// חמשת החלקים: כל אחד זוהר ומסתובב
export const PARTS = [
  { id: 'sensor', name: 'חיישן', icon: '📡', digit: 7, color: '#00e5ff' },
  { id: 'laser', name: 'לייזר', icon: '🔦', digit: 3, color: '#ff1744' },
  { id: 'board', name: 'לוח בקרה', icon: '🎛️', digit: 9, color: '#76ff03' },
  { id: 'gem', name: 'יהלום כוח', icon: '💎', digit: 1, color: '#d500f9' },
  { id: 'fuel', name: 'תא דלק', icon: '🔋', digit: null, color: '#ffea00' }
];
export function buildPart(id){
  const P = PARTS.find(p => p.id === id), g = new THREE.Group(), glowM = mat(P.color, { e: P.color, ei: 1.2 }), metal = mat('#b0bec5', { m: .7, r: .3 });
  const core = new THREE.Group(); core.position.y = 1; g.add(core);
  if (id === 'sensor'){ core.add(mesh(new THREE.SphereGeometry(.3, 14, 10), metal)); core.add(mesh(new THREE.SphereGeometry(.16, 12, 8), glowM, V(0, 0, .22))); [0, 1, 2].forEach(i => core.add(mesh(new THREE.TorusGeometry(.42, .03, 6, 24), glowM, V(0, 0, 0), [i, i * .7, 0]))); }
  if (id === 'laser'){ core.add(mesh(cyl(.13, .18, .8, 12), metal, V(0, 0, 0), [Math.PI / 2, 0, 0])); core.add(mesh(cyl(.09, .09, .1, 10), glowM, V(0, 0, .45), [Math.PI / 2, 0, 0])); const beam = mesh(cyl(.02, .02, 3, 6), new THREE.MeshBasicMaterial({ color: P.color, transparent: true, opacity: .6 }), V(0, 0, 1.9), [Math.PI / 2, 0, 0]); core.add(beam); }
  if (id === 'board'){ core.add(mesh(new THREE.BoxGeometry(.8, .06, .55), mat('#1b5e20', { r: .5 }))); for (let i = 0; i < 6; i++) core.add(mesh(new THREE.BoxGeometry(.12, .06, .12), i % 2 ? glowM : metal, V(-.3 + (i % 3) * .3, .06, i < 3 ? -.12 : .12))); }
  if (id === 'gem'){ core.add(mesh(new THREE.OctahedronGeometry(.55, 0), mat(P.color, { e: P.color, ei: .9, t: .85, m: .3, r: .1 }))); }
  if (id === 'fuel'){ core.add(mesh(cyl(.25, .25, .75, 16), mat('#37474f', { m: .6 }))); core.add(mesh(cyl(.2, .2, .55, 16), glowM)); core.add(mesh(cyl(.1, .1, .1, 10), metal, V(0, .42, 0))); }
  const halo = mesh(new THREE.SphereGeometry(id === 'gem' ? 1.5 : .9, 16, 12), new THREE.MeshBasicMaterial({ color: P.color, transparent: true, opacity: .15, depthWrite: false })); halo.position.y = 1; halo.castShadow = false; g.add(halo);
  const light = new THREE.PointLight(P.color, 3, 6, 2); light.position.y = 1.3; g.add(light);
  g.userData = { core, halo };
  return g;
}

// זיקוקים: חלקיקים צבעוניים שמתפוצצים בשמיים
export function fireworks(scene){
  const bursts = [];
  return {
    burst(at){ const n = 40, col = new THREE.Color().setHSL(Math.random(), .9, .6), geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
      for (let i = 0; i < n; i++){ pos.set([at.x, at.y, at.z], i * 3); const d = V(Math.random() - .5, Math.random() - .3, Math.random() - .5).normalize().multiplyScalar(6 + Math.random() * 4); vel.push(d); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size: .6, transparent: true, depthWrite: false })); scene.add(pts); bursts.push({ pts, vel, t0: performance.now() }); },
    step(now, dt){
      for (let i = bursts.length - 1; i >= 0; i--){ const b = bursts[i], age = (now - b.t0) / 1000, arr = b.pts.geometry.attributes.position.array;
        if (age > 1.8){ scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); continue; }
        b.vel.forEach((v, j) => { v.y -= 6 * dt; arr[j * 3] += v.x * dt; arr[j * 3 + 1] += v.y * dt; arr[j * 3 + 2] += v.z * dt; });
        b.pts.geometry.attributes.position.needsUpdate = true; b.pts.material.opacity = 1 - age / 1.8; }
    }
  };
}
