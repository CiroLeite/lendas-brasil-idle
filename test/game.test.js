import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { createDb } from './d1-shim.js';
import { rollMany } from '../src/game/gacha.js';
import { simulate, buildParty, buildEnemies } from '../src/game/combat.js';
import { stageInfo, MAX_STAGE, heroStats } from '../src/game/data.js';
import { fullStats } from '../src/game/gear.js';

const ORIGIN = 'https://jogo.test';

async function enableMfa(api) {
  const { totpAt } = await import('../src/auth.js');
  const r = await api('POST', '/api/admin/mfa/setup');
  const code = await totpAt(r.body.secret, Math.floor(Date.now() / 30000));
  const v = await api('POST', '/api/admin/mfa/verify', { code });
  if (v.status !== 200) throw new Error('mfa: ' + JSON.stringify(v.body));
  return r.body.secret;
}

function client(env) {
  let cookie = '';
  return async function call(method, path, body, headers = {}) {
    const req = new Request(ORIGIN + path, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const res = await worker.fetch(req, env);
    const set = res.headers.get('Set-Cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json() };
  };
}

test('cadastro, login e estado inicial', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  let r = await api('POST', '/api/register', { username: 'tester', password: 'umaSenhaBoa9' });
  assert.equal(r.status, 201);
  r = await api('GET', '/api/state');
  assert.equal(r.status, 200);
  assert.equal(r.body.heroes.length, 3);
  assert.equal(r.body.patacas, 1500);
  // senha nunca volta para o cliente
  assert.ok(!JSON.stringify(r.body).includes('pass'));

  const other = client(env);
  r = await other('POST', '/api/login', { username: 'tester', password: 'errada123' });
  assert.equal(r.status, 401);
  r = await other('POST', '/api/login', { username: 'TESTER', password: 'umaSenhaBoa9' });
  assert.equal(r.status, 200);
  r = await other('POST', '/api/register', { username: 'tester', password: 'umaSenhaBoa9' });
  assert.equal(r.status, 409);
});

test('sem login não acessa nada', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  const r = await api('GET', '/api/state');
  assert.equal(r.status, 401);
});

test('bloqueia pedido de outro site (CSRF)', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'csrf', password: 'umaSenhaBoa9' });
  const r = await api('POST', '/api/summon', { banner: 'padrao', count: 1 }, { Origin: 'https://malvado.com' });
  assert.equal(r.status, 403);
});

test('luta, avanço e idle calculados no servidor', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'lutador', password: 'umaSenhaBoa9' });
  // não pode pular estágio
  let r = await api('POST', '/api/fight', { stage: 5 });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/fight', { stage: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.body.win, true, 'party inicial deve vencer o estágio 1');
  assert.equal(r.body.state.stageMax, 1);
  assert.ok(r.body.log.length > 0);
  // cooldown entre lutas
  r = await api('POST', '/api/fight', { stage: 2 });
  assert.equal(r.status, 429);

  // simula 20 horas fora: deve render só 12 h
  env.DB.raw.exec(`UPDATE players SET last_claim = last_claim - ${20 * 3600000}`);
  r = await api('GET', '/api/state');
  assert.equal(r.body.idle.minutes, 720);
  r = await api('POST', '/api/claim');
  assert.equal(r.status, 200);
  assert.ok(r.body.levelUps.length > 0, 'party deve subir de nível');
  r = await api('POST', '/api/claim');
  assert.equal(r.status, 400, 'não coleta duas vezes');
});

test('invocação cobra, respeita saldo e registra', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'invocador', password: 'umaSenhaBoa9' });
  let r = await api('POST', '/api/summon', { banner: 'novato', count: 10 });
  assert.equal(r.status, 200);
  assert.equal(r.body.results.length, 10);
  assert.ok(r.body.results.some(x => x.rarity >= 4), '10x garante 4★+');
  assert.equal(r.body.state.patacas, 1000);
  r = await api('POST', '/api/summon', { banner: 'padrao', count: 10 });
  assert.equal(r.body.state.patacas, 100);
  r = await api('POST', '/api/summon', { banner: 'padrao', count: 10 });
  assert.equal(r.status, 400);
  const logs = env.DB.raw.prepare('SELECT COUNT(*) c FROM summon_log').get();
  assert.equal(logs.c, 20);
  // party com herói que não tem
  r = await api('POST', '/api/party', { party: ['inexistente'] });
  assert.equal(r.status, 400);
});

