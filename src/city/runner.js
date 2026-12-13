// מרדף על הגגות: רצים קדימה לבד. ימינה/שמאלה מחליפים נתיב, רווח/למעלה קופצים.
// מכשולים: ארובות (מחליפים נתיב), מזגנים נמוכים (קופצים), רווחים בין גגות (קופצים).
// כל פגיעה = הדביבון מתרחק. מגיעים אליו = תפסתם! אם הוא מתרחק מדי, הוא בורח ומנסים שוב.
import * as THREE from 'three';
import { makeStage, V, animateLegs, buildRaccoon } from './minigame.js';

const LANES = [-2.2, 0, 2.2], G = 26, JUMP = 9.5, START_GAP = 28, LOSE_GAP = 52;

// המסלול: בניינים עם רווחים, ועליהם מכשולים. קבוע (אותו מסלול בכל פעם), כדי שאפשר יהיה ללמוד אותו
function course(){
  const roofs = [], obs = []; let z = 0, i = 0, seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  while (z < 900){
    const len = 34 + Math.floor(rnd() * 22), h = 8 + Math.floor(rnd() * 3) * 1.5;
    roofs.push({ z0: z, z1: z + len, h, color: ['#8d6e63', '#78909c', '#a1887f', '#90a4ae'][i % 4] });
    for (let oz = z + (i ? 8 : 26); oz < z + len - 6; oz += 12 + rnd() * 8){
      const kind = rnd() < .55 ? 'chimney' : 'ac', lane = Math.floor(rnd() * 3);
      obs.push({ z: oz, lane, kind, h });
      if (kind === 'chimney' && rnd() < .45 && oz > 150) obs.push({ z: oz, lane: (lane + 1 + Math.floor(rnd() * 2)) % 3, kind: 'chimney', h });   // שתי ארובות: נשאר נתיב אחד
    }
    z += len + 3.4 + Math.min(2.2, i * .12); i++;   // הרווחים גדלים קצת ככל שמתקדמים
  }
  return { roofs, obs, end: z };
}

