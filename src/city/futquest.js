// עיר העתיד: הדמויות, החפצים והמכונות של ארבע המשימות (מה שרואים בעולם).
// מה קורה בכל שלב, ומה אומרים, נמצא ב-futquest-ui.js. ההתקדמות נשמרת בשרת (kid_future).
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';
import { blockCenter, signTex, buildHorse, stepHorse, HALF, ROAD } from './models.js';
import { TX } from './trail.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
const glow = (c, ei = 1.2) => mat(c, { e: c, ei });

// רובוט: גוף עגול, ראש עם מסך-עיניים, ידיים, ואנטנה. kind: zip / astro
export function buildRobot(col, kind = 'zip'){
  const g = new THREE.Group(), shell = mat(col, { m: .5, r: .3 }), dark = mat('#263238', { r: .4 }), white = mat('#eceff1', { m: .3, r: .3 });
  const body = new THREE.Group(); g.add(body);
  body.add(mesh(new THREE.SphereGeometry(.5, 20, 16), shell, V(0, .75, 0)));
  body.add(mesh(cyl(.32, .4, .25, 16), white, V(0, .3, 0)));
  body.add(mesh(new THREE.TorusGeometry(.5, .05, 8, 30), glow('#00e5ff'), V(0, .75, 0), [Math.PI / 2, 0, 0]));
  const head = new THREE.Group(); head.position.y = 1.45; g.add(head);
  head.add(mesh(box(.75, .5, .55), shell));
  head.add(mesh(box(.6, .32, .05), dark, V(0, 0, .28)));
  const eyes = [-.13, .13].map(x => mesh(new THREE.SphereGeometry(.06, 10, 8), glow('#76ff03', 1.6), V(x, .02, .31))); eyes.forEach(e => head.add(e));
  const ant = new THREE.Group(); ant.position.y = .25; head.add(ant);
  ant.add(mesh(cyl(.02, .02, .35, 6), white, V(0, .17, 0)));
  const bulb = mesh(new THREE.SphereGeometry(.08, 10, 8), glow('#ff4081', 1.5), V(0, .38, 0)); ant.add(bulb);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .55, .95, 0); a.add(mesh(cyl(.06, .06, .5, 8), white, V(0, -.25, 0))); a.add(mesh(new THREE.SphereGeometry(.1, 10, 8), shell, V(0, -.52, 0))); g.add(a); return a; });
  if (kind === 'astro'){
    // צלחת אנטנה על הגב: מקשיבה לאותות מהשמיים
    const dish = new THREE.Group(); dish.position.set(0, 1.25, -.45); g.add(dish);
    dish.add(mesh(new THREE.SphereGeometry(.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 3), mat('#cfd8dc', { m: .6, r: .3, side: THREE.DoubleSide }), V(0, 0, 0), [-.9, 0, 0]));
    dish.add(mesh(cyl(.02, .02, .45, 6), white, V(0, .15, .12), [-.9, 0, 0]));
    g.userData.dish = dish;
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  Object.assign(g.userData, { head, eyes, bulb, arms, body });
  return g;
}

// הולוגרמה של אישה (הספרנית נובה): דמות שקופה וזוהרת על בסיס עגול
export function hologramize(root, col = '#00e5ff'){
  const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, depthWrite: false });
  root.traverse(o => { if (o.isMesh){ o.material = m; o.castShadow = false; } });
  const g = new THREE.Group(); g.add(root);
  g.add(mesh(cyl(.6, .7, .15, 24), mat('#37474f', { m: .6, r: .3 }), V(0, .07, 0)));
  const ring = mesh(new THREE.TorusGeometry(.55, .04, 6, 30), new THREE.MeshBasicMaterial({ color: col }), V(0, .16, 0), [Math.PI / 2, 0, 0]); g.add(ring);
  const cone = mesh(new THREE.ConeGeometry(.6, 2.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false }), V(0, 1.2, 0), [Math.PI, 0, 0]); g.add(cone);
  g.userData.holo = m;
  return g;
}

