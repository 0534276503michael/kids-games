// מצלמה מאחורי הגב לתוך מבנים: לא עוברת דרך קירות, ובמקום צפוף עוברת למבט מהתקרה (משותף לבניינים בעיר ולבית)
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// topAt(מיקום) = גובה מיוחד לתקרה (חדר מדרגות פתוח). FH = גובה קומה, from/at = איפה המצלמה מתחילה ולאן היא מסתכלת
export function makeBackCam({ cam, walls, FH, from, at, topAt }){
  const camPos = from.clone(), look = at.clone();
  function segHits(a, b, w){
    let t0 = 0, t1 = 1;
    for (const [p, q, lo, hi] of [[a.x, b.x, w.x0, w.x1], [a.y, b.y, w.y0, w.y1], [a.z, b.z, w.z0, w.z1]]){
      const d = q - p; if (Math.abs(d) < 1e-6){ if (p < lo || p > hi) return 1; continue; }
      let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return 1;
    }
    return t0;
  }
  const _w = V(0, 0, 0), _h = V(0, 0, 0);
  function place(dt, avatar, sit, asp){
    const a = avatar.position, ry = avatar.rotation.y, fl = Math.floor((a.y + .5) / FH) * FH;
    _h.set(a.x, a.y + 1.15, a.z);
    // יושבים/שוכבים: המצלמה עוברת לפנים ומסתכלת על הדמות (מהזווית הכי פתוחה). הולכים: מאחורי הגב
    const clear = () => { let t = 1; for (const w of walls) if (!w.furni) t = Math.min(t, segHits(_h, _w, w)); return t; };
    const top = topAt?.(a) ?? fl + FH - .3;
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
    cam.fov = asp < 1 ? Math.min(88, 2 * Math.atan(Math.tan(31 * Math.PI / 180) / asp) * 180 / Math.PI) : 60;
    // מצלמה צמודה לראש? מסתירים את הדמות כדי שלא תסתיר הכול
    avatar.visible = camPos.distanceTo(_h.set(a.x, a.y + .8, a.z)) > .75;
    cam.aspect = asp; cam.updateProjectionMatrix();
  }
  return { camPos, look, place };
}
