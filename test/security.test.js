import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { createDb } from './d1-shim.js';
import { totpAt, verifyTotp, passwordProblem, base32Encode } from '../src/auth.js';

const ORIGIN = 'https://jogo.test';
function client(env, ip = '1.1.1.1') {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const res = await worker.fetch(new Request(ORIGIN + path, {
      method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie, 'CF-Connecting-IP': ip, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env);
    const set = res.headers.get('Set-Cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
  };
  call.cookie = () => cookie;
  return call;
}

test('cookie de sessão é __Host-, HttpOnly, Secure e SameSite=Strict', async () => {
  const env = { DB: createDb() };
  const r = await client(env)('POST', '/api/register', { username: 'cookie', password: 'umaSenhaBoa9' });
  const c = r.headers.get('Set-Cookie');
  assert.match(c, /^__Host-sid=[0-9a-f]{64};/);
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(c.includes(flag), flag);
  assert.ok(!/Domain=/i.test(c));
});

test('senhas fracas são recusadas', async () => {
  assert.ok(passwordProblem('12345678'));
  assert.ok(passwordProblem('aaaaaaaaa'));
  assert.ok(passwordProblem('meunome123', 'meunome'));
  assert.ok(passwordProblem('curta'));
  assert.equal(passwordProblem('Cacimba-de-pedra-7'), null);
  const r = await client({ DB: createDb() })('POST', '/api/register', { username: 'fraco', password: 'senha123' });
  assert.equal(r.status, 400);
});

test('senha nunca fica salva em texto puro', async () => {
  const env = { DB: createDb() };
  await client(env)('POST', '/api/register', { username: 'hash', password: 'umaSenhaBoa9' });
  const row = env.DB.raw.prepare('SELECT pass_hash, pass_salt FROM users').get();
  assert.ok(!JSON.stringify(row).includes('umaSenhaBoa9'));
  assert.match(row.pass_hash, /^[0-9a-f]{64}$/);
  const s = env.DB.raw.prepare('SELECT token_hash FROM sessions').get();
  assert.match(s.token_hash, /^[0-9a-f]{64}$/, 'sessão guardada só como hash');
});

test('nome duplicado ao mesmo tempo não quebra a conta', async () => {
  const env = { DB: createDb() };
  const [a, b] = await Promise.all([
    client(env, '2.2.2.2')('POST', '/api/register', { username: 'gemeo', password: 'umaSenhaBoa9' }),
    client(env, '3.3.3.3')('POST', '/api/register', { username: 'gemeo', password: 'umaSenhaBoa9' }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) c FROM players').get().c, 1);
});

test('erros de senha bloqueiam o atacante, mas não o dono em outro aparelho', async () => {
  const env = { DB: createDb() };
  await client(env, '9.9.9.9')('POST', '/api/register', { username: 'vitima', password: 'umaSenhaBoa9' });
  const atacante = client(env, '6.6.6.6');
  for (let i = 0; i < 8; i++) assert.equal((await atacante('POST', '/api/login', { username: 'vitima', password: 'chute' + i + 'xx' })).status, 401);
  assert.equal((await atacante('POST', '/api/login', { username: 'vitima', password: 'umaSenhaBoa9' })).status, 429, 'atacante bloqueado mesmo acertando');
  assert.equal((await client(env, '9.9.9.9')('POST', '/api/login', { username: 'vitima', password: 'umaSenhaBoa9' })).status, 200, 'dono entra');
  const keys = env.DB.raw.prepare('SELECT key FROM rate_limits').all().map(r => r.key).join(' ');
  assert.ok(!keys.includes('6.6.6.6'), 'IP não fica guardado em texto');
});

test('pedido de outro site é bloqueado (CSRF)', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'csrf2', password: 'umaSenhaBoa9' });
  assert.equal((await api('POST', '/api/claim', {}, { 'Sec-Fetch-Site': 'cross-site', Origin: '' })).status, 403);
  assert.equal((await api('POST', '/api/claim', {}, { Origin: 'https://malvado.com' })).status, 403);
  assert.equal((await api('POST', '/api/claim', {}, { 'Content-Type': 'text/plain' })).status, 415);
});

test('cabeçalhos de segurança e métodos', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  const r = await api('GET', '/api/catalog');
  for (const h of ['Strict-Transport-Security', 'X-Frame-Options', 'Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy'])
    assert.ok(r.headers.get(h), h);
  assert.equal((await api('PUT', '/api/state')).status, 405);
  assert.equal((await api('GET', '/api/__proto__')).status, 404);
  assert.equal((await api('GET', '/api/constructor')).status, 404);
});

