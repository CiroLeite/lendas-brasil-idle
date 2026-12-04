// Gera os sprites: node scripts/sprites/build.mjs [preview.png]
import { writeFileSync, mkdirSync } from 'node:fs';
import { sheetPNG, previewPNG } from './engine.mjs';
import { HERO_SPRITES } from './heroes.mjs';
import { buildHero } from './build-lib.mjs';

const all = [];
mkdirSync('public/sprites/h', { recursive: true });
for (const [key, def] of Object.entries(HERO_SPRITES)) {
  const frames = buildHero(def);
  const n = frames[0].colors().size;
  if (n > 20) console.warn(`${key}: ${n} cores`);
  writeFileSync(`public/sprites/h/${key}.png`, sheetPNG(frames));
  all.push(frames[0]);
}
writeFileSync('public/sprites/index.js', `// Gerado por scripts/sprites/build.mjs\nexport const HERO_SPRITE_KEYS = new Set(${JSON.stringify(Object.keys(HERO_SPRITES))});\n`);
if (process.argv[2]) writeFileSync(process.argv[2], previewPNG(all, 5, 5));
console.log(`${all.length} sprites`);
