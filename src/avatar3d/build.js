// בונה את הדמות בתלת-ממד מצורות פשוטות (כדורים, גלילים, קפסולות): בלי קבצי מודל, הכול כאן.
// הדמות בסגנון "צ׳יבי": ראש גדול, גוף קטן. הפריטים מהחנות נבנים גם הם כאן, כל אחד בפונקציה משלו.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const matCache = {};
function mat(color, o = {}){
  const key = color + JSON.stringify(o);
  if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .55, metalness: o.m ?? 0,
    transparent: o.t !== undefined, opacity: o.t ?? 1, side: o.side ?? THREE.FrontSide, emissive: o.e || '#000', emissiveIntensity: o.ei ?? 1 });
  return matCache[key];
}
function mesh(geo, m, pos, rot, scale){
  const x = new THREE.Mesh(geo, m);
  if (pos) x.position.copy(pos);
  if (rot) x.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) x.scale.set(scale[0], scale[1], scale[2]);
  x.castShadow = true;
  return x;
}
const sphere = (r, seg = 32) => new THREE.SphereGeometry(r, seg, Math.round(seg * .75));
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 10, 20);
const cyl = (rt, rb, h, seg = 32) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r, h, seg = 32) => new THREE.ConeGeometry(r, h, seg);
const torus = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 12, 40, arc);
const shade = (hex, f) => { const c = new THREE.Color(hex); c.offsetHSL(0, 0, f); return '#' + c.getHexString(); };

// ראש: אליפסואיד
const HEAD = { c: V(0, 2.05, 0), rx: .8, ry: .76, rz: .74 };
// נקודה על פני הראש לפי זווית אופקית (az, 0 = קדימה) ואנכית (el, 0 = קו המשווה)
function onHead(az, el, out = 0){
  const x = Math.sin(az) * Math.cos(el), y = Math.sin(el), z = Math.cos(az) * Math.cos(el);
  return V(HEAD.c.x + x * (HEAD.rx + out), HEAD.c.y + y * (HEAD.ry + out), HEAD.c.z + z * (HEAD.rz + out));
}
// מסובב אובייקט כך שיפנה החוצה מהראש בנקודה הזאת
function faceOut(obj, az, el){ obj.rotation.set(-el, az, 0, 'YXZ'); return obj; }