export function mountRunner(host, o = {}){
  const S = makeStage(host, o, { bg: '#ffb74d', fog: [40, 120] });
  const { scene, cam, sun, add, avatar, U, input } = S;
  scene.background = new THREE.Color('#ffcc80');
  scene.add(new THREE.HemisphereLight('#fff3e0', '#5d4037', 1.3)); sun.intensity = 1.4;
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...x });
  const { roofs, obs } = course();
  // הבניינים (הכיוון: רצים לכיוון z חיובי), ובניינים ברקע משני הצדדים
  roofs.forEach(r => {
    const len = r.z1 - r.z0, b = new THREE.Mesh(new THREE.BoxGeometry(8, r.h, len), M(r.color)); b.position.set(0, r.h / 2 - .01, r.z0 + len / 2); b.receiveShadow = true; add(b);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(8.3, .3, len + .2), M('#5d4037')); edge.position.set(0, r.h, r.z0 + len / 2); add(edge);
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.6, .05, len - .4), M('#bcaaa4')); top.position.set(0, r.h + .16, r.z0 + len / 2); top.receiveShadow = true; add(top);
    for (let zz = r.z0 + 3; zz < r.z1 - 2; zz += 4) for (let yy = 1.5; yy < r.h - 1; yy += 2.2) [-4.02, 4.02].forEach(x => { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.2), M('#ffe082', { emissive: '#ffb300', emissiveIntensity: .35 })); w.position.set(x, yy, zz); w.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; add(w); });
  });
  for (let z = -20; z < 950; z += 14) [-1, 1].forEach(s => { const h = 10 + ((z * 7 + s * 13) % 17); const b = new THREE.Mesh(new THREE.BoxGeometry(9, h, 11), M(['#a1887f', '#8d6e63', '#bcaaa4', '#90a4ae'][Math.abs(z + s) % 4])); b.position.set(s * (14 + (z % 3)), h / 2 - 4, z); add(b); });
  const sunDisk = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#fff3e0', fog: false })); sunDisk.position.set(-20, 30, 1100); add(sunDisk); sunDisk.lookAt(0, 30, 0);
  // מכשולים
  const obsM = obs.map(ob => {
    const g = new THREE.Group(); g.position.set(-LANES[ob.lane], ob.h + .15, ob.z); add(g);
    if (ob.kind === 'chimney'){ const c = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 1.2), M('#b71c1c')); c.position.y = 1.3; c.castShadow = true; g.add(c); const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, .25, 1.4), M('#424242')); cap.position.y = 2.7; g.add(cap); }
    else { const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, .7, 1), M('#cfd8dc', { metalness: .4 })); c.position.y = .35; c.castShadow = true; g.add(c); const fan = new THREE.Mesh(new THREE.CircleGeometry(.25, 14), M('#455a64')); fan.position.set(0, .4, -.51); fan.rotation.y = Math.PI; g.add(fan); }
    return { ...ob, g, hit: false };
  });
  // הגנב
  const thief = buildRaccoon(); thief.scale.setScalar(1.05); add(thief);

  // ---- מצב ----
  let z = 2, lane = 1, x = 0, y = roofs[0].h + .15, vy = 0, speed = 9, gap = START_GAP, stun = 0, won = false, lost = false, tt = 0, ended = 0;
  avatar.rotation.y = 0;
  const roofAt = zz => roofs.find(r => zz >= r.z0 - .3 && zz <= r.z1 + .3);
  const camPos = V(0, y + 2.7, z - 4.6);

  S.onStep((dt, t, now) => {
    tt += dt;
    if (!won && !lost){
      speed = Math.min(14, 9 + tt * .12) * (stun > 0 ? .45 : 1); stun = Math.max(0, stun - dt);
      z += speed * dt;
      const sw = input.swipe(); if (sw === 'l' && lane > 0){ lane--; o.onLane?.(); } if (sw === 'r' && lane < 2){ lane++; o.onLane?.(); }
      // ימינה במסך: המצלמה מאחור ומסתכלת ל-z חיובי, אז ימין במסך = x שלילי
      x += (-LANES[lane] - x) * Math.min(1, dt * 12);
      const r = roofAt(z), floor = r ? r.h + .15 : -50;
      const grounded = y <= floor + .01 && vy <= 0;
      if (input.jump() && grounded){ vy = JUMP; o.onJump?.(); }
      vy -= G * dt; y += vy * dt;
      if (r && y <= floor && y > floor - 1.2){ y = floor; vy = 0; }
      // נפלנו לרווח: הדביבון מתרחק, ומעלים אותנו לגג הבא
      if (y < (roofAt(z - 3)?.h ?? 0) - 2.5){ const nx = roofs.find(q => q.z0 > z - 1); if (nx){ z = nx.z0 + 1; y = nx.h + .15; vy = 0; } gap += 10; stun = 1; o.onFall?.(); }
      // מכשולים
      for (const ob of obsM){ if (ob.hit || Math.abs(ob.z - z) > .8 || Math.abs(x + LANES[ob.lane]) > 1.1) continue;
        const tall = ob.kind === 'chimney' ? 2.6 : .7;
        if (y - (ob.h + .15) < tall - .05){ ob.hit = true; gap += 6; stun = .8; o.onHit?.(ob.kind); ob.g.rotation.z = .3; } }
      gap -= dt * (stun > 0 ? -1.2 : 1.05);
      if (gap <= 1.2){ won = true; ended = now; o.onWin?.(); }
      if (gap >= LOSE_GAP){ lost = true; ended = now; o.onLose?.(); }
    }
    // הגנב רץ לפנינו (וקופץ מעל רווחים)
    const tz = z + Math.max(1.2, gap), tr = roofAt(tz), th = tr ? tr.h + .15 : (roofAt(tz - 4)?.h ?? 9) + 1.5;
    thief.position.set(Math.sin(tt * 1.3) * 1.6, won ? th : th + Math.abs(Math.sin(tt * 9)) * .25, won ? z + 1.4 : tz);
    thief.rotation.y = won ? Math.PI : 0;
    thief.userData.legs.forEach((l, i) => l.rotation.x = won ? 0 : Math.sin(tt * 14 + i * Math.PI) * .8); thief.userData.tail.rotation.x = Math.sin(tt * 7) * .3;
    if (lost) thief.position.z += (now - ended) / 60;
    avatar.position.set(x, y, z); avatar.rotation.z = stun > 0 ? Math.sin(now / 40) * .15 : 0;
    animateLegs(U, t, !won && !lost, y <= (roofAt(z)?.h ?? -50) + .2, 16);
    // מצלמה מאחורי הגב
    const k = Math.min(1, dt * 5), narrow = S.W < S.H;
    camPos.lerp(V(x * .7, y + (narrow ? 3.2 : 2.7), z - (narrow ? 5.6 : 4.6)), k); cam.position.copy(camPos); cam.lookAt(x * .5, y + 1.1, z + 7); cam.fov = narrow ? 74 : 62;
    sun.position.set(x - 6, y + 18, z - 4); sun.target.position.set(x, y, z + 4);
    if (now - (S.hudT || 0) > 150){ S.hudT = now; o.onHud?.({ gap: Math.max(0, Math.round(gap)), lose: LOSE_GAP }); }
  });

  return {
    setJoy: (a, b) => input.setJoy(a, b), action: () => input.action(), actionKind: () => 'jump',
    dispose: () => S.dispose(),
    _debug: { LANES, roofs, obs: obsM, state: () => ({ z, lane, y, gap, won, lost, stun, speed }), setGap(g){ gap = g; } }
  };
}
