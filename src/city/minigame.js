// בסיס משותף למשחקוני פעולה (פריצה למחסן, מרדף על הגגות): במה, תאורה, דמות, מקלדת/ג'ויסטיק ולולאה
import * as THREE from 'three';
import { buildAvatar } from '../avatar3d/build.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const uiBlocked = () => ['modal', 'ct-shop', 'ct-qbox', 'ct-tmap'].some(id => { const e = document.getElementById(id); return e && !e.hidden; });

export function makeStage(host, o, { bg = '#0b2530', fog = [22, 60] } = {}){
  const canvas = document.createElement('canvas'); canvas.className = 'place-canvas'; host.replaceChildren(canvas);
  let W = host.clientWidth || 360, H = host.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); scene.fog = new THREE.Fog(bg, fog[0], fog[1]);
  const cam = new THREE.PerspectiveCamera(55, W / H, .1, 200);
  const sun = new THREE.DirectionalLight('#fff3d6', 1.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 }); scene.add(sun, sun.target);
  const add = m => { scene.add(m); return m; };
  const avatar = buildAvatar(o.look, { ...(o.worn || {}), pet: undefined, bg: undefined }, o.items || []); avatar.scale.setScalar(.55); add(avatar);
  avatar.traverse(m => { if (m.isMesh) m.castShadow = true; });

  // מקלדת: חיצים/WASD, רווח או למעלה = קפיצה. ג'ויסטיק: שמאל/ימין, דחיפה למעלה = קפיצה
  const keys = new Set(); const joy = { x: 0, y: 0 }; let jumpQ = false, joyUp = false, lastJX = 0;
  const pressQ = [];   // לחיצות "פעם אחת" שמאלה/ימינה (להחלפת נתיב)
  const onKey = e => {
    if (host.offsetParent === null || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || uiBlocked()) return;
    const k = e.key.toLowerCase(), map = { arrowleft: 'l', arrowright: 'r', a: 'l', d: 'r', arrowdown: 'd', s: 'd', arrowup: 'u', w: 'u' };
    if (map[k]){ e.preventDefault(); if (e.type === 'keydown'){ if (!keys.has(map[k])) pressQ.push(map[k]); keys.add(map[k]); if (map[k] === 'u' && !e.repeat) jumpQ = true; } else keys.delete(map[k]); }
    else if (k === ' ' && e.type === 'keydown'){ e.preventDefault(); jumpQ = true; }
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  const onBlur = () => keys.clear(); window.addEventListener('blur', onBlur);
  const input = {
    // ימין במסך = x חיובי
    x(){ if (uiBlocked()){ keys.clear(); joy.x = joy.y = 0; return 0; } const kx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); return kx || (Math.abs(joy.x) > .2 ? joy.x : 0); },
    // למעלה/למטה (למבוך): חיובי = למעלה
    y(){ if (uiBlocked()) return 0; const ky = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); return ky || (Math.abs(joy.y) > .2 ? joy.y : 0); },
    down(){ return !uiBlocked() && (keys.has('d') || joy.y < -.5); },
    jump(){ if (joy.y > .55 && !joyUp){ joyUp = true; jumpQ = true; } if (joy.y < .3) joyUp = false; const j = jumpQ; jumpQ = false; return j && !uiBlocked(); },
    // החלפת נתיב: לחיצה על חץ, או הטיית ג'ויסטיק לצד (פעם אחת לכל הטיה)
    swipe(){ if (Math.abs(joy.x) > .6 && Math.sign(joy.x) !== lastJX){ lastJX = Math.sign(joy.x); pressQ.push(joy.x > 0 ? 'r' : 'l'); } if (Math.abs(joy.x) < .3) lastJX = 0; let p = pressQ.shift(); while (p === 'u' || p === 'd') p = pressQ.shift(); return uiBlocked() ? null : p || null; },
    setJoy(x, y){ joy.x = x; joy.y = y; }, action(){ jumpQ = true; }
  };

  let raf = 0, last = performance.now(), t0 = last, step = null, done = false;
  const ro = new ResizeObserver(() => { W = host.clientWidth || W; H = host.clientHeight || H; renderer.setSize(W, H, false); }); ro.observe(host);
  function loop(now){
    raf = requestAnimationFrame(loop);
    if (!host.isConnected || host.offsetParent === null || done) return;
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
    step?.(dt, t, now);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);
  return {
    THREE, scene, cam, sun, add, avatar, U: avatar.userData, input,
    get W(){ return W; }, get H(){ return H; },
    onStep(fn){ step = fn; },
    dispose(){ done = true; window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur); cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); }
  };
}

// הנפשת הליכה/ריצה פשוטה
export function animateLegs(U, t, moving, grounded, speed = 12){
  U.legs?.forEach((l, i) => l.rotation.x = moving && grounded ? Math.sin(t * speed + i * Math.PI) * .75 : grounded ? l.rotation.x * .8 : (i ? .55 : -.45));
  U.arms?.forEach((r, i) => { r.rotation.x = moving && grounded ? Math.sin(t * speed + i * Math.PI) * .6 : r.rotation.x * .8; r.rotation.z = (i ? 1 : -1) * (grounded ? .3 : 1.3); });
}

// הגנב: דביבון עם מסכה, זנב מפוספס ותיק על הגב
export function buildRaccoon(){
  const g = new THREE.Group();
  const M = (c, o2 = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o2 });
  const m = (geo, mt, x, y, z) => { const e = new THREE.Mesh(geo, mt); e.position.set(x, y, z); e.castShadow = true; g.add(e); return e; };
  const fur = M('#9e9e9e'), dark = M('#37474f'), light = M('#eceff1');
  m(new THREE.SphereGeometry(.42, 16, 12), fur, 0, .75, 0).scale.set(1, 1.15, .9);
  const head = m(new THREE.SphereGeometry(.34, 16, 12), fur, 0, 1.38, .05);
  m(new THREE.SphereGeometry(.2, 12, 10), light, 0, 1.3, .3).scale.set(1, .7, .8);
  m(new THREE.BoxGeometry(.55, .14, .1), dark, 0, 1.43, .3);   // המסכה
  [-.12, .12].forEach(x => { m(new THREE.SphereGeometry(.05, 8, 6), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: .3 }), x, 1.44, .36); });
  m(new THREE.SphereGeometry(.05, 8, 6), dark, 0, 1.33, .42);
  [-.22, .22].forEach(x => m(new THREE.ConeGeometry(.1, .2, 8), fur, x, 1.68, 0));
  const legs = [-.16, .16].map(x => m(new THREE.CylinderGeometry(.08, .08, .5, 8), dark, x, .25, 0));
  const tail = new THREE.Group(); tail.position.set(0, .7, -.35); g.add(tail);
  for (let i = 0; i < 5; i++){ const s = new THREE.Mesh(new THREE.SphereGeometry(.14 - i * .01, 10, 8), i % 2 ? dark : fur); s.position.set(0, i * .1, -i * .14); s.castShadow = true; tail.add(s); }
  m(new THREE.BoxGeometry(.5, .55, .3), M('#6a1b9a'), 0, .9, -.35);   // תיק
  m(new THREE.TorusGeometry(.12, .04, 8, 16), M('#ffd54f', { metalness: .8, roughness: .3, emissive: '#ffb300', emissiveIntensity: .3 }), 0, 1.25, -.5);   // ניצוץ של הכתר מהתיק
  g.userData = { legs, tail, head };
  return g;
}
