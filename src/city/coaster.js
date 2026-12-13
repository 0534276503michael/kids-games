// רכבת ההרים: נוסעים לבד על מסלול ארוך עם עליות, ירידות ופניות. 3 נתיבים.
// ימינה/שמאלה = עוברים נתיב, למטה = מתכופפים (מתחת לקורות נמוכות). אוספים כוכבים: צריך לפחות GOAL.
// פגיעה בשלט או בקורה = מאבדים 3 כוכבים.
import * as THREE from 'three';
import { makeStage, V, buildRaccoon } from './minigame.js';

export const LAPS = 2;
// הפריסה של הכוכבים והמכשולים: קבועה (אותה בכל פעם), ומתפרסת על שני הסיבובים
function layout(){
  const out = []; let seed = 3; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  let u = .03;
  while (u < LAPS - .04){ const lane = Math.floor(rnd() * 3) - 1, n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) out.push({ kind: 'star', u: u + k * .0045, lane });
    u += n * .0045 + .03 + rnd() * .02;
    if (rnd() < .5){ const ob = rnd() < .4 ? { kind: 'bar', u: u - .012, lane: 9 } : { kind: 'sign', u: u - .012, lane: Math.floor(rnd() * 3) - 1 }; out.push(ob);
      if (ob.kind === 'sign' && rnd() < .3) out.push({ kind: 'sign', u: ob.u, lane: (ob.lane + 2) % 3 - 1 }); } }
  return out;
}
const LAYOUT = layout();
export const STARS = LAYOUT.filter(i => i.kind === 'star').length, GOAL = Math.round(STARS * .7);
const LANE = 1.05;

function trackCurve(){
  // מסלול סגור: יוצאים מהתחנה, עולים, יורדים, לולאות צד ופיתולים
  const P = [[0, 3, 0], [20, 3, 0], [40, 14, 6], [55, 22, 20], [50, 10, 42], [30, 4, 50], [8, 12, 62], [-18, 20, 58], [-34, 6, 40], [-30, 3, 18], [-46, 14, 2], [-40, 24, -22], [-14, 8, -34], [10, 3, -40], [30, 12, -28], [24, 6, -10]];
  return new THREE.CatmullRomCurve3(P.map(p => V(...p)), true, 'catmullrom', .5);
}

