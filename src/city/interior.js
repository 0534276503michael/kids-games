// בתוך בניין בעיר: לובי, חדר מדרגות ושתי קומות עם דירות מלאות בפרטים.
// מצלמה מאחורי הגב. שליטה "טנק": למעלה/למטה = קדימה/אחורה, ימינה/שמאלה = מסתובבים (כך הכיוונים לא משתנים כשהמצלמה זזה).
// יחידות כמו בחצר: קומה בגובה 3.2, הבניין 16x16, המרכז ב-(0,0). הכניסה בדרום (z=8), חדר המדרגות בצפון-מזרח.
import * as THREE from 'three';
import { buildAvatar, buildPet } from '../avatar3d/build.js';
import { defaultLook } from '../avatar3d/look.js';
import { mesh, mat, FURNI, YARD } from '../place/models.js';
import { bubbleTex } from '../place/sprites.js';
import { buildPart } from './mission.js';

const S = .55, HIP = .72 * S, FH = 3.2, NF = 3, HW = 8;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function rnd(seed){ let s = (seed * 9301 + 49297) % 233280 || 7; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

// ---------- טקסטורות מצוירות ----------
const texCache = {};
function ctex(key, w, h, draw, rep = [1, 1]){
  const k = key + rep.join('x');
  if (texCache[k]) return texCache[k];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4;
  return texCache[k] = t;
}
const marble = rep => ctex('marble', 256, 256, (x, w, h) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ x.fillStyle = (i + j) % 2 ? '#eceff1' : '#f7f7f5'; x.fillRect(i * 64, j * 64, 64, 64); }
  x.strokeStyle = 'rgba(120,130,140,.18)'; x.lineWidth = 1.5; for (let k = 0; k < 14; k++){ x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let s = 0; s < 6; s++){ px += (Math.random() - .5) * 60; py += Math.random() * 40; x.lineTo(px, py); } x.stroke(); }
  x.strokeStyle = '#cfd8dc'; x.lineWidth = 2; for (let i = 0; i <= 4; i++){ x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
}, rep);
const parquet = (rep, tone = '#c8935a') => ctex('parquet' + tone, 256, 256, (x, w, h) => {
  const base = new THREE.Color(tone);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++){
    const col = base.clone().offsetHSL(0, 0, (Math.random() - .5) * .08); x.fillStyle = '#' + col.getHexString();
    const off = r % 2 ? 64 : 0; x.fillRect(((c * 128 + off) % 256), r * 32, 128, 32); if (off) x.fillRect(-64, r * 32, 128, 32);
    x.strokeStyle = 'rgba(60,30,10,.35)'; x.strokeRect(((c * 128 + off) % 256) + .5, r * 32 + .5, 127, 31);
  }
  x.globalAlpha = .08; for (let i = 0; i < 60; i++){ x.fillStyle = '#3e2723'; x.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 60, 1); }
}, rep);
const carpet = (rep, col = '#8e3b46') => ctex('carpet' + col, 128, 128, (x, w, h) => {
  x.fillStyle = col; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++){ x.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},.06)`; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
  x.strokeStyle = 'rgba(255,215,130,.55)'; x.lineWidth = 4; x.strokeRect(6, -10, w - 12, h + 20);
}, rep);
const tiles = (rep, a = '#ffffff', b = '#b3e5fc') => ctex('tiles' + a + b, 128, 128, (x, w, h) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * 32, j * 32, 32, 32); }
  x.strokeStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i <= 4; i++){ x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, h); x.moveTo(0, i * 32); x.lineTo(w, i * 32); x.stroke(); }
}, rep);
const wallpaper = (col, pat) => ctex('wp' + col + pat, 128, 128, (x, w, h) => {
  x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.22)';
  if (pat === 'stripes') for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 12, h);
  else if (pat === 'dots') for (let i = 8; i < w; i += 32) for (let j = 8; j < h; j += 32){ x.beginPath(); x.arc(i, j, 5, 0, 7); x.fill(); x.beginPath(); x.arc(i + 16, j + 16, 3, 0, 7); x.fill(); }
  else if (pat === 'stars'){ x.font = '20px sans-serif'; for (let i = 0; i < 6; i++) x.fillText('★', Math.random() * w, Math.random() * h); }
}, [3, 2]);
function artTex(seed){
  return ctex('art' + seed, 128, 96, (x, w, h) => {
    const r = rnd(seed * 13 + 5), pal = ['#ef5350', '#ffca28', '#42a5f5', '#66bb6a', '#ab47bc', '#ff7043', '#26c6da'];
    x.fillStyle = ['#fff8e1', '#e3f2fd', '#fce4ec', '#e8f5e9'][Math.floor(r() * 4)]; x.fillRect(0, 0, w, h);
    const kind = Math.floor(r() * 3);
    if (kind === 0){ x.fillStyle = '#81d4fa'; x.fillRect(0, 0, w, h * .6); x.fillStyle = '#ffeb3b'; x.beginPath(); x.arc(w * .75, h * .25, 12, 0, 7); x.fill(); x.fillStyle = '#66bb6a'; x.beginPath(); x.moveTo(0, h); x.lineTo(w * .35, h * .35); x.lineTo(w * .7, h); x.fill(); x.fillStyle = '#43a047'; x.beginPath(); x.moveTo(w * .4, h); x.lineTo(w * .75, h * .45); x.lineTo(w, h); x.fill(); }
    else if (kind === 1) for (let i = 0; i < 7; i++){ x.fillStyle = pal[Math.floor(r() * pal.length)]; x.beginPath(); x.arc(r() * w, r() * h, 8 + r() * 22, 0, 7); x.fill(); }
    else { x.font = '56px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['🐱', '🦄', '🚀', '🌈', '🐬', '🦁', '🌻', '🏰'][Math.floor(r() * 8)], w / 2, h / 2 + 4); }
  });
}
function labelTex(text, bg = '#263238', fg = '#ffffff', w = 256, h = 96, font = 52){
  return ctex('lbl' + text + bg + fg, w, h, (x, W, H) => {
    x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
    x.font = `bold ${font}px Rubik, Arial, "Apple Color Emoji","Segoe UI Emoji",sans-serif`; x.fillText(text, W / 2, H / 2 + 3);
  });
}
const tmat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: o.r ?? .8, metalness: o.m ?? 0, color: o.color || '#ffffff', emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 1 });

// ---------- המבנה: אזורים, קירות ומשטחים ----------
// חדר המדרגות: x 4..8, z -8..0. מהלך A (מזרח) עולה צפונה, משטח בצפון, מהלך B (מערב) עולה דרומה לקומה הבאה
export function floorAt(x, z, y){
  const cands = [], inWell = x > 4 && x < HW && z > -HW && z < 0;
  for (let k = 0; k < NF; k++) if (!inWell || (k === 0 && x < 6 && z >= -6)) cands.push(k * FH);
  if (inWell) for (let k = 0; k < NF - 1; k++){
    const b = k * FH;
    if (x >= 6 && z >= -6) cands.push(b + (-z) / 6 * FH / 2);
    if (z < -6) cands.push(b + FH / 2);
    if (x < 6 && z >= -6) cands.push(b + FH / 2 + (z + 6) / 6 * FH / 2);
  }
  let best = null, bd = 1e9;
  for (const c of cands){ const d = Math.abs(c - y); if (c <= y + .75 && d < bd){ bd = d; best = c; } }
  if (best === null) return Math.min(...cands);
  // נופלים רק אם אין משטח קרוב מתחת (בחדר המדרגות יש מעקות)
  return best;
}

export function mountInterior(host, o){
  // o: { seed, look, worn, items, name, onExit(), onMsg(t), onNote(n), onAct(kind) }
  const items = o.items || [], R = rnd(o.seed || 1);
  const canvas = document.createElement('canvas'); canvas.className = 'place-canvas'; host.replaceChildren(canvas);
  let W = host.clientWidth || 360, H = host.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6ff');
  scene.add(new THREE.HemisphereLight('#fffaf0', '#c9b79c', 1.35));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.6); sun.position.set(-10, 14, 12); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 }); scene.add(sun); scene.add(sun.target);
  const lamps = []; for (let k = 0; k < NF; k++){ const l = new THREE.PointLight('#ffe9c4', 9, 13, 1.6); l.position.set(-2, k * FH + 2.7, 0); scene.add(l); lamps.push(l); }

  const walls = [], neighbors = [];      // קירות {x0,x1,z0,z1,y0,y1} לבדיקת התנגשות; שכנים
  const seats = [];      // {pos, ry, kind, obj} — אפשר לשבת / לשכב / לנגן / להדליק
  const add = (m, parent = scene) => { parent.add(m); return m; };
  const wallBox = (x0, x1, z0, z1, y0, y1, m, solid = true) => {
    const b = mesh(box(Math.max(.01, x1 - x0), y1 - y0, Math.max(.01, z1 - z0)), m, V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); b.receiveShadow = true; add(b);
    if (solid) walls.push({ x0, x1, z0, z1, y0, y1 }); return b;
  };
  // קיר לאורך ציר עם פתחי דלת: along 'x' (z קבוע) או 'z' (x קבוע). gaps: [[מרכז, רוחב]]
  const T = .18, DOORH = 2.25;
  function wall(axis, fixed, a0, a1, y0, y1, m, gaps = [], trim = true){
    const segs = []; let cur = a0;
    gaps.slice().sort((p, q) => p[0] - q[0]).forEach(([c, w]) => { segs.push([cur, c - w / 2]); cur = c + w / 2; });
    segs.push([cur, a1]);
    for (const [s0, s1] of segs) if (s1 - s0 > .01){
      if (axis === 'x') wallBox(s0, s1, fixed - T / 2, fixed + T / 2, y0, y1, m); else wallBox(fixed - T / 2, fixed + T / 2, s0, s1, y0, y1, m);
    }
    for (const [c, w] of gaps){
      // משקוף מעל הדלת + מסגרת עץ
      if (axis === 'x') wallBox(c - w / 2, c + w / 2, fixed - T / 2, fixed + T / 2, y0 + DOORH, y1, m, false); else wallBox(fixed - T / 2, fixed + T / 2, c - w / 2, c + w / 2, y0 + DOORH, y1, m, false);
      if (trim){
        const fr = mat('#f5f0e6', { r: .6 });
        [-1, 1].forEach(sd => { const p = c + sd * (w / 2 + .05); if (axis === 'x') add(mesh(box(.1, DOORH, T + .06), fr, V(p, y0 + DOORH / 2, fixed))); else add(mesh(box(T + .06, DOORH, .1), fr, V(fixed, y0 + DOORH / 2, p))); });
        if (axis === 'x') add(mesh(box(w + .3, .12, T + .06), fr, V(c, y0 + DOORH + .05, fixed))); else add(mesh(box(T + .06, .12, w + .3), fr, V(fixed, y0 + DOORH + .05, c)));
      }
    }
    // פס תחתון (פאנל) לאורך הקיר, לעומק ולמראה
    const base = mat('#ffffff', { r: .5 });
    for (const [s0, s1] of segs) if (s1 - s0 > .05) [-1, 1].forEach(sd => {
      if (axis === 'x') add(mesh(box(s1 - s0, .14, .03), base, V((s0 + s1) / 2, y0 + .07, fixed + sd * (T / 2 + .015))));
      else add(mesh(box(.03, .14, s1 - s0), base, V(fixed + sd * (T / 2 + .015), y0 + .07, (s0 + s1) / 2)));
    });
  }
  const paint = (c, pat) => pat ? tmat(wallpaper(c, pat), { r: .9 }) : mat(c, { r: .92 });
  // רצפה של אזור (מלבן) עם חומר משלו
  function floorRect(x0, x1, z0, z1, y, m){ const f = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, y + .005, (z0 + z1) / 2); f.receiveShadow = true; f.castShadow = false; add(f); }
  // תקרה + מנורות תקרה
  function ceilingLight(x, z, y){ add(mesh(cyl(.32, .32, .05, 24), mat('#fffde7', { e: '#fff8e1', ei: 1.4 }), V(x, y - .03, z))); add(mesh(cyl(.36, .36, .03, 24), mat('#e0e0e0', { m: .5 }), V(x, y - .005, z))); }
  // פריט ריהוט מהחצר / מהבית, בגודל מותאם
  // מראה: בחדר שהדלת שלו במערב, הופכים את הסידור (כך הדלת תמיד פנויה)
  let mir = null; const MX = v => mir === null ? v : 2 * mir - v;
  const pushW = w => walls.push(mir === null ? w : { ...w, x0: 2 * mir - w.x1, x1: 2 * mir - w.x0 });
  function furni(id, x, y, z, ry = 0, sc = 1){
    if (mir !== null){ x = 2 * mir - x; ry = -ry; }
    const def = FURNI[id] || YARD[id]; if (!def) return null;
    const g = def.build(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(sc); g.traverse(m => { if (m.isMesh){ m.castShadow = true; m.receiveShadow = true; } }); add(g);
    const kind = { sleep: 'sleep', sit: 'sit', play: 'play', bathe: 'bathe' }[def.use];
    if (kind && g.userData.seat){ const sp = g.userData.seat.clone().multiplyScalar(sc).applyAxisAngle(V(0, 1, 0), ry).add(g.position); seats.push({ pos: sp, ry, kind, id, obj: g, radius: kind === 'sleep' || kind === 'bathe' ? 1.7 : 1.3 }); }
    if (id === 'tv') seats.push({ pos: V(x, y, z).add(V(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(1.2)), ry, kind: 'tv', id, obj: g, radius: 1.5 });
    if (id === 'floorlamp') seats.push({ pos: V(x, y, z), ry, kind: 'lamp', id, obj: g, radius: 1.3 });
    walls.push({ x0: x - def.w * sc / 2 * Math.abs(Math.cos(ry)) - def.d * sc / 2 * Math.abs(Math.sin(ry)), x1: x + def.w * sc / 2 * Math.abs(Math.cos(ry)) + def.d * sc / 2 * Math.abs(Math.sin(ry)),
      z0: z - def.d * sc / 2 * Math.abs(Math.cos(ry)) - def.w * sc / 2 * Math.abs(Math.sin(ry)), z1: z + def.d * sc / 2 * Math.abs(Math.cos(ry)) + def.w * sc / 2 * Math.abs(Math.sin(ry)), y0: y, y1: y + (def.walk ? .05 : .9), furni: true });
    if (def.walk) walls.pop();
    return g;
  }
  // תמונה ממוסגרת על קיר. normal: לאן התמונה פונה
  function picture(x, y, z, nx, nz, w = 1, h = .75, seed = R() * 1000){
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(nx, nz);
    g.add(mesh(box(w + .12, h + .12, .05), mat('#6d4c41', { r: .5 }), V(0, 0, 0)));
    const p = mesh(new THREE.PlaneGeometry(w, h), tmat(artTex(Math.floor(seed)), { r: .6 })); p.position.z = .03; p.castShadow = false; g.add(p); add(g); return g;
  }
  // חלון בקיר חיצוני: שמיים בהירים, מסגרת, אדן וווילונות
  function windowOn(x, y, z, nx, nz, w = 1.8, h = 1.3, curtains = true, ccol = '#ef9a9a'){
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(nx, nz);
    const sky = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#cfefff' })); sky.position.z = .1; g.add(sky);
    const fr = mat('#fafafa', { r: .4 });
    g.add(mesh(box(w + .16, .1, .14), fr, V(0, h / 2 + .05, .1))); g.add(mesh(box(w + .3, .08, .3), fr, V(0, -h / 2 - .04, .16)));
    [-1, 0, 1].forEach(s => g.add(mesh(box(.08, h, .12), fr, V(s * w / 2, 0, .12))));
    g.add(mesh(box(w, .06, .1), fr, V(0, 0, .12)));
    if (curtains){ const cm = mat(ccol, { r: 1 }); [-1, 1].forEach(s => g.add(mesh(box(.42, h + .5, .06), cm, V(s * (w / 2 + .12), .05, .22)))); g.add(mesh(cyl(.03, .03, w + 1.1, 8), mat('#8d6e63'), V(0, h / 2 + .35, .24), [0, 0, Math.PI / 2])); }
    add(g); return g;
  }
  const say3D = [];
  function sign(text, x, y, z, nx, nz, w = .9, h = .34, bg = '#37474f', fg = '#fff'){
    const p = mesh(new THREE.PlaneGeometry(w, h), tmat(labelTex(text, bg, fg), { r: .5 })); p.position.set(x + nx * .1, y, z + nz * .1); p.rotation.y = Math.atan2(nx, nz); p.castShadow = false; add(p); return p;
  }

  // ---------- הבניין ----------
  const outerCol = ['#f3e5d8', '#e8eaf6', '#e0f2f1', '#fff3e0'][Math.floor(R() * 4)];
  for (let k = 0; k < NF; k++){
    const y0 = k * FH, y1 = y0 + FH;
    // רצפה (בלי חור חדר המדרגות, חוץ מהקרקע) ותקרה של הקומה העליונה
    const slab = mat('#d7ccc8', { r: .9 });
    if (k === 0) wallBox(-HW, HW, -HW, HW, -.3, 0, slab, false);
    else { wallBox(-HW, 4, -HW, HW, y0 - .3, y0, slab, false); wallBox(4, HW, 0, HW, y0 - .3, y0, slab, false); }
    // קירות חיצוניים עם חלונות
    const om = paint(outerCol);
    wall('x', -HW, -HW, HW, y0, y1, om, [], false); wall('z', -HW, -HW, HW, y0, y1, om, [], false); wall('z', HW, -HW, HW, y0, y1, om, [], false);
    if (k === 0) wall('x', HW, -HW, HW, y0, y1, om, [[0, 2.2]]); else wall('x', HW, -HW, HW, y0, y1, om, [], false);
    // חדר המדרגות: קיר מערבי, ומחיצה בין המהלכים
    const sm = paint('#dcedf7');
    wall('z', 4, -HW, 0, y0, y1, sm, [], false);
    if (k < NF - 1) wallBox(5.95, 6.05, -6, 0, y0, y1, mat('#b0bec5', { r: .6 }));
    else { wallBox(5.95, 6.05, -6, 0, y0, y0 + 1.05, mat('#b0bec5', { r: .6 })); wallBox(6, HW, -.06, .06, y0, y0 + 1.05, mat('#b0bec5', { r: .6 })); }
    // מספר הקומה בחדר המדרגות
    sign(k === 0 ? 'לובי' : `קומה ${k}`, 4.12, y0 + 1.9, -3, 1, 0, 1.2, .4, '#1565c0');
    // מנורות תקרה
    if (k === NF - 1) wallBox(-HW, HW, -HW, HW, y1, y1 + .3, mat('#fafafa'), false);
  }
  // מדרגות: שלבים אמיתיים, מעקה וידית
  const step = mat('#cfd8dc', { r: .7 }), nose = mat('#90a4ae', { r: .5 }), rail = mat('#8d6e63', { r: .4 });
  for (let k = 0; k < NF - 1; k++){
    const b = k * FH, n = 10, rise = FH / 2 / n, run = 6 / n;
    for (let i = 0; i < n; i++){
      const yA = b + rise * (i + 1), zA = -run * (i + .5);
      add(mesh(box(2, rise * (i + 1) + .02, run), step, V(7, b + rise * (i + 1) / 2, zA))).receiveShadow = true;
      add(mesh(box(2, .03, .05), nose, V(7, yA + .01, zA + run / 2 - .02)));
      const yB = b + FH / 2 + rise * (i + 1), zB = -6 + run * (i + .5);
      add(mesh(box(2, rise * (i + 1) + .02, run), step, V(5, b + FH / 2 + rise * (i + 1) / 2 - rise * (i + 1) / 2 + (rise * (i + 1)) / 2, zB))).receiveShadow = true;
      add(mesh(box(2, .03, .05), nose, V(5, yB + .01, zB - run / 2 + .02)));
    }
    add(mesh(box(4, FH / 2 + .02, 2), step, V(6, b + FH / 4, -7)));  // משטח הביניים
    // בחדר המדרגות: חלון גדול מול המשטח, תמונה, צמח ומנורה
    windowOn(6, b + FH / 2 + 1.35, -HW + .12, 0, 1, 2.2, 1.3, false); furni('plant', 7.4, b + FH / 2, -7.4, 0, .9);
    picture(4.12, b + FH / 2 + 1.5, -7, 1, 0, .8, .6); ceilingLight(6, -7, b + FH / 2 + 2.95);
    add(mesh(box(.12, .02, 2), mat('#ffca28', { e: '#ffb300', ei: .4 }), V(4.15, b + .02, -1)));
    walls.push({ x0: 4, x1: HW, z0: -HW, z1: -6.05, y0: b, y1: b + FH / 2 - .05 });
    // ידית לאורך הקיר
    [[7.9, 0, -6, b, b + FH / 2], [4.1, -6, 0, b + FH / 2, b + FH]].forEach(([x, z0, z1, ya, yb]) => {
      const len = Math.hypot(z1 - z0, yb - ya), m = mesh(cyl(.035, .035, len, 8), rail); m.position.set(x, (ya + yb) / 2 + .9, (z0 + z1) / 2);
      m.rotation.x = Math.atan2(z1 - z0, yb - ya) * (z1 > z0 ? -1 : -1) + (z1 > z0 ? Math.PI : 0); m.rotation.x = Math.PI / 2 - Math.atan2(yb - ya, z1 - z0); add(m);
    });
  }

  // ---------- לובי ----------
  floorRect(-HW, 4, -HW, HW, 0, tmat(marble([4, 4]), { r: .35 })); floorRect(4, HW, 0, HW, 0, tmat(marble([1, 2]), { r: .35 }));
  // שטיח כניסה, דלתות זכוכית פתוחות, שלט
  add(mesh(box(2.2, .02, 1.2), mat('#5d4037', { r: 1 }), V(0, .01, 7.2)));
  const glass = mat('#b3e5fc', { t: .35, r: .05, m: .2 });
  [-1, 1].forEach(s => { const d = mesh(box(1.05, 2.2, .05), glass, V(s * 1.55, 1.1, 7.55), [0, s * .9, 0]); d.castShadow = false; add(d); });
  sign(`🏢 ${o.name || 'בניין מגורים'}`, 0, 2.75, 7.9, 0, -1, 2.4, .42, '#263238');
  // קבלה: דלפק, מחשב, פעמון ופקידה שמנפנפת
  const desk = new THREE.Group(); desk.position.set(-4.6, 0, -1); add(desk);
  desk.add(mesh(box(3.2, 1.05, .9), mat('#8d6e63', { r: .5 }), V(0, .52, 0))); desk.add(mesh(box(3.4, .07, 1.05), mat('#efebe9', { r: .3 }), V(0, 1.07, 0)));
  desk.add(mesh(box(3.2, .5, .05), mat('#a1887f'), V(0, .55, .46)));
  desk.add(mesh(box(.55, .38, .04), mat('#212121'), V(-.6, 1.33, -.15))); desk.add(mesh(box(.5, .32, .01), mat('#4fc3f7', { e: '#29b6f6', ei: .6 }), V(-.6, 1.33, -.12)));
  desk.add(mesh(new THREE.SphereGeometry(.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffd54f', { m: .8, r: .2 }), V(.7, 1.1, .2)));
  walls.push({ x0: -6.3, x1: -2.9, z0: -1.5, z1: -.5, y0: 0, y1: 1.1 });
  const clerk = buildAvatar(defaultLook({ id: 'clerk' + o.seed }), {}, items); clerk.scale.setScalar(S); clerk.position.set(-4.6, 0, -2); add(clerk);
  sign('קבלה', -4.6, 2.2, -1.95, 0, 1, 1, .32, '#6d4c41');
  // פינת ישיבה
  furni('rug', -4.5, 0, 4.2, 0, 1.6); furni('sofa', -4.5, 0, 2.8, 0, 1.1); furni('sofa', -6.9, 0, 4.4, Math.PI / 2, 1.1); furni('table', -4.5, 0, 4.4, 0, .7);
  furni('plant', -7.3, 0, 7.3, 0, 1.3); furni('plant', 3.3, 0, 7.3, 0, 1.3); furni('plant', -7.3, 0, -7.3, 0, 1.3); furni('floorlamp', -7.2, 0, 2.3);
  // תיבות דואר
  const mail = new THREE.Group(); mail.position.set(-1.2, 1.2, -7.9); add(mail);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++){ mail.add(mesh(box(.5, .38, .1), mat('#90a4ae', { m: .6, r: .3 }), V(i * .54, j * .42, .06))); mail.add(mesh(box(.2, .04, .02), mat('#37474f'), V(i * .54, j * .42 + .08, .12))); }
  sign('📬 דואר', .15, 2.45, -7.9, 0, 1, 1, .3, '#546e7a');
  // מעלית (מקושטת) עם מחוון קומות
  const el = new THREE.Group(); el.position.set(2.6, 0, -7.9); add(el);
  el.add(mesh(box(1.7, 2.4, .12), mat('#b0bec5', { m: .8, r: .25 }), V(0, 1.2, .06)));
  el.add(mesh(box(.02, 2.3, .14), mat('#455a64'), V(0, 1.15, .07)));
  el.add(mesh(box(.5, .22, .04), mat('#212121'), V(0, 2.62, .06))); el.add(mesh(box(.18, .14, .02), mat('#ff7043', { e: '#ff5722', ei: .8 }), V(0, 2.62, .09)));
  el.add(mesh(cyl(.06, .06, .03, 12), mat('#eceff1', { e: '#80deea', ei: .5 }), V(1.05, 1.15, .09), [Math.PI / 2, 0, 0]));
  // לוח מודעות, שעון, מכונת שתייה ומתקן מטריות
  const board = new THREE.Group(); board.position.set(-HW + .12, 1.6, -3.6); board.rotation.y = Math.PI / 2; add(board);
  board.add(mesh(box(2, 1.2, .05), mat('#bcaaa4', { r: 1 }))); ['#fff59d', '#80deea', '#f48fb1', '#a5d6a7', '#ffcc80'].forEach((c, i) => board.add(mesh(box(.42, .36, .01), mat(c), V(-.7 + i * .36, (i % 2 ? .2 : -.15), .03), [0, 0, (R() - .5) * .3])));
  const clock = new THREE.Group(); clock.position.set(-4.6, 2.55, -HW + .12); add(clock);
  clock.add(mesh(cyl(.32, .32, .06, 28), mat('#fafafa'), V(0, 0, 0), [Math.PI / 2, 0, 0])); clock.add(mesh(new THREE.TorusGeometry(.32, .03, 8, 28), mat('#37474f')));
  const hh = mesh(box(.03, .16, .02), mat('#212121'), V(0, .07, .04)); const mh = mesh(box(.02, .24, .02), mat('#212121'), V(0, .11, .05)); clock.add(hh); clock.add(mh);
  const vend = new THREE.Group(); vend.position.set(3.2, 0, 1); vend.rotation.y = -Math.PI / 2; add(vend);
  vend.add(mesh(box(1.1, 2.1, .8), mat('#e53935', { r: .4 }), V(0, 1.05, 0))); vend.add(mesh(box(.75, 1.3, .02), mat('#e3f2fd', { t: .7 }), V(-.1, 1.3, .41)));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) vend.add(mesh(cyl(.06, .06, .2, 10), mat(['#ffeb3b', '#4caf50', '#2196f3', '#ff9800'][i]), V(-.35 + j * .25, .85 + i * .3, .3)));
  walls.push({ x0: 2.8, x1: 3.6, z0: .45, z1: 1.55, y0: 0, y1: 2 });
  windowOn(-5.5, 1.6, HW - .1, 0, -1, 2.2, 1.4, false); windowOn(4.5, 1.6, HW - .1, 0, -1, 2.2, 1.4, false);
  windowOn(-HW + .1, 1.6, 1.5, 1, 0, 2, 1.3, false);
  picture(-1.5, 1.7, HW - .12, 0, -1, 1.1, .8); picture(HW - .12, 1.7, 4, -1, 0, 1.3, .9);
  [[-4, 4], [-4, -3], [1, 4], [1, -3], [6, 4]].forEach(([x, z]) => ceilingLight(x, z, FH));
  // חתול שישן על השטיח
  try{ const cat = buildPet('cat', items); cat.scale.setScalar(.55); cat.position.set(-3.2, 0, 5.3); cat.rotation.y = 2.2; add(cat); }catch(e){}

  // ---------- קומות מגורים ----------
  const ROOMS = {
    kids(x0, x1, z0, z1, y, doorSide){
      floorRect(x0, x1, z0, z1, y, tmat(parquet([2, 2], '#d7a86e'), { r: .7 }));
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      furni('bed', x0 + 1.1, y, z0 + 1.7, 0, .95); furni('toybox', x0 + 2.6, y, z0 + .6, 0, .9); furni('beanbag', x1 - .8, y, z1 - .9, 0, 1);
      furni('rug', cx + .3, y, cz + .4, 0, 1.2); furni('desk', x1 - 1.2, y, z0 + .6, 0, .9); furni('chair', x1 - 1.2, y, z0 + 1.3, Math.PI, .9);
      furni('easel', x0 + .7, y, z1 - .8, Math.PI / 4, 1); furni('trainset', cx - .3, y, cz + 1.1, 0, .8);
      return { wall: paint(['#bbdefb', '#f8bbd0', '#c8e6c9'][Math.floor(R() * 3)], 'stars'), curtains: '#ffcc80', name: 'חדר ילדים' };
    },
    living(x0, x1, z0, z1, y){
      floorRect(x0, x1, z0, z1, y, tmat(parquet([2, 2], '#a1693c'), { r: .7 }));
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      furni('rug', cx, y, cz, 0, 1.4); furni('sofa', cx, y, z1 - 1, Math.PI, 1.1); furni('tv', cx, y, z0 + .55, 0, 1); furni('table', cx, y, cz, 0, .6);
      furni('floorlamp', x0 + .6, y, z1 - .6); furni('plant', x1 - .6, y, z1 - .6, 0, 1.1); furni('bookshelf', x0 + .5, y, cz, Math.PI / 2, 1); furni('aquarium', x1 - 1.3, y, z0 + .5, 0, .9);
      return { wall: paint(['#fff3e0', '#efebe9', '#e8f5e9'][Math.floor(R() * 3)], 'stripes'), curtains: '#90caf9', name: 'סלון' };
    },
    kitchen(x0, x1, z0, z1, y){
      floorRect(x0, x1, z0, z1, y, tmat(tiles([3, 3], '#fafafa', '#ffccbc'), { r: .4 }));
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      // שיש לאורך הקיר: ארונות, כיור, ברז, קומקום וקערת פירות
      const cnt = new THREE.Group(); cnt.position.set(cx, y, z0 + .4); add(cnt);
      cnt.add(mesh(box(x1 - x0 - 2.2, .9, .7), mat('#90a4ae', { r: .5 }), V(0, .45, 0))); cnt.add(mesh(box(x1 - x0 - 2.1, .06, .8), mat('#eceff1', { r: .2 }), V(0, .93, 0)));
      cnt.add(mesh(box(.7, .05, .45), mat('#b0bec5', { m: .8, r: .2 }), V(.4, .95, 0))); cnt.add(mesh(cyl(.03, .03, .3, 8), mat('#cfd8dc', { m: .9 }), V(.4, 1.1, -.25)));
      cnt.add(mesh(cyl(.1, .12, .22, 12), mat('#ef5350'), V(-.8, 1.07, 0)));
      cnt.add(mesh(box(x1 - x0 - 2.2, .7, .35), mat('#cfd8dc', { r: .5 }), V(0, 2.1, -.15)));
      pushW({ x0: x0 + 1.1, x1: x1 - 1.1, z0: z0, z1: z0 + .8, y0: y, y1: y + 1 });
      furni('fridge', x0 + .55, y, z0 + .55, 0, 1); furni('stove', x1 - .55, y, z0 + .55, 0, 1);
      furni('table', cx, y, cz + .6, 0, .8); furni('chair', cx - 1, y, cz + .6, Math.PI / 2, .85); furni('chair', cx + 1, y, cz + .6, -Math.PI / 2, .85);
      const bowl = mesh(new THREE.SphereGeometry(.18, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#8d6e63'), V(cx, y + .78, cz + .6)); add(bowl);
      ['#ff5252', '#ffeb3b', '#66bb6a'].forEach((c, i) => add(mesh(new THREE.SphereGeometry(.07, 10, 8), mat(c), V(cx - .08 + i * .08, y + .82, cz + .6))));
      // מנורה תלויה מעל השולחן
      add(mesh(cyl(.01, .01, .8, 6), mat('#424242'), V(cx, y + FH - .4, cz + .6))); add(mesh(new THREE.ConeGeometry(.3, .25, 16, 1, true), mat('#ffb300', { side: THREE.DoubleSide }), V(cx, y + FH - .85, cz + .6)));
      return { wall: paint('#fffde7'), curtains: '#a5d6a7', name: 'מטבח' };
    },
    bath(x0, x1, z0, z1, y){
      floorRect(x0, x1, z0, z1, y, tmat(tiles([4, 4], '#e1f5fe', '#ffffff'), { r: .3 }));
      const cx = (x0 + x1) / 2;
      furni('bathtub', x0 + 1.1, y, z0 + .6, 0, 1);
      const sink = new THREE.Group(); sink.position.set(MX(x1 - .9), y, z0 + .35); add(sink);
      sink.add(mesh(box(.9, .8, .5), mat('#eceff1'), V(0, .4, 0))); sink.add(mesh(cyl(.25, .2, .12, 20), mat('#ffffff', { r: .2 }), V(0, .86, 0)));
      sink.add(mesh(box(.8, .9, .03), mat('#b3e5fc', { m: .9, r: .05 }), V(0, 1.6, -.22)));
      pushW({ x0: x1 - 1.4, x1: x1 - .4, z0: z0, z1: z0 + .6, y0: y, y1: y + 1 });
      const toilet = new THREE.Group(); toilet.position.set(MX(x1 - .6), y, z1 - 1.2); toilet.rotation.y = mir === null ? -Math.PI / 2 : Math.PI / 2; add(toilet);
      toilet.add(mesh(cyl(.22, .18, .4, 16), mat('#fafafa'), V(0, .2, .1))); toilet.add(mesh(box(.45, .45, .18), mat('#fafafa'), V(0, .55, -.15)));
      pushW({ x0: x1 - 1, x1: x1 - .2, z0: z1 - 1.6, z1: z1 - .8, y0: y, y1: y + .8 });
      add(mesh(box(.04, .8, .5), mat('#4dd0e1', { r: 1 }), V(MX(x0 + .05), y + 1.3, z1 - 1.5)));
      return { wall: tmat(tiles([3, 2], '#e0f7fa', '#b2ebf2'), { r: .3 }), curtains: '#80deea', name: 'אמבטיה' };
    },
    games(x0, x1, z0, z1, y){
      floorRect(x0, x1, z0, z1, y, tmat(carpet([2, 2], '#3949ab'), { r: 1 }));
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      furni('tv', cx, y, z0 + .55, 0, 1.1); furni('console', cx, y, z0 + 1.4, 0, .9); furni('beanbag', cx - .8, y, cz + .8, Math.PI, 1); furni('beanbag', cx + .8, y, cz + .8, Math.PI, 1);
      furni('piano', x0 + 1.1, y, z1 - .6, Math.PI, .9);
      // מכונת ארקייד
      const ar = new THREE.Group(); ar.position.set(MX(x1 - .6), y, z1 - .6); ar.rotation.y = mir === null ? Math.PI + .5 : Math.PI - .5; add(ar);
      ar.add(mesh(box(.8, 1.8, .7), mat('#7e57c2', { r: .4 }), V(0, .9, 0))); ar.add(mesh(box(.6, .45, .02), mat('#00e5ff', { e: '#00e5ff', ei: .8 }), V(0, 1.35, .36)));
      ar.add(mesh(cyl(.04, .04, .15, 8), mat('#212121'), V(-.15, 1.02, .32))); ar.add(mesh(new THREE.SphereGeometry(.05, 8, 6), mat('#f44336'), V(-.15, 1.1, .32)));
      [0, .12].forEach(dx => ar.add(mesh(cyl(.04, .04, .03, 10), mat(dx ? '#ffeb3b' : '#4caf50'), V(.1 + dx, 1.02, .32), [Math.PI / 2, 0, 0])));
      pushW({ x0: x1 - 1.1, x1: x1 - .1, z0: z1 - 1.1, z1: z1 - .1, y0: y, y1: y + 1.8 });
      return { wall: paint('#311b92', 'dots'), curtains: '#ce93d8', name: 'חדר משחקים' };
    }
  };
  const themes = ['kids', 'living', 'kitchen', 'games', 'bath'];
  for (let k = 1; k < NF; k++){
    const y = k * FH;
    // מסדרון עם שטיח ארוך, מנורות קיר, צמחים ותמונות
    floorRect(1.8, 4, -HW, HW, y, tmat(carpet([1, 6]), { r: 1 })); floorRect(4, HW, 0, 2, y, tmat(carpet([1, 1]), { r: 1 }));
    // קירות פנימיים עם דלתות
    const cm = paint('#f5f5f5');
    wall('z', 1.8, -HW, HW, y, y + FH, cm, [[-5.35, 1.4], [0, 1.4], [5.3, 1.4]]);
    wall('x', -2.7, -HW, 1.8, y, y + FH, cm); wall('x', 2.6, -HW, 1.8, y, y + FH, cm);
    wall('x', 2, 4, HW, y, y + FH, cm); wall('z', 4, 2, HW, y, y + FH, cm, [[5, 1.4]]);
    // מספרי דירות, מנורות קיר ותמונות במסדרון
    [[-5.35, 1], [0, 2], [5.3, 3]].forEach(([z, n]) => sign(`${k}${n}`, 1.9, y + 2.55, z, 1, 0, .4, .25, '#ffd54f', '#263238'));
    sign(`${k}4`, 4.1, y + 2.55, 6.2, -1, 0, .4, .25, '#ffd54f', '#263238');
    [-6.8, -2.6, 2.6, 6.8].forEach(z => { add(mesh(box(.06, .35, .2), mat('#ffe082', { e: '#ffca28', ei: .9 }), V(3.88, y + 2.1, z))); });
    furni('plant', 3.4, y, -7.4, 0, 1); furni('plant', 3.4, y, 7.4, 0, 1);
    picture(3.9, y + 1.6, -4, -1, 0, .9, .65); picture(3.9, y + 1.6, 3.3, -1, 0, .9, .65); windowOn(2.9, y + 1.6, HW - .1, 0, -1, 1.4, 1.2, false); windowOn(2.9, y + 1.6, -HW + .1, 0, 1, 1.4, 1.2, false);
    [-6, -2, 2, 6].forEach(z => ceilingLight(2.9, z, y + FH));
    // ארבע דירות, כל אחת בנושא אחר
    const pick = themes.slice().sort(() => R() - .5);
    const rooms = [[-HW, 1.8, -HW, -2.7, 'x', 1.8, -5.35], [-HW, 1.8, -2.7, 2.6, 'x', 1.8, 0], [-HW, 1.8, 2.6, HW, 'x', 1.8, 5.3], [4, HW, 2, HW, 'x2', 4, 5]];
    rooms.forEach(([x0, x1, z0, z1], i) => {
      mir = x0 === 4 ? (x0 + x1) / 2 : null;
      const th = ROOMS[pick[i % pick.length]](x0, x1, z0, z1, y);
      mir = null;
      // צובעים את קירות החדר מבפנים (שכבה דקה על הקירות)
      const inner = [[x0 + .1, x1 - .1, z0 + .1, z0 + .1], [x0 + .1, x1 - .1, z1 - .1, z1 - .1], [x0 + .1, x0 + .1, z0 + .1, z1 - .1], [x1 - .1, x1 - .1, z0 + .1, z1 - .1]];
      inner.forEach(([a0, a1, b0, b1], j) => { if ((x1 === 1.8 && j === 3) || (x0 === 4 && j === 2)) return; const lenx = Math.abs(a1 - a0), lenz = Math.abs(b1 - b0); const p = mesh(box(Math.max(.01, lenx), FH - .2, Math.max(.01, lenz)), th.wall, V((a0 + a1) / 2, y + FH / 2 - .05, (b0 + b1) / 2)); p.castShadow = false; add(p); });
      // חלון בקיר החיצוני של כל דירה
      if (x0 === -HW) windowOn(-HW + .2, y + 1.55, (z0 + z1) / 2, 1, 0, 1.8, 1.25, true, th.curtains);
      else windowOn(HW - .2, y + 1.55, (z0 + z1) / 2 + 1, -1, 0, 1.6, 1.2, true, th.curtains);
      picture(x0 === -HW ? (x0 + x1) / 2 + 1 : (x0 + x1) / 2, y + 1.7, z1 - .2, 0, -1, .9, .65);
      ceilingLight((x0 + x1) / 2, (z0 + z1) / 2, y + FH);
    });
    // מישהו גר כאן: שכן שיושב בסלון ומנפנף
    const nb = buildAvatar(defaultLook({ id: 'nb' + k + o.seed }), {}, items); nb.scale.setScalar(S); nb.position.set(-6.6, y, -.1); nb.rotation.y = Math.PI / 2; add(nb); neighbors.push(nb);
  }

  // ---------- מפת המטמון (בבניין 43, בקומה העליונה, בסוף המסדרון ליד החלון) ----------
  let mapChest = null;
  if (o.treasure){
    const y = (NF - 1) * FH, ch = new THREE.Group(); ch.position.set(2.35, y, -7.3); add(ch);
    ch.add(mesh(box(1, .6, .62), mat('#6d4c41', { r: .7 }), V(0, .3, 0))); ch.add(mesh(box(1.04, .08, .66), mat('#ffb300', { m: .7, r: .3 }), V(0, .18, 0)));
    const lid = new THREE.Group(); lid.position.set(0, .6, -.31); ch.add(lid); lid.add(mesh(cyl(.31, .31, 1, 12, 1), mat('#5d4037', { r: .7 }), V(0, 0, .31), [0, 0, Math.PI / 2]));
    lid.add(mesh(box(.14, .2, .06), mat('#ffd54f', { m: .8, r: .2 }), V(0, -.05, .64)));
    const scroll = mesh(cyl(.07, .07, .7, 10), mat('#f5deb3', { r: .9 }), V(0, .55, 0), [0, 0, Math.PI / 2]); scroll.visible = false; ch.add(scroll);
    const glint = new THREE.PointLight('#ffd54f', 2, 3, 2); glint.position.set(0, 1, .3); ch.add(glint);
    walls.push({ x0: 1.85, x1: 2.85, z0: -7.65, z1: -6.95, y0: y, y1: y + .7, furni: true });
    seats.push({ pos: V(2.35, y + .3, -6.6), ry: Math.PI, kind: 'chest', id: 'chest', obj: ch, radius: 1.4 });
    mapChest = { ch, lid, scroll, open: o.treasure.step > 2 };
    if (mapChest.open){ lid.rotation.x = -1.8; glint.intensity = 0; }
  }

  // ---------- המשימה של בִּיפּ: חיישן בבניין 25, מעלית עם קוד, ומעבדה סודית ----------
  const LABX = 40, mis = o.mission;
  const parts = [];
  if (mis && o.name === 'בניין 25' && mis.step === 2){
    const p = buildPart('sensor'); p.position.set(2.6, FH, 7.2); add(p);
    seats.push({ pos: V(2.6, FH + .5, 6.4), ry: 0, kind: 'part', id: 'sensor', obj: p, radius: 1.5 }); parts.push(p);
  }
  // המעלית בלובי: נקודת מגע מולה
  seats.push({ pos: V(2.6, .5, -6.9), ry: Math.PI, kind: 'elevator', id: 'elevator', obj: el, radius: 1.3 });
  // המעבדה הסודית (רחוק מהבניין, נגיעים רק במעלית)
  {
    const y = 0, dark = mat('#1a237e', { r: .7 }), floorM = tmat(ctex('labfloor', 128, 128, (x, w, h) => { x.fillStyle = '#0d1333'; x.fillRect(0, 0, w, h); x.strokeStyle = '#00e5ff'; x.globalAlpha = .5; x.lineWidth = 2; for (let i = 0; i <= w; i += 32){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } }, [4, 4]), { r: .4 });
    floorRect(LABX - 6, LABX + 6, -6, 6, y, floorM);
    wallBox(LABX - 6, LABX + 6, -6, 6, FH, FH + .2, mat('#0d1333'), false);
    wall('x', -6, LABX - 6, LABX + 6, y, FH, dark, [], false); wall('x', 6, LABX - 6, LABX + 6, y, FH, dark, [], false);
    wall('z', LABX - 6, -6, 6, y, FH, dark, [], false); wall('z', LABX + 6, -6, 6, y, FH, dark, [], false);
    // פסי אור, מסכים וקונסולות
    [-5.85, 5.85].forEach(z => add(mesh(box(11.6, .08, .04), mat('#00e5ff', { e: '#00e5ff', ei: 1.5 }), V(LABX, 2.4, z * (z > 0 ? 1 : 1)))));
    for (let i = 0; i < 4; i++){ const c = new THREE.Group(); c.position.set(LABX - 4.5 + i * 3, 0, -5.4); add(c);
      c.add(mesh(box(1.6, 1, .7), mat('#37474f', { m: .5 }), V(0, .5, 0))); c.add(mesh(box(1.4, .8, .05), mat('#000', { e: ['#00e676', '#00b0ff', '#ff4081', '#ffd740'][i], ei: .9 }), V(0, 1.6, -.2), [-.2, 0, 0]));
      walls.push({ x0: c.position.x - .8, x1: c.position.x + .8, z0: -5.8, z1: -5, y0: 0, y1: 1.1, furni: true }); }
    // חלון לחלל עם כוכבים וכוכב לכת
    const sp = mesh(new THREE.PlaneGeometry(5, 2), new THREE.MeshBasicMaterial({ map: ctex('space', 256, 128, (x, w, h) => { x.fillStyle = '#05051a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++){ x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } const g2 = x.createRadialGradient(190, 60, 5, 190, 60, 34); g2.addColorStop(0, '#ff8a65'); g2.addColorStop(1, '#6a1b9a'); x.fillStyle = g2; x.beginPath(); x.arc(190, 60, 34, 0, 7); x.fill(); }) }));
    sp.position.set(LABX + 5.88, 1.7, 0); sp.rotation.y = -Math.PI / 2; add(sp);
    // דלת המעלית במעבדה (לחזור ללובי)
    // מעלית גדולה ובולטת: דלתות כסופות, מסגרת זוהרת, שלט "חזרה ללובי" וחץ על הרצפה
    [-.45, .45].forEach(dz => add(mesh(box(.12, 2.4, .86), mat('#cfd8dc', { m: .85, r: .2 }), V(LABX - 5.88, 1.2, dz))));
    const glow = mat('#00e676', { e: '#00e676', ei: 1.6 });
    add(mesh(box(.1, .12, 2.1), glow, V(LABX - 5.84, 2.48, 0))); [-1.02, 1.02].forEach(dz => add(mesh(box(.1, 2.5, .12), glow, V(LABX - 5.84, 1.24, dz))));
    { const sign = ctex('labexit', 256, 96, (x, w, h) => { x.fillStyle = '#00341a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#00e676'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.fillStyle = '#b9f6ca'; x.font = 'bold 40px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText('🛗 חזרה ללובי', w / 2, h / 2 + 2); });
      const pl = mesh(new THREE.PlaneGeometry(2, .75), new THREE.MeshBasicMaterial({ map: sign })); pl.position.set(LABX - 5.82, 3.0 - .05, 0); pl.rotation.y = Math.PI / 2; pl.castShadow = false; add(pl); }
    { const ar = mesh(new THREE.CircleGeometry(.7, 3), new THREE.MeshBasicMaterial({ color: '#00e676', transparent: true, opacity: .55 })); ar.rotation.set(-Math.PI / 2, 0, Math.PI); ar.position.set(LABX - 3.6, .02, 0); ar.castShadow = false; add(ar); }
    seats.push({ pos: V(LABX - 5, .5, 0), ry: -Math.PI / 2, kind: 'elevator', id: 'back', obj: null, radius: 2.2 });
    { const L = new THREE.PointLight('#80d8ff', 12, 16, 1.5); L.position.set(LABX, 2.8, 0); add(L); }
    // הדום עם תא הדלק
    add(mesh(cyl(.6, .8, .9, 20), mat('#455a64', { m: .6 }), V(LABX + 2.5, .45, 2.5)));
    walls.push({ x0: LABX + 1.9, x1: LABX + 3.1, z0: 1.9, z1: 3.1, y0: 0, y1: .9 });
    if (mis && mis.step <= 7){ const p = buildPart('fuel'); p.position.set(LABX + 2.5, .9, 2.5); add(p); parts.push(p);
      seats.push({ pos: V(LABX + 2.5, 1.2, 1.3), ry: 0, kind: 'part', id: 'fuel', obj: p, radius: 1.6 }); }
  }

  // ---------- הפקידה: אפשר לשאול אותה שאלה (בכל בניין) ----------
  seats.push({ pos: V(-4.6, .5, .3), ry: Math.PI, kind: 'talk', id: 'clerk', obj: clerk, radius: 1.5 });
  // ---------- מעבר סודי (רק בבניין אחד בכל עיר): דלת למרתף שמופיעה רק אחרי שאלה על המרתף, ארון, ומאחוריו מערה לעולם השני ----------
  const CELX = 100, cellar = { door: null, wardrobe: null, knocks: [], open: 0, done: false };
  if (o.secret){
    // הדלת בקיר המזרחי של הלובי (מוסתרת עד ששואלים)
    const dg = new THREE.Group(); dg.position.set(HW - .1, 0, 1.9); dg.rotation.y = -Math.PI / 2; dg.visible = false; add(dg);
    dg.add(mesh(box(1.1, 2.15, .08), mat('#5d4037', { r: .8 }), V(0, 1.08, 0)));
    [.45, 1.1, 1.75].forEach(y => dg.add(mesh(box(1.12, .06, .1), mat('#3e2723'), V(0, y, .02))));
    dg.add(mesh(new THREE.SphereGeometry(.05, 10, 8), mat('#ffca28', { m: .8, r: .3 }), V(.4, 1.05, .07)));
    { const lt = mesh(new THREE.PlaneGeometry(.8, .3), new THREE.MeshBasicMaterial({ map: labelTex('⬇️ מרתף', '#3e2723', '#ffe0b2', 256, 96, 46) })); lt.position.set(0, 2.4, .06); dg.add(lt); }
    cellar.door = dg;
    // המרתף: חדר אבן קטן ואפלולי, קופסאות ישנות, נורה מתנדנדת, וארון עץ גדול בקיר הצפוני
    const stone = tmat(ctex('cellarstone', 128, 128, (x, w, h) => { x.fillStyle = '#5d5550'; x.fillRect(0, 0, w, h); for (let r2 = 0; r2 < 8; r2++) for (let c = 0; c < 4; c++){ x.fillStyle = `hsl(25,8%,${30 + Math.random() * 14}%)`; x.fillRect(c * 32 + (r2 % 2) * 16 + 2, r2 * 16 + 2, 28, 12); } }, [3, 2]), { r: .95 });
    floorRect(CELX - 5, CELX + 5, -5, 5, 0, stone);
    wallBox(CELX - 5, CELX + 5, -5, 5, FH, FH + .2, mat('#3e3a36'), false);
    wall('x', 5, CELX - 5, CELX + 5, 0, FH, stone, [], false); wall('z', CELX - 5, -5, 5, 0, FH, stone, [], false); wall('z', CELX + 5, -5, 5, 0, FH, stone, [], false);
    wall('x', -5, CELX - 5, CELX + 5, 0, FH, stone, [[CELX, 1.6]], false);
    // מדרגות חזרה ללובי (בקיר הדרומי)
    for (let i = 0; i < 5; i++) add(mesh(box(1.6, .2, .4), mat('#8d6e63', { r: .9 }), V(CELX + 3, .1 + i * .2 + (i ? 0 : 0), 4.6 - i * .01 - 0)).translateY(0));
    { const lt = mesh(new THREE.PlaneGeometry(1.1, .4), new THREE.MeshBasicMaterial({ map: labelTex('⬆️ ללובי', '#3e2723', '#ffe0b2', 256, 96, 46) })); lt.position.set(CELX + 3, 2.3, 4.88); lt.rotation.y = Math.PI; add(lt); }
    seats.push({ pos: V(CELX + 3, .5, 3.9), ry: Math.PI, kind: 'elevator', id: 'cellar-up', obj: null, radius: 1.3 });
    [[-3.6, 3.4], [-3.9, 2.3], [-2.8, 3.8], [3.8, -3.5]].forEach(([x, z], i) => { const c = mesh(box(.8, .6 + (i % 2) * .2, .7), mat(['#a1887f', '#8d6e63', '#bcaaa4', '#795548'][i], { r: .9 }), V(CELX + x, .3 + (i % 2) * .1, z), [0, i * .4, 0]); add(c); walls.push({ x0: CELX + x - .45, x1: CELX + x + .45, z0: z - .4, z1: z + .4, y0: 0, y1: .8, furni: true }); });
    const bulb = new THREE.Group(); bulb.position.set(CELX, FH - .05, 0); add(bulb);
    bulb.add(mesh(cyl(.01, .01, .7, 4), mat('#212121'), V(0, -.35, 0))); bulb.add(mesh(new THREE.SphereGeometry(.1, 10, 8), mat('#fff8e1', { e: '#ffe082', ei: 2 }), V(0, -.75, 0)));
    const bl = new THREE.PointLight('#ffcc80', 6, 10, 1.5); bl.position.set(0, -.9, 0); bulb.add(bl); cellar.bulb = bulb;
    // הארון: שתי דלתות שנפתחות לצדדים
    const wd = new THREE.Group(); wd.position.set(CELX, 0, -4.7); add(wd);
    const wood = mat('#6d4c41', { r: .7 }), dark = mat('#4e342e', { r: .8 });
    wd.add(mesh(box(2, 2.6, .12), dark, V(0, 1.3, -.2)));   // הגב (נעלם כשנפתח)
    wd.children[0].userData.back = true;
    wd.add(mesh(box(2.1, .15, .7), wood, V(0, 2.65, 0))); wd.add(mesh(box(2.1, .1, .7), wood, V(0, .05, 0)));
    [-1.02, 1.02].forEach(x => wd.add(mesh(box(.08, 2.6, .7), wood, V(x, 1.3, 0))));
    const doors = [-1, 1].map(sx => { const h2 = new THREE.Group(); h2.position.set(sx * 1, 0, .33); wd.add(h2);
      h2.add(mesh(box(1, 2.45, .06), wood, V(-sx * .5, 1.3, 0))); h2.add(mesh(box(.7, 1.6, .02), dark, V(-sx * .5, 1.4, .04)));
      h2.add(mesh(new THREE.SphereGeometry(.05, 8, 6), mat('#ffca28', { m: .8 }), V(-sx * .9, 1.3, .07))); return h2; });
    cellar.wardrobe = wd; cellar.doors = doors;
    walls.push(cellar.wWall = { x0: CELX - 1.1, x1: CELX + 1.1, z0: -5, z1: -4.35, y0: 0, y1: 2.7 });
    seats.push({ pos: V(CELX, .5, -3.6), ry: Math.PI, kind: 'knock', id: 'wardrobe', obj: wd, radius: 1.4 });
    // המערה מאחורי הארון: מנהרה מתפתלת קצת, סלעים, גבישים זוהרים, והאור הופך לסגול. בסוף: שער אור
    const caveM = mat('#4a3f4f', { r: 1 }), N = 14, L0 = -5, LEN = 40;
    const cx = z => CELX + Math.sin((z - L0) * .12) * .6;
    floorRect(CELX - 4, CELX + 4, L0 - LEN - 2, L0, 0, mat('#3b3340', { r: 1 }));
    // מעטפת חשוכה (קירות ותקרה רציפים), כדי שלא יראו את השמיים מבעד לסלעים
    const shellM = mat('#231d27', { r: 1, side: THREE.DoubleSide });
    [-1, 1].forEach(sd => add(mesh(box(.3, 4.5, LEN + 2), shellM, V(CELX + sd * 3.6, 2.2, L0 - LEN / 2 - 1))));
    add(mesh(box(7.6, .3, LEN + 2), shellM, V(CELX, 3.35, L0 - LEN / 2 - 1)));
    add(mesh(box(7.6, 4.5, .3), shellM, V(CELX, 2.2, L0 - LEN - 2.4)));
    for (let i = 0; i < N; i++){
      const z = L0 - (i + .5) * LEN / N, k = i / (N - 1), c = cx(z);
      [-1, 1].forEach(sd => { const r = 1 + Math.random() * .6, rock = mesh(new THREE.DodecahedronGeometry(r, 0), caveM, V(c + sd * (1.9 + r * .6), r * .6, z), [Math.random(), Math.random(), 0]); add(rock);
        walls.push({ x0: c + sd * 1.75 - (sd > 0 ? 0 : 3), x1: c + sd * 1.75 + (sd > 0 ? 3 : 0), z0: z - LEN / N / 2 - .05, z1: z + LEN / N / 2 + .05, y0: 0, y1: 4 }); });
      add(mesh(box(5.2, .4, LEN / N + .1), caveM, V(c, 2.9 + Math.random() * .3, z)));
      // גבישים: מצהוב (ליד הבית) לסגול וטורקיז (ליד העולם השני)
      const col = new THREE.Color().setHSL(.12 + k * .65, .9, .55);
      for (let j = 0; j < 2; j++){ const sd = j ? 1 : -1, cr = mesh(new THREE.OctahedronGeometry(.18 + Math.random() * .15, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.5 }), V(c + sd * 1.65, .3 + Math.random() * 1.6, z + Math.random()), [Math.random(), Math.random(), Math.random()]); cr.scale.y = 2; add(cr); }
      if (i % 3 === 1){ const L = new THREE.PointLight(col, 5, 7, 1.6); L.position.set(c, 1.8, z); add(L); }
    }
    // טיפות מים ועטלפים (מונפשים בלולאה)
    cellar.drips = Array.from({ length: 6 }, (_, i) => { const d = mesh(new THREE.SphereGeometry(.04, 6, 4), mat('#b3e5fc', { e: '#81d4fa', ei: .6 }), V(cx(L0 - 4 - i * 6) + (i % 2 ? .6 : -.5), 2.7, L0 - 4 - i * 6)); add(d); return { d, y0: 2.7, ph: i * .7 }; });
    cellar.bats = Array.from({ length: 3 }, (_, i) => { const g = new THREE.Group(); add(g); g.add(mesh(new THREE.SphereGeometry(.09, 8, 6), mat('#212121'))); const wl = [-1, 1].map(sd => { const w = mesh(new THREE.CircleGeometry(.18, 3), mat('#263238', { side: THREE.DoubleSide }), V(sd * .14, 0, 0), [Math.PI / 2, 0, 0]); g.add(w); return w; }); return { g, wl, z: L0 - 10 - i * 9, ph: i * 2 }; });
    const endZ = L0 - LEN;
    const portal = new THREE.Group(); portal.position.set(cx(endZ), 0, endZ); add(portal);
    portal.add(mesh(new THREE.TorusGeometry(1.25, .12, 10, 40), mat('#d500f9', { e: '#d500f9', ei: 1.6 }), V(0, 1.35, 0)));
    const disc = mesh(new THREE.CircleGeometry(1.15, 36), new THREE.MeshBasicMaterial({ color: '#b388ff', transparent: true, opacity: .55, side: THREE.DoubleSide })); disc.position.y = 1.35; portal.add(disc);
    { const L = new THREE.PointLight('#e040fb', 10, 10, 1.4); L.position.set(0, 1.5, 1); portal.add(L); }
    walls.push({ x0: CELX - 4, x1: CELX + 4, z0: endZ - 3, z1: endZ - .6, y0: 0, y1: 4 });
    cellar.portal = portal; cellar.disc = disc; cellar.endZ = endZ;
  }

  // ---------- אני ----------
  let avatar = buildAvatar(o.look, { ...o.worn, pet: undefined, bg: undefined }, items); avatar.scale.setScalar(S); add(avatar);
  let U = avatar.userData;
  avatar.position.set(0, 0, 6.6); avatar.rotation.y = Math.PI;
  avatar.traverse(m => { if (m.isMesh) m.castShadow = true; });

  // ---------- מצלמה מאחורי הגב ----------
  const cam = new THREE.PerspectiveCamera(60, W / H, .05, 120);
  const camPos = V(0, 2.2, 9.4), look = V(0, 1, 6);
  function segHits(a, b, w){
    let t0 = 0, t1 = 1;
    for (const [p, q, lo, hi] of [[a.x, b.x, w.x0, w.x1], [a.y, b.y, w.y0, w.y1], [a.z, b.z, w.z0, w.z1]]){
      const d = q - p; if (Math.abs(d) < 1e-6){ if (p < lo || p > hi) return 1; continue; }
      let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return 1;
    }
    return t0;
  }
  const _w = V(0, 0, 0), _h = V(0, 0, 0);
  function placeCam(dt){
    const a = avatar.position, ry = avatar.rotation.y, fl = Math.floor((a.y + .5) / FH) * FH;
    _h.set(a.x, a.y + 1.15, a.z);
    // יושבים/שוכבים: המצלמה עוברת לפנים ומסתכלת על הדמות (מהזווית הכי פתוחה). הולכים: מאחורי הגב
    const clear = () => { let t = 1; for (const w of walls) if (!w.furni) t = Math.min(t, segHits(_h, _w, w)); return t; };
    const top = fl + FH - .3;
    // מבט מלמעלה (כמעט מהתקרה) כשאין מקום למצלמה מאחור / מלפנים
    const overhead = (back = .7) => { const sc = Math.min(1, clear2(back)); _w.set(a.x - Math.sin(ry) * back * sc, top, a.z - Math.cos(ry) * back * sc); };
    const clear2 = back => { _w.set(a.x - Math.sin(ry) * back, top, a.z - Math.cos(ry) * back); return clear(); };
    let lookAt;
    if (sit){
      _h.y = a.y + .7; let best = null;
      for (const off of [0, .7, -.7, 1.3, -1.3, 2, -2, Math.PI]){
        const an = ry + off; _w.set(a.x + Math.sin(an) * 2.3, Math.min(top, a.y + 2), a.z + Math.cos(an) * 2.3); const t = clear();
        if (!best || t > best.t + .05){ best = { t, x: _w.x, y: _w.y, z: _w.z }; } if (t >= 1) break;
      }
      if (best.t * 2.3 < 1.5) overhead(-.4); else { _w.set(best.x, best.y, best.z); if (best.t < 1) _w.lerpVectors(_h, _w, best.t - .06); }
      lookAt = V(a.x, a.y + .5, a.z);
    } else {
      // מאחורי הגב, גבוה ומסתכלים קצת למטה. אין מקום מאחור? מנסים קצת מהצד; ואם צפוף מאוד, מבט מהתקרה
      let best = null;
      for (const off of [0, .45, -.45, .9, -.9]){
        const an = ry + off; _w.set(a.x - Math.sin(an) * 2.5, Math.min(top, a.y + 2.25), a.z - Math.cos(an) * 2.5);
        const d = clear() * 2.5 - Math.abs(off) * .5;
        if (!best || d > best.d){ best = { d, t: clear(), x: _w.x, y: _w.y, z: _w.z }; } if (off === 0 && d >= 2.4) break;
      }
      if (best.t * 2.5 < 1.1) overhead(1.3);
      else { _w.set(best.x, best.y, best.z); if (best.t < 1) _w.lerpVectors(_h, _w, best.t - .06); }
      lookAt = V(a.x + Math.sin(ry) * 1.6, a.y + .55, a.z + Math.cos(ry) * 1.6);
    }
    _w.y = Math.min(_w.y, top);
    camPos.lerp(_w, Math.min(1, dt * 6)); cam.position.copy(camPos);
    look.lerp(lookAt, Math.min(1, dt * 8)); cam.lookAt(look);
    // מסך צר (טלפון לאורך): זווית ראייה רחבה יותר, כדי שהדמות לא תמלא את כל המסך
    const asp = W / H; cam.fov = asp < 1 ? Math.min(88, 2 * Math.atan(Math.tan(31 * Math.PI / 180) / asp) * 180 / Math.PI) : 60;
    // מצלמה צמודה לראש? מסתירים את הדמות כדי שלא תסתיר הכול
    avatar.visible = camPos.distanceTo(_h.set(a.x, a.y + .8, a.z)) > .75;
    cam.aspect = W / H; cam.updateProjectionMatrix();
    sun.target.position.set(a.x, a.y, a.z); sun.position.set(a.x - 6, a.y + 12, a.z + 8);
  }

  // ---------- שליטה ----------
  let keys = new Set(), joy = { x: 0, y: 0 }, vy = 0, sit = null, exited = false;
  const onKey = e => {
    if (host.offsetParent === null || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || !document.getElementById('modal')?.hidden) return;
    const k = e.key.toLowerCase(), map = { arrowup: 'u', arrowdown: 'd', arrowleft: 'l', arrowright: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
    if (map[k]){ e.preventDefault(); if (e.type === 'keydown') keys.add(map[k]); else keys.delete(map[k]); }
    else if (k === ' ' && e.type === 'keydown'){ e.preventDefault(); action(); }
    // Enter ליד הדלפק: לדבר עם הפקידה (כמו Enter ברחוב)
    else if (k === 'enter' && e.type === 'keydown' && !sit && nearSeat()?.kind === 'talk'){ e.preventDefault(); action(); }
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  const onBlur = () => keys.clear(); window.addEventListener('blur', onBlur);
  const uiBlocked = () => ['modal', 'ct-shop', 'ct-qbox', 'ct-tmap'].some(id => { const e = document.getElementById(id); return e && !e.hidden; });
  function input(){
    if (uiBlocked()){ keys.clear(); joy.x = joy.y = 0; return { turn: 0, fwd: 0 }; }
    if (keys.size) return { turn: (keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0), fwd: (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0) };
    return { turn: -joy.x * (Math.abs(joy.x) > .25 ? 1 : 0), fwd: joy.y * (Math.abs(joy.y) > .2 ? 1 : 0) };
  }
  const blocked = (x, z, y) => walls.some(w => x > w.x0 - .28 && x < w.x1 + .28 && z > w.z0 - .28 && z < w.z1 + .28 && w.y1 > y + .2 && w.y0 < y + 1.15);
  function nearSeat(){ const a = avatar.position; let best = null, bd = 9; for (const s of seats){ const d = Math.hypot(s.pos.x - a.x, s.pos.z - a.z), dy = Math.abs(s.pos.y - .5 - a.y); if (dy < 1.2 && d < (s.radius || 1.25) && d < bd){ bd = d; best = s; } } return best; }
  function actionKind(){ if (sit) return 'stand'; const s = nearSeat(); return s ? s.kind : 'jump'; }
  const tvOn = new Map();
  function action(){
    if (sit){ standUp(); return; }
    const s = nearSeat();
    if (!s){ if (vy === 0) vy = 5.2; o.onAct?.('jump'); return; }
    if (s.kind === 'talk'){ o.onTalk?.(open => { if (open && cellar.door && !cellar.door.visible){ cellar.door.visible = true; seats.push({ pos: V(HW - .9, .5, 1.9), ry: Math.PI / 2, kind: 'cellar', id: 'cellar', obj: cellar.door, radius: 1.2 }); } }); return; }
    if (s.kind === 'cellar'){ avatar.position.set(CELX + 3, 0, 3.2); avatar.rotation.set(0, Math.PI, 0); camPos.set(CELX + 3, 2.2, 5.2); o.onAct?.('elevator'); o.onCellar?.(true); return; }
    if (s.kind === 'knock'){
      if (cellar.open) return;
      const now = performance.now(); cellar.knocks = cellar.knocks.filter(k => now - k < 2500); cellar.knocks.push(now); o.onAct?.('knock');
      cellar.wardrobe.position.x = CELX + .04; setTimeout(() => { if (cellar.wardrobe) cellar.wardrobe.position.x = CELX; }, 90);
      if (cellar.knocks.length >= 3){ cellar.open = now; walls.splice(walls.indexOf(cellar.wWall), 1); seats.splice(seats.indexOf(s), 1); o.onWardrobe?.(); }
      return; }
    if (s.kind === 'part'){ o.onPart?.(s.id, ok => { if (ok){ s.obj.visible = false; seats.splice(seats.indexOf(s), 1); } }); return; }
    if (s.kind === 'elevator'){
      if (s.id === 'cellar-up'){ avatar.position.set(HW - 1.4, 0, 1.9); avatar.rotation.set(0, -Math.PI / 2, 0); camPos.set(HW - 3.4, 2.2, 1.9); o.onAct?.('elevator'); o.onCellar?.(false); return; }
      if (s.id === 'back'){ avatar.position.set(2.6, 0, -5.2); avatar.rotation.set(0, 0, 0); camPos.set(2.6, 2.2, -7.4); o.onAct?.('elevator'); o.onLab?.(false); return; }
      o.onElevator?.(ok => { if (ok){ avatar.position.set(LABX - 4.6, 0, 0); avatar.rotation.set(0, Math.PI / 2, 0); camPos.set(LABX - 7, 2, 0); o.onAct?.('elevator'); o.onLab?.(true); } }); return; }
    if (s.kind === 'chest'){ o.onChest?.(ok => { if (ok && mapChest && !mapChest.open){ mapChest.open = true; mapChest.scroll.visible = true; mapChest.t0 = performance.now(); } }); return; }
    if (s.kind === 'tv'){
      // מסך זוהר מול הטלוויזיה, בצבעים מתחלפים
      let scr = s.obj.userData.screen;
      if (!scr){ const bb = new THREE.Box3().setFromObject(s.obj), sz = bb.getSize(V(0, 0, 0)), c = bb.getCenter(V(0, 0, 0)), w = Math.max(sz.x, sz.z) * .78;
        scr = new THREE.Mesh(new THREE.PlaneGeometry(w, sz.y * .42), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#40c4ff', emissiveIntensity: 1.2 }));
        const n = V(Math.sin(s.ry), 0, Math.cos(s.ry)); scr.position.set(c.x, bb.max.y - sz.y * .32, c.z).add(n.multiplyScalar(Math.min(sz.x, sz.z) / 2 + .02)); scr.rotation.y = s.ry; scr.visible = false; add(scr); s.obj.userData.screen = scr; }
      scr.visible = !scr.visible; tvOn.set(s.obj, scr.visible); o.onAct?.('tv'); return; }
    if (s.kind === 'lamp'){ const L = s.obj.userData.light || (s.obj.userData.light = add(new THREE.PointLight('#ffd180', 0, 5, 1.5))); L.position.set(s.pos.x, s.pos.y + 1.6, s.pos.z); L.intensity = L.intensity ? 0 : 6; o.onAct?.('lamp'); return; }
    if (s.kind === 'play' && s.id === 'piano'){ const notes = [262, 294, 330, 349, 392, 440, 494, 523]; o.onNote?.(notes[Math.floor(Math.random() * notes.length)]); }
    sit = { s, back: avatar.position.clone(), ry: avatar.rotation.y };
    avatar.position.set(s.pos.x, s.pos.y - HIP + (s.kind === 'sleep' ? .05 : 0), s.pos.z); avatar.rotation.set(s.kind === 'sleep' ? -Math.PI / 2 : 0, s.ry, 0, 'YXZ');
    if (s.kind === 'sleep'){ avatar.position.y = s.pos.y + .1; avatar.position.add(V(Math.sin(s.ry), 0, Math.cos(s.ry)).multiplyScalar(-.3)); }
    U.legs.forEach(l => l.rotation.x = s.kind === 'sit' || s.kind === 'play' ? -1.45 : 0); U.arms.forEach(a => a.rotation.x = s.kind === 'play' ? -1.2 : 0);
    o.onAct?.(s.kind);
  }
  function standUp(){ avatar.position.copy(sit.back); avatar.rotation.set(0, sit.ry, 0); U.legs.forEach(l => l.rotation.set(0, 0, 0)); U.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? 1 : -1) * .32; }); sit = null; }

  // ---------- בועות ----------
  const bubbles = [];
  function bubble(who, text, dy = 1.6){
    const { tx, w, h } = bubbleTex(text);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, sizeAttenuation: false })); s.renderOrder = 6; s.center.set(.5, 0); add(s);
    bubbles.push({ s, who, dy, t0: performance.now(), size: [w, h] });
  }
  function stepBubbles(now){
    for (let i = bubbles.length - 1; i >= 0; i--){
      const b = bubbles[i], age = now - b.t0;
      if (age > 3500){ scene.remove(b.s); b.s.material.map.dispose(); b.s.material.dispose(); bubbles.splice(i, 1); continue; }
      const f = .45 / H * 2 * Math.tan(cam.fov * Math.PI / 360) * Math.min(1, .4 + age / 300); b.s.scale.set(b.size[0] * f, b.size[1] * f, 1);
      b.s.position.set(b.who.position.x, b.who.position.y + b.dy, b.who.position.z); b.s.material.opacity = age > 3100 ? (3500 - age) / 400 : 1;
    }
  }

  // ---------- לולאה ----------
  let raf = 0, last = performance.now(), t0 = last, said = { clerk: 0 }, blinkAt = 2;
  const ro = new ResizeObserver(() => { W = host.clientWidth || W; H = host.clientHeight || H; renderer.setSize(W, H, false); }); ro.observe(host);
  function loop(now){
    raf = requestAnimationFrame(loop);
    if (!host.isConnected || host.offsetParent === null) return;
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
    const a = avatar.position, inp = input();
    if (sit){ if (Math.abs(inp.fwd) > .5) standUp(); }
    else {
      avatar.rotation.y += inp.turn * 2.4 * dt;
      const sp = inp.fwd * (inp.fwd > 0 ? 3.4 : 2) * dt, fx = Math.sin(avatar.rotation.y), fz = Math.cos(avatar.rotation.y);
      const nx = a.x + fx * sp, nz = a.z + fz * sp;
      if (!blocked(nx, a.z, a.y)) a.x = nx;
      if (!blocked(a.x, nz, a.y)) a.z = nz;
      // יוצאים מהדלת בלובי חזרה לעיר
      if (!exited && a.y < .5 && a.z > HW - .25 && Math.abs(a.x) < 1.1){ exited = true; o.onExit?.(); }
      a.z = Math.min(a.z, HW - .2);
      // גובה: מדרגות וקומות, קפיצה וכובד
      const fl = a.x > LABX - 10 ? 0 : floorAt(a.x, a.z, a.y);
      // סוף המערה: נכנסים לשער האור, ועוברים לעולם השני
      if (cellar.portal && !cellar.done && a.z < cellar.endZ + .9){ cellar.done = true; o.onSecret?.(); }
      if (vy !== 0 || a.y > fl + .02){ vy -= 18 * dt; a.y += vy * dt; if (a.y <= fl){ a.y = fl; vy = 0; } const ceil = Math.floor((fl + .2) / FH) * FH + FH - 1.25; if (a.y > ceil){ a.y = ceil; vy = Math.min(vy, 0); } }
      else a.y = fl;
      const mv = Math.abs(inp.fwd) > .05 || Math.abs(inp.turn) > .05;
      U.legs.forEach((l, i) => l.rotation.x = mv ? Math.sin(t * 11 + i * Math.PI) * .7 * Math.sign(inp.fwd || 1) : l.rotation.x * .8);
      U.arms.forEach((r, i) => { r.rotation.x = mv ? Math.sin(t * 11 + i * Math.PI) * .55 : r.rotation.x * .8; r.rotation.z = (i ? 1 : -1) * .3; });
      U.body.position.y = mv ? Math.abs(Math.sin(t * 11)) * .045 : Math.sin(t * 2.2) * .02;
    }
    if (t > blinkAt){ const k2 = (t - blinkAt) / .14; U.eyes.scale.y = k2 < 1 ? 1 - Math.sin(k2 * Math.PI) * .9 : 1; if (k2 >= 1) blinkAt = t + 2 + Math.random() * 3; }
    // הפקידה והשכנים מנפנפים כשמתקרבים
    const cu = clerk.userData, dc = Math.hypot(a.x - clerk.position.x, a.z - clerk.position.z);
    cu.arms[1].rotation.z = dc < 4 && a.y < 1 ? 2.5 + Math.sin(t * 9) * .3 : .32; if (dc < 4 && a.y < 1 && now - said.clerk > 12000){ said.clerk = now; bubble(clerk, ['👋 ברוכים הבאים!', '😊 שלום! המדרגות שם, בצד', '🏢 יש דירות בקומות למעלה'][Math.floor(Math.random() * 3)], 1.7); }
    neighbors.forEach((nb, i) => { const d = Math.hypot(a.x - nb.position.x, a.z - nb.position.z), close = d < 3.5 && Math.abs(a.y - nb.position.y) < 1; nb.userData.arms[1].rotation.z = close ? 2.4 + Math.sin(t * 8) * .3 : .32;
      if (close && now - (said['n' + i] || 0) > 12000){ said['n' + i] = now; bubble(nb, ['😃 היי שכן!', '🍪 רוצה עוגייה?', '🎶 אני אוהב את הבניין הזה'][Math.floor(Math.random() * 3)], 1.7); } });
    // השעון בלובי זז
    mh.rotation.z = -t * .5; hh.rotation.z = -t * .04;
    // טלוויזיות דולקות מהבהבות בצבעים
    for (const [obj, on] of tvOn) if (on) obj.userData.screen.material.emissive.setHSL((t * .15) % 1, .85, .5);
    if (mapChest?.t0){ const k = Math.min(1, (now - mapChest.t0) / 900); mapChest.lid.rotation.x = -1.8 * k; mapChest.scroll.position.y = .55 + k * .5; mapChest.scroll.rotation.y = t * 2; if (k >= 1 && now - mapChest.t0 > 2500){ mapChest.scroll.visible = false; mapChest.t0 = 0; } }
    if (cellar.wardrobe){
      if (cellar.open){ const k = Math.min(1, (now - cellar.open) / 900); cellar.doors.forEach((d, i) => d.rotation.y = (i ? -1 : 1) * 1.9 * k); cellar.wardrobe.children.forEach(c => { if (c.userData.back) c.visible = k < .5; }); }
      cellar.bulb.rotation.z = Math.sin(t * 1.3) * .12;
      cellar.drips.forEach(d => { const k = ((t + d.ph) % 2.2) / 2.2; d.d.position.y = d.y0 - k * k * 2.7; });
      cellar.bats.forEach(b => { b.g.position.set(CELX + Math.sin(t * 1.4 + b.ph) * 1.1, 2.2 + Math.sin(t * 3 + b.ph) * .2, b.z + Math.sin(t * .7 + b.ph) * 2); b.wl.forEach((w, i) => w.rotation.y = (i ? 1 : -1) * Math.sin(t * 22) * .8); });
      cellar.portal.children[0].rotation.z = t; cellar.disc.material.opacity = .45 + Math.sin(t * 4) * .15;
    }
    parts.forEach(p => { if (p.visible){ p.userData.core.rotation.y = t * 2; p.userData.core.position.y = 1 + Math.sin(t * 3) * .12; } });
    stepBubbles(now); placeCam(dt);
    if (now - (loop.hud || 0) > 150){ loop.hud = now; o.onHud?.({ act: actionKind(), floor: Math.floor((a.y + .5) / FH), lab: a.x > LABX - 10 && a.x < CELX - 20, cellar: a.x > CELX - 20 }); }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);

  return {
    setJoy(x, y){ joy.x = x; joy.y = y; },
    action, actionKind,
    dispose(){ window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur); cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); },
    _debug: { LABX, avatar, walls, seats, state: () => ({ x: avatar.position.x, y: avatar.position.y, z: avatar.position.z, ry: avatar.rotation.y, sit: !!sit }), teleport(x, y, z, ry){ avatar.position.set(x, y, z); if (ry !== undefined) avatar.rotation.y = ry; } }
  };
}
