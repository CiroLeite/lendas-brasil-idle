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
