// שביל העפר בין עיר העתיד למערב הפרוע. כמו הכביש המהיר: שביל אחד ארוך בין שני העולמות,
// ובנקודה קבועה עוברים לעולם השני בדיוק באותו מקום ובאותה מהירות.
// רוכבים רק על סוס: הסוס דוהר לבד קדימה, ימינה/שמאלה = עוברים מסלול, ✋ / רווח / למעלה = קופצים.
// בדרך צפונה יש מכשולים: גזעים לרוחב כל השביל (קופצים מעליהם) וסלעים וקקטוסים (עוקפים אותם). כל נפילה מחזירה לתחילת השביל.
// בדרך חזרה (דרומה) אין מכשולים.
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';
import { buildHorse, stepHorse, signTex } from './models.js';
import { cactus } from './west.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TX = 12, LANE_W = 2.4, U_TOT = 320, TS = 230;   // TX: מרכז השביל (x), U_TOT: אורך השביל, TS: נקודת המעבר בין העולמות
export const FUT_SKY = new THREE.Color('#c9b6ff'), FUT_FOG = new THREE.Color('#d9c9ff'), WEST_SKY_C = new THREE.Color('#ffd8a8'), WEST_FOG_C = new THREE.Color('#f6d3a1');

// המכשולים: קבועים (אותו מסלול בכל ניסיון). בכל שורת סלעים נשאר מסלול פנוי, והוא תמיד ליד הפנוי הקודם
export function trailObstacles(){
  const rows = []; let seed = 41, free = 1; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let u = 38; u < U_TOT - 22;){
    const k = u / U_TOT;
    const rocks = rows.length >= 2 && rows.slice(-2).every(r => r.kind === 'rock'), logs = rows.length && rows[rows.length - 1].kind === 'log' && rnd() < .5;
    if (!logs && (rocks || rnd() < .42 + .1 * k)) rows.push({ u, kind: 'log' });
    else { free = Math.max(0, Math.min(2, free + Math.floor(rnd() * 3) - 1)); const n = rnd() < .3 + .4 * k ? 2 : 1;
      const lanes = [0, 1, 2].filter(l => l !== free).sort(() => rnd() - .5).slice(0, n); rows.push({ u, kind: 'rock', lanes, looks: lanes.map(() => Math.floor(rnd() * 3)) }); }
    u += Math.max(17, 27 - 9 * k) + rnd() * 6;
  }
  return rows;
}
const laneX = l => TX + (l - 1) * LANE_W;

