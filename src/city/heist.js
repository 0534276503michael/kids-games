// המחסן הישן: מבט מהצד. עוברים מסדרון של קרני לייזר (מהבהבות, זזות, נמוכות) וארגזים.
// נגיעה בלייזר = אזעקה, וחוזרים לדגל האחרון. בסוף: השולחן של הגנב עם הפתק.
import * as THREE from 'three';
import { makeStage, V, animateLegs } from './minigame.js';

const G = 18, JUMP = 7.4, RUN = 3.8, END = 64;
// לייזרים: v = קרן אנכית (on/off = שניות דלוקה/כבויה, ph = הסטה), m = קרן אנכית שזזה בין a ל-b, low = קרן נמוכה על הרצפה (קופצים מעליה)
const LASERS = [
  { k: 'low', x: 6 },
  { k: 'v', x: 10, on: 1, off: 1.1 },
  { k: 'v', x: 16.2, on: .9, off: 1, ph: .5 },
  { k: 'low', x: 19.5 }, { k: 'low', x: 21.6 },
  { k: 'm', a: 28.4, b: 32, sp: 2.4, on: 1.6, off: 1.4 },
  { k: 'v', x: 37, on: .7, off: .8 },
  { k: 'low', x: 40 }, { k: 'v', x: 42.3, on: .8, off: .9, ph: .9 },
  { k: 'm', a: 49.6, b: 53.4, sp: 2.8, on: 1.3, off: 1.5, bph: .2 }, { k: 'm', a: 49.6, b: 53.4, sp: 2.8, ph: .5, on: 1.3, off: 1.5, bph: .2 },
  { k: 'low', x: 58.5 }, { k: 'v', x: 60.5, on: .6, off: .9, ph: .3 }
];
const CRATES = [{ x: 13.6, w: 1.6, h: 1.1 }, { x: 15.1, w: 1.2, h: 2.1 }, { x: 26, w: 1.4, h: .95 }, { x: 45, w: 2, h: .8 }];
const FLAGS = [1, 24, 46];