test('pity: 5★ garantido até a 70ª', () => {
  const state = { pity5: 0, novato_pulls: 0, novato_got5: 0 };
  const res = rollMany(state, 'padrao', 70, () => 0.99); // azar máximo
  assert.equal(res[69].rarity, 5);
  assert.ok(res.slice(0, 69).every(r => r.rarity === 3));
});

test('novato: 5★ garantido até a 30ª', () => {
  const state = { pity5: 0, novato_pulls: 0, novato_got5: 0 };
  const res = rollMany(state, 'novato', 30, () => 0.99);
  assert.equal(res[29].rarity, 5);
});

test('combate é determinístico pela semente e termina', () => {
  const party = [{ hero_key: 'ze_gibao', level: 10 }, { hero_key: 'toinha', level: 10 }, { hero_key: 'benedita', level: 10 }, { hero_key: 'ventania', level: 10 }];
  for (const n of [1, 10, 20, 30]) {
    const a = simulate(buildParty(party), buildEnemies(stageInfo(n).enemies), 42);
    const b = simulate(buildParty(party), buildEnemies(stageInfo(n).enemies), 42);
    assert.deepEqual(a, b);
  }
});

test('curva de dificuldade: chefe final pede nível máximo com equipamento', () => {
  const gear = ['arma', 'armadura', 'acessorio'].map(slot => ({ kind: 'equip', slot, rarity: 3, level: 10, subs: [] }));
  const party = l => ['ze_gibao', 'toinha', 'benedita', 'tonho'].map(k => ({ hero_key: k, level: l, stats: fullStats(heroStats(k, l), gear) }));
  let wins = 0;
  for (let s = 1; s <= 20; s++) if (simulate(buildParty(party(30)), buildEnemies(stageInfo(30).enemies), s).win) wins++;
  assert.ok(wins >= 12, `equipada no nível 30 deveria vencer o estágio 30 (venceu ${wins}/20)`);
  const naked = ['ze_gibao', 'toinha', 'benedita', 'tonho'].map(k => ({ hero_key: k, level: 1 }));
  assert.equal(simulate(buildParty(naked), buildEnemies(stageInfo(30).enemies), 1).win, false);
});

test('tabela de poder recomendado está atualizada com o balanceamento', async () => {
  const { buildTable } = await import('../scripts/gen-power-table.mjs');
  const { POWER_TABLE } = await import('../src/game/power-table.js');
  assert.deepEqual(buildTable(), POWER_TABLE, 'rode: node scripts/gen-power-table.mjs');
});

test('estágio mostra poder recomendado e chance de vitória da party', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'poder', password: 'umaSenhaBoa9' });
  let r = await api('GET', '/api/stage?n=1');
  assert.ok(r.body.recPower > 0);
  assert.ok(r.body.winChance >= 0.5, 'party inicial deve ter boa chance no estágio 1');
  r = await api('GET', '/api/stage?n=30');
  assert.equal(r.body.winChance, 0);
  r = await api('GET', '/api/dungeon/check?id=gruta&floor=1');
  assert.ok(r.body.recPower > 0);
  r = await api('GET', '/api/state');
  assert.ok(r.body.heroes.every(h => h.power > 0));
});