export function buildAvatar(look, worn = {}, items = []){
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  root.add(body); body.add(head);
  head.position.set(0, 1.5, 0);   // הראש מסתובב סביב הצוואר
  const skin = mat(look.skin, { r: .6 }), hairM = mat(look.hairColor, { r: .7 });
  const outfit = worn.outfit;

  // ---------- גוף ----------
  const shirtC = outfit === 'tux' ? '#212121' : outfit === 'astro' ? '#eceff1' : outfit === 'hero' ? '#1e63d6' : look.shirt;
  const shirt = mat(shirtC, { r: .8 }), pants = mat(outfit === 'astro' ? '#eceff1' : outfit === 'hero' ? '#1e63d6' : look.pants, { r: .8 });
  body.add(mesh(capsule(.44, .42), shirt, V(0, 1.08, 0), null, [1, 1, .85]));                // גוף
  body.add(mesh(sphere(.2), skin, V(0, 1.46, 0), null, [1, .6, 1]));                          // צוואר
  // רגליים עם נעליים: הירך היא נקודת הציר, כדי שאפשר ללכת ולשבת
  const legs = [], HIP = .72;
  const shoeKind = worn.shoes;
  const shoeC = shoeKind === 'boots' ? '#6d4c41' : shoeKind === 'goldshoes' ? '#ffca28' : shoeKind === 'sneakers' ? '#ff5252' : '#37474f';
  [-.21, .21].forEach(x => {
    const leg = new THREE.Group(); leg.position.set(x, HIP, 0);
    leg.add(mesh(capsule(.16, .32), pants, V(0, .45 - HIP, 0)));
    leg.add(mesh(sphere(.21), mat(shoeC, shoeKind === 'goldshoes' ? { m: .8, r: .25 } : { r: .5 }), V(0, .15 - HIP, .06), null, [1, .62, 1.35]));
    if (shoeKind === 'sneakers') leg.add(mesh(sphere(.21), mat('#fafafa'), V(0, .1 - HIP, .06), null, [1.04, .3, 1.38]));
    if (shoeKind === 'boots') leg.add(mesh(cyl(.19, .2, .32), mat(shoeC), V(0, .34 - HIP, 0)));
    body.add(leg); legs.push(leg);
  });
  root.userData.legs = legs;
  // ידיים: הכתף היא נקודת הציר כדי שאפשר יהיה לנפנף
  const arms = [];
  [-1, 1].forEach(side => {
    const arm = new THREE.Group(); arm.position.set(side * .44, 1.32, 0);
    arm.add(mesh(capsule(.12, .4), outfit === 'tux' || outfit === 'hero' || outfit === 'astro' || outfit === 'hoodie' ? shirt : skin, V(side * .1, -.27, 0)));
    arm.add(mesh(sphere(.15), outfit === 'astro' ? mat('#eceff1') : skin, V(side * .17, -.55, 0)));
    if (!['tux', 'hero', 'astro', 'hoodie'].includes(outfit)) arm.add(mesh(sphere(.16), shirt, V(side * .02, -.05, 0), null, [1, .9, 1])); // שרוול קצר
    arm.rotation.z = side * .32;
    body.add(arm); arms.push(arm);
  });
  root.userData.arms = arms;

  // ---------- ראש ----------
  const h = new THREE.Group(); h.position.set(0, -1.5, 0); head.add(h);
  h.add(mesh(sphere(1, 48), skin, HEAD.c, null, [HEAD.rx, HEAD.ry, HEAD.rz]));
  // אוזניים
  [-1, 1].forEach(s => h.add(mesh(sphere(.17), skin, V(s * .8, 2.0, -.02), null, [.6, 1, .8])));
  // אף ולחיים
  h.add(mesh(sphere(.07), mat(shade(look.skin, -.06)), onHead(0, -.12, -.01)));
  [-1, 1].forEach(s => { const c = mesh(new THREE.CircleGeometry(.12, 24), mat('#ff8a80', { t: .45 }), onHead(s * .55, -.2, .005)); faceOut(c, s * .55, -.2); h.add(c); });
  // עיניים
  const eyes = new THREE.Group(); h.add(eyes); root.userData.eyes = eyes;
  [-1, 1].forEach(s => {
    const az = s * .33, el = .05, p = onHead(az, el, -.02);
    const g = faceOut(new THREE.Group(), az, el); g.position.copy(p); eyes.add(g);
    if (look.eyes === 'happy'){
      g.add(mesh(torus(.1, .028, Math.PI), mat('#2b1d14'), V(0, -.03, .01)));
    } else if (look.eyes === 'sleepy'){
      g.add(mesh(torus(.1, .026, Math.PI), mat('#2b1d14'), V(0, .03, .01), [0, 0, Math.PI]));
    } else if (look.eyes === 'big'){
      g.add(mesh(sphere(.17), mat('#ffffff', { r: .3 }), V(0, 0, 0), null, [1, 1.15, .45]));
      g.add(mesh(sphere(.11), mat(look.eyeColor, { r: .25 }), V(0, -.01, .05), null, [1, 1.1, .5]));
      g.add(mesh(sphere(.06), mat('#111', { r: .2 }), V(0, -.01, .085), null, [1, 1.1, .5]));
      g.add(mesh(sphere(.035), mat('#fff', { e: '#fff', ei: .6 }), V(.04, .05, .1)));
    } else {
      g.add(mesh(sphere(.12), mat('#1d1d1d', { r: .2 }), V(0, 0, 0), null, [1, 1.3, .55]));
      g.add(mesh(sphere(.045), mat('#fff', { e: '#fff', ei: .6 }), V(.04, .06, .06)));
    }
    // גבות
    const b = mesh(capsule(.025, .12), hairM, V(0, .2, .02), [0, 0, Math.PI / 2 + s * .12]); g.add(b);
  });
  // פה
  const mp = onHead(0, -.3, -.01), mouth = faceOut(new THREE.Group(), 0, -.3); mouth.position.copy(mp); h.add(mouth);
  const lip = mat('#8d2c2c');
  if (look.mouth === 'grin') mouth.add(mesh(torus(.17, .03, Math.PI), lip, V(0, .07, 0), [0, 0, Math.PI]));
  else if (look.mouth === 'open' || look.mouth === 'tongue'){
    mouth.add(mesh(sphere(.13), mat('#5d1a1a'), V(0, -.01, -.03), null, [1.15, .75, .4]));
    mouth.add(mesh(sphere(.08), mat('#ff7a8a'), V(0, -.05, .01), null, [1, .5, .5]));
    if (look.mouth === 'tongue') mouth.add(mesh(sphere(.07), mat('#ff5c7a'), V(0, -.1, .04), null, [1, 1.2, .6]));
  } else mouth.add(mesh(torus(.11, .028, Math.PI), lip, V(0, .05, 0), [0, 0, Math.PI]));

  // ---------- שיער ----------
  buildHair(h, look.hair, hairM, !!worn.hat);

  // ---------- פריטים ----------
  if (worn.outfit) OUTFITS[worn.outfit]?.(body, shirt, look);
  if (worn.back) BACKS[worn.back]?.(body, root);
  if (worn.glasses) GLASSES[worn.glasses]?.(h);
  if (worn.hat) (HATS[worn.hat] || emojiItem('hat'))(h, items.find(i => i.id === worn.hat));
  if (worn.pet){ const p = buildPet(worn.pet, items); p.position.set(1.25, 0, .35); p.rotation.y = -.5; root.add(p); root.userData.pet = p; }
  root.userData.head = head; root.userData.body = body;
  return root;
}

