import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeFestas, festaIdleBonus, nextFesta, CULTURE, FESTAS } from '../src/game/culture.js';
import { idleRate } from '../src/game/player.js';
import { rollMany } from '../src/game/gacha.js';
import { HEROES, REGIONS } from '../src/game/data.js';

const brt = (y, m, d, h = 12) => Date.UTC(y, m - 1, d, h + 3);

test('calendário: festas fixas, móveis e que viram o ano', () => {
  assert.deepEqual(activeFestas(brt(2026, 12, 4)).map(f => f.id), ['santa_barbara']);
  // Páscoa 2027 = 28/03 → Carnaval de 06/02 a 11/02
  assert.ok(activeFestas(brt(2027, 2, 9)).some(f => f.id === 'carnaval'));
  assert.ok(!activeFestas(brt(2027, 2, 13)).some(f => f.id === 'carnaval'));
  assert.ok(activeFestas(brt(2027, 1, 3)).some(f => f.id === 'reis'), 'Folia de Reis atravessa o ano');
  assert.equal(nextFesta(brt(2026, 12, 7)).id, 'reis');
});

test('festa dá bônus de idle só na região dela; nacional vale em todas', () => {
  assert.equal(festaIdleBonus('sertao', brt(2026, 12, 4)), 0.5);
  assert.equal(festaIdleBonus('pampa', brt(2026, 12, 4)), 0);
  assert.equal(festaIdleBonus('pampa', brt(2026, 8, 22)), 0.3);
  const p = { stage_max: 10, farm_stage: 10 };
  assert.ok(idleRate(p, brt(2026, 12, 4)).gold > idleRate(p, brt(2026, 12, 10)).gold);
});

test('heróis em destaque saem mais, mas só dentro da raridade deles', () => {
  const featured = ['iansa'];
  let iansa = 0;
  const st = { pity5: 0, novato_pulls: 0, novato_got5: 0 };
  let a = 12345; const rand = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
  for (let n = 0; n < 300; n++) for (const r of rollMany(st, 'padrao', 10, rand, featured)) { if (r.hero_key === 'iansa') iansa++; assert.equal(HEROES[r.hero_key].rarity, r.rarity); }
  assert.ok(iansa > 0);
});

test('toda região tem cultura completa e toda festa tem heróis válidos', () => {
  for (const r of REGIONS) {
    const c = CULTURE[r.id];
    for (const k of ['states', 'intro', 'places', 'festas', 'comidas', 'musica', 'danca', 'artes', 'fala']) assert.ok(c[k] && c[k].length, `${r.id}.${k}`);
  }
  for (const f of FESTAS) {
    for (const k of f.featured) assert.ok(HEROES[k], `${f.id}: ${k}`);
    const [a, b] = f.when(2027);
    assert.ok(a <= b, f.id);
  }
});
