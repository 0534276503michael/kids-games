// הכביש המהיר אל עיר העתיד: גשר ארוך מעל הים, 3 נתיבים, וכל המכוניות באות מולכם.
// ימינה/שמאלה (או העיגול לצדדים) = עוברים נתיב. כל התנגשות = חוזרים לתחילת הכביש.
// calm: נסיעה חזרה, בלי תנועה (קצרה).
import * as THREE from 'three';
import { makeStage, V } from './minigame.js';
import { buildCar } from './models.js';

const LANES = [-3.4, 0, 3.4];
export const LENGTH = 1500;

// שורות של מכוניות: קבועות (אותו מסלול בכל ניסיון), תמיד נשאר לפחות נתיב אחד פנוי
function traffic(){
  const rows = []; let seed = 21; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let z = 120; z < LENGTH - 60;){
    const k = z / LENGTH, n = rnd() < .25 + k * .5 ? 2 : 1, free = Math.floor(rnd() * 3);
    const lanes = [0, 1, 2].filter(l => l !== free).sort(() => rnd() - .5).slice(0, n);
    rows.push({ z, lanes, sp: 12 });   // כולם באותה מהירות: השורות לא מתקרבות זו לזו, ותמיד יש מעבר
    z += Math.max(30, 64 - k * 34) + rnd() * 16;
  }
  return rows;
}