// ---------- תסרוקות ----------
function buildHair(h, style, m, hat){
  const cap = (theta = 1.25, tilt = -.38, sc = 1.07) => {
    const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, theta);
    const x = mesh(g, m, HEAD.c, [tilt, 0, 0], [HEAD.rx * sc, HEAD.ry * sc, HEAD.rz * sc]); h.add(x); return x;
  };
  if (style === 'bald') return;
  if (style === 'mohawk'){
    for (let i = 0; i < 7; i++){
      const a = 1.05 + i * .2, p = V(0, HEAD.c.y + Math.sin(a) * HEAD.ry * .97, Math.cos(a) * HEAD.rz * .97);
      const c = mesh(cone(.13, .42), m, p); c.lookAt(p.clone().add(p.clone().sub(HEAD.c))); c.rotateX(Math.PI / 2); h.add(c);
    }
    return;
  }
  if (style === 'curly'){
    cap(1.15, -.35, 1.03);
    for (let i = 0; i < 26; i++){
      const az = (i * 2.39996) % (Math.PI * 2), el = .25 + (i % 5) * .25;
      if (Math.cos(az) > .55 && el < .6) continue; // לא על הפנים
      if (hat && el > .55) continue;                // מתחת לכובע לא רואים
      h.add(mesh(sphere(.2, 16), m, onHead(az, el, .04)));
    }
    return;
  }
  cap(style === 'long' ? 1.35 : 1.25);
  // פוני קדמי
  // פוני: קווצות קטנות בקצה הקדמי של השיער
  [-.32, -.1, .12, .34].forEach((az, i) => { const p = onHead(az, .62 + (i % 2) * .04, .03); const f = mesh(sphere(.15, 16), m, p, null, [1.2, .55, .7]); faceOut(f, az, .62); f.rotateZ((i - 1.5) * .25); h.add(f); });
  if (style === 'spiky' && !hat){
    for (let i = 0; i < 9; i++){
      const az = (i - 4) * .35, el = .75 + (i % 2) * .15, p = onHead(az, el, -.05);
      const c = mesh(cone(.15, .45), m, p); c.lookAt(p.clone().add(p.clone().sub(HEAD.c))); c.rotateX(Math.PI / 2); h.add(c);
    }
  }
  if (style === 'long'){
    h.add(mesh(sphere(.7), m, V(0, 1.55, -.42), null, [1.2, 1.25, .5]));
    [-1, 1].forEach(s => h.add(mesh(capsule(.17, .55), m, V(s * .72, 1.62, .05), [0, 0, s * .1])));
  }
  if (style === 'ponytail'){
    h.add(mesh(sphere(.17), m, V(0, 2.55, -.6)));
    h.add(mesh(sphere(.26), m, V(0, 2.2, -.92), [.5, 0, 0], [.85, 1.5, .85]));
  }
  if (style === 'buns' && !hat) [-1, 1].forEach(s => h.add(mesh(sphere(.27), m, V(s * .55, 2.68, -.1))));
}