// חפץ לאיסוף: ליבה זוהרת שמסתובבת, הילה, ועמוד אור לשמיים (רואים מרחוק). kind: chip / word / orb / frag / star
export function buildItem(kind, col){
  const g = new THREE.Group(), core = new THREE.Group(); core.position.y = 1; g.add(core);
  const c = col || { chip: '#76ff03', word: '#00e5ff', orb: '#ffea00', frag: '#d500f9', star: '#40c4ff', shoe: '#ffca28' }[kind] || '#00e5ff';
  if (kind === 'chip'){ core.add(mesh(box(.6, .08, .45), mat('#1b5e20', { r: .4 }))); for (let i = 0; i < 6; i++) core.add(mesh(box(.1, .06, .1), i % 2 ? glow(c) : mat('#b0bec5', { m: .8 }), V(-.2 + (i % 3) * .2, .07, i < 3 ? -.1 : .1))); core.rotation.x = -.9; }
  if (kind === 'word'){ core.add(mesh(box(1, .6, .03), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }))); core.add(mesh(new THREE.TorusGeometry(.35, .03, 6, 24), glow(c))); }
  if (kind === 'orb'){ core.add(mesh(new THREE.IcosahedronGeometry(.35, 1), glow(c, 1.4))); core.add(mesh(new THREE.TorusGeometry(.5, .03, 6, 24), glow('#ffffff', .8), V(0, 0, 0), [Math.PI / 2, 0, 0])); }
  if (kind === 'frag'){ core.add(mesh(new THREE.CircleGeometry(.5, 5), mat('#4a148c', { side: THREE.DoubleSide, e: c, ei: .4 }))); for (let i = 0; i < 5; i++) core.add(mesh(new THREE.OctahedronGeometry(.05, 0), glow('#ffffff', 2), V(Math.cos(i * 1.3) * .3, Math.sin(i * 1.7) * .3, .03))); }
  if (kind === 'shoe'){ core.add(mesh(new THREE.TorusGeometry(.38, .09, 8, 24, Math.PI * 1.4), mat(c, { m: .8, r: .25, e: c, ei: .3 }), V(0, 0, 0), [0, 0, -Math.PI * .2])); for (let i = 0; i < 6; i++){ const a = -Math.PI * .2 + (i + .5) / 6 * Math.PI * 1.4; core.add(mesh(new THREE.SphereGeometry(.04, 6, 4), mat('#5d4037'), V(Math.cos(a) * .38, Math.sin(a) * .38, .08))); } }
  if (kind === 'star'){ core.add(mesh(new THREE.OctahedronGeometry(.5, 0), mat(c, { e: c, ei: 1, t: .9, m: .3, r: .1 }))); }
  const halo = mesh(new THREE.SphereGeometry(kind === 'orb' ? .7 : .9, 16, 12), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .15, depthWrite: false })); halo.position.y = 1; g.add(halo);
  const beam = mesh(cyl(.35, .35, 40, 12), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 20; g.add(beam);
  g.traverse(m => { if (m.isMesh) m.castShadow = false; });
  g.userData = { core, halo, beam };
  return g;
}

// ניצוץ: רחפן קטן ועצוב (הכוכב שנפל). עין אחת גדולה ושני מדחפים
export function buildSpark(){
  const g = new THREE.Group(), shell = mat('#e3f2fd', { m: .4, r: .25 });
  const b = new THREE.Group(); b.position.y = .6; g.add(b);
  b.add(mesh(new THREE.SphereGeometry(.4, 20, 14), shell));
  b.add(mesh(new THREE.SphereGeometry(.18, 14, 10), glow('#40c4ff', 1.5), V(0, .05, .3)));
  const props = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .55, .15, 0); p.add(mesh(cyl(.04, .04, .2, 6), shell)); const bl = mesh(box(.5, .02, .07), mat('#90a4ae'), V(0, .12, 0)); p.add(bl); b.add(p); return bl; });
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData = { b, props };
  return g;
}

