// דוכן הקליעה: לוחצים/נוגעים על מטרות. 60 שניות. ברווזים (1), דובים שקופצים (2), בלונים (3), ברווז זהב (8). פצצות: מינוס 5.
// צריך לפחות GOAL נקודות כדי לעבור. במחשב אפשר גם לכוון עם החיצים ולירות ברווח.
import * as THREE from 'three';
import { makeStage, V } from './minigame.js';

export const GOAL = 100, TIME = 60;

export function mountShooting(host, o = {}){
  const S = makeStage(host, o, { bg: '#1a0f2e', fog: [30, 60] });
  const { scene, cam, sun, add, avatar, input } = S;
  avatar.visible = false;
  scene.add(new THREE.HemisphereLight('#ffe0f0', '#30203a', 1.4)); sun.position.set(0, 10, 10); sun.target.position.set(0, 2, 0);
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...x });
  const box = (w, h, d, m, x, y, z) => { const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); e.position.set(x, y, z); e.receiveShadow = true; return add(e); };
  // הדוכן: קיר אחורי, גגון מפוספס, שלושה מסלולים, נורות
  box(14, 7, .3, M('#4a148c'), 0, 3, -2);
  for (let i = 0; i < 14; i++){ const a = box(1, .5, 1.6, M(i % 2 ? '#ffffff' : '#e53935'), -6.5 + i, 6.6, -1.2); a.rotation.x = .3; }
  [0.9, 2.4, 3.9].forEach((y, i) => box(14, .2, .8, M(['#795548', '#6d4c41', '#5d4037'][i]), 0, y - .55, -1.4));
  box(14, 1, 1, M('#ad1457'), 0, .2, 1.2);
  const bulbs = []; for (let i = 0; i < 20; i++){ const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), M('#ffeb3b', { emissive: '#ffeb3b', emissiveIntensity: 1 })); b.position.set(-6.8 + i * .72, 6.15, -.5); add(b); bulbs.push(b); }
  [-5, 0, 5].forEach(x => { const L = new THREE.PointLight('#fff3e0', 10, 12, 1.5); L.position.set(x, 5, 2); add(L); });
  cam.position.set(0, 2.6, 9); cam.lookAt(0, 2.4, -1);

  // ---- מטרות ----
  const targets = [];
  function duckMesh(gold){
    const g = new THREE.Group(), c = gold ? '#ffc107' : '#fdd835';
    const body = new THREE.Mesh(new THREE.SphereGeometry(.32, 14, 10), M(c, gold ? { metalness: .8, roughness: .3, emissive: '#ff8f00', emissiveIntensity: .4 } : {})); body.scale.set(1.2, .9, .8); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), M(c)); head.position.set(.3, .3, 0); g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(.07, .2, 8), M('#ff6f00')); beak.rotation.z = -Math.PI / 2; beak.position.set(.52, .28, 0); g.add(beak);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.035, 6, 4), M('#000')); eye.position.set(.38, .36, .15); g.add(eye);
    return g;
  }
  function bearMesh(){ const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CircleGeometry(.45, 20), M('#8d6e63', { side: THREE.DoubleSide })); g.add(b);
    [-.32, .32].forEach(x => { const e = new THREE.Mesh(new THREE.CircleGeometry(.16, 12), M('#6d4c41')); e.position.set(x, .38, -.01); g.add(e); });
    const ring = new THREE.Mesh(new THREE.RingGeometry(.2, .28, 20), M('#e53935')); ring.position.z = .01; g.add(ring); const dot = new THREE.Mesh(new THREE.CircleGeometry(.1, 12), M('#e53935')); dot.position.z = .01; g.add(dot); return g; }
  function balloonMesh(){ const g = new THREE.Group(); const c = ['#e53935', '#1e88e5', '#43a047', '#ab47bc', '#ff7043'][Math.floor(Math.random() * 5)];
    const b = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), M(c, { roughness: .3 })); b.scale.y = 1.2; g.add(b); const s = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .8, 4), M('#eeeeee')); s.position.y = -.75; g.add(s); return g; }
  function bombMesh(){ const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), M('#212121', { roughness: .4 })));
    const f = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .25, 6), M('#8d6e63')); f.position.set(.12, .3, 0); f.rotation.z = -.4; g.add(f);
    const sp = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff9100' })); sp.position.set(.2, .43, 0); g.add(sp); g.userData.spark = sp; return g; }
  function spawn(kind, x, y, extra = {}){
    const g = kind === 'duck' ? duckMesh(false) : kind === 'gold' ? duckMesh(true) : kind === 'bear' ? bearMesh() : kind === 'balloon' ? balloonMesh() : bombMesh();
    g.position.set(x, y, -1.1); add(g);
    const t = { kind, g, pts: { duck: 1, gold: 8, bear: 2, balloon: 3, bomb: -5 }[kind], dead: false, ...extra }; g.traverse(m => m.userData.t = t); targets.push(t); return t;
  }
  // ---- מצב ----
  let score = 0, left = TIME, over = false, spawnT = 0, bearT = 1, balloonT = 2, hits = 0;
  const aim = V(0, 2.4, -1.1);   // כוונת למקלדת
  const cross = new THREE.Mesh(new THREE.RingGeometry(.12, .18, 20), new THREE.MeshBasicMaterial({ color: '#00e676', transparent: true, opacity: .85, depthTest: false })); cross.renderOrder = 9; add(cross); cross.visible = false;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function shootAt(clientX, clientY){
    if (over) return; const r = host.getBoundingClientRect(); ndc.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    fireRay();
  }
  function fireRay(){
    ray.setFromCamera(ndc, cam); o.onShot?.();
    const live = targets.filter(t => !t.dead).map(t => t.g);
    const hit = ray.intersectObjects(live, true)[0];
    if (!hit) return;
    const t = hit.object.userData.t; if (!t || t.dead) return;
    t.dead = true; t.deadAt = performance.now(); score = Math.max(0, score + t.pts); hits++;
    o.onHit?.(t.kind, t.pts, score);
  }
  const onDown = e => { if (e.target !== host.querySelector('canvas')) return; shootAt(e.clientX, e.clientY); };
  host.addEventListener('pointerdown', onDown);

  S.onStep((dt, t, now) => {
    if (!over){
      left -= dt; if (left <= 0){ left = 0; over = true; o.onEnd?.(score >= GOAL, score); }
      // ברווזים בשורה התחתונה, יותר מהר עם הזמן
      const sp = 1.6 + (TIME - left) * .03;
      spawnT -= dt; if (spawnT <= 0){ spawnT = Math.max(.45, 1.1 - (TIME - left) * .01); const r = Math.random(); spawn(r < .07 ? 'gold' : r < .2 ? 'bomb' : 'duck', -7.5, .9 + .35, { vx: sp }); }
      bearT -= dt; if (bearT <= 0){ bearT = .7 + Math.random() * .8; spawn(Math.random() < .2 ? 'bomb' : 'bear', -5.5 + Math.floor(Math.random() * 6) * 2.2, 2.4 - .9, { pop: 0, life: Math.max(.8, 1.6 - (TIME - left) * .012) }); }
      balloonT -= dt; if (balloonT <= 0){ balloonT = 1 + Math.random() * 1.2; spawn('balloon', -6 + Math.random() * 12, 2.6, { vy: .9 + Math.random() * .6, wob: Math.random() * 6 }); }
      // כוונת במקלדת / ג'ויסטיק
      const ix = input.x(), iy = input.y();
      if (ix || iy){ cross.visible = true; aim.x = Math.max(-6.5, Math.min(6.5, aim.x + ix * 7 * dt)); aim.y = Math.max(.6, Math.min(5.4, aim.y + iy * 6 * dt)); }
      cross.position.set(aim.x, aim.y, -.6);
      if (input.jump()){ cross.visible = true; const p = aim.clone().project(cam); ndc.set(p.x, p.y); fireRay(); }
    }
    for (let i = targets.length - 1; i >= 0; i--){ const tg = targets[i], g = tg.g;
      if (tg.dead){ const k = (now - tg.deadAt) / 300; g.scale.setScalar(Math.max(0, 1 - k)); g.rotation.z += dt * 12; if (k >= 1){ scene.remove(g); targets.splice(i, 1); } continue; }
      if (tg.vx){ g.position.x += tg.vx * dt; g.position.y = 1.25 + Math.abs(Math.sin(now / 200 + i)) * .08; if (g.position.x > 7.5){ scene.remove(g); targets.splice(i, 1); } }
      else if (tg.life !== undefined){ tg.pop += dt; const up = Math.min(1, tg.pop * 6, (tg.life - tg.pop) * 6); g.position.y = 1.5 + up * .9; if (tg.pop > tg.life){ scene.remove(g); targets.splice(i, 1); } }
      else if (tg.vy){ g.position.y += tg.vy * dt; g.position.x += Math.sin(now / 400 + tg.wob) * dt * .5; if (g.position.y > 6.5){ scene.remove(g); targets.splice(i, 1); } }
      if (tg.kind === 'bomb') g.userData.spark.visible = Math.sin(now / 50) > 0;
    }
    bulbs.forEach((b, i) => b.material.emissiveIntensity = (Math.floor(now / 250) + i) % 3 === 0 ? 1.6 : .3);
    const narrow = S.W < S.H; cam.fov = narrow ? 78 : 55; cam.position.set(0, 2.6, narrow ? 11 : 9); cam.lookAt(0, 2.5, -1);
    if (now - (S.hudT || 0) > 150){ S.hudT = now; o.onHud?.({ score, left: Math.ceil(left), goal: GOAL }); }
  });
  return {
    setJoy: (a, b) => input.setJoy(a, b), action: () => input.action(), actionKind: () => 'shoot',
    dispose(){ host.removeEventListener('pointerdown', onDown); S.dispose(); },
    _debug: { targets, cam, state: () => ({ score, left, over, hits }), end(){ left = .01; }, setScore(v){ score = v; }, hitAll(){ targets.filter(t => !t.dead && t.pts > 0).forEach(t => { t.dead = true; t.deadAt = performance.now(); score += t.pts; }); } }
  };
}
