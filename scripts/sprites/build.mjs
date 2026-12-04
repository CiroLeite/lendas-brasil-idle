// Gera os sprites: node scripts/sprites/build.mjs [preview.png]
import { writeFileSync, mkdirSync } from 'node:fs';
import { sheetPNG, previewPNG } from './engine.mjs';
import { HERO_SPRITES } from './heroes.mjs';
import { buildHero, buildEnemy } from './build-lib.mjs';
import { ENEMY_SPRITES } from './enemies.mjs';

const all = [];
mkdirSync('public/sprites/h', { recursive: true });
for (const [key, def] of Object.entries(HERO_SPRITES)) {
  const frames = buildHero(def);
  const n = frames[0].colors().size;
  if (n > 20) console.warn(`${key}: ${n} cores`);
  writeFileSync(`public/sprites/h/${key}.png`, sheetPNG(frames));
  all.push(frames[0]);
}
const foes = [];
mkdirSync('public/sprites/e', { recursive: true });
for (const [key, def] of Object.entries(ENEMY_SPRITES)) {
  const frames = buildEnemy(def);
  writeFileSync(`public/sprites/e/${key}.png`, sheetPNG(frames));
  foes.push(frames[0]);
}
if (process.argv[3]) writeFileSync(process.argv[3], previewPNG(foes, 5, 6, '#1b1410'));
writeFileSync('public/sprites/index.js', `// Gerado por scripts/sprites/build.mjs\nexport const HERO_SPRITE_KEYS = new Set(${JSON.stringify(Object.keys(HERO_SPRITES))});\nexport const ENEMY_SPRITE_KEYS = new Set(${JSON.stringify(Object.keys(ENEMY_SPRITES))});\n`);
if (process.argv[2]) writeFileSync(process.argv[2], previewPNG(all, 5, 5));
console.log(`${all.length} sprites`);
