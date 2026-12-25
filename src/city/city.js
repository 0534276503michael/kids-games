// מנוע העיר: רחובות, בניינים, תנועה, רכבים, עבודות, וילדים אחרים בזמן אמת.
// מצלמה מלמעלה ובאלכסון (כמו GTA2), תמיד באותו כיוון: למעלה במסך = צפון (-z).
// שליטה: חיצים / ג'ויסטיק בכיוון שרוצים ללכת (גם ברכב: הרכב מסתובב לכיוון ונוסע). רווח / ✋: להיכנס לרכב או לצאת.
import * as THREE from 'three';
import { buildAvatar } from '../avatar3d/build.js';
import { defaultLook } from '../avatar3d/look.js';
import { nameTag, bubbleTex } from '../place/sprites.js';
import { mesh, mat } from '../place/models.js';
import { buildBip, buildPod, buildCrater, stepCrater, buildPart, fireworks } from './mission.js';
import { buildPlaza, buildWarehouse, buildSafe, buildPaw } from './heistcity.js';
import { buildLunaPark, buildTicket } from './lunacity.js';
import { mountFutQuest } from './futquest.js';
import { buildFutureDecor, stepFutureDecor, hoverize, buildHighwayBridge, buildPortal, buildJumpPad, buildFutureGround, buildFutureBlock, stepFutureGround, buildSkyBlend } from './future.js';
import { buildHarbor, buildIsland, buildShip, seaWalk, isWater, onIsland, HARBOR_DOCK, ISLAND_DOCK, ISLAND, STATIONS, DIG } from './sea.js';
import { NB, HALF, ROAD, LANE, PARK, CELL, PLACES, roadAt, blockCenter, doorOf, doorDir, buildGround, buildBlock, buildCar, CAR_TYPES, CAR_COLORS, marker, helipad, buildHeli, stepHorse, buildHorse } from './models.js';
import { buildWestGround, buildWestBlock, buildWestDecor, stepWestDecor, WEST_PLACES, WEST_SKY, WEST_FOG } from './west.js';
import { mountTrail, TX as TRAIL_X } from './trail.js';
import { mountWestQuest, HAY_EDGES } from './westquest.js';

const S = .55, HIP = .72 * S;
const OWN_COLORS = { skycar: '#7c4dff', 'car-scooter': '#29b6f6', 'car-jeep': '#558b2f', 'car-sport': '#e53935', 'car-icecream': '#ffffff', 'car-fire': '#d32f2f', 'car-monster': '#7b1fa2' };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const r2 = v => Math.round(v * 100) / 100;

