// Gera os sprites: node scripts/sprites/build.mjs [preview.png]
import { writeFileSync, mkdirSync } from 'node:fs';
import { sheetPNG, previewPNG } from './engine.mjs';
import { HERO_SPRITES } from './heroes.mjs';
import { buildHero, buildEnemy } from './build-lib.mjs';
import { ENEMY_SPRITES } from './enemies.mjs';
import { SCENES, buildGround, buildBand } from './scenes.mjs';
import { ICON_GRIDS, buildIcon } from './icons.mjs';
import { scale2x, hdDetail } from './engine.mjs';
import { MAP_DEFS, MAP_W, MAP_H, buildMap, mapNodes } from './maps.mjs';
import { buildBrasil, BR_SIZE } from './brasil.mjs';

const all = [];
mkdirSync('public/sprites/h', { recursive: true });
mkdirSync('public/sprites/h2', { recursive: true });
// Versão HD (64×64): Scale2x + borda de luz e sombra. Usada no Mundo, na luta e na Base.
const OUTLINE_INKS = new Set(['ink5', 'ink6']);
const hd = f => hdDetail(scale2x(f), OUTLINE_INKS);
for (const [key, def] of Object.entries(HERO_SPRITES)) {
  const frames = buildHero(def);
  const n = frames[0].colors().size;
  if (n > 20) console.warn(`${key}: ${n} cores`);
  writeFileSync(`public/sprites/h/${key}.png`, sheetPNG(frames));
  writeFileSync(`public/sprites/h2/${key}.png`, sheetPNG(frames.map(hd)));
  all.push(frames[0]);
}
const foes = [];
mkdirSync('public/sprites/e', { recursive: true });
mkdirSync('public/sprites/e2', { recursive: true });
for (const [key, def] of Object.entries(ENEMY_SPRITES)) {
  const frames = buildEnemy(def);
  writeFileSync(`public/sprites/e/${key}.png`, sheetPNG(frames));
  writeFileSync(`public/sprites/e2/${key}.png`, sheetPNG(frames.map(hd)));
  foes.push(frames[0]);
}
mkdirSync('public/sprites/bg', { recursive: true });
const bands = new Set();
for (const [key, def] of Object.entries(SCENES)) {
  writeFileSync(`public/sprites/bg/${key}.png`, sheetPNG([buildGround(key)]));
  if (def.band) bands.add(def.band);
}
for (const b of bands) writeFileSync(`public/sprites/bg/faixa-${b}.png`, sheetPNG([buildBand(b)]));
mkdirSync('public/sprites/i', { recursive: true });
for (const k of Object.keys(ICON_GRIDS)) writeFileSync(`public/sprites/i/${k}.png`, sheetPNG([buildIcon(k)]));
mkdirSync('public/sprites/map', { recursive: true });
const nodes = {};
for (const id of Object.keys(MAP_DEFS)) {
  writeFileSync(`public/sprites/map/${id}.png`, sheetPNG(buildMap(Number(id))));
  nodes[id] = mapNodes(Number(id));
}
mkdirSync('public/sprites/brasil', { recursive: true });
const br = buildBrasil();
writeFileSync('public/sprites/brasil/base.png', sheetPNG([br.base]));
for (const [id, layer] of Object.entries(br.layers)) writeFileSync(`public/sprites/brasil/${id}.png`, sheetPNG([layer]));
if (process.argv[3]) writeFileSync(process.argv[3], previewPNG(foes, 5, 6, '#1b1410'));
writeFileSync('public/sprites/index.js', `// Gerado por scripts/sprites/build.mjs\nexport const HERO_SPRITE_KEYS = new Set(${JSON.stringify(Object.keys(HERO_SPRITES))});\nexport const ENEMY_SPRITE_KEYS = new Set(${JSON.stringify(Object.keys(ENEMY_SPRITES))});\nexport const MAP_SIZE = [${MAP_W}, ${MAP_H}];\nexport const MAP_NODES = ${JSON.stringify(nodes)};\nexport const BR_SIZE = ${BR_SIZE};\nexport const BR_CENTERS = ${JSON.stringify(br.centers)};\n`);
if (process.argv[2]) writeFileSync(process.argv[2], previewPNG(all, 5, 5));
console.log(`${all.length} sprites`);
