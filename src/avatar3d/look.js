// הדמות: מה אפשר לבחור בחינם (הבסיס), ואיך נראית דמות ברירת מחדל.
// בלי three.js, כדי שמסכים יוכלו להשתמש בזה בלי לטעון את מנוע התלת-ממד.

export const SKINS = ['#ffe0c7', '#f5c9a0', '#e8b07f', '#c98b5a', '#9c6640', '#6b4428'];
export const HAIR_COLORS = ['#2b1d14', '#5a3a22', '#a0652e', '#e0b25a', '#f4d98c', '#c0392b', '#e84393', '#3a7bd5', '#8e44ad', '#ecf0f1'];
export const EYE_COLORS = ['#3b2a1f', '#3a7bd5', '#2e8b57', '#7d5ba6', '#8c6d3f'];
export const CLOTH_COLORS = ['#ff6b6b', '#4dd0e1', '#66bb6a', '#ffa726', '#ab47bc', '#ec407a', '#5c6bc0', '#26a69a', '#ffee58', '#f5f5f5', '#37474f'];
export const PANTS_COLORS = ['#3949ab', '#263238', '#6d4c41', '#00897b', '#c62828', '#8e24aa', '#90a4ae'];

export const HAIR_STYLES = [
  ['short', 'קצר'], ['spiky', 'קוצים'], ['long', 'ארוך'], ['ponytail', 'קוקו'], ['buns', 'שני קוקים'],
  ['curly', 'מתולתל'], ['mohawk', 'מוהוק'], ['bald', 'קרחת']
];
export const EYES = [['round', 'עגולות'], ['big', 'גדולות'], ['happy', 'שמחות'], ['sleepy', 'מנומנמות']];
export const MOUTHS = [['smile', 'חיוך'], ['grin', 'חיוך רחב'], ['open', 'צוחק'], ['tongue', 'לשון']];

// מה בונים במסך "בונים דמות": [מפתח, כותרת, סוג, אפשרויות]
export const BUILDER = [
  ['skin', '🖐️ צבע עור', 'color', SKINS],
  ['hair', '💇 תסרוקת', 'pick', HAIR_STYLES],
  ['hairColor', '🎨 צבע שיער', 'color', HAIR_COLORS],
  ['eyes', '👀 עיניים', 'pick', EYES],
  ['eyeColor', '🔵 צבע עיניים', 'color', EYE_COLORS],
  ['mouth', '😄 פה', 'pick', MOUTHS],
  ['shirt', '👕 חולצה', 'color', CLOTH_COLORS],
  ['pants', '👖 מכנסיים', 'color', PANTS_COLORS]
];

// מה מותר לשמור (אותם כללים בשרת)
export const ALLOWED = {
  skin: SKINS, hairColor: HAIR_COLORS, eyeColor: EYE_COLORS, shirt: CLOTH_COLORS, pants: PANTS_COLORS,
  hair: HAIR_STYLES.map(x => x[0]), eyes: EYES.map(x => x[0]), mouth: MOUTHS.map(x => x[0])
};

// ברירת מחדל קבועה לכל ילד (לפי המזהה שלו), עם החולצה בצבע שלו
function hash(s){ let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
export function defaultLook(kid){
  const h = hash(kid?.id || kid?.name || 'x'), pick = (arr, n) => arr[(h >>> n) % arr.length];
  return {
    skin: pick(SKINS, 1), hair: pick(HAIR_STYLES, 4)[0], hairColor: pick(HAIR_COLORS.slice(0, 5), 7),
    eyes: 'round', eyeColor: EYE_COLORS[0], mouth: 'smile',
    shirt: CLOTH_COLORS.includes(kid?.color) ? kid.color : pick(CLOTH_COLORS, 10), pants: pick(PANTS_COLORS, 13)
  };
}
export function lookOf(kid){
  const base = defaultLook(kid), l = kid?.avatar?.look || {};
  const out = { ...base };
  for (const k of Object.keys(ALLOWED)) if (ALLOWED[k].includes(l[k])) out[k] = l[k];
  return out;
}
// מה לובשים: {hat, glasses, outfit, back, shoes, pet, bg}
export const SLOTS = ['hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg'];
export function wornOf(kid){
  const a = kid?.avatar || {}, w = {};
  SLOTS.forEach(s => { if (a[s]) w[s] = a[s]; });
  return w;
}
export const lookKey = (look, worn) => JSON.stringify([look, worn]);