// מנוע ענן: מנוע ענק שמחזיק את העיר באוויר, מעבר לקצה. ולידו עמדת הפעלה עם כפתור
export function buildEngine(){
  const g = new THREE.Group(), metal = mat('#b0bec5', { m: .7, r: .3 }), dark = mat('#37474f', { m: .5, r: .4 });
  const eng = new THREE.Group(); eng.position.set(0, -3, 0); g.add(eng);
  eng.add(mesh(cyl(3, 2.2, 6, 28), metal));
  eng.add(mesh(new THREE.TorusGeometry(3, .25, 8, 36), dark, V(0, 2.4, 0), [Math.PI / 2, 0, 0]));
  const flame = mesh(new THREE.ConeGeometry(2, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#40c4ff', transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide }), V(0, -6.5, 0), [Math.PI, 0, 0]); eng.add(flame);
  const ring = mesh(new THREE.TorusGeometry(2.2, .2, 8, 36), glow('#ff1744'), V(0, -3, 0), [Math.PI / 2, 0, 0]); eng.add(ring);
  // העמדה (על הדשא, בתוך העיר)
  const con = new THREE.Group(); g.add(con);
  con.add(mesh(cyl(.35, .45, 1.1, 12), dark, V(0, .55, 0)));
  con.add(mesh(box(.9, .5, .12), dark, V(0, 1.2, 0), [-.5, 0, 0]));
  const btn = mesh(cyl(.16, .16, .1, 16), glow('#ff1744'), V(0, 1.28, .08), [Math.PI / 2 - .5, 0, 0]); con.add(btn);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData = { eng, flame, ring, btn, con };
  return g;
}
function setEngine(e, on){ const c = on ? '#76ff03' : '#ff1744'; e.userData.ring.material = glow(c); e.userData.btn.material = glow(c); e.userData.flame.material.color.set(on ? '#40c4ff' : '#455a64'); e.userData.on = on; }

// מצפה כוכבים קטן בקצה הצפוני: כיפה עם חריץ וטלסקופ
function buildObservatory(){
  const g = new THREE.Group(), white = mat('#eceff1', { r: .4 });
  g.add(mesh(cyl(3, 3.2, 3, 28), white, V(0, 1.5, 0)));
  g.add(mesh(new THREE.SphereGeometry(3, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat('#b0bec5', { m: .5, r: .3 }), V(0, 3, 0)));
  g.add(mesh(box(1.2, 2.6, .4), mat('#263238'), V(0, 4.6, 2.2), [-.6, 0, 0]));
  g.add(mesh(cyl(.4, .5, 4, 14), mat('#455a64', { m: .6 }), V(0, 5.4, 1.6), [-.9, 0, 0]));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

// שער סגור בצפון: הדרך לעולם הבא (בקרוב). נדלק בסוף המשימה הרביעית
function buildNorthGate(){
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(3.2, .35, 12, 48), mat('#7e57c2', { m: .5, r: .3 }), V(0, 3.6, 0)); g.add(ring);
  const disc = mesh(new THREE.CircleGeometry(3, 40), new THREE.MeshBasicMaterial({ color: '#d500f9', transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false }), V(0, 3.6, 0)); g.add(disc);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('🌌', 'בקרוב...', '#ede7f6') })); s.scale.set(6, 1.75, 1); s.position.y = 8; g.add(s);
  g.userData = { ring, disc, sign: s };
  return g;
}

