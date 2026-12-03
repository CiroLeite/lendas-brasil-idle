// Lendas do Brasil Idle — servidor (Cloudflare Worker).
// Regra de ouro: toda decisão de jogo acontece aqui. O navegador só pede e mostra.
import {
  hashPassword, randomHex, safeEqual, createSession, sessionCookie, getSessionUser, rateLimit, sha256Hex, readCookie,
} from './auth.js';
import {
  HEROES, CLASSES, ELEMENTS, MAPS, MAX_STAGE, RATES, PITY_5, NOVATO_LIMIT, NOVATO_COST, SUMMON_COST, SUMMON10_COST,
  STARTING_PATACAS, STARTER_HEROES, OFFLINE_CAP_MS, stageInfo,
} from './game/data.js';
import { simulate, buildParty, buildEnemies } from './game/combat.js';
import { rollMany } from './game/gacha.js';
import { pendingIdle, applyXp, publicHero, partyPower } from './game/player.js';

const MAX_BODY = 4096;
const FIGHT_COOLDOWN_MS = 2500;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

async function readBody(request) {
  const ct = request.headers.get('Content-Type') || '';
  if (!ct.startsWith('application/json')) throw new HttpError(415, 'Envie JSON.');
  const text = await request.text();
  if (text.length > MAX_BODY) throw new HttpError(413, 'Pedido grande demais.');
  try { return text ? JSON.parse(text) : {}; } catch { throw new HttpError(400, 'JSON inválido.'); }
}

// Bloqueia pedidos vindos de outros sites (CSRF), além do cookie SameSite=Strict.
function checkOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return; // navegadores sempre mandam em POST; clientes sem Origin não têm cookie de outro site
  if (origin !== new URL(request.url).origin) throw new HttpError(403, 'Origem não permitida.');
}

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || 'local';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
    }
    try {
      if (request.method === 'POST') checkOrigin(request);
      const route = `${request.method} ${url.pathname}`;
      const handler = ROUTES[route];
      if (!handler) throw new HttpError(404, 'Rota não encontrada.');
      return await handler(request, env, url);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: 'Erro interno. Tente de novo.' }, 500);
    }
  },
};

async function requireUser(request, env) {
  const user = await getSessionUser(env.DB, request);
  if (!user) throw new HttpError(401, 'Faça login.');
  return user;
}

async function loadPlayer(db, userId) {
  const p = await db.prepare('SELECT * FROM players WHERE user_id = ?').bind(userId).first();
  if (!p) throw new HttpError(404, 'Jogador não encontrado.');
  p.party = JSON.parse(p.party);
  const { results } = await db.prepare('SELECT * FROM heroes WHERE user_id = ? ORDER BY created_at').bind(userId).all();
  return { p, heroes: results };
}

// Aplica a coleta do idle dentro de uma lista de comandos (batch atômico).
function idleStatements(db, p, heroes, now) {
  const idle = pendingIdle(p, now);
  const stmts = [];
  const levelUps = [];
  if (idle.minutes > 0) {
    for (const key of p.party) {
      const h = heroes.find(x => x.hero_key === key);
      if (!h) continue;
      const r = applyXp(h, idle.xp);
      if (r.gained) levelUps.push({ key, level: r.level });
      h.level = r.level; h.xp = r.xp;
      stmts.push(db.prepare(
        'UPDATE heroes SET level = ?, xp = ? WHERE user_id = ? AND hero_key = ? AND (SELECT version FROM players WHERE user_id = ?) = ?'
      ).bind(r.level, r.xp, p.user_id, key, p.user_id, p.version));
    }
    p.gold += idle.gold;
  }
  p.last_claim = idle.newLastClaim;
  return { idle, stmts, levelUps };
}

// Salva o jogador só se ninguém mexeu nele no meio do caminho (trava otimista).
async function commit(db, p, stmts) {
  const upd = db.prepare(
    `UPDATE players SET gold = ?, patacas = ?, stage_max = ?, farm_stage = ?, last_claim = ?, last_fight = ?, party = ?,
     pity5 = ?, novato_pulls = ?, novato_got5 = ?, total_pulls = ?, version = version + 1
     WHERE user_id = ? AND version = ?`
  ).bind(p.gold, p.patacas, p.stage_max, p.farm_stage, p.last_claim, p.last_fight, JSON.stringify(p.party),
    p.pity5, p.novato_pulls, p.novato_got5, p.total_pulls, p.user_id, p.version);
  const res = await db.batch([...stmts, upd]);
  if (!res[res.length - 1].meta.changes) throw new HttpError(409, 'Outra ação estava em andamento. Tente de novo.');
  p.version++;
}

