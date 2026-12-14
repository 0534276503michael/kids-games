// הגלגל הענק: מבט מהצד. עולים על קרון ונוסעים איתו למעלה. עטלפים עפים לרוחב: קופצים מעליהם
// (ונוחתים בחזרה על הקרון, שממשיך לזוז!). אוספים 3 נתיכים מרחפים (קופצים אליהם מהקרון), ואז קופצים לחדר הבקרה בצד ימין.
// נופלים = חוזרים לקרקע ומחכים לקרון הבא. ככל שעולים יש יותר רוח ועטלפים.
import * as THREE from 'three';
import { makeStage, V, animateLegs } from './minigame.js';

const G = 18, JUMP = 7.6, RUN = 3.6, R = 9, HUB = 11.5, CABS = 10;
export const TOP = HUB + R - 2.3 + 1.1;

export function mountWheel(host, o = {}){
  const S = makeStage(host, o, { bg: '#1a1033', fog: [30, 70] });
  const { scene, cam, sun, add, avatar, U, input } = S;
  scene.add(new THREE.HemisphereLight('#d1c4e9', '#1a1033', 1.4)); sun.intensity = .9; sun.position.set(-6, 30, 14); sun.target.position.set(0, 10, 0);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 28, bottom: -4, far: 60 });
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...x });
  // רקע: שמיים עם כוכבים, קרקע, אורות של הלונה פארק
  const gr = new THREE.Mesh(new THREE.BoxGeometry(60, .4, 8), M('#37474f')); gr.position.y = -.2; gr.receiveShadow = true; add(gr);
  const st = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 600 }, (_, i) => i % 3 === 2 ? -20 - Math.random() * 10 : i % 3 === 1 ? Math.random() * 40 : (Math.random() - .5) * 90), 3)), new THREE.PointsMaterial({ color: '#fff', size: .25 })); add(st);
  // הגלגל: טבעת, חישורים, רגליים
  const wheel = new THREE.Group(); wheel.position.set(0, HUB, -1.2); add(wheel);
  const wm = M('#eceff1', { metalness: .5, roughness: .4 });
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, .22, 8, 60), wm)); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R * .55, .12, 6, 40), wm));
  for (let i = 0; i < CABS; i++){ const sp = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, R * 2, 6), wm); sp.rotation.z = i / CABS * Math.PI; wheel.add(sp); }
  const bulbs = []; for (let i = 0; i < 40; i++){ const a = i / 40 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 4), new THREE.MeshBasicMaterial({ color: ['#ff4081', '#ffeb3b', '#40c4ff', '#69f0ae'][i % 4] })); b.position.set(Math.cos(a) * R, Math.sin(a) * R, .25); wheel.add(b); bulbs.push(b); }
  add(new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 1, 16), M('#b0bec5', { metalness: .7 }))).position.set(0, HUB, -1.2);
  [-1, 1].forEach(s2 => { const leg = new THREE.Mesh(new THREE.BoxGeometry(.4, HUB + 1, .4), M('#90a4ae')); leg.position.set(s2 * 3.6, HUB / 2, -1.8); leg.rotation.z = s2 * .32; add(leg); });
  // הקרונות: פלטפורמות שתלויות מתחת לנקודה על הטבעת
  const cabs = Array.from({ length: CABS }, (_, i) => {
    const g = new THREE.Group(); add(g); const col = ['#e53935', '#fdd835', '#1e88e5', '#43a047', '#ab47bc'][i % 5];
    const fl = new THREE.Mesh(new THREE.BoxGeometry(1.9, .2, 1.6), M(col)); fl.position.y = -.1; fl.castShadow = fl.receiveShadow = true; g.add(fl);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, .9, .1), M(col)); back.position.set(0, .35, -.75); g.add(back);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, .12, 1.7), M('#fafafa')); roof.position.y = 2.1; g.add(roof);
    [-.9, .9].forEach(x => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.2, 5), M('#bdbdbd')); r.position.set(x, 1.05, -.7); g.add(r); });
    return { g, i, x: 0, y: 0, px: 0, py: 0, w: .95 };
  });
  // חדר הבקרה למעלה (היעד), וקורת ביניים קבועה בצד
  const booth = new THREE.Group(); booth.position.set(4.3, TOP, -.4); add(booth);
  { const f = new THREE.Mesh(new THREE.BoxGeometry(3, .3, 2.2), M('#5d4037')); f.position.y = -.15; f.receiveShadow = true; booth.add(f);
    const w = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, .1), M('#8d6e63')); w.position.set(0, .9, -1); booth.add(w);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(.12, .7, .12), M('#e53935', { emissive: '#ff1744', emissiveIntensity: .8 })); lever.position.set(.6, .45, -.6); lever.rotation.z = .4; booth.add(lever); booth.userData.lever = lever;
    const L = new THREE.PointLight('#ffeb3b', 8, 6, 2); L.position.set(0, 1.6, 0); booth.add(L); }
  const BOOTH = { x: 4.3, y: TOP, w: 1.3 };
  { const pole = new THREE.Mesh(new THREE.BoxGeometry(.3, TOP, .3), M('#5d4037')); pole.position.set(5.4, TOP / 2, -1.2); add(pole); }
  const supports = [...cabs, BOOTH];
  // 3 נתיכים מרחפים ליד המסלול של הקרונות: קופצים מהקרון בדיוק כשעוברים מתחתיהם. בלי שלושתם חדר הבקרה נעול.
  // נופלים = הנתיכים חוזרים למקום
  const FUSE_A = [200, 125, 35].map(d => d * Math.PI / 180);
  const fuses = FUSE_A.map(a => { const f = new THREE.Group(); f.position.set(Math.cos(a) * R, HUB + Math.sin(a) * R - 2.3 + 2.05, 0); add(f);
    f.add(new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .55, 12), M('#ffeb3b', { emissive: '#ffd600', emissiveIntensity: 1 })));
    [-.3, .3].forEach(y => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .08, 12), M('#9e9e9e', { metalness: .8 })); c.position.y = y; f.add(c); });
    const L = new THREE.PointLight('#ffd600', 4, 4, 2); f.add(L); f.userData.got = false; return f; });
  let fuseN = 0, needMsg = 0, airTop = 0; const gotOrder = [];   // airTop: הגובה הכי גבוה מאז שעזבנו קרקע/קרון
  const resetFuses = () => { fuseN = 0; gotOrder.length = 0; fuses.forEach(f => { f.userData.got = false; f.visible = true; }); };
  // עטלף: הנתיך האחרון שנאסף חוזר למקום שלו
  const loseFuse = () => { const f = gotOrder.pop(); if (!f) return false; f.userData.got = false; f.visible = true; fuseN--; return true; };
  // עטלפים
  const bats = [];
  function bat(y, dir){ const g = new THREE.Group(); const bm = M('#212121'); g.add(new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), bm));
    const wl = new THREE.Mesh(new THREE.BoxGeometry(.6, .04, .3), bm), wr = wl.clone(); wl.position.x = -.4; wr.position.x = .4; g.add(wl, wr);
    [-.08, .08].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff1744' })); e.position.set(x, .05, .2); g.add(e); });
    g.position.set(dir > 0 ? -16 : 16, y, 0); add(g); bats.push({ g, dir, wl, wr, sp: 4 + Math.random() * 1.5 }); }
  let batT = 3;

  // ---- מצב ----
  let ang = 0, vy = 0, on = null, won = false, face = 1, maxH = 0, tt = 0, wind = 0;
  avatar.position.set(-4, 0, 0); avatar.rotation.y = Math.PI / 2;
  const camPos = V(-2, 6, 16), look = V(0, 6, 0);
  const place = () => cabs.forEach(c => { c.px = c.x; c.py = c.y; const a = ang + c.i / CABS * Math.PI * 2; c.x = Math.cos(a) * R; c.y = HUB + Math.sin(a) * R - 2.3; c.g.position.set(c.x, c.y, -.4);
    // הקרונות מתנדנדים: ככל שהקרון גבוה יותר, הנדנוד חזק יותר
    const A = .22 + .38 * Math.max(0, Math.min(1, c.y / TOP)); c.tilt = A * Math.sin(tt * 1.6 + c.i * 1.3); c.g.rotation.z = c.tilt; });
  place(); place();
  S.onStep((dt, t, now) => {
    tt += dt; const a = avatar.position;
    // הגלגל מאיץ ככל שעולים
    const sp = .3 + Math.min(.14, maxH / TOP * .14); ang += sp * dt; place(); wheel.rotation.z = ang;
    if (!won){
      const ix = input.x();
      // רוח למעלה: דוחפת קצת הצידה
      wind = a.y > 12 ? Math.sin(tt * .7) * .6 : 0;
      if (ix) face = Math.sign(ix);
      a.x = Math.max(-14, Math.min(14, a.x + (ix * RUN + (on ? 0 : wind)) * dt));
      if (input.jump() && (on || a.y <= .001)){ vy = JUMP; on = null; o.onJump?.(); }
      if (on && Math.abs(a.x - on.x) > on.w + .15) on = null;
      if (on){ if (cabs.includes(on)){ a.x += on.x - on.px;
          // הרצפה נוטה: מחליקים לצד הנמוך (צריך ללכת נגד הכיוון כדי להישאר)
          a.x -= Math.sin(on.tilt) * 5.2 * dt;
          a.y = on.y + Math.tan(on.tilt) * (a.x - on.x); } else a.y = on.y; vy = 0; }
      else { const prevY = a.y; vy -= G * dt; a.y += vy * dt; airTop = Math.max(airTop, a.y);
        if (vy <= 0) for (const p of supports){ if (Math.abs(a.x - p.x) <= p.w + .15){ const isC = cabs.includes(p), top = isC ? p.y + Math.tan(p.tilt) * (a.x - p.x) : p.y, py0 = isC ? p.py : p.y; if (prevY >= Math.min(top, py0) - .25 && a.y <= top){ a.y = top; vy = 0; on = p; o.onLand?.(); break; } } }
        if (on) airTop = 0;
        if (!on && a.y <= 0){ if (airTop > .4){ if (fuseN || airTop > 4) o.onFall?.(fuseN); resetFuses(); } airTop = 0; a.y = 0; vy = 0; } }
      maxH = Math.max(maxH, a.y);
      // עטלפים: מופיעים כשכבר עולים, בגובה של הדמות
      if (a.y > 3){ batT -= dt; if (batT <= 0){ batT = Math.max(.9, 2.4 - a.y * .08) + Math.random() * .8; bat(a.y + .75, Math.random() < .5 ? 1 : -1); } }
      for (let i = bats.length - 1; i >= 0; i--){ const b = bats[i]; b.g.position.x += b.dir * b.sp * dt; b.wl.rotation.z = Math.sin(tt * 20) * .6; b.wr.rotation.z = -b.wl.rotation.z;
        if (Math.abs(b.g.position.x - a.x) < .45 && Math.abs(b.g.position.y - (a.y + .75)) < .45){ on = null; vy = 2.5; a.x += b.dir * .6; o.onBat?.(loseFuse(), fuseN); scene.remove(b.g); bats.splice(i, 1); continue; }
        if (Math.abs(b.g.position.x) > 17){ scene.remove(b.g); bats.splice(i, 1); } }
      fuses.forEach(f => { if (f.userData.got) return; f.rotation.y = tt * 3; if (Math.hypot(a.x - f.position.x, a.y + .6 - f.position.y) < .6){ f.userData.got = true; f.visible = false; fuseN++; gotOrder.push(f); o.onFuse?.(fuseN); } });
      if (on === BOOTH){ if (fuseN >= 3){ won = true; booth.userData.lever.rotation.z = -.4; o.onWin?.(); } else if (performance.now() - needMsg > 3000){ needMsg = performance.now(); o.onNeedFuses?.(fuseN); } }
    }
    avatar.rotation.y += ((face > 0 ? Math.PI / 2 : -Math.PI / 2) - avatar.rotation.y) * Math.min(1, dt * 12);
    animateLegs(U, t, !!input.x(), !!on || a.y <= .001);
    bulbs.forEach((b, i) => b.visible = (Math.floor(tt * 4) + i) % 4 !== 0);
    const narrow = S.W < S.H, k = Math.min(1, dt * 3);
    camPos.lerp(V(a.x * .5, a.y + (narrow ? 1.5 : 2), narrow ? 21 : 15), k); look.lerp(V(a.x * .5, a.y + (narrow ? 2.5 : 1.2), 0), k);
    cam.position.copy(camPos); cam.lookAt(look); cam.fov = narrow ? 70 : 55;
    if (now - (S.hudT || 0) > 200){ S.hudT = now; o.onHud?.({ pct: Math.round(Math.min(1, a.y / TOP) * 100), fuses: fuseN }); }
  });
  return {
    setJoy: (x, y) => input.setJoy(x, y), action: () => input.action(), actionKind: () => 'jump',
    dispose: () => S.dispose(),
    _debug: { fuses, cabs, BOOTH, TOP, state: () => ({ x: avatar.position.x, y: avatar.position.y, on: on ? (cabs.includes(on) ? on.i : 'booth') : null, won }), teleport(x, y){ avatar.position.set(x, y, 0); vy = 0; on = null; } }
  };
}