// ---------- כובעים ----------
const TOP = V(0, 2.62, -.05);
const HATS = {
  cap(h){ const g = new THREE.Group(); g.position.copy(TOP); const red = mat('#e53935', { r: .6 });
    g.add(mesh(new THREE.SphereGeometry(.82, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), red, V(0, -.22, 0), null, [1, .7, .95]));
    g.add(mesh(cyl(.5, .5, .05), red, V(0, -.2, .62), null, [1.1, 1, 1]));
    g.add(mesh(sphere(.07), mat('#fff'), V(0, .36, 0)));
    g.rotation.x = -.1; h.add(g); },
  tophat(h){ const g = new THREE.Group(); g.position.copy(TOP); const bl = mat('#222', { r: .35 });
    g.add(mesh(cyl(1.05, 1.05, .06), bl, V(0, -.1, 0))); g.add(mesh(cyl(.6, .62, .9), bl, V(0, .35, 0)));
    g.add(mesh(cyl(.625, .63, .16), mat('#c62828'), V(0, .0, 0))); g.rotation.z = .08; h.add(g); },
  grad(h){ const g = new THREE.Group(); g.position.copy(TOP); const bl = mat('#263238', { r: .4 });
    g.add(mesh(cyl(.6, .66, .35), bl, V(0, -.05, 0))); g.add(mesh(new THREE.BoxGeometry(1.5, .07, 1.5), bl, V(0, .15, 0), [0, Math.PI / 4, 0]));
    g.add(mesh(sphere(.06), mat('#ffca28'), V(0, .2, 0))); g.add(mesh(capsule(.025, .5), mat('#ffca28'), V(.55, -.08, .55)));
    g.rotation.x = -.12; h.add(g); },
  crown(h){ const g = new THREE.Group(); g.position.copy(TOP); const gold = mat('#ffc107', { m: .85, r: .25 });
    g.add(mesh(cyl(.58, .58, .32, 40), gold, V(0, 0, 0)));
    for (let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2; g.add(mesh(cone(.12, .32), gold, V(Math.sin(a) * .56, .3, Math.cos(a) * .56))); g.add(mesh(sphere(.05), gold, V(Math.sin(a) * .56, .48, Math.cos(a) * .56))); }
    ['#e53935', '#1e88e5', '#43a047'].forEach((c, i) => g.add(mesh(sphere(.08), mat(c, { r: .1, m: .2 }), V(Math.sin((i - 1) * .7) * .59, 0, Math.cos((i - 1) * .7) * .59))));
    g.position.y += .05; h.add(g); },
  party(h){ const g = new THREE.Group(); g.position.copy(TOP);
    g.add(mesh(cone(.45, 1.1), new THREE.MeshStandardMaterial({ map: stripes(['#ff4081', '#ffeb3b', '#40c4ff']), roughness: .6 }), V(0, .42, 0)));
    g.add(mesh(sphere(.13), mat('#ffeb3b'), V(0, 1.0, 0))); g.rotation.z = -.15; h.add(g); },
  beanie(h){ const g = new THREE.Group(); g.position.copy(TOP); const m = mat('#26a69a', { r: .95 });
    g.add(mesh(new THREE.SphereGeometry(.85, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), m, V(0, -.3, 0), null, [1, .85, .95]));
    g.add(mesh(torus(.78, .1), mat('#80cbc4', { r: .95 }), V(0, -.28, 0), [Math.PI / 2, 0, 0], [1, .92, 1]));
    g.add(mesh(sphere(.2, 16), mat('#fafafa', { r: 1 }), V(0, .45, 0))); h.add(g); },
  cowboy(h){ const g = new THREE.Group(); g.position.copy(TOP); const br = mat('#8d5a2b', { r: .75 });
    const brim = mesh(sphere(1.25), br, V(0, -.12, 0), null, [1, .08, 1]); g.add(brim);
    g.add(mesh(cyl(.5, .62, .6), br, V(0, .2, 0))); g.add(mesh(sphere(.5), br, V(0, .48, 0), null, [1, .35, 1]));
    g.add(mesh(cyl(.63, .63, .1), mat('#3e2723'), V(0, .02, 0))); h.add(g); },
  wizard(h){ const g = new THREE.Group(); g.position.copy(TOP); const pu = mat('#5e35b1', { r: .6 });
    g.add(mesh(cyl(1.05, 1.05, .06), pu, V(0, -.12, 0)));
    const c = mesh(cone(.62, 1.6, 40), pu, V(0, .7, 0), [0, 0, -.18]); g.add(c);
    [[.25, .4], [-.2, .8], [.05, 1.15], [-.3, .2]].forEach(([x, y]) => g.add(mesh(sphere(.07), mat('#ffeb3b', { e: '#ffd600', ei: .4 }), V(x, y, .45 - y * .2))));
    h.add(g); },
  viking(h){ const g = new THREE.Group(); g.position.copy(TOP); const st = mat('#90a4ae', { m: .7, r: .35 });
    g.add(mesh(new THREE.SphereGeometry(.85, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), st, V(0, -.3, 0)));
    g.add(mesh(torus(.84, .07), mat('#8d6e63'), V(0, -.28, 0), [Math.PI / 2, 0, 0]));
    [-1, 1].forEach(s => { const horn = mesh(cone(.13, .6), mat('#fff8e1', { r: .4 }), V(s * .85, .1, 0), [0, 0, -s * 1.0]); g.add(horn); });
    h.add(g); },
  bunnyears(h){ const g = new THREE.Group(); g.position.copy(TOP);
    g.add(mesh(torus(.82, .05, Math.PI), mat('#f48fb1'), V(0, -.25, 0), [0, 0, 0], [1, .9, 1]));
    [-1, 1].forEach(s => { g.add(mesh(capsule(.15, .7), mat('#fafafa'), V(s * .3, .45, 0), [0, 0, -s * .2])); g.add(mesh(capsule(.08, .55), mat('#f8bbd0'), V(s * .3, .45, .08), [0, 0, -s * .2])); });
    h.add(g); }
};

