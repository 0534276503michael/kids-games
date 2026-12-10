# עולם המשחקים

עולם משחקים חינוכיים לילדים, בלי פרסומות. כל משפחה מקבלת אזור משלה, והילדים צוברים נקודות ומטבעות.

- המסמך המלא: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- משחק ראשון: קרב מבוכים (`src/games/maze`)

## עבודה

```
npm install
npm run dev      # הרצה מקומית
npm run build    # בנייה לתיקיית dist
```

- `main` = האתר הראשי. `test` = גרסת בדיקה. כל שינוי עולה קודם ל-`test`.
- מבנה מסד הנתונים: `supabase/schema.sql` ואחריו הקבצים ב-`supabase/migrations` לפי הסדר.
