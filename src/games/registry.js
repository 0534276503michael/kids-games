// רשימת המשחקים בעולם. כל משחק נטען רק כשנכנסים אליו.
// משחק חדש = תיקייה חדשה ב-src/games ושורה כאן. ראו docs/ARCHITECTURE.md
export const GAMES = [
  {
    id: 'maze', icon: '🧩', title: 'קרב מבוכים', minPlayers: 1, multi: true,
    desc: 'בונים מבוך לאחים או פותרים מבוך ענק. מתכננים, זוכרים, לא מתייאשים.',
    load: () => import('./maze/maze.js')
  },
  {
    id: 'reading', icon: '📖', title: 'הבנת הנקרא', minPlayers: 1,
    desc: 'סיפורים קצרים עם ניקוד ותמונות, ושאלות בסוף. לוחצים על מילה ושומעים אותה.',
    load: () => import('./reading/reading.js')
  },
  {
    id: 'skyroads', icon: '🚀', title: 'כבישי החלל', minPlayers: 1,
    desc: 'הקלאסיקה משנות ה-90: נוסעים בחלל וקופצים בין קטעי מסלול. רווח קופץ, חיצים מזיזים.',
    load: () => import('./skyroads/skyroads.js')
  },
  {
    id: 'memory', icon: '🃏', title: 'זיכרון', minPlayers: 1, multi: true,
    desc: 'מחפשים זוגות: חיות, אגדות, חלל, אוכל ותחבורה. לבד או כמה ילדים בתורות.',
    load: () => import('./memory/memory.js')
  },
  { id: 'math', icon: '➕', title: 'חשבון מהיר', soon: true, desc: 'תרגילים בזמן, ברמות שעולות לאט לאט.' },
  { id: 'robot', icon: '🤖', title: 'תכנת את הרובוט', soon: true, desc: 'מסדרים פקודות כדי להוביל רובוט ליעד.' }
];
