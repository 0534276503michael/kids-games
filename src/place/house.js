// הבית של הילד מבפנים: מסדרון, דלתות לחדרים, מדרגות לקומה השנייה ומרפסת. הרהיטים בכל חדר עומדים בדיוק איפה שהילד סידר אותם.
// מצלמה מאחורי הגב ושליטה "טנק", כמו בבניינים בעיר (src/city/interior.js). הסידור עצמו נעשה במבט מלמעלה (scene.js).
// הדלת הראשית בדרום (z=6.2), המסדרון לאורך z, המדרגות בצפון. חדר = 6x6, והדלת שלו באותה משבצת כמו במצב סידור.
import * as THREE from 'three';
import { buildAvatar, buildPet } from '../avatar3d/build.js';
import { FURNI, YARD, ROOMS, ROOM_N, ROOM_DOOR, mesh, mat } from './models.js';
import { WALLS, FLOORS } from './style.js';
import { parquet, carpet, labelTex, floorMat, tmat } from './textures.js';
import { makeKit } from './kit.js';
import { makeBackCam } from './backcam.js';
import { makePeople } from './people.js';
import { defOf } from './scene.js';

const S = .55, HIP = .72 * S, FH = 3.2;
const HALL = 2.1, OUT = 8.3, END = 6.2;                    // חצי רוחב המסדרון, הקיר החיצוני, קצה הבית (צפון ודרום)
const ST0 = -6.6, ST1 = -10.6, ST2 = -12.5;                // מדרגות: התחלה, משטח ביניים, הקיר האחורי
const DOORW = 1.3, DOORH = 2.25;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);

// איפה כל חדר: המרכז, הקומה והסיבוב. בצד המערבי החדר מסובב חצי סיבוב, כדי שהדלת שלו תפנה למסדרון
export const PLAN = {
  'room-living':  { x: 5.2, z: 3.1, y: 0, ry: 0 },
  'room-kitchen': { x: -5.2, z: 3.1, y: 0, ry: Math.PI },
  'room-kids':    { x: 5.2, z: -3.1, y: 0, ry: 0 },
  'room-bath':    { x: -5.2, z: -3.1, y: 0, ry: Math.PI },
  'room-game':    { x: 5.2, z: 3.1, y: FH, ry: 0 }
};
const DOORZ = ROOM_DOOR.z - ROOM_N / 2 + .5;               // מקום הדלת בתוך החדר
// נקודה בחדר -> נקודה בבית
export function roomToHouse(id, x, z){
  const p = PLAN[id], s = p.ry ? -1 : 1; return { x: p.x + s * x, z: p.z + s * z };
}
// התנוחה של מי שמסדר חדר, כמו שרואים אותה מי שמסתובב בבית
export function poseInHouse(id, pose){
  const q = pose.slice(), w = roomToHouse(id, pose[0], pose[2]); q[0] = w.x; q[1] = pose[1] + PLAN[id].y; q[2] = w.z; q[4] = pose[4] + PLAN[id].ry; return q;
}

// הגובה שעליו עומדים ב-(x,z), למי שנמצא עכשיו בגובה y
export function houseFloorAt(x, z, y){
  if (z < ST0 && Math.abs(x) < HALL){
    if (z < ST1) return FH / 2;
    const k = (ST0 - z) / (ST0 - ST1);
    return x >= 0 ? k * FH / 2 : FH - k * FH / 2;
  }
  return y > FH - .75 ? FH : 0;
}

