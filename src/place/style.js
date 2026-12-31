// צבעי הקירות והרצפות של החדרים בבית. נשמר בסידור של הילד: layout.style = { 'room-kids': { w: 'sky', f: 'oak' } }
export const WALLS = {
  sky: ['תכלת', '#bbdefb'], pink: ['ורוד', '#f8bbd0'], mint: ['ירוק בהיר', '#c8e6c9'], lemon: ['צהוב', '#fff3b0'],
  peach: ['אפרסק', '#ffe0c2'], lilac: ['סגול', '#d9c4ec'], cream: ['שמנת', '#fff6e6'], night: ['כחול לילה', '#5c6bc0']
};
export const FLOORS = {
  oak: ['עץ בהיר', '#d7a86e', 'wood'], walnut: ['עץ כהה', '#9a6238', 'wood'], white: ['אריחים לבנים', '#dfe6ea', 'tile'], aqua: ['אריחים כחולים', '#a5dcf5', 'tile'],
  coral: ['אריחים אדומים', '#ffbfae', 'tile'], grass: ['שטיח ירוק', '#7cb342', 'carpet'], berry: ['שטיח ורוד', '#d66a9a', 'carpet'], navy: ['שטיח כחול', '#3f51b5', 'carpet']
};
const DEF = { 'room-kids': ['sky', 'oak'], 'room-living': ['peach', 'walnut'], 'room-kitchen': ['lemon', 'white'], 'room-bath': ['cream', 'aqua'], 'room-game': ['lilac', 'navy'] };

// הסגנון של חדר, עם ברירת מחדל. הסידור יכול להגיע ממשפחה אחרת, ולכן מקבלים רק ערכים מהרשימה
export function styleOf(layout, room){
  const s = layout?.style?.[room] || {}, d = DEF[room] || DEF['room-kids'];
  return { w: Object.hasOwn(WALLS, s.w) ? s.w : d[0], f: Object.hasOwn(FLOORS, s.f) ? s.f : d[1] };
}
