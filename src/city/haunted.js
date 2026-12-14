// בית הרפאים: מבוך חשוך עם פנס. מוצאים 3 מפתחות ויוצאים בדלת (ליד ההתחלה).
// רוחות מסתובבות במסדרונות: רוח שנוגעת בך מחזירה את המפתח האחרון למקום שלו, ושולחת אותך להתחלה.
import * as THREE from 'three';
import { makeStage, V, animateLegs } from './minigame.js';

const N = 10, C = 2.2;   // N×N תאים, כל תא C מטרים (המבוך עצמו 2N+1 על 2N+1 משבצות)
export const KEYS = 3;

function makeMaze(){
  const W = 2 * N + 1, g = Array.from({ length: W }, () => Array(W).fill(1));
  let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const st = [[0, 0]]; g[1][1] = 0;
  while (st.length){ const [cx, cy] = st[st.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy, dx, dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N && g[2 * y + 1][2 * x + 1]);
    if (!nb.length){ st.pop(); continue; }
    const [nx, ny, dx, dy] = nb[Math.floor(rnd() * nb.length)]; g[2 * cy + 1 + dy][2 * cx + 1 + dx] = 0; g[2 * ny + 1][2 * nx + 1] = 0; st.push([nx, ny]); }
  // כמה פתחים נוספים, כדי שיהיו מעגלים (אפשר לברוח מרוחות)
  for (let i = 0; i < 14; i++){ const x = 1 + Math.floor(rnd() * (W - 2)), y = 1 + Math.floor(rnd() * (W - 2)); if ((x + y) % 2 === 1) g[y][x] = 0; }
  return g;
}

