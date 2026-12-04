import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { createDb } from './d1-shim.js';
import { dayKey, weekKey, freshRoutine, nextResets, track, claimRoutine } from '../src/game/routine.js';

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

test('dia vira à meia-noite de Brasília e a semana na segunda', () => {
  const t = Date.UTC(2026, 11, 4, 2, 59); // 23:59 de quinta (3/12) em Brasília
  assert.equal(dayKey(t), '2026-12-03');
  assert.equal(dayKey(t + 60000), '2026-12-04');
  const mon = Date.UTC(2026, 11, 7, 3, 0); // segunda 00:00 em Brasília
  assert.equal(weekKey(mon), weekKey(mon - 60000) + 1);
  assert.equal(nextResets(t).day, t + 60000);
  assert.equal(nextResets(mon - 60000).week, mon);
});

test('missões contam, pagam uma vez e zeram no dia seguinte', () => {
  const now = Date.UTC(2026, 11, 4, 15, 0);
  const p = { routine: {}, patacas: 0, gold: 0, fitas: 0, minerio: 0, protecao: 0 };
  track(p, 'claim', 1, now);
  assert.throws(() => claimRoutine(p, 'daily', 'claim', now, 10), /não concluída/);
  track(p, 'claim', 1, now);
  const paid = claimRoutine(p, 'daily', 'claim', now, 10);
  assert.deepEqual(paid, { patacas: 10, gold: 600 });
  assert.equal(p.patacas, 10);
  assert.throws(() => claimRoutine(p, 'daily', 'claim', now, 10), /já recebida/);
  assert.throws(() => claimRoutine(p, 'dailyAll', undefined, now, 10), /todas/);
  assert.throws(() => claimRoutine(p, 'daily', '__proto__', now, 10), /inválida/);
  const tomorrow = now + 86400000;
  assert.equal(freshRoutine(p.routine, tomorrow).d.claim, undefined);
  assert.equal(freshRoutine(p.routine, tomorrow).w.claim, 2, 'semana continua');
});

test('presente de login: um por dia, ciclo de 7, pela API', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'rotina', password: 'umaSenhaBoa9' });
  let r = await api('GET', '/api/state');
  assert.equal(r.body.routine.login.available, true);
  assert.equal(r.body.routine.daily.length, 5);
  const f0 = r.body.fitas;
  r = await api('POST', '/api/routine/claim', { kind: 'login' });
  assert.equal(r.status, 200);
  assert.ok(r.body.paid.gold > 0, 'dia 1: ouro');
  r = await api('POST', '/api/routine/claim', { kind: 'login' });
  assert.equal(r.status, 400, 'segundo presente no mesmo dia');
  // pula para o dia seguinte mexendo só no registro
  env.DB.raw.exec(`UPDATE players SET routine = json_set(routine, '$.login.last', '2000-01-01')`);
  r = await api('POST', '/api/routine/claim', { kind: 'login' });
  assert.equal(r.body.paid.fitas, 10);
  assert.equal(r.body.state.fitas, f0 + 10);
  for (const bad of [{ kind: 'x' }, { kind: 'daily', id: 5 }, { kind: 'weekly', id: 'nada' }])
    assert.equal((await api('POST', '/api/routine/claim', bad)).status, 400);
});

test('vencer na campanha conta para as missões', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'rotina2', password: 'umaSenhaBoa9' });
  let r = await api('POST', '/api/fight', { stage: 1 });
  assert.equal(r.body.win, true);
  const m = r.body.state.routine.daily.find(x => x.id === 'fight');
  assert.equal(m.have, 1);
  assert.equal(r.body.state.routine.weekly.find(x => x.id === 'fight').have, 1);
});

test('tutorial só avança e valida o passo', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'tuto', password: 'umaSenhaBoa9' });
  assert.equal((await api('GET', '/api/state')).body.tutorial, 0);
  assert.equal((await api('POST', '/api/tutorial', { step: 3 })).status, 200);
  await api('POST', '/api/tutorial', { step: 1 });
  assert.equal((await api('GET', '/api/state')).body.tutorial, 3, 'não volta');
  for (const bad of [0, 99, '2', 1.5]) assert.equal((await api('POST', '/api/tutorial', { step: bad })).status, 400);
});
