// טיסה עם ניצוץ: הרחפן טס קדימה לבד בין העננים, ואנחנו מזיזים אותו למעלה, למטה ולצדדים כדי לעבור דרך טבעות אור.
// צריך לעבור לפחות goal טבעות. ברמה קשה יש גם סלעים מסתובבים: פגיעה = מאבדים 2 טבעות ומאטים לרגע.
import * as THREE from 'three';
import { makeStage, V } from './minigame.js';
import { buildSpark } from './futquest.js';

const LEVELS = {
  easy: { rings: 30, goal: 22, speed: 13, gap: 16, spread: 3.2, rocks: 0 },
  hard: { rings: 36, goal: 27, speed: 16, gap: 15, spread: 4, rocks: 2 }
};
const XW = 5, Y0 = .8, Y1 = 8;   // גבולות הטיסה

// הפריסה קבועה (אותה בכל פעם), כדי שאפשר יהיה ללמוד ולהשתפר
function layout(L){
  let seed = L.rocks ? 11 : 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const rings = [], rocks = []; let x = 0, y = 4;
  for (let i = 0; i < L.rings; i++){
    x = Math.max(-XW + 1, Math.min(XW - 1, x + (rnd() - .5) * 2 * L.spread)); y = Math.max(Y0 + 1, Math.min(Y1 - 1, y + (rnd() - .5) * 2 * L.spread * .7));
    const z = -30 - i * L.gap; rings.push({ x, y, z });
    for (let k = 0; k < L.rocks; k++){ const rz = z + L.gap * (.35 + k * .3); let rx, ry; do { rx = (rnd() - .5) * 2 * XW; ry = Y0 + rnd() * (Y1 - Y0); } while (Math.hypot(rx - x, ry - y) < 2.2); rocks.push({ x: rx, y: ry, z: rz, r: .9 + rnd() * .5 }); }
  }
  return { rings, rocks, end: -30 - L.rings * L.gap - 10 };
}

export function mountDrone(host, o = {}){
  const L = LEVELS[o.level] || LEVELS.easy, lay = layout(L);
  const S = makeStage(host, o, { bg: o.level === 'hard' ? '#120a2e' : '#b39ddb', fog: [30, 120] });
  const { scene, cam, sun, add, avatar, U, input } = S;
  scene.add(new THREE.HemisphereLight('#e1d5ff', '#3a4a8a', 2)); sun.position.set(10, 30, 10);
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...x });
  // עננים למטה, כוכבים (ברמה קשה) ופסי אור בצדדים
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 1200), M(o.level === 'hard' ? '#311b92' : '#ede7f6', { roughness: 1 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -3, -500); add(sea);
  for (let i = 0; i < 70; i++){ const c = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 4, 10, 8), M(o.level === 'hard' ? '#4527a0' : '#ffffff', { roughness: 1 })); c.position.set((Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 30), -3 + Math.random() * 3, -Math.random() * 600); c.scale.y = .5; add(c); }
  if (o.level === 'hard') add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 1500 }, (_, i) => i % 3 === 0 ? (Math.random() - .5) * 200 : i % 3 === 1 ? Math.random() * 80 : -Math.random() * 700), 3)), new THREE.PointsMaterial({ color: '#fff', size: .5, fog: false })));
  // הטבעות
  const ringGeo = new THREE.TorusGeometry(1.4, .14, 10, 36);
  const rings = lay.rings.map(r => { const m = new THREE.Mesh(ringGeo, M('#ffea00', { emissive: '#ffab00', emissiveIntensity: 1 })); m.position.set(r.x, r.y, r.z); add(m); return { ...r, m, done: false }; });
  const rocks = lay.rocks.map(r => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r.r, 0), M('#6d4c41', { roughness: .9 })); m.position.set(r.x, r.y, r.z); m.castShadow = true; add(m); return { ...r, m, hit: false }; });
  // ניצוץ, והדמות שלנו רוכבת עליו
  const sp = buildSpark(); add(sp); sp.scale.setScalar(1.2);
  avatar.scale.setScalar(.38); sp.add(avatar); avatar.position.set(0, .95, 0); avatar.rotation.y = Math.PI;
  U.legs?.forEach((l, i) => { l.rotation.x = -1.3; l.rotation.z = (i ? 1 : -1) * .3; });
  const pos = V(0, 4, 0); let speed = L.speed, slowT = 0, got = 0, finished = false, passed = 0;
  S.onStep((dt, t) => {
    if (finished) return;
    if (slowT > 0) slowT -= dt;
    const sp2 = slowT > 0 ? speed * .45 : speed;
    pos.z -= sp2 * dt;
    pos.x = Math.max(-XW, Math.min(XW, pos.x + input.x() * 7 * dt));
    pos.y = Math.max(Y0, Math.min(Y1, pos.y + input.y() * 6 * dt));
    sp.position.copy(pos); sp.rotation.z = -input.x() * .35; sp.rotation.x = input.y() * .25;
    sp.userData.props.forEach(p => p.rotation.y += dt * 30);
    rings.forEach(r => { r.m.rotation.z = t; if (r.done || pos.z > r.z) return; r.done = true; passed++;
      if (Math.hypot(pos.x - r.x, pos.y - r.y) < 1.45){ got++; r.m.material = M('#76ff03', { emissive: '#64dd17', emissiveIntensity: 1.2 }); r.m.scale.setScalar(1.3); o.onRing?.(); }
      else r.m.material = M('#78909c', { transparent: true, opacity: .4 }); });
    rocks.forEach(r => { r.m.rotation.x = t * .8; r.m.rotation.y = t * 1.1; if (r.hit) return;
      if (Math.abs(pos.z - r.z) < r.r + .3 && Math.hypot(pos.x - r.x, pos.y - r.y) < r.r + .45){ r.hit = true; got = Math.max(0, got - 2); slowT = .8; o.onHit?.(); } });
    // המצלמה מאחור ומעט למעלה
    cam.position.set(pos.x * .6, pos.y + 2.4, pos.z + 7); cam.lookAt(pos.x * .8, pos.y + .6, pos.z - 6);
    sun.position.set(pos.x + 10, 30, pos.z + 10); sun.target.position.copy(pos);
    o.onHud?.({ got, goal: L.goal, pct: Math.min(100, Math.round(passed / rings.length * 100)) });
    if (pos.z < lay.end){ finished = true; o.onEnd?.(got >= L.goal, got, L.goal); }
  });
  return { dispose: () => S.dispose(), setJoy: (x, y) => input.setJoy(x, y), action(){}, actionKind: () => 'none', _debug: { pos, rings, rocks, L, state: () => ({ got, passed, finished }) } };
}