// ---------- משקפיים ----------
const EYE_Y = 2.09;
const GLASSES = {
  round(h){ const g = new THREE.Group(); const m = mat('#212121', { m: .5, r: .3 });
    [-1, 1].forEach(s => g.add(mesh(torus(.15, .025), m, V(s * .27, 0, 0))));
    g.add(mesh(capsule(.02, .12), m, V(0, 0, 0), [0, 0, Math.PI / 2]));
    g.add(mesh(new THREE.CircleGeometry(.15, 24), mat('#b3e5fc', { t: .25 }), V(-.27, 0, -.01))); g.add(mesh(new THREE.CircleGeometry(.15, 24), mat('#b3e5fc', { t: .25 }), V(.27, 0, -.01)));
    g.position.set(0, EYE_Y, .78); h.add(g); },
  sun(h){ const g = new THREE.Group(); const lens = mat('#111', { r: .1, m: .3 });
    [-1, 1].forEach(s => g.add(mesh(sphere(.15), lens, V(s * .27, 0, 0), null, [1.15, .78, .22])));
    g.add(mesh(new THREE.BoxGeometry(.7, .05, .05), mat('#111'), V(0, .1, 0)));
    g.position.set(0, EYE_Y, .79); h.add(g); },
  starglasses(h){ const g = new THREE.Group(); const m = mat('#ff4081', { r: .4 });
    [-1, 1].forEach(s => g.add(mesh(starGeo(.2, .09, .06), m, V(s * .28, 0, 0))));
    g.position.set(0, EYE_Y, .78); h.add(g); },
  heartglasses(h){ const g = new THREE.Group(); const m = mat('#e91e63', { r: .4 });
    [-1, 1].forEach(s => g.add(mesh(heartGeo(.19, .06), m, V(s * .28, 0, 0))));
    g.position.set(0, EYE_Y, .78); h.add(g); }
};

