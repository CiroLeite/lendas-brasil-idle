import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { createDb } from './d1-shim.js';
import { rollPatua, upgradePatua, fullStats, refineChance, currentEnergy, ENERGY_MAX } from '../src/game/gear.js';

const ORIGIN = 'https://jogo.test';
function client(env) {
  let cookie = '';
  return async function call(method, path, body) {
    const res = await worker.fetch(new Request(ORIGIN + path, {
      method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env);
    const set = res.headers.get('Set-Cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json() };
  };
}
async function newPlayer(name = 'gear') {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: name, password: 'umaSenhaBoa9' });
  return { env, api };
}

test('conta nova ganha equipamento inicial uma vez só', async () => {
  const { api } = await newPlayer();
  let r = await api('GET', '/api/state');
  assert.equal(r.body.items.length, 3);
  assert.equal(r.body.minerio, 10);
  r = await api('GET', '/api/state');
  assert.equal(r.body.items.length, 3);
});

test('equipar muda atributos e troca o item do mesmo encaixe', async () => {
  const { api } = await newPlayer();
  let r = await api('GET', '/api/state');
  const arma = r.body.items.find(i => i.slot === 'arma');
  assert.equal(arma.hero, 'ze_gibao', 'kit inicial vem vestido no Zé');
  r = await api('POST', '/api/equip', { itemId: arma.id, hero: null });
  const before = r.body.state.heroes.find(h => h.key === 'ze_gibao').stats.atk;
  r = await api('POST', '/api/equip', { itemId: arma.id, hero: 'ze_gibao' });
  assert.equal(r.status, 200);
  const after = r.body.state.heroes.find(h => h.key === 'ze_gibao').stats.atk;
  assert.ok(after > before);
  // o mesmo item em outro herói sai do primeiro
  r = await api('POST', '/api/equip', { itemId: arma.id, hero: 'toinha' });
  assert.equal(r.body.state.items.find(i => i.id === arma.id).hero, 'toinha');
  r = await api('POST', '/api/equip', { itemId: 99999, hero: 'toinha' });
  assert.equal(r.status, 404);
});

test('refino: +1 a +10 sempre dá certo e cobra ouro e minério', async () => {
  const { env, api } = await newPlayer();
  env.DB.raw.exec('UPDATE players SET gold = 1000000, minerio = 1000');
  let r = await api('GET', '/api/state');
  const arma = r.body.items.find(i => i.slot === 'arma');
  for (let i = 1; i <= 10; i++) {
    r = await api('POST', '/api/refine', { itemId: arma.id });
    assert.equal(r.body.success, true);
    assert.equal(r.body.after, i);
  }
  assert.ok(r.body.state.gold < 1000000 && r.body.state.minerio < 1000);
  // com pedra de proteção, falhar não perde nível
  env.DB.raw.exec('UPDATE players SET protecao = 50');
  for (let i = 0; i < 15; i++) {
    r = await api('POST', '/api/refine', { itemId: arma.id, protect: true });
    if (!r.body.success) assert.equal(r.body.after, r.body.before);
  }
  r = await api('POST', '/api/refine', { itemId: arma.id, protect: true });
});

test('masmorra: bloqueada no começo, depois gasta fôlego e dá patuás', async () => {
  const { env, api } = await newPlayer();
  let r = await api('POST', '/api/dungeon', { id: 'gruta', floor: 1 });
  assert.equal(r.status, 400);
  env.DB.raw.exec("UPDATE players SET stage_max = 5");
  env.DB.raw.exec("UPDATE heroes SET level = 12");
  r = await api('POST', '/api/dungeon', { id: 'gruta', floor: 2 });
  assert.equal(r.status, 400, 'andar 2 bloqueado antes do 1');
  r = await api('POST', '/api/dungeon', { id: 'gruta', floor: 1, runs: 3 });
  assert.equal(r.status, 200);
  assert.ok(r.body.results.length >= 1);
  assert.equal(r.body.state.energy, ENERGY_MAX - 6 * r.body.results.length);
  if (r.body.win) {
    const patuas = r.body.state.items.filter(i => i.kind === 'patua');
    assert.equal(patuas.length, r.body.results.filter(Boolean).length);
    assert.equal(r.body.state.dungeonMax.gruta, 1);
  }
});

test('patuá: sobe até +12 e ganha atributos a cada +3', () => {
  let it = rollPatua('facao', 1, () => 0.5);
  assert.equal(it.subs.length, 0);
  for (let i = 0; i < 12; i++) it = upgradePatua(it, () => 0.3).item;
  assert.equal(it.level, 12);
  assert.equal(it.subs.length, 4);
});

test('conjunto de 2 peças ativa bônus', () => {
  const base = { hp: 1000, atk: 100, def: 50, spd: 100 };
  const p = s => ({ kind: 'patua', slot: s, set_key: 'facao', rarity: 1, level: 0, main: 'hp', subs: [] });
  const one = fullStats(base, [p('1')]);
  const two = fullStats(base, [p('1'), p('3')]);
  assert.deepEqual(two.sets, ['facao']);
  assert.ok(two.atk > one.atk);
});

test('figurinha: colar no álbum e encaixar no equipamento', async () => {
  const { env, api } = await newPlayer();
  await api('GET', '/api/state');
  env.DB.raw.exec("INSERT INTO stickers (user_id, sticker_key, count) VALUES (1, 'cascavel', 2)");
  let r = await api('POST', '/api/sticker/album', { key: 'cascavel' });
  assert.equal(r.status, 200);
  assert.equal(r.body.state.album.pasted, 1);
  r = await api('POST', '/api/sticker/album', { key: 'cascavel' });
  assert.equal(r.status, 400, 'não cola duas vezes');
  const arma = r.body.state ? null : (await api('GET', '/api/state')).body.items.find(i => i.slot === 'arma');
  r = await api('POST', '/api/sticker/socket', { key: 'cascavel', itemId: arma.id });
  assert.equal(r.status, 200);
  assert.equal(r.body.state.items.find(i => i.id === arma.id).sticker, 'cascavel');
  r = await api('POST', '/api/sticker/socket', { key: 'cascavel', itemId: arma.id });
  assert.equal(r.status, 400, 'acabaram as cópias');
});

test('vender item dá ouro e remove', async () => {
  const { api } = await newPlayer();
  let r = await api('GET', '/api/state');
  const id = r.body.items[0].id;
  r = await api('POST', '/api/item/sell', { ids: [id] });
  assert.ok(r.body.gold > 0);
  assert.equal(r.body.state.items.length, 2);
});

test('chances de refino e fôlego', () => {
  assert.equal(refineChance(10), 1);
  assert.equal(refineChance(20), 0.1);
  const e = currentEnergy({ energy: 10, energy_at: 0 }, 5 * 60 * 1000 * 3 + 100);
  assert.equal(e.energy, 13);
});