test('sair de todos os aparelhos derruba todas as sessões', async () => {
  const env = { DB: createDb() };
  const a = client(env);
  await a('POST', '/api/register', { username: 'multi', password: 'umaSenhaBoa9' });
  const b = client(env);
  await b('POST', '/api/login', { username: 'multi', password: 'umaSenhaBoa9' });
  assert.equal((await a('POST', '/api/logout-all', {})).status, 200);
  assert.equal((await b('GET', '/api/state')).status, 401);
});

test('2 etapas: código errado, reaproveitado e tentativas demais são recusados', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'admx', password: 'umaSenhaBoa9' });
  assert.equal((await api('POST', '/api/admin/mfa/setup')).status, 403, 'não-ADM não configura');
  env.DB.raw.exec("UPDATE users SET is_admin = 1");
  const { secret } = (await api('POST', '/api/admin/mfa/setup')).body;
  assert.equal((await api('POST', '/api/admin/mfa/verify', { code: '000000' })).status, 400);
  const code = await totpAt(secret, Math.floor(Date.now() / 30000));
  assert.equal((await api('POST', '/api/admin/mfa/verify', { code })).status, 200);
  assert.equal((await api('POST', '/api/admin/mfa/verify', { code })).status, 400, 'mesmo código não vale duas vezes');
  assert.equal((await api('POST', '/api/admin/mfa/setup')).status, 400, 'não dá para trocar o segredo pela tela');
  assert.equal((await api('GET', '/api/admin/players')).status, 200);
  // outra sessão do mesmo ADM precisa confirmar o código de novo
  const outra = client(env);
  await outra('POST', '/api/login', { username: 'admx', password: 'umaSenhaBoa9' });
  assert.equal((await outra('GET', '/api/admin/players')).status, 403);
  for (let i = 0; i < 6; i++) await outra('POST', '/api/admin/mfa/verify', { code: '111111' });
  assert.equal((await outra('POST', '/api/admin/mfa/verify', { code: '222222' })).status, 429);
});

test('TOTP bate com o vetor oficial da RFC 6238', async () => {
  const secret = base32Encode(new TextEncoder().encode('12345678901234567890'));
  assert.equal(await totpAt(secret, Math.floor(59 / 30)), '287082');
  assert.equal(await totpAt(secret, Math.floor(1111111109 / 30)), '081804');
  assert.equal(await verifyTotp(secret, '081804', 0, 1111111109 * 1000), Math.floor(1111111109 / 30));
});

test('abrir a tela de configuração de novo mantém a mesma chave', async () => {
  const env = { DB: createDb() };
  const api = client(env);
  await api('POST', '/api/register', { username: 'mesmachave', password: 'umaSenhaBoa9' });
  env.DB.raw.exec('UPDATE users SET is_admin = 1');
  const a = (await api('POST', '/api/admin/mfa/setup')).body.secret;
  const b = (await api('POST', '/api/admin/mfa/setup')).body.secret;
  assert.equal(a, b);
  // relógio do celular 50 s atrasado ainda funciona
  const code = await totpAt(a, Math.floor((Date.now() - 50000) / 30000));
  assert.equal((await api('POST', '/api/admin/mfa/verify', { code })).status, 200);
});

test('pausa temporária das 2 etapas vale só para a conta do dono e acaba sozinha', async () => {
  const { MFA_PAUSED_UNTIL, mfaPaused } = await import('../src/auth.js');
  assert.ok(!mfaPaused(MFA_PAUSED_UNTIL), 'acaba no prazo');
  assert.ok(MFA_PAUSED_UNTIL - Date.parse('2026-12-04T00:00:00Z') < 5 * 86400000, 'pausa curta');
  const env = { DB: createDb() };
  const dono = client(env), outro = client(env, '2.2.2.2');
  await dono('POST', '/api/register', { username: 'cirok4', password: 'umaSenhaBoa9' });
  await outro('POST', '/api/register', { username: 'outroadm', password: 'umaSenhaBoa9' });
  env.DB.raw.exec('UPDATE users SET is_admin = 1');
  const pausado = mfaPaused();
  assert.equal((await dono('GET', '/api/admin/players')).status, pausado ? 200 : 403);
  assert.equal((await outro('GET', '/api/admin/players')).status, 403, 'outro ADM continua precisando do código');
});