export function mountHighway(host, o = {}){
  const calm = !!o.calm, LEN = calm ? 260 : LENGTH;
  const S = makeStage(host, o, { bg: '#1b1035', fog: [60, 170] });
  const { scene, cam, sun, add, avatar, input } = S;
  avatar.visible = false;
  scene.add(new THREE.HemisphereLight('#b39ddb', '#0d47a1', 1.3)); sun.intensity = 1; sun.position.set(-20, 50, 0);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 30, bottom: -30, far: 120 });
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...x });
  // ים, שקיעה, הגשר
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, LEN + 400), M('#1565c0', { roughness: .25, metalness: .3 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -8, LEN / 2); add(sea);
  const sunDisk = new THREE.Mesh(new THREE.CircleGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#ff8a65', fog: false })); sunDisk.position.set(0, 30, LEN + 260); sunDisk.lookAt(0, 30, 0); add(sunDisk);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(12, .6, LEN + 80), M('#37474f')); deck.position.set(0, -.3, LEN / 2); deck.receiveShadow = true; add(deck);
  const line = (x, dash) => { for (let z = -20; z < LEN + 40; z += dash ? 8 : 40){ const l = new THREE.Mesh(new THREE.PlaneGeometry(.18, dash ? 4 : 40), new THREE.MeshBasicMaterial({ color: dash ? '#ffffff' : '#ffeb3b' })); l.rotation.x = -Math.PI / 2; l.position.set(x, .02, z + (dash ? 2 : 20)); add(l); } };
  line(-1.7, true); line(1.7, true); line(-5.4, false); line(5.4, false);
  [-6, 6].forEach(x => { const r = new THREE.Mesh(new THREE.BoxGeometry(.3, 1, LEN + 80), M('#b0bec5', { metalness: .6 })); r.position.set(x, .5, LEN / 2); add(r); });
  for (let z = 0; z < LEN + 40; z += 30){ const p = new THREE.Mesh(new THREE.BoxGeometry(2, 8, 2), M('#546e7a')); p.position.set(0, -4.6, z); add(p);
    [-6.2, 6.2].forEach(x => { const lp = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 5, 6), M('#90a4ae')); lp.position.set(x, 2.5, z); add(lp); const b = new THREE.Mesh(new THREE.SphereGeometry(.25, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff59d' })); b.position.set(x * .9, 5, z); add(b); }); }
  // בסוף: שער ניאון של עיר העתיד ומגדלים באופק
  const arch = new THREE.Mesh(new THREE.TorusGeometry(9, .5, 10, 40, Math.PI), new THREE.MeshBasicMaterial({ color: '#00e5ff' })); arch.position.set(0, 0, LEN); add(arch);
  if (!calm) for (let i = 0; i < 14; i++){ const h = 20 + (i * 37) % 50, t = new THREE.Mesh(new THREE.BoxGeometry(6, h, 6), M('#1a237e', { emissive: ['#00e5ff', '#d500f9', '#76ff03'][i % 3], emissiveIntensity: .25, metalness: .8, roughness: .2 })); t.position.set(-50 + i * 7.5, h / 2 - 6, LEN + 60 + (i % 4) * 12); add(t); }

  // הרכב שלי
  const me = buildCar(o.car || 'sedan', o.color || '#e53935'); add(me); me.rotation.y = 0;
  // המכוניות מולנו (נבנות מראש, נוסעות בכיוון ההפוך)
  const COLORS = ['#ffeb3b', '#4caf50', '#03a9f4', '#9c27b0', '#ff9800', '#eceff1', '#f44336'], TYPES = ['sedan', 'van', 'hatch', 'sedan', 'car-jeep', 'bus'];
  const rows = calm ? [] : traffic(), cars = [];
  rows.forEach((r, i) => r.lanes.forEach((l, j) => { const c = buildCar(TYPES[(i + j) % TYPES.length], COLORS[(i * 3 + j) % COLORS.length]); c.rotation.y = Math.PI; add(c); cars.push({ g: c, z0: r.z, lane: l, sp: r.sp, z: r.z }); }));
  // ---- מצב ----
  let z = 0, lane = 1, x = 0, speed = 0, crash = 0, done = false, tries = 1, tt = 0;
  const camPos = V(0, 2.9, -6.2);
  function reset(){ z = 0; lane = 1; x = 0; speed = 0; tt = 0; cars.forEach(c => c.z = c.z0); }
  S.onStep((dt, t, now) => {
    if (!done && !crash){
      tt += dt;
      speed = Math.min(calm ? 22 : 26, speed + dt * 9);
      z += speed * dt;
      if (!calm){ const sw = input.swipe(); if (sw === 'l' && lane > 0){ lane--; o.onLane?.(); } if (sw === 'r' && lane < 2){ lane++; o.onLane?.(); } }
      // ימין במסך = x שלילי (המצלמה מאחור ומסתכלת ל-z חיובי)
      x += (-LANES[lane] - x) * Math.min(1, dt * 9);
      cars.forEach(c => { c.z -= c.sp * dt; });
      for (const c of cars){ if (Math.abs(c.z - z) < 3.6 && Math.abs(-LANES[c.lane] - x) < 1.9){ crash = now; o.onCrash?.(++tries); break; } }
      if (z >= LEN){ done = true; o.onArrive?.(); }
    } else if (crash && now - crash > 1500){ crash = 0; reset(); o.onRestart?.(); }
    cars.forEach(c => c.g.position.set(-LANES[c.lane], 0, c.z));
    me.position.set(x, 0, z); me.rotation.z = crash ? Math.sin(now / 30) * .2 : (-LANES[lane] - x) * .05; me.rotation.y = crash ? Math.sin(now / 60) * .4 : 0;
    const k = Math.min(1, dt * 6), narrow = S.W < S.H;
    camPos.lerp(V(x * .7, narrow ? 3.6 : 2.9, z - (narrow ? 7.5 : 6.2)), k); cam.position.copy(camPos); cam.lookAt(x * .5, 1, z + 10); cam.fov = narrow ? 74 : 62;
    sun.target.position.set(x, 0, z); sun.position.set(x - 20, 50, z - 10);
    if (now - (S.hudT || 0) > 150){ S.hudT = now; o.onHud?.({ pct: Math.round(Math.min(1, z / LEN) * 100), tries }); }
  });
  return {
    setJoy: (a, b) => input.setJoy(a, b), action: () => {}, actionKind: () => 'none',
    dispose: () => S.dispose(),
    _debug: { cars, rows, state: () => ({ z, lane, crash: !!crash, done, tries }), setZ(v){ z = v; } }
  };
}
