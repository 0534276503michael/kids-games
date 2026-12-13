// בתוך הספינה הטרופה: מטפסים על קרשים שנופלים כשעומדים עליהם, עד הסיפון העליון. שם מחכה האת.
// מצלמה מהצד (כמו משחק פלטפורמה): ימינה ושמאלה הולכים, למעלה או רווח קופצים.
import * as THREE from 'three';
import { buildAvatar } from '../avatar3d/build.js';
import { mesh, mat } from '../place/models.js';

const S = .55, V = (x, y, z) => new THREE.Vector3(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const XL = 6.6, G = 18, JUMP = 7.6, RUN = 3.6;

function woodTex(dark){
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = dark ? '#3e2a1c' : '#6d4c33'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++){ x.fillStyle = `rgba(0,0,0,${.15 + (i % 3) * .07})`; x.fillRect(0, i * 32, 256, 2); for (let k = 0; k < 6; k++){ x.strokeStyle = 'rgba(0,0,0,.12)'; x.beginPath(); const yy = i * 32 + 6 + k * 4; x.moveTo(0, yy); x.bezierCurveTo(80, yy + 3, 170, yy - 3, 256, yy + 1); x.stroke(); } x.fillStyle = '#1b120b'; x.beginPath(); x.arc(20 + (i * 70) % 220, i * 32 + 16, 2.5, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function mountWreck(host, o = {}){
  const canvas = document.createElement('canvas'); canvas.className = 'place-canvas'; host.replaceChildren(canvas);
  let W = host.clientWidth || 360, H = host.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b2530'); scene.fog = new THREE.Fog('#0b2530', 22, 44);
  const cam = new THREE.PerspectiveCamera(55, W / H, .1, 80);
  scene.add(new THREE.HemisphereLight('#ffe0b2', '#3a4a50', 1.6)); scene.add(new THREE.AmbientLight('#ffd9a8', .35));
  const sun = new THREE.DirectionalLight('#fff3d6', 1.1); sun.position.set(-4, 20, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); scene.add(sun, sun.target);
  const add = m => { scene.add(m); return m; };
  const wood = woodTex(false), woodD = woodTex(true);

  // ---- גוף הספינה: קיר אחורי, צדדים, רצפה עם מים, חורים שמהם נכנס אור ----
  // הקרשים: זיגזג ארוך למעלה (48 קרשים). כל 8 קרשים יש קרש יציב עם חבל, לנוח. ככל שעולים הקרשים נופלים מהר יותר
  const LAYOUT = []; { let x = -3.4, dir = 1; for (let i = 0; i < 48; i++){ LAYOUT.push([x, (i + 1) * 1.1, i % 8 === 7 ? 1 : 0]); if (Math.abs(x + dir * 2.5) > 5.8) dir = -dir; x += dir * 2.5; } }
  const TOP = (LAYOUT.length + 1) * 1.1, LASTX = LAYOUT[LAYOUT.length - 1][0];
  const wallM = new THREE.MeshStandardMaterial({ map: woodD, roughness: .9 }); wallM.map.repeat.set(3, 4);
  add(mesh(box(15, TOP + 4, .4), wallM, V(0, (TOP + 4) / 2, -1.8)));
  [-1, 1].forEach(s => add(mesh(box(.4, TOP + 4, 4), wallM, V(s * 7.2, (TOP + 4) / 2, 0))));
  const fl = mesh(box(15, .3, 4), new THREE.MeshStandardMaterial({ map: wood, roughness: .9 }), V(0, -.15, 0)); fl.receiveShadow = true; add(fl);
  add(mesh(new THREE.PlaneGeometry(6, 3.4), mat('#1e88e5', { t: .55, r: .1, m: .2 }), V(2.5, .02, 0), [-Math.PI / 2, 0, 0]));
  // צלעות הספינה (קורות מעוקלות) וחורים באור
  for (let i = 0; i < 6; i++) add(mesh(box(.35, TOP + 4, .35), mat('#2b1d13'), V(-6 + i * 2.4, (TOP + 4) / 2, -1.5)));
  [...Array(Math.ceil(TOP / 9))].map((_, i) => [i % 2 ? 3 : -4, 6 + i * 9]).forEach(([x, y]) => { add(mesh(new THREE.CircleGeometry(.6, 14), new THREE.MeshBasicMaterial({ color: '#fff8e1' }), V(x, y, -1.58)));
    const beam = mesh(new THREE.CylinderGeometry(.5, 1.4, 6, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#fff8e1', transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide }), V(x + .5, y - 2.5, .2), [.25, 0, .3]); beam.castShadow = false; add(beam); });
  // חביות, חבלים, תיבה ופנסים
  [[-5.6, -.9], [-4.5, -1], [5.6, -.9]].forEach(([x, z]) => add(mesh(new THREE.CylinderGeometry(.45, .4, 1, 14), mat('#5d4037'), V(x, .5, z))));
  add(mesh(box(1.1, .8, .9), mat('#795548'), V(5.5, .4, .7)));
  for (let i = 0; i < 4; i++){ const r = mesh(new THREE.CylinderGeometry(.03, .03, 5, 5), mat('#a1887f'), V(-6 + i * 4, TOP + 1.5 - i % 2, -1.3), [0, 0, .2 * (i % 2 ? 1 : -1)]); add(r); }
  const lanterns = [];
  [...Array(Math.ceil(TOP / 8))].map((_, i) => [i % 2 ? 6.4 : -6.4, 3.5 + i * 8]).forEach(([x, y]) => { add(mesh(box(.3, .45, .3), mat('#ffb300', { e: '#ff8f00', ei: 1.4 }), V(x, y, -1))); const L = new THREE.PointLight('#ffb74d', 9, 12, 1.4); L.position.set(x * .9, y, 0); add(L); lanterns.push(L); });
  // דלת היציאה למטה משמאל
  add(mesh(box(.15, 2.2, 1.4), mat('#1b120b'), V(-6.95, 1.1, 0)));
  add(mesh(new THREE.PlaneGeometry(1.2, 2), new THREE.MeshBasicMaterial({ color: '#90caf9' }), V(-6.98, 1.05, 0), [0, Math.PI / 2, 0]));

  // ---- הקרשים: זיגזג למעלה. רובם נופלים כשעומדים עליהם; כמה יציבים (עם חבל) לנוח ----
  const planks = LAYOUT.map(([x, y, stable], i) => {
    const g = new THREE.Group(); g.position.set(x, y, 0); add(g);
    const pm = new THREE.MeshStandardMaterial({ map: wood, roughness: .85, color: stable ? '#c8a27a' : '#ffffff' });
    const m = mesh(box(1.9, .22, 2.6), pm, V(0, -.11, 0)); m.receiveShadow = true; g.add(m);
    if (stable){ [-1, 1].forEach(s => g.add(mesh(new THREE.CylinderGeometry(.03, .03, TOP + 3 - y, 5), mat('#bcaaa4'), V(s * .8, (TOP + 3 - y) / 2, 0)))); }
    else { // סדק באמצע: רואים שהוא שביר
      g.add(mesh(box(.06, .23, 2.62), mat('#1b120b'), V(.2, -.11, 0), [0, 0, .3])); }
    return { g, x, y, w: .95, stable: !!stable, state: 'idle', t: 0, vy: 0, i };
  });
  // הסיפון העליון עם האת
  const deck = { x: Math.max(-4.4, Math.min(4.4, LASTX)), y: TOP, w: 2.4 }; const dk = mesh(box(4.8, .3, 3.4), new THREE.MeshStandardMaterial({ map: wood, roughness: .85, color: '#e0c39e' }), V(deck.x, TOP - .15, 0)); dk.receiveShadow = true; add(dk);
  const shovel = new THREE.Group(); shovel.position.set(deck.x + (deck.x > 0 ? 1.2 : -1.2), TOP, 0); add(shovel);
  { const s2 = new THREE.Group(); s2.position.y = 1; shovel.add(s2); shovel.userData.core = s2;
    s2.add(mesh(new THREE.CylinderGeometry(.05, .05, 1.2, 8), mat('#8d6e63'), V(0, .25, 0)));
    s2.add(mesh(box(.3, .08, .06), mat('#8d6e63'), V(0, .85, 0)));
    s2.add(mesh(box(.42, .5, .05), mat('#b0bec5', { m: .8, r: .3 }), V(0, -.5, 0)));
    const halo = mesh(new THREE.SphereGeometry(.9, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd54f', transparent: true, opacity: .18, depthWrite: false })); halo.castShadow = false; s2.add(halo);
    const L = new THREE.PointLight('#ffd54f', 5, 6, 2); s2.add(L); }
  const supports = [...planks, deck];

  // ---- הדמות ----
  const avatar = buildAvatar(o.look, { ...(o.worn || {}), pet: undefined, bg: undefined }, o.items || []); avatar.scale.setScalar(S); avatar.position.set(-5.4, 0, 0); avatar.rotation.y = Math.PI / 2; add(avatar);
  avatar.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const U = avatar.userData;
  let vy = 0, on = null, got = false, exited = false, faceX = 1, maxH = 0;

  // ---- שליטה ----
  const keys = new Set(); let joy = { x: 0, y: 0 }, jumpQ = false;
  const onKey = e => {
    if (host.offsetParent === null || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || !document.getElementById('modal')?.hidden) return;
    const k = e.key.toLowerCase(), map = { arrowleft: 'l', arrowright: 'r', a: 'l', d: 'r' };
    if (map[k]){ e.preventDefault(); if (e.type === 'keydown') keys.add(map[k]); else keys.delete(map[k]); }
    else if ((k === ' ' || k === 'arrowup' || k === 'w') && e.type === 'keydown'){ e.preventDefault(); jumpQ = true; }
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  const onBlur = () => keys.clear(); window.addEventListener('blur', onBlur);
  let joyUp = false;
  // ימין במסך = x חיובי (המצלמה מסתכלת מקדימה)
  const uiBlocked = () => ['modal', 'ct-shop', 'ct-qbox', 'ct-tmap'].some(id => { const e = document.getElementById(id); return e && !e.hidden; });
  const inputX = () => uiBlocked() ? (keys.clear(), joy.x = joy.y = 0, 0) : keys.size ? (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) : (Math.abs(joy.x) > .2 ? joy.x : 0);

  // ---- מצלמה מהצד ----
  const camPos = V(-3, 4, 10), look = V(-3, 2, 0);
  function placeCam(dt){
    const a = avatar.position, k = Math.min(1, dt * 3);
    camPos.lerp(V(a.x * .55, a.y + 2.6, 10.5), k); look.lerp(V(a.x * .7, a.y + 1, 0), k);
    cam.position.copy(camPos); cam.lookAt(look); cam.aspect = W / H; cam.fov = W < H ? 68 : 55; cam.updateProjectionMatrix();
    sun.target.position.set(a.x, a.y, 0); sun.position.set(a.x - 4, a.y + 14, 8);
  }

  let raf = 0, last = performance.now(), t0 = last, gt = 0;   // gt: שעון המשחק (גם בטלפון איטי הקרשים נופלים לפי קצב המשחק)
  const ro = new ResizeObserver(() => { W = host.clientWidth || W; H = host.clientHeight || H; renderer.setSize(W, H, false); }); ro.observe(host);
  function loop(now){
    raf = requestAnimationFrame(loop);
    if (!host.isConnected || host.offsetParent === null) return;
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now; gt += dt * 1000;
    const a = avatar.position, ix = inputX();
    if (joy.y > .55 && !joyUp){ joyUp = true; jumpQ = true; } if (joy.y < .3) joyUp = false;
    // הולכים
    if (ix){ faceX = Math.sign(ix); a.x = Math.max(-XL, Math.min(XL, a.x + ix * RUN * dt)); }
    avatar.rotation.y += ((faceX > 0 ? Math.PI / 2 : -Math.PI / 2) - avatar.rotation.y) * Math.min(1, dt * 12);
    // קפיצה
    if (jumpQ){ jumpQ = false; if (on || a.y <= .001){ vy = JUMP; on = null; o.onJump?.(); } }
    // עומדים על קרש? (אם יצאנו ממנו, נופלים)
    if (on && (Math.abs(a.x - on.x) > on.w + .15 || on.state === 'fall' || on.state === 'gone')) on = null;
    if (on){ a.y = on === deck ? deck.y : on.g.position.y; vy = 0; }
    else {
      const prevY = a.y; vy -= G * dt; a.y += vy * dt;
      if (vy <= 0){
        for (const p of supports){ const py = p === deck ? deck.y : p.g.position.y; if (p.state === 'fall' || p.state === 'gone') continue;
          if (Math.abs(a.x - p.x) <= p.w + .15 && prevY >= py - .05 && a.y <= py){ a.y = py; vy = 0; on = p; o.onLand?.(); if (p.state === 'idle' && !p.stable && p !== deck){ p.state = 'shake'; p.t = gt; o.onCreak?.(); } break; } }
        if (!on && a.y <= 0){ if (prevY > 3) o.onFall?.(); a.y = 0; vy = 0; }
      }
    }
    maxH = Math.max(maxH, a.y);
    // הקרשים: רועדים, נופלים, וחוזרים למקום אחרי כמה שניות
    for (const p of planks){
      if (p.state === 'shake'){ const k = (gt - p.t) / 1000; p.g.position.x = p.x + Math.sin(k * 60) * .05; if (k > Math.max(.3, .85 - p.i * .012)){ p.state = 'fall'; p.vy = 0; p.g.position.x = p.x; o.onBreak?.(); } }
      else if (p.state === 'fall'){ p.vy -= G * dt; p.g.position.y += p.vy * dt; p.g.rotation.z += dt * 1.2; if (p.g.position.y < -3){ p.state = 'gone'; p.t = gt; p.g.visible = false; } }
      else if (p.state === 'gone' && gt - p.t > 2600){ p.state = 'idle'; p.g.visible = true; p.g.position.set(p.x, p.y, 0); p.g.rotation.z = 0; p.g.scale.setScalar(.2); }
      if (p.state === 'idle' && p.g.scale.x < 1) p.g.scale.setScalar(Math.min(1, p.g.scale.x + dt * 3));
    }
    // האת
    if (!got){ shovel.userData.core.rotation.y = t * 2; shovel.userData.core.position.y = 1 + Math.sin(t * 3) * .15;
      if (Math.abs(a.x - shovel.position.x) < .9 && Math.abs(a.y - TOP) < .3){ got = true; shovel.visible = false; o.onShovel?.(); } }
    // יציאה מהדלת למטה משמאל
    if (!exited && a.y < .3 && a.x <= -XL + .05 && ix < 0){ exited = true; o.onExit?.(); }
    // הנפשת הליכה
    const mv = Math.abs(ix) > .05 && (on || a.y <= .001);
    U.legs?.forEach((l, i) => l.rotation.x = mv ? Math.sin(t * 12 + i * Math.PI) * .7 : (on || a.y <= .001) ? l.rotation.x * .8 : (i ? .5 : -.4));
    U.arms?.forEach((r, i) => { r.rotation.x = mv ? Math.sin(t * 12 + i * Math.PI) * .55 : r.rotation.x * .8; r.rotation.z = (i ? 1 : -1) * ((on || a.y <= .001) ? .3 : 1.4); });
    lanterns.forEach((L, i) => L.intensity = 8.5 + Math.sin(t * 7 + i * 2) * .8);
    placeCam(dt);
    if (now - (loop.hud || 0) > 200){ loop.hud = now; o.onHud?.({ h: Math.round(a.y / TOP * 100), got }); }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);

  return {
    setJoy(x, y){ joy.x = x; joy.y = y; },
    action(){ jumpQ = true; }, actionKind: () => 'jump',
    dispose(){ window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur); cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); },
    _debug: { avatar, planks, deck, shovel, TOP, state: () => ({ x: avatar.position.x, y: avatar.position.y, on: on ? (on === deck ? 'deck' : on.i) : null, got }), teleport(x, y){ avatar.position.set(x, y, 0); vy = 0; on = null; } }
  };
}