// ---------- בגדים ----------
const OUTFITS = {
  hoodie(b, shirt, look){ b.add(mesh(torus(.32, .1), shirt, V(0, 1.47, -.12), [Math.PI / 2.4, 0, 0]));
    b.add(mesh(new THREE.BoxGeometry(.42, .2, .05), mat(shade(look.shirt, -.1)), V(0, .92, .37)));
    [-1, 1].forEach(s => b.add(mesh(capsule(.015, .22), mat('#fafafa'), V(s * .1, 1.32, .37)))); },
  dress(b, shirt, look){ b.add(mesh(cone(.62, .75, 40), mat(look.shirt, { r: .7 }), V(0, .7, 0)));
    b.add(mesh(torus(.45, .04), mat('#fafafa'), V(0, 1.05, 0), [Math.PI / 2, 0, 0], [1, .85, 1])); },
  tux(b){ b.add(mesh(new THREE.BoxGeometry(.28, .55, .05), mat('#fafafa'), V(0, 1.12, .36)));
    const bow = mat('#c62828'); [-1, 1].forEach(s => b.add(mesh(cone(.09, .16, 4), bow, V(s * .08, 1.36, .4), [0, 0, s * Math.PI / 2])));
    b.add(mesh(sphere(.035), bow, V(0, 1.36, .41)));
    [1.18, 1.0].forEach(y => b.add(mesh(sphere(.025), mat('#111'), V(0, y, .39)))); },
  jersey(b, shirt, look){ const n = new THREE.Mesh(new THREE.PlaneGeometry(.38, .38), new THREE.MeshStandardMaterial({ map: textTex('10', '#fff', look.shirt), transparent: true }));
    n.position.set(0, 1.1, .375); b.add(n);
    b.add(mesh(torus(.18, .03), mat('#fff'), V(0, 1.42, .05), [Math.PI / 2, 0, 0])); },
  hero(b){ b.add(mesh(starGeo(.17, .08, .03), mat('#ffeb3b', { e: '#ffc107', ei: .3 }), V(0, 1.16, .37)));
    b.add(mesh(cyl(.43, .43, .1), mat('#ffeb3b'), V(0, .82, 0), null, [1, 1, .85]));
    b.add(mesh(new THREE.PlaneGeometry(.9, 1.2), mat('#e53935', { side: THREE.DoubleSide, r: .7 }), V(0, .82, -.38), [.12, 0, 0])); },
  astro(b){ b.add(mesh(new THREE.BoxGeometry(.3, .2, .05), mat('#90a4ae'), V(0, 1.12, .37)));
    ['#e53935', '#43a047', '#1e88e5'].forEach((c, i) => b.add(mesh(sphere(.03), mat(c, { e: c, ei: .5 }), V(-.08 + i * .08, 1.12, .4))));
    b.add(mesh(new THREE.BoxGeometry(.5, .55, .25), mat('#cfd8dc'), V(0, 1.1, -.42)));
    b.add(mesh(torus(.3, .06), mat('#cfd8dc'), V(0, 1.46, 0), [Math.PI / 2, 0, 0])); }
};

