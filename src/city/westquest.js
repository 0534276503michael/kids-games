// המערב הפרוע: המשימות בעיירה (הצד של התלת-ממד). משימה 1: מרדף רוכבים עד משרד הרישום.
// הרודפים נוסעים ברשת הרחובות (כמו ניידות ב-GTA 2): מקרוב ובקו פנוי רוכבים ישר אליכם, ומרחוק בוחרים בכל צומת את הדרך הקצרה.
// ערימות שחת חוסמות כמה רחובות: הסוס שלכם קופץ מעליהן, והרודפים צריכים לעקוף.
import * as THREE from 'three';
import { mesh, mat } from '../place/models.js';
import { NB, HALF, CELL, roadAt, signTex, buildHorse, stepHorse } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

// רחובות שחסומים בשחת (h = מקטע אופקי בין צומת i ל-i+1 על כביש j; v = מקטע אנכי). לא במקום שבו מתחילות העגלות
export const HAY_EDGES = ['h2,4', 'v4,1', 'h4,2', 'v1,3', 'h0,1', 'v5,4'];
export const CHASE_SECS = 420;                     // 7 דקות עד שמשרד הרישום נפתח
const JOIN = [0, 0, 180, 360];                      // מתי מצטרף כל רודף (בשניות)
const SPEED = 11.4, CATCH_R = 1.8, OFFICE_R = 3.6;

function hayBale(){ const g = new THREE.Group(), m = mat('#e8c547', { r: 1 }); g.add(mesh(box(2.3, .8, 1.3), m, V(0, .4, 0))); const st = mat('#c9a227'); [-.6, .6].forEach(x => g.add(mesh(box(.08, .82, 1.32), st, V(x, .41, 0)))); return g; }
function rider(){
  const g = new THREE.Group(), shirt = mat(['#5d4037', '#37474f', '#4e342e', '#263238'][Math.floor(Math.random() * 4)]), skin = mat('#d7a77a'), dark = mat('#212121');
  g.add(mesh(box(.5, .6, .32), shirt, V(0, .45, 0)));
  g.add(mesh(new THREE.SphereGeometry(.2, 12, 10), skin, V(0, .93, 0)));
  g.add(mesh(new THREE.CylinderGeometry(.42, .42, .04, 16), dark, V(0, 1.08, 0)));
  g.add(mesh(new THREE.CylinderGeometry(.2, .24, .24, 14), dark, V(0, 1.2, 0)));
  g.add(mesh(box(.5, .08, .02), mat('#b71c1c'), V(0, .86, .19)));                 // מטפחת על הפנים
  [-1, 1].forEach(s => { g.add(mesh(box(.14, .5, .14), mat('#3e2723'), V(s * .3, .1, .05), [-.4, 0, s * .5])); g.add(mesh(box(.12, .45, .12), shirt, V(s * .32, .55, .15), [-1.1, 0, 0])); });
  return g;
}

