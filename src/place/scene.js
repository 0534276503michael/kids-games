// מנוע העולם האישי: חצר (14x14 משבצות) או חדר בבית (6x6).
// מצב משחק: לוחצים על הקרקע והדמות הולכת, לוחצים על מתקן והדמות משחקת בו, החיה הולכת אחריה.
// מצב סידור: גוררים פריטים על המשבצות, מסובבים ומחזירים למחסן.
import * as THREE from 'three';
import { buildAvatar, buildPet } from '../avatar3d/build.js';
import { nameTag, bubbleTex } from './sprites.js';
import { buildCar } from '../city/models.js';
import { YARD, FURNI, HOUSE, ROOM_N, buildHouse, buildPlot, buildRoom, mesh, mat } from './models.js';

const S = .55;           // גודל הדמות בעולם
const HIP = .72 * S;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function defOf(area, id, items){
  const d = (area === 'yard' ? YARD : FURNI)[id];
  if (d) return d;
  const it = items.find(i => i.id === id);
  // פריט בלי מודל: מדבקה של האימוג׳י
  return { w: 1, d: 1, build(){
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(it?.icon || '⭐', 64, 70);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); s.scale.set(1, 1, 1); s.position.y = .55;
    const g = new THREE.Group(); g.add(s); return g; } };
}
const dims = (def, r) => r % 2 ? [def.d, def.w] : [def.w, def.d];

// שלט עם טקסט
function signTex(text, sub, blue, tint){
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = tint ? '#fff3e0' : blue ? '#e3f2fd' : '#fff8e1'; x.fillRect(0, 0, 512, 160); x.strokeStyle = tint || (blue ? '#1565c0' : '#8d5a33'); x.lineWidth = 14; x.strokeRect(7, 7, 498, 146);
  x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#4e342e';
  x.font = 'bold 54px Rubik, Arial, sans-serif'; x.fillText(text, 256, sub ? 76 : 96);
  if (sub){ x.font = 'bold 38px Rubik, Arial, sans-serif'; x.fillStyle = '#8d5a33'; x.fillText(sub, 256, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildGate(g){
  if (g.type === 'house') return buildHouseGate(g);
  if (g.type === 'drive') return buildDrive(g);
  const N = 14, grp = new THREE.Group(), wood = mat('#a1714a', { r: .8 }), dark = mat('#6d4c41');
  // הגשר: מהגדר ועד הגדה שמעבר לנהר
  const len = 3.2, F = N / 2 + .3;
  const along = g.dir.clone(), across = V(-along.z, 0, along.x);
  const base = V(0, 0, 0);
  if (g.side === 'right' || g.side === 'left') base.set(along.x * (F + len / 2), 0, g.t - N / 2 + .5);
  else base.set(g.t - N / 2 + .5, 0, along.z * (F + len / 2));
  const yaw = Math.atan2(along.x, along.z);
  const b = new THREE.Group(); b.position.copy(base); b.rotation.y = yaw; grp.add(b);
  for (let i = 0; i < 9; i++) b.add(mesh(new THREE.BoxGeometry(1.1, .1, .3), wood, V(0, .05 + Math.sin(i / 8 * Math.PI) * .25, -len / 2 + .2 + i * .35)));
  [-.6, .6].forEach(x => { b.add(mesh(new THREE.BoxGeometry(.07, .07, len), dark, V(x, .65, 0))); for (let i = 0; i < 4; i++) b.add(mesh(new THREE.BoxGeometry(.08, .6, .08), dark, V(x, .3 + Math.sin((i + .5) / 4 * Math.PI) * .2, -len / 2 + .4 + i * .8))); });
  // השער והשלט בקצה הגשר
  const gate = new THREE.Group(); gate.position.set(0, 0, len / 2 + .35); b.add(gate);
  const post = g.tint ? mat(g.tint, { r: .5 }) : g.friends ? mat('#1e88e5', { r: .5 }) : dark;
  [-.7, .7].forEach(x => gate.add(mesh(new THREE.BoxGeometry(.2, 2.3, .2), post, V(x, 1.15, 0))));
  gate.add(mesh(new THREE.BoxGeometry(1.8, .2, .25), post, V(0, 2.3, 0)));
  if (g.friends) gate.add(mesh(new THREE.SphereGeometry(.28, 16, 12), mat('#42a5f5', { r: .3 }), V(0, 2.55, 0)));
  // שלט שתמיד פונה למצלמה, כדי שאפשר לקרוא אותו מכל כיוון
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(g.label, g.sub, g.friends, g.tint), depthTest: true })); sign.scale.set(3.4, 1.06, 1); sign.position.set(0, 3.2, 0); gate.add(sign);
  const doors = [-1, 1].map(s => { const piv = new THREE.Group(); piv.position.set(s * .6, 0, 0); gate.add(piv);
    piv.add(mesh(new THREE.BoxGeometry(.58, 1.3, .06), mat(g.locked ? '#c62828' : '#2e7d32', { r: .7 }), V(-s * .29, .8, 0)));
    piv.add(mesh(new THREE.BoxGeometry(.6, .06, .08), dark, V(-s * .29, 1.2, 0))); return { piv, s }; });
  grp.userData = { gateKid: g.kid, doors, open: 0 };
  grp.traverse(m => { m.userData.gateKid = g.kid; });
  g.obj = grp; g.far = base.clone().add(along.clone().multiplyScalar(len / 2 + 1.0)); g.near = V(tileW14(g.inner.x), 0, tileW14(g.inner.z));
  return grp;
}
const tileW14 = t => t - 7 + .5;
// מקום על הקו שיוצא מהשער: s = מרחק מהמרכז החוצה, w = הזזה לצד
function gatePoint(g, s, w = 0){
  const N = 14, c = g.t - N / 2 + .5;
  return g.side === 'right' || g.side === 'left' ? V(g.dir.x * s, 0, c + w) : V(c + w, 0, g.dir.z * s);
}
// בכפר הביקורים: בית קטן מחוץ לגדר, הדלת פונה לכיכר
function buildHouseGate(g){
  const F = 14 / 2 + .3, grp = new THREE.Group(), col = new THREE.Color(g.color || '#90caf9').lerp(new THREE.Color('#ffffff'), .35);
  const h = new THREE.Group(); h.position.copy(gatePoint(g, F + 2.4)); h.rotation.y = Math.atan2(-g.dir.x, -g.dir.z); grp.add(h);
  h.add(mesh(new THREE.BoxGeometry(2.6, 1.9, 2.2), mat('#' + col.getHexString(), { r: .8 }), V(0, .95, 0)));
  const roof = mesh(new THREE.ConeGeometry(2.1, 1.3, 4), mat(g.color || '#e57373', { r: .6 }), V(0, 2.55, 0)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, .85); h.add(roof);
  h.add(mesh(new THREE.BoxGeometry(.7, 1.15, .08), mat(g.locked ? '#c62828' : '#6d4c41'), V(0, .58, 1.12)));
  [-.85, .85].forEach(x => h.add(mesh(new THREE.BoxGeometry(.5, .45, .06), mat('#b3e5fc', { r: .1 }), V(x, 1.2, 1.12))));
  h.add(mesh(new THREE.BoxGeometry(.25, .7, .25), mat('#8d6e63'), V(.7, 2.6, -.3)));
  const path = mesh(new THREE.PlaneGeometry(.9, 1.6), mat('#e0c9a6', { r: 1 })); path.rotation.x = -Math.PI / 2; path.position.copy(gatePoint(g, F + .55)); path.position.y = .01; path.castShadow = false; grp.add(path);
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(g.label, g.sub, false, g.color), depthTest: true })); sign.scale.set(3, .94, 1); sign.position.copy(gatePoint(g, F + 2.4)); sign.position.y = 3.9; grp.add(sign);
  grp.userData = { gateKid: g.kid, doors: [], open: 0 };
  grp.traverse(m => { m.userData.gateKid = g.kid; });
  g.obj = grp; g.far = gatePoint(g, F + 1.05); g.near = V(tileW14(g.inner.x), 0, tileW14(g.inner.z));
  return grp;
}
// היציאה לעיר: חניה מרוצפת עם הרכב, וכביש שעובר מעל הנהר. בלי שלט: הילדים מגלים לבד
function buildDrive(g){
  const F = 14 / 2 + .3, grp = new THREE.Group(), asph = mat('#5d6168', { r: .95 }), line = mat('#eceff1', { r: .8 }), rail = mat('#b0bec5', { r: .5 });
  const along = g.side === 'right' || g.side === 'left';
  const slab = (s0, s1, w0, w1, m, y = -.12, hgt = .28) => {
    const a = gatePoint(g, s0, w0), b = gatePoint(g, s1, w1), x = mesh(new THREE.BoxGeometry(Math.abs(b.x - a.x) || .01, hgt, Math.abs(b.z - a.z) || .01), m);
    x.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2); x.castShadow = false; grp.add(x); return x;
  };
  slab(F - .1, F + 3.4, -3.9, 1.1, mat('#cfd3d6', { r: .95 }));          // החניה
  slab(F + 3.4, F + 14, -1, 1, asph);                                     // הכביש
  for (let s = F + 4; s < F + 14; s += 1.4) slab(s, s + .7, -.04, .04, line, .03, .02);
  [-1.05, 1.05].forEach(w => slab(F + 3.6, F + 6.4, w - .04, w + .04, rail, .35, .12));
  [-1.6, -2.8].forEach(w => slab(F + .4, F + 3.1, w - .03, w + .03, line, .03, .02));
  const car = buildCar(g.car?.type || 'sedan', g.car?.color || '#1e88e5');
  car.position.copy(gatePoint(g, F + 1.9, -2.2)); car.rotation.y = Math.atan2(g.dir.x, g.dir.z);
  car.traverse(m => { m.userData.gateKid = '@city-car'; }); grp.add(car);
  grp.userData = { gateKid: g.kid, doors: [], open: 0, car };
  grp.traverse(m => { if (!m.userData.gateKid) m.userData.gateKid = g.kid; });
  g.obj = grp; g.far = gatePoint(g, F + 11); g.near = V(tileW14(g.inner.x), 0, tileW14(g.inner.z)); g.carPos = car.position.clone();
  return grp;
}