export function mountCoaster(host, o = {}){
  const S = makeStage(host, o, { bg: '#0d1b3e', fog: [50, 140] });
  const { scene, cam, sun, add, avatar, U, input } = S;
  scene.add(new THREE.HemisphereLight('#c5cae9', '#263238', 1.3)); sun.intensity = .9; sun.position.set(30, 60, 20); sun.target.position.set(0, 0, 10);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, far: 140 });
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...x });
  const curve = trackCurve(), LEN = curve.getLength(), N = 900;
  const frames = curve.computeFrenetFrames(N, true);
  // נורמל "למעלה" יציב (בלי סיבובים מוזרים): מחשבים צד = tangent × up
  const pt = u => curve.getPointAt(((u % 1) + 1) % 1), tan = u => curve.getTangentAt(((u % 1) + 1) % 1);
  const side = u => { const tt = tan(u); return new THREE.Vector3().crossVectors(tt, V(0, 1, 0)).normalize(); };
  // קרקע, כוכבים ברקע, ירח
  const gr = new THREE.Mesh(new THREE.CircleGeometry(160, 40), M('#1b5e20')); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; add(gr);
  const starsBg = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 900 }, (_, i) => i % 3 === 1 ? 40 + Math.random() * 80 : (Math.random() - .5) * 400), 3)), new THREE.PointsMaterial({ color: '#fff', size: .6, fog: false })); add(starsBg);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff9c4', fog: false })); moon.position.set(-80, 70, 120); add(moon);
  // המסילה: שתי מסילות (צינורות), אדנים ועמודים
  const rails = [-.75, .75].map(off => { const pts = []; for (let i = 0; i <= N; i++){ const u = i / N; pts.push(pt(u).add(side(u).multiplyScalar(off * 1.9))); } return new THREE.CatmullRomCurve3(pts, true); });
  rails.forEach(r => add(new THREE.Mesh(new THREE.TubeGeometry(r, N, .09, 6, true), M('#e0e0e0', { metalness: .7, roughness: .3 }))));
  for (let i = 0; i < N; i += 3){ const u = i / N, p = pt(u), s = side(u), tie = new THREE.Mesh(new THREE.BoxGeometry(3.6, .1, .3), M('#8d6e63')); tie.position.copy(p).y -= .05; tie.lookAt(p.clone().add(tan(u))); add(tie);
    if (i % 12 === 0 && p.y > 1){ const col = new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, p.y, 6), M('#ef5350')); col.position.set(p.x, p.y / 2, p.z); col.castShadow = true; add(col); } void s; }
  // אורות לאורך המסלול
  for (let i = 0; i < 24; i++){ const p = pt(i / 24); const b = new THREE.Mesh(new THREE.SphereGeometry(.25, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ff4081', '#ffeb3b', '#40c4ff'][i % 3] })); b.position.copy(p).y += 2.6; add(b); }

  // ---- כוכבים ומכשולים לאורך המסלול ----
  const items = LAYOUT.map(it => ({ ...it }));
  const starGeo = (() => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++){ const r = i % 2 ? .18 : .42, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }); })();
  items.forEach(it => {
    const p = pt(it.u), s = side(it.u), tt = tan(it.u);
    if (it.kind === 'star'){ const m = new THREE.Mesh(starGeo, M('#ffd54f', { emissive: '#ffb300', emissiveIntensity: .8, metalness: .5 })); m.position.copy(p).add(s.clone().multiplyScalar(-it.lane * LANE * 1.4)); m.position.y += 1.3; add(m); it.m = m; }
    else if (it.kind === 'bar'){ const g = new THREE.Group(); g.position.copy(p); g.lookAt(p.clone().add(tt)); add(g); const bar = new THREE.Mesh(new THREE.BoxGeometry(5, .3, .3), M('#ff1744', { emissive: '#d50000', emissiveIntensity: .6 })); bar.position.y = 1.55; g.add(bar);
      [-2.5, 2.5].forEach(x => { const pl = new THREE.Mesh(new THREE.BoxGeometry(.2, 1.7, .2), M('#424242')); pl.position.set(x, .85, 0); g.add(pl); }); it.m = g; }
    else { const g = new THREE.Group(); g.position.copy(p).add(s.clone().multiplyScalar(-it.lane * LANE * 1.4)); g.lookAt(g.position.clone().add(tt)); add(g); const sg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, .12), M('#ff9800', { emissive: '#e65100', emissiveIntensity: .4 })); sg.position.y = 1.1; sg.rotation.z = Math.PI / 4; g.add(sg);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 6), M('#616161')); st.position.y = .5; g.add(st); it.m = g; }
  });
  // הקרון והדמות בתוכו
  const cart = new THREE.Group(); add(cart);
  { const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, .6, 2), M('#e53935', { metalness: .3, roughness: .4 })); body.position.y = .45; body.castShadow = true; cart.add(body);
    const front = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.4, 16, 1, false, 0, Math.PI), M('#ffeb3b')); front.rotation.set(0, 0, Math.PI / 2); front.position.set(0, .55, 1.05); cart.add(front);
    const bar = new THREE.Mesh(new THREE.TorusGeometry(.5, .05, 6, 16, Math.PI), M('#bdbdbd', { metalness: .8 })); bar.position.set(0, .9, .5); bar.rotation.y = Math.PI; cart.add(bar); }
  avatar.scale.setScalar(.5); cart.add(avatar); avatar.position.set(0, .35, -.1); avatar.rotation.y = 0;
  U.legs?.forEach(l => l.rotation.x = -1.4); U.arms?.forEach((r, i) => { r.rotation.x = -2.8; r.rotation.z = (i ? 1 : -1) * .3; });
  const racc = buildRaccoon(); racc.scale.setScalar(.6); add(racc); racc.visible = false;

  // ---- מצב ----
  let u = 0, speed = 14, lane = 0, laneX = 0, duck = 0, got = 0, hits = 0, over = false, lap = -1, prevU = 0;
  const camPos = pt(0).add(V(0, 4, -8));
  S.onStep((dt, t, now) => {
    // רואים רק את הכוכבים והמכשולים של הסיבוב הנוכחי
    if (Math.floor(Math.min(u, LAPS - .001)) !== lap){ lap = Math.floor(Math.min(u, LAPS - .001)); items.forEach(it => { if (!it.done) it.m.visible = Math.floor(it.u) === lap; }); o.onLap?.(lap + 1); }
    if (!over){
      const tt = tan(u);
      // מהירות לפי השיפוע: יורדים מהר, עולים לאט (לא פחות מ-9)
      speed += (-tt.y * 22 - (speed - 15) * .4) * dt; speed = Math.max(9, Math.min(30, speed));
      prevU = u; u += speed * dt / LEN;
      if (u >= LAPS){ over = true; o.onEnd?.(got >= GOAL, got); }
      const sw = input.swipe(); if (sw === 'l' && lane < 1){ lane++; o.onLane?.(); } if (sw === 'r' && lane > -1){ lane--; o.onLane?.(); }
      laneX += (lane - laneX) * Math.min(1, dt * 10);
      duck = input.down() ? Math.min(1, duck + dt * 8) : Math.max(0, duck - dt * 6);
      // פגיעות ואיסוף
      for (const it of items){ if (it.done || it.u > u || it.u < prevU) continue; it.done = true;
        if (it.kind === 'star'){ if (Math.abs(it.lane - lane) < .5 || Math.abs(it.lane - laneX) < .35){ got++; it.m.visible = false;
          // איפה הכוכב על המסך: ממשם הוא "עף" למונה
          const sp = it.m.position.clone().project(cam), r = host.getBoundingClientRect();
          o.onStar?.(got, { x: r.left + (sp.x + 1) / 2 * r.width, y: r.top + (1 - sp.y) / 2 * r.height }); } }
        else if (it.kind === 'bar'){ if (duck < .6){ hits++; got = Math.max(0, got - 3); o.onHit?.('bar'); } }
        else if (Math.abs(it.lane - laneX) < .55){ hits++; got = Math.max(0, got - 3); it.m.rotation.z = 1; o.onHit?.('sign'); }
      }
    }
    const uu = Math.min(u, LAPS - .0001) % 1, p = pt(uu), tt = tan(uu), sd = side(uu);
    cart.position.copy(p).add(sd.clone().multiplyScalar(-laneX * LANE * 1.4)); cart.lookAt(cart.position.clone().add(tt));
    avatar.position.y = .35 - duck * .35; avatar.scale.set(.5, .5 * (1 - duck * .35), .5);
    items.forEach(it => { if (it.kind === 'star' && it.m.visible) it.m.rotation.y = t * 3; });
    // הדביבון מנופף מהתחנה בסוף
    // מצלמה מאחורי הקרון, קצת למעלה
    const back = cart.position.clone().sub(tt.clone().multiplyScalar(6)); back.y += 3.2;
    camPos.lerp(back, Math.min(1, dt * 6)); cam.position.copy(camPos); cam.lookAt(cart.position.clone().add(tt.clone().multiplyScalar(5)).add(V(0, .8, 0)));
    cam.fov = S.W < S.H ? 80 : 65;
    sun.target.position.copy(cart.position); sun.position.copy(cart.position).add(V(20, 40, 10));
    if (now - (S.hudT || 0) > 150){ S.hudT = now; o.onHud?.({ got, goal: GOAL, pct: Math.round(Math.min(1, u / LAPS) * 100) }); }
    void racc; void lap;
  });
  return {
    setJoy: (a, b) => input.setJoy(a, b), action: () => {}, actionKind: () => 'none',
    dispose: () => S.dispose(),
    _debug: { items, state: () => ({ u, got, hits, over, lane, speed }), setU(v){ u = v; prevU = v; }, setGot(v){ got = v; } }
  };
}
