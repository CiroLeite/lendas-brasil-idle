import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { HEROES } from '../src/game/data.js';
import { HERO_SPRITE_KEYS } from '../public/sprites/index.js';
import { HERO_SPRITES } from '../scripts/sprites/heroes.mjs';
import { buildHero } from '../scripts/sprites/build-lib.mjs';
import { PALETTE } from '../public/sprites/palette.js';

test('todo herói tem sprite gerado, e só com cores da paleta', () => {
  for (const k of Object.keys(HEROES)) {
    assert.ok(HERO_SPRITE_KEYS.has(k), `sem sprite: ${k}`);
    assert.ok(existsSync(`public/sprites/h/${k}.png`), `sem PNG: ${k}`);
    const [f1, f2] = buildHero(HERO_SPRITES[k]);
    for (const c of [...f1.colors(), ...f2.colors()]) assert.ok(PALETTE[c], `${k}: cor fora da paleta ${c}`);
    assert.equal(readFileSync(`public/sprites/h/${k}.png`).subarray(1, 4).toString(), 'PNG');
  }
});

test('todo inimigo comum e chefe tem sprite', async () => {
  const { STICKERS } = await import('../src/game/gear.js');
  const { ENEMY_SPRITE_KEYS } = await import('../public/sprites/index.js');
  for (const k of Object.keys(STICKERS)) {
    assert.ok(ENEMY_SPRITE_KEYS.has(k), `sem sprite: ${k}`);
    assert.ok(existsSync(`public/sprites/e/${k}.png`), `sem PNG: ${k}`);
  }
});

test('toda região tem cenário de luta, e os ícones da interface existem, só com cores da paleta', async () => {
  const { REGIONS } = await import('../src/game/data.js');
  const { DUNGEONS } = await import('../src/game/gear.js');
  const { SCENES, buildGround, buildBand } = await import('../scripts/sprites/scenes.mjs');
  const { ICON_GRIDS, buildIcon } = await import('../scripts/sprites/icons.mjs');
  const css = readFileSync('public/style.css', 'utf8');
  for (const r of REGIONS) {
    assert.ok(SCENES[r.id], `sem cenário: ${r.id}`);
    assert.ok(existsSync(`public/sprites/bg/${r.id}.png`), `sem PNG do cenário: ${r.id}`);
    assert.ok(css.includes(`.battle.sc-${r.id} {`), `sem CSS do cenário: ${r.id}`);
    for (const c of buildGround(r.id).colors()) assert.ok(PALETTE[c], `${r.id}: cor fora da paleta ${c}`);
    if (SCENES[r.id].band) {
      assert.ok(existsSync(`public/sprites/bg/faixa-${SCENES[r.id].band}.png`));
      for (const c of buildBand(SCENES[r.id].band).colors()) assert.ok(PALETTE[c]);
    }
  }
  for (const d of Object.values(DUNGEONS)) assert.ok(SCENES[d.region], `masmorra sem cenário: ${d.name}`);
  for (const k of ['ouro', 'patacas', 'minerio', 'fitas', 'folego', 'protecao', 'figurinha']) {
    assert.ok(ICON_GRIDS[k] && existsSync(`public/sprites/i/${k}.png`), `sem ícone: ${k}`);
    for (const c of buildIcon(k).colors()) assert.ok(PALETTE[c], `${k}: cor fora da paleta ${c}`);
  }
});

test('o Chefe da Semana sabe de que região é (para o cenário)', async () => {
  const { weeklyBoss } = await import('../src/game/events.js');
  const { REGIONS } = await import('../src/game/data.js');
  for (let w = 0; w < 8; w++) {
    const b = weeklyBoss(Date.UTC(2026, 11, 7) + w * 7 * 86400000);
    assert.ok(REGIONS.some(r => r.id === b.region), `${b.key}: região ${b.region}`);
  }
});

test('todo mapa da campanha tem pintura e as posições dos 10 estágios dentro da imagem', async () => {
  const { MAPS } = await import('../src/game/data.js');
  const { MAP_NODES, MAP_SIZE } = await import('../public/sprites/index.js');
  const { buildMap } = await import('../scripts/sprites/maps.mjs');
  for (const m of MAPS) {
    assert.ok(existsSync(`public/sprites/map/${m.id}.png`), `sem mapa: ${m.name}`);
    const nodes = MAP_NODES[m.id];
    assert.equal(nodes.length, m.to - m.from + 1);
    for (const [x, y] of nodes) assert.ok(x > 8 && x < MAP_SIZE[0] - 8 && y > 8 && y < MAP_SIZE[1] - 8);
    for (const c of buildMap(m.id)[1].colors()) assert.ok(PALETTE[c], `${m.name}: cor fora da paleta ${c}`);
  }
});