export function mountHeist(host, o = {}){
  const S = makeStage(host, o, { bg: '#10131c', fog: [18, 40] });
  const { scene, cam, sun, add, avatar, U, input } = S;
  scene.add(new THREE.HemisphereLight('#d6e0ff', '#3a4250', 1.9)); scene.add(new THREE.AmbientLight('#a0b0d0', .5));
  sun.intensity = .6;
  const M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...x });
  const box = (w, h, d, mt, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return add(m); };

  // המחסן: רצפת בטון, קיר אחורי עם מדפים, אורות תעשייה
  box(END + 12, .3, 4, M('#78909c'), END / 2, -.15, 0);
  box(END + 12, 6, .3, M('#4f5f68'), END / 2, 3, -1.9);
  for (let x = 2; x < END; x += 7){ box(.25, 5.6, .25, M('#263238'), x, 2.8, -1.6); box(3.2, .12, .8, M('#5d4037'), x + 3, 2.6, -1.5); box(.9, .7, .7, M('#8d6e63'), x + 2.2, 3.05, -1.5); box(.6, .5, .6, M('#a1887f'), x + 3.6, 2.95, -1.5); }
  const lamps = [];
  for (let x = 4; x < END; x += 10){ box(1.4, .15, .5, M('#cfd8dc', { emissive: '#fff8e1', emissiveIntensity: 1 }), x, 5.2, 0); const L = new THREE.PointLight('#fff3e0', 16, 13, 1.3); L.position.set(x, 4.8, 0); add(L); lamps.push(L); }
  CRATES.forEach(c => box(c.w, c.h, 1.6, M('#a1887f', { map: null }), c.x, c.h / 2, 0));
  // דגלים (נקודות שמירה)
  const flags = FLAGS.map((x, i) => { const g = new THREE.Group(); g.position.set(x, 0, -1); add(g); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.6, 6), M('#b0bec5')); pole.position.y = .8; g.add(pole); const f = new THREE.Mesh(new THREE.PlaneGeometry(.6, .4), M(i ? '#9e9e9e' : '#43a047', { side: THREE.DoubleSide })); f.position.set(.3, 1.4, 0); g.add(f); g.userData.f = f; return g; });
  // היעד: השולחן של הגנב עם פתק ומנורה
  const desk = new THREE.Group(); desk.position.set(END, 0, -.4); add(desk);
  { const t = new THREE.Mesh(new THREE.BoxGeometry(1.8, .1, 1), M('#6d4c41')); t.position.y = .85; desk.add(t); [-.8, .8].forEach(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(.1, .85, .9), M('#4e342e')); l.position.set(x, .42, 0); desk.add(l); });
    const note = new THREE.Mesh(new THREE.BoxGeometry(.5, .02, .35), M('#fff59d', { emissive: '#ffee58', emissiveIntensity: .7 })); note.position.set(0, .92, 0); desk.add(note); desk.userData.note = note;
    const L = new THREE.PointLight('#ffee58', 6, 5, 2); L.position.set(0, 1.6, 0); desk.add(L); }

  // הלייזרים
  const red = () => new THREE.MeshBasicMaterial({ color: '#ff1744', transparent: true, opacity: .9 });
  const beams = LASERS.map(l => {
    const g = new THREE.Group(); add(g);
    if (l.k === 'low'){ const b = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 3.6, 6), red()); b.rotation.x = Math.PI / 2; b.position.set(0, .32, 0); g.add(b); [-1.75, 1.75].forEach(z => { const e = new THREE.Mesh(new THREE.BoxGeometry(.18, .5, .18), M('#424242')); e.position.set(0, .25, z); g.add(e); }); g.position.x = l.x; }
    else { const b = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 5, 6), red()); b.position.y = 2.5; g.add(b); const glow = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 5, 10), new THREE.MeshBasicMaterial({ color: '#ff1744', transparent: true, opacity: .15, depthWrite: false })); glow.position.y = 2.5; g.add(glow);
      const top = new THREE.Mesh(new THREE.BoxGeometry(.3, .25, .3), M('#424242', { emissive: '#ff1744', emissiveIntensity: .5 })); top.position.y = 5.05; g.add(top); g.position.x = l.x ?? l.a; }
    return { l, g, on: true };
  });
  function beamState(b, tt){
    const l = b.l;
    if (l.k === 'low') return { on: true, x: l.x };
    if (l.k === 'v'){ const per = l.on + l.off, k = ((tt + (l.ph || 0) * per) % per); return { on: k < l.on, x: l.x, warn: k > per - .25 }; }
    // קרן שזזה: גם היא נכבית לפעמים (on/off), אחרת אי אפשר לעבור אותה
    const span = l.b - l.a, k = ((tt * l.sp / span) + (l.ph || 0) * 2) % 2, x = l.a + (k < 1 ? k : 2 - k) * span;
    if (!l.on) return { on: true, x };
    const per = l.on + l.off, kk = (tt + (l.bph || 0) * per) % per; return { on: kk < l.on, x, warn: kk > per - .3 };
  }

  // ---- הדמות ----
  let vy = 0, ground = 0, flag = 0, won = false, alarm = 0, tt = 0, hits = 0;
  avatar.position.set(FLAGS[0], 0, 0); avatar.rotation.y = Math.PI / 2; let face = 1;
  const camPos = V(2, 3.5, 9), look = V(3, 1.2, 0);
  const supportAt = x => { let h = 0; for (const c of CRATES) if (Math.abs(x - c.x) < c.w / 2 + .15) h = Math.max(h, c.h); return h; };
  const blockedX = (x, y) => CRATES.some(c => Math.abs(x - c.x) < c.w / 2 + .22 && y < c.h - .05);

  S.onStep((dt, t, now) => {
    tt += dt;
    const a = avatar.position;
    if (!won && !alarm){
      const ix = input.x();
      if (ix){ face = Math.sign(ix); const nx = Math.max(-.5, Math.min(END + 1, a.x + ix * RUN * dt)); if (!blockedX(nx, a.y)) a.x = nx; }
      const grounded = a.y <= supportAt(a.x) + .001 && vy <= 0;
      if (input.jump() && grounded){ vy = JUMP; o.onJump?.(); }
      vy -= G * dt; a.y += vy * dt; const sup = supportAt(a.x); if (a.y <= sup){ if (vy < -4) o.onLand?.(); a.y = sup; vy = 0; }
      animateLegs(U, t, !!ix, a.y <= sup + .001);
      avatar.rotation.y += ((face > 0 ? Math.PI / 2 : -Math.PI / 2) - avatar.rotation.y) * Math.min(1, dt * 12);
      // דגלים
      FLAGS.forEach((x, i) => { if (i > flag && a.x >= x){ flag = i; flags[i].userData.f.material.color.set('#43a047'); o.onFlag?.(i); } });
      // לייזרים: הגוף של הדמות הוא בערך x±.22, y עד 1.05
      for (const b of beams){ const s = beamState(b, tt);
        if (!s.on) continue;
        const hitX = Math.abs(a.x - s.x) < .26;
        const hit = b.l.k === 'low' ? hitX && a.y < .42 : hitX;
        if (hit){ alarm = now; hits++; o.onAlarm?.(hits); break; } }
      if (a.x >= END - .6){ won = true; desk.userData.note.visible = false; o.onWin?.(); }
    } else if (alarm && now - alarm > 1300){ alarm = 0; a.set(FLAGS[flag] + .2, supportAt(FLAGS[flag]), 0); vy = 0; face = 1; }
    // אזעקה: אור אדום מהבהב
    lamps.forEach(L => { L.color.set(alarm && Math.sin(now / 70) > 0 ? '#ff1744' : '#fff3e0'); });
    beams.forEach(b => { const s = beamState(b, tt); b.g.position.x = s.x; b.g.children.forEach((c, i) => { if (c.material?.transparent) c.visible = s.on || (s.warn && Math.sin(now / 40) > 0); }); });
    desk.userData.note.rotation.y = Math.sin(t * 2) * .2;
    // מצלמה מהצד
    const k = Math.min(1, dt * 3), narrow = S.W < S.H;
    camPos.lerp(V(a.x + (narrow ? 1.2 : 2), a.y * .5 + (narrow ? 2.4 : 2.2), narrow ? 8.5 : 7), k); look.lerp(V(a.x + (narrow ? 1.2 : 2), a.y * .5 + (narrow ? 2 : 1.1), 0), k);
    cam.position.copy(camPos); cam.lookAt(look); cam.fov = narrow ? 70 : 55;
    sun.position.set(a.x - 3, 14, 8); sun.target.position.set(a.x, 0, 0);
    if (now - (S.hudT || 0) > 200){ S.hudT = now; o.onHud?.({ pct: Math.round(Math.min(1, a.x / END) * 100) }); }
  });

  return {
    setJoy: (x, y) => input.setJoy(x, y), action: () => input.action(), actionKind: () => 'jump',
    dispose: () => S.dispose(),
    _debug: { avatar, LASERS, END, teleport(x){ avatar.position.set(x, supportAt(x), 0); vy = 0; }, state: () => ({ x: avatar.position.x, y: avatar.position.y, alarm: !!alarm, won, flag, hits, tt }), beam: i => beamState(beams[i], tt) }
  };
}