test('ADM: só conta marcada usa as ferramentas, e tudo fica registrado', async () => {
  const env = { DB: createDb() };
  const adm = client(env);
  const outro = client(env);
  await adm('POST', '/api/register', { username: 'chefe', password: 'umaSenhaBoa9' });
  await outro('POST', '/api/register', { username: 'jogador', password: 'umaSenhaBoa9' });
  let r = await adm('POST', '/api/admin/grant', { username: 'chefe', gold: 1000 });
  assert.equal(r.status, 403, 'sem marca de ADM é recusado');
  r = await outro('GET', '/api/admin/players');
  assert.equal(r.status, 403);
  env.DB.raw.exec("UPDATE users SET is_admin = 1 WHERE username = 'chefe'");
  r = await adm('POST', '/api/admin/grant', { username: 'chefe', gold: 1000 });
  assert.equal(r.status, 403, 'ADM sem 2 etapas é recusado');
  assert.equal(r.body.code, 'mfa_required');
  await enableMfa(adm);
  r = await adm('POST', '/api/admin/grant', { username: 'chefe', gold: 1000, patacas: 500, minerio: 20 });
  assert.equal(r.status, 200);
  assert.equal(r.body.state.patacas, 2000);
  assert.equal(r.body.state.user.admin, true);
  r = await adm('POST', '/api/admin/grant', { username: 'chefe', gold: -5 });
  assert.equal(r.status, 400, 'não aceita negativo');
  r = await adm('POST', '/api/admin/hero-level', { username: 'jogador', hero: 'all', level: 99 });
  assert.equal(r.status, 400);
  r = await adm('POST', '/api/admin/hero-level', { username: 'jogador', hero: 'all', level: 25 });
  assert.equal(r.status, 200);
  r = await outro('GET', '/api/state');
  assert.ok(r.body.heroes.every(h => h.level === 25));
  assert.equal(r.body.user.admin, false);
  r = await outro('POST', '/api/admin/hero-level', { username: 'jogador', hero: 'all', level: 30 });
  assert.equal(r.status, 403, 'jogador comum não consegue se dar nível');
  r = await adm('GET', '/api/admin/players');
  assert.equal(r.body.players.length, 2);
  assert.equal(r.body.log.length, 2);
});

test('ADM: modo livre não gasta recursos e só funciona para ADM', async () => {
  const env = { DB: createDb() };
  const adm = client(env);
  await adm('POST', '/api/register', { username: 'livre', password: 'umaSenhaBoa9' });
  let r = await adm('POST', '/api/admin/free-mode', { on: true });
  assert.equal(r.status, 403, 'conta comum não liga');
  env.DB.raw.exec("UPDATE users SET free_mode = 1 WHERE username = 'livre'");
  r = await adm('GET', '/api/state');
  assert.equal(r.body.user.free, false, 'flag sozinha não vale sem ser ADM');
  env.DB.raw.exec("UPDATE users SET is_admin = 1 WHERE username = 'livre'");
  r = await adm('GET', '/api/state');
  assert.equal(r.body.user.free, false, 'modo livre exige 2 etapas em dia');
  await enableMfa(adm);
  r = await adm('POST', '/api/admin/free-mode', { on: true });
  assert.equal(r.body.state.user.free, true);
  env.DB.raw.exec('UPDATE players SET patacas = 0, gold = 0, minerio = 0, protecao = 0, energy = 0');
  r = await adm('POST', '/api/summon', { banner: 'padrao', count: 10 });
  assert.equal(r.status, 200);
  assert.equal(r.body.state.patacas, 0);
  const arma = r.body.state.items.find(i => i.slot === 'arma');
  for (let i = 0; i < 12; i++) {
    r = await adm('POST', '/api/refine', { itemId: arma.id, protect: true });
    assert.equal(r.status, 200);
  }
  assert.equal(r.body.state.gold, 0);
  assert.equal(r.body.state.protecao, 0);
  env.DB.raw.exec('UPDATE players SET stage_max = 5');
  r = await adm('POST', '/api/dungeon', { id: 'gruta', floor: 1, runs: 3 });
  assert.equal(r.status, 200, 'entra na masmorra sem fôlego');
  r = await adm('POST', '/api/admin/free-mode', { on: false });
  r = await adm('POST', '/api/summon', { banner: 'padrao', count: 1 });
  assert.equal(r.status, 400, 'desligado volta a cobrar');
});