export function mountWestQuest(ctx){
  // ctx: { scene, solids, entrances, blocked(x,z,pad,y), player() -> {x,z,y,onHorse}, seed, on(k, info) }
  const { scene } = ctx, g = new THREE.Group(); scene.add(g);
  const edgeSet = new Set(HAY_EDGES);
  // ---------- ערימות השחת ----------
  for (const k of HAY_EDGES){
    const vert = k[0] === 'v', [a, b] = k.slice(1).split(',').map(Number);
    const cx = vert ? roadAt(a) : roadAt(a) + CELL / 2, cz = vert ? roadAt(b) + CELL / 2 : roadAt(b);
    for (const o of [-4.8, -2.4, 0, 2.4, 4.8]){
      const x = cx + (vert ? o : 0), z = cz + (vert ? 0 : o), h = hayBale();
      h.position.set(x, 0, z); h.rotation.y = vert ? 0 : Math.PI / 2; g.add(h);
      ctx.solids.push(vert ? { x, z, hw: 1.15, hd: .65, h: .8 } : { x, z, hw: .65, hd: 1.15, h: .8 });
    }
  }
  const edgeOpen = (i, j, di, dj) => {
    const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni > NB || nj > NB) return false;
    return !edgeSet.has(di ? `h${Math.min(i, ni)},${j}` : `v${i},${Math.min(j, nj)}`);
  };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const nodeOf = (x, z) => [Math.max(0, Math.min(NB, Math.round((x + HALF) / CELL))), Math.max(0, Math.min(NB, Math.round((z + HALF) / CELL)))];

  // ---------- משרד הרישום: בניין מגורים רגיל, אחר אצל כל ילד, עם שלט שרואים רק מקרוב ----------
  const SPAWN = { x: 12, z: 74 };
  const cands = ctx.entrances.filter(e => Math.hypot(e.x - SPAWN.x, e.z - SPAWN.z) > 45).sort((a, b) => a.x - b.x || a.z - b.z);
  let h = 7; for (const ch of String(ctx.seed || 'x')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const office = cands.length ? cands[h % cands.length] : ctx.entrances[0];
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('🏛️', 'משרד הרישום', '#fff8e1'), depthTest: true }));
  sign.scale.set(8.5, 2.5, 1); sign.position.set(office.x + 1, 5.4, office.z + .4); sign.visible = false; g.add(sign);
  const flag = new THREE.Group(); flag.position.set(office.x + 1.6, 0, office.z - .9); g.add(flag);
  flag.add(mesh(new THREE.CylinderGeometry(.05, .05, 4.2, 8), mat('#5d4037'), V(0, 2.1, 0)));
  flag.add(mesh(box(.9, .55, .03), mat('#1565c0'), V(.47, 3.8, 0)));
  flag.visible = false;

  // ---------- המרדף ----------
  let on = false, t = 0, opened = false, chasers = [], bfs = null, bfsT = 0, closedT = 0, lastSec = -1, done = false;
  function bfsFrom(pi, pj){
    const d = Array.from({ length: NB + 1 }, () => Array(NB + 1).fill(1e9)); d[pi][pj] = 0; const q = [[pi, pj]];
    while (q.length){ const [i, j] = q.shift(); for (const [di, dj] of DIRS) if (edgeOpen(i, j, di, dj) && d[i + di][j + dj] > d[i][j] + 1){ d[i + di][j + dj] = d[i][j] + 1; q.push([i + di, j + dj]); } }
    return d;
  }
  // קו פנוי בין שתי נקודות (בלי בניינים ושחת באמצע)
  function clearLine(ax, az, bx, bz){
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .8);
    for (let k = 1; k < n; k++){ const f = k / n; if (ctx.blocked(ax + (bx - ax) * f, az + (bz - az) * f, .55)) return false; }
    return true;
  }
  function addChaser(){
    const p = ctx.player();
    const nodes = []; for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++){ const x = roadAt(i), z = roadAt(j), d = Math.hypot(x - p.x, z - p.z); if (d > 40 && d < 75 && !chasers.some(c => Math.hypot(c.x - x, c.z - z) < 10)) nodes.push([i, j, d]); }
    if (!nodes.length) for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) nodes.push([i, j, Math.hypot(roadAt(i) - p.x, roadAt(j) - p.z)]);
    nodes.sort((a, b) => b[2] - a[2]); const [i, j] = nodes[Math.floor(Math.random() * Math.min(5, nodes.length))];
    const hg = buildHorse(['black', 'brown', 'spotted', 'white'][chasers.length % 4], '#3e2723'), r = rider();
    const seat = hg.userData.seat; r.position.set(0, seat.y - .05, -.05); hg.add(r); g.add(hg);
    const c = { g: hg, x: roadAt(i), z: roadAt(j), ry: Math.atan2(p.x - roadAt(i), p.z - roadAt(j)), v: 0, to: [i, j], mode: 'road' };
    hg.position.set(c.x, 0, c.z); chasers.push(c);
    ctx.on('join', { n: chasers.length });
  }
  function nextNode(c, from){
    const [i, j] = from; let best = null, bd = 1e9; const p = ctx.player();
    for (const [di, dj] of DIRS){ if (!edgeOpen(i, j, di, dj)) continue; const ni = i + di, nj = j + dj, d = bfs[ni][nj] * 100 + Math.hypot(roadAt(ni) - p.x, roadAt(nj) - p.z) * .1; if (d < bd){ bd = d; best = [ni, nj]; } }
    // הגענו לצומת הכי קרוב לשחקן: נשארים בו (ומשם הולכים ישר אליו כשהקו פנוי)
    if (bfs[i][j] === 0) return [i, j];
    return best || [i, j];
  }
  function stepChaser(c, dt, p){
    const dP = Math.hypot(p.x - c.x, p.z - c.z);
    let tx, tz;
    if (dP < 26 && clearLine(c.x, c.z, p.x, p.z)){ c.mode = 'direct'; tx = p.x; tz = p.z; }
    else {
      if (c.mode !== 'road'){ c.mode = 'road'; const n = nodeOf(c.x, c.z); c.to = clearLine(c.x, c.z, roadAt(n[0]), roadAt(n[1])) ? n : c.to; }
      let nx = roadAt(c.to[0]), nz = roadAt(c.to[1]);
      // חותכים פינה: כשמתקרבים לצומת כבר מכוונים לצומת הבא
      if (Math.hypot(nx - c.x, nz - c.z) < 4.2){ const nn = nextNode(c, c.to); if (nn[0] !== c.to[0] || nn[1] !== c.to[1]){ c.to = nn; nx = roadAt(nn[0]); nz = roadAt(nn[1]); } }
      tx = nx; tz = nz;
    }
    const want = Math.atan2(tx - c.x, tz - c.z), da = angDiff(want, c.ry);
    c.ry += Math.max(-3.6 * dt, Math.min(3.6 * dt, da));
    const vWant = dP < 3 ? 6 : SPEED * (1 - Math.min(.45, Math.abs(da) / 3));
    c.v += Math.max(-14 * dt, Math.min(7 * dt, vWant - c.v));
    const fx = Math.sin(c.ry), fz = Math.cos(c.ry), mx = c.x + fx * c.v * dt, mz = c.z + fz * c.v * dt;
    if (!ctx.blocked(mx, mz, .5)){ c.x = mx; c.z = mz; }
    else if (!ctx.blocked(mx, c.z, .5)){ c.x = mx; c.v *= .9; }
    else if (!ctx.blocked(c.x, mz, .5)){ c.z = mz; c.v *= .9; }
    else c.v *= .5;
    // לא נדחקים אחד בתוך השני
    for (const o of chasers) if (o !== c){ const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz); if (d < 2 && d > .01){ const k = (2 - d) / 2; const ax = c.x + dx / d * k, az = c.z + dz / d * k; if (!ctx.blocked(ax, az, .5)){ c.x = ax; c.z = az; } } }
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.ry; stepHorse(c.g, c.v, dt);
    return dP;
  }
  function clear(){ chasers.forEach(c => g.remove(c.g)); chasers = []; }

  return {
    office, get active(){ return on; }, get time(){ return t; }, get opened(){ return opened; }, get chasers(){ return chasers; },
    start(){ clear(); on = true; done = false; t = 0; opened = false; closedT = 0; lastSec = -1; bfs = null; flag.visible = true; },
    stop(){ on = false; clear(); },
    setDone(d){ done = !!d; flag.visible = !d && on; },
    step(dt){
      const p = ctx.player();
      // השלט נראה רק מקרוב
      const near = Math.hypot(p.x - office.x, p.z - office.z) < 15; sign.visible = near && !done; flag.visible = on && near;
      if (!on) return;
      t += dt;
      while (chasers.length < JOIN.length && t >= JOIN[chasers.length]) addChaser();
      if (!opened && t >= CHASE_SECS){ opened = true; ctx.on('open'); }
      const sec = Math.floor(t); if (sec !== lastSec){ lastSec = sec; ctx.on('tick', { left: Math.max(0, CHASE_SECS - sec), n: chasers.length, opened }); }
      bfsT -= dt; if (!bfs || bfsT <= 0){ const n = nodeOf(p.x, p.z); bfs = bfsFrom(n[0], n[1]); bfsT = .4; }
      for (const c of chasers){ const d = stepChaser(c, dt, p); if (d < CATCH_R && (p.y || 0) < .7 && !window.__kgNoCatch){ on = false; ctx.on('caught'); return; } }
      if (p.onHorse && Math.hypot(p.x - office.x, p.z - office.z) < OFFICE_R){
        if (opened){ on = false; chasers.forEach(c => { c.v = 0; }); ctx.on('office'); return; }
        const now = performance.now(); if (now - closedT > 5000){ closedT = now; ctx.on('closed', { left: Math.max(0, CHASE_SECS - Math.floor(t)) }); }
      }
    },
    dispose(){ clear(); scene.remove(g); }
  };
}
