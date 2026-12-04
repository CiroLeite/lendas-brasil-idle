import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { createDb } from './d1-shim.js';
import { towerEnemies, towerSeason, weeklyBoss, BOSS_TIERS } from '../src/game/events.js';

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
async function player(name) {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: name, password: 'umaSenhaBoa9' });
  return { env, api };
}

test('torre: patamares sobem sem fim e a temporada é mensal', () => {
  const hp = f => towerEnemies(f).reduce((s, e) => s + e.hp, 0);
  assert.ok(hp(80) > hp(40) && hp(40) > hp(5));
  assert.ok(towerEnemies(10)[0].boss);
  assert.equal(towerSeason(Date.UTC(2026, 11, 1, 2, 0)), '2026-11', 'ainda é 30/11 em Brasília');
  assert.equal(towerSeason(Date.UTC(2026, 11, 1, 3, 0)), '2026-12');
});

test('torre pela API: bloqueada antes do 30, um patamar por vez, paga na vitória', async () => {
  const { env, api } = await player('torre');
  let r = await api('POST', '/api/tower', { floor: 1 });
  assert.equal(r.status, 400);
  env.DB.raw.exec("UPDATE players SET stage_max = 30");
  env.DB.raw.exec("UPDATE heroes SET level = 30, stars = 6, awaken = 5");
  r = await api('POST', '/api/tower', { floor: 2 });
  assert.equal(r.status, 400, 'não pula patamar');
  r = await api('GET', '/api/tower');
  assert.equal(r.body.floor, 1);
  r = await api('POST', '/api/tower', { floor: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.body.win, true);
  assert.ok(r.body.reward.fitas > 0);
  r = await api('GET', '/api/tower');
  assert.equal(r.body.best, 1);
  for (const bad of ['1', 1.5, null]) assert.equal((await api('POST', '/api/tower', { floor: bad })).status, 400);
});

test('chefe da semana: 3 tentativas por dia, dano vira recorde e marcos pagam uma vez', async () => {
  const { env, api } = await player('chefe');
  env.DB.raw.exec("UPDATE players SET stage_max = 20");
  const b = weeklyBoss(Date.now());
  assert.ok(b.enemy.hp > 1e8);
  let r;
  for (let i = 0; i < 3; i++) {
    env.DB.raw.exec('UPDATE players SET last_fight = 0');
    r = await api('POST', '/api/boss');
    assert.equal(r.status, 200);
    assert.ok(r.body.damage > 0);
  }
  env.DB.raw.exec('UPDATE players SET last_fight = 0');
  assert.equal((await api('POST', '/api/boss')).status, 400, 'quarta tentativa no dia');
  const info = (await api('GET', '/api/boss')).body;
  assert.equal(info.triesLeft, 0);
  assert.equal(info.tiers.filter(t => t.got).length, BOSS_TIERS.filter(t => t.dmg <= info.best).length);
  const rk = (await api('GET', '/api/ranking?type=boss')).body;
  assert.equal(rk.top[0].name, 'chefe');
  assert.equal((await api('GET', '/api/ranking?type=x')).status, 400);
});