// ---------- על הגב ----------
const BACKS = {
  backpack(b){ const m = mat('#fb8c00', { r: .7 });
    b.add(mesh(capsule(.27, .25), m, V(0, 1.08, -.42), null, [1.1, 1, .6]));
    b.add(mesh(new THREE.BoxGeometry(.3, .18, .1), mat('#ef6c00'), V(0, .95, -.55)));
    [-1, 1].forEach(s => b.add(mesh(capsule(.035, .45), m, V(s * .22, 1.12, .33), [.15, 0, 0]))); },
  cape(b, root){ const g = new THREE.PlaneGeometry(1.0, 1.35, 8, 8);
    const pos = g.attributes.position; for (let i = 0; i < pos.count; i++){ const y = pos.getY(i), x = pos.getX(i); pos.setZ(i, -Math.pow((.67 - y) * .45, 2) - Math.abs(x) * .1); pos.setX(i, x * (1 + (.67 - y) * .35)); }
    g.computeVertexNormals();
    const c = mesh(g, mat('#c62828', { side: THREE.DoubleSide, r: .7 }), V(0, .78, -.4)); b.add(c); root.userData.cape = c;
    b.add(mesh(torus(.33, .04), mat('#ffc107'), V(0, 1.45, 0), [Math.PI / 2, 0, 0])); },
  wings(b, root){ const g = new THREE.Group(); g.position.set(0, 1.15, -.38);
    const m = mat('#b2ebf2', { t: .6, side: THREE.DoubleSide, e: '#80deea', ei: .25 });
    [-1, 1].forEach(s => { const w = new THREE.Group();
      w.add(mesh(new THREE.CircleGeometry(.5, 32), m, V(s * .45, .2, 0), [0, 0, s * .5], [1, .62, 1]));
      w.add(mesh(new THREE.CircleGeometry(.32, 32), m, V(s * .35, -.25, 0), [0, 0, -s * .5], [1, .6, 1]));
      w.rotation.y = s * .35; g.add(w); });
    b.add(g); root.userData.wings = g; },
  jetpack(b, root){ const m = mat('#b0bec5', { m: .7, r: .3 });
    [-1, 1].forEach(s => { b.add(mesh(capsule(.16, .45), m, V(s * .18, 1.05, -.45)));
      b.add(mesh(cone(.12, .35), mat('#ff9100', { e: '#ff6d00', ei: .9, t: .9 }), V(s * .18, .58, -.45), [Math.PI, 0, 0])); });
    b.add(mesh(new THREE.BoxGeometry(.25, .15, .1), mat('#e53935'), V(0, 1.2, -.48))); }
};

// ---------- חיות מחמד ----------
function critter({ c, c2 = '#fff', ears = 'cat', horn = false, wings = false, tail = 'thin', snout = false, mane = null, s = .55 }){
  const g = new THREE.Group(), m = mat(c, { r: .7 }), m2 = mat(c2, { r: .7 });
  const inner = new THREE.Group(); inner.scale.setScalar(s); g.add(inner);
  inner.add(mesh(sphere(.55), m, V(0, .6, 0), null, [1, .85, 1.15]));      // גוף
  inner.add(mesh(sphere(.48), m, V(0, 1.25, .45)));                          // ראש
  [-1, 1].forEach(x => {
    [[.3, .35], [-.3, .35]].forEach(([z]) => inner.add(mesh(capsule(.12, .2), m, V(x * .28, .22, z))));
    inner.add(mesh(sphere(.08), mat('#111', { r: .2 }), V(x * .17, 1.33, .86)));
    inner.add(mesh(sphere(.025), mat('#fff'), V(x * .17 + .03, 1.37, .93)));
    if (ears === 'cat') inner.add(mesh(cone(.16, .3, 4), m, V(x * .27, 1.68, .4), [0, 0, -x * .25]));
    if (ears === 'dog') inner.add(mesh(sphere(.17), mat(c2 === '#fff' ? shade(c, -.15) : c2), V(x * .42, 1.3, .38), null, [.5, 1.2, .8]));
    if (ears === 'bunny') inner.add(mesh(capsule(.1, .5), m, V(x * .15, 1.85, .35), [0, 0, -x * .15]));
    if (ears === 'horse') inner.add(mesh(cone(.1, .22, 8), m, V(x * .25, 1.7, .4)));
  });
  inner.add(mesh(sphere(.06), mat('#f06292'), V(0, 1.2, .93)));
  if (snout) inner.add(mesh(sphere(.22), m2, V(0, 1.12, .85), null, [1, .75, .8]));
  if (horn) inner.add(mesh(cone(.08, .45), mat('#ffd54f', { m: .5, r: .3 }), V(0, 1.75, .62), [.4, 0, 0]));
  if (mane) for (let i = 0; i < 5; i++) inner.add(mesh(sphere(.13), mat(mane[i % mane.length]), V(0, 1.6 - i * .2, .15 - i * .12)));
  if (wings) [-1, 1].forEach(x => inner.add(mesh(cone(.35, .6, 3), mat(c2, { side: THREE.DoubleSide }), V(x * .5, .95, -.1), [0, 0, x * 1.2], [1, 1, .2])));
  if (tail === 'thin') inner.add(mesh(capsule(.06, .5), m, V(0, .75, -.7), [-.8, 0, 0]));
  if (tail === 'fluffy') inner.add(mesh(sphere(.16), m2, V(0, .65, -.65)));
  if (tail === 'spikes') for (let i = 0; i < 4; i++) inner.add(mesh(cone(.08, .2), mat(c2), V(0, 1.0 - i * .12, -.2 - i * .15), [-.5, 0, 0]));
  return g;
}
const PETS = {
  cat: () => critter({ c: '#ffa726', ears: 'cat', tail: 'thin' }),
  dog: () => critter({ c: '#a1887f', c2: '#6d4c41', ears: 'dog', tail: 'thin', snout: true }),
  unicorn: () => critter({ c: '#fafafa', ears: 'horse', horn: true, mane: ['#f48fb1', '#ce93d8', '#80deea'], tail: 'fluffy', c2: '#f48fb1', snout: true }),
  dragon: () => critter({ c: '#43a047', c2: '#ffca28', ears: 'horse', wings: true, tail: 'spikes', snout: true }),
  bunny: () => critter({ c: '#eeeeee', ears: 'bunny', tail: 'fluffy' }),
  penguin: () => { const g = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(.55); g.add(inner);
    inner.add(mesh(sphere(.6), mat('#263238'), V(0, .75, 0), null, [1, 1.25, .95]));
    inner.add(mesh(sphere(.5), mat('#fafafa'), V(0, .7, .18), null, [.9, 1.15, .8]));
    [-1, 1].forEach(x => { inner.add(mesh(sphere(.07), mat('#111'), V(x * .18, 1.25, .5))); inner.add(mesh(sphere(.13), mat('#ff9800'), V(x * .2, .08, .2), null, [1, .4, 1.4])); inner.add(mesh(sphere(.18), mat('#263238'), V(x * .58, .8, 0), [0, 0, x * .3], [.4, 1, .7])); });
    inner.add(mesh(cone(.09, .22), mat('#ff9800'), V(0, 1.12, .62), [Math.PI / 2, 0, 0])); return g; }
};

