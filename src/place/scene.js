// מנוע העולם האישי: חצר (14x14 משבצות) או חדר בבית (6x6).
// מצב משחק: לוחצים על הקרקע והדמות הולכת, לוחצים על מתקן והדמות משחקת בו, החיה הולכת אחריה.
// מצב סידור: גוררים פריטים על המשבצות, מסובבים ומחזירים למחסן.
import * as THREE from 'three';
import { buildAvatar, buildPet } from '../avatar3d/build.js';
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

export function mountPlace(host, o){
  // o: { area, owned:Set, placed:[{i,x,z,r}], items, look, worn, editable, onChange, onEnter, onMsg }
  const area = o.area, N = area === 'yard' ? 14 : ROOM_N, items = o.items || [];
  const canvas = document.createElement('canvas'); canvas.className = 'place-canvas'; host.replaceChildren(canvas);
  let W = host.clientWidth || 360, H = host.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(area === 'yard' ? '#9fd8ff' : '#2a2346');
  scene.add(new THREE.HemisphereLight('#ffffff', area === 'yard' ? '#6a8f3a' : '#6d5a8a', 1.5));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.3); sun.position.set(-6, 12, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -N, right: N, top: N, bottom: -N, near: 1, far: 40 }); scene.add(sun);

  // ---------- קרקע ----------
  const tileW = t => t - N / 2 + .5;                 // מרכז משבצת בעולם
  const toTile = v => Math.floor(v + N / 2);
  if (area === 'yard'){
    const grass = mesh(new THREE.PlaneGeometry(N + 8, N + 8), mat('#7cc855', { r: 1 })); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
    // משבצות דמקה עדינות
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if ((x + z) % 2){
      const t = mesh(new THREE.PlaneGeometry(1, 1), mat('#74bd4f', { r: 1 })); t.rotation.x = -Math.PI / 2; t.position.set(tileW(x), .002, tileW(z)); t.castShadow = false; scene.add(t);
    }
    // שביל מהדלת ועד הגדר
    for (let z = HOUSE.d; z < N; z++){ const p = mesh(new THREE.PlaneGeometry(.9, .9), mat('#e0c9a6', { r: 1 })); p.rotation.x = -Math.PI / 2; p.position.set(tileW(2), .004, tileW(z)); p.castShadow = false; scene.add(p); }
    // גדר
    const fence = mat('#fafafa', { r: .7 });
    for (let i = 0; i <= N; i++){
      [[i - N / 2, -N / 2 - .3], [i - N / 2, N / 2 + .3], [-N / 2 - .3, i - N / 2], [N / 2 + .3, i - N / 2]].forEach(([x, z]) => scene.add(mesh(new THREE.BoxGeometry(.12, .7, .12), fence, V(x, .35, z))));
    }
    [[0, -N / 2 - .3, N, .06], [0, N / 2 + .3, N, .06], [-N / 2 - .3, 0, .06, N], [N / 2 + .3, 0, .06, N]].forEach(([x, z, a, b]) => {
      scene.add(mesh(new THREE.BoxGeometry(a + .1, .08, b + .1), fence, V(x, .5, z))); scene.add(mesh(new THREE.BoxGeometry(a + .1, .08, b + .1), fence, V(x, .25, z)));
    });
    // עצים מסביב
    [[-9, -6], [-9, 2], [9, -4], [9, 5], [-4, -9], [5, -9], [-9, 8], [8, 9]].forEach(([x, z], i) => {
      const t = YARD.tree.build(); t.position.set(x, 0, z); t.scale.setScalar(1.3 + (i % 3) * .2); scene.add(t);
    });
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
      if (!def.walk && occ.has(x + ',' + z)) return false;
      if (def.walk){ for (const q of placed) if (q.i !== skip && defOf(area, q.i, items).walk){ const [qw, qd] = dims(defOf(area, q.i, items), q.r || 0); if (x >= q.x && x < q.x + qw && z >= q.z && z < q.z + qd) return false; } if (houseTiles.has(x + ',' + z)) return false; }
    }
    return true;
  }

  // ---------- הדמות והחיה ----------
  const avatar = buildAvatar(o.look, { ...o.worn, pet: undefined, bg: undefined }, items);
  avatar.scale.setScalar(S); scene.add(avatar);
  const start = area === 'yard' ? { x: DOOR.x, z: DOOR.z + 1 } : { x: 1, z: N - 1 };
  avatar.position.set(tileW(start.x), 0, tileW(start.z));
  let pet = null;
  if (o.worn?.pet){ pet = buildPet(o.worn.pet, items); pet.scale.setScalar(.5); pet.position.copy(avatar.position).add(V(.8, 0, .4)); scene.add(pet); }
  const U = avatar.userData;

  // ---------- מצלמה ----------
  const cam = new THREE.PerspectiveCamera(area === 'yard' ? 42 : 40, W / H, .1, 200);
  const target = V(0, 0, area === 'yard' ? .5 : 0);
  // מתחילים ליד הדמות
  let zoom = 1;
  const camOff = area === 'yard' ? V(0, 13.5, 12.5) : V(4.2, 7.5, 8.6);
  const fitZoom = () => { zoom = Math.min(Math.max(zoom, .45), area === 'yard' ? 2.1 : 1.8); };
  // מסך צר (טלפון): מתרחקים כדי שכל החצר תיכנס ברוחב
  if (W / H < 1) zoom = area === 'yard' ? 1.05 : Math.min(1.6, .95 / (W / H));   // בטלפון: קרוב לדמות, והמצלמה הולכת איתה
  function placeCam(){ fitZoom(); cam.position.copy(target).add(camOff.clone().multiplyScalar(zoom)); cam.lookAt(target); cam.aspect = W / H; cam.updateProjectionMatrix(); }
  placeCam();

  // ---------- מצב ----------
  let mode = 'play', sel = null, drag = null, state = 'idle', path = [], use = null, msgT = 0, follow = area === 'yard';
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
    const list = [...[...objs.values()].map(o => o.g), ...(house ? [house] : [])];
    const h = ray.intersectObjects(list, true)[0];
    let itemId = null, isHouse = false;
    if (h){ let m = h.object; while (m && !m.userData.itemId && !m.userData.isHouse) m = m.parent; if (m){ itemId = m.userData.itemId || null; isHouse = !!m.userData.isHouse; } }
    const g = ray.ray.intersectPlane(groundPlane, V(0, 0, 0));
    return { itemId, isHouse, ground: g ? { x: toTile(g.x), z: toTile(g.z), wx: g.x, wz: g.z } : null };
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
    const k = .02 * zoom * (area === 'yard' ? 1 : .6);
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
    for (const ob of objs.values()) ob.g.userData.anim?.(t, use && use.ob === ob, dt);
    if (state === 'walk' && path.length){
      const nx = path[0], d = nx.clone().sub(avatar.position); d.y = 0; const dist = d.length(), step = 2.4 * dt;
      if (dist < step){ avatar.position.x = nx.x; avatar.position.z = nx.z; path.shift(); if (!path.length){ state = 'idle'; marker.visible = false; const f = walkThen; walkThen = null; f?.(); } }
      else { d.normalize(); avatar.position.addScaledVector(d, step); const ang = Math.atan2(d.x, d.z); let da = ang - avatar.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); avatar.rotation.y += da * Math.min(1, dt * 12); }
      U.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 11 + i * Math.PI) * .7);
      U.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 11 + i * Math.PI) * .6; a.rotation.z = (i ? 1 : -1) * .3; });
      U.body.position.y = Math.abs(Math.sin(t * 11)) * .05;
    } else if (state === 'use' && use) runUse(dt, t);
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
      const fx = Math.max(-N / 2, Math.min(N / 2, avatar.position.x)), fz = Math.max(-N / 2, Math.min(N / 2, avatar.position.z - .5));
      target.x += (fx - target.x) * Math.min(1, dt * 3); target.z += (fz - target.z) * Math.min(1, dt * 3); placeCam();
    }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);

  return {
    setMode(m){
      mode = m; gridLines.visible = m === 'edit'; if (m === 'play') select(null); else stopUse();
      // סידור: רואים את כל השטח. משחק: קרוב לדמות
      if (area === 'yard' && W / H < 1){ zoom = m === 'edit' ? Math.min(1.9, 1.05 / (W / H)) : 1.05; if (m === 'edit'){ target.set(0, 0, .5); follow = false; } else follow = true; placeCam(); }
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
    dispose(){ cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); },
    // לבדיקות: תמונה של המסך
    _debug: { tap: (x, z) => walkTo({ x, z }), use: id => { const ob = objs.get(id); const t = approach(ob); if (t){ avatar.position.set(tileW(t.x), 0, tileW(t.z)); startUse(ob); } }, avatar, cam, state: () => state }
  };
}