test('código do painel ADM só é entregue para ADM', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'curioso', password: 'umaSenhaBoa9' });
  let res = await worker.fetch(new Request(ORIGIN + '/api/admin/ui.js'), env);
  assert.equal(res.status, 401, 'sem login');
  const cookie = (await worker.fetch(new Request(ORIGIN + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify({ username: 'curioso', password: 'umaSenhaBoa9' }) }), env)).headers.get('Set-Cookie').split(';')[0];
  res = await worker.fetch(new Request(ORIGIN + '/api/admin/ui.js', { headers: { Cookie: cookie } }), env);
  assert.equal(res.status, 403, 'jogador comum não recebe');
  env.DB.raw.exec("UPDATE users SET is_admin = 1 WHERE username = 'curioso'");
  res = await worker.fetch(new Request(ORIGIN + '/api/admin/ui.js', { headers: { Cookie: cookie } }), env);
  assert.equal(res.status, 403, 'ADM sem 2 etapas não recebe');
  const call = async (method, path, body) => {
    const rr = await worker.fetch(new Request(ORIGIN + path, { method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: rr.status, body: await rr.json() };
  };
  await enableMfa(call);
  res = await worker.fetch(new Request(ORIGIN + '/api/admin/ui.js', { headers: { Cookie: cookie } }), env);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /export function viewAdmin/);
  const { readFileSync } = await import('node:fs');
  assert.ok(!readFileSync(new URL('../public/app.js', import.meta.url), 'utf8').includes('/api/admin/grant'), 'app.js público não tem o painel');
});

test('todo herói tem kit completo, build válida e aparece em um time recomendado', async () => {
  const { HEROES } = await import('../src/game/data.js');
  const { KITS } = await import('../src/game/kits.js');
  const { COMPS } = await import('../src/game/comps.js');
  const { SETS, STICKERS, STATS } = await import('../src/game/gear.js');
  const { GUIDE } = await import('../src/game/guide.js');
  const count = { 3: 0, 4: 0, 5: 0 };
  for (const [k, h] of Object.entries(HEROES)) {
    if (!h.limited) count[h.rarity]++;
    const kit = KITS[k];
    assert.ok(kit, `kit de ${k}`);
    for (const part of ['basic', 's2', 'passive', 'ginga']) assert.ok(kit[part]?.name && kit[part]?.desc, `${k}.${part}`);
    assert.ok(kit.s2.fx.length && kit.ginga.fx.length, `efeitos de ${k}`);
    for (const s of kit.build.sets) assert.ok(SETS[s], `${k}: conjunto ${s}`);
    for (const s of kit.build.stickers) assert.ok(STICKERS[s], `${k}: figurinha ${s}`);
    for (const s of [...Object.values(kit.build.mains), ...kit.build.subs]) assert.ok(STATS[s], `${k}: atributo ${s}`);
    assert.ok(GUIDE.heroes[k].comps.length >= 1, `${k} sem time recomendado`);
  }
  assert.equal(count[5], 19);
  assert.equal(HEROES.ravenna.rarity, 5);
  assert.ok(HEROES.ravenna.limited);
  for (const [id, c] of Object.entries(COMPS)) {
    assert.equal(new Set(c.heroes).size, 4, id);
    for (const h of c.heroes) assert.ok(HEROES[h], `${id}: ${h}`);
  }
  assert.ok(!JSON.stringify(GUIDE).includes('"fx"'), 'efeitos internos não vão para o cliente');
});