// פריט בלי מודל (למשל פריט חדש שהמפתח הוסיף): מציגים את האימוג׳י שלו כמדבקה במקום המתאים
function emojiSprite(icon, size){
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon || '⭐', 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); s.scale.set(size, size, 1); return s;
}
function emojiItem(){ return (h, item) => { const s = emojiSprite(item?.icon, 1.1); s.position.set(0, 3.0, 0); h.add(s); }; }
function emojiPet(item){ const g = new THREE.Group(); const s = emojiSprite(item?.icon, .9); s.position.set(0, .5, 0); g.add(s); return g; }

// ---------- עזרים: טקסטורות וצורות ----------
function stripes(cols){ const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++){ x.fillStyle = cols[i % cols.length]; x.fillRect(0, i * 16, 64, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function textTex(text, color, bg){ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = color; x.font = 'bold 90px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function starGeo(r, r2, d){ const s = new THREE.Shape();
  for (let i = 0; i < 10; i++){ const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r2 : r; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }); g.center(); return g; }
function heartGeo(r, d){ const s = new THREE.Shape(), k = r / 1.1;
  s.moveTo(0, -1 * k); s.bezierCurveTo(-1.2 * k, -.2 * k, -1 * k, 1 * k, 0, .45 * k); s.bezierCurveTo(1 * k, 1 * k, 1.2 * k, -.2 * k, 0, -1 * k);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }); g.center(); return g; }

// כל הפריטים שיש להם מודל (כדי לדעת מה מוצג בתלת-ממד)
export const MODELS = { hat: Object.keys(HATS), glasses: Object.keys(GLASSES), outfit: Object.keys(OUTFITS), back: Object.keys(BACKS), shoes: ['sneakers', 'boots', 'goldshoes'], pet: Object.keys(PETS) };

// חיית מחמד לבד (בעולם האישי היא הולכת אחרי הדמות)
export function buildPet(id, items = []){ return (PETS[id] || emojiPet)(items.find(i => i.id === id)); }
