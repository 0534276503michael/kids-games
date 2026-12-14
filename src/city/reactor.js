// הכור: עומדים על גשר בתוך הכור, עם משפך אנרגיה על הגב. מלמעלה נופלים ניצוצות.
// תופסים כחולים (ממלאים את הכור), בורחים מאדומים (מרוקנים קצת ומשתקים לרגע). צריך למלא עד 100% לפני שנגמר הזמן.
import * as THREE from 'three';
import { makeStage, V, animateLegs } from './minigame.js';

const LEVELS = {
  easy: { time: 60, fill: 7, drain: 8, every: .55, fall: 5, red: .25 },
  hard: { time: 55, fill: 5, drain: 10, every: .4, fall: 7, red: .35 }
};
const XW = 5.2;

export function mountReactor(host, o = {}){
  const L = LEVELS[o.level] || LEVELS.easy;
  const S = makeStage(host, o, { bg: '#0b1030', fog: [18, 50] });
  const { scene, cam, sun, add, avatar, U, input } = S;
  scene.add(new THREE.HemisphereLight('#90caf9', '#1a237e', 1.4)); sun.position.set(4, 14, 8); sun.target.position.set(0, 2, 0);
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...x });
  // הקירות העגולים של הכור, הגשר, ומד מילוי ענק מאחור
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 20, 40, 1, true, Math.PI * .15, Math.PI * .7), M('#283593', { side: THREE.BackSide, metalness: .4 })); wall.rotation.y = Math.PI; wall.position.y = 6; add(wall);
  for (let i = 0; i < 8; i++){ const r = new THREE.Mesh(new THREE.TorusGeometry(11.8, .08, 6, 60, Math.PI * .7), new THREE.MeshBasicMaterial({ color: '#00e5ff' })); r.rotation.set(Math.PI / 2, 0, Math.PI * 1.15); r.position.y = i * 2.4 - 2; add(r); }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(XW * 2 + 1.5, .3, 2.2), M('#90a4ae', { metalness: .6, roughness: .3 })); bridge.position.y = -.15; bridge.receiveShadow = true; add(bridge);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 8, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#b3e5fc', transparent: true, opacity: .25, side: THREE.DoubleSide })); glass.position.set(0, 4, -6); add(glass);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(.92, .92, 1, 24), M('#00e5ff', { emissive: '#00b8d4', emissiveIntensity: 1.2 })); liquid.position.set(0, 0, -6); add(liquid);
  // הדמות עם משפך על הגב
  avatar.position.set(0, 0, 0); avatar.rotation.y = Math.PI;
  const funnel = new THREE.Mesh(new THREE.ConeGeometry(.55, .6, 20, 1, true), M('#ffca28', { metalness: .5, side: THREE.DoubleSide, emissive: '#ff8f00', emissiveIntensity: .3 })); funnel.rotation.x = Math.PI; funnel.position.set(0, 1.55, 0); add(funnel);
  const drops = []; let x = 0, fill = 0, stun = 0, next = 0, over = false, t0 = null;
  const blueG = new THREE.IcosahedronGeometry(.28, 1), redG = new THREE.OctahedronGeometry(.32, 0);
  // פריסה קבועה של הניצוצות (הוגן לכולם)
  let seed = L.red > .3 ? 21 : 9; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  function spawn(){ const red = rnd() < L.red, m = new THREE.Mesh(red ? redG : blueG, red ? M('#ff1744', { emissive: '#d50000', emissiveIntensity: 1.2 }) : M('#40c4ff', { emissive: '#00b0ff', emissiveIntensity: 1.2 }));
    m.position.set((rnd() - .5) * 2 * XW, 11, 0); add(m); drops.push({ m, red, v: L.fall * (.85 + rnd() * .3) }); }
  S.onStep((dt, t) => {
    if (over) return;
    if (t0 === null) t0 = t;
    const left = Math.max(0, L.time - (t - t0));
    if (stun > 0) stun -= dt;
    const mx = stun > 0 ? 0 : input.x();
    x = Math.max(-XW, Math.min(XW, x + mx * 7.5 * dt)); avatar.position.x = x; funnel.position.x = x;
    avatar.rotation.y = Math.PI + (mx ? -mx * .5 : 0); animateLegs(U, t, !!mx, true, 14);
    if (stun > 0) avatar.rotation.z = Math.sin(t * 30) * .15; else avatar.rotation.z = 0;
    if (t > next){ next = t + L.every; spawn(); }
    for (let i = drops.length - 1; i >= 0; i--){ const d = drops[i]; d.m.position.y -= d.v * dt; d.m.rotation.x += dt * 3; d.m.rotation.y += dt * 2;
      if (d.m.position.y < 1.9 && d.m.position.y > 1.1 && Math.abs(d.m.position.x - x) < .75){
        scene.remove(d.m); drops.splice(i, 1);
        if (d.red){ fill = Math.max(0, fill - L.drain); stun = .7; } else fill = Math.min(100, fill + L.fill);
        o.onCatch?.(!d.red); continue; }
      if (d.m.position.y < -1){ scene.remove(d.m); drops.splice(i, 1); } }
    liquid.scale.y = Math.max(.01, fill / 100 * 8); liquid.position.y = liquid.scale.y / 2;
    cam.position.set(x * .3, 3.2, 8.5); cam.lookAt(x * .3, 3.4, 0);
    o.onHud?.({ pct: Math.round(fill), left: Math.ceil(left) });
    if (fill >= 100){ over = true; o.onEnd?.(true); }
    else if (left <= 0){ over = true; o.onEnd?.(false); }
  });
  return { dispose: () => S.dispose(), setJoy: (a, b) => input.setJoy(a, b), action(){}, actionKind: () => 'none', _debug: { state: () => ({ fill, x, over }), setFill(v){ fill = v; } } };
}
