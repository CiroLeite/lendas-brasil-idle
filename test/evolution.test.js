import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { createDb } from './d1-shim.js';
import { simulate, buildParty, buildEnemies } from '../src/game/combat.js';
import { stageInfo } from '../src/game/data.js';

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
async function newPlayer(name = 'evo') {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: name, password: 'umaSenhaBoa9' });
  return { env, api };
}
const zeOf = r => (r.body.state || r.body).heroes.find(h => h.key === 'ze_gibao');

test('evoluir: exige nível máximo, cobra Fitas e ouro, sobe estrela e nível máximo', async () => {
  const { env, api } = await newPlayer();
  let r = await api('GET', '/api/state');
  let ze = zeOf(r);
  assert.equal(ze.stars, 3); assert.equal(ze.maxLevel, 30);
  assert.deepEqual([ze.progress.evolve.fitas, ze.progress.evolve.gold], [60, 100000]);

  env.DB.raw.exec('UPDATE players SET gold = 200000, fitas = 100');
  r = await api('POST', '/api/hero/evolve', { hero: 'ze_gibao' });
  assert.equal(r.status, 400, 'sem nível máximo não evolui');

  env.DB.raw.exec("UPDATE heroes SET level = 30 WHERE hero_key = 'ze_gibao'");
  const before = zeOf(await api('GET', '/api/state')).base.atk;
  r = await api('POST', '/api/hero/evolve', { hero: 'ze_gibao' });
  assert.equal(r.status, 200);
  ze = zeOf(r);
  assert.equal(ze.stars, 4); assert.equal(ze.maxLevel, 35); assert.equal(ze.level, 30, 'nível não se perde');
  assert.ok(ze.base.atk > before);
  assert.equal(r.body.state.fitas, 40); assert.equal(r.body.state.gold, 100000);

  // 4★ → 5★ custa 200 Fitas: sem saldo, recusa e não muda nada
  env.DB.raw.exec("UPDATE heroes SET level = 35 WHERE hero_key = 'ze_gibao'");
  r = await api('POST', '/api/hero/evolve', { hero: 'ze_gibao' });
  assert.equal(r.status, 400);
  assert.equal(zeOf(await api('GET', '/api/state')).stars, 4);

  // não dá para evoluir herói que não tem
  r = await api('POST', '/api/hero/evolve', { hero: 'mc' });
  assert.equal(r.status, 400);
});

test('Ascensão (7★) só depois do estágio 70; para no 7★; expansão só com herói ascendido', async () => {
  const { env, api } = await newPlayer();
  env.DB.raw.exec("UPDATE heroes SET stars = 6, level = 45 WHERE hero_key = 'ze_gibao'");
  env.DB.raw.exec('UPDATE players SET gold = 99999999, fitas = 9999, stage_max = 70, farm_stage = 70');
  let ze = zeOf(await api('GET', '/api/state'));
  assert.equal(ze.progress.evolve.ascend, true); assert.equal(ze.progress.evolve.fitas, 1500);
  let r = await api('POST', '/api/fight', { stage: 71 });
  assert.equal(r.status, 400, 'expansão fechada sem herói ascendido');
  env.DB.raw.exec('UPDATE players SET stage_max = 69');
  r = await api('POST', '/api/hero/evolve', { hero: 'ze_gibao' });
  assert.equal(r.status, 400, 'Ascensão exige o estágio 70');
  env.DB.raw.exec('UPDATE players SET stage_max = 70');
  r = await api('POST', '/api/hero/evolve', { hero: 'ze_gibao' });
  assert.equal(r.status, 200);
  assert.equal(r.body.stars, 7); assert.equal(r.body.state.ascended, true);
  assert.equal(r.body.state.fitas, 9999 - 1500); assert.equal(r.body.state.gold, 99999999 - 15000000);
  ze = zeOf(r);
  assert.equal(ze.maxLevel, 50); assert.equal(ze.progress.evolve, null);
  env.DB.raw.exec("UPDATE heroes SET level = 50 WHERE hero_key = 'ze_gibao'");
  r = await api('POST', '/api/hero/evolve', { hero: 'ze_gibao' });
  assert.equal(r.status, 400, 'não passa do 7★');
  env.DB.raw.exec('UPDATE players SET last_fight = 0');
  r = await api('POST', '/api/fight', { stage: 71 });
  assert.equal(r.status, 200, 'com herói ascendido a expansão abre');
});

test('despertar gasta cópia e ouro; liberar cópias dá Fitas', async () => {
  const { env, api } = await newPlayer();
  let r = await api('POST', '/api/hero/awaken', { hero: 'ze_gibao' });
  assert.equal(r.status, 400, 'sem cópia não desperta');
  env.DB.raw.exec("UPDATE heroes SET dupes = 3 WHERE hero_key = 'ze_gibao'");
  env.DB.raw.exec('UPDATE players SET gold = 30000');
  const atk0 = zeOf(await api('GET', '/api/state')).base.atk;
  r = await api('POST', '/api/hero/awaken', { hero: 'ze_gibao' });
  assert.equal(r.status, 200);
  let ze = zeOf(r);
  assert.equal(ze.awaken, 1); assert.equal(ze.dupes, 2); assert.equal(r.body.state.gold, 10000);
  assert.ok(ze.base.atk > atk0);
  r = await api('POST', '/api/hero/awaken', { hero: 'ze_gibao' });
  assert.equal(r.status, 400, 'segundo nível custa 40 mil');

  r = await api('POST', '/api/hero/release', { hero: 'ze_gibao', count: 3 });
  assert.equal(r.status, 400, 'não libera mais do que tem');
  r = await api('POST', '/api/hero/release', { hero: 'ze_gibao', count: 2 });
  assert.equal(r.status, 200);
  assert.equal(r.body.fitas, 10);
  assert.equal(zeOf(r).dupes, 0);
  for (const bad of [0, -1, 1.5, '2']) assert.equal((await api('POST', '/api/hero/release', { hero: 'ze_gibao', count: bad })).status, 400);
});

test('despertar 5 começa com Ginga e o idle rende Fitas', async () => {
  const party = a => ['ze_gibao', 'toinha', 'benedita', 'tonho'].map(k => ({ hero_key: k, level: 20, awaken: a }));
  const u = buildParty(party(5));
  assert.equal(u[0].ginga, 50);
  assert.equal(buildParty(party(0))[0].ginga, 0);
  assert.ok(stageInfo(30).rate.fitas > stageInfo(1).rate.fitas);
  const res = simulate(buildParty(party(5)), buildEnemies(stageInfo(5).enemies), 42);
  assert.ok(res.log.length > 0);
});