export function mountCity(host, o){
  // o: { look, worn, items, ownedCars:[ids], spawn:{x,z,ry}|null, onPlace(place), onMsg(t), onChat(), onJob(job, done), onHud(info) }
  const items = o.items || [];
  const canvas = document.createElement('canvas'); canvas.className = 'place-canvas'; if (o.keep) host.appendChild(canvas); else host.replaceChildren(canvas);   // keep: הקנבס הקודם נשאר מעל עד שהעולם החדש מוכן
  let W = host.clientWidth || 360, H = host.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const future = o.world === 'future';   // עיר העתיד: אותו מנוע, מפה ומראה אחרים, בלי המשימות של העיר הישנה
  const west = o.world === 'west', alt = future || west; let htr = null;   // htr: שביל הסוסים (trail.js)   // המערב הפרוע (העולם השלישי): עיירת בוקרים, סוסים במקום מכוניות
  // בעיר העתיד המקומות (חנויות, משחקים, הבית) מסודרים אחרת: המפה הפוכה
  const PL = future ? PLACES.map(p => p.bx === undefined ? p : { ...p, bx: NB - 1 - p.bx, bz: NB - 1 - p.bz }) : west ? WEST_PLACES : PLACES;   // הכניסות נשארות לכיוון המצלמה
  const scene = new THREE.Scene(); scene.background = new THREE.Color(future ? '#c9b6ff' : west ? WEST_SKY : '#9fd8ff'); scene.fog = new THREE.Fog(future ? '#d9c9ff' : west ? WEST_FOG : '#9fd8ff', future ? 110 : west ? 90 : 70, future ? 260 : west ? 240 : 140);
  scene.add(future ? new THREE.HemisphereLight('#e1d5ff', '#3a4a8a', 2.6) : west ? new THREE.HemisphereLight('#fff1dc', '#a0703a', 1.7) : new THREE.HemisphereLight('#ffffff', '#6a8f3a', 1.6));
  if (future) scene.add(new THREE.AmbientLight('#b0c4ff', .6));
  const sun = new THREE.DirectionalLight(future ? '#e0f7ff' : west ? '#ffe0b2' : '#fff3dc', future ? 2 : 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 }); scene.add(sun); scene.add(sun.target);

  // ---------- העיר ----------
  const groundG = future ? buildFutureGround() : west ? buildWestGround() : buildGround(); scene.add(groundG);
  // הים: המפרץ (צפון-מערב) ואי המטמון
  const harbor = buildHarbor(); scene.add(harbor);
  const island = buildIsland(); scene.add(island.g);
  const blockGs = [];
  const solids = [], ladders = [], extras = [], entrances = [];   // בניינים ועצים {x,z,hw,hd,h}, סולמות לגגות, דברים על הגגות
  const byBlock = new Map(PL.filter(p => p.bx !== undefined).map(p => [p.bx + ',' + p.bz, p]));
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++){
    const b = (future ? buildFutureBlock : west ? buildWestBlock : buildBlock)(bx, bz, byBlock.get(bx + ',' + bz)); scene.add(b.g); blockGs.push(b.g); solids.push(...b.solids); ladders.push(...(b.ladders || [])); extras.push(...(b.extras || [])); entrances.push(...(b.entrances || []));
  }
  if (!alt) solids.push(...island.solids);
  // הבניין הכי גבוה: בלי סולם, ועל הגג מנחת מסוקים. רק במסוק מגיעים אליו.
  // על הבניין הכי נמוך יש מנחת, ושם חונה המסוק
  const ensurePad = L => {
    if (L.roof.kind !== 'helipad'){ L.roof.obj.visible = false; for (let i = extras.length - 1; i >= 0; i--) if (extras[i].obj === L.roof.obj) extras.splice(i, 1); if (!west) scene.add(helipad(L.roof.at)); extras.push({ kind: 'helipad', x: L.roof.at.x, z: L.roof.at.z, y: L.h, solid: L.solid }); L.roof.kind = 'helipad'; }
    return extras.find(e => e.kind === 'helipad' && e.solid === L.solid);
  };
  const TALLEST = ladders.reduce((a, l) => (!a || l.h > a.h ? l : a), null);
  const LOWEST = ladders.filter(l => l !== TALLEST).reduce((a, l) => (!a || l.h < a.h ? l : a), null);
  TALLEST.mesh.visible = false; ladders.splice(ladders.indexOf(TALLEST), 1); ensurePad(TALLEST);
  const homePad = ensurePad(LOWEST);
  const pads = extras.filter(e => e.kind === 'helipad');
  const CRUISE = TALLEST.h + 14;
  const doors = PL.filter(p => p.door).map(p => ({ p, pos: doorOf(p), ring: null }));
  doors.forEach(d => { const m = marker(d.p.kind === 'home' ? '#ff8a65' : d.p.kind === 'game' ? '#ba68c8' : d.p.kind === 'job' ? '#4fc3f7' : '#81c784'); m.position.copy(d.pos); m.scale.setScalar(.8); scene.add(m); d.ring = m; });
  const E = HALF + ROAD / 2 + 3;                // קצה העיר (קצת דשא אחרי הכביש החיצוני)
  const LUNA = { x0: E, x1: E + 62, z0: -70, z1: -2, gateZ: -36 }; let lunaOpen = false;
  const HWL = 420, HWF = 170, HWS = 300, HWB = future ? HWF : HWL; let hwOpen = !west && (future || (o.spawn?.z ?? 0) < -E);   // HWL: הגשר בעיר הישנה, HWF: בעיר העתיד, HWS: איפה עוברים מעולם לעולם (ממשיכים באותה נקודה בדיוק)
    // הכביש המהיר: אורך הגשר, והאם המחסום פתוח (בעיר העתיד תמיד פתוח - דרך חזרה)   // הלונה פארק, מאחורי השער המזרחי
  // חסום בגובה y: קיר של בניין שגבוה ממני (על גג אפשר ללכת)
  const blocked = (x, z, pad = 0, y = 0) => {
    if (Math.abs(x) > E || Math.abs(z) > E){ const hz = future ? -z : z; if (hwOpen && Math.abs(x) < 5.4 && hz < -E + 2 && hz > -E - HWB - 8) return false;
      if (!(!alt && seaWalk(x, z)) && !(lunaOpen && x > E - 1 && x < LUNA.x1 && z > LUNA.z0 && z < LUNA.z1)) return true; }
    for (const s of solids) if (Math.abs(x - s.x) < s.hw + pad && Math.abs(z - s.z) < s.hd + pad && (!s.h || s.h > y + .05)) return true;
    return false;
  };
  // על מה אני עומד: הגג הכי גבוה מתחתי (שלא גבוה ממני), או הקרקע
  const support = (x, z, y) => { let best = 0, sol = null; for (const s of solids) if (s.roof && s.h <= y + .1 && s.h > best && Math.abs(x - s.x) < s.hw && Math.abs(z - s.z) < s.hd){ best = s.h; sol = s; } return { h: best, sol }; };

  // ---------- הדמות שלי ----------
  let look = o.look, worn = o.worn;
  let avatar = buildAvatar(look, { ...worn, pet: undefined, bg: undefined }, items); avatar.scale.setScalar(S); scene.add(avatar);
  let U = avatar.userData;
  const home = doors.find(d => d.p.id === 'home');
  const sp = o.spawn || { x: home.pos.x, z: home.pos.z, ry: 0 };
  avatar.position.set(sp.x, 0, sp.z); avatar.rotation.y = sp.ry || 0;

  // ---------- רכבים ----------
  // כל רכב: {g, type, color, x, z, ry, speed, kind: 'parked'|'npc'|'mine', owner}
  const cars = [];
  function addCar(type, color, x, z, ry, kind){
    const g = buildCar(type, color); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const c = { g, type, color, x, z, ry, speed: 0, kind, T: CAR_TYPES[type] || CAR_TYPES.sedan }; cars.push(c); return c;
  }
  // ספינת הפיראטים: עוגנת ליד רציף האצבע במפרץ. צריך את המפתחות מהמשימה
  const ship = (() => { const g = buildShip('pirate'); g.position.set(HARBOR_DOCK.boatX, 0, HARBOR_DOCK.boatZ); g.rotation.y = HARBOR_DOCK.boatRy; scene.add(g);
    const c = { g, type: 'pirate', color: '#000', x: HARBOR_DOCK.boatX, z: HARBOR_DOCK.boatZ, ry: HARBOR_DOCK.boatRy, speed: 0, kind: 'boat', T: g.userData.T }; cars.push(c); return c; })();
  if (o.shipIsland){ ship.x = ISLAND_DOCK.boatX; ship.z = ISLAND_DOCK.boatZ; ship.ry = ISLAND_DOCK.boatRy; ship.g.position.set(ship.x, 0, ship.z); ship.g.rotation.y = ship.ry; }
  let questStep = o.quest?.step || 0;
  // המסוק: חונה על המנחת של הבניין הנמוך
  const heli = (() => { const g = buildHeli('#e53935'); g.position.set(homePad.x, homePad.y, homePad.z); g.rotation.y = .6; scene.add(g);
    const c = { g, type: 'heli', color: '#e53935', x: homePad.x, z: homePad.z, y: homePad.y, ry: .6, speed: 0, kind: 'heli', T: g.userData.T, target: homePad.y, pad: homePad }; cars.push(c); return c; })();
  // רכבי עיר חונים בצד הכביש: כל אחד יכול לנסוע בהם
  const parkSpots = [[0, 1.5, 's'], [2, 3.5, 'e'], [4, 2.5, 'n'], [6, 1.5, 'w'], [1, 4.5, 'n'], [5, 4.5, 's'], [3, 5.5, 'e'], [2, .5, 'w'], [4, 3.5, 'e'], [5, 1.5, 'n']];
  parkSpots.forEach(([i, f, dir], k) => {
    const types = west ? ['horse', 'horse', 'horse'] : ['sedan', 'hatch', 'van'], col = west ? ['brown', 'black', 'white', 'gold', 'spotted'][k % 5] : CAR_COLORS[(k * 3) % CAR_COLORS.length], along = -HALF + f * CELL;
    // על כביש אנכי (x קבוע) או אופקי (z קבוע). במערב: סוסים קשורים בצד הרחוב, כל אחד יכול לרכוב
    if (dir === 'n' || dir === 's') addCar(types[k % 3], col, roadAt(i) + (dir === 'n' ? 1 : -1) * PARK, along, dir === 'n' ? Math.PI : 0, 'parked');
    else addCar(types[k % 3], col, along, roadAt(i) + (dir === 'e' ? 1 : -1) * PARK, dir === 'e' ? Math.PI / 2 : -Math.PI / 2, 'parked');
  });
  // הרכבים שקניתי: בחניה ליד הבית (על הכביש שמתחת לכיכר הבית)
  const hc = blockCenter(2, 2);
  function addOwnedCar(id, color){
    if (!CAR_TYPES[id] || cars.some(c => c.type === id && c.owner === 'me')) return;
    const mine = cars.filter(c => c.owner === 'me'), x = hc.x - 8 + mine.reduce((a, c) => a + c.T.len + 1, 0) + CAR_TYPES[id].len / 2;
    const c = addCar(id, color || OWN_COLORS[id] || '#ffffff', x, hc.z + CELL / 2 + PARK, Math.PI / 2, 'mine'); c.owner = 'me';
    if (c.T.heli){ c.y = 0; c.target = 0; c.pad = { x: c.x, z: c.z, y: 0 }; }   // המכונית המעופפת: חונה על הקרקע
    return c;
  }
  // הרכב המשפחתי (כמו בחניה בבית), ואחריו הרכבים שקניתי
  // במערב אין מכוניות: רק הסוס שלי, ליד עמוד הקשירה בכיכר הבית
  if (west){ if (o.horse && !o.trailState){ const c = addCar('horse', o.horse.coat, hc.x - 4.3, hc.z + 4.6, Math.PI / 2, 'mine'); c.owner = 'me'; c.g.parent.remove(c.g); c.g = buildHorse(o.horse.coat, o.horse.saddle); c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.ry; scene.add(c.g); } }
  else {
  if (!(o.ownedCars || []).length) addOwnedCar('sedan', o.familyColor || '#1e88e5');
  (o.ownedCars || []).forEach(id => addOwnedCar(id));
  }
  // תנועה: רכבים שנוסעים בנתיב הימני ופונים בצמתים
  const npcs = [];
  const NPC_TYPES = ['sedan', 'hatch', 'van', 'bus', 'sedan', 'hatch', 'sedan', 'van', 'sedan'];
  NPC_TYPES.forEach((type, k) => {
    const vertical = k % 2 === 0, i = 1 + (k * 2) % (NB - 1), along = roadAt(k % NB) + CELL / 2;
    const d = vertical ? (k % 4 === 0 ? [0, -1] : [0, 1]) : (k % 4 === 1 ? [1, 0] : [-1, 0]);
    const x = vertical ? roadAt(i) + (-d[1]) * LANE : along, z = vertical ? along : roadAt(i) + d[0] * LANE;
    const c = addCar(west ? 'wagon' : type, west ? '' : CAR_COLORS[(k * 7 + 2) % CAR_COLORS.length], x, z, Math.atan2(d[0], d[1]), 'npc');
    c.d = d; c.lx = x; c.lz = z; c.wait = 0; npcs.push(c);
  });

  // ---------- מצב ----------
  let warp = null; const _wo = new THREE.Vector3(), _wl = new THREE.Vector3(), _wt = new THREE.Vector3();   // warp: אנימציית השער (זום אאוט לכל העיר ואז זום אין ליציאה)
  let inCar = null, joy = { x: o.held?.joy?.x || 0, y: o.held?.joy?.y || 0 }, keys = new Set(o.held?.keys || []), job = null, inRing = null, bumpT = 0;
  const others = new Map();
  function carCorners(c, x = c.x, z = c.z, ry = c.ry){
    const hl = c.T.len / 2, hw = c.T.w / 2, s = Math.sin(ry), co = Math.cos(ry);
    return [[hw, hl], [-hw, hl], [hw, -hl], [-hw, -hl], [0, hl], [0, -hl]].map(([a, b]) => [x + a * co + b * s, z - a * s + b * co]);
  }
  function inCarBox(c, px, pz, pad = .3){
    const dx = px - c.x, dz = pz - c.z, s = Math.sin(c.ry), co = Math.cos(c.ry);
    const lx = dx * co - dz * s, lz = dx * s + dz * co;
    return Math.abs(lx) < c.T.w / 2 + pad && Math.abs(lz) < c.T.len / 2 + pad;
  }
  // אנשים: אני (כשאני הולך), ילדים אחרים, נוסע שמחכה
  function people(){
    const out = [];
    if (!inCar && avatar.position.y < .6) out.push([avatar.position.x, avatar.position.z]);
    for (const ot of others.values()) if (!ot.car && ot.root.position.y < .6) out.push([ot.root.position.x, ot.root.position.z]);
    for (const pd of peds) out.push([pd.root.position.x, pd.root.position.z]);
    if (job?.passenger?.visible) out.push([job.passenger.position.x, job.passenger.position.z]);
    return out;
  }

  // ---------- מצלמה ----------
  const cam = new THREE.PerspectiveCamera(45, W / H, .5, 520);
  const target = V(sp.x, 0, sp.z);
  let camH = 24, camD = 15, tilt = 0, wantTilt = 0, clearAt0 = 0, occT = 0;
  // באי: מבט מאחורי הגב (כמו בתוך בניין), ושליטת "טנק". chaseK עובר בהדרגה בין המבטים
  let chaseK = 0; const chasePos = V(), chaseLook = V(), _cp = V(), _cl = V();
  const inChase = () => !inCar && Math.hypot(avatar.position.x - ISLAND.x, avatar.position.z - ISLAND.z) < ISLAND.r + 15;
  // tilt: 0 = המבט הרגיל באלכסון, 1 = כמעט ישר מלמעלה (כשבניין מסתיר). הכיוונים במסך לא משתנים אף פעם
  const camAt = tl => [camH * (1 - tl * .1), camD * (1 - tl) + .6 * tl];
  function placeCam(dt = 1){
    const inHeli = inCar?.T.heli && inCar.y > (inCar.pad?.y ?? 0) + 1;
    const want = inHeli ? [78, 34] : htr?.riding ? [27, 17] : inCar ? [32 + Math.abs(inCar.speed) * .6, 19] : [24, 15];
    // במסוק העולם "מתכווץ": המצלמה רחוקה ורואים הרבה יותר בניינים
    const fogFar = inHeli ? 330 : 140; scene.fog.far += (fogFar - scene.fog.far) * Math.min(1, dt * 1.2); scene.fog.near = scene.fog.far * .5;
    camH += (want[0] - camH) * Math.min(1, dt * 1.5); camD += (want[1] - camD) * Math.min(1, dt * 1.5);
    tilt += (wantTilt - tilt) * Math.min(1, dt * 2.2);
    const [ch, cd] = camAt(tilt);
    const narrow = W / H < 1 ? 1.15 : 1;
    cam.position.set(target.x, target.y + ch * narrow, target.z + cd * narrow);
    chaseK += ((inChase() ? 1 : 0) - chaseK) * Math.min(1, dt * 2.2);
    if (chaseK > .01){
      const a = avatar.position, ry = avatar.rotation.y, back = W / H < 1 ? 6.4 : 5.2;
      _cp.set(a.x - Math.sin(ry) * back, a.y + 2.7, a.z - Math.cos(ry) * back); _cl.set(a.x + Math.sin(ry) * 2.5, a.y + 1.1, a.z + Math.cos(ry) * 2.5);
      if (chaseK < .05 || chasePos.lengthSq() === 0){ chasePos.copy(_cp); chaseLook.copy(_cl); }
      chasePos.lerp(_cp, Math.min(1, dt * 4)); chaseLook.lerp(_cl, Math.min(1, dt * 5));
      cam.position.lerp(chasePos, chaseK); _cl.copy(target).lerp(chaseLook, chaseK); cam.lookAt(_cl);
    } else cam.lookAt(target);
    if (warp){ // שער: המצלמה עולה ורואים את כל העיר, ואז יורדת אל השער שיוצאים ממנו
      const e = (performance.now() - warp.t0) / 1000, sm = x => x * x * (3 - 2 * x);
      const k = window.__kgWarpHold ? 1 : e < .9 ? sm(e / .9) : e < 1.4 ? 1 : e < 2.4 ? 1 - sm((e - 1.4) / 1) : 0;
      _wo.set(0, 215 * (W / H < 1 ? 1.35 : 1), 100); _wl.set(0, 0, 0);
      cam.position.lerp(_wo, k); _wt.copy(target).lerp(_wl, k); cam.lookAt(_wt);
      scene.fog.far = Math.max(scene.fog.far, 140 + 560 * k); scene.fog.near = scene.fog.far * .6;
      warp.beams?.forEach(b => { b.material.opacity = .55 * k; });
      if (e >= 2.4 && !window.__kgWarpHold){ warp.beams?.forEach(b => { scene.remove(b); b.geometry.dispose(); b.material.dispose(); }); warp = null; } }
    cam.aspect = W / H; cam.updateProjectionMatrix();
    sun.position.set(target.x - 14, 30, target.z + 12); sun.target.position.copy(target);
  }
  placeCam();

  // ---------- המצלמה מסתובבת כשבניין מסתיר אותי ----------
  // בודקים קו מהמצלמה לדמות מול הבניינים. אם מוסתר, מחפשים זווית פנויה קרובה ומסתובבים אליה בהדרגה.
  // כשהזווית הרגילה (מדרום) פנויה שוב כמה שניות, חוזרים אליה.
  function segHitsBox(a, b, s){
    let t0 = 0, t1 = 1;
    for (const [p, q, lo, hi] of [[a.x, b.x, s.x - s.hw, s.x + s.hw], [a.y, b.y, 0, s.h], [a.z, b.z, s.z - s.hd, s.z + s.hd]]){
      const d = q - p;
      if (Math.abs(d) < 1e-6){ if (p < lo || p > hi) return false; continue; }
      let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
    }
    return true;
  }
  const _a = V(0, 0, 0), _b = V(0, 0, 0);
  function hidden(tl){
    const p = inCar ? inCar.g.position : avatar.position, narrow = W / H < 1 ? 1.15 : 1, [ch, cd] = camAt(tl);
    _b.set(p.x, p.y + .9, p.z);
    _a.set(target.x, target.y + ch * narrow, target.z + cd * narrow);
    for (const s of solids) if (s.h && s.h > p.y + .5 && Math.abs(s.x - p.x) < 30 && Math.abs(s.z - p.z) < 30 && segHitsBox(_a, _b, s)) return true;
    return false;
  }
  function checkView(now){
    if (now - occT < 200) return; occT = now;
    if (chaseK > .5){ wantTilt = 0; return; }
    // מוסתר? המצלמה עולה ומסתכלת יותר מלמעלה, עד שרואים. פנוי 2 שניות במבט הרגיל? חוזרת
    if (!hidden(0)){ if (!clearAt0) clearAt0 = now; if (wantTilt && now - clearAt0 > 2000) wantTilt = 0; return; }
    clearAt0 = 0;
    for (const tl of [.5, .8, 1]) if (tl >= wantTilt && !hidden(tl)){ wantTilt = tl; return; }
    wantTilt = 1;
  }

  // ---------- שליטה ----------
  const onKey = e => {
    if (host.offsetParent === null || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || !document.getElementById('modal')?.hidden) return;
    const k = e.key.toLowerCase();
    const map = { arrowup: 'u', arrowdown: 'd', arrowleft: 'l', arrowright: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
    if (map[k]){ e.preventDefault(); if (e.type === 'keydown') keys.add(map[k]); else keys.delete(map[k]); }
    else if (k === ' ' && e.type === 'keydown'){ e.preventDefault(); action(); }
    else if (k === 'enter' && e.type === 'keydown'){ e.preventDefault(); o.onChat?.(); }
    else if (k === 'h' && e.type === 'keydown' && inCar){ e.preventDefault(); horn(); }
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  const onBlur = () => keys.clear(); window.addEventListener('blur', onBlur);
  let frozen = false;
  // חלון פתוח (חידה, חנות, תיק, מפה): הדמות עוצרת, ומשחררים מקשים שנשארו לחוצים
  const uiBlocked = () => ['modal', 'ct-shop', 'ct-qbox', 'ct-tmap'].some(id => { const e = document.getElementById(id); return e && !e.hidden; });
  function moveVec(){
    if (frozen) return { x: 0, y: 0 };
    if (uiBlocked()){ keys.clear(); joy.x = joy.y = 0; return { x: 0, y: 0 }; }
    if (warp) return { x: 0, y: 0 };
    let x = joy.x, y = joy.y;
    if (keys.size){ x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); const l = Math.hypot(x, y); if (l){ x /= l; y /= l; } }
    return { x, y };
  }
  function msg(t){ if (t) o.onMsg?.(t); }

  // רווח / ✋: נכנסים לרכב הקרוב או יוצאים ממנו
  function action(){
    if (htr?.riding){ if (htr.dir < 0) htr.turn(); else htr.jump(); return; }
    if (inCar?.T.horse && wq?.active){ horseJump(); return; }
    if (dig){ digStroke(); return; }
    if (!inCar && htr?.nearHitch(avatar.position)){ htr.start(1); return; }
    if (frozen){ o.onSkip?.(); return; }
    if (inCar){ exitCar(); return; }
    const best = nearCar();
    if (best){ enterCar(best); return; }
    jump();
  }
  // מה יעשה ✋ / רווח עכשיו: לצאת מהרכב, להיכנס לרכב, או לקפוץ
  function nearCar(){ let best = null, bd = 2.6; for (const c of cars){ if (c.kind === 'npc' || c.taken || Math.abs((c.y || 0) - avatar.position.y) > .5 || climb || vy) continue; const d = Math.hypot(c.x - avatar.position.x, c.z - avatar.position.z) - (c.T.boat ? 3 : c.T.len / 2); if (d < bd){ bd = d; best = c; } } return best; }
  function actionKind(){ if (htr?.riding) return htr.dir < 0 ? 'back' : 'jump'; if (inCar?.T.horse && wq?.active) return 'jump'; if (!inCar && !dig && htr?.nearHitch(avatar.position)) return 'horse'; if (!inCar && !dig && nearCar()?.T.horse) return 'horse'; return dig ? 'dig' : inCar ? (inCar.T.heli && inCar.y > (inCar.pad?.y ?? 0) + .2 ? 'land' : 'exit') : nearCar() ? (nearCar().T.heli ? 'heli' : 'car') : 'jump'; }
  function enterCar(c){
    if (c.T.boat && questStep < 4){ msg('🔒 הספינה נעולה. צריך את המפתחות שלה 🔑'); o.onShipLocked?.(); return; }
    if (c.T.heli){ inCar = c; c.speed = 0; c.target = CRUISE; c.landing = null; avatar.visible = false; o.onHeli?.(); msg(c.T.sky ? '🛸 ממריאים! ✋ / רווח כדי לנחות, בכל מקום פנוי' : '🚁 ממריאים! אפשר לנחות רק במנחתי מסוקים (H) על הגגות. ✋ / רווח מעל מנחת כדי לנחות'); return; }
    if (c.T.boat){ inCar = c; c.speed = 0; avatar.visible = false; c.dest = Math.hypot(c.x - ISLAND_DOCK.x, c.z - ISLAND_DOCK.z) < Math.hypot(c.x - HARBOR_DOCK.x, c.z - HARBOR_DOCK.z) ? 'harbor' : 'island'; msg('⛵ מפליגים! שוטו לצפון-מערב, עד האי. ✋ / רווח ליד רציף כדי לרדת'); return; }
    inCar = c; c.kind = c.kind === 'mine' ? 'mine' : 'driven'; c.speed = 0;
    avatar.visible = !!c.T.open; msg(c.T.horse ? (c.kind === 'mine' ? '🐎 רוכבים על הסוס שלך! רווח / ✋ כדי לרדת' : '🐎 רוכבים! רווח / ✋ כדי לרדת') : c.kind === 'mine' ? `🚗 נוסעים ב${c.T.name} שלך!` : `🚗 נוסעים! רווח / ✋ כדי לצאת`);
  }
  function exitCar(){
    const c = inCar; if (Math.abs(c.speed) > 2){ msg('קודם לעצור 🛑'); return; }
    if (c.T.heli){
      // במסוק: מעל מנחת? נוחתים (ואז יוצאים). אחרת אי אפשר
      if (c.y > (c.pad?.y ?? 0) + .2 || c.target > c.y){
        const pad = pads.filter(p => Math.hypot(p.x - c.x, p.z - c.z) < 7).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
        if (!pad && c.T.sky){
          // המכונית המעופפת: נוחתת על הקרקע בכל מקום פנוי (לא על בניין, לא בים)
          if (blocked(c.x, c.z, 1.2, 0) || Math.abs(c.x) > E || Math.abs(c.z) > E){ msg('🛸 אי אפשר לנחות כאן. צריך מקום פנוי בעיר'); return; }
          c.landing = { x: c.x, z: c.z, y: 0 }; c.target = 0; msg('🛬 נוחתים...'); return; }
        if (!pad){ msg('🚁 אפשר לנחות רק במנחת מסוקים: העיגולים עם H על הגגות'); return; }
        c.landing = pad; c.target = pad.y; msg('🛬 נוחתים...'); return;
      }
      inCar = null; c.speed = 0; avatar.visible = true;
      avatar.position.set(c.x + Math.cos(c.ry) * 2.2, c.pad.y, c.z - Math.sin(c.ry) * 2.2); avatar.rotation.set(0, c.ry, 0); onRoof = c.pad.solid || null; vy = 0; restPose();
      return;
    }
    if (c.T.boat){
      // יורדים מהספינה רק ליד רציף: במפרץ או באי
      const dock = [HARBOR_DOCK, ISLAND_DOCK].find(d => Math.hypot(c.x - d.x, c.z - d.z) < 9);
      if (!dock){ msg('⚓ צריך להגיע לרציף כדי לרדת מהספינה'); return; }
      c.speed = 0; inCar = null; avatar.visible = true; avatar.position.set(dock.x, 0, dock.z); avatar.rotation.set(0, dock === ISLAND_DOCK ? Math.atan2(ISLAND.x - dock.x, ISLAND.z - dock.z) : Math.PI / 2, 0); restPose();
      if (dock === ISLAND_DOCK) o.onQuest?.('island');
      return;
    }
    // יוצאים לצד הרכב שיש בו מקום
    const s = Math.sin(c.ry), co = Math.cos(c.ry), side = c.T.w / 2 + .7;
    const opts = [[co, -s], [-co, s], [s, co], [-s, -co]].map(([a, b]) => [c.x + a * side, c.z + b * side]);
    const spot = opts.find(([x, z]) => !blocked(x, z, .3)) || opts[0];
    avatar.position.set(spot[0], 0, spot[1]); avatar.rotation.set(0, c.ry, 0); avatar.visible = true;
    if (c.kind === 'driven') c.kind = 'parked';
    c.speed = 0; inCar = null; restPose();
  }
  function restPose(){ U.legs.forEach(l => l.rotation.set(0, 0, 0)); U.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? 1 : -1) * .32; }); }

  // ---------- הליכה, קפיצה, סולמות וגגות ----------
  let vy = 0, climb = null, para = false, onRoof = null;
  const grounded = () => !climb && vy === 0;
  function jump(){ if (!grounded()) return; vy = 7.2; o.onJump?.(); }
  function walk(dt, t, v, face = true){
    if (climb) return;
    const mag = Math.min(1, Math.hypot(v.x, v.y)), dir = V(v.x, 0, -v.y).normalize(), step = (para ? 2.4 : 4.6) * mag * dt, y = avatar.position.y;
    // סולם: למטה, הולכים אל הקיר. למעלה, על הגג ליד הסולם, הולכים לכיוון הרחוב
    if (grounded() && y < .3 && dir.z < -.5){ const L = ladders.find(l => Math.abs(avatar.position.x - l.x) < .8 && Math.abs(avatar.position.z - l.zb) < 1); if (L){ climb = { L, up: true }; avatar.position.x = L.x; avatar.position.z = L.zb; avatar.rotation.y = Math.PI; return; } }
    if (grounded() && onRoof && dir.z > .5){ const L = ladders.find(l => l.solid === onRoof && Math.abs(avatar.position.x - l.x) < .9 && Math.abs(avatar.position.z - l.zt) < 1.1); if (L){ climb = { L, up: false }; avatar.position.x = L.x; avatar.position.z = L.zb; avatar.rotation.y = Math.PI; return; } }
    const nx = avatar.position.x + dir.x * step, nz = avatar.position.z + dir.z * step;
    // כבר צמודים לקיר (למשל אחרי ריחוף)? מותר לזוז, רק לא עמוק יותר פנימה
    const stuckNow = blocked(avatar.position.x, avatar.position.z, .25, y);
    const free = (x, z) => (stuckNow ? !blocked(x, z, 0, y) : !blocked(x, z, .25, y)) && (y > .6 || !cars.some(c => c !== inCar && !c.T.heli && inCarBox(c, x, z, .15)));
    if (free(nx, avatar.position.z)) avatar.position.x = nx;
    if (free(avatar.position.x, nz)) avatar.position.z = nz;
    if (face){ const ang = Math.atan2(dir.x, dir.z); avatar.rotation.y += angDiff(ang, avatar.rotation.y) * Math.min(1, dt * 14); }
    if (para || vy) return;
    U.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 13 + i * Math.PI) * .75 * mag);
    U.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 13 + i * Math.PI) * .6 * mag; a.rotation.z = (i ? 1 : -1) * .3; });
    U.body.position.y = Math.abs(Math.sin(t * 13)) * .05 * mag;
  }
  // מטריה (מצנח): נפתחת כשנופלים מגובה
  const umbrella = new THREE.Group();
  { const top = mesh(new THREE.SphereGeometry(.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ff7043', { r: .6, side: THREE.DoubleSide })); top.position.y = 1.45; umbrella.add(top);
    umbrella.add(mesh(new THREE.CylinderGeometry(.03, .03, .9, 6), mat('#5d4037'), V(0, 1.05, 0))); umbrella.visible = false; scene.add(umbrella); }
  // ביטחון: אם הדמות בתוך קיר של בניין (גבוה ממנה), דוחפים אותה החוצה לצד הקרוב
  function unstick(){
    const a = avatar.position;
    for (const s of solids){
      if (s.h && s.h <= a.y + .05) continue;
      const dx = a.x - s.x, dz = a.z - s.z, ix = s.hw - Math.abs(dx), iz = s.hd - Math.abs(dz);
      if (ix > 0 && iz > 0){ if (ix < iz) a.x = s.x + Math.sign(dx || 1) * (s.hw + .35); else a.z = s.z + Math.sign(dz || 1) * (s.hd + .35); }
    }
  }
  function stepVertical(dt, t){
    if (inCar || htr?.riding){ vy = 0; para = false; onRoof = null; umbrella.visible = false; return; }
    const a = avatar.position;
    if (climb){
      const L = climb.L; a.y += (climb.up ? 2.8 : -3.2) * dt;
      U.arms.forEach((r, i) => { r.rotation.x = -2.4 + Math.sin(t * 10 + i * Math.PI) * .4; r.rotation.z = (i ? 1 : -1) * .2; });
      U.legs.forEach((l, i) => l.rotation.x = -.5 + Math.sin(t * 10 + i * Math.PI) * .5);
      if (climb.up && a.y >= L.h){ a.y = L.h; a.z = L.zt; onRoof = L.solid; climb = null; restPose(); o.onRoof?.(); }
      else if (!climb.up && a.y <= 0){ a.y = 0; a.z = L.zb + .3; onRoof = null; climb = null; restPose(); }
      return;
    }
    unstick();
    const sup = support(a.x, a.z, a.y);
    if (vy === 0 && a.y > sup.h + .02){                       // הלכו מעבר לקצה: מתרחקים קצת מהקיר ומתחילים ליפול
      vy = -.01;
      const s = onRoof; if (s){ const dx = a.x - s.x, dz = a.z - s.z, ox = Math.abs(dx) - s.hw, oz = Math.abs(dz) - s.hd;
        if (ox > oz) a.x = s.x + Math.sign(dx) * Math.max(Math.abs(dx), s.hw + .4); else a.z = s.z + Math.sign(dz) * Math.max(Math.abs(dz), s.hd + .4); }
      onRoof = null;
    }
    if (vy !== 0){
      vy = para ? -2.4 : vy - 20 * dt;
      if (!para && vy < 0 && a.y - sup.h > 2.2){ para = true; o.onPara?.(); }
      a.y += vy * dt;
      if (a.y <= sup.h){
        a.y = sup.h; onRoof = sup.sol; const fell = vy; vy = 0; para = false;
        // טרמפולינה על גג: קופצים גבוה
        const tr = extras.find(e => e.kind === 'tramp' && Math.abs(e.y - a.y) < .3 && Math.hypot(e.x - a.x, e.z - a.z) < 1.6);
        if (tr && fell < -3){ vy = 12; o.onJump?.(); }
      } else { U.legs.forEach(l => l.rotation.x = para ? .2 : -.4); U.arms.forEach((r, i) => { r.rotation.x = para ? -2.9 : -.8; r.rotation.z = (i ? 1 : -1) * (para ? .1 : .9); }); }
    }
    umbrella.visible = para; if (para){ umbrella.position.set(a.x, a.y, a.z); umbrella.rotation.y = t; }
  }

  // ---------- כוכבים: כל יום כוכבים במקומות אחרים בעיר (גם על גגות) ----------
  const starGeo = (() => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++){ const r = i % 2 ? .18 : .42, an = i / 10 * Math.PI * 2 - Math.PI / 2; const x = Math.cos(an) * r, y = Math.sin(an) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); } sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }); })();
  // מקומות אפשריים: גגות, גנים ופינות רחוב. בוחרים 12 לפי התאריך, כך שכל יום הם במקום אחר
  const cands = [...extras.filter(e => e.kind === 'roofstar').map(e => ({ x: e.x, z: e.z, y: e.y })),
    ...PL.filter(p => p.kind === 'park').map(p => { const c = blockCenter(p.bx, p.bz); return { x: c.x + 4.5, z: c.z - 4.5, y: .2 }; }),
    ...[[1, 1], [3, 2], [5, 3], [2, 5], [4, 4], [1, 4]].map(([i, j]) => ({ x: roadAt(i) + 5.6, z: roadAt(j) + 5.6, y: .16 }))];
  let seed = [...String(o.stars?.seed || 'x')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rand = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const pool = cands.map((c, i) => ({ ...c, id: i, k: rand() })).sort((a, b) => a.k - b.k).slice(0, 12);
  const got = o.stars?.got || new Set();
  const stars = pool.map(st => ({ ...st, got: got.has(st.id) })).map(st => { const m = mesh(starGeo, mat('#ffd54f', { e: '#ffb300', ei: .6, r: .3, m: .3 })); m.position.set(st.x, st.y + .9, st.z); m.visible = !st.got; scene.add(m); return { ...st, m }; });
  function stepStars(t){
    for (const st of stars){ if (!st.m.visible) continue; st.m.rotation.y = t * 2.5; st.m.position.y = st.y + .9 + Math.sin(t * 3 + st.x) * .12;
      const p = inCar ? inCar.g.position : avatar.position;
      if (Math.hypot(p.x - st.x, p.z - st.z) < 1.2 && Math.abs((inCar ? (inCar.T.heli ? inCar.y : 0) : p.y) - st.y) < 1.2){ st.m.visible = false; o.onStar?.(st.id); } }
  }

  // ---------- הולכי רגל: מסתובבים על המדרכות ומנופפים כשמתקרבים ----------
  const peds = [];
  [[0, 1], [1, 3], [4, 0], [5, 2], [2, 4], [4, 5], [0, 5], [5, 4]].forEach(([bx, bz], i) => {
    const root = buildAvatar(defaultLook({ id: 'ped' + i }), {}, items); root.scale.setScalar(S); scene.add(root);
    const c = blockCenter(bx, bz), h = 7.5 - .45, path = [[c.x - h, c.z - h], [c.x + h, c.z - h], [c.x + h, c.z + h], [c.x - h, c.z + h]];
    const k = i % 4; root.position.set(path[k][0], 0, path[k][1]); peds.push({ root, path, k: (k + 1) % 4, dirn: i % 2 ? 1 : -1, said: 0 });
  });
  function stepPeds(dt, t, now){
    const me = inCar ? inCar.g.position : avatar.position;
    for (const pd of peds){
      const r = pd.root, U2 = r.userData, near = Math.hypot(me.x - r.position.x, me.z - r.position.z) < 3.5 && me.y < 1;
      // רכב מולי על המדרכה? עוצרים
      const stop = cars.some(c => c.speed && Math.hypot(c.x - r.position.x, c.z - r.position.z) < c.T.len / 2 + 1);
      // מתקרבים: עוצרים לנפנף שנייה וחצי, ואז ממשיכים ללכת (לא חוסמים את המדרכה)
      if (near && !pd.greetUntil && now - (pd.greetEnd || 0) > 8000) pd.greetUntil = now + 1500;
      if (pd.greetUntil && now > pd.greetUntil){ pd.greetUntil = 0; pd.greetEnd = now; }
      if (pd.greetUntil){ r.rotation.y += angDiff(Math.atan2(me.x - r.position.x, me.z - r.position.z), r.rotation.y) * Math.min(1, dt * 6); U2.arms[1].rotation.z = 2.5 + Math.sin(t * 9) * .35; U2.legs.forEach(l => l.rotation.x *= .8);
        if (now - pd.said > 9000){ pd.said = now; const h = o.hints?.() || {}, lines = ['👋 שלום!', '😊 היי!', '🌞 יום יפה!', '👋 מה נשמע?',
          ...(h.pirate ? ['🏴‍☠️ שמעתי שיש קפטן זקן בנמל, עם סיפור על אוצר...', '⚓ הלכת פעם למפרץ? בפינה הצפון-מערבית'] : []),
          ...(h.bip ? ['🌠 ראית מה נפל מהשמיים לגן הגדול?!', '👽 אומרים שבגן הגדול יש משהו שמצפצף...'] : []),
          ...(h.crown ? ['👑 שמעת? גנבו את הכתר מהכיכר!', '👮 השוטרת בכיכר מחפשת עזרה...'] : []),
          ...(h.luna ? ['🎡 שמעתי מוזיקה של קרוסלה מהלונה פארק הסגור... בלילה!', '🎠 אומרים שבלונה פארק הישן יש מישהו...'] : [])];
        say(pd, lines[Math.floor(Math.random() * lines.length)]); } continue; }
      U2.arms[1].rotation.z = .32;
      if (stop) continue;
      const [tx, tz] = pd.path[pd.k], dx = tx - r.position.x, dz = tz - r.position.z, d = Math.hypot(dx, dz), st = 1.5 * dt;
      if (d < st){ r.position.x = tx; r.position.z = tz; pd.k = (pd.k + pd.dirn + 4) % 4; }
      else { r.position.x += dx / d * st; r.position.z += dz / d * st; r.rotation.y += angDiff(Math.atan2(dx, dz), r.rotation.y) * Math.min(1, dt * 8); }
      U2.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 8 + i * Math.PI) * .5); U2.arms[0].rotation.x = Math.sin(t * 8) * .4;
    }
  }
  function horn(){ if (!inCar) return; o.onHorn?.(); for (const pd of peds) if (Math.hypot(pd.root.position.x - inCar.x, pd.root.position.z - inCar.z) < 8) say(pd, '😮'); }

  // ---------- נהיגה ----------
  // הכיוון של הג'ויסטיק = לאן הרכב נוסע. הרכב מסתובב אליו בהדרגה. אי אפשר לדרוס: עוצרים לפני אנשים
  function carBlocked(c, x, z, ry){
    const cs = carCorners(c, x, z, ry);
    if (c.T.boat) return cs.some(([px, pz]) => !isWater(px, pz));
    return cs.some(([px, pz]) => blocked(px, pz, 0, c.y || 0)) ||
      cars.some(o2 => o2 !== c && !o2.T.heli && Math.hypot(o2.x - x, o2.z - z) < (o2.T.len + c.T.len) / 2 && cs.some(([px, pz]) => inCarBox(o2, px, pz, .05)));
  }
  // ביטחון: רכב שנכנס לקיר (או לרכב אחר) נדחף החוצה לצד הקרוב
  function unstickCar(c){
    for (let k = 0; k < 4 && carBlocked(c, c.x, c.z, c.ry); k++){
      let best = null;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]])
        for (let d = .2; d <= 3; d += .2) if (!carBlocked(c, c.x + dx * d, c.z + dz * d, c.ry)){ if (!best || d < best.d) best = { dx, dz, d }; break; }
      if (!best) return;
      c.x += best.dx * best.d; c.z += best.dz * best.d;
    }
  }
  // רכב תקוע בין קיר לרכב (לא זז ולא מסתובב): מזיזים אותו קצת למקום שאפשר גם להסתובב בו
  function unwedge(c){
    for (let d = .3; d <= 3.6; d += .3) for (let k = 0; k < 16; k++){
      const a = k / 16 * Math.PI * 2, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d;
      if (!carBlocked(c, x, z, c.ry) && !carBlocked(c, x, z, c.ry + .5) && !carBlocked(c, x, z, c.ry - .5)){ c.x = x; c.z = z; return true; }
    }
    return false;
  }
  // טיסה במסוק: ממריאים לגובה, טסים לכל כיוון מעל הבניינים, ונוחתים רק על מנחת
  function fly(dt, v){
    const c = inCar, mag = Math.min(1, Math.hypot(v.x, v.y)), rot = c.g.userData;
    const vClimb = c.target > c.y ? 7 : 5; c.y += Math.max(-vClimb * dt, Math.min(vClimb * dt, c.target - c.y));
    const high = c.y > TALLEST.h + 2;
    if (c.landing){
      // מתיישרים מעל המנחת ויורדים
      c.x += (c.landing.x - c.x) * Math.min(1, dt * 2.5); c.z += (c.landing.z - c.z) * Math.min(1, dt * 2.5); c.speed *= .9;
      if (Math.abs(c.y - c.landing.y) < .02){ c.y = c.landing.y; c.pad = c.landing; c.landing = null; exitCar(); return; }
    } else if (high && mag > .15){
      const ang = Math.atan2(v.x, -v.y); c.ry += angDiff(ang, c.ry) * Math.min(1, dt * 2.5);
      c.speed += (c.T.max * mag - c.speed) * Math.min(1, dt * 1.5);
    } else c.speed *= Math.max(0, 1 - dt * 1.5);
    const nx = c.x + Math.sin(c.ry) * c.speed * dt, nz = c.z + Math.cos(c.ry) * c.speed * dt;
    if (Math.abs(nx) < 280 && Math.abs(nz) < 280){ c.x = nx; c.z = nz; } else c.speed = 0;
    rot.rotor.rotation.y += (c.y > (c.pad?.y ?? 0) + .05 || c.target > c.y ? 28 : 4) * dt; rot.tail.rotation.x += 30 * dt;
    c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(Math.min(.25, c.speed * .015), c.ry, 0, 'YXZ');
    avatar.position.set(c.x, c.y, c.z); avatar.rotation.y = c.ry;
  }
  function drive(dt, v){
    const c = inCar, T = c.T, mag = Math.min(1, Math.hypot(v.x, v.y));
    if (mag <= .15) c.revT = 0;
    let want = 0;
    if (mag > .15){
      const ang = Math.atan2(v.x, -v.y), da = angDiff(ang, c.ry);
      // הכיוון כמעט הפוך: נוסעים אחורה לשם (כמו רוורס), והאחורה של הרכב פונה אליו
      const back = Math.abs(da) > 2.3 || (c.speed < -.5 && Math.abs(da) > 1.4);
      const aim = back ? angDiff(ang, c.ry + Math.PI) : da;
      const turn = Math.min(1, Math.abs(c.speed) / 4 + .35) * 2.6 * dt;
      const nry = c.ry + Math.max(-turn, Math.min(turn, aim));
      // מסתובבים רק אם הרכב לא ייכנס לקיר בגלל הסיבוב
      let turned = true;
      if (!carBlocked(c, c.x, c.z, nry) || carBlocked(c, c.x, c.z, c.ry)) c.ry = nry; else turned = false;
      want = back ? -5 * mag : T.max * mag * (1 - Math.min(.7, Math.abs(da) / 2.2));
      // תקועים מול קיר ולא מצליחים להסתובב: נוסעים קצת אחורה לבד, ואז ממשיכים
      if (!back && !turned && Math.abs(aim) > .15 && carBlocked(c, c.x + Math.sin(c.ry) * .3, c.z + Math.cos(c.ry) * .3, c.ry)) c.revT = .8;
      if (c.revT > 0){ c.revT -= dt; want = -4; }
    }
    const acc = Math.abs(want) > Math.abs(c.speed) && Math.sign(want || 1) === Math.sign(c.speed || want || 1) ? 9 : 14;
    c.speed += Math.max(-acc * dt, Math.min(acc * dt, want - c.speed));
    // אנשים מקדימה: עוצרים (אחורה מותר)
    const fx = Math.sin(c.ry), fz = Math.cos(c.ry);
    for (const [px, pz] of people()){
      const dx = px - c.x, dz = pz - c.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      if (ahead > 0 && ahead < T.len / 2 + 1.6 + Math.max(0, c.speed) * .12 && side < T.w / 2 + .6){ if (c.speed > 1) beepHorn(); c.speed = Math.min(c.speed, 0); }
      if (ahead < 0 && -ahead < T.len / 2 + 1.2 && side < T.w / 2 + .6) c.speed = Math.max(c.speed, 0);
    }
    const nx = c.x + fx * c.speed * dt, nz = c.z + fz * c.speed * dt;
    if (carBlocked(c, nx, nz, c.ry)){
      if (Math.abs(c.speed) > 4 && performance.now() - bumpT > 600){ bumpT = performance.now(); o.onBump?.(); }
      c.speed = -c.speed * .25; if (want > 0 && mag > .15) c.revT = .6;
      unstickCar(c);
    } else { c.x = nx; c.z = nz; }
    // רוצים לזוז אבל הרכב לא זז ולא מסתובב יותר מחצי שנייה: משחררים אותו
    if (mag > .15 && Math.hypot(c.x - (c.px ?? c.x), c.z - (c.pz ?? c.z)) < .002 && Math.abs(c.ry - (c.pry ?? c.ry)) < .002){ c.stuckT = (c.stuckT || 0) + dt; if (c.stuckT > .5){ c.stuckT = 0; unwedge(c); } }
    else c.stuckT = 0;
    c.px = c.x; c.pz = c.z; c.pry = c.ry;
    if (c.vy || c.y > 0){ c.vy -= 20 * dt; c.y += c.vy * dt; if (c.y <= 0){ c.y = 0; c.vy = 0; } }
    c.g.position.set(c.x, c.T.boat ? Math.sin(performance.now() / 600) * .12 : (c.y || 0), c.z); c.g.rotation.y = c.ry;
    c.g.userData.wheels.forEach(w => w.rotation.x += c.speed * dt * 2.5);
    if (c.g.userData.legs) stepHorse(c.g, c.speed, dt);
    avatar.position.set(c.x, 0, c.z); avatar.rotation.y = c.ry;
    if (T.horse){ const seat = c.g.userData.seat; avatar.position.set(c.x - Math.sin(c.ry) * .05, seat.y - HIP + .1 + c.g.userData.body.position.y + (c.y || 0), c.z - Math.cos(c.ry) * .05); U.legs.forEach((l, i) => { l.rotation.x = -.35; l.rotation.z = (i ? 1 : -1) * .55; }); U.arms.forEach(a => { a.rotation.x = -1.1; a.rotation.z = 0; }); }
    else if (T.open){ const seat = c.g.userData.seat; avatar.position.set(c.x - Math.sin(c.ry) * .2, seat.y - HIP + .1, c.z - Math.cos(c.ry) * .2); U.legs.forEach(l => l.rotation.x = -1.2); U.arms.forEach(a => { a.rotation.x = -1.2; a.rotation.z = 0; }); }
  }
  let hornT = 0;
  // במרדף במערב: הסוס קופץ (מעל ערימות שחת)
  function horseJump(){ const c = inCar; if (!c || (c.y || 0) > .01) return; c.vy = 7.4; c.y = .001; o.onJump?.(); }
  function beepHorn(){ const n = performance.now(); if (n - hornT > 1200){ hornT = n; o.onHorn?.(); } }

  // ---------- תנועה ----------
  function stepNpcs(dt){
    const ppl = people(), movers = [...cars.filter(c => c.kind === 'npc' || (c === inCar && !c.T.heli)), ...[...others.values()].filter(x => x.car).map(x => ({ x: x.car.position.x, z: x.car.position.z }))];
    for (const c of npcs){
      const [dx, dz] = c.d;
      // משהו מקדימה בנתיב? מאטים ועוצרים
      let stop = false;
      const check = (px, pz, len = 1) => { const ax = px - c.lx, az = pz - c.lz, ahead = ax * dx + az * dz, side = Math.abs(ax * dz - az * dx); return ahead > 0 && ahead < c.T.len / 2 + 2.2 + len && side < 1.6; };
      for (const [px, pz] of ppl) if (check(px, pz)){ stop = true; break; }
      if (!stop) for (const m of movers) if (m !== c && check(m.x, m.z, (m.T?.len || 3) / 2)){ stop = true; break; }
      // רכב חונה באמצע הנתיב: עוצרים, ואחרי 3 שניות מסתובבים ונוסעים לכיוון השני
      let parkedAhead = false;
      if (!stop) for (const m of cars) if (m !== c && m.kind !== 'npc' && m !== inCar && check(m.x, m.z, m.T.len / 2)){ stop = true; parkedAhead = true; break; }
      c.wait = parkedAhead ? (c.wait || 0) + dt : 0;
      if (c.wait > 3){ c.wait = 0; c.d = [-dx, -dz]; if (dx){ c.lz = c.lz - 2 * dx * LANE; } else { c.lx = c.lx + 2 * dz * LANE; } continue; }
      const want = stop ? 0 : c.T.max * .55;
      c.speed += Math.max(-12 * dt, Math.min(5 * dt, want - c.speed));
      const step = c.speed * dt;
      // צמתים: כשעוברים את מרכז הצומת, בוחרים לאן להמשיך
      const along = dx ? c.lx : c.lz, next = along + (dx || dz) * step;
      const idx = Math.round((along + HALF) / CELL), cross = -HALF + idx * CELL;
      if ((along - cross) * (dx || dz) < 0 && (next - cross) * (dx || dz) >= 0){
        const i = idx, j = dx ? Math.round((c.lz + HALF) / CELL) : Math.round((c.lx + HALF) / CELL);
        const ix = dx ? i : j, iz = dx ? j : i;   // הצומת (מספר כביש אנכי, אופקי)
        const opts = [[dx, dz], [-dz, dx], [dz, -dx]].filter(([a, b]) => { const nx2 = ix + a, nz2 = iz + b; return nx2 >= 0 && nx2 <= NB && nz2 >= 0 && nz2 <= NB && !(west && HAY_EDGES.includes(a ? `h${Math.min(ix, nx2)},${iz}` : `v${ix},${Math.min(iz, nz2)}`)); });
        const pick = opts.length ? (Math.random() < .55 && opts.some(d => d[0] === dx && d[1] === dz) ? [dx, dz] : opts[Math.floor(Math.random() * opts.length)]) : [-dx, -dz];
        const ax = roadAt(ix), az = roadAt(iz);
        c.d = pick;
        if (pick[0]){ c.lx = ax; c.lz = az + pick[0] * LANE; } else { c.lz = az; c.lx = ax + (-pick[1]) * LANE; }
      } else { c.lx += dx * step; c.lz += dz * step; }
      // ציור חלק: הרכב "מחליק" לנתיב ולכיוון החדשים
      c.x += (c.lx - c.x) * Math.min(1, dt * 6); c.z += (c.lz - c.z) * Math.min(1, dt * 6);
      c.ry += angDiff(Math.atan2(c.d[0], c.d[1]), c.ry) * Math.min(1, dt * 5);
      c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.ry;
      c.g.userData.wheels.forEach(w => w.rotation.x += c.speed * dt * 2.5);
      if (c.g.userData.horse) stepHorse(c.g.userData.horse, c.speed, dt);
    }
  }

  // ---------- המשימות (רק בעיר הישנה; בעיר העתיד הן נבנות אבל מוסתרות ולא פעילות) ----------
  const kids0 = scene.children.length, sol0 = solids.length, cars0 = cars.length;
  // ---------- משימת אי המטמון ----------
  // הקפטן ברציף, ארבע תחנות חידות באי, מקום החפירה, והמפתחות על הגג הכי גבוה בעיר
  const captain = buildAvatar(defaultLook({ id: 'captain-silver' }), {}, items); captain.scale.setScalar(S * 1.1); captain.position.set(-88.5, .2, -68.8); captain.rotation.y = Math.PI / 2; scene.add(captain);
  { const hat = new THREE.Group(); hat.add(mesh(new THREE.CylinderGeometry(.55, .6, .25, 3), mat('#212121'), V(0, 0, 0))); hat.add(mesh(new THREE.SphereGeometry(.12, 8, 6), mat('#fafafa'), V(0, .05, .35))); hat.position.y = 1.95; hat.rotation.y = Math.PI / 6; captain.add(hat);
    const parrot = new THREE.Group(); parrot.add(mesh(new THREE.SphereGeometry(.18, 10, 8), mat('#43a047'), V(0, 0, 0))); parrot.add(mesh(new THREE.SphereGeometry(.12, 10, 8), mat('#e53935'), V(0, .2, .05))); parrot.add(mesh(new THREE.ConeGeometry(.05, .12, 6), mat('#ffb300'), V(0, .2, .18), [Math.PI / 2, 0, 0])); parrot.position.set(.55, 1.55, 0); captain.add(parrot); captain.userData.parrot = parrot; }
  const capKey = { root: captain, h: 2.1 };
  const spots = [{ kind: 'captain', x: -86.6, z: -68.8, r: 1.6 }, ...STATIONS.map(st => ({ kind: 'station', n: st.n, x: island.stations[st.n].front.x, z: island.stations[st.n].front.z, r: 1.3 })), { kind: 'dig', x: DIG.x, z: DIG.z, r: 1.4 }];
  let inSpot = null;
  const tallest = TALLEST;
  const keyObj = new THREE.Group();
  { const km = mat('#ffd54f', { m: .9, r: .2, e: '#ffb300', ei: .5 }); keyObj.add(mesh(new THREE.TorusGeometry(.32, .09, 10, 24), km, V(0, .9, 0))); keyObj.add(mesh(new THREE.BoxGeometry(.12, .12, 1.1), km, V(0, .9, .75))); keyObj.add(mesh(new THREE.BoxGeometry(.12, .3, .12), km, V(0, .78, 1.2))); keyObj.add(mesh(new THREE.BoxGeometry(.12, .22, .12), km, V(0, .82, .95)));
    const glow = mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff59d', transparent: true, opacity: .18, depthWrite: false }), V(0, .9, .4)); keyObj.add(glow);
    keyObj.position.set(tallest.solid.x - Math.min(3.5, tallest.solid.hw - 1), tallest.h, tallest.solid.z); scene.add(keyObj); }
  function setQuest(step){
    questStep = step;
    keyObj.visible = step === 3;
    STATIONS.forEach(st => { const s2 = island.stations[st.n], solved = step >= 5 + st.n, next = step === 4 + st.n;
      s2.glow.visible = solved || next; s2.glow.material = solved ? mat('#66bb6a', { e: '#43a047', ei: 1, t: .9, side: THREE.DoubleSide }) : mat('#ffd54f', { e: '#ffca28', ei: 1, t: .9, side: THREE.DoubleSide }); s2.next = next; });
    island.X.visible = step >= 9;
  }
  setQuest(questStep);

  // ---------- יעד למצפן (המשימה הבאה וכו') ----------
  let cTarget = null;
  // הרמז למשימה הבאה: שער ישן ונעול בקצה המזרחי של העיר, ומאחוריו (רחוק) גלגל ענק
  const lunaGate = (() => {
    const g = new THREE.Group(), rust = mat('#6d4c41', { m: .5, r: .7 }), paint = mat('#c62828', { r: .6 });
    [-3.2, 3.2].forEach(z => { g.add(mesh(new THREE.CylinderGeometry(.35, .4, 6, 10), paint, V(0, 3, z))); g.add(mesh(new THREE.SphereGeometry(.5, 12, 8), mat('#ffd54f', { m: .6 }), V(0, 6.2, z))); });
    const arch = mesh(new THREE.TorusGeometry(3.2, .25, 8, 24, Math.PI), paint, V(0, 5.6, 0)); arch.rotation.y = Math.PI / 2; g.add(arch);
    // שתי כנפי שער על צירים (נפתחות כשהמשימה מתקדמת), שרשרת ומנעול
    g.userData.doors = [-1, 1].map(s2 => { const hinge = new THREE.Group(); hinge.position.set(0, 0, s2 * 3.05); g.add(hinge); const d = mesh(new THREE.BoxGeometry(.12, 4, 3), rust, V(0, 2, -s2 * 1.5)); hinge.add(d); for (let i = 0; i < 6; i++) hinge.add(mesh(new THREE.BoxGeometry(.18, .12, 2.8), rust, V(.05, .6 + i * .6, -s2 * 1.5))); return hinge; });
    const chain = new THREE.Group(); g.add(chain); g.userData.chain = chain;
    for (let i = 0; i < 7; i++) chain.add(mesh(new THREE.TorusGeometry(.12, .04, 6, 10), mat('#9e9e9e', { m: .9 }), V(-.15, 2 + Math.sin(i) * .1, -.9 + i * .3)));
    chain.add(mesh(new THREE.BoxGeometry(.25, .5, .4), mat('#616161', { m: .8 }), V(-.2, 1.8, 0)));
    const c = document.createElement('canvas'); c.width = 320; c.height = 90; const x = c.getContext('2d'); x.fillStyle = '#4a148c'; x.fillRect(0, 0, 320, 90); x.fillStyle = '#ffeb3b'; x.font = 'bold 42px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🎡 לונה פארק', 160, 47);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sg = mesh(new THREE.PlaneGeometry(4.2, 1.2), new THREE.MeshBasicMaterial({ map: t })); sg.position.set(-.3, 7.2, 0); sg.rotation.y = -Math.PI / 2; sg.rotation.z = .08; g.add(sg);
    return g; })();
  lunaGate.position.set(E - .2, 0, -36); scene.add(lunaGate);
  const gateSolid = { x: E + .6, z: -36, hw: 1.2, hd: 3.8, h: 6 }; solids.push(gateSolid);
  // עמודי השער (תמיד חוסמים) - כדי שלא יעברו לצד הדלתות
  solids.push({ x: E + .6, z: -36 - 3.4, hw: .5, hd: .5, h: 7 }, { x: E + .6, z: -36 + 3.4, hw: .5, hd: .5, h: 7 });
  const luna = buildLunaPark(LUNA); scene.add(luna.g); solids.push(...luna.solids); spots.push(...luna.spots);
  // הכרטיסים המוזהבים: חמישה מקומות קשים בעיר
  const farT = ladders.filter(l => l !== TALLEST).reduce((a2, l) => (!a2 || Math.hypot(l.x - (E - 1.6), l.zb + 36) > Math.hypot(a2.x - (E - 1.6), a2.zb + 36) ? l : a2), null);
  const tramp = extras.filter(e => e.kind === 'tramp').sort((p2, q) => q.y - p2.y)[0];
  const TICKETS = [
    { x: farT.solid.x, y: farT.h, z: farT.solid.z, name: 'על גג רחוק' },
    tramp ? { x: tramp.x, y: tramp.y + 2.9, z: tramp.z, name: 'גבוה מעל טרמפולינה' } : { x: 0, y: 0, z: 0 },
    { x: TALLEST.solid.x - TALLEST.solid.hw + 1.4, y: TALLEST.h, z: TALLEST.solid.z + TALLEST.solid.hd - 1.4, name: 'על הגג הכי גבוה' },
    { x: ISLAND.x - ISLAND.r * .55, y: 0, z: ISLAND.z - ISLAND.r * .45, name: 'בצד הרחוק של האי' },
    { x: -112.5, y: .2, z: -68, name: 'בקצה הרציף' }
  ];
  const tickets = TICKETS.map(tk => { const m2 = buildTicket(); m2.position.set(tk.x, tk.y, tk.z); m2.visible = false; scene.add(m2); return m2; });
  let lStep = o.luna?.step || 0, lDone = !!o.luna?.done_at, lunaHeist = !!o.luna?.heistDone;
  function setLuna(step, done, heistDone = lunaHeist){
    lStep = step; lDone = !!done; lunaHeist = heistDone;
    lunaOpen = lDone || lStep >= 7;
    const i2 = solids.indexOf(gateSolid); if (lunaOpen && i2 >= 0) solids.splice(i2, 1); if (!lunaOpen && i2 < 0) solids.push(gateSolid);
    lunaGate.userData.chain.visible = !lunaOpen;
    tickets.forEach((m2, i) => m2.visible = !lDone && lStep === 1 + i);
    luna.anim.pipo.visible = !lDone && lStep >= 11 || lDone;
  }
  setLuna(lStep, lDone);
  function stepLuna(t, dt){
    const open = lunaOpen;
    lunaGate.userData.doors.forEach((d, i) => { const want = open ? (i ? -1.4 : 1.4) : 0; d.rotation.y += (want - d.rotation.y) * Math.min(1, dt * 1.5); });
    luna.anim.carousel.rotation.y += dt * (lDone ? .8 : open ? .15 : 0);
    luna.anim.lamps.forEach((b, i) => { b.material.emissive.set(b.material.color); b.material.emissiveIntensity = lDone ? 1.2 : open ? ((Math.floor(t * 2) + i) % 3 ? .1 : 1) : 0; });
    luna.anim.pipo.rotation.y = Math.sin(t) * .4;
    tickets.forEach((m2, i) => { if (!m2.visible) return; m2.userData.t.rotation.y = t * 2; m2.userData.t.position.y = 1.2 + Math.sin(t * 3) * .15;
      const a2 = avatar.position, me = inCar?.T.heli ? null : (inCar ? null : a2); if (!me) return;
      if (Math.hypot(me.x - m2.position.x, me.z - m2.position.z) < 1.6 && Math.abs(me.y + .9 - (m2.position.y + 1.2)) < 1.6){ m2.visible = false; o.onLuna?.('ticket', i); } });
  }
  // גלגל ענק רחוק, מאחורי השער
  const wheel = new THREE.Group(); wheel.position.set(E + 45, 18, -30); scene.add(wheel);
  { const wm = mat('#e0e0e0', { m: .4 }); wheel.add(mesh(new THREE.TorusGeometry(14, .45, 8, 40), wm)); for (let i = 0; i < 12; i++){ const sp2 = mesh(new THREE.CylinderGeometry(.18, .18, 28, 6), wm); sp2.rotation.z = i / 12 * Math.PI; wheel.add(sp2);
      const cab = mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), mat(['#e53935', '#fdd835', '#1e88e5', '#43a047'][i % 4])); const a2 = i / 12 * Math.PI * 2; cab.position.set(Math.cos(a2) * 14, Math.sin(a2) * 14, 0); wheel.add(cab); }
    wheel.rotation.y = Math.PI / 2; [-1, 1].forEach(s2 => { const leg = mesh(new THREE.CylinderGeometry(.5, .7, 20, 8), mat('#9e9e9e'), V(E + 45, 9, -30 + s2 * 5)); leg.rotation.x = s2 * .25; scene.add(leg); }); }
  spots.push({ kind: 'luna', x: E - 1.6, z: -36, r: 2 });

  // ---------- המשימה השלישית: הכתר שנגנב ----------
  const pc = blockCenter(3, 1), plaza = buildPlaza(); plaza.position.set(pc.x, 0, pc.z); scene.add(plaza);
  const dana = buildAvatar(defaultLook({ id: 'officer-dana' }), {}, items); dana.scale.setScalar(S * 1.05); dana.position.set(pc.x + 1.6, .2, pc.z + 3.7); scene.add(dana);
  { const cap = new THREE.Group(); cap.add(mesh(new THREE.CylinderGeometry(.62, .62, .3, 20), mat('#0d47a1'), V(0, 0, 0))); cap.add(mesh(new THREE.CylinderGeometry(.66, .66, .06, 20), mat('#0a2a66'), V(0, -.15, .12))); cap.add(mesh(new THREE.SphereGeometry(.09, 8, 6), mat('#ffd54f', { m: .8, e: '#ffb300', ei: .3 }), V(0, .02, .62)));
    const hy = new THREE.Box3().setFromObject(dana).max.y / (S * 1.05); cap.position.set(0, hy - .1, 0); dana.add(cap); }
  const police = addCar('sedan', '#1565c0', pc.x - 4.2, pc.z + 5.2, .35, 'parked'); police.taken = true;
  const lightBar = new THREE.Group(); lightBar.position.y = 1.6; police.g.add(lightBar);
  const lbR = mesh(new THREE.BoxGeometry(.45, .18, .3), mat('#ff1744', { e: '#ff1744', ei: 1.5 }), V(-.25, 0, 0)), lbB = mesh(new THREE.BoxGeometry(.45, .18, .3), mat('#2979ff', { e: '#2979ff', ei: 1.5 }), V(.25, 0, 0)); lightBar.add(lbR, lbB);
  const wc = blockCenter(0, 3), warehouse = buildWarehouse(); warehouse.position.set(wc.x, 0, wc.z); scene.add(warehouse);
  solids.push({ x: wc.x, z: wc.z, hw: 4.7, hd: 5.2, h: 5.5 });
  const sc0 = blockCenter(0, 0), slideA = .25 * Math.PI * 2 + .6, safe = buildSafe();
  safe.position.set(sc0.x + Math.cos(slideA) * 3.2 * 1.1 + 1.1, .2, sc0.z + Math.sin(slideA) * 3.2 * 1.1 - .4); safe.rotation.y = .4; scene.add(safe);
  spots.push({ kind: 'dana', x: dana.position.x, z: dana.position.z + 1.4, r: 1.7 }, { kind: 'warehouse', x: wc.x + 5.8, z: wc.z, r: 1.6 }, { kind: 'safe', x: safe.position.x + .4, z: safe.position.z + 1, r: 1.3 });
  // העקבות: מהכיכר, לאורך הכבישים, עד המחסן
  const TRAIL_T = 50, path = [V(pc.x, 0, pc.z + 6.5), V(pc.x, 0, pc.z + 8.5), V(-45, 0, pc.z + 8.5), V(-45, 0, wc.z), V(wc.x + 6.4, 0, wc.z)];
  const paws = []; { const segs = path.slice(1).map((q, i) => ({ a: path[i], b: q, l: path[i].distanceTo(q) })), tot = segs.reduce((s2, q) => s2 + q.l, 0), N = 9;
    for (let i = 1; i <= N; i++){ let d = i / N * tot; const sg = segs.find(q => (d -= q.l) <= 0) || segs[segs.length - 1]; const k = 1 + d / sg.l, pos = sg.a.clone().lerp(sg.b, Math.max(0, Math.min(1, k)));
      const pw = buildPaw(); pw.position.set(pos.x, .06, pos.z); pw.visible = false; scene.add(pw); paws.push(pw); }
    // כל עקבה פונה לעקבה הבאה (והאחרונה לדלת המחסן): זה הרמז לאן להמשיך
    paws.forEach((pw, i) => { const nx = paws[i + 1]?.position || V(wc.x + 4.6, 0, wc.z); pw.rotation.y = Math.atan2(nx.x - pw.position.x, nx.z - pw.position.z); }); }
  let hStep = o.heist?.step || 0, hDone = !!o.heist?.done_at, trail = null;
  function setHeist(step, done){ hStep = step; hDone = !!done; plaza.userData.crown.visible = hDone; if (hStep !== 1) stopTrail(); }
  function startTrail(){ trail = { i: 0, t0: performance.now() }; paws.forEach((p2, i) => p2.visible = i < 2); }
  function stopTrail(){ trail = null; paws.forEach(p2 => p2.visible = false); }
  function trailInfo(){ return trail ? { left: Math.max(0, Math.ceil(TRAIL_T - (performance.now() - trail.t0) / 1000)), got: trail.i, n: paws.length } : null; }
  setHeist(hStep, hDone);
  function stepHeist(t, now){
    wheel.rotation.x = t * .08;
    const on = Math.sin(t * 9) > 0; lbR.material.emissiveIntensity = on ? 2 : .1; lbB.material.emissiveIntensity = on ? .1 : 2;
    safe.userData.glint.visible = Math.sin(t * 3) > .6;
    dana.rotation.y = Math.atan2(avatar.position.x - dana.position.x, avatar.position.z - dana.position.z) * .4;
    if (plaza.userData.crown.visible) plaza.userData.crown.rotation.y = t * .8;
    if (!trail) return;
    paws.forEach((p2, i) => { if (!p2.visible) return; const nxt = i === trail.i; p2.userData.ring.scale.setScalar(nxt ? 1 + Math.sin(t * 6) * .15 : .7); p2.userData.beam.visible = nxt; p2.children[0].material.opacity = nxt ? .95 : .35; });
    const me = inCar ? inCar.g.position : avatar.position, pw = paws[trail.i];
    if (Math.hypot(me.x - pw.position.x, me.z - pw.position.z) < (inCar ? 2.6 : 1.6)){
      pw.visible = false; trail.i++; if (paws[trail.i + 1]) paws[trail.i + 1].visible = true;
      if (trail.i >= paws.length){ stopTrail(); o.onTrail?.('done'); } else o.onTrail?.('paw', trail.i);
    } else if ((now - trail.t0) / 1000 > TRAIL_T){ stopTrail(); o.onTrail?.('fail'); }
  }

  // ---------- המשימה של בִּיפּ ----------
  const cc = blockCenter(5, 5), crater = buildCrater(); crater.position.set(cc.x, 0, cc.z); scene.add(crater);
  const bip = buildBip(); bip.position.set(cc.x + 1.2, .2, cc.z + .6); bip.rotation.y = .3; scene.add(bip);
  const pod = buildPod(); pod.position.set(cc.x - 1, .1, cc.z - .6); pod.rotation.set(0, 0, .55); scene.add(pod);
  const fx = fireworks(scene);
  spots.push({ kind: 'bip', x: cc.x + 1.2, z: cc.z + 2.2, r: 1.7 });
  // החלקים בעיר: לייזר על גג (הרחוק מהמכתש), לוח בקרה בקצה רציף המגדלור, יהלום באוויר מעל העיר
  const farL = ladders.reduce((a, l) => (!a || Math.hypot(l.x - cc.x, l.zb - cc.z) > Math.hypot(a.x - cc.x, a.zb - cc.z) ? l : a), null);
  const partSpots = {
    laser: { pos: V(farL.solid.x + farL.solid.hw - 1.3, farL.h, farL.solid.z - farL.solid.hd + 1.3), step: 3, r: 1.6 },
    board: { pos: V(-109.4, .2, -66.9), step: 4, r: 1.6 },
    gem: { pos: V(14, CRUISE, -26), step: 5, r: 5, air: true }
  };
  Object.entries(partSpots).forEach(([id, p]) => { p.obj = buildPart(id); p.obj.position.copy(p.pos); if (id === 'gem') p.obj.position.y -= 1; scene.add(p.obj); p.id = id; });
  let mStep = o.mission?.step || 0, mDone = !!o.mission?.done_at, launch = null;
  function setMission(step, done){
    mStep = step; mDone = !!done;
    bip.visible = pod.visible = !mDone || !!launch;
    Object.values(partSpots).forEach(p => p.obj.visible = !mDone && mStep === p.step);
  }
  setMission(mStep, mDone);
  // הגלאי: מרחק לחלק הבא (בשלבים 3-5)
  function signal(){
    if (mDone || mStep < 3 || mStep > 5) return null;
    const p = Object.values(partSpots).find(q => q.step === mStep), me = inCar ? (inCar.T.heli ? V(inCar.x, inCar.y, inCar.z) : inCar.g.position) : avatar.position;
    return { dist: Math.round(Math.hypot(p.pos.x - me.x, p.pos.z - me.z, (p.pos.y - me.y) * .6)), up: p.pos.y - me.y > 5 };
  }
  function launchPod(){ launch = { t0: performance.now(), n: 0 }; bip.visible = pod.visible = true; }
  function stepMission(t, now, dt){
    stepCrater(crater, t, !mDone || !!launch);
    if (bip.visible){ const u = bip.userData; u.bulb.material.emissiveIntensity = (Math.sin(t * 8) > 0) ? 1.8 : .2; u.head.rotation.y = Math.sin(t * 1.3) * .5; bip.position.y = .2 + Math.abs(Math.sin(t * 3)) * .08;
      const me = avatar.position; if (Math.hypot(me.x - bip.position.x, me.z - bip.position.z) < 5){ u.armR.rotation.z = 2.4 + Math.sin(t * 9) * .4; } else u.armR.rotation.z = 0; }
    Object.values(partSpots).forEach(p => { if (!p.obj.visible) return; p.obj.userData.core.rotation.y = t * 2; p.obj.userData.core.position.y = 1 + Math.sin(t * 3) * .15; p.obj.userData.halo.scale.setScalar(1 + Math.sin(t * 4) * .1);
      const me = inCar ? (inCar.T.heli ? V(inCar.x, inCar.y, inCar.z) : null) : avatar.position; if (!me) return;
      const d = Math.hypot(me.x - p.pos.x, me.z - p.pos.z), dy = Math.abs(me.y - p.pos.y);
      if ((p.air ? inCar?.T.heli : !inCar) && d < p.r && dy < (p.air ? 4 : 1.2)){ p.obj.visible = false; o.onMission?.(p.id); } });
    fx.step(now, dt);
    if (launch){
      const k = (now - launch.t0) / 1000;
      if (k < 1.2){ pod.rotation.z = .55 * (1 - k / 1.2); bip.position.x += ((pod.position.x) - bip.position.x) * Math.min(1, dt * 2); }
      else { bip.visible = false; pod.userData.flame.visible = true; pod.userData.flame.scale.setScalar(.8 + Math.random() * .4); pod.position.y = .1 + Math.pow(k - 1.2, 2) * 6; pod.rotation.y += dt * 3; }
      if (k > 1.6 && launch.n < Math.floor((k - 1.6) * 3) && launch.n < 14){ launch.n++; fx.burst(V(cc.x + (Math.random() - .5) * 30, 18 + Math.random() * 14, cc.z + (Math.random() - .5) * 30)); }
      if (k > 7){ launch = null; pod.visible = false; pod.userData.flame.visible = false; }
    }
  }
  let chestAnim = null;
  // ---------- עיר העתיד: מסתירים את כל מה שקשור למשימות של העיר הישנה ----------
  let fdecor = null;
  let wdecor = null;
  if (alt){
    const hide = new THREE.Group(); hide.visible = false; scene.add(hide);
    scene.children.slice(kids0, -1).forEach(c => hide.add(c)); hide.add(harbor, island.g, ship.g);
    solids.splice(sol0, solids.length - sol0); spots.length = 0;
    for (let i = cars.length - 1; i >= 0; i--) if (i >= cars0 || cars[i] === ship || (west && cars[i] === heli)) cars.splice(i, 1);
    if (west) hide.add(heli.g);
    if (future){ cars.forEach(c => { if (!c.T.heli && !c.T.boat) hoverize(c.g); }); fdecor = buildFutureDecor(); scene.add(fdecor.g); }
    if (west){ wdecor = buildWestDecor(E); scene.add(wdecor.g);
      // סוסים במכלאה
      blockGs.forEach(bg => (bg.userData.corral || []).forEach(([x, z, coat], i) => { const h = buildHorse(coat); h.position.set(bg.position.x + x, .16, bg.position.z + z); h.rotation.y = i * 2.1; scene.add(h); wdecor.anim.corral = [...(wdecor.anim.corral || []), h]; })); }
  }
  // ---------- הכביש המהיר: גשר אחד ארוך בין העולמות ----------
  // בעיר הישנה הגשר יוצא צפונה, בעיר העתיד דרומה. בנקודה HWS עוברים לעולם השני בדיוק באותו מקום, באותה מהירות ועם אותה תנועה
  // ציר אחד לשניהם: u = כמה מטרים נסענו מהעיר הישנה (0 = קצה העיר הישנה, HWS + HWF = קצה עיר העתיד)
  const U_TOT = HWS + HWF;
  const uOf = z => future ? HWS + (E + HWF - z) : -E - z;
  const zOf = u => future ? E + HWF - (u - HWS) : -E - u;
  const highway = west ? null : buildHighwayBridge(E, future, HWB); if (highway) scene.add(highway.g);
  if (!alt){ const sk = buildSkyBlend(E, HWS, HWL); scene.add(sk); }
  const SKY_A = new THREE.Color('#9fd8ff'), SKY_B = new THREE.Color('#c9b6ff'), FOG_B = new THREE.Color('#d9c9ff'), _sc = new THREE.Color(), _fc = new THREE.Color();
  if (!west) spots.push({ kind: 'highway', x: 0, z: future ? E - 2.4 : -E + 2.4, r: 2 });
  // התנועה: שורות של מכוניות שבאות מולכם (תמיד נוסעות ל-+z). בכל שורה נשאר נתיב פנוי. ככל שמתקדמים: יותר מכוניות, מהר יותר
  let hwNext = 0, hwFrozen = false; const hwGrace = o.hwState ? performance.now() + 1500 : 0;   // רגע חסד אחרי המעבר
  const HW_LANES = [-3.4, 0, 3.4], hwCars = []; let hwSeed = 5 + ((Date.now() / 1000) | 0) % 97, hwCrash = 0;
  const arriving = !!o.hwState && o.hwState.dir > 0, returning = !!o.hwState && o.hwState.dir < 0;
  let hwTraffic = future ? arriving : !returning;   // בעיר העתיד: רק כשמגיעים; בעיר הישנה: לא בדרך חזרה (עד שנכנסים לעיר)
  const hwRnd = () => (hwSeed = (hwSeed * 9301 + 49297) % 233280) / 233280;
  const HW_COLORS = ['#ffeb3b', '#4caf50', '#03a9f4', '#9c27b0', '#ff9800', '#eceff1', '#f44336'], HW_TYPES = ['sedan', 'van', 'hatch', 'sedan', 'car-jeep'];
  const hard = u => Math.max(0, Math.min(1, u / U_TOT));
  const hwGap = u => (36 + hwRnd() * 14) * (1 - .28 * hard(u));   // לפחות ~26 מטר בין שורות: תמיד יש זמן לעבור נתיב
  function hwCar(l, z, ti){ let c = hwCars.find(q => !q.g.visible && q.ti === ti); if (!c){ const g = buildCar(HW_TYPES[ti], HW_COLORS[ti % HW_COLORS.length]); g.rotation.y = 0; scene.add(g); c = { g, ti }; hwCars.push(c); }
    c.g.visible = true; c.lane = l; c.z = z; c.g.position.set(HW_LANES[l], 0, z); return c; }
  // הנתיב הפנוי בשורה הבאה הוא תמיד אותו נתיב או נתיב צמוד לפנוי הקודם, כך שתמיד יש דרך לעבור
  let hwPrevFree = 1, hwLastZ = null;
  function hwRow(z){ const u = uOf(z), free = Math.max(0, Math.min(2, hwPrevFree + Math.floor(hwRnd() * 3) - 1)), n = hwRnd() < .35 + .35 * hard(u) ? 2 : 1, lanes = [0, 1, 2].filter(l => l !== free).sort(() => hwRnd() - .5).slice(0, n);
    hwPrevFree = free; hwLastZ = z; lanes.forEach(l => hwCar(l, z, Math.floor(hwRnd() * HW_TYPES.length))); }
  const spawnZ = future ? E - 2 : -E - HWL - 6, endZ = future ? E + HWF + 8 : -E + 2;
  // ממלאים מהקצה הרחוק לכיוון העיר (באותו סדר שהשורות היו נוצרות), והשורה הבאה תיווצר רק במרחק בטוח מהאחרונה
  function hwFill(){ if (future) return; const zs = []; for (let z = -E - 40; z > -E - HWL; z -= hwGap(uOf(z))) zs.push(z); zs.forEach(z => hwRow(z)); hwNext = hwGap(uOf(spawnZ)) - (hwLastZ - spawnZ); }
  if (o.hwState?.cars){ o.hwState.cars.forEach(c => hwCar(c.l, zOf(c.u), c.ti));   // התנועה ממשיכה מהעולם הקודם
    const vis = hwCars.filter(c => c.g.visible); if (vis.length){ const zN = Math.min(...vis.map(c => c.z)), row = vis.filter(c => Math.abs(c.z - zN) < 1).map(c => c.lane);
      hwPrevFree = [0, 1, 2].find(l => !row.includes(l)) ?? 1; hwLastZ = zN; hwNext = hwGap(uOf(spawnZ)) - (zN - spawnZ); } }
  else if (hwTraffic) hwFill();
  let lastPct = -2;
  const hwState = (dir, carsOn) => ({ dir, cars: carsOn ? hwCars.filter(c => c.g.visible).map(c => ({ l: c.lane, u: uOf(c.z), ti: c.ti })) : null });
  function stepHighway(dt, now){
    if (west) return;
    highway.bar.rotation.z += ((hwOpen ? 1.45 : 0) - highway.bar.rotation.z) * Math.min(1, dt * 3);
    if (!hwOpen) return;
    const p = inCar ? inCar.g.position : avatar.position, u = uOf(p.z), onBridge = u > 0 && u < U_TOT && Math.abs(p.x) < 7;
    // השמיים משתנים בהדרגה לאורך הגשר, כך שבנקודת המעבר שני העולמות נראים אותו דבר
    if (!future || u < U_TOT){ const k = future ? .5 + .5 * Math.min(1, Math.max(0, (u - HWS) / HWF)) : .5 * Math.min(1, Math.max(0, u / HWS));
      if (Math.abs((stepHighway.k ?? -1) - k) > .002){ stepHighway.k = k; _sc.copy(SKY_A).lerp(SKY_B, k); _fc.copy(SKY_A).lerp(FOG_B, k); scene.background.copy(_sc); scene.fog.color.copy(_fc); } }
    // המהירות של כל התנועה עולה ככל שמתקדמים
    const v = 11 + 7 * hard(u);
    if (hwTraffic || hwCars.some(c => c.g.visible)){
      hwCars.forEach(c => { if (!c.g.visible) return; c.z += v * dt; c.g.position.z = c.z; if (c.z > endZ) c.g.visible = false; });
      if (hwTraffic){ hwNext -= v * dt; if (hwNext <= 0){ hwNext = hwGap(u + 60); hwRow(spawnZ); } }
    }
    if (returning && !future && hwTraffic === false && u <= 0){ hwTraffic = true; hwFill(); o.onHighway?.('home'); }
    // התנגשות: חוזרים לתחילת הכביש (בעיר הישנה)
    if (hwTraffic && onBridge && !hwCrash && now > hwGrace && !window.__kgNoCrash) for (const c of hwCars){ if (c.g.visible && Math.abs(c.g.position.x - p.x) < 1.95 && Math.abs(c.z - p.z) < 3.1){
      hwCrash = now; o.onHighway?.('crash', { far: future, car: inCar && !inCar.T.heli && !inCar.T.boat ? { type: inCar.type, color: inCar.color, speed: 0 } : null }); if (inCar) inCar.speed = 0; break; } }
    if (hwCrash && now - hwCrash > 900 && !future){ hwCrash = 0;
      if (inCar){ inCar.x = 0; inCar.z = -E - 3; inCar.ry = Math.PI; inCar.speed = 0; inCar.g.position.set(0, 0, inCar.z); inCar.g.rotation.y = Math.PI; target.set(0, 0, inCar.z); }
      else { avatar.position.set(0, 0, -E - 3); target.copy(avatar.position); } }
    // אחוזים: כמה מהדרך עברנו (רק בדרך לעיר העתיד)
    const goingOut = !future ? hwTraffic && !returning : arriving && hwTraffic;
    const pct = goingOut && onBridge ? Math.round(100 * u / U_TOT) : -1;
    if (pct !== lastPct){ lastPct = pct; o.onHighway?.('prog', { pct }); }
    if (future && arriving && hwTraffic && u >= U_TOT){ hwTraffic = false; o.onHighway?.('arrived'); }
    // נקודת המעבר: ממשיכים בעולם השני בדיוק מאותו מקום
    if (stepHighway.done || hwCrash) return;
    const car = inCar && !inCar.T.heli && !inCar.T.boat ? inCar : null;
    const pass = (dir, uNew) => { stepHighway.done = true; hwFrozen = true;
      o.onHighway?.('end', { dir, u: uNew, x: p.x, ry: car ? car.ry : avatar.rotation.y, car: car ? { type: car.type, color: car.color, speed: car.speed } : null, cam: [camH, camD], ...hwState(dir, dir > 0) }); };
    if (!future && u > HWS + 3) pass(1, u);
    if (future && u < HWS - 3) pass(-1, u);
  }
  // הגעה מהעולם השני: מופיעים באותה נקודה על הגשר, באותו רכב ובאותה מהירות
  if (o.hwState && o.spawn){ const hs = o.hwState;
    if (hs.car){ const c = addCar(hs.car.type || 'sedan', hs.car.color || '#e53935', o.spawn.x, o.spawn.z, o.spawn.ry || 0, 'driven'); if (future) hoverize(c.g); const om = o.onMsg; o.onMsg = null; enterCar(c); o.onMsg = om; c.speed = hs.car.speed || 0; target.set(c.x, 0, c.z); }
    if (hs.cam){ camH = hs.cam[0]; camD = hs.cam[1]; }
    }

  // ---------- אלמנטים של עתיד (רק בעיר העתיד): שערי טלפורטציה ומשטחי קפיצה ----------
  const portals = [], jpads = [];
  if (future){
    [[{ x: -HALF, z: 0, rot: Math.PI / 2 }, { x: HALF, z: 0, rot: Math.PI / 2 }, '#00e5ff'], [{ x: HALF - 24, z: HALF, rot: 0 }, { x: -HALF + 24, z: -HALF, rot: 0 }, '#ff4081']].forEach(([a, b, col]) => {
      const A = buildPortal(col), B = buildPortal(col); A.position.set(a.x, 0, a.z); A.rotation.y = a.rot; B.position.set(b.x, 0, b.z); B.rotation.y = b.rot; scene.add(A, B);
      portals.push({ g: A, to: B }, { g: B, to: A }); });
    for (let i = 0; i < 8; i++){ const bx = i % 4 + 1, bz = Math.floor(i / 4) * 3 + 1; const c2 = blockCenter(Math.min(NB - 1, bx), Math.min(NB - 1, bz)); const pd = buildJumpPad(); pd.position.set(c2.x + 10.6, 0, c2.z + (i % 2 ? 4 : -4)); scene.add(pd); jpads.push(pd); }
  }
  let portalCD = 0;
  // המשימות של עיר העתיד: הדמויות, החפצים והמנועים (futquest.js)
  const fq = future ? mountFutQuest({ scene, spots, solids, ladders, jpads, TALLEST,
    person: id => { const a = buildAvatar(defaultLook({ id }), {}, items); a.scale.setScalar(S * 1.05); return a; },
    me: () => inCar ? (inCar.T.heli ? { x: inCar.x, y: inCar.y, z: inCar.z, air: true } : { x: inCar.g.position.x, y: 0, z: inCar.g.position.z }) : avatar.position,
    onGet: (k, i) => o.onFut?.(k, i) }) : null;
  if (fq && o.fut) fq.setState(o.fut.m || {}, o.fut.wait4);
  // ---------- שביל הסוסים: מעיר העתיד (צפונה) למערב הפרוע (מדרום לעיירה) ----------
  htr = alt ? mountTrail({ scene, E, world: o.world, horse: o.horse || null, state: o.trailState || null, HIP,
    avatar: () => avatar, U: () => U,
    person: id => { const a = buildAvatar(defaultLook({ id }), {}, items); a.scale.setScalar(S * 1.05); return a; },
    where: () => { const p = inCar ? inCar.g.position : avatar.position; return { x: p.x, z: p.z, horse: !!inCar?.T.horse }; },
    on: (k, info) => trailEvent(k, info) }) : null;
  if (htr?.sheriffPos){ spots.push({ kind: 'fut', id: 'sheriff', x: htr.sheriffPos.x, z: htr.sheriffPos.z + 1.3, r: 1.5 }); solids.push({ x: htr.sheriffPos.x, z: htr.sheriffPos.z, hw: .4, hd: .4 }); }
  // ---------- המשימות של המערב הפרוע (westquest.js) ----------
  const wq = west ? mountWestQuest({ scene, solids, entrances, blocked, seed: o.kidSeed,
    player: () => { const p = inCar ? inCar.g.position : avatar.position; return { x: p.x, z: p.z, y: inCar ? (inCar.y || 0) : avatar.position.y, onHorse: !!inCar?.T.horse }; },
    on: (k, info) => o.onWest?.(k, info) }) : null;
  function trailEvent(k, info){
    if (k === 'zone'){
      // במערב: רוכבים על סוס אל השביל = חוזרים לעיר העתיד. בלי סוס: הודעה
      if (west && wq?.active){ o.onWest?.('noescape'); return; }
      if (west){ if (info.onHorse && inCar){ const c = inCar, horse = { coat: c.color, saddle: c.g.userData.saddle }; inCar = null; scene.remove(c.g); cars.splice(cars.indexOf(c), 1); htr.start(-1, { horse, x: TRAIL_X, u: 320 - 1 }); }
        else o.onRide?.('nohorse-west'); return; }
      if (!htr.riding) o.onRide?.(o.horse ? 'hashorse' : 'nohorse'); return; }
    if (k === 'end'){ hwFrozen = true; o.onRide?.('end', { ...info, cam: [camH, camD] }); return; }
    if (k === 'arrived'){
      // הגענו למערב: ממשיכים לרכוב על הסוס בעיירה
      const c = addCar('horse', info.horse?.coat || 'brown', avatar.position.x, E - 5, Math.PI, 'mine'); c.owner = 'me';
      scene.remove(c.g); c.g = buildHorse(info.horse?.coat || 'brown', info.horse?.saddle); c.g.userData.saddle = info.horse?.saddle; c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.ry; scene.add(c.g);
      const om = o.onMsg; o.onMsg = null; enterCar(c); o.onMsg = om; c.speed = 6;
      o.onRide?.('arrived'); return; }
    if (k === 'home'){ avatar.position.set(TRAIL_X, 0, -E + 3.2); avatar.rotation.set(0, 0, 0); restPose(); target.copy(avatar.position); o.onRide?.('home'); return; }
    o.onRide?.(k, info);
  }
  function stepFuture(dt, t, now){
    fq?.step(t, now, dt);
    portals.forEach(pt => { pt.g.userData.disc.rotation.z = t * 2; });
    jpads.forEach(pd => { pd.userData.arrow.position.y = .8 + Math.abs(Math.sin(t * 3)) * .4; });
    const p = inCar ? inCar.g.position : avatar.position;
    if (now > portalCD) for (const pt of portals){ if (Math.hypot(p.x - pt.g.position.x, p.z - pt.g.position.z) < 2.4 && p.y < 4){
      // יוצאים מהשער השני, קצת פנימה לכיוון מרכז העיר
      const q = pt.to.position, d = Math.hypot(q.x, q.z) || 1, nx = q.x - q.x / d * 4.5, nz = q.z - q.z / d * 4.5;
      if (inCar) inCar.speed = 0;
      // עמודי אור מעל שני השערים: כשהמצלמה למעלה רואים מאיפה נכנסים ולאן יוצאים
      const col = pt.g.userData.ring?.material?.color || new THREE.Color('#00e5ff');
      const beams = [pt.g.position, q].map(at => { const b = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 70, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); b.position.set(at.x, 35, at.z); scene.add(b); return b; });
      warp = { t0: now, nx, nz, moved: false, beams }; portalCD = now + 4000; o.onPortal?.(); break; } }
    // באמצע האנימציה (כשרואים את כל העיר) עוברים לשער השני
    if (warp && !warp.moved && now - warp.t0 > 1100){ const { nx, nz } = warp; warp.moved = true;
      if (inCar){ inCar.x = nx; inCar.z = nz; inCar.speed = 0; inCar.g.position.set(nx, inCar.g.position.y, nz); } else avatar.position.set(nx, avatar.position.y, nz);
      target.set(nx, 0, nz); }
    if (!inCar && vy === 0 && !climb) for (const pd of jpads){ if (Math.hypot(avatar.position.x - pd.position.x, avatar.position.z - pd.position.z) < 1 && avatar.position.y < .3){ vy = 15; avatar.position.y += .05; o.onPad?.(); break; } }
  }

  // ---------- חופרים באמת: לוחצים שוב ושוב, כל לחיצה = מכת את. אדמה עפה, הבור מעמיק ותלולית גדלה ----------
  let dig = null; const DIG_N = 8;
  const digShovel = (() => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.04, .04, 1.1, 8), mat('#8d6e63'), V(0, .55, 0))); g.add(mesh(new THREE.BoxGeometry(.28, .07, .05), mat('#8d6e63'), V(0, 1.1, 0))); g.add(mesh(new THREE.BoxGeometry(.36, .42, .04), mat('#b0bec5', { m: .8, r: .3 }), V(0, -.15, 0))); g.visible = false; scene.add(g); return g; })();
  const hole = mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshStandardMaterial({ color: '#3e2723', roughness: 1 })); hole.rotation.x = -Math.PI / 2; hole.position.set(DIG.x, .03, DIG.z); hole.scale.setScalar(.01); hole.castShadow = false; hole.receiveShadow = true; scene.add(hole);
  const mound = mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#795548', { r: 1 })); mound.position.set(DIG.x + 1.5, 0, DIG.z + .4); mound.scale.set(.01, .01, .01); scene.add(mound);
  const clods = [];
  function startDig(onDone){
    if (dig) return; const a = avatar.position, ry = avatar.rotation.y;
    // עומדים קצת לפני ה-X ומסתכלים עליו, כדי שהבור והתיבה יהיו מולנו
    a.x = DIG.x - Math.sin(ry) * 1.5; a.z = DIG.z - Math.cos(ry) * 1.5; target.set(a.x, 0, a.z);
    dig = { n: 0, stroke: 0, onDone }; digShovel.visible = true;
  }
  function digStroke(){
    if (!dig || dig.n >= DIG_N) return;
    if (dig.stroke > 0){ dig.queued = true; return; }
    dig.stroke = .001; o.onDigStroke?.(dig.n + 1, DIG_N);
  }
  function stepDig(dt, now){
    const a = avatar.position, ry = avatar.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry);
    let k = 0;
    if (dig.stroke > 0){ dig.stroke += dt / .55; k = Math.sin(Math.min(1, dig.stroke) * Math.PI);
      if (dig.stroke >= .5 && !dig.flung){ dig.flung = true; dig.n++;
        for (let i = 0; i < 7; i++){ const c = mesh(new THREE.DodecahedronGeometry(.09 + Math.random() * .08, 0), mat('#6d4c41', { r: 1 }), V(DIG.x + (Math.random() - .5) * .5, .2, DIG.z + (Math.random() - .5) * .5)); scene.add(c);
          clods.push({ c, v: V(1.6 + Math.random() * 1.5, 3 + Math.random() * 2.5, (Math.random() - .5) * 1.8), t: 0 }); }
        const d = dig.n / DIG_N; hole.scale.setScalar(.35 + d * .75); mound.scale.set(.25 + d * .7, .15 + d * .45, .25 + d * .6); }
      if (dig.stroke >= 1){ dig.stroke = 0; dig.flung = false; if (dig.queued && dig.n < DIG_N){ dig.queued = false; digStroke(); } if (dig.n >= DIG_N){ const cb = dig.onDone; setTimeout(() => { digShovel.visible = false; }, 400); dig = null; cb?.(); return; } } }
    // הידיים מחזיקות את האת: למעלה ולמטה עם כל מכה
    U.arms.forEach((r, i) => { r.rotation.x = -1.1 + k * 1.6; r.rotation.z = (i ? 1 : -1) * .25; });
    U.body.rotation && (U.body.rotation.x = k * .35);
    digShovel.position.set(a.x + fx * (.55 + k * .25), a.y + .5 - k * .55, a.z + fz * (.55 + k * .25)); digShovel.rotation.set(-.6 + k * 1.3, ry, 0, 'YXZ');
  }
  function stepClods(dt){
    for (let i = clods.length - 1; i >= 0; i--){ const d = clods[i]; d.t += dt; d.v.y -= 14 * dt; d.c.position.addScaledVector(d.v, dt); d.c.rotation.x += dt * 6;
      if (d.c.position.y < .05 || d.t > 2){ scene.remove(d.c); d.c.geometry.dispose(); clods.splice(i, 1); } }
  }

  function openChest(paid){ island.chest.visible = true; island.gold.visible = paid > 0; chestAnim = { t0: performance.now() }; }
  function stepQuest(t, now){
    harbor.userData.beam.rotation.y = t * .8;
    harbor.userData.boats?.forEach(b => { b.position.y = Math.sin(t * 1.4 + b.userData.bob) * .12; b.rotation.z = Math.sin(t + b.userData.bob) * .03; });
    if (!inCar || inCar !== ship) ship.g.position.y = Math.sin(t * 1.4) * .12;
    island.g.userData.flame && (island.g.userData.flame.scale.y = 1 + Math.sin(t * 13) * .15);
    captain.userData.parrot.rotation.y = Math.sin(t * 2) * .5;
    if (keyObj.visible){ keyObj.rotation.y = t * 1.5; keyObj.position.y = tallest.h + Math.sin(t * 3) * .12;
      const a = avatar.position; if (!inCar && Math.hypot(a.x - keyObj.position.x, a.z - keyObj.position.z - .4) < 1.6 && Math.abs(a.y - tallest.h) < 1){ keyObj.visible = false; o.onQuest?.('keys'); } }
    STATIONS.forEach(st => { const s2 = island.stations[st.n]; if (s2.next) s2.glow.scale.setScalar(1 + Math.sin(t * 5) * .1); });
    if (chestAnim){ const k = Math.min(1, (now - chestAnim.t0) / 1800); island.chest.position.y = -1.2 + k * 1.25; island.lid.rotation.x = -Math.max(0, (k - .6) / .4) * 1.9; if (island.gold.visible) island.gold.children.forEach((c, i) => c.position.y = .8 + Math.max(0, k - .7) * (1 + (i % 5) * .3)); if (k >= 1) chestAnim = null; }
  }

  // ---------- כניסה לבניינים ----------
  let inApt = null;
  function checkDoors(){
    const p = avatar.position;
    // דלת של בניין מגורים: הולכים אליה ונכנסים
    if (!inCar){ const e = entrances.find(e => Math.hypot(p.x - e.x, p.z - e.z) < .85); if (e && e !== inApt){ inApt = e; o.onEnterApt?.(e); return; } if (!e) inApt = null; }
    // הקפטן, תחנות החידות ומקום החפירה
    if (!inCar){ const sp2 = spots.find(q => Math.hypot(p.x - q.x, p.z - q.z) < q.r); if (sp2 && sp2 !== inSpot){ inSpot = sp2; o.onPlace?.(sp2); return; } if (!sp2) inSpot = null; }
    let now = null;
    for (const d of doors) if (Math.hypot(p.x - d.pos.x, p.z - d.pos.z) < (inCar ? 2.4 : 1.2)){ now = d; break; }
    if (now && now !== inRing){
      inRing = now;
      if (job && job.dest === now.p.id && (!job.needCar || inCar) && job.stage === 'go'){ finishJob(); return; }
      if (inCar && now.p.kind !== 'home'){ if (now.p.kind !== 'job' || !job) msg(`${now.p.icon} ${now.p.name}: צריך לצאת מהרכב כדי להיכנס`); return; }
      o.onPlace?.(now.p);
    }
    if (!now) inRing = null;
  }

  // ---------- עבודות ----------
  // שליח: לוקחים חבילה מהדואר ומביאים לבניין אחר. מונית: אוספים נוסע ומסיעים אותו
  const targets = PL.filter(p => p.door && p.kind !== 'home');
  function startJob(kind, pre){
    cancelJob();
    const pool = targets.filter(p => p.id !== (kind === 'delivery' ? 'post' : 'taxi')), byId = id => PL.find(p => p.id === id);
    const dest = (pre && byId(pre.dest)) || pool[Math.floor(Math.random() * pool.length)];
    if (kind === 'delivery'){
      const box = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .5), new THREE.MeshStandardMaterial({ color: '#a1887f' })); box.castShadow = true; scene.add(box);
      job = { kind, dest: dest.id, stage: 'go', box, label: `📦 להביא את החבילה ל${dest.icon} ${dest.name}` };
    } else {
      const from = (pre && byId(pre.from)) || pool[Math.floor(Math.random() * pool.length)];
      let to = (pre && byId(pre.dest)) || pool[Math.floor(Math.random() * pool.length)]; if (to === from) to = pool[(pool.indexOf(from) + 3) % pool.length];
      const pl = buildAvatar(defaultLook({ id: 'p' + Math.random() }), {}, items); pl.scale.setScalar(S);
      const pos = doorOf(from).add(doorDir(from).multiplyScalar(1.2)); pl.position.copy(pos); pl.rotation.y = Math.atan2(doorDir(from).x, doorDir(from).z); scene.add(pl);
      const wave = nameTag('🙋 נוסע', '#fb8c00'); scene.add(wave);
      job = { kind, from: from.id, dest: to.id, stage: 'pick', passenger: pl, tag: wave, needCar: true, pickPos: pos, label: `🙋 לאסוף נוסע מ${from.icon} ${from.name} (צריך רכב)`, toName: `${to.icon} ${to.name}` };
    }
    // ממשיכים עבודה (למשל אחרי משחק בבניין): הנוסע כבר ברכב
    if (pre?.stage === 'go' && job.kind === 'taxi'){ job.stage = 'go'; job.passenger.visible = false; job.tag.visible = false; job.label = `🚕 להסיע את הנוסע ל${job.toName}`; }
    const m = marker('#ffd54f'); m.scale.setScalar(1.15); scene.add(m); job.ring = m; placeJobRing();
    o.onJob?.(job.label);
  }
  function jobState(){ return job ? { kind: job.kind, dest: job.dest, from: job.from, stage: job.stage } : null; }
  function placeJobRing(){
    if (!job) return;
    if (job.stage === 'pick') job.ring.position.set(job.pickPos.x, 0, job.pickPos.z);
    else job.ring.position.copy(doorOf(PL.find(p => p.id === job.dest)));
  }
  function cancelJob(){
    if (!job) return;
    [job.box, job.passenger, job.tag, job.ring].forEach(x => x && scene.remove(x));
    job = null; o.onJob?.(null);
  }
  function finishJob(){
    const k = job.kind; cancelJob(); o.onJobDone?.(k);
  }
  function stepJob(t){
    if (!job) return;
    job.ring.userData.ring.scale.setScalar(1 + Math.sin(t * 5) * .08);
    if (job.box){ const p = inCar ? inCar.g.position : avatar.position; job.box.position.set(p.x, inCar ? 2.1 : 1.45 + Math.sin(t * 4) * .05, p.z); job.box.rotation.y = t; }
    if (job.stage === 'pick'){
      job.tag.position.set(job.passenger.position.x, 1.9, job.passenger.position.z);
      const tf = .5 / H * 2 * Math.tan(cam.fov * Math.PI / 360); job.tag.scale.set(256 * tf, 64 * tf, 1);
      job.passenger.userData.arms[1].rotation.z = 2.5 + Math.sin(t * 8) * .3;
      if (inCar && !inCar.T.open && Math.hypot(inCar.x - job.pickPos.x, inCar.z - job.pickPos.z) < 3.2 && Math.abs(inCar.speed) < 3){
        job.stage = 'go'; job.passenger.visible = false; job.tag.visible = false; job.label = `🚕 להסיע את הנוסע ל${job.toName}`; placeJobRing(); o.onJob?.(job.label); msg('🙋 הנוסע עלה! סעו ליעד');
      } else if (inCar?.T.open && Math.hypot(inCar.x - job.pickPos.x, inCar.z - job.pickPos.z) < 3.2) msg('בקטנוע אין מקום לנוסע 🛵. קחו מכונית');
    }
    if (job && job.stage === 'go' && job.needCar && !inCar && Math.hypot(avatar.position.x - job.ring.position.x, avatar.position.z - job.ring.position.z) < 1.5) msg('הנוסע צריך להגיע ברכב 🚕');
  }
  // חץ במסך שמראה לאן ללכת
  function hud(){
    const p = inCar ? inCar.g.position : avatar.position;
    // בלי עבודה: חץ קטן הביתה, כשמתרחקים
    if (inCar === ship){ const d = ship.dest === 'harbor' ? HARBOR_DOCK : ISLAND_DOCK, dx = d.x - p.x, dz = d.z - p.z;
      return { compass: true, to: ship.dest, angle: Math.atan2(dx, -dz), dist: Math.round(Math.hypot(dx, dz)) }; }
    // המצפן מראה גם את היעד של המשימה (אם יש), כשלא באמצע עבודה
    if (!job && cTarget && !inChase()){ const dx = cTarget.x - p.x, dz = cTarget.z - p.z; return { compass: true, to: cTarget.label, angle: Math.atan2(dx, -dz), dist: Math.round(Math.hypot(dx, dz)) }; }
    if (!job) return null;
    const dx = job.ring.position.x - p.x, dz = job.ring.position.z - p.z;
    return { label: job.label, angle: Math.atan2(dx, -dz), dist: Math.round(Math.hypot(dx, dz)) };
  }

  // ---------- ילדים אחרים ----------
  function updateOther(k, info, m){
    let ot = others.get(k);
    if (!ot){
      const root = buildAvatar(info.look, { ...info.worn, pet: undefined, bg: undefined }, items); root.scale.setScalar(S);
      const tag = nameTag(info.name, info.color); scene.add(root); scene.add(tag);
      ot = { root, tag, car: null, carType: null, target: null, seen: 0, name: info.name, color: info.color }; others.set(k, ot);
    }
    if (ot.name !== info.name){ scene.remove(ot.tag); ot.tag = nameTag(info.name, info.color); scene.add(ot.tag); ot.name = info.name; }
    const v = m.v && (CAR_TYPES[m.v] || m.v === 'pirate' || m.v === 'heli') ? m.v : null;
    if (v !== ot.carType){
      if (ot.car) scene.remove(ot.car);
      ot.car = v === 'pirate' ? buildShip('pirate') : v === 'heli' ? buildHeli('#1e88e5') : v ? buildCar(v, m.vc || '#ffffff') : null; ot.carType = v;
      if (ot.car){ ot.car.position.set(m.p[0], 0, m.p[2]); scene.add(ot.car); }
      ot.root.visible = !v || !!CAR_TYPES[v]?.open;
    }
    if (!ot.target) ot.root.position.set(m.p[0], m.p[1], m.p[2]);
    if (!!m.u !== !!ot.um?.visible){ if (!ot.um){ ot.um = umbrella.clone(); scene.add(ot.um); } ot.um.visible = !!m.u; }
    ot.target = m.p; ot.seen = performance.now();
  }
  function removeOther(k){ const ot = others.get(k); if (!ot) return; scene.remove(ot.root); scene.remove(ot.tag); if (ot.car) scene.remove(ot.car); if (ot.um) scene.remove(ot.um); others.delete(k); }
  function stepOthers(now, dt){
    for (const [k, ot] of others){
      if (now - ot.seen > 5000){ removeOther(k); continue; }
      const p = ot.target, r = ot.root, u = r.userData; if (!p) continue;
      const f = Math.min(1, dt * 10);
      r.position.x += (p[0] - r.position.x) * f; r.position.y += (p[1] - r.position.y) * f; r.position.z += (p[2] - r.position.z) * f;
      r.rotation.set(p[3], r.rotation.y + angDiff(p[4], r.rotation.y) * f, p[5], 'YXZ');
      u.legs[0].rotation.x = p[6]; u.legs[1].rotation.x = p[7];
      u.arms[0].rotation.x = p[8]; u.arms[0].rotation.z = p[9]; u.arms[1].rotation.x = p[10]; u.arms[1].rotation.z = p[11];
      u.eyes.scale.y = p[12]; u.body.position.y = p[13];
      if (ot.car){ ot.car.position.set(r.position.x, ot.carType === 'heli' ? r.position.y : 0, r.position.z); if (ot.carType === 'heli') ot.car.userData.rotor.rotation.y += dt * 25; ot.car.rotation.y = r.rotation.y; if (CAR_TYPES[ot.carType]?.open) r.position.y = ot.car.userData.seat.y - HIP + .1; }
      if (ot.um?.visible) ot.um.position.copy(r.position);
      ot.tag.position.set(r.position.x, (ot.car ? 2.6 : r.position.y + 1.95), r.position.z);
      const tf = .55 / H * 2 * Math.tan(cam.fov * Math.PI / 360); ot.tag.scale.set(256 * tf, 64 * tf, 1);
    }
  }
  // ---------- בועות דיבור ----------
  const bubbles = new Map();
  function say(kid, text){
    const old = bubbles.get(kid); if (old){ scene.remove(old.s); old.s.material.map.dispose(); old.s.material.dispose(); }
    const { tx, w, h } = bubbleTex(text);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, sizeAttenuation: false })); s.renderOrder = 6;
    s.userData.size = [w, h]; scene.add(s);
    bubbles.set(kid, { s, t0: performance.now(), dur: Math.min(9000, 3500 + String(text).length * 90) });
  }
  function stepBubbles(now){
    for (const [kid, b] of bubbles){
      const ot = kid === 'me' || typeof kid === 'object' ? null : others.get(kid), who = kid === 'me' ? avatar : typeof kid === 'object' ? kid.root : ot?.root, age = now - b.t0;
      if (!who || age > b.dur){ scene.remove(b.s); b.s.material.map.dispose(); b.s.material.dispose(); bubbles.delete(kid); continue; }
      const pop = Math.min(1, age / 180), fade = age > b.dur - 400 ? (b.dur - age) / 400 : 1, [w, h] = b.s.userData.size;
      const f = .5 / H * 2 * Math.tan(cam.fov * Math.PI / 360) * (.4 + .6 * pop);
      b.s.scale.set(w * f, h * f, 1); b.s.material.opacity = fade; b.s.center.set(.5, 0);
      const car = kid === 'me' ? inCar : ot?.car;
      b.s.position.set(who.position.x, car ? 2.4 : who.position.y + (kid === 'me' ? 1.75 : typeof kid === 'object' ? (kid.h || 1.6) : 2.3), who.position.z);
    }
  }
  function getState(){
    const a = avatar;
    const p = [a.position.x, a.position.y, a.position.z, a.rotation.x, a.rotation.y, a.rotation.z, U.legs[0].rotation.x, U.legs[1].rotation.x,
      U.arms[0].rotation.x, U.arms[0].rotation.z, U.arms[1].rotation.x, U.arms[1].rotation.z, U.eyes.scale.y, U.body.position.y].map(r2);
    const tr = htr?.stateFor(); if (tr) return { p, ...tr };
    return inCar ? { p, v: inCar.type, vc: inCar.color } : para ? { p, u: 1 } : { p };
  }

  // מתחילים בתוך עיגול של דלת (הבית, או הבניין שממנו חזרנו)? לא נכנסים שוב עד שיוצאים ממנו
  inRing = doors.find(d => Math.hypot(sp.x - d.pos.x, sp.z - d.pos.z) < 2.4) || null;
  inApt = entrances.find(e => Math.hypot(sp.x - e.x, sp.z - e.z) < 1.5) || null;
  // יצאו מהבית ברכב: מתחילים בתוכו, בחניה ליד הבית
  if (o.startCar){ const c = cars.find(x => x.owner === 'me' && x.type === o.startCar.type) || cars.find(x => x.owner === 'me'); if (c){ enterCar(c); target.set(c.x, 0, c.z); } }

  // ---------- לולאה ----------
  let raf = 0, last = performance.now(), t0 = last, blinkAt = 2, hudT = 0;
  const ro = new ResizeObserver(() => { W = host.clientWidth || W; H = host.clientHeight || H; renderer.setSize(W, H, false); placeCam(); }); ro.observe(host);
  function loop(now){
    raf = requestAnimationFrame(loop);
    if (!host.isConnected || host.offsetParent === null) return;
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
    if (hwFrozen) return;   // עברנו לעולם השני: התמונה נעצרת בדיוק ברגע המעבר, והעולם החדש ממשיך ממנו
    let mv = moveVec();
    if (dig){ mv = { x: 0, y: 0 }; stepDig(dt, now); }
    else if (inChase() && !climb){
      // באי: למעלה/למטה הולכים קדימה/אחורה, ימינה/שמאלה מסתובבים
      const turn = Math.abs(mv.x) > .25 ? mv.x : 0, f = Math.abs(mv.y) > .2 ? mv.y : 0;
      avatar.rotation.y -= turn * 2.4 * dt;
      if (f){ const ry = avatar.rotation.y, sp = f > 0 ? 1 : .55; walk(dt, t, { x: Math.sin(ry) * f * sp, y: -Math.cos(ry) * f * sp }, false); }
      else if (turn){ U.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 9 + i * Math.PI) * .3); }
      mv = { x: 0, y: 0 };
    }
    if (htr?.riding){ htr.step(dt, mv, now); mv = { x: 0, y: 0 }; }
    else if (htr){ htr.step(dt, { x: 0, y: 0 }, now); if (hwFrozen) return; }
    wq?.step(dt);
    if (htr?.riding) {}
    else if (inCar?.T.heli) fly(dt, mv);
    else if (inCar) drive(dt, mv);
    else if (Math.hypot(mv.x, mv.y) > .08) walk(dt, t, mv);
    else if (climb || vy) {}
    else { U.legs.forEach(l => l.rotation.x *= .8); U.arms.forEach((a, i) => { a.rotation.x *= .8; a.rotation.z = (i ? 1 : -1) * (.32 + Math.sin(t * 2.2) * .03); }); U.body.position.y = Math.sin(t * 2.2) * .02; }
    if (t > blinkAt){ const k = (t - blinkAt) / .14; U.eyes.scale.y = k < 1 ? 1 - Math.sin(k * Math.PI) * .9 : 1; if (k >= 1) blinkAt = t + 2 + Math.random() * 3; }
    stepQuest(t, now); stepClods(dt); stepHeist(t, now); stepLuna(t, dt); if (fdecor){ stepFutureDecor(fdecor.anim, t); stepFutureGround(groundG, t); } if (wdecor) stepWestDecor(wdecor.anim, t, E); stepHighway(dt, now); if (future) stepFuture(dt, t, now); stepMission(t, now, dt); stepVertical(dt, t); stepNpcs(dt); stepPeds(dt, t, now); stepStars(t); stepOthers(now, dt); stepBubbles(now); stepJob(t); if (avatar.position.y < .3) checkDoors();
    doors.forEach(d => d.ring.userData.ring.rotation.z = t * .6);
    // המצלמה הולכת אחרי הדמות, וברכב מסתכלת קצת קדימה
    const p = inCar ? inCar.g.position : avatar.position, look = inCar ? inCar.speed * .35 : 0;
    const fx = p.x + (inCar ? Math.sin(inCar.ry) * look : 0), fz = p.z + (inCar ? Math.cos(inCar.ry) * look : 0) - .5 + (htr?.lookAhead() || 0);
    target.x += (fx - target.x) * Math.min(1, dt * 4); target.z += (fz - target.z) * Math.min(1, dt * 4); target.y += ((inCar ? (inCar.T.heli ? inCar.y * .6 : 0) : avatar.position.y * .85) - target.y) * Math.min(1, dt * 3); placeCam(dt);
    checkView(now);
    if (now - hudT > 150){ hudT = now; o.onHud?.(hud()); }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);

  return {
    setJoy(x, y){ joy.x = x; joy.y = y; },
    held(){ return { keys: [...keys], joy: { x: joy.x, y: joy.y } }; },
    westStart: () => wq?.start(), westStop: () => wq?.stop(), westDone: d => wq?.setDone(d), get westActive(){ return !!wq?.active; }, westOffice: () => wq?.office,
    action, horn, startJob, jobState, actionKind, setQuest, openChest, setMission, launchPod, signal, cancelJob, say, getState, updateOther, removeOther,
    hasOther: k => others.has(k), othersCount: () => others.size,
    // למפה: ילדים אחרים ויעד העבודה
    othersPos(){ return [...others.values()].map(ot => ({ x: ot.root.position.x, z: ot.root.position.z, color: ot.color, name: ot.name })); },
    jobTarget(){ return job ? { x: job.ring.position.x, z: job.ring.position.z } : null; },
    get inCar(){ return !!inCar; }, pads: () => pads.map(p => ({ x: p.x, z: p.z })), heliAt: () => ({ x: heli.x, z: heli.z }), get tilt(){ return tilt; }, get height(){ return avatar.position.y; }, get job(){ return job; },
    captainSay(text){ say(capKey, text); },
    startDig, get digging(){ return !!dig; }, setHeist, startTrail, trailInfo,
    setCompassTarget(t){ cTarget = t; }, lunaGate: { x: E - 1.6, z: -36 }, setLuna, lunaPos: () => ({ ...luna.pos, tickets: TICKETS }),
    celebrate(at = pc, n = 12){ for (let i = 0; i < n; i++) setTimeout(() => fx.burst(V(at.x + (Math.random() - .5) * 20, 12 + Math.random() * 10, at.z + (Math.random() - .5) * 20)), i * 300); }, get chase(){ return chaseK > .5; },
    freeze(on){ frozen = !!on; if (on) target.copy(avatar.position); },
    nearCaptain(){ return !inCar && Math.hypot(avatar.position.x - captain.position.x, avatar.position.z - captain.position.z) < 6; },
    shipAtIsland(){ return Math.hypot(ship.x - ISLAND_DOCK.boatX, ship.z - ISLAND_DOCK.boatZ) < 25; },
    // בעיר העתיד המשימות של העיר הישנה לא פעילות
    setHighwayOpen(v){ hwOpen = !west && (future || !!v); }, HWL, HWF, HWS, zOfU: u => future ? E + HWF - (u - HWS) : -E - u, places: PL,
    ...(west ? { setQuest(){}, setMission(){}, setHeist(){}, setLuna(){}, startTrail(){}, lunaPos: () => null, nearCaptain: () => false, setFut(){}, futPos: () => null, startTrial(){}, stopTrial(){}, trailInfo: () => null } : {}),
    sheriffSay(text){ if (htr?.sheriff) say(htr.sheriff, text); }, get riding(){ return !!htr?.riding; },
    ...(future ? { setQuest(){}, setMission(){}, setHeist(){}, setLuna(){}, startTrail(){}, lunaPos: () => null, nearCaptain: () => false,
      setFut: (m, w4) => fq.setState(m, w4), futPos: () => fq.P, futBarak: () => fq.barakAt(), startTrial: () => fq.startTrial(), stopTrial: () => fq.stopTrial(), trailInfo: () => fq.trialInfo() } : {}), world: future ? 'future' : west ? 'west' : 'main', E,
    where(){ const p = inCar ? inCar.g.position : avatar.position; return { x: r2(p.x), z: r2(p.z), ry: r2(inCar ? inCar.ry : avatar.rotation.y) }; },
    setLook(lk, wn){
      look = lk; worn = wn;
      const n = buildAvatar(look, { ...worn, pet: undefined, bg: undefined }, items); n.scale.setScalar(S);
      n.position.copy(avatar.position); n.rotation.copy(avatar.rotation); n.visible = avatar.visible; scene.remove(avatar); avatar = n; U = n.userData; scene.add(n);
    },
    addOwnedCar,
    // יוצאים מדלת של בניין (למשל אחרי המעבר הסודי)
    entranceOf: name => entrances.find(e => e.name === name) || null,
    placeAt(x, z, ry = 0){ avatar.position.set(x, 0, z); avatar.rotation.y = ry; target.set(x, 0, z); const en = entrances.find(e => Math.hypot(x - e.x, z - e.z) < 2); if (en) inApt = en; },
    dispose(){ window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur); cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss?.(); },
    starsInfo(){ return { total: stars.length, got: stars.filter(st => !st.m.visible).length }; },
    _debug: { htr: () => htr, wq: () => wq, cam, hwCars, tickets, TICKETS, luna, paws, dana, partSpots, bip, heli, pads, TALLEST, ship, keyObj, spots, entrances, solids, state: () => ({ x: avatar.position.x, y: avatar.position.y, z: avatar.position.z, inCar: !!inCar, climb: !!climb, vy, para, speed: inCar?.speed || 0, cx: inCar?.x, cz: inCar?.z, cry: inCar?.ry, carStuck: inCar ? carBlocked(inCar, inCar.x, inCar.z, inCar.ry) : false }), bubbles: () => [...bubbles.keys()], ladders, stars, peds, avatar, cars, npcs, doors, teleport(x, z){ avatar.position.set(x, 0, z); target.set(x, 0, z); }, enter(i){ enterCar(cars[i]); }, get car(){ return inCar; } }
  };
}