test('migração 0013 dá todos os heróis à conta do dono e a mais ninguém', async () => {
  const { readFileSync } = await import('node:fs');
  const { HEROES } = await import('../src/game/data.js');
  const env = { DB: createDb() };
  await client(env)('POST', '/api/register', { username: 'cirok4', password: 'umaSenhaBoa9' });
  await client(env, '3.3.3.3')('POST', '/api/register', { username: 'qualquer', password: 'umaSenhaBoa9' });
  env.DB.raw.exec(readFileSync('migrations/0013_owner_all_heroes.sql', 'utf8'));
  const n = u => env.DB.raw.prepare('SELECT COUNT(*) AS n FROM heroes h JOIN users x ON x.id = h.user_id WHERE x.username = ?').get(u).n;
  assert.equal(n('cirok4'), 66, 'os 66 heróis que existiam em 04/12');
  env.DB.raw.exec(readFileSync('migrations/0016_owner_berranteiro.sql', 'utf8'));
  assert.equal(n('cirok4'), Object.keys(HEROES).length, 'a 0016 completa com o Berranteiro (expansão do Pantanal)');
  assert.ok(n('qualquer') < 10);
});

test('pausa das 2 etapas está desligada e a migração 0014 otimiza só a conta do dono', async () => {
  const { mfaPaused } = await import('../src/auth.js');
  assert.equal(mfaPaused(), false);
  const { readFileSync } = await import('node:fs');
  const env = { DB: createDb() };
  const dono = client(env);
  await dono('POST', '/api/register', { username: 'cirok4', password: 'umaSenhaBoa9' });
  await client(env, '4.4.4.4')('POST', '/api/register', { username: 'alguem', password: 'umaSenhaBoa9' });
  env.DB.raw.exec(readFileSync('migrations/0013_owner_all_heroes.sql', 'utf8'));
  env.DB.raw.exec(readFileSync('migrations/0014_owner_optimize.sql', 'utf8'));
  env.DB.raw.exec('UPDATE users SET is_admin = 1 WHERE username = \'cirok4\'');
  assert.equal((await dono('GET', '/api/admin/players')).status, 403, 'ADM volta a precisar do código');
  const st = (await dono('GET', '/api/state')).body;
  assert.equal(st.party[0], 'ravenna');
  assert.ok(st.heroes.every(h => h.level === 45 && h.stars === 6 && h.awaken === 5));
  assert.equal(st.items.filter(i => i.hero === st.party[0]).length, 9);
  const outro = env.DB.raw.prepare("SELECT COUNT(*) AS n FROM items i JOIN users u ON u.id = i.user_id WHERE u.username = 'alguem'").get().n;
  assert.equal(outro, 0);
});

test('migração 0015 completa o progresso só da conta do dono, sem pagar duas vezes', async () => {
  const { readFileSync } = await import('node:fs');
  const env = { DB: createDb() };
  const dono = client(env);
  await dono('POST', '/api/register', { username: 'cirok4', password: 'umaSenhaBoa9' });
  await client(env, '5.5.5.5')('POST', '/api/register', { username: 'zezinho', password: 'umaSenhaBoa9' });
  const before = (await dono('GET', '/api/state')).body;
  const sql = readFileSync('migrations/0015_owner_complete.sql', 'utf8');
  env.DB.raw.exec(sql);
  const after = (await dono('GET', '/api/state')).body;
  assert.equal(after.stageMax, 70);
  assert.ok(after.patacas > before.patacas + 3000, 'pagou as primeiras vitórias');
  env.DB.raw.exec(sql); // rodar de novo não paga de novo
  const again = (await dono('GET', '/api/state')).body;
  assert.equal(again.patacas, after.patacas);
  const z = env.DB.raw.prepare("SELECT stage_max FROM players p JOIN users u ON u.id = p.user_id WHERE u.username = 'zezinho'").get();
  assert.equal(z.stage_max, 0);
});