function stateView(p, heroes, user, now) {
  const idle = pendingIdle(p, now);
  const partyHeroes = p.party.map(k => heroes.find(h => h.hero_key === k)).filter(Boolean);
  return {
    user: { name: user.username },
    now,
    gold: p.gold, patacas: p.patacas,
    stageMax: p.stage_max, farmStage: p.farm_stage, maxStage: MAX_STAGE,
    party: p.party, power: partyPower(partyHeroes),
    heroes: heroes.map(publicHero),
    idle: { minutes: idle.minutes, gold: idle.gold, xp: idle.xp, elapsed: idle.elapsed, capMs: OFFLINE_CAP_MS,
      rate: p.stage_max ? stageInfo(Math.min(p.farm_stage, p.stage_max)).rate : { gold: 0, xp: 0 } },
    gacha: { pity5: p.pity5, pityMax: PITY_5, novatoPulls: p.novato_pulls, novatoLimit: NOVATO_LIMIT,
      novatoOpen: !p.novato_got5 && p.novato_pulls < NOVATO_LIMIT },
  };
}

const ROUTES = {
  async 'POST /api/register'(request, env) {
    const db = env.DB;
    if (!(await rateLimit(db, `reg:${clientIp(request)}`, 5, 3600000))) throw new HttpError(429, 'Muitas contas criadas. Espere um pouco.');
    const { username, password } = await readBody(request);
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,20}$/.test(username))
      throw new HttpError(400, 'Nome: 3 a 20 letras, números ou _.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128)
      throw new HttpError(400, 'Senha: de 8 a 128 caracteres.');
    const exists = await db.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first();
    if (exists) throw new HttpError(409, 'Esse nome já existe.');
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    const now = Date.now();
    const ins = await db.prepare('INSERT INTO users (username, pass_hash, pass_salt, created_at) VALUES (?, ?, ?, ?)')
      .bind(username, hash, salt, now).run();
    const uid = ins.meta.last_row_id;
    await db.batch([
      db.prepare('INSERT INTO players (user_id, patacas, last_claim, party) VALUES (?, ?, ?, ?)')
        .bind(uid, STARTING_PATACAS, now, JSON.stringify(STARTER_HEROES)),
      ...STARTER_HEROES.map((k, i) => db.prepare('INSERT INTO heroes (user_id, hero_key, created_at) VALUES (?, ?, ?)').bind(uid, k, now + i)),
    ]);
    const token = await createSession(db, uid);
    return json({ ok: true }, 201, { 'Set-Cookie': sessionCookie(token, new URL(request.url).protocol === 'https:') });
  },

  async 'POST /api/login'(request, env) {
    const db = env.DB;
    const { username, password } = await readBody(request);
    if (typeof username !== 'string' || typeof password !== 'string' || username.length > 20 || password.length > 128)
      throw new HttpError(400, 'Dados inválidos.');
    const okIp = await rateLimit(db, `login-ip:${clientIp(request)}`, 20, 900000);
    const okUser = await rateLimit(db, `login-user:${username.toLowerCase()}`, 10, 900000);
    if (!okIp || !okUser) throw new HttpError(429, 'Muitas tentativas. Espere 15 minutos.');
    const u = await db.prepare('SELECT id, pass_hash, pass_salt FROM users WHERE username = ?').bind(username).first();
    // calcula o hash mesmo sem usuário, para não revelar quais nomes existem pelo tempo de resposta
    const hash = await hashPassword(password, u ? u.pass_salt : '00'.repeat(16));
    if (!u || !safeEqual(hash, u.pass_hash)) throw new HttpError(401, 'Nome ou senha incorretos.');
    const token = await createSession(db, u.id);
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token, new URL(request.url).protocol === 'https:') });
  },

  async 'POST /api/logout'(request, env) {
    const token = readCookie(request, 'sid');
    if (token && /^[0-9a-f]{64}$/.test(token))
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(null, new URL(request.url).protocol === 'https:') });
  },

  async 'GET /api/catalog'() {
    return json({
      elements: ELEMENTS,
      classes: Object.fromEntries(Object.entries(CLASSES).map(([k, c]) => [k, { name: c.name, role: c.role, skill: c.skill }])),
      heroes: Object.fromEntries(Object.entries(HEROES).map(([k, h]) => [k, { name: h.name, short: h.short, cls: h.cls, el: h.el, rarity: h.rarity, bio: h.bio }])),
      maps: MAPS,
      gacha: { rates: RATES, pity: PITY_5, cost: SUMMON_COST, cost10: SUMMON10_COST, novatoCost: NOVATO_COST, novatoLimit: NOVATO_LIMIT },
    });
  },

  async 'GET /api/state'(request, env) {
    const user = await requireUser(request, env);
    const { p, heroes } = await loadPlayer(env.DB, user.id);
    return json(stateView(p, heroes, user, Date.now()));
  },

  async 'GET /api/stage'(request, env, url) {
    await requireUser(request, env);
    const n = Number(url.searchParams.get('n'));
    if (!Number.isInteger(n) || n < 1 || n > MAX_STAGE) throw new HttpError(400, 'Estágio inválido.');
    const s = stageInfo(n);
    return json({ n: s.n, map: s.map, boss: s.boss, enemies: s.enemies, rate: s.rate, firstClear: s.firstClear });
  },

  async 'POST /api/claim'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { p, heroes } = await loadPlayer(db, user.id);
    const now = Date.now();
    const { idle, stmts, levelUps } = idleStatements(db, p, heroes, now);
    if (idle.minutes < 1) throw new HttpError(400, 'Ainda não há nada para coletar.');
    await commit(db, p, stmts);
    return json({ claimed: { gold: idle.gold, xp: idle.xp, minutes: idle.minutes }, levelUps, state: stateView(p, heroes, user, now) });
  },

  async 'POST /api/party'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { party } = await readBody(request);
    if (!Array.isArray(party) || party.length < 1 || party.length > 4 || new Set(party).size !== party.length)
      throw new HttpError(400, 'A party precisa de 1 a 4 heróis diferentes.');
    const { p, heroes } = await loadPlayer(db, user.id);
    if (!party.every(k => typeof k === 'string' && heroes.some(h => h.hero_key === k)))
      throw new HttpError(400, 'Você não tem esse herói.');
    const now = Date.now();
    const { stmts } = idleStatements(db, p, heroes, now); // XP do tempo passado vai para a party antiga
    p.party = party;
    await commit(db, p, stmts);
    return json({ state: stateView(p, heroes, user, now) });
  },

  async 'POST /api/farm'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { stage } = await readBody(request);
    const { p, heroes } = await loadPlayer(db, user.id);
    if (!Number.isInteger(stage) || stage < 1 || stage > p.stage_max) throw new HttpError(400, 'Só dá para farmar em estágio já vencido.');
    const now = Date.now();
    const { stmts } = idleStatements(db, p, heroes, now);
    p.farm_stage = stage;
    await commit(db, p, stmts);
    return json({ state: stateView(p, heroes, user, now) });
  },

  async 'POST /api/fight'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { stage } = await readBody(request);
    const { p, heroes } = await loadPlayer(db, user.id);
    if (!Number.isInteger(stage) || stage < 1 || stage > Math.min(p.stage_max + 1, MAX_STAGE))
      throw new HttpError(400, 'Estágio ainda bloqueado.');
    const now = Date.now();
    if (now - p.last_fight < FIGHT_COOLDOWN_MS) throw new HttpError(429, 'Respira! Espere uns segundos entre lutas.');
    const partyHeroes = p.party.map(k => heroes.find(h => h.hero_key === k)).filter(Boolean);
    if (!partyHeroes.length) throw new HttpError(400, 'Monte uma party primeiro.');

    const st = stageInfo(stage);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const battle = simulate(buildParty(partyHeroes), buildEnemies(st.enemies), seed);

    const { stmts } = idleStatements(db, p, heroes, now);
    p.last_fight = now;
    const rewards = { gold: 0, patacas: 0, firstClear: false };
    if (battle.win) {
      if (stage > p.stage_max) {
        rewards.firstClear = true;
        rewards.gold = st.firstClear.gold;
        rewards.patacas = st.firstClear.patacas;
        p.stage_max = stage;
        p.farm_stage = stage; // a party passa a farmar no estágio novo
      } else {
        rewards.gold = Math.round(st.firstClear.gold * 0.1);
      }
      p.gold += rewards.gold;
      p.patacas += rewards.patacas;
    }
    await commit(db, p, stmts);
    return json({ win: battle.win, units: battle.units, log: battle.log, rewards, state: stateView(p, heroes, user, now) });
  },

  async 'POST /api/summon'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { banner, count } = await readBody(request);
    if (!['padrao', 'novato'].includes(banner) || ![1, 10].includes(count)) throw new HttpError(400, 'Invocação inválida.');
    const { p, heroes } = await loadPlayer(db, user.id);
    let cost;
    if (banner === 'novato') {
      if (p.novato_got5 || p.novato_pulls + count > NOVATO_LIMIT) throw new HttpError(400, 'Banner de novato encerrado ou sem invocações suficientes.');
      cost = NOVATO_COST * count;
    } else {
      cost = count === 10 ? SUMMON10_COST : SUMMON_COST;
    }
    if (p.patacas < cost) throw new HttpError(400, 'Patacas insuficientes.');
    const now = Date.now();
    const results = rollMany(p, banner, count);
    p.patacas -= cost;
    p.total_pulls += count;
    const guard = '(SELECT version FROM players WHERE user_id = ?) = ?';
    const stmts = [];
    for (const r of results) {
      const owned = heroes.find(h => h.hero_key === r.hero_key);
      r.isNew = !owned;
      if (owned) owned.dupes++;
      else heroes.push({ user_id: user.id, hero_key: r.hero_key, level: 1, xp: 0, dupes: 0, created_at: now });
      stmts.push(db.prepare(
        `INSERT INTO heroes (user_id, hero_key, created_at) SELECT ?, ?, ? WHERE ${guard}
         ON CONFLICT(user_id, hero_key) DO UPDATE SET dupes = dupes + 1`
      ).bind(user.id, r.hero_key, now, user.id, p.version));
      stmts.push(db.prepare(
        `INSERT INTO summon_log (user_id, banner, hero_key, rarity, pity_at, at) SELECT ?, ?, ?, ?, ?, ? WHERE ${guard}`
      ).bind(user.id, banner, r.hero_key, r.rarity, r.pity_at, now, user.id, p.version));
    }
    await commit(db, p, stmts);
    return json({ results, state: stateView(p, heroes, user, now) });
  },
};

