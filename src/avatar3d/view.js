// מציג את הדמות: תצוגה חיה (מסתובבת, נושמת, ממצמצת, מנופפת) ותמונות קטנות לרשימות.
import * as THREE from 'three';
import { buildAvatar } from './build.js';
import { lookKey } from './look.js';

function lights(scene){
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7fb0', 1.6));
  const key = new THREE.DirectionalLight('#fff4e0', 2.2); key.position.set(2.5, 5, 4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -1, near: .5, far: 15 }); key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#9ad8ff', 1.1); rim.position.set(-3, 3, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight('#ffd1e8', .5); fill.position.set(-3, 1, 3); scene.add(fill);
}
// צל רך מתחת לרגליים
function ground(){
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .005; return m;
}
function setupRenderer(canvas, w, h){
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!canvas.dataset.snap });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(w, h, false);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}
function camera(full, hasPet){
  const cam = new THREE.PerspectiveCamera(full ? 30 : 26, 1, .1, 50);
  if (full){ cam.position.set(hasPet ? .5 : 0, 1.7, hasPet ? 7.4 : 6.6); cam.lookAt(hasPet ? .5 : 0, 1.45, 0); }
  else { cam.position.set(0, 2.15, 5.2); cam.lookAt(0, 1.85, 0); }   // דיוקן: ראש וכתפיים
  return cam;
}

export function webglOK(){
  try{ const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }catch(e){ return false; }
}

// תצוגה חיה בתוך אלמנט. מחזיר { update(look, worn), wave(), dispose() }
export function mountAvatar(el, look, worn, items){
  const canvas = document.createElement('canvas'); canvas.className = 'av3d-canvas'; el.replaceChildren(canvas);
  const size = () => [el.clientWidth || 300, el.clientHeight || 300];
  let [w, h] = size();
  const renderer = setupRenderer(canvas, w, h), scene = new THREE.Scene(); lights(scene); scene.add(ground());
  let cam = camera(true, !!worn.pet), char = null, spin = 0, shown = 0, dragging = false, lastX = 0, waveT = -1, raf = 0, t0 = performance.now(), blinkAt = 2;
  const set = (l, wo) => { if (char) scene.remove(char); char = buildAvatar(l, wo, items); scene.add(char); cam = camera(true, !!wo.pet); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  set(look, worn);
  const resize = () => { [w, h] = size(); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(el);
  // לגרור כדי לסובב, לחיצה = נפנוף
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas._moved = 0; });
  canvas.addEventListener('pointermove', e => { if (!dragging) return; const d = e.clientX - lastX; lastX = e.clientX; spin += d * .012; canvas._moved += Math.abs(d); });
  canvas.addEventListener('pointerup', () => { dragging = false; if (canvas._moved < 6) waveT = 0; });
  const loop = now => {
    raf = requestAnimationFrame(loop);
    if (!el.isConnected || el.offsetParent === null) return;   // מוסתר: לא מציירים
    const t = (now - t0) / 1000, u = char.userData;
    shown += (spin - shown) * .12;                                     // מסתובב בעדינות למקום
    char.rotation.y = Math.sin(t * .5) * .2 + shown;
    u.body.position.y = Math.sin(t * 2.2) * .025;                       // נשימה
    u.head.rotation.z = Math.sin(t * 1.1) * .05; u.head.rotation.x = Math.sin(t * .7) * .03;
    if (t > blinkAt){ const k = (t - blinkAt) / .14; u.eyes.scale.y = k < 1 ? 1 - Math.sin(k * Math.PI) * .9 : 1; if (k >= 1) blinkAt = t + 2 + Math.random() * 3; }
    if (u.cape) u.cape.rotation.x = .1 + Math.sin(t * 2) * .05;
    if (u.wings) u.wings.children.forEach((w, i) => w.rotation.y = (i ? 1 : -1) * (.35 + Math.sin(t * 6) * .25));
    if (u.pet) u.pet.position.y = Math.abs(Math.sin(t * 2.4)) * .12;
    const arm = u.arms[1];
    if (waveT >= 0){ waveT += 1 / 60; arm.rotation.z = .32 + Math.min(1, waveT * 4) * 2.2 * (waveT < 1.2 ? 1 : Math.max(0, 1 - (waveT - 1.2) * 4)); arm.rotation.x = Math.sin(waveT * 14) * .25; if (waveT > 1.5){ waveT = -1; arm.rotation.x = 0; } }
    else arm.rotation.z = .32 + Math.sin(t * 2.2) * .03;
    u.arms[0].rotation.z = -.32 - Math.sin(t * 2.2) * .03;
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(loop);
  return {
    update: (l, wo) => set(l, wo),
    wave: () => { waveT = 0; },
    turn: a => { spin = a; },
    dispose: () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); }
  };
}

// תמונה קטנה (דיוקן או גוף מלא) לרשימות: מנוע אחד משותף, ותוצאה שמורה בזיכרון
let snapR = null, snapScene = null;
const snaps = new Map();
export function snapshot(look, worn, items, full = false){
  const key = lookKey(look, worn) + full;
  if (snaps.has(key)) return snaps.get(key);
  if (!snapR){
    const c = document.createElement('canvas'); c.dataset.snap = '1';
    snapR = setupRenderer(c, 256, 256); snapR.setPixelRatio(1); snapR.setSize(256, 256, false);
    snapScene = new THREE.Scene(); lights(snapScene);
  }
  const char = buildAvatar(look, worn, full ? items : items);
  if (!full && char.userData.pet){ char.remove(char.userData.pet); }
  snapScene.add(char);
  const cam = camera(full, full && !!worn.pet); cam.aspect = 1; cam.updateProjectionMatrix();
  snapR.render(snapScene, cam);
  const url = snapR.domElement.toDataURL('image/png');
  snapScene.remove(char);
  snaps.set(key, url);
  return url;
}