// ---------- המשימות בעיר ----------
// ctx: { scene, spots, ladders, jpads, TALLEST, me(): {x,y,z,air}, onGet(kind, i), say(key, text) }
export function mountFutQuest(ctx){
  const { scene, spots } = ctx;
  const HC = blockCenter(3, 3);                    // משטח השיגור (במקום הבית)
  const SC = V(36, 0, 43);                          // מול בית הספר
  const roofs = [...ctx.ladders].sort((a, b) => b.h - a.h);
  const roofAt = (L, dx = -2) => V(L.roof.at.x + dx, L.h + .05, L.roof.at.z);
  const padAt = (i, y = 4.4) => { const p = ctx.jpads[i % ctx.jpads.length].position; return V(p.x, y, p.z); };
  const T = ctx.TALLEST;
  // איפה כל דבר (מיקומים קבועים: אותו דבר אצל כולם)
  const P = {
    zip: V(HC.x - 3, 0, HC.z + 3.2), ora: V(HC.x + 3, 0, HC.z + 3.2), nova: V(SC.x + 4, 0, SC.z - .4), astro: V(0, 0, -78),
    chips: [V(-41, 0, -77.5), padAt(0), roofAt(roofs[0]), V(63, 0, -8.5)],
    words: [V(-48, 0, 60), padAt(3), roofAt(roofs[1]), V(-77.5, 0, 8), V(0, 0, -60)],
    star: V(-57, 0, -56.5),
    orbs: [V(-24, 0, -24), V(0, 0, -48), V(24, 0, -24), V(48, 0, 0), V(24, 0, 24), V(0, 0, 48), V(-24, 0, 24), V(-48, 0, 0)],
    engines: [V(-77.6, 0, -77.6), V(77.6, 0, -77.6), V(77.6, 0, 77.6), V(-77.6, 0, 77.6)],
    frags: [V(T.roof.at.x + 2, T.h + .05, T.roof.at.z), V(41, 0, 77.5), padAt(6)],
    // משימה 5
    sheriff: V(TX - 4.4, 0, -(HALF + ROAD / 2 + 3) + 1.2),
    shoes: [V(48, 0, 77.5), padAt(4), roofAt(roofs[3])],
    barak: [V(-72, 0, 36), V(24, 0, 72), V(72, 0, -48)]
  };
  const add = o => { scene.add(o); return o; };
  // הדמויות
  const zip = add(buildRobot('#ffb300', 'zip')); zip.position.copy(P.zip);
  const astro = add(buildRobot('#5c6bc0', 'astro')); astro.position.copy(P.astro);
  const ora = add(ctx.person('engineer-ora')); ora.position.copy(P.ora).setY(.2);
  { const hat = new THREE.Group(); hat.add(mesh(new THREE.SphereGeometry(.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffca28', { r: .4 }))); hat.add(mesh(cyl(.7, .7, .05, 20), mat('#ffb300'), V(0, 0, .05)));
    const hy = new THREE.Box3().setFromObject(ora).max.y / ora.scale.y; hat.position.set(0, hy - .2, 0); ora.add(hat); }
  const nova = add(hologramize(ctx.person('librarian-nova'), '#00e5ff')); nova.position.copy(P.nova);
  const obs = add(buildObservatory()); obs.position.set(0, -1, -86);
  const gate = add(buildNorthGate()); gate.position.set(8, 0, -82);
  const engines = P.engines.map(p => { const e = add(buildEngine()); e.position.copy(p); e.userData.eng.position.set(Math.sign(p.x) * 7, -3, Math.sign(p.z) * 7); setEngine(e, true); return e; });
  const spark = add(buildSpark()); spark.position.copy(P.star);
  spots.push({ kind: 'fut', id: 'zip', x: P.zip.x, z: P.zip.z + 1.3, r: 1.6 }, { kind: 'fut', id: 'ora', x: P.ora.x, z: P.ora.z + 1.3, r: 1.6 },
    { kind: 'fut', id: 'nova', x: P.nova.x, z: P.nova.z + 1.2, r: 1.6 }, { kind: 'fut', id: 'astro', x: P.astro.x, z: P.astro.z + 1.4, r: 1.7 },
    { kind: 'fut', id: 'star', x: P.star.x, z: P.star.z + 1.2, r: 1.5 },
    ...P.engines.map((p, n) => ({ kind: 'fut', id: 'engine', n, x: p.x - Math.sign(p.x) * 1.2, z: p.z - Math.sign(p.z) * 1.2, r: 1.4 })));
  ctx.solids.push({ x: P.zip.x, z: P.zip.z, hw: .45, hd: .45 }, { x: P.astro.x, z: P.astro.z, hw: .45, hd: .45 }, ...P.engines.map(p => ({ x: p.x, z: p.z, hw: .4, hd: .4 })));

  // החפצים: כל אחד מופיע רק כשצריך אותו
  const mk = (kind, at, col) => { const g = add(buildItem(kind, col)); g.position.copy(at); g.position.y = at.y; g.visible = false; return g; };
  const items = {
    chip: P.chips.map(p => mk('chip', p)), word: P.words.map(p => mk('word', p)), orb: P.orbs.map(p => mk('orb', p)), frag: P.frags.map(p => mk('frag', p)), shoe: P.shoes.map(p => mk('shoe', p))
  };
  // ברק: הסוסה של השריף, שברחה לעיר. בורחת כשמתקרבים, עד המקום האחרון. אחר כך הולכת אחריכם
  const barak = add(buildHorse('gold', '#c62828')); barak.position.copy(P.barak[0]); barak.visible = false;
  const B = { i: 0, run: null, caught: false, home: false };
  let st = { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} }, trial = null, wait4 = false;
  const TRIAL_T = 100;
  function setState(s, w4){
    st = s; wait4 = !!w4;
    const s1 = s[1]?.step || 0, s2 = s[2]?.step || 0, s3 = s[3]?.step || 0, s4 = s[4]?.step || 0;
    items.chip.forEach((g, i) => g.visible = !s[1]?.done_at && s1 === i + 1);
    items.word.forEach((g, i) => g.visible = !!s[1]?.done_at && !s[2]?.done_at && s2 === i + 1);
    items.frag.forEach((g, i) => g.visible = !!s[3]?.done_at && !s[4]?.done_at && s4 === i + 2 && !(i > 0 && wait4));
    // ניצוץ: עצוב בגן עד שמוצאים אותו; אחרי המשימה הוא מרחף ליד נובה
    spark.visible = !!s[1]?.done_at && (s2 >= 7 || !!s[2]?.done_at);
    if (s[2]?.done_at) spark.position.set(P.nova.x + 1.6, 1.2, P.nova.z + .4); else spark.position.copy(P.star);
    // המנועים: כבויים מהרגע שאורה מספרת על התקלה, ונדלקים אחד אחד
    engines.forEach((e, n) => setEngine(e, !s[2]?.done_at || !!s[3]?.done_at || s3 < 1 || s3 >= 5 + n));
    // השער הישן בצפון הוחלף בשביל הסוסים (trail.js)
    gate.visible = false;
    const s5 = s[5]?.step || 0, on5 = !!s[4]?.done_at && !s[5]?.done_at;
    items.shoe.forEach((g, i) => g.visible = on5 && s5 === i + 1);
    barak.visible = on5 && s5 >= 5;
    if (barak.visible && s5 >= 7){ barak.position.set(P.sheriff.x + 2.2, 0, P.sheriff.z + 1.6); barak.rotation.y = -Math.PI / 2; }
    if (s5 !== 5){ B.i = 0; B.run = null; B.caught = false; } if (s5 !== 6) B.home = false;
    if (s5 === 5 && !B.run) barak.position.copy(P.barak[B.i]);
  }
  // מרוץ האנרגיה: 8 כדורים בזמן מוגבל (אפשר ברגל, ברכב, ובשערים)
  function startTrial(){ trial = { t0: performance.now(), got: new Set() }; items.orb.forEach(g => g.visible = true); }
  function stopTrial(){ trial = null; items.orb.forEach(g => g.visible = false); }
  function trialInfo(){ return trial ? { left: Math.max(0, Math.ceil(TRIAL_T - (performance.now() - trial.t0) / 1000)), got: trial.got.size, n: items.orb.length } : null; }

  function step(t, now, dt){
    // הדמויות זזות קצת
    const me = ctx.me();
    [zip, astro].forEach((r, i) => { const u = r.userData; u.bulb.material = glow(Math.sin(t * 4 + i) > 0 ? '#ff4081' : '#880e4f', 1.5); u.head.rotation.y = Math.sin(t * .9 + i) * .4; r.position.y = Math.abs(Math.sin(t * 2.5 + i)) * .05;
      const near = Math.hypot(me.x - r.position.x, me.z - r.position.z) < 5; u.arms[1].rotation.z = near ? 2.3 + Math.sin(t * 8) * .4 : 0; });
    if (astro.userData.dish) astro.userData.dish.rotation.y = Math.sin(t * .5) * .8;
    nova.userData.holo.opacity = .45 + Math.sin(t * 6) * .08 + (Math.random() < .03 ? -.3 : 0); nova.rotation.y = Math.sin(t * .6) * .3;
    const sad = !st[2]?.done_at; spark.userData.props.forEach(p => p.rotation.y += dt * (sad ? 3 : 25)); spark.userData.b.position.y = sad ? .45 + Math.sin(t * 2) * .03 : .6 + Math.sin(t * 3) * .2; spark.userData.b.rotation.z = sad ? .35 : Math.sin(t * 2) * .2;
    engines.forEach(e => { const u = e.userData; u.flame.scale.y = u.on ? 1 + Math.sin(t * 20) * .08 : .3; u.flame.material.opacity = u.on ? .55 : .15; });
    // ברק
    if (barak.visible){ const s5 = st[5]?.step || 0;
      if (s5 === 5){
        if (B.run){ const k = Math.min(1, (now - B.run.t0) / B.run.ms), a = B.run.from, b = B.run.to; barak.position.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k); barak.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); stepHorse(barak, 14, dt); if (k >= 1) B.run = null; }
        else { stepHorse(barak, 0, dt); const d = Math.hypot(me.x - barak.position.x, me.z - barak.position.z);
          if (B.i < P.barak.length - 1 && d < 8){ const from = barak.position.clone(), to = P.barak[++B.i]; B.run = { from, to, t0: now, ms: from.distanceTo(to) / 14 * 1000 }; ctx.onGet('barak-run', B.i); }
          else if (B.i === P.barak.length - 1 && d < 2.6 && !me.air && !B.caught){ B.caught = true; ctx.onGet('barak-caught'); } } }
      else if (s5 === 6){
        // הולכת אחריכם, קצת מאחור
        const dx = me.x - barak.position.x, dz = me.z - barak.position.z, d = Math.hypot(dx, dz), sp = d > 3 ? Math.min(12, d * 2) : 0;
        if (sp){ barak.position.x += dx / d * sp * dt; barak.position.z += dz / d * sp * dt; barak.rotation.y = Math.atan2(dx, dz); }
        stepHorse(barak, sp, dt);
        if (!B.home && Math.hypot(barak.position.x - P.sheriff.x, barak.position.z - P.sheriff.z) < 9){ B.home = true; ctx.onGet('barak-home'); } }
      else stepHorse(barak, 0, dt); }
    // איסוף
    const near = (g, r = 1.3) => { const dy = me.y - (g.position.y - .05); return Math.hypot(me.x - g.position.x, me.z - g.position.z) < (me.air ? 3 : r) && (me.air ? Math.abs(dy) < 4 : dy > -1 && dy < 1.4); };
    for (const [kind, list] of Object.entries(items)) list.forEach((g, i) => {
      if (!g.visible) return;
      const u = g.userData; u.core.rotation.y = t * 2; u.core.position.y = 1 + Math.sin(t * 3 + i) * .15; u.halo.scale.setScalar(1 + Math.sin(t * 4) * .1);
      if (kind === 'orb' && !trial) return;
      if (!near(g, kind === 'orb' ? 1.8 : 1.3)) return;
      g.visible = false;
      if (kind === 'orb'){ trial.got.add(i); ctx.onGet('orb', trial.got.size); if (trial.got.size >= items.orb.length){ trial = null; ctx.onGet('trial-done'); } return; }
      ctx.onGet(kind, i);
    });
    if (trial && now - trial.t0 > TRIAL_T * 1000){ stopTrial(); ctx.onGet('trial-fail'); }
  }
  return { P, setState, step, startTrial, stopTrial, trialInfo, celebrateAt: id => P[id], barakAt: () => { const p = (st[5]?.step || 0) === 5 ? P.barak[B.i] : barak.position; return { x: p.x, z: p.z }; } };
}
