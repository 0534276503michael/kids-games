// ילדים אחרים שנמצאים כאן עכשיו (דמות ושם), בועות דיבור, והתנוחה שלי לשידור. משותף לחצר, לחדרים ולבית.
import * as THREE from 'three';
import { buildAvatar } from '../avatar3d/build.js';
import { nameTag, bubbleTex } from './sprites.js';

const S = .55;           // גודל הדמות בעולם

export function makePeople({ scene, avatar, items, cam, height }){
  const U = avatar.userData;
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
      const tf = .55 / height() * 2 * Math.tan(cam.fov * Math.PI / 360); ot.tag.scale.set(256 * tf, 64 * tf, 1);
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
      const f = .5 / height() * 2 * Math.tan(cam.fov * Math.PI / 360) * (.4 + .6 * pop);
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
  return { others, updateOther, removeOther, say, bubbles, getPose, step(now){ stepOthers(now); stepBubbles(now); } };
}
