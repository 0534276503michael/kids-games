// מעתיק לאתר רק את אייקוני התלת-ממד (Fluent Emoji של מיקרוסופט, רישיון MIT) שבאמת בשימוש.
// הרצה:  npm pack @lobehub/fluent-emoji-3d && tar xzf lobehub-fluent-emoji-3d-*.tgz
//        node scripts/emoji-assets.mjs ./package/assets
// סורק את src, index.html ו-supabase, מעתיק ל-public/e ויוצר את src/core/emoji-list.js
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2];
if (!SRC || !fs.existsSync(SRC)) { console.error('usage: node scripts/emoji-assets.mjs <fluent-emoji-3d assets dir>'); process.exit(1); }
const RE = /(?:[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}])?(?:‍\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}])?)*)/gu;
const key = s => [...s].map(c => c.codePointAt(0).toString(16)).filter(h => h !== 'fe0f').join('-');

const files = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(f => {
  const p = path.join(d, f.name);
  if (f.isDirectory()) walk(p); else if (/\.(js|html|sql|css)$/.test(f.name) && !p.endsWith('emoji-list.js')) files.push(p);
});
walk('src'); walk('supabase'); files.push('index.html');

// כל קבצי הערכה, לפי מפתח בלי fe0f
const avail = {};
for (const f of fs.readdirSync(SRC)) if (f.endsWith('.webp')) avail[f.replace('.webp', '').split('-').filter(h => h !== 'fe0f').join('-')] = f;

const used = new Set(), missing = new Set();
for (const f of files) for (const m of fs.readFileSync(f, 'utf8').match(RE) || []) { const k = key(m); if (avail[k]) used.add(k); else missing.add(m); }

const OUT = 'public/e';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
for (const k of used) fs.copyFileSync(path.join(SRC, avail[k]), path.join(OUT, k + '.webp'));
fs.writeFileSync(path.join(OUT, 'LICENSE.txt'),
  'Fluent Emoji (3D) by Microsoft, https://github.com/microsoft/fluentui-emoji\nMIT License. Copyright (c) Microsoft Corporation.\n' +
  'Packaged as WebP by LobeHub (@lobehub/fluent-emoji-3d, MIT).\n');
fs.writeFileSync('src/core/emoji-list.js',
  '// נוצר אוטומטית ע"י scripts/emoji-assets.mjs: האייקונים שיש להם גרסת תלת-ממד ב-public/e\n' +
  `export const EMOJI_3D = new Set(${JSON.stringify([...used].sort())});\n`);
console.log(`copied ${used.size} icons` + (missing.size ? `, no 3D version for: ${[...missing].join(' ')}` : ''));