export function mountHaunted(host, o = {}){
  const S = makeStage(host, o, { bg: '#0c0716', fog: [10, 26] });
  const { scene, cam, sun, add, avatar, U, input } = S;
  sun.intensity = .25; sun.position.set(10, 30, 10); scene.add(new THREE.AmbientLight('#6a5a9b', 1.1)); scene.add(new THREE.HemisphereLight('#7a6aaa', '#1a1030', .9));
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...x });
  const G = makeMaze(), W = G.length, S2 = C / 2;   // משבצת = C/2
  const at = (x, z) => [Math.floor(x / S2), Math.floor(z / S2)];
  const wall = (x, z) => { const [i, j] = at(x, z); return i < 0 || j < 0 || i >= W || j >= W || G[j][i] === 1; };
  // רצפה, קירות (InstancedMesh), גג חשוך
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W * S2, W * S2), M('#5d4037')); fl.rotation.x = -Math.PI / 2; fl.position.set(W * S2 / 2, 0, W * S2 / 2); fl.receiveShadow = true; add(fl);
  const cnt = G.flat().filter(v => v).length, walls = new THREE.InstancedMesh(new THREE.BoxGeometry(S2, 1.5, S2), M('#7e6a96'), cnt); let k = 0; const mtx = new THREE.Matrix4();
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (G[j][i]){ mtx.setPosition(i * S2 + S2 / 2, .75, j * S2 + S2 / 2); walls.setMatrixAt(k++, mtx); }
  walls.castShadow = walls.receiveShadow = true; add(walls);
  // קורי עכביש ונרות
  for (let i = 0; i < 18; i++){ const x = 1 + (i * 7) % (W - 2), z = 1 + (i * 11) % (W - 2); if (G[z][x]) continue; const c = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .25, 6), M('#fff8e1', { emissive: '#ffcc80', emissiveIntensity: .8 })); c.position.set(x * S2 + S2 / 2, .13, z * S2 + S2 / 2); add(c); }
  // הדלת: תא (0,0). המפתחות: בתאים רחוקים
  const cell = (cx, cy) => V((2 * cx + 1) * S2 + S2 / 2, 0, (2 * cy + 1) * S2 + S2 / 2);
  const start = cell(0, 0); start.x -= 0;
  const door = new THREE.Mesh(new THREE.BoxGeometry(.2, 2.2, 1.2), M('#6d4c41', { emissive: '#3e2723', emissiveIntensity: .2 })); door.position.set(S2 * .55, 1.1, start.z); add(door);
  const doorGlow = new THREE.PointLight('#69f0ae', 0, 5, 2); doorGlow.position.set(S2 + .3, 1.5, start.z); add(doorGlow);
  const KEYPOS = [cell(N - 1, 0), cell(N - 1, N - 1), cell(0, N - 1)];
  const keys = KEYPOS.map((p, i) => { const g = new THREE.Group(); g.position.copy(p).setY(1); add(g);
    const gold = M('#ffd54f', { metalness: .8, roughness: .3, emissive: '#ffab00', emissiveIntensity: .7 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.18, .05, 8, 16), gold); ring.position.y = .2; g.add(ring);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(.06, .45, .06), gold); shaft.position.y = -.1; g.add(shaft);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(.16, .06, .06), gold); tooth.position.set(.08, -.28, 0); g.add(tooth);
    const L = new THREE.PointLight('#ffd54f', 3, 4, 2); g.add(L); return { g, home: p.clone(), got: false, i }; });
  // רוחות: נעות בין תאים, לפעמים לכיוון שלך
  const ghosts = [cell(5, 2), cell(2, 6), cell(7, 7), cell(6, 4), cell(4, 9)].map((p, i) => {
    const g = new THREE.Group(); g.position.copy(p).setY(.9); add(g);
    const body = new THREE.Mesh(new THREE.SphereGeometry(.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshStandardMaterial({ color: '#e1f5fe', emissive: '#b3e5fc', emissiveIntensity: .6, transparent: true, opacity: .85 })); g.add(body);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, .6, 16, 1, true), body.material); skirt.position.y = -.3; g.add(skirt);
    [-.14, .14].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#000' })); e.position.set(x, .12, .4); g.add(e); });
    const L = new THREE.PointLight('#80d8ff', 2, 3.5, 2); g.add(L);
    const cx = Math.round((p.x / S2 - 1.5) / 2), cy = Math.round((p.z / S2 - 1.5) / 2);
    return { g, cx, cy, home: { cx, cy }, to: null, sp: 1.6 + i * .15 };
  });
  // הדמות + פנס
  avatar.position.copy(start); avatar.rotation.y = Math.PI / 2;
  const torch = new THREE.SpotLight('#fff3c4', 80, 14, .75, .5, 1.2); torch.castShadow = true; add(torch); add(torch.target);
  const glow = new THREE.PointLight('#ffe0b2', 4, 5, 1.6); add(glow);
  let have = 0, gotList = [], boo = 0, won = false, tt = 0, safeUntil = 0, life = 0, lifeGiven = false, lifeUsed = false;   // life: מי שאסף את כל המפתחות מקבל חיים אחד (פעם אחת בסיבוב)
  const sparks = [];   // safeUntil: אחרי בּוּ יש כמה שניות שרוחות לא תופסות
  const free = (x, z) => ![[.25, .25], [-.25, .25], [.25, -.25], [-.25, -.25]].some(([dx, dz]) => wall(x + dx, z + dz));
  const camPos = V(start.x, 10.5, start.z + 3.2);

  S.onStep((dt, t, now) => {
    tt += dt; const a = avatar.position;
    if (!won && !boo){
      const ix = input.x(), iy = input.y(), m = Math.hypot(ix, iy);
      if (m > .1){ const sp = 3.2 * Math.min(1, m), dx = ix / m * sp * dt, dz = -iy / m * sp * dt;
        if (free(a.x + dx, a.z)) a.x += dx; if (free(a.x, a.z + dz)) a.z += dz;
        const ang = Math.atan2(ix, -iy); let d = ang - avatar.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); avatar.rotation.y += d * Math.min(1, dt * 12); }
      animateLegs(U, t, m > .1, true);
      // מפתחות
      keys.forEach(kk => { if (kk.got) return; kk.g.rotation.y = t * 2; kk.g.position.y = 1 + Math.sin(t * 3 + kk.i) * .12;
        if (Math.hypot(a.x - kk.g.position.x, a.z - kk.g.position.z) < .7){ kk.got = true; kk.g.visible = false; have++; gotList.push(kk); o.onKey?.(have);
          if (have >= KEYS && !lifeGiven){ lifeGiven = true; life = 1; o.onLife?.(); } } });
      // יציאה
      if (have >= KEYS && Math.hypot(a.x - start.x, a.z - start.z) < .8){ won = true; o.onWin?.(); }
      // רוחות
      ghosts.forEach(gh => {
        if (gh.dead) return;
        if (!gh.to){ const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const nx = gh.cx + dx, ny = gh.cy + dy; return nx >= 0 && ny >= 0 && nx < N && ny < N && nx + ny > 1 && !G[2 * gh.cy + 1 + dy][2 * gh.cx + 1 + dx]; });   // רוחות לא נכנסות לפינת ההתחלה
          // לפעמים בוחרים את הכיוון שמקרב אלייך
          const me = [(a.x / S2 - 1.5) / 2, (a.z / S2 - 1.5) / 2];
          opts.sort((p, q) => Math.hypot(gh.cx + p[0] - me[0], gh.cy + p[1] - me[1]) - Math.hypot(gh.cx + q[0] - me[0], gh.cy + q[1] - me[1]));
          const pick = !opts.length ? [0, 0] : Math.random() < .45 ? opts[0] : opts[Math.floor(Math.random() * opts.length)];
          gh.cx += pick[0]; gh.cy += pick[1]; gh.to = cell(gh.cx, gh.cy); }
        const d = gh.to.clone().setY(gh.g.position.y).sub(gh.g.position), l = d.length();
        if (l < .05) gh.to = null; else gh.g.position.add(d.multiplyScalar(Math.min(1, gh.sp * dt / l)));
        gh.g.position.y = .9 + Math.sin(t * 2 + gh.sp * 9) * .15; gh.g.lookAt(a.x, gh.g.position.y, a.z);
        if (now > safeUntil && life > 0 && Math.hypot(a.x - gh.g.position.x, a.z - gh.g.position.z) < .6){
          // החיים: הרוח מתפוצצת ונעלמת לגמרי, וממשיכים בדרך
          life = 0; lifeUsed = true; gh.dead = true; gh.g.visible = false; safeUntil = now + 1200;
          const at = gh.g.position.clone();
          for (let i = 0; i < 28; i++){ const m = new THREE.Mesh(new THREE.SphereGeometry(.07 + Math.random() * .06, 6, 4), new THREE.MeshBasicMaterial({ color: i % 3 ? '#e1f5fe' : '#b388ff', transparent: true })); m.position.copy(at); add(m);
            const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI; sparks.push({ m, v: V(Math.cos(th) * Math.sin(ph), Math.cos(ph) * .8 + .4, Math.sin(th) * Math.sin(ph)).multiplyScalar(3 + Math.random() * 3), t: 0 }); }
          o.onPop?.(); return; }
        if (now > safeUntil && Math.hypot(a.x - gh.g.position.x, a.z - gh.g.position.z) < .6){ boo = now; safeUntil = now + 4500; gh.cx = gh.home.cx; gh.cy = gh.home.cy; gh.g.position.copy(cell(gh.cx, gh.cy)).setY(.9); gh.to = null; const k2 = gotList.pop(); if (k2){ k2.got = false; k2.g.visible = true; have--; } o.onBoo?.(have); }
      });
    } else if (boo && now - boo > 1400){ boo = 0; a.copy(start); }
    for (let i = sparks.length - 1; i >= 0; i--){ const sp2 = sparks[i]; sp2.t += dt; sp2.v.y -= 6 * dt; sp2.m.position.addScaledVector(sp2.v, dt); sp2.m.material.opacity = Math.max(0, 1 - sp2.t / .9); if (sp2.t > .9){ S.scene.remove(sp2.m); sparks.splice(i, 1); } }
    // הפנס פונה לכיוון ההליכה
    const fx = Math.sin(avatar.rotation.y), fz = Math.cos(avatar.rotation.y);
    torch.position.set(a.x, 1.6, a.z); torch.target.position.set(a.x + fx * 4, .2, a.z + fz * 4); glow.position.set(a.x, 1.4, a.z);
    doorGlow.intensity = have >= KEYS ? 4 + Math.sin(t * 6) * 2 : 0;
    avatar.rotation.z = boo ? Math.sin(now / 30) * .2 : 0;
    avatar.visible = !(now < safeUntil && !boo && Math.sin(now / 80) > .3);   // מהבהבים כשמוגנים
    // מצלמה מלמעלה ובאלכסון (צפון למעלה)
    const narrow = S.W < S.H, k2 = Math.min(1, dt * 4);
    camPos.lerp(V(a.x, narrow ? 13 : 10.5, a.z + (narrow ? 3 : 3.2)), k2); cam.position.copy(camPos); cam.lookAt(a.x, 0, a.z - .3); cam.fov = narrow ? 66 : 52;
    if (now - (S.hudT || 0) > 200){ S.hudT = now; o.onHud?.({ have, of: KEYS, life, lifeUsed }); }
  });
  return {
    setJoy: (a, b) => input.setJoy(a, b), action: () => {}, actionKind: () => 'none',
    dispose: () => S.dispose(),
    _debug: { keys, ghosts, start, state: () => ({ x: avatar.position.x, z: avatar.position.z, have, won, boo: !!boo, life, lifeUsed, dead: ghosts.filter(g => g.dead).length }), teleport(x, z){ avatar.position.set(x, 0, z); }, cell }
  };
}
