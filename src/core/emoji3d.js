// מחליף אימוג׳י בטקסט בתמונות תלת-ממד (Fluent Emoji של מיקרוסופט, ב-public/e).
// עובד על כל הדף אוטומטית, גם על מה שנוסף אחר כך, כך שמשחקים ומסכים לא צריכים לדעת על זה.
// אימוג׳י בלי גרסת תלת-ממד (למשל פריט חדש שהמפתח הוסיף לחנות) נשאר כמו שהוא.
import { EMOJI_3D } from './emoji-list.js';

const RE = /(?:[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}])?(?:‍\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}])?)*)/gu;
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'SELECT', 'TITLE', 'CANVAS', 'NOSCRIPT']);
export const emojiKey = s => [...s].map(c => c.codePointAt(0).toString(16)).filter(h => h !== 'fe0f').join('-');
// אייקונים שציירנו בעצמנו במקום הגרסה של מיקרוסופט
const OWN = { '1fa99': '/icons/coin.svg' };   // 🪙 מטבע זהב
export const emojiUrl = s => { const k = emojiKey(s); return OWN[k] || (EMOJI_3D.has(k) ? `/e/${k}.webp` : null); };

function fixText(node){
  const t = node.data;
  if (!t || !/[©®‼-㊙\u{1F000}-\u{1FAFF}]/u.test(t)) return;
  const p = node.parentNode;
  if (!p || SKIP.has(p.nodeName) || p.closest?.('[data-noemoji]')) return;
  RE.lastIndex = 0;
  let m, last = 0, frag = null;
  while ((m = RE.exec(t))){
    const url = emojiUrl(m[0]); if (!url) continue;
    frag = frag || document.createDocumentFragment();
    if (m.index > last) frag.append(t.slice(last, m.index));
    const img = document.createElement('img');
    img.className = 'e3d'; img.src = url; img.alt = m[0]; img.draggable = false; img.decoding = 'async';
    frag.append(img); last = m.index + m[0].length;
  }
  if (!frag) return;
  if (last < t.length) frag.append(t.slice(last));
  p.replaceChild(frag, node);
}
function walk(root){
  if (root.nodeType === 3) return fixText(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) list.push(w.currentNode);
  list.forEach(fixText);
}

export function startEmoji3d(){
  if (!('MutationObserver' in window)) return;
  walk(document.body);
  new MutationObserver(muts => {
    for (const m of muts){
      if (m.type === 'characterData') fixText(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  // תמונה שלא נטענה (למשל בלי אינטרנט): חוזרים לאימוג׳י הרגיל
  document.addEventListener('error', e => {
    const t = e.target;
    if (t && t.classList?.contains('e3d')) t.replaceWith(document.createTextNode(t.alt));
  }, true);
}

// לציור על canvas (המבוך): תמונה טעונה או null
const cache = {};
export function emojiImage(s){
  const url = emojiUrl(s); if (!url) return null;
  if (!cache[url]){ const im = new Image(); im.onload = () => window.dispatchEvent(new Event('emoji3d-load')); im.src = url; cache[url] = im; }
  return cache[url].complete && cache[url].naturalWidth ? cache[url] : null;
}