export function mountPlace(host, o){
  // o: { area, owned:Set, placed:[{i,x,z,r}], items, look, worn, editable, onChange, onEnter, onMsg }
  const area = o.area, yardLike = area === 'yard' || area === 'hub', N = yardLike ? 14 : ROOM_N, items = o.items || [];
  const canvas = document.createElement('canvas'); canvas.className = 'place-canvas'; host.replaceChildren(canvas);
  let W = host.clientWidth || 360, H = host.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(yardLike ? '#9fd8ff' : '#2a2346');
  scene.add(new THREE.HemisphereLight('#ffffff', yardLike ? '#6a8f3a' : '#6d5a8a', 1.5));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.3); sun.position.set(-6, 12, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -N, right: N, top: N, bottom: -N, near: 1, far: 40 }); scene.add(sun);

  // ---------- קרקע ----------
  const tileW = t => t - N / 2 + .5;                 // מרכז משבצת בעולם
  const toTile = v => Math.floor(v + N / 2);
  // שערים לעולמות של האחים: בכל צד של החצר, עם גשר מעל הנהר
  const SLOTS = [['right', 7], ['bottom', 9], ['left', 9], ['top', 10], ['bottom', 5], ['right', 11]];
  // משבצות תפוסות בהתחלה (בית ופריטים): שער שנופל על משבצת תפוסה זז לפנויה הקרובה באותו צד
  const busy0 = new Set();
  if (area === 'yard') for (let x = HOUSE.x; x < HOUSE.x + HOUSE.w; x++) for (let z = HOUSE.z; z <= HOUSE.z + HOUSE.d; z++) busy0.add(x + ',' + z);
  (o.placed || []).forEach(p => { const def = defOf(area, p.i, items); if (def.walk) return; const [w, d] = dims(def, p.r || 0); for (let x = p.x; x < p.x + w; x++) for (let z = p.z; z < p.z + d; z++) busy0.add(x + ',' + z); });
  const innerOf = (side, t) => ({ right: { x: N - 1, z: t }, left: { x: 0, z: t }, bottom: { x: t, z: N - 1 }, top: { x: t, z: 0 } }[side]);
  const gates = yardLike ? (o.gates || []).slice(0, 14).map((g, i) => {
    let [side, t] = g.side ? [g.side, g.t] : SLOTS[i % SLOTS.length];
    if (area === 'yard') for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]){ const tt = t + d, n = innerOf(side, tt); if (tt >= 1 && tt <= N - 2 && !busy0.has(n.x + ',' + n.z)){ t = tt; break; } }
    const inner = { right: { x: N - 1, z: t }, left: { x: 0, z: t }, bottom: { x: t, z: N - 1 }, top: { x: t, z: 0 } }[side];
    const dir = { right: V(1, 0, 0), left: V(-1, 0, 0), bottom: V(0, 0, 1), top: V(0, 0, -1) }[side];
    return { ...g, side, t, inner, dir };
  }) : [];
  const gateTile = new Set(gates.map(g => g.inner.x + ',' + g.inner.z));
  const RIVER = [N / 2 + .9, N / 2 + 2.9];     // הנהר מסביב לחצר
  if (yardLike){
    scene.background = new THREE.Color('#9fd8ff');
    const water = mesh(new THREE.PlaneGeometry(N + 60, N + 60), mat('#4fb3e8', { r: .25, m: .1 })); water.rotation.x = -Math.PI / 2; water.position.y = -.25; water.receiveShadow = true; water.castShadow = false; scene.add(water);
    const island = mesh(new THREE.BoxGeometry(N + 1.8, .5, N + 1.8), mat('#7cc855', { r: 1 })); island.position.y = -.25; scene.add(island);
    // הגדה שמעבר לנהר: מסגרת של דשא
    const o2 = RIVER[1], far = N / 2 + 26;
    // בכפר הביקורים: דשא מסביב, והנהר רק מימין (שם הגשר הביתה)
    if (area === 'hub'){ const gr = mesh(new THREE.BoxGeometry(o2 + RIVER[0], .5, o2 * 2), mat('#86cf5c', { r: 1 })); gr.position.set((RIVER[0] - o2) / 2, -.26, 0); gr.castShadow = false; scene.add(gr); }
    [[0, -(o2 + far) / 2, far * 2, far - o2], [0, (o2 + far) / 2, far * 2, far - o2], [-(o2 + far) / 2, 0, far - o2, o2 * 2], [(o2 + far) / 2, 0, far - o2, o2 * 2]].forEach(([x, z, a, b]) => {
      const g = mesh(new THREE.BoxGeometry(a, .5, b), mat('#86cf5c', { r: 1 })); g.position.set(x, -.25, z); scene.add(g);
    });
    // משבצות דמקה עדינות
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if ((x + z) % 2){
      const t = mesh(new THREE.PlaneGeometry(1, 1), mat('#74bd4f', { r: 1 })); t.rotation.x = -Math.PI / 2; t.position.set(tileW(x), .002, tileW(z)); t.castShadow = false; scene.add(t);
    }
    // שביל מהדלת (בכפר: שבילים בצורת פלוס ומזרקה באמצע)
    if (area === 'hub'){
      for (let i = 0; i < N; i++) [[i, 6], [i, 7], [6, i], [7, i]].forEach(([x, z]) => { const p = mesh(new THREE.PlaneGeometry(.95, .95), mat('#e0c9a6', { r: 1 })); p.rotation.x = -Math.PI / 2; p.position.set(tileW(x), .004, tileW(z)); p.castShadow = false; scene.add(p); });
      const f = YARD.fountain.build(); f.scale.setScalar(1.3); f.position.set(0, 0, 0); scene.add(f);
      [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]].forEach(([x, z]) => { const t = YARD.tree.build(); t.position.set(x, 0, z); scene.add(t); });
    } else for (let z = HOUSE.d; z < N; z++){ const p = mesh(new THREE.PlaneGeometry(.9, .9), mat('#e0c9a6', { r: 1 })); p.rotation.x = -Math.PI / 2; p.position.set(tileW(2), .004, tileW(z)); p.castShadow = false; scene.add(p); }
    // גדר, עם פתח מול כל שער
    const fence = mat('#fafafa', { r: .7 }), F = N / 2 + .3;
    const gap = (side, i) => gates.some(g => g.side === side && g.t === i);
    for (let i = 0; i < N; i++){
      [['top', i - N / 2 + .5, -F, true], ['bottom', i - N / 2 + .5, F, true], ['left', -F, i - N / 2 + .5, false], ['right', F, i - N / 2 + .5, false]].forEach(([side, x, z, horiz]) => {
        if (gap(side, i)) return;
        [.25, .5].forEach(y => scene.add(mesh(new THREE.BoxGeometry(horiz ? 1.02 : .06, .08, horiz ? .06 : 1.02), fence, V(x, y, z))));
      });
    }
    for (let i = 0; i <= N; i++) [[i - N / 2, -F], [i - N / 2, F], [-F, i - N / 2], [F, i - N / 2]].forEach(([x, z]) => scene.add(mesh(new THREE.BoxGeometry(.12, .7, .12), fence, V(x, .35, z))));
    // עצים מעבר לנהר
    if (area === 'yard') [[-12, -6], [-12, 3], [12, -5], [12, 6], [-5, -12], [6, -12], [-12, 11], [11, 12], [0, 13], [-9, 13]].forEach(([x, z], i) => {
      const t = YARD.tree.build(); t.position.set(x, 0, z); t.scale.setScalar(1.3 + (i % 3) * .2); scene.add(t);
    });
    gates.forEach(g => scene.add(buildGate(g)));
  } else {
    scene.add(buildRoom(area));
  }

  // ---------- הבית ----------
  let house = null;
  const houseTiles = new Set();
  if (area === 'yard'){
    for (let x = HOUSE.x; x < HOUSE.x + HOUSE.w; x++) for (let z = HOUSE.z; z < HOUSE.z + HOUSE.d; z++) houseTiles.add(x + ',' + z);
    house = o.owned.has('house') ? buildHouse(o.owned) : buildPlot();
    house.position.set(tileW(HOUSE.x) + (HOUSE.w - 1) / 2, 0, tileW(HOUSE.z) + (HOUSE.d - 1) / 2);
    house.userData.isHouse = true; scene.add(house);
  }
  const DOOR = { x: HOUSE.x + Math.floor(HOUSE.w / 2), z: HOUSE.z + HOUSE.d };

  // ---------- פריטים ----------
  let placed = (o.placed || []).map(p => ({ ...p }));
  const objs = new Map();   // i -> {g, def, p}
  const center = (p, def) => { const [w, d] = dims(def, p.r || 0); return V(tileW(p.x) + (w - 1) / 2, 0, tileW(p.z) + (d - 1) / 2); };
  function addObj(p){
    const def = defOf(area, p.i, items), g = def.build();
    g.position.copy(center(p, def)); g.rotation.y = -(p.r || 0) * Math.PI / 2;
    g.traverse(m => { m.userData.itemId = p.i; });
    scene.add(g); objs.set(p.i, { g, def, p });
  }
  placed.forEach(addObj);
  function occupied(skip){
    const s = new Set(houseTiles);
    for (const p of placed){ if (p.i === skip) continue; const def = defOf(area, p.i, items); if (def.walk) continue;
      const [w, d] = dims(def, p.r || 0); for (let x = p.x; x < p.x + w; x++) for (let z = p.z; z < p.z + d; z++) s.add(x + ',' + z); }
    return s;
  }
  function fits(p, skip){
    const def = defOf(area, p.i, items), [w, d] = dims(def, p.r || 0), occ = occupied(skip);
    if (p.x < 0 || p.z < 0 || p.x + w > N || p.z + d > N) return false;
    for (let x = p.x; x < p.x + w; x++) for (let z = p.z; z < p.z + d; z++){
      if (area === 'yard' && x === DOOR.x && z === DOOR.z) return false;   // לא חוסמים את הדלת
      if (gateTile.has(x + ',' + z)) return false;                             // וגם לא את השערים
      if (!def.walk && occ.has(x + ',' + z)) return false;
      if (def.walk){ for (const q of placed) if (q.i !== skip && defOf(area, q.i, items).walk){ const [qw, qd] = dims(defOf(area, q.i, items), q.r || 0); if (x >= q.x && x < q.x + qw && z >= q.z && z < q.z + qd) return false; } if (houseTiles.has(x + ',' + z)) return false; }
    }
    return true;
  }

  // ---------- הדמות והחיה ----------
  const avatar = buildAvatar(o.look, { ...o.worn, pet: undefined, bg: undefined }, items);
  avatar.scale.setScalar(S); scene.add(avatar);
  const start = area === 'yard' ? { x: DOOR.x, z: DOOR.z + 1 } : area === 'hub' ? { x: 7, z: 9 } : { x: 1, z: N - 1 };
  avatar.position.set(tileW(start.x), 0, tileW(start.z));
  const arrive = gates.find(g => g.kid === o.spawnGate);
  if (arrive){ avatar.position.copy(arrive.far); }
  let pet = null;
  if (o.worn?.pet){ pet = buildPet(o.worn.pet, items); pet.scale.setScalar(.5); pet.position.copy(avatar.position).add(V(.8, 0, .4)); scene.add(pet); }
  const U = avatar.userData;

  // ---------- מצלמה ----------
  const cam = new THREE.PerspectiveCamera(yardLike ? 42 : 40, W / H, .1, 200);
  const target = V(0, 0, yardLike ? .5 : 0);
  // מתחילים ליד הדמות
  let zoom = 1;
  const camOff = yardLike ? V(0, 13.5, 12.5) : V(4.2, 7.5, 8.6);
  const fitZoom = () => { zoom = Math.min(Math.max(zoom, .45), yardLike ? 2.1 : 1.8); };
  // מסך צר (טלפון): מתרחקים כדי שכל החצר תיכנס ברוחב
  if (W / H < 1) zoom = yardLike ? 1.05 : Math.min(1.6, .95 / (W / H));   // בטלפון: קרוב לדמות, והמצלמה הולכת איתה
  function placeCam(){ fitZoom(); cam.position.copy(target).add(camOff.clone().multiplyScalar(zoom)); cam.lookAt(target); cam.aspect = W / H; cam.updateProjectionMatrix(); }
  placeCam();

  // ---------- מצב ----------
  let mode = 'play', sel = null, drag = null, state = 'idle', path = [], use = null, msgT = 0, follow = yardLike;
  const marker = mesh(new THREE.RingGeometry(.3, .42, 32), mat('#ffffff', { t: .8, side: THREE.DoubleSide })); marker.rotation.x = -Math.PI / 2; marker.visible = false; marker.castShadow = false; scene.add(marker);
  const plate = mesh(new THREE.PlaneGeometry(1, 1), mat('#00e676', { t: .35, side: THREE.DoubleSide })); plate.rotation.x = -Math.PI / 2; plate.position.y = .01; plate.visible = false; plate.castShadow = false; scene.add(plate);
  const gridLines = new THREE.GridHelper(N, N, '#ffffff', '#ffffff'); gridLines.material.transparent = true; gridLines.material.opacity = .35; gridLines.position.y = .01; gridLines.visible = false; scene.add(gridLines);
  function showPlate(p, ok){
    if (!p){ plate.visible = false; return; }
    const def = defOf(area, p.i, items), [w, d] = dims(def, p.r || 0), c = center(p, def);
    plate.visible = true; plate.scale.set(w, d, 1); plate.position.set(c.x, .015, c.z);
    plate.material = mat(ok ? '#00e676' : '#ff1744', { t: .4, side: THREE.DoubleSide });
  }

  // ---------- מסלול (BFS על המשבצות) ----------
  function route(from, to){
    const occ = occupied(null), key = (x, z) => x + ',' + z;
    if (occ.has(key(to.x, to.z))) return null;
    const prev = new Map([[key(from.x, from.z), null]]), q = [from];
    while (q.length){
      const c = q.shift();
      if (c.x === to.x && c.z === to.z){ const out = []; let k = key(c.x, c.z), cur = c; while (cur){ out.unshift(cur); cur = prev.get(key(cur.x, cur.z)); } return out; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
        const n = { x: c.x + dx, z: c.z + dz }, k = key(n.x, n.z);
        if (n.x < 0 || n.z < 0 || n.x >= N || n.z >= N || prev.has(k) || occ.has(k)) continue;
        prev.set(k, c); q.push(n);
      }
    }
    return null;
  }
  const here = () => ({ x: Math.min(N - 1, Math.max(0, toTile(avatar.position.x))), z: Math.min(N - 1, Math.max(0, toTile(avatar.position.z))) });
  function walkTo(t, then){
    let from = here();
    if (occupied(null).has(from.x + ',' + from.z)){ // עומדים בתוך מתקן (למשל אחרי משחק): מתחילים מהמשבצת הפנויה הקרובה
      const free = nearestFree(from); if (free) from = free;
    }
    const r = route(from, t);
    if (!r){ msg('אי אפשר להגיע לשם'); return; }
    stopUse(); path = r.slice(1).map(p => V(tileW(p.x), 0, tileW(p.z))); state = 'walk'; walkThen = then || null; follow = true;
    marker.visible = true; marker.position.set(tileW(t.x), .02, tileW(t.z));
    if (!path.length){ state = 'idle'; marker.visible = false; walkThen?.(); }
  }
  let walkThen = null;
  function nearestFree(t){
    const occ = occupied(null);
    for (let r = 0; r < N; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++){
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = t.x + dx, z = t.z + dz; if (x < 0 || z < 0 || x >= N || z >= N || occ.has(x + ',' + z)) continue;
      if (route(here(), { x, z }) || (x === here().x && z === here().z)) return { x, z };
    }
    return null;
  }
  // משבצת ליד הפריט, מול החזית שלו
  function approach(ob){
    const def = ob.def, p = ob.p, [w, d] = dims(def, p.r || 0), r = (p.r || 0) % 4;
    const cx = p.x + Math.floor((w - 1) / 2), cz = p.z + Math.floor((d - 1) / 2);
    const front = [{ x: cx, z: p.z + d }, { x: p.x + w, z: cz }, { x: cx, z: p.z - 1 }, { x: p.x - 1, z: cz }][r];
    const occ = occupied(null);
    const ok = t => t.x >= 0 && t.z >= 0 && t.x < N && t.z < N && !occ.has(t.x + ',' + t.z);
    if (ok(front)) return front;
    return nearestFree(front);
  }

  // ---------- שליטה ישירה: חיצים במחשב, ג'ויסטיק בטלפון ----------
  const joy = { x: 0, y: 0 }, keys = new Set();
  const onKey = e => {
    if (host.offsetParent === null || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || !document.getElementById('modal')?.hidden) return;
    const k = e.key.toLowerCase();
    const map = { arrowup: 'u', arrowdown: 'd', arrowleft: 'l', arrowright: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
    if (map[k]){ e.preventDefault(); if (e.type === 'keydown') keys.add(map[k]); else keys.delete(map[k]); }
    else if (k === ' ' && e.type === 'keydown' && mode === 'play'){ e.preventDefault(); action(); }
    else if (k === 'enter' && e.type === 'keydown' && mode === 'play'){ e.preventDefault(); o.onChat?.(); }
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  window.addEventListener('blur', () => keys.clear());
  function moveVec(){
    let x = joy.x, y = joy.y;
    if (keys.size){ x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); const l = Math.hypot(x, y); if (l) { x /= l; y /= l; } }
    return { x, y };
  }
  const walkable = (wx, wz, fromTile) => {
    const tx = toTile(wx), tz = toTile(wz);
    if (tx < 0 || tz < 0 || tx >= N || tz >= N) return false;
    if (fromTile && tx === fromTile.x && tz === fromTile.z) return true;   // יוצאים ממשבצת תפוסה
    return !occupied(null).has(tx + ',' + tz);
  };
  function manual(dt, t, v){
    if (state === 'use') stopUse();
    if (state === 'walk'){ path = []; marker.visible = false; walkThen = null; }
    state = 'manual'; follow = true;
    // כיוון לפי המצלמה: למעלה = רחוק מהמצלמה
    const fw = target.clone().sub(cam.position); fw.y = 0; fw.normalize(); const rt = V(-fw.z, 0, fw.x);
    const dir = fw.multiplyScalar(v.y).add(rt.multiplyScalar(v.x)), mag = Math.min(1, dir.length());
    if (mag < .05) return;
    dir.normalize();
    const step = 3 * mag * dt, here0 = { x: toTile(avatar.position.x), z: toTile(avatar.position.z) };
    const lim = N / 2 - .15;
    const nx = Math.max(-lim, Math.min(lim, avatar.position.x + dir.x * step)), nz = Math.max(-lim, Math.min(lim, avatar.position.z + dir.z * step));
    // מחליקים לאורך מכשולים: קודם x ואז z
    if (walkable(nx, avatar.position.z, here0)) avatar.position.x = nx;
    if (walkable(avatar.position.x, nz, here0)) avatar.position.z = nz;
    const ang = Math.atan2(dir.x, dir.z); let da = ang - avatar.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); avatar.rotation.y += da * Math.min(1, dt * 14);
    U.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 12 + i * Math.PI) * .7 * mag);
    U.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 12 + i * Math.PI) * .6 * mag; a.rotation.z = (i ? 1 : -1) * .3; });
    U.body.position.y = Math.abs(Math.sin(t * 12)) * .05 * mag;
    // דוחפים החוצה בשער: חוצים את הגשר. דוחפים לבית מהדלת: נכנסים
    const cur = { x: toTile(avatar.position.x), z: toTile(avatar.position.z) };
    for (const g of gates) if (cur.x === g.inner.x && cur.z === g.inner.z && dir.dot(g.dir) > .7 && Math.abs(avatar.position.x * g.dir.x + avatar.position.z * g.dir.z) > lim - .05){ cross(g, 'out'); return; }
    if (area === 'yard' && cur.x === DOOR.x && cur.z === DOOR.z && dir.z < -.7 && avatar.position.z < tileW(DOOR.z) - .3){ state = 'idle'; o.onEnter?.(); }
    // בחדר: הדלת בקיר השמאלי. הולכים אליה ויוצאים לחצר
    if (!yardLike && cur.x === 0 && cur.z === 4 && dir.x < -.7 && avatar.position.x < tileW(0) - .25){ state = 'idle'; o.onExit?.(); }
  }
  // "לשחק": המתקן הכי קרוב, או הדלת, או שער
  function action(){
    if (state === 'cross' || state === 'wait') return;
    if (state === 'use'){ stopUse(); return; }
    let best = null, bd = 1e9;
    for (const ob of objs.values()){
      if (!ob.def.use) continue;
      const [w, d] = dims(ob.def, ob.p.r || 0), c = center(ob.p, ob.def);
      const dx = Math.max(0, Math.abs(avatar.position.x - c.x) - w / 2), dz = Math.max(0, Math.abs(avatar.position.z - c.z) - d / 2), dist = Math.hypot(dx, dz);
      if (dist < bd){ bd = dist; best = ob; }
    }
    if (best && bd < 1.2){ startUse(best); return; }
    if (area === 'yard' && Math.hypot(avatar.position.x - tileW(DOOR.x), avatar.position.z - tileW(DOOR.z)) < 1.3){ o.onEnter?.(); return; }
    if (!yardLike && Math.hypot(avatar.position.x - tileW(0), avatar.position.z - tileW(4)) < 1.2){ o.onExit?.(); return; }
    for (const g of gates) if (Math.hypot(avatar.position.x - g.near.x, avatar.position.z - g.near.z) < 1.3){ cross(g, 'out'); return; }
    const dg = gates.find(g => g.type === 'drive');
    if (dg && Math.hypot(avatar.position.x - dg.carPos.x, avatar.position.z - dg.carPos.z) < 3.2){ state = 'wait'; Promise.resolve(o.onGate?.('@city-car')).then(ok => { if (!ok) state = 'idle'; }); return; }
    msg('תתקרבו למתקן, לדלת או לשער');
  }

  // ---------- ילדים אחרים שנמצאים כאן עכשיו ----------
  const others = new Map();   // kid -> {root, tag, target, seen}
  function updateOther(k, info, pose){
    let ot = others.get(k);
    if (!ot){
      const root = buildAvatar(info.look, { ...info.worn, pet: undefined, bg: undefined }, items); root.scale.setScalar(S);
      const tag = nameTag(info.name, info.color); scene.add(root); scene.add(tag);
      ot = { root, tag, target: null, seen: 0, name: info.name }; others.set(k, ot);
      root.position.set(pose[0], pose[1], pose[2]);
    }
    if (ot.name !== info.name){ scene.remove(ot.tag); ot.tag = nameTag(info.name, info.color); scene.add(ot.tag); ot.name = info.name; }
    ot.target = pose; ot.seen = performance.now();
  }
  function removeOther(k){ const ot = others.get(k); if (!ot) return; scene.remove(ot.root); scene.remove(ot.tag); others.delete(k); }
  function stepOthers(now){
    for (const [k, ot] of others){
      if (now - ot.seen > 5000){ removeOther(k); continue; }
      const p = ot.target, r = ot.root, u = r.userData; if (!p) continue;
      r.position.x += (p[0] - r.position.x) * .25; r.position.y += (p[1] - r.position.y) * .25; r.position.z += (p[2] - r.position.z) * .25;
      let da = p[4] - r.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
      r.rotation.set(p[3], r.rotation.y + da * .3, p[5], 'YXZ');
      u.legs[0].rotation.x = p[6]; u.legs[1].rotation.x = p[7];
      u.arms[0].rotation.x = p[8]; u.arms[0].rotation.z = p[9]; u.arms[1].rotation.x = p[10]; u.arms[1].rotation.z = p[11];
      u.eyes.scale.y = p[12]; u.body.position.y = p[13];
      ot.tag.position.set(r.position.x, r.position.y + 1.95, r.position.z);
      const tf = .55 / H * 2 * Math.tan(cam.fov * Math.PI / 360); ot.tag.scale.set(256 * tf, 64 * tf, 1);
    }
  }
  // ---------- בועות דיבור (כמו בקומיקס) ----------
  const bubbles = new Map();   // kid ('me' לדמות שלי) -> {s, t0, dur}
  function say(kid, text){
    const old = bubbles.get(kid); if (old){ scene.remove(old.s); old.s.material.map.dispose(); old.s.material.dispose(); }
    const { tx, w, h } = bubbleTex(text), k = 2.6 / 560;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, sizeAttenuation: false })); s.renderOrder = 6;
    s.userData.size = [w, h]; scene.add(s);
    bubbles.set(kid, { s, t0: performance.now(), dur: Math.min(9000, 3500 + String(text).length * 90) });
  }
  function stepBubbles(now){
    for (const [kid, b] of bubbles){
      const who = kid === 'me' ? avatar : others.get(kid)?.root;
      const age = now - b.t0;
      if (!who || age > b.dur){ scene.remove(b.s); b.s.material.map.dispose(); b.s.material.dispose(); bubbles.delete(kid); continue; }
      const pop = Math.min(1, age / 180), fade = age > b.dur - 400 ? (b.dur - age) / 400 : 1, [w, h] = b.s.userData.size;
      // גודל קבוע על המסך: בערך חצי מגודל הציור, בפיקסלים
      const f = .5 / H * 2 * Math.tan(cam.fov * Math.PI / 360) * (.4 + .6 * pop);
      b.s.scale.set(w * f, h * f, 1); b.s.material.opacity = fade; b.s.center.set(.5, 0);
      b.s.position.set(who.position.x, who.position.y + (kid === 'me' ? 1.75 : 2.3), who.position.z);
    }
  }
  const r2 = v => Math.round(v * 100) / 100;
  function getPose(){
    const a = avatar;
    return [a.position.x, a.position.y, a.position.z, a.rotation.x, a.rotation.y, a.rotation.z, U.legs[0].rotation.x, U.legs[1].rotation.x,
      U.arms[0].rotation.x, U.arms[0].rotation.z, U.arms[1].rotation.x, U.arms[1].rotation.z, U.eyes.scale.y, U.body.position.y].map(r2);
  }

  // ---------- חציית גשר ושער ----------
  let crossing = null;
  function cross(g, way){
    stopUse(); state = 'cross'; marker.visible = false; follow = true;
    crossing = way === 'out' ? { g, from: g.near.clone(), to: g.far.clone(), t: 0, way } : { g, from: g.far.clone(), to: g.near.clone(), t: 0, way };
  }
  function runCross(dt, t){
    const c = crossing, dur = 1.7; c.t += dt; const k = Math.min(1, c.t / dur);
    avatar.position.lerpVectors(c.from, c.to, k);
    // הגשר מקושת: עולים ויורדים
    const out = Math.max(Math.abs(avatar.position.x), Math.abs(avatar.position.z)) - (N / 2 + .3);
    avatar.position.y = out > 0 && !c.g.type ? Math.sin(Math.PI * Math.min(1, out / 3.2)) * .25 : 0;
    const d = c.to.clone().sub(c.from); avatar.rotation.y = Math.atan2(d.x, d.z);
    U.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 11 + i * Math.PI) * .7);
    U.arms.forEach((a, i) => a.rotation.x = Math.sin(t * 11 + i * Math.PI) * .6);
    const gu = c.g.obj.userData; gu.open = Math.min(1, gu.open + dt * 2);
    if (k >= 1){
      crossing = null; state = c.way === 'out' ? 'wait' : 'idle'; avatar.position.y = 0;
      if (c.way === 'out') Promise.resolve(o.onGate?.(c.g.kid)).then(ok => { if (!ok) cross(c.g, 'in'); });
    }
  }

  // ---------- שימוש במתקנים ----------
  function startUse(ob){
    if (!ob.def.use){ msg(''); return; }
    use = { ob, t: 0 }; state = 'use'; marker.visible = false;
  }
  function stopUse(){
    if (!use) return;
    const ob = use.ob; use = null; state = 'idle';
    avatar.rotation.set(0, avatar.rotation.y, 0); avatar.position.y = 0;
    U.legs.forEach(l => l.rotation.set(0, 0, 0)); U.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? 1 : -1) * .32; }); U.eyes.scale.y = 1;
    const t = approach(ob); if (t) avatar.position.set(tileW(t.x), 0, tileW(t.z));
  }
  const tmp = V(0, 0, 0);
  function seatWorld(ob, local){ return ob.g.localToWorld(tmp.copy(local)); }
  function sitPose(a = -1.45){ U.legs.forEach(l => l.rotation.x = a); }
  function runUse(dt, t){
    const ob = use.ob, def = ob.def, ud = ob.g.userData, k = use.t; use.t += dt;
    const face = ob.g.rotation.y + (def.face ? def.face : 0);
    U.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? 1 : -1) * .32; });
    U.legs.forEach(l => l.rotation.set(0, 0, 0)); avatar.rotation.set(0, face, 0);
    switch (def.use){
      case 'sit': case 'play': case 'dig': case 'bathe': {
        const p = seatWorld(ob, ud.seat || V(0, .5, 0)); avatar.position.set(p.x, p.y - HIP, p.z); sitPose();
        if (def.use === 'play' || def.use === 'dig') U.arms.forEach((a, i) => a.rotation.x = -1 + Math.sin(t * 9 + i * 2) * .3);
        if (def.use === 'bathe'){ avatar.position.y -= .12; U.arms.forEach((a, i) => a.rotation.z = (i ? 1 : -1) * (1.2 + Math.sin(t * 3) * .3)); }
        break; }
      case 'sleep': {
        const p = seatWorld(ob, ud.seat); avatar.position.set(p.x, p.y + .05, p.z); avatar.rotation.set(-Math.PI / 2, ob.g.rotation.y, 0, 'YXZ');
        U.eyes.scale.y = .12; break; }
      case 'swing': case 'seesaw': case 'spin': {
        ud.seat.updateWorldMatrix(true, false); const p = ud.seat.getWorldPosition(tmp);
        avatar.position.set(p.x, p.y - HIP + .02, p.z); sitPose();
        if (def.use === 'swing') avatar.rotation.set(ud.piv.rotation.x, ob.g.rotation.y, 0, 'YXZ');
        if (def.use === 'spin') avatar.rotation.y = ob.g.rotation.y + ud.piv.rotation.y + Math.PI / 2;
        if (def.use === 'seesaw') avatar.rotation.set(0, ob.g.rotation.y - Math.PI / 2, -ud.piv.rotation.z, 'YXZ');
        U.arms.forEach(a => a.rotation.x = -.8); break; }
      case 'slide': {
        const pts = ud.path, segT = [1.2, .5, 1.0, .5], total = segT.reduce((a, b) => a + b, 0);
        let s = k % (total + .6), i = 0; while (i < segT.length && s > segT[i]){ s -= segT[i]; i++; }
        if (i >= segT.length){ i = segT.length - 1; s = segT[i]; }
        const a = pts[i], b = pts[i + 1], f = Math.min(1, s / segT[i]);
        const p = ob.g.localToWorld(tmp.copy(a).lerp(b, f)); avatar.position.copy(p);
        if (i === 0){ avatar.rotation.y = ob.g.rotation.y; U.arms.forEach((ar, j) => ar.rotation.x = -2.2 + Math.sin(t * 10 + j * 3) * .4); U.legs.forEach((l, j) => l.rotation.x = Math.sin(t * 10 + j * 3) * .5); }
        if (i === 2){ sitPose(-1.3); avatar.position.y -= HIP * .6; U.arms.forEach(ar => ar.rotation.z = (ar === U.arms[1] ? 1 : -1) * 2.4); }
        break; }
      case 'bounce': {
        const p = seatWorld(ob, ud.seat); const h = Math.abs(Math.sin(t * 3.6)) * 1.2;
        avatar.position.set(p.x, p.y + h, p.z); U.arms.forEach((a, i) => a.rotation.z = (i ? 1 : -1) * (.5 + h * 1.6));
        U.legs.forEach((l, i) => l.rotation.x = h > .3 ? (i ? -.4 : .4) : 0); break; }
      case 'swim': {
        const p = seatWorld(ob, ud.seat); avatar.position.set(p.x + Math.sin(t * .6) * .6, p.y - 1.05 * S + Math.sin(t * 3) * .03, p.z + Math.cos(t * .6) * .6);
        avatar.rotation.y = -t * .6 + Math.PI; U.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 5 + i * Math.PI) * 2.2; }); break; }
      case 'jump': {
        const p = seatWorld(ob, ud.seat); const h = Math.max(0, Math.sin(t * 5)) * .6;
        avatar.position.set(p.x, p.y + h, p.z); avatar.rotation.y = ob.g.rotation.y + Math.PI;
        U.arms.forEach(a => a.rotation.x = -2.6 * (h > .2 ? 1 : .4)); break; }
    }
  }

  // ---------- לחיצות ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(V(0, 1, 0), 0);
  function hit(e){
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const list = [...[...objs.values()].map(o => o.g), ...(house ? [house] : []), ...gates.map(g => g.obj)];
    const h = ray.intersectObjects(list, true)[0];
    let itemId = null, isHouse = false, gateKid = h?.object.userData.gateKid || null;
    if (h && !gateKid){ let m = h.object; while (m && !m.userData.itemId && !m.userData.isHouse) m = m.parent; if (m){ itemId = m.userData.itemId || null; isHouse = !!m.userData.isHouse; } }
    const g = ray.ray.intersectPlane(groundPlane, V(0, 0, 0));
    return { itemId, isHouse, gateKid, ground: g ? { x: toTile(g.x), z: toTile(g.z), wx: g.x, wz: g.z } : null };
  }
  const pointers = new Map(); let down = null, pinch0 = 0, zoom0 = 1;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2){ const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = zoom; drag = null; down = null; return; }
    const h = hit(e);
    down = { x: e.clientX, y: e.clientY, moved: 0, h, tx: target.x, tz: target.z };
    if (mode === 'edit' && h.itemId && o.editable){
      const ob = objs.get(h.itemId); select(h.itemId);
      drag = { ob, start: { ...ob.p }, off: h.ground ? { x: h.ground.x - ob.p.x, z: h.ground.z - ob.p.z } : { x: 0, z: 0 } };
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2){ const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); zoom = zoom0 * pinch0 / Math.max(d, 1); placeCam(); return; }
    if (!down) return;
    down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
    if (drag){
      const h = hit(e); if (!h.ground) return;
      const p = { ...drag.ob.p, x: h.ground.x - drag.off.x, z: h.ground.z - drag.off.z };
      const ok = fits(p, p.i);
      drag.ob.g.position.copy(center(p, drag.ob.def)); drag.cand = ok ? p : null; showPlate(p, ok);
      return;
    }
    // גרירה = הזזת המצלמה (ומפסיקים לעקוב אחרי הדמות)
    if (down.moved > 8) follow = false;
    const k = .02 * zoom * (yardLike ? 1 : .6);
    target.x = Math.max(-N / 2, Math.min(N / 2, down.tx - (e.clientX - down.x) * k));
    target.z = Math.max(-N / 2, Math.min(N / 2, down.tz - (e.clientY - down.y) * k));
    placeCam();
  });
  const up = e => {
    pointers.delete(e.pointerId);
    if (!down) return;
    const d = down; down = null;
    if (drag){
      const dr = drag; drag = null;
      if (dr.cand && (dr.cand.x !== dr.start.x || dr.cand.z !== dr.start.z)){ Object.assign(dr.ob.p, dr.cand); changed(); }
      else { dr.ob.g.position.copy(center(dr.ob.p, dr.ob.def)); }
      showPlate(dr.ob.p, true);
      return;
    }
    if (d.moved > 8) return;
    if (mode === 'edit'){ if (!d.h.itemId) select(null); return; }
    // מצב משחק
    if (d.h.isHouse && area === 'yard'){ walkTo(DOOR, () => o.onEnter?.()); return; }
    if (d.h.gateKid === '@city-car'){ const g = gates.find(x => x.type === 'drive'); if (g) walkTo(g.inner, () => { state = 'wait'; Promise.resolve(o.onGate?.('@city-car')).then(ok => { if (!ok) state = 'idle'; }); }); return; }
    if (d.h.gateKid){ const g = gates.find(x => x.kid === d.h.gateKid); if (g) walkTo(g.inner, () => cross(g, 'out')); return; }
    if (d.h.itemId){
      const ob = objs.get(d.h.itemId);
      if (!ob.def.use){ msg(''); return; }
      const t = approach(ob); if (!t){ msg('אי אפשר להגיע לשם'); return; }
      walkTo(t, () => startUse(ob)); return;
    }
    if (d.h.ground){ const t = { x: d.h.ground.x, z: d.h.ground.z }; if (t.x >= 0 && t.z >= 0 && t.x < N && t.z < N){ const f = occupied(null).has(t.x + ',' + t.z) ? nearestFree(t) : t; if (f) walkTo(f); } }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom *= e.deltaY > 0 ? 1.1 : .9; placeCam(); }, { passive: false });

  function select(id){
    sel = id; const ob = id && objs.get(id);
    showPlate(ob ? ob.p : null, true); o.onSelect?.(id);
  }
  function changed(){ placed = [...objs.values()].map(x => ({ ...x.p })); o.onChange?.(placed); }
  function msg(t){ if (t) o.onMsg?.(t); }

  // ---------- לולאה ----------
  let raf = 0, last = performance.now(), t0 = last, blinkAt = 2;
  const ro = new ResizeObserver(() => { W = host.clientWidth || W; H = host.clientHeight || H; renderer.setSize(W, H, false); placeCam(); }); ro.observe(host);
  function loop(now){
    raf = requestAnimationFrame(loop);
    if (!host.isConnected || host.offsetParent === null) return;
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
    house?.userData.anim?.(t);
    stepOthers(now); stepBubbles(now);
    gates.forEach(g => { const u = g.obj.userData; if (!crossing || crossing.g !== g) u.open = Math.max(0, u.open - dt * .8); u.doors.forEach(d => d.piv.rotation.y = d.s * u.open * 1.4); });
    for (const ob of objs.values()) ob.g.userData.anim?.(t, use && use.ob === ob, dt);
    const mv = mode === 'play' && state !== 'cross' && state !== 'wait' ? moveVec() : { x: 0, y: 0 };
    if (Math.hypot(mv.x, mv.y) > .08) manual(dt, t, mv);
    else if (state === 'manual') state = 'idle';
    if (state === 'manual'){}
    else if (state === 'walk' && path.length){
      const nx = path[0], d = nx.clone().sub(avatar.position); d.y = 0; const dist = d.length(), step = 2.4 * dt;
      if (dist < step){ avatar.position.x = nx.x; avatar.position.z = nx.z; path.shift(); if (!path.length){ state = 'idle'; marker.visible = false; const f = walkThen; walkThen = null; f?.(); } }
      else { d.normalize(); avatar.position.addScaledVector(d, step); const ang = Math.atan2(d.x, d.z); let da = ang - avatar.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); avatar.rotation.y += da * Math.min(1, dt * 12); }
      U.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 11 + i * Math.PI) * .7);
      U.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 11 + i * Math.PI) * .6; a.rotation.z = (i ? 1 : -1) * .3; });
      U.body.position.y = Math.abs(Math.sin(t * 11)) * .05;
    } else if (state === 'use' && use) runUse(dt, t);
    else if (state === 'cross' && crossing) runCross(dt, t);
    else {
      U.legs.forEach(l => l.rotation.x *= .8); U.arms.forEach((a, i) => { a.rotation.x *= .8; a.rotation.z = (i ? 1 : -1) * (.32 + Math.sin(t * 2.2) * .03); });
      U.body.position.y = Math.sin(t * 2.2) * .02;
    }
    if (state !== 'use' || use?.ob.def.use !== 'sleep'){ if (t > blinkAt){ const k = (t - blinkAt) / .14; U.eyes.scale.y = k < 1 ? 1 - Math.sin(k * Math.PI) * .9 : 1; if (k >= 1) blinkAt = t + 2 + Math.random() * 3; } }
    if (pet){
      const want = avatar.position.clone().add(V(Math.sin(avatar.rotation.y + 2.4) * .9, 0, Math.cos(avatar.rotation.y + 2.4) * .9)); want.y = 0;
      const d = want.sub(pet.position); d.y = 0; const dist = d.length();
      if (dist > .25){ pet.position.addScaledVector(d.normalize(), Math.min(dist, 2.6 * dt)); pet.rotation.y = Math.atan2(d.x, d.z); pet.position.y = Math.abs(Math.sin(t * 10)) * .08; }
      else pet.position.y = Math.abs(Math.sin(t * 2.4)) * .05;
    }
    marker.scale.setScalar(1 + Math.sin(t * 6) * .1);
    if (follow && mode === 'play' && !down){
      const L = N / 2 + 3, fx = Math.max(-L, Math.min(L, avatar.position.x)), fz = Math.max(-L, Math.min(L, avatar.position.z - .5));
      target.x += (fx - target.x) * Math.min(1, dt * 3); target.z += (fz - target.z) * Math.min(1, dt * 3); placeCam();
    }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);
  if (arrive) setTimeout(() => cross(arrive, 'in'), 300);

  return {
    setMode(m){
      mode = m; gridLines.visible = m === 'edit'; if (m === 'play') select(null); else stopUse();
      // סידור: רואים את כל השטח. משחק: קרוב לדמות
      if (yardLike && W / H < 1){ zoom = m === 'edit' ? Math.min(1.9, 1.05 / (W / H)) : 1.05; if (m === 'edit'){ target.set(0, 0, .5); follow = false; } else follow = true; placeCam(); }
    },
    selected: () => sel,
    // פריט מהמחסן: שמים במקום הפנוי הקרוב לאמצע ובוחרים אותו
    add(id){
      if (objs.has(id)) return true;
      const p0 = { i: id, x: 0, z: 0, r: 0 }, mid = Math.floor(N / 2);
      for (let r = 0; r < N; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++){
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const p = { ...p0, x: mid + dx, z: mid + dz };
        if (fits(p, id)){ addObj(p); placed.push(p); changed(); select(id); return true; }
      }
      msg('אין מקום פנוי. נסו להזיז דברים'); return false;
    },
    rotate(){
      const ob = sel && objs.get(sel); if (!ob) return;
      const p = { ...ob.p, r: ((ob.p.r || 0) + 1) % 4 };
      if (!fits(p, p.i)){ msg('אין מקום לסובב כאן'); return; }
      Object.assign(ob.p, p); ob.g.position.copy(center(p, ob.def)); ob.g.rotation.y = -p.r * Math.PI / 2; showPlate(p, true); changed();
    },
    remove(){
      const ob = sel && objs.get(sel); if (!ob) return;
      if (use && use.ob === ob) stopUse();
      scene.remove(ob.g); objs.delete(sel); select(null); changed();
    },
    // ג'ויסטיק: x ימינה, y למעלה, בין -1 ל-1
    setJoy(x, y){ joy.x = x; joy.y = y; },
    getPose, updateOther, removeOther, othersCount: () => others.size,
    say: (kid, text) => say(kid || 'me', text), hasOther: k => others.has(k),
    action,
    dispose(){ window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); },
    // לבדיקות: תמונה של המסך
    _debug: { bubbles: () => [...bubbles.keys()], gate: id => { const g = gates.find(x => x.kid === id); if (g) walkTo(g.inner, () => cross(g, 'out')); }, tap: (x, z) => walkTo({ x, z }), use: id => { const ob = objs.get(id); const t = approach(ob); if (t){ avatar.position.set(tileW(t.x), 0, tileW(t.z)); startUse(ob); } }, avatar, cam, state: () => state }
  };
}