export function mountHouse(host, o){
  // o: { owner, owned:Set, own, rooms:{id:[{i,x,z,r}]}, styles:{id:{w,f}}, photos:[{name,color,img}], items, look, worn, spawn,
  //      onExit(), onBuy(id), onChat(), onMsg(t), onNote(f), onAct(kind), onHud({act}) }
  const items = o.items || [], has = id => o.owned.has(id), two = has('floor2');
  const canvas = document.createElement('canvas'); canvas.className = 'place-canvas'; host.replaceChildren(canvas);
  let W = host.clientWidth || 360, H = host.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6ff');
  scene.add(new THREE.HemisphereLight('#fffaf0', '#cdb99c', 1.7));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); scene.add(sun); scene.add(sun.target);
  [[0, 2.6, 2], [0, 3.6, -9], ...(two ? [[0, FH + 2.6, 1]] : [])].forEach(([x, y, z]) => { const l = new THREE.PointLight('#ffe9c4', 7, 11, 1.6); l.position.set(x, y, z); scene.add(l); });

  const walls = [], seats = [], anims = [], doors = [];
  const add = (m, parent = scene) => { parent.add(m); return m; };
  const { wallBox, wall, floorRect, ceilingLight, picture, windowOn, sign } = makeKit(add, walls);
  const solid = (x0, x1, z0, z1, y0, y1, furni = false) => walls.push({ x0, x1, z0, z1, y0, y1, furni });
  const ceiling = (x0, x1, z0, z1, y) => { wallBox(x0, x1, z0, z1, y - .2, y, mat('#fafafa', { r: .95 }), false).castShadow = false; };

  // ---------- דלתות ----------
  const price = id => { const it = items.find(i => i.id === id); return it && it.active !== false ? it.price : null; };
  const buySeat = (id, x, y, z, radius) => seats.push({ pos: V(x, y + .5, z), ry: 0, kind: 'buy', id, obj: null, radius });
  const label = (text, bg, fg, w, h, font) => { const p = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: labelTex(text, bg, fg, 384, Math.round(384 * h / w), font) })); p.castShadow = false; return p; };
  const lockText = (id, name) => { const p = o.own ? price(id) : null; return [`🔒 ${name}`, p === null ? '' : `🛒 לקנות: 🪙 ${p}`]; };
  // דלת על ציר. axis 'z' = הדלת בקיר לאורך z. open = לאיזה כיוון נפתחת. בלי מנעול היא נפתחת לבד כשמתקרבים
  function door(axis, x, y, z, { color = '#a9744a', lock = null, open = 1, glass = false } = {}){
    const g = new THREE.Group(); g.position.set(x, y, z); if (axis === 'z') g.rotation.y = Math.PI / 2; add(g);
    const hinge = new THREE.Group(); hinge.position.x = -DOORW / 2; g.add(hinge);
    const m = lock ? mat('#8f7d72', { r: .8 }) : mat(color, { r: .6 });
    hinge.add(mesh(box(DOORW - .04, DOORH - .03, .07), glass ? mat('#b3e5fc', { t: .45, r: .05 }) : m, V(DOORW / 2, DOORH / 2, 0)));
    if (glass) [.05, DOORW - .05].forEach(dx => hinge.add(mesh(box(.09, DOORH - .03, .09), mat('#fafafa'), V(dx, DOORH / 2, 0))));
    else [.62, 1.62].forEach(dy => hinge.add(mesh(box(DOORW * .68, .78, .09), lock ? mat('#7d6c62', { r: .85 }) : mat('#' + new THREE.Color(color).multiplyScalar(.88).getHexString(), { r: .65 }), V(DOORW / 2, dy, 0))));
    [-1, 1].forEach(s => hinge.add(mesh(new THREE.SphereGeometry(.055, 12, 8), mat('#ffca28', { m: .7, r: .3 }), V(DOORW - .16, 1.02, s * .09))));
    if (lock){
      if (axis === 'z') solid(x - .1, x + .1, z - DOORW / 2, z + DOORW / 2, y, y + DOORH); else solid(x - DOORW / 2, x + DOORW / 2, z - .1, z + .1, y, y + DOORH);
      g.traverse(n => { n.userData.buy = lock; });
    } else doors.push({ hinge, x, y, z, k: 0, open });
    return g;
  }
  // שלט "🔒 ... לקנות" על דלת נעולה, פונה ל-(nx,nz)
  function lockSign(id, name, x, y, z, nx, nz){
    const [t1, t2] = lockText(id, name), ry = Math.atan2(nx, nz);
    [[t1, 1.62, '#263238', '#ffffff', .34, 62], ...(t2 ? [[t2, 1.25, '#ffca28', '#3e2723', .3, 50]] : [])].forEach(([t, dy, bg, fg, h, f]) => {
      const p = label(t, bg, fg, 1.12, h, f); p.position.set(x + nx * .13, y + dy, z + nz * .13); p.rotation.y = ry; p.userData.buy = id; add(p); });
  }

  // ---------- קירות ורצפות ----------
  const hallM = mat('#fbf1e2', { r: .92 }), outM = mat('#ffe0b2', { r: .9 }), wood = tmat(parquet([2, 6], '#c58a55'), { r: .65 });
  const gapOf = id => [roomToHouse(id, -ROOM_N / 2, DOORZ).z, DOORW];
  // רצפת הבית ורצפת המסדרון
  wallBox(-OUT, OUT, ST2, END, -.3, 0, mat('#bcaaa4'), false);
  floorRect(-HALL, HALL, ST0, END, 0, wood);
  // קומת קרקע: המסדרון, הקירות החיצוניים, והקיר בין שני החדרים בכל צד
  wall('z', HALL, -END, END, 0, FH, hallM, [gapOf('room-living'), gapOf('room-kids')]);
  wall('z', -HALL, -END, END, 0, FH, hallM, [gapOf('room-kitchen'), gapOf('room-bath')]);
  wall('x', END, -OUT, OUT, 0, FH, hallM, [[0, DOORW]]);
  [1, -1].forEach(s => { const a = s > 0 ? HALL : -OUT, b = s > 0 ? OUT : -HALL; wall('z', s * OUT, -END, END, 0, FH, outM); wall('x', 0, a, b, 0, FH, outM); wall('x', -END, a, b, 0, FH, outM); });
  ceiling(-OUT, OUT, ST0, END, FH); solid(-OUT, OUT, ST0, END, FH - .2, FH);
  // חדר המדרגות: גבוה כמו שתי קומות
  const wellM = mat('#dcedf7', { r: .92 });
  wall('z', HALL, ST2, -END, 0, FH * 2, wellM); wall('z', -HALL, ST2, -END, 0, FH * 2, wellM); wall('x', ST2, -HALL, HALL, 0, FH * 2, wellM);
  ceiling(-HALL, HALL, ST2, two ? ST0 : ST0 + .1, FH * 2);
  // קומה שנייה: מסדרון עליון, חדר המשחקים והמרפסת. בלי קומה שנייה: הפתח למעלה סגור
  if (two){
    floorRect(-HALL, HALL, ST0, END, FH, wood);
    wall('z', -HALL, -END, END, FH, FH * 2, hallM); wall('z', HALL, -END, END, FH, FH * 2, hallM, [gapOf('room-game')]);
    wall('x', END, -HALL, OUT, FH, FH * 2, hallM, [[0, DOORW]]);
    wall('x', 0, HALL, OUT, FH, FH * 2, outM); wall('z', OUT, 0, END, FH, FH * 2, outM);
    ceiling(-HALL, OUT, ST0, END, FH * 2);
  } else wall('x', ST0, -HALL, HALL, FH, FH * 2, wellM);

  // ---------- מדרגות: מהלך ימני עולה צפונה, משטח, ומהלך שמאלי חוזר דרומה לקומה השנייה ----------
  {
    const step = tmat(parquet([1, 1], '#b9804c'), { r: .7 }), riser = mat('#fff8ee', { r: .8 }), rail = mat('#8d5a33', { r: .45 }), n = 10, rise = FH / 2 / n, run = (ST0 - ST1) / n, w = HALL - .1;
    for (let i = 0; i < n; i++) for (const [x, y, z] of [[1.05, rise * (i + 1), ST0 - run * (i + .5)], [-1.05, FH / 2 + rise * (i + 1), ST1 + run * (i + .5)]]){
      add(mesh(box(w, .05, run + .04), step, V(x, y - .01, z))); add(mesh(box(w, rise + .12, run), riser, V(x, y - rise / 2 - .08, z)));
    }
    add(mesh(box(HALL * 2, .2, ST1 - ST2), step, V(0, FH / 2 - .1, (ST1 + ST2) / 2)));
    // המחיצה באמצע, ומתחת למהלך השני: קיר עם שלט של הבית
    wallBox(-.05, .05, ST1, ST0, 0, FH / 2 + .1, mat('#fff8ee', { r: .8 }));
    solid(-.05, .05, ST1, ST0, FH / 2, FH + 1.2);
    wallBox(-HALL, 0, ST0 - .1, ST0, 0, FH - .25, hallM);
    const bar = (x, z0, y0, z1, y1) => { const m = mesh(cyl(.04, .04, Math.hypot(z1 - z0, y1 - y0), 8), rail, V(x, (y0 + y1) / 2, (z0 + z1) / 2)); m.rotation.x = Math.atan2(z1 - z0, y1 - y0); add(m); };
    bar(0, ST0, .95, ST1, FH / 2 + .95); bar(0, ST1, FH / 2 + .95, ST0, FH + .95);
    for (let i = 0; i < 9; i++){ const k = i / 8, z = ST0 + (ST1 - ST0) * k, a = k * FH / 2, b = FH - a; add(mesh(cyl(.02, .02, b - a + .95, 6), riser, V(0, (a + b + .95) / 2, z))); }
    windowOn(0, FH / 2 + 1.55, ST2 + .1, 0, 1, 2.2, 1.4, true, '#90caf9');
    plant(1.65, FH / 2, ST2 + .5, .9); ceilingLight(0, -9.5, FH * 2 - .2);
    const nm = label(`🏠 הבית של ${o.owner}`, '#6d4c41', '#fff8e1', 1.75, .5, 46); nm.position.set(-1.05, 1.75, ST0 + .03); add(nm);
    if (two){
      // מעקה מעל המדרגות בקומה השנייה
      solid(0, HALL, ST0 - .1, ST0 + .05, FH, FH + 1.2); add(mesh(box(HALL, .07, .08), rail, V(HALL / 2, FH + 1, ST0)));
      for (let i = 0; i < 8; i++) add(mesh(cyl(.025, .025, 1, 6), riser, V(.15 + i * .26, FH + .5, ST0)));
    } else {
      // חבל אדום ושלט: עוד אין קומה שנייה
      solid(0, HALL, ST0, ST0 + .15, 0, 1.4);
      [.15, HALL - .2].forEach(x => { add(mesh(cyl(.05, .06, 1, 12), mat('#ffca28', { m: .7, r: .3 }), V(x, .5, ST0 + .1))); add(mesh(new THREE.SphereGeometry(.09, 14, 10), mat('#ffca28', { m: .7, r: .3 }), V(x, 1.04, ST0 + .1))); });
      const c = new THREE.CatmullRomCurve3([V(.15, .92, ST0 + .1), V(1.02, .62, ST0 + .1), V(HALL - .2, .92, ST0 + .1)]);
      const rope = mesh(new THREE.TubeGeometry(c, 20, .05, 8), mat('#c62828', { r: .9 })); rope.userData.buy = 'floor2'; add(rope);
      lockSign('floor2', 'קומה שנייה', 1.05, .1, ST0, 0, 1); buySeat('floor2', 1.05, 0, ST0 + .7, 1.3);
    }
  }
  function plant(x, y, z, sc = 1){ const g = FURNI.plant.build(); g.position.set(x, y, z); g.scale.setScalar(sc); add(g); solid(x - .22, x + .22, z - .22, z + .22, y, y + .8, true); }

  // ---------- חדרים ----------
  const tvs = [];
  let tvCanvas = null, tvTex = null;
  function tvScreen(){
    if (!tvTex){ tvCanvas = document.createElement('canvas'); tvCanvas.width = 160; tvCanvas.height = 88; tvTex = new THREE.CanvasTexture(tvCanvas); tvTex.colorSpace = THREE.SRGBColorSpace; }
    return new THREE.MeshBasicMaterial({ map: tvTex });
  }
  // סרט מצויר קטן בטלוויזיה: שמש, גבעות וכלב שרץ
  function drawTv(t){
    const x = tvCanvas.getContext('2d'); x.fillStyle = '#81d4fa'; x.fillRect(0, 0, 160, 88); x.fillStyle = '#ffeb3b'; x.beginPath(); x.arc(130, 18, 11 + Math.sin(t * 3), 0, 7); x.fill();
    x.fillStyle = '#66bb6a'; for (let i = -1; i < 4; i++){ x.beginPath(); x.arc(i * 60 - (t * 40) % 60 + 30, 96, 42, 0, 7); x.fill(); }
    x.fillStyle = '#43a047'; x.fillRect(0, 70, 160, 18); x.font = '34px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center';
    x.fillText('🐕', 62, 74 - Math.abs(Math.sin(t * 9)) * 9); x.fillText('🦋', 112 + Math.sin(t * 2) * 12, 44 + Math.sin(t * 5) * 8); tvTex.needsUpdate = true;
  }
  function room(id){
    const p = PLAN[id], N = ROOM_N, st = o.styles[id], g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.ry; add(g);
    const fl = mesh(new THREE.PlaneGeometry(N, N), floorMat(FLOORS[st.f])); fl.rotation.x = -Math.PI / 2; fl.position.y = .006; fl.castShadow = false; g.add(fl);
    // צבע הקירות מבפנים: שכבה דקה, עם פתח לדלת
    const wm = mat(WALLS[st.w][1], { r: .92 }), h = FH - .35, E = N / 2 - .015, skin = (sx, sy, sz, x, y, z) => { const b = mesh(box(sx, sy, sz), wm, V(x, y, z)); b.castShadow = false; g.add(b); };
    skin(N, h, .02, 0, .15 + h / 2, -E); skin(N, h, .02, 0, .15 + h / 2, E); skin(.02, h, N, E, .15 + h / 2, 0);
    const d0 = DOORZ - DOORW / 2 - .1, d1 = DOORZ + DOORW / 2 + .1;
    skin(.02, h, d0 + N / 2, -E, .15 + h / 2, (d0 - N / 2) / 2); skin(.02, h, N / 2 - d1, -E, .15 + h / 2, (d1 + N / 2) / 2); skin(.02, FH - .2 - DOORH - .12, d1 - d0, -E, (FH - .2 + DOORH + .12) / 2, DOORZ);
    const w = roomToHouse(id, E, -.4), s = p.x > 0 ? -1 : 1; windowOn(w.x - s * .04, p.y + 1.65, w.z, s, 0, 1.8, 1.25, true, ['#ffcc80', '#90caf9', '#a5d6a7', '#f48fb1'][Object.keys(PLAN).indexOf(id) % 4]);
    ceilingLight(p.x, p.z, p.y + FH - .2);
    // הרהיטים, במקום שבו הילד סידר אותם
    const objs = (o.rooms[id] || []).map(q => {
      const def = defOf('room', q.i, items), f = def.build(), r = q.r || 0, dw = r % 2 ? def.d : def.w, dd = r % 2 ? def.w : def.d;
      f.position.set(q.x - N / 2 + dw / 2, 0, q.z - N / 2 + dd / 2); f.rotation.y = -r * Math.PI / 2; g.add(f); return { q, def, f, dw, dd };
    });
    g.updateMatrixWorld(true);
    for (const { q, def, f, dw, dd } of objs){
      const c = f.getWorldPosition(V(0, 0, 0)), ry = p.ry + f.rotation.y, u = f.userData;
      // רהיט ישן שעומד ממש בדלת לא חוסם את הכניסה
      const inDoor = q.x <= ROOM_DOOR.x && q.z <= ROOM_DOOR.z && q.z + dd > ROOM_DOOR.z;
      if (!def.walk && !inDoor) solid(c.x - dw / 2 + .12, c.x + dw / 2 - .12, c.z - dd / 2 + .12, c.z + dd / 2 - .12, p.y, p.y + .95, true);
      const seat = (pos, kind, radius) => { const st2 = { pos, ry: ry + (u.face || 0), kind, id: q.i, obj: f, radius }; seats.push(st2); f.traverse(n => { n.userData.seat3d = st2; }); return st2; };
      if (def.use && u.seat) seat(f.localToWorld(u.seat.clone()), def.use, def.use === 'sleep' || def.use === 'bathe' ? 1.8 : 1.4);
      if (q.i === 'tv'){
        const scr = mesh(new THREE.PlaneGeometry(1.2, .66), mat('#0b0f14', { r: .2 }), V(0, .9, -.1)); scr.castShadow = false; f.add(scr);
        const tv = { scr, on: false }; tvs.push(tv); seat(f.localToWorld(V(0, .5, 1)), 'tv', 1.5).tv = tv;
      } else if (q.i === 'floorlamp'){
        const L = new THREE.PointLight('#ffd180', 0, 6, 1.4); L.position.set(0, 1.5, 0); f.add(L); seat(c.clone().add(V(0, .5, 0)), 'lamp', 1.4).light = L;
      }
      if (u.anim) anims.push(t => u.anim(t, sit?.s.obj === f, 0));
    }
  }
  for (const id of Object.keys(PLAN)){
    const p = PLAN[id]; if (p.y && !two) continue;
    const d = roomToHouse(id, -ROOM_N / 2, DOORZ), s = p.x > 0 ? 1 : -1, x = s * HALL, name = ROOMS[id].name;
    if (has(id)){ room(id); door('z', x, p.y, d.z, { open: s > 0 ? -1 : 1 }); sign(`${ROOMS[id].icon} ${name}`, x, p.y + 2.6, d.z, -s, 0, 1.15, .32, '#6d4c41', '#fff8e1'); }
    else { door('z', x, p.y, d.z, { lock: id }); lockSign(id, name, x, p.y, d.z, -s, 0); buySeat(id, x - s * .7, p.y, d.z, 1.25); }
  }

  // ---------- המסדרון ----------
  door('x', 0, 0, END, { color: '#c0392b', open: 1 });
  solid(-DOORW / 2, DOORW / 2, END, END + .1, 0, DOORH);      // המצלמה לא יוצאת מהדלת, ויוצאים כשנוגעים בה
  sign('🌳 לחצר', 0, 2.6, END, 0, -1, 1.15, .32, '#2e7d32');
  seats.push({ pos: V(0, .5, END - .5), ry: 0, kind: 'exit', id: 'exit', obj: null, radius: .9 });
  const runner = (x0, x1, z0, z1, y, c) => { const m = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), tmat(carpet([1, 5], c), { r: 1 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y + .015, (z0 + z1) / 2); m.castShadow = false; add(m); };
  runner(-.75, .75, -5.6, 4.6, 0, '#8e3b46');
  add(mesh(box(1.2, .03, .7), mat('#6d4c41', { r: 1 }), V(0, .015, 5.6)));
  [-4.5, -.5, 3.5].forEach(z => ceilingLight(0, z, FH - .2));
  {
    // מתלה מעילים וספסל לנעליים ליד הכניסה
    const rack = new THREE.Group(); rack.position.set(-HALL + .12, 0, 5); rack.rotation.y = Math.PI / 2; add(rack);
    rack.add(mesh(box(1.5, .12, .05), mat('#8d5a33'), V(0, 1.6, 0))); ['#e53935', '#1e88e5', '#fdd835'].forEach((c, i) => { rack.add(mesh(box(.3, .62, .12), mat(c, { r: 1 }), V(-.5 + i * .5, 1.22, .1))); rack.add(mesh(cyl(.09, .13, .12, 12), mat(c, { r: 1 }), V(-.5 + i * .5, 1.56, .1))); });
    rack.add(mesh(box(1.5, .07, .4), mat('#b07a4a'), V(0, .42, .22))); [-.65, .65].forEach(x => rack.add(mesh(box(.07, .4, .36), mat('#8d5a33'), V(x, .2, .22))));
    [['#ef5350', -.4], ['#42a5f5', .15]].forEach(([c, x]) => [0, .16].forEach(dx => rack.add(mesh(box(.12, .1, .26), mat(c), V(x + dx, .06, .22)))));
    solid(-HALL, -HALL + .55, 4.2, 5.8, 0, .9, true);
    // שידה עם פרחים וקערת מפתחות
    const cab = new THREE.Group(); cab.position.set(HALL - .3, 0, 1.9); cab.rotation.y = -Math.PI / 2; add(cab);
    cab.add(mesh(box(1.4, .75, .38), mat('#fafafa', { r: .6 }), V(0, .4, 0))); cab.add(mesh(box(1.5, .05, .44), mat('#b07a4a'), V(0, .8, 0))); [-.35, .35].forEach(x => cab.add(mesh(new THREE.SphereGeometry(.035, 8, 6), mat('#ffca28', { m: .7 }), V(x, .5, .21))));
    cab.add(mesh(cyl(.07, .1, .24, 14), mat('#4fc3f7', { r: .3 }), V(-.4, .94, 0))); ['#f06292', '#ffd54f', '#ba68c8'].forEach((c, i) => { cab.add(mesh(cyl(.01, .01, .25, 5), mat('#43a047'), V(-.45 + i * .06, 1.14, 0))); cab.add(mesh(new THREE.SphereGeometry(.06, 10, 8), mat(c), V(-.48 + i * .09, 1.27 + (i % 2) * .05, 0))); });
    solid(HALL - .55, HALL, 1.15, 2.65, 0, .85, true);
    plant(-1.75, 0, -5.9, 1); plant(1.75, 0, -3.4, 1);
  }
  // תמונות של כל האחים על קירות המסדרון, משני הצדדים
  const SPOTS = [[1, .3], [-1, -.55], [1, 1.35], [-1, -1.5], [1, 2.4], [-1, -2.45], [1, 3.4], [-1, .35], [-1, 3.1], [1, -3.2], [-1, -3.35], [1, -4.3], [1, -5.4]];
  (o.photos || []).slice(0, SPOTS.length).forEach((k, i) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 300; const x = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const draw = img => {
      const gr = x.createRadialGradient(128, 110, 20, 128, 130, 190); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, k.color || '#90caf9'); x.fillStyle = gr; x.fillRect(0, 0, 256, 300);
      if (img) x.drawImage(img, 8, 4, 240, 240);
      x.fillStyle = k.color || '#607d8b'; x.fillRect(0, 246, 256, 54); x.fillStyle = '#fff'; x.strokeStyle = '#0008'; x.lineWidth = 5; x.font = 'bold 36px Rubik, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.strokeText(k.name, 128, 274, 240); x.fillText(k.name, 128, 274, 240); tx.needsUpdate = true;
    };
    draw(null); if (k.img){ const im = new Image(); im.onload = () => draw(im); im.src = k.img; }
    const [s, z] = SPOTS[i]; picture(s * (HALL - .12), 1.72, z, -s, 0, .72, .84, tx);
  });

  // ---------- קומה שנייה ומרפסת ----------
  if (two){
    runner(-.75, .75, -5.4, 5.2, FH, '#3f6e8c');
    [-4, 0, 4].forEach(z => ceilingLight(0, z, FH * 2 - .2));
    [-4, 0, 3.6].forEach(z => windowOn(-HALL + .1, FH + 1.6, z, 1, 0, 1.6, 1.3, true, '#fff59d'));
    windowOn(HALL - .1, FH + 1.6, -4.2, -1, 0, 1.6, 1.3, true, '#fff59d'); picture(HALL - .12, FH + 1.7, -1.6, -1, 0, 1.1, .8); picture(HALL - .12, FH + 1.7, 1.4, -1, 0, 1.1, .8);
    // פינת קריאה
    const shelf = FURNI.bookshelf.build(); shelf.position.set(HALL - .5, FH, 1.4); shelf.rotation.y = -Math.PI / 2; shelf.scale.setScalar(.8); add(shelf); solid(HALL - .6, HALL, .8, 2, FH, FH + 1.4, true);
    const bag = FURNI.beanbag.build(); bag.position.set(HALL - .6, FH, -2.9); bag.rotation.y = -Math.PI / 2; add(bag); solid(HALL - 1, HALL - .2, -3.3, -2.5, FH, FH + .5, true);
    seats.push({ pos: V(HALL - .6, FH + .45, -2.9), ry: -Math.PI / 2, kind: 'sit', id: 'beanbag', obj: bag, radius: 1.3 });
    plant(-1.7, FH, -5.9, 1.1);
    if (has('balcony')){
      door('x', 0, FH, END, { glass: true, open: -1 }); sign('🪟 מרפסת', 0, FH + 2.6, END, 0, -1, 1.15, .32, '#0277bd');
      const Z1 = END + 3.2, X = 3; wallBox(-X, X, END, Z1, FH - .25, FH, mat('#d7ccc8', { r: .9 }), false);
      const white = mat('#fafafa', { r: .5 }), rail = (x0, x1, z0, z1) => { solid(x0 - .05, x1 + .05, z0 - .05, z1 + .05, FH, FH + 1.2, true); add(mesh(box(x1 - x0 + .1, .08, z1 - z0 + .1), white, V((x0 + x1) / 2, FH + 1, (z0 + z1) / 2)));
        const n = Math.round(Math.max(x1 - x0, z1 - z0) / .3); for (let i = 0; i <= n; i++) add(mesh(cyl(.03, .03, 1, 6), white, V(x0 + (x1 - x0) * i / n, FH + .5, z0 + (z1 - z0) * i / n))); };
      rail(-X, X, Z1, Z1); rail(-X, -X, END + .1, Z1); rail(X, X, END + .1, Z1);
      [-1.9, 1.9].forEach(x => { const ch = FURNI.chair.build(); ch.position.set(x, FH, END + 1.5); add(ch); solid(x - .3, x + .3, END + 1.2, END + 1.8, FH, FH + .6, true); seats.push({ pos: V(x, FH + .5, END + 1.55), ry: 0, kind: 'sit', id: 'chair', obj: ch, radius: 1.2 }); });
      plant(-2.6, FH, END + .5, 1); plant(2.6, FH, END + .5, 1);
      // הנוף: דשא, שמש ועצים
      const grass = mesh(new THREE.CircleGeometry(60, 40), mat('#86cf5c', { r: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -.32; grass.castShadow = false; add(grass);
      [[-7, 14, 1.3], [-3, 18, 1.6], [3.5, 15, 1.4], [8, 19, 1.8], [-12, 20, 1.7], [13, 14, 1.4]].forEach(([x, z, k]) => { const tr = YARD.tree.build(); tr.position.set(x, -.3, z); tr.scale.setScalar(k); add(tr); });
    } else { door('x', 0, FH, END, { lock: 'balcony' }); lockSign('balcony', 'מרפסת', 0, FH, END, 0, -1); buySeat('balcony', 0, FH, END - .7, 1.3); }
  }

  // ---------- הדמות והחיה ----------
  const avatar = buildAvatar(o.look, { ...o.worn, pet: undefined, bg: undefined }, items); avatar.scale.setScalar(S); add(avatar);
  const U = avatar.userData;
  avatar.position.set(0, 0, 3.6); avatar.rotation.y = Math.PI;
  if (o.spawn === 'floor2' && two){ avatar.position.set(-1, FH, ST0 + 1); avatar.rotation.y = 0; }
  else if (o.spawn === 'balcony' && two){ avatar.position.set(0, FH, END - 1.4); avatar.rotation.y = 0; }
  else if (PLAN[o.spawn] && has(o.spawn) && (!PLAN[o.spawn].y || two)){ const p = PLAN[o.spawn], q = roomToHouse(o.spawn, -2.35, DOORZ); avatar.position.set(q.x, p.y, q.z); avatar.rotation.y = p.ry + Math.PI / 2; }
  let pet = null; const trail = [];      // החיה הולכת בדיוק במסלול שלי, וכך עוברת בדלתות ובמדרגות
  if (o.worn?.pet){ pet = buildPet(o.worn.pet, items); pet.scale.setScalar(.5); pet.position.copy(avatar.position); add(pet); }

  // ---------- מצלמה ----------
  const cam = new THREE.PerspectiveCamera(60, W / H, .05, 120), a0 = avatar.position, r0 = avatar.rotation.y;
  const backCam = makeBackCam({ cam, walls, FH, topAt: p => p.z < ST0 ? FH * 2 - .5 : undefined, from: V(a0.x - Math.sin(r0) * .8, a0.y + 2.2, a0.z - Math.cos(r0) * .8), at: V(a0.x + Math.sin(r0), a0.y + .8, a0.z + Math.cos(r0)) });
  const people = makePeople({ scene, avatar, items, cam, height: () => H });

  // ---------- שליטה ----------
  const keys = new Set(), joy = { x: 0, y: 0 }; let vy = 0, sit = null, exited = false;
  const modalOpen = () => !document.getElementById('modal')?.hidden;
  const onKey = e => {
    if (host.offsetParent === null || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || modalOpen()) return;
    const k = e.key.toLowerCase(), map = { arrowup: 'u', arrowdown: 'd', arrowleft: 'l', arrowright: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
    if (map[k]){ e.preventDefault(); if (e.type === 'keydown') keys.add(map[k]); else keys.delete(map[k]); }
    else if (k === ' ' && e.type === 'keydown'){ e.preventDefault(); if (!e.repeat) action(); }
    else if (k === 'enter' && e.type === 'keydown'){ e.preventDefault(); o.onChat?.(); }
  };
  const onBlur = () => keys.clear();
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); window.addEventListener('blur', onBlur);
  function input(){
    if (modalOpen()){ keys.clear(); joy.x = joy.y = 0; return { turn: 0, fwd: 0 }; }
    if (keys.size) return { turn: (keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0), fwd: (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0) };
    return { turn: Math.abs(joy.x) > .25 ? -joy.x : 0, fwd: Math.abs(joy.y) > .2 ? joy.y : 0 };
  }
  const inside = (w, x, z, pad) => x > w.x0 - pad && x < w.x1 + pad && z > w.z0 - pad && z < w.z1 + pad;
  // מי שכבר עומד בתוך רהיט (למשל אחרי שסידרו מחדש) יכול לצאת ממנו
  const blocked = (x, z, y) => walls.some(w => inside(w, x, z, .28) && w.y1 > y + .2 && w.y0 < y + 1.15 && !(w.furni && inside(w, avatar.position.x, avatar.position.z, .27)));
  function nearSeat(){
    const a = avatar.position; let best = null, bd = 9;
    for (const s of seats){ const d = Math.hypot(s.pos.x - a.x, s.pos.z - a.z); if (Math.abs(s.pos.y - .5 - a.y) < 1.2 && d < s.radius && d < bd && sameRoom(s.pos, a)){ bd = d; best = s; } }
    return best;
  }
  function roomAt(p){ for (const id of Object.keys(PLAN)){ const q = PLAN[id]; if (Math.abs(p.x - q.x) < 3.1 && Math.abs(p.z - q.z) < 3.1 && (p.y > FH - .75) === !!q.y) return id; } return null; }
  const sameRoom = (p, a) => roomAt(p) === roomAt(a);      // לא משתמשים ברהיט דרך הקיר
  const actionKind = () => sit ? 'stand' : nearSeat()?.kind || 'jump';
  function action(){
    if (sit) return standUp();
    const s = nearSeat();
    if (!s){ if (vy === 0) vy = 5.2; o.onAct?.('jump'); return; }
    use(s);
  }
  function use(s){
    if (s.kind === 'exit') return leave();
    if (s.kind === 'buy'){ keys.clear(); o.onBuy?.(s.id); return; }
    if (s.kind === 'tv'){ s.tv.on = !s.tv.on; s.tv.scr.material = s.tv.on ? tvScreen() : mat('#0b0f14', { r: .2 }); o.onAct?.('tv'); return; }
    if (s.kind === 'lamp'){ s.light.intensity = s.light.intensity ? 0 : 9; o.onAct?.('lamp'); return; }
    sit = { s, back: avatar.position.clone(), ry: avatar.rotation.y, note: 0, noteAt: 0 }; vy = 0;
    const lie = s.kind === 'sleep';
    avatar.position.set(s.pos.x, s.pos.y - (lie ? -.05 : HIP) - (s.kind === 'bathe' ? .12 : 0), s.pos.z); avatar.rotation.set(lie ? -Math.PI / 2 : 0, s.ry, 0, 'YXZ');
    U.legs.forEach(l => l.rotation.x = lie ? 0 : -1.45); U.body.position.y = 0;
    o.onAct?.(s.kind);
  }
  function standUp(){
    avatar.position.copy(sit.back); avatar.rotation.set(0, sit.ry, 0); U.eyes.scale.y = 1;
    U.legs.forEach(l => l.rotation.set(0, 0, 0)); U.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? 1 : -1) * .32; }); sit = null;
  }
  function leave(){ if (exited) return; exited = true; o.onExit?.(); }
  const TUNE = [262, 262, 392, 392, 440, 440, 392, 0, 349, 349, 330, 330, 294, 294, 262, 0];
  function runSit(now, t){
    const k = sit.s.kind;
    U.arms.forEach((a, i) => { a.rotation.x = k === 'play' ? -1.1 + Math.sin(t * 9 + i * 2) * .25 : 0; a.rotation.z = (i ? 1 : -1) * (k === 'bathe' ? 1.2 + Math.sin(t * 3) * .3 : .32); });
    if (k === 'sleep') U.eyes.scale.y = .12;
    if (sit.s.id === 'piano' && now > sit.noteAt){ sit.noteAt = now + 380; const f = TUNE[sit.note++ % TUNE.length]; if (f) o.onNote?.(f); }
  }
  // לחיצה על המסך: דלת נעולה = לקנות, רהיט קרוב = להשתמש בו
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || modalOpen()) return; down = null;
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(scene.children.filter(c => c !== avatar && c !== pet && !c.isSprite), true)[0]; if (!h) return;
    const u = h.object.userData;
    if (u.buy){ o.onBuy?.(u.buy); return; }
    if (sit){ standUp(); return; }
    if (u.seat3d && Math.hypot(u.seat3d.pos.x - avatar.position.x, u.seat3d.pos.z - avatar.position.z) < 3.5) use(u.seat3d);
  });

  // ---------- לולאה ----------
  let raf = 0, last = performance.now(), t0 = last, blinkAt = 2, hudAt = 0, tvAt = 0;
  const ro = new ResizeObserver(() => { W = host.clientWidth || W; H = host.clientHeight || H; renderer.setSize(W, H, false); }); ro.observe(host);
  function loop(now){
    raf = requestAnimationFrame(loop);
    if (!host.isConnected || host.offsetParent === null) return;
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
    const a = avatar.position, inp = input();
    if (sit){ if (Math.abs(inp.fwd) > .5) standUp(); else runSit(now, t); }
    else {
      avatar.rotation.y += inp.turn * 2.4 * dt;
      const sp = inp.fwd * (inp.fwd > 0 ? 3.2 : 2) * dt, nx = a.x + Math.sin(avatar.rotation.y) * sp, nz = a.z + Math.cos(avatar.rotation.y) * sp;
      if (!blocked(nx, a.z, a.y)) a.x = nx;
      if (!blocked(a.x, nz, a.y)) a.z = nz;
      if (a.y < .8 && a.z > END - .4 && Math.abs(a.x) < .7) leave();              // יוצאים מהדלת הראשית לחצר
      if (a.y < FH - .75) a.z = Math.min(a.z, END - .1);
      const fl = houseFloorAt(a.x, a.z, a.y);
      if (vy !== 0){ vy -= 18 * dt; a.y += vy * dt; if (a.y <= fl){ a.y = fl; vy = 0; } } else a.y = fl;
      const mv = Math.abs(inp.fwd) > .05 || Math.abs(inp.turn) > .05;
      U.legs.forEach((l, i) => l.rotation.x = mv ? Math.sin(t * 11 + i * Math.PI) * .7 * Math.sign(inp.fwd || 1) : l.rotation.x * .8);
      U.arms.forEach((r, i) => { r.rotation.x = mv ? Math.sin(t * 11 + i * Math.PI) * .55 : r.rotation.x * .8; r.rotation.z = (i ? 1 : -1) * .3; });
      U.body.position.y = mv ? Math.abs(Math.sin(t * 11)) * .045 : Math.sin(t * 2.2) * .02;
    }
    if (sit?.s.kind !== 'sleep' && t > blinkAt){ const k = (t - blinkAt) / .14; U.eyes.scale.y = k < 1 ? 1 - Math.sin(k * Math.PI) * .9 : 1; if (k >= 1) blinkAt = t + 2 + Math.random() * 3; }
    if (pet){
      const lt = trail[trail.length - 1]; if (!sit && vy === 0 && (!lt || lt.distanceTo(a) > .15)) trail.push(a.clone());
      while (trail.length > 7) trail.shift();
      const d = trail[0].clone().sub(pet.position), dist = d.length(), hop = pet.userData.hop || 0; d.y += hop;
      if (dist > .2 && trail.length > 1){ pet.position.y -= hop; d.normalize(); pet.position.addScaledVector(d, Math.min(dist, 3.4 * dt)); pet.rotation.y = Math.atan2(d.x, d.z); pet.userData.hop = Math.abs(Math.sin(t * 10)) * .07; pet.position.y += pet.userData.hop; }
    }
    // דלתות נפתחות לבד כשמישהו קרוב
    for (const d of doors){
      const near = p => Math.abs(p.y - d.y) < 1 && Math.hypot(p.x - d.x, p.z - d.z) < 1.55; let want = near(a); for (const ot of people.others.values()) want ||= near(ot.root.position);
      d.k += ((want ? 1 : 0) - d.k) * Math.min(1, dt * 6); d.hinge.rotation.y = d.open * d.k * 1.65;
    }
    if (now - tvAt > 90 && tvs.some(v => v.on)){ tvAt = now; drawTv(t); }
    anims.forEach(f => f(t)); people.step(now);
    backCam.place(dt, avatar, sit, W / H);
    sun.target.position.copy(a); sun.position.set(a.x - 4, a.y + 14, a.z + 5);
    if (now - hudAt > 150){ hudAt = now; o.onHud?.({ act: actionKind() }); }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);

  return {
    setMode(){}, selected: () => null, add: () => false, rotate(){}, remove(){}, setStyle(){},
    room: () => roomAt(avatar.position),
    setJoy(x, y){ joy.x = x; joy.y = y; }, action,
    getPose: people.getPose, updateOther: people.updateOther, removeOther: people.removeOther, othersCount: () => people.others.size,
    say: (kid, text) => people.say(kid || 'me', text), hasOther: k => people.others.has(k),
    dispose(){ window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur); cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); },
    _debug: { avatar, seats, walls, tvs, blocked, info: () => renderer.info.render, sit: () => sit?.s.id || null, act: actionKind, teleport(x, y, z, ry){ avatar.position.set(x, y, z); if (ry !== undefined) avatar.rotation.y = ry; } }
  };
}
