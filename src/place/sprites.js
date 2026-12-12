// שלטי שם ובועות דיבור (משותף לעולם האישי ולעיר)
import * as THREE from 'three';

export function nameTag(name, color){
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = color; if (x.roundRect){ x.beginPath(); x.roundRect(4, 8, 248, 48, 24); x.fill(); } else x.fillRect(4, 8, 248, 48);
  x.font = 'bold 34px Rubik, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
  x.lineWidth = 6; x.strokeStyle = '#0009'; x.strokeText(name, 128, 33); x.fillStyle = '#fff'; x.fillText(name, 128, 33);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, sizeAttenuation: false })); s.renderOrder = 5; s.userData.tag = true; return s;
}

export function bubbleTex(text){
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = 560, pad = 28, lh = 46;
  x.font = 'bold 38px Rubik, Arial, sans-serif';
  // עוטפים מילים לשורות (עד 3)
  const words = String(text).split(/\s+/), lines = []; let cur = '';
  for (const w of words){ const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > W - pad * 2 && cur){ lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  if (lines.length > 3){ lines.length = 3; lines[2] = lines[2].slice(0, -1) + '…'; }
  const tw = Math.min(W, Math.max(160, ...lines.map(l => x.measureText(l).width + pad * 2)));
  const bh = lines.length * lh + pad * 1.2, H = bh + 40;
  c.width = tw + 12; c.height = H;
  const y = c.getContext('2d'); y.font = 'bold 38px Rubik, Arial, sans-serif';
  // הבועה עם זנב למטה
  y.fillStyle = '#ffffff'; y.strokeStyle = '#263238'; y.lineWidth = 6; y.lineJoin = 'round';
  const r = 26, bx = 6, by = 6, bw = tw, bhh = bh;
  y.beginPath(); y.moveTo(bx + r, by); y.lineTo(bx + bw - r, by); y.quadraticCurveTo(bx + bw, by, bx + bw, by + r); y.lineTo(bx + bw, by + bhh - r);
  y.quadraticCurveTo(bx + bw, by + bhh, bx + bw - r, by + bhh); y.lineTo(bx + bw / 2 + 22, by + bhh); y.lineTo(bx + bw / 2, by + bhh + 30); y.lineTo(bx + bw / 2 - 10, by + bhh);
  y.lineTo(bx + r, by + bhh); y.quadraticCurveTo(bx, by + bhh, bx, by + bhh - r); y.lineTo(bx, by + r); y.quadraticCurveTo(bx, by, bx + r, by); y.closePath();
  y.fill(); y.stroke();
  y.fillStyle = '#212121'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.direction = 'rtl';
  lines.forEach((l, i) => y.fillText(l, bx + bw / 2, by + pad * .6 + lh / 2 + i * lh));
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  return { tx, w: c.width, h: c.height };
}