test('líder e sinergias: primeiro herói lidera e combinações dão bônus', async () => {
  const { teamBonuses, applyTeam, leaderOf } = await import('../src/game/team.js');
  // Zé (Vaqueiro 3★) lidera: +12% defesa para todos; Vaqueiro + Rezadeira: +10% defesa; 3 do Sertão: +8% vida
  const t = teamBonuses(['ze_gibao', 'toinha', 'benedita', 'mc']);
  assert.equal(t.leader.key, 'ze_gibao');
  assert.deepEqual(t.synergies.sort(), ['batucada', 'frente', 'regiao3']); // Toinha + MC são músicos
  assert.equal(t.bonus[0].def_pct, 22);
  assert.equal(t.bonus[3].hp_pct, 0, 'MC é da Metrópole');
  assert.equal(t.bonus[1].hp_pct, 8);
  // 4★ lidera só a própria região
  assert.ok(leaderOf('nina').scope === 'metropole');
  const t2 = teamBonuses(['nina', 'mc', 'toinha']);
  assert.ok(t2.bonus[1].crit > 0 && t2.bonus[2].crit === 0);
  const s = applyTeam({ hp: 1000, atk: 100, def: 100, spd: 100, crit: 10, cdmg: 50 }, t.bonus[0]);
  assert.equal(s.def, 122);
});

test('Ravenna: 0,001% em sorteio próprio, fora do sorteio normal de 5★', async () => {
  const { LIMITED } = await import('../src/game/data.js');
  assert.equal(LIMITED.ravenna.rate, 0.00001);
  // r dentro da fatia limitada → Ravenna (zera o pity)
  let st = { pity5: 40, novato_pulls: 0, novato_got5: 0 };
  let seq = [0.000005];
  let res = rollMany(st, 'padrao', 1, () => seq.shift() ?? 0.5);
  assert.equal(res[0].hero_key, 'ravenna'); assert.equal(st.pity5, 0);
  // 5★ normal (incluindo o pity) nunca sorteia a Ravenna
  st = { pity5: 0, novato_pulls: 0, novato_got5: 0 };
  for (let i = 0; i < 2000; i++) {
    const r = rollMany(st, 'padrao', 1, () => (i % 2 ? 0.01 : 0.999))[0];
    assert.notEqual(r.hero_key, 'ravenna');
  }
});

test('táticas: validação, salvas por jogador e usadas na luta', async () => {
  const { createDb } = await import('./d1-shim.js');
  const env = { DB: createDb() };
  let cookie = '';
  const api = async (method, path, body) => {
    const res = await worker.fetch(new Request(ORIGIN + path, { method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const set = res.headers.get('Set-Cookie'); if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json() };
  };
  await api('POST', '/api/register', { username: 'tatica', password: 'umaSenhaBoa9' });
  let r = await api('GET', '/api/state');
  assert.deepEqual(r.body.tactics, { target: 'fraco', ginga: 'logo', back: [] });
  for (const bad of [{ target: 'x', ginga: 'logo', back: [] }, { target: 'forte', ginga: 'x', back: [] },
    { target: 'forte', ginga: 'logo', back: ['ze_gibao', 'toinha', 'benedita'] }, { target: 'forte', ginga: 'logo', back: ['mc'] }])
    assert.equal((await api('POST', '/api/tactics', bad)).status, 400);
  r = await api('POST', '/api/tactics', { target: 'chefe', ginga: 'esperta', back: ['benedita'] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.state.tactics, { target: 'chefe', ginga: 'esperta', back: ['benedita'] });
  r = await api('POST', '/api/fight', { stage: 1 });
  assert.equal(r.status, 200);
});

test('retaguarda: quem fica atrás apanha menos', () => {
  const party = back => ['ze_gibao', 'toinha', 'benedita', 'tonho'].map(k => ({ hero_key: k, level: 25, back: k === back }));
  const hitsOn = back => {
    let n = 0;
    for (let s = 1; s <= 30; s++) {
      const res = simulate(buildParty(party(back)), buildEnemies(stageInfo(28).enemies), s);
      for (const e of res.log) if (e.a.startsWith('e')) n += e.hits.filter(x => x.t === 'h2').length;
    }
    return n;
  };
  assert.ok(hitsOn('benedita') < hitsOn(null));
});