// ctx: { scene, E, world: 'future'|'west', avatar(), U(), HIP, horse: {coat, saddle}|null (הסוס שלי), state (ממשיכים מהעולם הקודם), person(id), on(kind, info) }
export function mountTrail(ctx){
  const { scene, E } = ctx, west = ctx.world === 'west';
  const zOf = u => west ? E + (U_TOT - u) : -E - u, uOf = z => west ? U_TOT - (z - E) : -E - z;
  const g = new THREE.Group(); scene.add(g);
  // ---------- השביל ----------
  const u0 = west ? TS - 130 : -2, u1 = west ? U_TOT + 2 : U_TOT + 30, L = u1 - u0, zc = (zOf(u0) + zOf(u1)) / 2;
  const tex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#b98a55'; x.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 300; i++){ x.fillStyle = Math.random() < .5 ? 'rgba(90,55,25,.2)' : 'rgba(255,235,190,.2)'; x.fillRect(Math.random() * 64, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 2); }
    x.fillStyle = 'rgba(80,50,20,.25)'; [14, 30, 46].forEach(px => x.fillRect(px, 0, 4, 256));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, L / 12); return t; })();
  const top = mesh(new THREE.PlaneGeometry(9, L), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), V(TX, .03, zc), [-Math.PI / 2, 0, 0]); top.castShadow = false; top.receiveShadow = true; g.add(top);
  if (!west){
    // בעיר העתיד השביל הוא רכס אדמה שמרחף מעל העננים, ולקראת נקודת המעבר המדבר מופיע מתחת
    g.add(mesh(new THREE.BoxGeometry(9.6, 1.6, L), mat('#8d5a33', { r: 1 }), V(TX, -.8, zc)));
    for (let u = 10; u < u1; u += 22) g.add(mesh(new THREE.ConeGeometry(3.5, 9, 6), mat('#7a4a2a', { r: 1 }), V(TX, -6, zOf(u)), [Math.PI, 0, 0]));
    const zA = zOf(TS - 110), zB = zOf(TS - 10);
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(230,196,140,0)'); gr.addColorStop(1, 'rgba(230,196,140,1)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
    const ft = new THREE.CanvasTexture(c); ft.colorSpace = THREE.SRGBColorSpace;
    const fade = mesh(new THREE.PlaneGeometry(700, zA - zB), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false }), V(TX, -.5, (zA + zB) / 2), [-Math.PI / 2, 0, 0]); fade.castShadow = false; g.add(fade);
    const solid = mesh(new THREE.PlaneGeometry(900, 600), new THREE.MeshStandardMaterial({ color: '#e6c48c', roughness: 1 }), V(TX, -.5, zB - 300), [-Math.PI / 2, 0, 0]); solid.castShadow = false; g.add(solid);
    for (let i = 0; i < 30; i++){ const cc = cactus(.8 + (i % 3) * .3); cc.position.set(TX + (i % 2 ? 1 : -1) * (12 + (i * 23) % 70), -.5, zOf(TS - 40 + i * 9)); g.add(cc); }
  }
  // גדר עץ בשני הצדדים ועמודי מרחק
  const fm = mat('#6d4c41', { r: .9 });
  for (let u = Math.ceil(u0 / 6) * 6; u < u1; u += 6) [-1, 1].forEach(s => g.add(mesh(new THREE.BoxGeometry(.18, 1.1, .18), fm, V(TX + s * 4.6, .55, zOf(u)))));
  [-1, 1].forEach(s => [.5, .95].forEach(y => g.add(mesh(new THREE.BoxGeometry(.08, .1, L), fm, V(TX + s * 4.6, y, zc)))));
  // השער בכניסה, עם שלט
  const gateU = west ? U_TOT : 0, gz = zOf(gateU) + (west ? -.3 : .3);
  [-1, 1].forEach(s => g.add(mesh(new THREE.BoxGeometry(.5, 4.6, .5), mat('#5d4037'), V(TX + s * 4.8, 2.3, gz))));
  g.add(mesh(new THREE.BoxGeometry(10.4, .5, .4), mat('#8d5524'), V(TX, 4.5, gz)));
  const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(west ? '🚀' : '🤠', west ? 'לעיר העתיד ⬇️' : 'למערב הפרוע ⬆️', '#fff3e0') })); sg.scale.set(10, 2.9, 1); sg.position.set(TX, 6.6, gz); g.add(sg);
  if (!west){ const bad = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('🚫🚗', 'רק סוסים!', '#ffebee') })); bad.scale.set(5, 1.5, 1); bad.position.set(TX + 6.6, 2.4, gz + 1.2); g.add(bad); }

  // ---------- המכשולים ----------
  const rows = trailObstacles(), og = new THREE.Group(); g.add(og);
  const logM = mat('#795548', { r: .9 }), ringM = mat('#d7b98a', { r: .9 }), rockM = mat('#a0522d', { r: 1 }), barM = mat('#8d6e63', { r: .8 });
  rows.forEach(r => { if (r.u < u0 || r.u > u1) return; const z = zOf(r.u);
    if (r.kind === 'log'){ const lg = new THREE.Group(); lg.position.set(TX, 0, z); og.add(lg);
      lg.add(mesh(new THREE.CylinderGeometry(.32, .32, 8.6, 12), logM, V(0, .34, 0), [0, 0, Math.PI / 2]));
      [-1, 1].forEach(s => lg.add(mesh(new THREE.CircleGeometry(.3, 12), ringM, V(s * 4.31, .34, 0), [0, s * Math.PI / 2, 0])));
      return; }
    r.lanes.forEach((l, i) => { const x = laneX(l), look = r.looks[i];
      if (look === 0){ const rk = mesh(new THREE.DodecahedronGeometry(1, 0), rockM, V(x, .9, z)); rk.scale.set(1, 1.3, .9); rk.rotation.y = r.u; og.add(rk); }
      else if (look === 1){ const cc = cactus(1); cc.position.set(x, 0, z); og.add(cc); }
      else { [[0, .4], [0, 1.2], [0, 2]].forEach(([dx, y]) => og.add(mesh(new THREE.CylinderGeometry(.42, .42, .8, 12), barM, V(x + dx, y, z)))); } });
  });

  // ---------- השריף (רק בעיר העתיד, ליד הכניסה) והסוס שלי שקשור לעמוד ----------
  let sheriff = null, hitchHorse = null;
  if (!west){
    sheriff = ctx.person('sheriff-jack'); sheriff.position.set(TX - 4.4, .2, -E + 1.2); sheriff.rotation.y = 0; scene.add(sheriff);
    const hy = new THREE.Box3().setFromObject(sheriff).max.y / sheriff.scale.y, hat = new THREE.Group();
    hat.add(mesh(new THREE.CylinderGeometry(.95, .95, .06, 24), mat('#6d4c41', { r: .8 }), V(0, 0, 0)));
    hat.add(mesh(new THREE.CylinderGeometry(.45, .55, .55, 18), mat('#6d4c41', { r: .8 }), V(0, .28, 0)));
    hat.add(mesh(new THREE.CylinderGeometry(.56, .56, .1, 18), mat('#3e2723'), V(0, .08, 0)));
    hat.position.y = hy - .25; sheriff.add(hat);
    const star = mesh(new THREE.CylinderGeometry(.16, .16, .04, 5), mat('#ffca28', { m: .8, r: .2, e: '#ffb300', ei: .4 }), V(-.18, hy * .62, .34), [Math.PI / 2, 0, 0]); sheriff.add(star);
    // עמוד קשירה
    const hp = new THREE.Group(); hp.position.set(TX + 4.4, 0, -E + 1.4); scene.add(hp);
    [-1, 1].forEach(s => hp.add(mesh(new THREE.BoxGeometry(.15, 1, .15), fm, V(s * 1, .5, 0)))); hp.add(mesh(new THREE.BoxGeometry(2.3, .12, .12), fm, V(0, .95, 0)));
    if (ctx.horse){ hitchHorse = buildHorse(ctx.horse.coat, ctx.horse.saddle); hitchHorse.position.set(TX + 4.4, 0, -E + 2.6); hitchHorse.rotation.y = Math.PI; scene.add(hitchHorse); }
  }

  // ---------- הרכיבה ----------
  let ride = null, horse = null, crashT = 0, zoneIn = false, lastPct = -2, frozen = false;
  function makeHorse(h){ if (horse) scene.remove(horse); horse = buildHorse(h?.coat || 'brown', h?.saddle); scene.add(horse); return horse; }
  // dir: 1 = צפונה (למערב), -1 = דרומה (לעיר העתיד)
  function start(dir, st = {}){
    const h = st.horse || ctx.horse; makeHorse(h);
    ride = { dir, u: st.u ?? (dir > 0 ? 1 : U_TOT - 1), lane: st.lane ?? 1, x: st.x ?? TX, y: st.y || 0, vy: st.vy || 0, v: st.v || 0, prevX: 0, prevY: 0, prevD: 1, safe: !!st.safe, horse: h || null };
    og.visible = dir > 0; if (hitchHorse && dir > 0) hitchHorse.visible = false;
    const av = ctx.avatar(); av.visible = true;
    place();
    ctx.on('ride', { dir });
  }
  const speedAt = u => ride.dir > 0 ? 10.5 + 5 * Math.min(1, u / U_TOT) : 12;
  function place(){
    const av = ctx.avatar(), U = ctx.U(), z = zOf(ride.u), ry = west ? (ride.dir > 0 ? Math.PI : 0) : (ride.dir > 0 ? Math.PI : 0);
    horse.position.set(ride.x, ride.y, z); horse.rotation.y = ry;
    const seat = horse.userData.seat;
    av.position.set(ride.x - Math.sin(ry) * .05, ride.y + seat.y - ctx.HIP + .1 + horse.userData.body.position.y, z - Math.cos(ry) * .05); av.rotation.set(0, ry, 0);
    U.legs.forEach((l, i) => { l.rotation.x = -.35; l.rotation.z = (i ? 1 : -1) * .55; }); U.arms.forEach(a => { a.rotation.x = -1.1; a.rotation.z = 0; });
  }
  function jump(){ if (!ride || ride.y > .01 || crashT) return; ride.vy = 7.4; ctx.on('jump'); }
  // התחרטתי: בדרך חזרה אפשר להסתובב ולרכוב שוב למערב (בלי מכשולים, כי זו לא תחרות)
  function turn(){ if (!ride || ride.dir > 0 || crashT) return; ride.dir = 1; ride.safe = true; ride.v *= .3; og.visible = true; if (hitchHorse) hitchHorse.visible = false; lastPct = -2; ctx.on('turn'); }
  function stop(){ ride = null; if (horse){ scene.remove(horse); horse = null; } const U = ctx.U(); U.legs.forEach(l => l.rotation.set(0, 0, 0)); }
  function step(dt, mv, now){
    if (frozen) return;
    if (!ride){
      // בכניסה לשביל בלי סוס: השריף עוצר
      const p = ctx.where();
      const inZone = Math.abs(p.x - TX) < 3.8 && (west ? p.z > E - 2.4 : p.z < -E + 2.4);
      if (inZone && !zoneIn) ctx.on('zone', { onHorse: !!p.horse });
      zoneIn = inZone;
      return;
    }
    stepHorse(horse, crashT ? 0 : ride.v, dt, ride.y);
    if (crashT){ if (now - crashT > 1300){ crashT = 0; if (west){ frozen = true; return; } ride.u = 1; ride.x = TX; ride.lane = 1; ride.v = 0; ride.y = 0; ride.vy = 0; horse.rotation.z = 0; ctx.on('restart'); } else { horse.rotation.z = Math.min(1.2, horse.rotation.z + dt * 3); } place(); return; }
    // שליטה: ימינה/שמאלה = מסלול אחד (בלחיצה), למעלה = קפיצה
    const ax = Math.abs(mv.x) > .5 ? Math.sign(mv.x) : 0, ay = mv.y > .6 ? 1 : 0, ad = mv.y < -.6 ? 1 : 0;
    if (ad && !ride.prevD && ride.dir < 0) turn();
    ride.prevD = ad;
    if (ax && ax !== ride.prevX){ const side = ride.dir > 0 ? ax : ax; ride.lane = Math.max(0, Math.min(2, ride.lane + side)); ctx.on('lane'); }
    if (ay && !ride.prevY) jump();
    ride.prevX = ax; ride.prevY = ay;
    const want = speedAt(ride.u); ride.v += Math.min(dt * 8, want - ride.v);
    ride.u += ride.dir * ride.v * dt;
    ride.x += Math.max(-dt * 11, Math.min(dt * 11, laneX(ride.lane) - ride.x));
    if (ride.y > 0 || ride.vy){ ride.vy -= 20 * dt; ride.y += ride.vy * dt; if (ride.y <= 0){ ride.y = 0; ride.vy = 0; } }
    // התנגשות (רק בדרך צפונה)
    if (ride.dir > 0 && !ride.safe && !window.__kgNoCrash) for (const r of rows){ const du = Math.abs(r.u - ride.u); if (du > 1.2) continue;
      if (r.kind === 'log' ? (du < .8 && ride.y < .72) : (du < 1 && r.lanes.some(l => Math.abs(laneX(l) - ride.x) < 1.35))){ crashT = now; ride.v = 0; ctx.on('crash', { far: west, kind: r.kind }); break; } }
    place();
    // השמיים משתנים בהדרגה לאורך השביל
    const k = west ? .5 + .5 * Math.min(1, Math.max(0, (ride.u - TS) / (U_TOT - TS))) : .5 * Math.min(1, Math.max(0, ride.u / TS));
    scene.background.copy(FUT_SKY).lerp(WEST_SKY_C, k); scene.fog.color.copy(FUT_FOG).lerp(WEST_FOG_C, k);
    const pct = ride.dir > 0 ? Math.max(0, Math.min(100, Math.round(100 * ride.u / U_TOT))) : -1;
    if (pct !== lastPct){ lastPct = pct; ctx.on('prog', { pct }); }
    // נקודת המעבר: ממשיכים בעולם השני מאותו מקום בדיוק
    const state = () => ({ dir: ride.dir, u: ride.u, lane: ride.lane, x: ride.x, y: ride.y, vy: ride.vy, v: ride.v, safe: ride.safe, horse: ride.horse });
    if (!west && ride.dir > 0 && ride.u > TS + 3){ frozen = true; ctx.on('end', state()); return; }
    if (west && ride.dir < 0 && ride.u < TS - 3){ frozen = true; ctx.on('end', state()); return; }
    // הגענו לסוף השביל
    if (west && ride.dir > 0 && ride.u >= U_TOT){ const st = state(); stop(); zoneIn = true; ctx.on('arrived', st); return; }
    if (!west && ride.dir < 0 && ride.u <= 0){ stop(); if (hitchHorse) hitchHorse.visible = true; ctx.on('home'); }
  }
  if (ctx.state) start(ctx.state.dir, ctx.state);
  return {
    g, step, jump, turn, start, stop, rows,
    get dir(){ return ride ? ride.dir : 0; },
    get riding(){ return !!ride; }, get frozen(){ return frozen; }, get _ride(){ return ride; },
    // הסוס שלי ליד העמוד: אפשר לעלות עליו (רק מי שיש לו סוס)
    nearHitch(p){ return !!hitchHorse && hitchHorse.visible && !ride && Math.hypot(p.x - hitchHorse.position.x, p.z - hitchHorse.position.z) < 2.4; },
    lookAhead(){ return ride ? -ride.dir * 6 * (west ? 1 : 1) : 0; },
    sheriff: sheriff ? { root: sheriff, h: 2.1 } : null, sheriffPos: sheriff ? { x: sheriff.position.x, z: sheriff.position.z } : null,
    stateFor: () => ride ? { v: 'horse', vc: ride.horse?.coat || 'brown' } : null,
    dispose(){ scene.remove(g); if (horse) scene.remove(horse); }
  };
}
