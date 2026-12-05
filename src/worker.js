// Lendas do Brasil Idle — servidor (Cloudflare Worker).
// Regra de ouro: toda decisão de jogo acontece aqui. O navegador só pede e mostra.
import {
  hashPassword, randomHex, randomBytes, safeEqual, createSession, sessionCookie, getSessionUser, sessionToken, sha256Hex,
  ipTag, hit, isBlocked, clearLimit, passwordProblem, base32Encode, verifyTotp,
} from './auth.js';
import {
  HEROES, CLASSES, ELEMENTS, MAPS, MAX_STAGE, RATES, PITY_5, NOVATO_LIMIT, NOVATO_COST, SUMMON_COST, SUMMON10_COST,
  STARTING_PATACAS, STARTER_HEROES, OFFLINE_CAP_MS, REGIONS, stageInfo, dungeonEnemies,
  STAR_MAX_LEVEL, MAX_STARS, ASCEND_STARS, ASCEND_NEED_STAGE, regionOf, LIMITED, EVOLVE_COST, AWAKEN_MAX, awakenGold, RELEASE_FITAS, heroStarsOf,
} from './game/data.js';
import { simulate, buildParty, buildEnemies } from './game/combat.js';
import { rollMany, secureRandom } from './game/gacha.js';
import { pendingIdle, applyXp, publicHero, heroFull, powerOf, maxLevelOf, idleRate } from './game/player.js';
import { CULTURE, FESTAS, activeFestas, nextFesta, festaFeatured, festaView } from './game/culture.js';
import { POWER_TABLE } from './game/power-table.js';
import { GUIDE } from './game/guide.js';
import { track, routineView, claimRoutine, weekKey } from './game/routine.js';
import { teamStats, teamBonuses, SYNERGIES } from './game/team.js';
import { TOWER, towerEnemies, towerReward, towerRecPower, towerSeason, weeklyBoss, freshEvents, BOSS_TRIES_PER_DAY, BOSS_TIERS } from './game/events.js';
import { nextResets, rewardValue } from './game/routine.js';
import { BOSS_LORE } from './game/lore.js';
import ADMIN_PANEL from './admin/panel.txt';
import {
  STATS, SETS, STICKERS, DUNGEONS, DUNGEON_FLOORS, DUNGEON_COST, ENERGY_MAX, ENERGY_REGEN_MS, INVENTORY_MAX,
  EQUIP_SLOTS, MAX_REFINE, PATUA_MAX_LEVEL, RARITY_NAMES,
  rollPatua, rollEquip, upgradePatua, patuaUpgradeCost, patuaMainValue, equipStats, equipName,
  refineChance, refineCost, refineLoss, albumBonus, dungeonRarityWeights, rollRarity, currentEnergy,
} from './game/gear.js';

const MAX_BODY = 4096;
const FIGHT_COOLDOWN_MS = 2500;
const CHANCE_SIMS = 12;

// Estima a chance de vitória simulando lutas com a party atual (sementes fixas, só para previsão).
function winChance(ctx, enemies) {
  const party = partyForBattle(ctx);
  if (!party.length) return 0;
  let wins = 0;
  for (let s = 1; s <= CHANCE_SIMS; s++) if (simulate(buildParty(party), buildEnemies(enemies), s * 104729).win) wins++;
  return wins / CHANCE_SIMS;
}
const GUARD = '(SELECT version FROM players WHERE user_id = ?) = ?';

class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

// Cabeçalhos de segurança em toda resposta da API.
const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS, ...extra },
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
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') throw new HttpError(403, 'Origem não permitida.');
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, 'Origem não permitida.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
    }
    try {
      if (!['GET', 'POST'].includes(request.method)) throw new HttpError(405, 'Método não permitido.');
      if (request.method === 'POST') {
        checkOrigin(request);
        // todo POST precisa ser JSON: formulários de outros sites não conseguem mandar isso sem o navegador barrar
        if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) throw new HttpError(415, 'Envie JSON.');
      }
      // Limitador da Cloudflare (memória, sem gastar banco): até 120 pedidos por minuto por IP.
      if (env.LIMITER) {
        const { success } = await env.LIMITER.limit({ key: await ipTag(request) });
        if (!success) throw new HttpError(429, 'Muitos pedidos. Espere um minuto.');
      }
      const handler = Object.hasOwn(ROUTES, `${request.method} ${url.pathname}`) ? ROUTES[`${request.method} ${url.pathname}`] : null;
      if (!handler) throw new HttpError(404, 'Rota não encontrada.');
      return await handler(request, env, url);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message, code: err.code }, err.status);
      console.error(err);
      return json({ error: 'Erro interno. Tente de novo.' }, 500);
    }
  },

  // Faxina diária (agendada no wrangler.toml): sessões vencidas e contadores velhos saem do banco.
  async scheduled(event, env) {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
      env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - 86400000),
    ]);
  },
};

async function requireUser(request, env) {
  const user = await getSessionUser(env.DB, request);
  if (!user) throw new HttpError(401, 'Faça login.');
  return user;
}

// Ferramentas de ADM: o servidor confere no banco a cada pedido; o cliente nunca decide isso.
// Além de ser ADM, a sessão precisa ter confirmado o código do app autenticador nas últimas 12 h.
async function requireAdminBasic(request, env) {
  const user = await requireUser(request, env);
  if (!user.is_admin) throw new HttpError(403, 'Só para ADM.');
  return user;
}
async function requireAdmin(request, env) {
  const user = await requireAdminBasic(request, env);
  if (!user.mfa) throw new HttpError(403, 'Confirme o código do app autenticador.', 'mfa_required');
  return user;
}

async function adminTarget(db, username) {
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,20}$/.test(username)) throw new HttpError(400, 'Nome de jogador inválido.');
  const u = await db.prepare('SELECT id, username FROM users WHERE username = ?').bind(username).first();
  if (!u) throw new HttpError(404, 'Jogador não encontrado.');
  return u;
}

function adminLog(db, admin, target, action, detail, p) {
  return db.prepare(`INSERT INTO admin_log (admin_id, target_id, action, detail, at) SELECT ?, ?, ?, ?, ? WHERE ${GUARD}`)
    .bind(admin.id, target.id, action, JSON.stringify(detail), Date.now(), target.id, p.version);
}

const ADMIN_MAX = 10000000;

function parseItem(row) { return { ...row, subs: JSON.parse(row.subs) }; }

// Carrega tudo do jogador. Na primeira vez, entrega o equipamento inicial.
async function loadPlayer(db, userId) {
  const p = await db.prepare('SELECT * FROM players WHERE user_id = ?').bind(userId).first();
  if (!p) throw new HttpError(404, 'Jogador não encontrado.');
  if (!p.starter_gear) {
    const now = Date.now();
    // kit inicial já vestido no Zé do Gibão (o tanque da party inicial)
    const stmts = Object.keys(EQUIP_SLOTS).map(slot => db.prepare(
      `INSERT INTO items (user_id, kind, slot, rarity, level, subs, hero_key, created_at) SELECT ?, 'equip', ?, 1, 0, '[]', ?, ? WHERE ${GUARD}`
    ).bind(userId, slot, STARTER_HEROES[0], now, userId, p.version));
    stmts.push(db.prepare(`UPDATE players SET starter_gear = 1, minerio = minerio + 10, energy = ?, energy_at = ?, version = version + 1
      WHERE user_id = ? AND version = ?`).bind(ENERGY_MAX, now, userId, p.version));
    await db.batch(stmts);
    return loadPlayer(db, userId);
  }
  p.party = JSON.parse(p.party);
  p.dungeon_max = JSON.parse(p.dungeon_max);
  p.routine = JSON.parse(p.routine || '{}');
  p.tactics = JSON.parse(p.tactics || '{}');
  const [heroes, items, stickers] = await Promise.all([
    db.prepare('SELECT * FROM heroes WHERE user_id = ? ORDER BY created_at').bind(userId).all(),
    db.prepare('SELECT * FROM items WHERE user_id = ? ORDER BY id').bind(userId).all(),
    db.prepare('SELECT * FROM stickers WHERE user_id = ?').bind(userId).all(),
  ]);
  return { p, heroes: heroes.results, items: items.results.map(parseItem), stickers: stickers.results };
}

function insertItem(db, userId, version, it, now) {
  return db.prepare(
    `INSERT INTO items (user_id, kind, slot, set_key, rarity, level, main, subs, created_at)
     SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${GUARD}`
  ).bind(userId, it.kind, String(it.slot), it.set_key, it.rarity, it.level, it.main, JSON.stringify(it.subs), now, userId, version);
}

function addSticker(db, userId, version, key, n) {
  return db.prepare(
    `INSERT INTO stickers (user_id, sticker_key, count) SELECT ?, ?, ? WHERE ${GUARD}
     ON CONFLICT(user_id, sticker_key) DO UPDATE SET count = count + excluded.count`
  ).bind(userId, key, n, userId, version);
}

// Junta drops: itens novos (com limite da mochila), figurinhas e materiais.
function dropCollector(db, ctx, now) {
  const { p, items } = ctx;
  const stmts = [];
  const drops = [];
  let bag = items.length;
  return {
    stmts, drops,
    item(it) {
      if (bag >= INVENTORY_MAX) {
        const gold = 50 * it.rarity;
        p.gold += gold;
        drops.push({ type: 'gold', v: gold, note: 'Mochila cheia: item vendido' });
        return;
      }
      bag++;
      stmts.push(insertItem(db, p.user_id, p.version, it, now));
      drops.push({ type: 'item', item: publicItem({ ...it, id: null, hero_key: null, sticker: null }) });
    },
    sticker(key) {
      stmts.push(addSticker(db, p.user_id, p.version, key, 1));
      drops.push({ type: 'sticker', key, name: STICKERS[key].name });
    },
    minerio(n) { if (n > 0) { p.minerio += n; drops.push({ type: 'minerio', v: n }); } },
    protecao(n) { if (n > 0) { p.protecao += n; drops.push({ type: 'protecao', v: n }); } },
    gold(n) { if (n > 0) { p.gold += n; drops.push({ type: 'gold', v: n }); } },
    fitas(n) { if (n > 0) { p.fitas += n; drops.push({ type: 'fitas', v: n }); } },
  };
}

// Aplica a coleta do idle dentro de uma lista de comandos (batch atômico).
function idleStatements(db, ctx, now) {
  const { p, heroes } = ctx;
  const idle = pendingIdle(p, now);
  const stmts = [];
  const levelUps = [];
  const stickers = [];
  if (idle.minutes > 0) {
    for (const key of p.party) {
      const h = heroes.find(x => x.hero_key === key);
      if (!h) continue;
      const r = applyXp(h, idle.xp);
      if (r.gained) levelUps.push({ key, level: r.level });
      h.level = r.level; h.xp = r.xp;
      stmts.push(db.prepare(`UPDATE heroes SET level = ?, xp = ? WHERE user_id = ? AND hero_key = ? AND ${GUARD}`)
        .bind(r.level, r.xp, p.user_id, key, p.user_id, p.version));
    }
    p.gold += idle.gold;
    p.minerio += idle.minerio;
    p.fitas += idle.fitas;
    // figurinhas comuns do estágio onde a party farma: em média uma a cada 90 minutos
    const n = Math.floor(idle.minutes / 90 + secureRandom());
    const pool = stageInfo(Math.min(p.farm_stage, p.stage_max)).enemies.filter(e => e.key && !e.boss).map(e => e.key);
    const count = {};
    for (let i = 0; i < n && pool.length; i++) {
      const k = pool[Math.floor(secureRandom() * pool.length)];
      count[k] = (count[k] || 0) + 1;
    }
    for (const [k, c] of Object.entries(count)) {
      stmts.push(addSticker(db, p.user_id, p.version, k, c));
      stickers.push({ key: k, name: STICKERS[k].name, n: c });
    }
  }
  p.last_claim = idle.newLastClaim;
  return { idle, stmts, levelUps, stickers };
}

// Salva o jogador só se ninguém mexeu nele no meio do caminho (trava otimista).
async function commit(db, p, stmts) {
  const upd = db.prepare(
    `UPDATE players SET gold = ?, patacas = ?, stage_max = ?, farm_stage = ?, last_claim = ?, last_fight = ?, party = ?,
     pity5 = ?, novato_pulls = ?, novato_got5 = ?, total_pulls = ?, minerio = ?, protecao = ?, energy = ?, energy_at = ?,
     dungeon_max = ?, fitas = ?, routine = ?, tower_season = ?, tower_best = ?, tower_at = ?,
     boss_week = ?, boss_best = ?, boss_day = ?, boss_tries = ?, boss_tiers = ?, tactics = ?, version = version + 1
     WHERE user_id = ? AND version = ?`
  ).bind(p.gold, p.patacas, p.stage_max, p.farm_stage, p.last_claim, p.last_fight, JSON.stringify(p.party),
    p.pity5, p.novato_pulls, p.novato_got5, p.total_pulls, p.minerio, p.protecao, p.energy, p.energy_at,
    JSON.stringify(p.dungeon_max), p.fitas, JSON.stringify(p.routine), p.tower_season, p.tower_best, p.tower_at,
    p.boss_week, p.boss_best, p.boss_day, p.boss_tries, p.boss_tiers, JSON.stringify(p.tactics), p.user_id, p.version);
  const res = await db.batch([...stmts, upd]);
  if (!res[res.length - 1].meta.changes) throw new HttpError(409, 'Outra ação estava em andamento. Tente de novo.');
  p.version++;
}

function publicItem(it) {
  const base = { id: it.id, kind: it.kind, slot: it.slot, rarity: it.rarity, level: it.level, hero: it.hero_key, sticker: it.sticker };
  if (it.kind === 'patua') {
    return { ...base, set: it.set_key, setName: SETS[it.set_key].name, rarityName: RARITY_NAMES[it.rarity],
      main: { s: it.main, v: patuaMainValue(it.main, it.rarity, it.level) }, subs: it.subs,
      upgradeCost: it.level < PATUA_MAX_LEVEL ? patuaUpgradeCost(it) : null };
  }
  const target = it.level + 1;
  return { ...base, name: equipName(it.slot, it.rarity), stats: equipStats(it),
    refine: it.level < MAX_REFINE ? { target, chance: refineChance(target), cost: refineCost(target), loss: target > 10 ? refineLoss(target) : 0 } : null };
}

const hasAscended = ctx => ctx.heroes.some(h => heroStarsOf(h) >= ASCEND_STARS);

function stateView(ctx, user, now) {
  const { p, heroes, items, stickers } = ctx;
  const idle = pendingIdle(p, now);
  const album = albumBonus(stickers);
  const en = currentEnergy(p, now);
  return {
    user: { name: user.username, admin: !!user.is_admin, free: !!user.free },
    now,
    gold: p.gold, patacas: p.patacas, minerio: p.minerio, protecao: p.protecao, fitas: p.fitas,
    energy: en.energy, energyMax: ENERGY_MAX, energyNextMs: en.energy >= ENERGY_MAX ? 0 : ENERGY_REGEN_MS - (now - en.energy_at),
    stageMax: p.stage_max, farmStage: p.farm_stage, maxStage: MAX_STAGE, ascended: hasAscended(ctx), ascendNeedStage: ASCEND_NEED_STAGE,
    dungeonMax: p.dungeon_max,
    party: p.party, power: partyPower(ctx), team: teamView(p.party), tutorial: p.tutorial,
    tactics: { target: p.tactics.target || 'fraco', ginga: p.tactics.ginga || 'logo', back: p.tactics.back || [] },
    heroes: heroes.map(h => publicHero(h, items, album.bonus)),
    items: items.map(publicItem),
    bagMax: INVENTORY_MAX,
    stickers: Object.keys(STICKERS).map(k => {
      const row = stickers.find(s => s.sticker_key === k);
      return { key: k, count: row ? row.count : 0, inAlbum: !!(row && row.in_album) };
    }),
    album: { pasted: album.pasted, total: album.total, complete: album.complete, bonus: album.bonus, pages: album.pages },
    idle: { minutes: idle.minutes, gold: idle.gold, xp: idle.xp, minerio: idle.minerio, fitas: idle.fitas, elapsed: idle.elapsed, capMs: OFFLINE_CAP_MS,
      rate: idleRate(p, now) },
    festas: { active: activeFestas(now).map(festaView), next: festaView(nextFesta(now)) },
    gacha: { pity5: p.pity5, pityMax: PITY_5, novatoPulls: p.novato_pulls, novatoLimit: NOVATO_LIMIT,
      novatoOpen: !p.novato_got5 && p.novato_pulls < NOVATO_LIMIT },
    routine: routineView(p, now, goldPerMin(p)),
  };
}

function partyPower(ctx) {
  return partyForBattle(ctx).reduce((s, h) => s + powerOf(h.stats), 0);
}

function teamView(keys) {
  const t = teamBonuses(keys);
  return { leader: t.leader && { key: t.leader.key, name: t.leader.name, desc: t.leader.desc },
    synergies: SYNERGIES.filter(x => t.synergies.includes(x.id)) };
}

function towerResetAt(now) {
  const d = new Date(now - 3 * 3600000);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) + 3 * 3600000;
}

function goldPerMin(p) {
  return stageInfo(Math.max(1, Math.min(p.farm_stage || 1, p.stage_max || 1))).rate.gold;
}

function partyForBattle(ctx) {
  const { p, heroes, items, stickers } = ctx;
  const album = albumBonus(stickers).bonus;
  return teamStats(p.party.map(k => heroes.find(h => h.hero_key === k)).filter(Boolean)
    .map(h => ({ hero_key: h.hero_key, level: h.level, awaken: h.awaken || 0, stats: heroFull(h, items, album),
      back: (p.tactics.back || []).includes(h.hero_key), tac: { target: p.tactics.target, ginga: p.tactics.ginga } })));
}

function ownedHero(ctx, key) {
  const h = typeof key === 'string' && ctx.heroes.find(x => x.hero_key === key);
  if (!h) throw new HttpError(400, 'Herói inválido.');
  return h;
}

function findItem(ctx, id) {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Item inválido.');
  const it = ctx.items.find(i => i.id === id);
  if (!it) throw new HttpError(404, 'Item não encontrado.');
  return it;
}

function itemUpdate(db, p, it) {
  return db.prepare(`UPDATE items SET level = ?, subs = ?, sticker = ?, hero_key = ? WHERE id = ? AND user_id = ? AND ${GUARD}`)
    .bind(it.level, JSON.stringify(it.subs), it.sticker, it.hero_key, it.id, p.user_id, p.user_id, p.version);
}

function fightCooldown(p, now) {
  if (now - p.last_fight < FIGHT_COOLDOWN_MS) throw new HttpError(429, 'Respira! Espere uns segundos entre lutas.');
}

const ROUTES = {
  async 'POST /api/register'(request, env) {
    const db = env.DB;
    const ip = await ipTag(request);
    if (!(await hit(db, `reg:${ip}`, 5, 3600000))) throw new HttpError(429, 'Muitas contas criadas. Espere um pouco.');
    const { username, password } = await readBody(request);
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,20}$/.test(username))
      throw new HttpError(400, 'Nome: 3 a 20 letras, números ou _.');
    const weak = passwordProblem(password, username);
    if (weak) throw new HttpError(400, weak);
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    const now = Date.now();
    // tudo num lote só: ou a conta nasce completa, ou não nasce
    const byName = 'SELECT id FROM users WHERE username = ?';
    try {
      await db.batch([
        db.prepare('INSERT INTO users (username, pass_hash, pass_salt, created_at) VALUES (?, ?, ?, ?)').bind(username, hash, salt, now),
        db.prepare(`INSERT INTO players (user_id, patacas, last_claim, party, energy_at) SELECT id, ?, ?, ?, ? FROM users WHERE username = ?`)
          .bind(STARTING_PATACAS, now, JSON.stringify(STARTER_HEROES), now, username),
        ...STARTER_HEROES.map((k, i) => db.prepare(`INSERT INTO heroes (user_id, hero_key, created_at) SELECT id, ?, ? FROM users WHERE username = ?`)
          .bind(k, now + i, username)),
      ]);
    } catch (e) {
      if (/UNIQUE/i.test(String(e?.message))) throw new HttpError(409, 'Esse nome já existe.');
      throw e;
    }
    const { id } = await db.prepare(byName).bind(username).first();
    const token = await createSession(db, id);
    return json({ ok: true }, 201, { 'Set-Cookie': sessionCookie(token) });
  },

  async 'POST /api/login'(request, env) {
    const db = env.DB;
    const { username, password } = await readBody(request);
    if (typeof username !== 'string' || typeof password !== 'string' || username.length > 20 || password.length > 128)
      throw new HttpError(400, 'Dados inválidos.');
    const ip = await ipTag(request);
    const userKey = `login-fail-user:${username.toLowerCase()}`;
    const ipKey = `login-fail-ip:${ip}`;
    // só erros contam: quem acerta a senha não é bloqueado por tentativas de terceiros vindas de outro IP
    if (await isBlocked(db, ipKey, 20, 900000) || await isBlocked(db, `${userKey}:${ip}`, 8, 900000) || await isBlocked(db, userKey, 50, 3600000))
      throw new HttpError(429, 'Muitas tentativas erradas. Espere 15 minutos.');
    const u = await db.prepare('SELECT id, pass_hash, pass_salt FROM users WHERE username = ?').bind(username).first();
    // calcula o hash mesmo sem usuário, para não revelar quais nomes existem pelo tempo de resposta
    const hash = await hashPassword(password, u ? u.pass_salt : '00'.repeat(16));
    if (!u || !safeEqual(hash, u.pass_hash)) {
      await Promise.all([hit(db, ipKey, 20, 900000), hit(db, `${userKey}:${ip}`, 8, 900000), hit(db, userKey, 50, 3600000)]);
      throw new HttpError(401, 'Nome ou senha incorretos.');
    }
    await clearLimit(db, `${userKey}:${ip}`);
    const token = await createSession(db, u.id);
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token) });
  },

  async 'POST /api/logout'(request, env) {
    const token = sessionToken(request);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(null) });
  },

  // Sai de todos os aparelhos (útil se esqueceu a conta logada em outro lugar).
  async 'POST /api/logout-all'(request, env) {
    const user = await requireUser(request, env);
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(null) });
  },

  // ---------- Verificação em 2 etapas do ADM ----------
  async 'GET /api/admin/mfa'(request, env) {
    const user = await requireAdminBasic(request, env);
    return json({ configured: user.mfaConfigured, verified: user.mfa });
  },

  async 'POST /api/admin/mfa/setup'(request, env) {
    const user = await requireAdminBasic(request, env);
    if (user.mfaConfigured) throw new HttpError(400, 'A verificação em 2 etapas já está configurada.');
    // se já existe uma chave aguardando confirmação, devolve a mesma (abrir a tela de novo não invalida o app)
    const row = await env.DB.prepare('SELECT totp_pending FROM users WHERE id = ?').bind(user.id).first();
    const secret = row.totp_pending || base32Encode(randomBytes(20));
    if (!row.totp_pending) await env.DB.prepare('UPDATE users SET totp_pending = ? WHERE id = ? AND totp_secret IS NULL').bind(secret, user.id).run();
    const label = encodeURIComponent(`Lendas do Brasil:${user.username}`);
    return json({ secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('Lendas do Brasil')}&period=30&digits=6` });
  },

  async 'POST /api/admin/mfa/verify'(request, env) {
    const user = await requireAdminBasic(request, env);
    const db = env.DB;
    if (!(await hit(db, `mfa:${user.id}`, 6, 900000))) throw new HttpError(429, 'Muitas tentativas. Espere 15 minutos.');
    const { code } = await readBody(request);
    const row = await db.prepare('SELECT totp_secret, totp_pending, totp_last FROM users WHERE id = ?').bind(user.id).first();
    const secret = row.totp_secret || row.totp_pending;
    if (!secret) throw new HttpError(400, 'Configure a verificação primeiro.');
    const counter = await verifyTotp(secret, typeof code === 'string' ? code.replace(/\s/g, '') : '', row.totp_last);
    if (counter == null) throw new HttpError(400, 'Código incorreto ou vencido.');
    const now = Date.now();
    await db.batch([
      row.totp_secret
        ? db.prepare('UPDATE users SET totp_last = ? WHERE id = ? AND totp_last < ?').bind(counter, user.id, counter)
        : db.prepare('UPDATE users SET totp_secret = totp_pending, totp_pending = NULL, totp_last = ? WHERE id = ? AND totp_secret IS NULL').bind(counter, user.id),
      db.prepare('UPDATE sessions SET mfa_at = ? WHERE token_hash = ?').bind(now, user.tokenHash),
    ]);
    await clearLimit(db, `mfa:${user.id}`);
    return json({ ok: true });
  },

  async 'GET /api/catalog'() {
    return json({
      elements: ELEMENTS,
      classes: Object.fromEntries(Object.entries(CLASSES).map(([k, c]) => [k, { name: c.name, role: c.role, skill: c.skill }])),
      heroes: Object.fromEntries(Object.entries(HEROES).map(([k, h]) => [k, { key: k, name: h.name, short: h.short, cls: h.cls, el: h.el, rarity: h.rarity, bio: h.bio, region: h.region, limited: !!h.limited }])),
      maps: MAPS,
      regions: REGIONS,
      guide: GUIDE,
      power: POWER_TABLE,
      culture: CULTURE,
      festas: (y => FESTAS.map(f => ({ id: f.id, name: f.name, region: f.region, desc: f.desc, featured: f.featured, dates: f.when(y) })))(new Date(Date.now() - 3 * 3600000).getUTCFullYear()),
      gacha: { rates: RATES, limited: LIMITED, pity: PITY_5, cost: SUMMON_COST, cost10: SUMMON10_COST, novatoCost: NOVATO_COST, novatoLimit: NOVATO_LIMIT },
      stats: STATS,
      sets: SETS,
      equipSlots: Object.fromEntries(Object.entries(EQUIP_SLOTS).map(([k, v]) => [k, v.name])),
      stickers: Object.fromEntries(Object.entries(STICKERS).map(([k, s]) => [k, { name: s.name, bonus: s.bonus, boss: !!s.boss, el: s.el, region: s.region }])),
      dungeons: Object.fromEntries(Object.entries(DUNGEONS).map(([k, d]) => [k, { name: d.name, region: d.region, sets: d.sets, el: d.el, unlock: d.unlock,
        floors: DUNGEON_FLOORS, cost: DUNGEON_COST, drops: Array.from({ length: DUNGEON_FLOORS }, (_, i) => dungeonRarityWeights(i + 1).map(w => Math.round(w))) }])),
    });
  },

  async 'GET /api/state'(request, env) {
    const user = await requireUser(request, env);
    const ctx = await loadPlayer(env.DB, user.id);
    return json(stateView(ctx, user, Date.now()));
  },

  async 'GET /api/stage'(request, env, url) {
    const user = await requireUser(request, env);
    const n = Number(url.searchParams.get('n'));
    if (!Number.isInteger(n) || n < 1 || n > MAX_STAGE) throw new HttpError(400, 'Estágio inválido.');
    const s = stageInfo(n);
    const ctx = await loadPlayer(env.DB, user.id);
    return json({ n: s.n, map: s.map, region: s.region, regionName: s.regionName, boss: s.boss, guardian: s.guardian, enemies: s.enemies, rate: s.rate, firstClear: s.firstClear,
      recPower: POWER_TABLE.stages[n], winChance: winChance(ctx, s.enemies) });
  },

  async 'GET /api/dungeon/check'(request, env, url) {
    const user = await requireUser(request, env);
    const d = DUNGEONS[url.searchParams.get('id')];
    const floor = Number(url.searchParams.get('floor'));
    if (!d || !Number.isInteger(floor) || floor < 1 || floor > DUNGEON_FLOORS) throw new HttpError(400, 'Andar inválido.');
    const ctx = await loadPlayer(env.DB, user.id);
    return json({ recPower: POWER_TABLE.dungeons[url.searchParams.get('id')][floor], winChance: winChance(ctx, dungeonEnemies(d, floor)) });
  },

  async 'POST /api/claim'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const ctx = await loadPlayer(db, user.id);
    const now = Date.now();
    const { idle, stmts, levelUps, stickers } = idleStatements(db, ctx, now);
    if (idle.minutes < 1) throw new HttpError(400, 'Ainda não há nada para coletar.');
    track(ctx.p, 'claim', 1, now);
    await commit(db, ctx.p, stmts);
    const fresh = await loadPlayer(db, user.id);
    return json({ claimed: { gold: idle.gold, xp: idle.xp, minerio: idle.minerio, fitas: idle.fitas, minutes: idle.minutes, stickers }, levelUps, state: stateView(fresh, user, now) });
  },

  async 'POST /api/party'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { party } = await readBody(request);
    if (!Array.isArray(party) || party.length < 1 || party.length > 4 || new Set(party).size !== party.length)
      throw new HttpError(400, 'A party precisa de 1 a 4 heróis diferentes.');
    const ctx = await loadPlayer(db, user.id);
    if (!party.every(k => typeof k === 'string' && ctx.heroes.some(h => h.hero_key === k)))
      throw new HttpError(400, 'Você não tem esse herói.');
    const now = Date.now();
    const { stmts } = idleStatements(db, ctx, now); // XP do tempo passado vai para a party antiga
    ctx.p.party = party;
    await commit(db, ctx.p, stmts);
    return json({ state: stateView(await loadPlayer(db, user.id), user, now) });
  },

  async 'POST /api/farm'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { stage } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    if (!Number.isInteger(stage) || stage < 1 || stage > ctx.p.stage_max) throw new HttpError(400, 'Só dá para farmar em estágio já vencido.');
    const now = Date.now();
    const { stmts } = idleStatements(db, ctx, now);
    ctx.p.farm_stage = stage;
    await commit(db, ctx.p, stmts);
    return json({ state: stateView(await loadPlayer(db, user.id), user, now) });
  },

  async 'POST /api/fight'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { stage } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    const { p } = ctx;
    if (!Number.isInteger(stage) || stage < 1 || stage > Math.min(p.stage_max + 1, MAX_STAGE))
      throw new HttpError(400, 'Estágio ainda bloqueado.');
    if (regionOf(stage).expansion && !hasAscended(ctx)) throw new HttpError(400, 'As expansões abrem com um herói ascendido (7★).');
    const now = Date.now();
    fightCooldown(p, now);
    const party = partyForBattle(ctx);
    if (!party.length) throw new HttpError(400, 'Monte uma party primeiro.');

    const st = stageInfo(stage);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const battle = simulate(buildParty(party), buildEnemies(st.enemies), seed);

    const { stmts } = idleStatements(db, ctx, now);
    p.last_fight = now;
    const rewards = { gold: 0, patacas: 0, firstClear: false };
    const drop = dropCollector(db, ctx, now);
    if (battle.win) {
      track(p, 'fight', 1, now);
      const first = stage > p.stage_max;
      if (first) {
        rewards.firstClear = true;
        rewards.gold = st.firstClear.gold;
        rewards.patacas = st.firstClear.patacas;
        p.stage_max = stage;
        p.farm_stage = stage;
        if (stage % 3 === 0) drop.item(rollEquip(stage < 10 ? 1 + (secureRandom() < 0.4 ? 1 : 0) : stage < 20 ? 2 + (secureRandom() < 0.4 ? 1 : 0) : 3 + (secureRandom() < 0.3 ? 1 : 0)));
        if (st.boss) { drop.protecao(1); drop.minerio(10); }
      } else {
        rewards.gold = Math.round(st.firstClear.gold * 0.1);
        if (secureRandom() < 0.04) drop.item(rollEquip(Math.min(4, 1 + Math.floor(stage / 10) + (secureRandom() < 0.3 ? 1 : 0))));
      }
      p.gold += rewards.gold;
      p.patacas += rewards.patacas;
      drop.minerio(1 + Math.floor(stage / 5));
      for (const e of st.enemies) {
        if (!e.key) continue;
        const chance = e.boss ? (first ? 1 : 0.04) : 0.06;
        if (secureRandom() < chance) drop.sticker(e.key);
      }
    }
    await commit(db, p, [...stmts, ...drop.stmts]);
    return json({ win: battle.win, units: battle.units, log: battle.log, rewards, drops: drop.drops,
      state: stateView(await loadPlayer(db, user.id), user, now) });
  },

  async 'POST /api/dungeon'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { id, floor, runs = 1 } = await readBody(request);
    const d = DUNGEONS[id];
    if (!d) throw new HttpError(400, 'Masmorra inválida.');
    if (!Number.isInteger(runs) || runs < 1 || runs > 10) throw new HttpError(400, 'Repetições: de 1 a 10.');
    const ctx = await loadPlayer(db, user.id);
    const { p } = ctx;
    if (p.stage_max < d.unlock) throw new HttpError(400, `Vença o estágio ${d.unlock} da campanha para abrir.`);
    const best = p.dungeon_max[id] || 0;
    if (!Number.isInteger(floor) || floor < 1 || floor > Math.min(best + 1, DUNGEON_FLOORS)) throw new HttpError(400, 'Andar bloqueado.');
    const now = Date.now();
    fightCooldown(p, now);
    const en = currentEnergy(p, now);
    p.energy = en.energy; p.energy_at = en.energy_at;
    const cost = user.free ? 0 : DUNGEON_COST;
    if (p.energy < cost) throw new HttpError(400, 'Fôlego insuficiente. Ele volta com o tempo (1 a cada 5 min).');
    const party = partyForBattle(ctx);
    if (!party.length) throw new HttpError(400, 'Monte uma party primeiro.');

    const { stmts } = idleStatements(db, ctx, now);
    const drop = dropCollector(db, ctx, now);
    const results = [];
    let last;
    for (let i = 0; i < runs && p.energy >= cost; i++) {
      if (cost && p.energy >= ENERGY_MAX) p.energy_at = now; // regeneração recomeça quando sai do máximo
      p.energy -= cost;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      last = simulate(buildParty(party), buildEnemies(dungeonEnemies(d, floor)), seed);
      results.push(last.win);
      if (!last.win) break;
      track(p, 'dungeon', 1, now);
      const setKey = d.sets[Math.floor(secureRandom() * d.sets.length)];
      drop.item(rollPatua(setKey, rollRarity(dungeonRarityWeights(floor))));
      drop.minerio(2 + floor);
      drop.gold(60 * floor);
      drop.fitas(floor >= 7 ? 2 : 1);
      if (secureRandom() < 0.03 + 0.005 * floor) drop.protecao(1);
      if (floor > (p.dungeon_max[id] || 0)) p.dungeon_max[id] = floor;
    }
    p.last_fight = now;
    await commit(db, p, [...stmts, ...drop.stmts]);
    return json({ win: last.win, results, units: last.units, log: last.log, drops: drop.drops,
      state: stateView(await loadPlayer(db, user.id), user, now) });
  },

  async 'POST /api/equip'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { itemId, hero } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    const it = findItem(ctx, itemId);
    const stmts = [];
    if (hero === null) {
      it.hero_key = null;
    } else {
      if (typeof hero !== 'string' || !ctx.heroes.some(h => h.hero_key === hero)) throw new HttpError(400, 'Herói inválido.');
      // tira o que estiver no mesmo encaixe desse herói
      for (const other of ctx.items) {
        if (other.id !== it.id && other.hero_key === hero && other.kind === it.kind && other.slot === it.slot) {
          other.hero_key = null;
          stmts.push(itemUpdate(db, ctx.p, other));
        }
      }
      it.hero_key = hero;
    }
    stmts.push(itemUpdate(db, ctx.p, it));
    await commit(db, ctx.p, stmts);
    return json({ state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/patua/upgrade'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { itemId } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    const it = findItem(ctx, itemId);
    if (it.kind !== 'patua') throw new HttpError(400, 'Só patuás sobem de nível aqui.');
    if (it.level >= PATUA_MAX_LEVEL) throw new HttpError(400, 'Patuá já está no máximo.');
    const cost = user.free ? 0 : patuaUpgradeCost(it);
    if (ctx.p.gold < cost) throw new HttpError(400, 'Ouro insuficiente.');
    ctx.p.gold -= cost;
    const { item, changed } = upgradePatua(it);
    track(ctx.p, 'forge', 1);
    await commit(db, ctx.p, [itemUpdate(db, ctx.p, item)]);
    return json({ changed, level: item.level, state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/refine'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { itemId, protect } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    const { p } = ctx;
    const it = findItem(ctx, itemId);
    if (it.kind !== 'equip') throw new HttpError(400, 'Só equipamentos vão para o ferreiro.');
    if (it.level >= MAX_REFINE) throw new HttpError(400, 'Já está no +20.');
    const target = it.level + 1;
    const cost = user.free ? { gold: 0, minerio: 0 } : refineCost(target);
    if (p.gold < cost.gold || p.minerio < cost.minerio) throw new HttpError(400, 'Ouro ou minério insuficiente.');
    const useProtect = !!protect && target > 10;
    if (useProtect && !user.free && p.protecao < 1) throw new HttpError(400, 'Você não tem Pedra de Proteção.');
    p.gold -= cost.gold;
    p.minerio -= cost.minerio;
    if (useProtect && !user.free) p.protecao -= 1;
    const success = secureRandom() < refineChance(target);
    const before = it.level;
    if (success) it.level = target;
    else if (!useProtect) it.level = Math.max(0, it.level - refineLoss(target));
    const log = db.prepare(`INSERT INTO refine_log (user_id, item_id, target, success, protect, at) SELECT ?, ?, ?, ?, ?, ? WHERE ${GUARD}`)
      .bind(p.user_id, it.id, target, success ? 1 : 0, useProtect ? 1 : 0, Date.now(), p.user_id, p.version);
    track(p, 'forge', 1);
    await commit(db, p, [itemUpdate(db, p, it), log]);
    return json({ success, before, after: it.level, protected: useProtect, state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/sticker/album'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { key } = await readBody(request);
    if (!STICKERS[key]) throw new HttpError(400, 'Figurinha inválida.');
    const ctx = await loadPlayer(db, user.id);
    const row = ctx.stickers.find(s => s.sticker_key === key);
    if (!row || row.count < 1) throw new HttpError(400, 'Você não tem essa figurinha.');
    if (row.in_album) throw new HttpError(400, 'Já está colada no álbum.');
    await commit(db, ctx.p, [db.prepare(`UPDATE stickers SET count = count - 1, in_album = 1 WHERE user_id = ? AND sticker_key = ? AND count > 0 AND ${GUARD}`)
      .bind(user.id, key, user.id, ctx.p.version)]);
    return json({ state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/sticker/socket'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { key, itemId } = await readBody(request);
    if (!STICKERS[key]) throw new HttpError(400, 'Figurinha inválida.');
    const ctx = await loadPlayer(db, user.id);
    const it = findItem(ctx, itemId);
    if (it.kind !== 'equip') throw new HttpError(400, 'Figurinhas só encaixam em equipamentos.');
    const row = ctx.stickers.find(s => s.sticker_key === key);
    if (!row || row.count < 1) throw new HttpError(400, 'Você não tem cópia solta dessa figurinha.');
    it.sticker = key; // a antiga, se houver, se perde
    await commit(db, ctx.p, [
      db.prepare(`UPDATE stickers SET count = count - 1 WHERE user_id = ? AND sticker_key = ? AND count > 0 AND ${GUARD}`).bind(user.id, key, user.id, ctx.p.version),
      itemUpdate(db, ctx.p, it),
    ]);
    return json({ state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/item/sell'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { ids } = await readBody(request);
    if (!Array.isArray(ids) || !ids.length || ids.length > 50 || new Set(ids).size !== ids.length) throw new HttpError(400, 'Escolha de 1 a 50 itens.');
    const ctx = await loadPlayer(db, user.id);
    let gold = 0;
    const stmts = [];
    for (const id of ids) {
      const it = findItem(ctx, id);
      gold += it.kind === 'patua' ? Math.round(30 * it.rarity * (1 + it.level / 4)) : Math.round(40 * it.rarity * (1 + it.level / 5));
      stmts.push(db.prepare(`DELETE FROM items WHERE id = ? AND user_id = ? AND ${GUARD}`).bind(id, user.id, user.id, ctx.p.version));
    }
    ctx.p.gold += gold;
    await commit(db, ctx.p, stmts);
    return json({ gold, state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'GET /api/admin/players'(request, env) {
    await requireAdmin(request, env);
    const { results } = await env.DB.prepare(
      `SELECT u.username, u.is_admin, u.created_at, p.stage_max, p.gold, p.patacas, p.total_pulls,
        (SELECT COUNT(*) FROM heroes h WHERE h.user_id = u.id) AS heroes
       FROM users u JOIN players p ON p.user_id = u.id ORDER BY u.created_at DESC LIMIT 100`).all();
    const log = await env.DB.prepare(
      `SELECT l.action, l.detail, l.at, a.username AS admin, t.username AS target FROM admin_log l
       JOIN users a ON a.id = l.admin_id JOIN users t ON t.id = l.target_id ORDER BY l.at DESC LIMIT 20`).all();
    return json({ players: results, log: log.results.map(r => ({ ...r, detail: JSON.parse(r.detail) })) });
  },

  // Código da tela de ADM: só sai do servidor para quem é ADM.
  async 'GET /api/admin/ui.js'(request, env) {
    await requireAdmin(request, env);
    return new Response(ADMIN_PANEL, { headers: {
      'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff' } });
  },

  async 'POST /api/admin/free-mode'(request, env) {
    const admin = await requireAdmin(request, env);
    const db = env.DB;
    const { on } = await readBody(request);
    if (typeof on !== 'boolean') throw new HttpError(400, 'Envie on: true ou false.');
    const ctx = await loadPlayer(db, admin.id);
    await commit(db, ctx.p, [
      db.prepare(`UPDATE users SET free_mode = ? WHERE id = ? AND is_admin = 1 AND ${GUARD}`).bind(on ? 1 : 0, admin.id, admin.id, ctx.p.version),
      adminLog(db, admin, admin, 'free-mode', { on }, ctx.p),
    ]);
    return json({ ok: true, state: stateView(await loadPlayer(db, admin.id), { ...admin, free: on }, Date.now()) });
  },

  async 'POST /api/admin/grant'(request, env) {
    const admin = await requireAdmin(request, env);
    const db = env.DB;
    const body = await readBody(request);
    const target = await adminTarget(db, body.username);
    const grant = {};
    for (const k of ['gold', 'patacas', 'minerio', 'protecao', 'fitas']) {
      const v = body[k] ?? 0;
      if (!Number.isInteger(v) || v < 0 || v > ADMIN_MAX) throw new HttpError(400, `Valor inválido para ${k} (0 a ${ADMIN_MAX}).`);
      if (v) grant[k] = v;
    }
    if (!Object.keys(grant).length) throw new HttpError(400, 'Informe pelo menos um valor.');
    const ctx = await loadPlayer(db, target.id);
    for (const [k, v] of Object.entries(grant)) ctx.p[k] += v;
    await commit(db, ctx.p, [adminLog(db, admin, target, 'grant', grant, ctx.p)]);
    const me = target.id === admin.id ? stateView(await loadPlayer(db, admin.id), admin, Date.now()) : null;
    return json({ ok: true, grant, target: target.username, state: me });
  },

  async 'POST /api/admin/hero-level'(request, env) {
    const admin = await requireAdmin(request, env);
    const db = env.DB;
    const { username, hero, level } = await readBody(request);
    const target = await adminTarget(db, username);
    const ctx = await loadPlayer(db, target.id);
    const list = hero === 'all' ? ctx.heroes : ctx.heroes.filter(h => h.hero_key === hero);
    if (!list.length) throw new HttpError(400, 'Esse jogador não tem esse herói.');
    if (!Number.isInteger(level) || level < 1 || level > STAR_MAX_LEVEL[MAX_STARS]) throw new HttpError(400, `Nível de 1 a ${STAR_MAX_LEVEL[MAX_STARS]}.`);
    const changed = [];
    const stmts = list.map(h => {
      const lv = Math.min(level, maxLevelOf(h));
      changed.push({ hero: h.hero_key, from: h.level, to: lv });
      return db.prepare(`UPDATE heroes SET level = ?, xp = 0 WHERE user_id = ? AND hero_key = ? AND ${GUARD}`)
        .bind(lv, target.id, h.hero_key, target.id, ctx.p.version);
    });
    stmts.push(adminLog(db, admin, target, 'hero-level', changed, ctx.p));
    await commit(db, ctx.p, stmts);
    const me = target.id === admin.id ? stateView(await loadPlayer(db, admin.id), admin, Date.now()) : null;
    return json({ ok: true, changed, target: target.username, state: me });
  },

  // Táticas: alvo preferido, uso da Ginga e quem fica atrás (até 2 heróis).
  async 'POST /api/tactics'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { target, ginga, back } = await readBody(request);
    if (!['fraco', 'forte', 'chefe'].includes(target)) throw new HttpError(400, 'Alvo inválido.');
    if (!['logo', 'esperta'].includes(ginga)) throw new HttpError(400, 'Opção de Ginga inválida.');
    if (!Array.isArray(back) || back.length > 2 || new Set(back).size !== back.length) throw new HttpError(400, 'Escolha até 2 heróis para ficar atrás.');
    const ctx = await loadPlayer(db, user.id);
    if (!back.every(k => typeof k === 'string' && ctx.heroes.some(h => h.hero_key === k))) throw new HttpError(400, 'Herói inválido.');
    ctx.p.tactics = { target, ginga, back };
    await commit(db, ctx.p, []);
    return json({ state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  // Tutorial: o cliente avisa que o jogador leu a dica (só avança; não paga nada).
  async 'POST /api/tutorial'(request, env) {
    const user = await requireUser(request, env);
    const { step } = await readBody(request);
    if (!Number.isInteger(step) || step < 1 || step > 20) throw new HttpError(400, 'Passo inválido.');
    await env.DB.prepare('UPDATE players SET tutorial = MAX(tutorial, ?) WHERE user_id = ?').bind(step, user.id).run();
    return json({ ok: true, tutorial: step });
  },

  // ---------- Serra do Roncador (torre) ----------
  async 'GET /api/tower'(request, env) {
    const user = await requireUser(request, env);
    const ctx = await loadPlayer(env.DB, user.id);
    const now = Date.now();
    const p = freshEvents(ctx.p, now);
    const f = p.tower_best + 1;
    const enemies = towerEnemies(f);
    return json({ name: TOWER.name, desc: TOWER.desc, season: p.tower_season, best: p.tower_best, floor: f, boss: f % 10 === 0,
      enemies, recPower: towerRecPower(f, POWER_TABLE.stages), winChance: winChance(ctx, enemies),
      reward: towerReward(f, goldPerMin(p)), resetsAt: towerResetAt(now), unlocked: p.stage_max >= 30 });
  },

  async 'POST /api/tower'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { floor } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    const now = Date.now();
    const p = freshEvents(ctx.p, now);
    if (p.stage_max < 30) throw new HttpError(400, 'A Serra do Roncador abre depois do estágio 30.');
    if (floor !== p.tower_best + 1) throw new HttpError(400, 'Suba um patamar de cada vez.');
    fightCooldown(p, now);
    const party = partyForBattle(ctx);
    if (!party.length) throw new HttpError(400, 'Monte uma party primeiro.');
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const battle = simulate(buildParty(party), buildEnemies(towerEnemies(floor)), seed);
    p.last_fight = now;
    let reward = null;
    if (battle.win) {
      reward = towerReward(floor, goldPerMin(p));
      p.tower_best = floor; p.tower_at = now;
      p.fitas += reward.fitas; p.gold += reward.gold; p.patacas += reward.patacas;
    }
    await commit(db, p, []);
    return json({ win: battle.win, units: battle.units, log: battle.log, reward, state: stateView(await loadPlayer(db, user.id), user, now) });
  },

  // ---------- Chefe da Semana ----------
  async 'GET /api/boss'(request, env) {
    const user = await requireUser(request, env);
    const ctx = await loadPlayer(env.DB, user.id);
    const now = Date.now();
    const p = freshEvents(ctx.p, now);
    const b = weeklyBoss(now);
    return json({ key: b.key, name: b.name, el: b.el, region: b.region, lore: BOSS_LORE[b.key] || '', triesLeft: BOSS_TRIES_PER_DAY - p.boss_tries,
      triesPerDay: BOSS_TRIES_PER_DAY, best: p.boss_best, tiers: BOSS_TIERS.map((t, i) => ({ dmg: t.dmg, reward: rewardValue(t.reward, 0), got: i < p.boss_tiers })),
      resets: nextResets(now), unlocked: p.stage_max >= 20 });
  },

  async 'POST /api/boss'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const ctx = await loadPlayer(db, user.id);
    const now = Date.now();
    const p = freshEvents(ctx.p, now);
    if (p.stage_max < 20) throw new HttpError(400, 'O Chefe da Semana abre depois do estágio 20.');
    if (p.boss_tries >= BOSS_TRIES_PER_DAY) throw new HttpError(400, 'Suas tentativas de hoje acabaram. Volte amanhã!');
    fightCooldown(p, now);
    const party = partyForBattle(ctx);
    if (!party.length) throw new HttpError(400, 'Monte uma party primeiro.');
    const b = weeklyBoss(now);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const battle = simulate(buildParty(party), buildEnemies([b.enemy]), seed);
    p.last_fight = now;
    p.boss_tries++;
    const damage = battle.damage;
    const paid = { gold: Math.round(goldPerMin(p) * 15), fitas: 2 };
    if (damage > p.boss_best) p.boss_best = damage;
    const tiers = [];
    while (p.boss_tiers < BOSS_TIERS.length && p.boss_best >= BOSS_TIERS[p.boss_tiers].dmg) {
      const t = BOSS_TIERS[p.boss_tiers++];
      tiers.push(t.dmg);
      for (const [k, v] of Object.entries(t.reward)) paid[k] = (paid[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(paid)) p[k] += v;
    await commit(db, p, []);
    return json({ damage, best: p.boss_best, tiers, paid, units: battle.units, log: battle.log,
      state: stateView(await loadPlayer(db, user.id), user, now) });
  },

  async 'GET /api/ranking'(request, env, url) {
    const user = await requireUser(request, env);
    const type = url.searchParams.get('type');
    const now = Date.now();
    let rows, me;
    if (type === 'tower') {
      const season = towerSeason(now);
      rows = await env.DB.prepare(`SELECT u.username AS name, p.tower_best AS score FROM players p JOIN users u ON u.id = p.user_id
        WHERE p.tower_season = ? AND p.tower_best > 0 AND u.is_admin = 0 ORDER BY p.tower_best DESC, p.tower_at ASC LIMIT 50`).bind(season).all();
      me = await env.DB.prepare('SELECT tower_best AS score FROM players WHERE user_id = ? AND tower_season = ?').bind(user.id, season).first();
    } else if (type === 'boss') {
      const week = weekKey(now);
      rows = await env.DB.prepare(`SELECT u.username AS name, p.boss_best AS score FROM players p JOIN users u ON u.id = p.user_id
        WHERE p.boss_week = ? AND p.boss_best > 0 AND u.is_admin = 0 ORDER BY p.boss_best DESC LIMIT 50`).bind(week).all();
      me = await env.DB.prepare('SELECT boss_best AS score FROM players WHERE user_id = ? AND boss_week = ?').bind(user.id, week).first();
    } else throw new HttpError(400, 'Ranking inválido.');
    return json({ type, top: rows.results, me: me?.score || 0, you: user.username });
  },

  // ---------- Rotina: missões, metas e presente de login ----------
  async 'POST /api/routine/claim'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { kind, id } = await readBody(request);
    if (!['daily', 'dailyAll', 'weekly', 'login'].includes(kind)) throw new HttpError(400, 'Pedido inválido.');
    if (id !== undefined && typeof id !== 'string') throw new HttpError(400, 'Pedido inválido.');
    const ctx = await loadPlayer(db, user.id);
    const now = Date.now();
    let paid;
    try { paid = claimRoutine(ctx.p, kind, id, now, goldPerMin(ctx.p)); }
    catch (e) { throw new HttpError(400, e.message); }
    await commit(db, ctx.p, []);
    return json({ paid, state: stateView(await loadPlayer(db, user.id), user, now) });
  },

  // ---------- Evolução, despertar e liberação de cópias ----------
  async 'POST /api/hero/evolve'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { hero } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    const h = ownedHero(ctx, hero);
    const stars = heroStarsOf(h);
    if (stars >= MAX_STARS) throw new HttpError(400, 'Esse herói já está no máximo de estrelas.');
    if (h.level < STAR_MAX_LEVEL[stars]) throw new HttpError(400, `Leve o herói ao nível ${STAR_MAX_LEVEL[stars]} antes de evoluir.`);
    if (stars + 1 >= ASCEND_STARS && ctx.p.stage_max < ASCEND_NEED_STAGE) throw new HttpError(400, `A Ascensão abre depois de vencer o estágio ${ASCEND_NEED_STAGE}.`);
    const cost = user.free ? { fitas: 0, gold: 0 } : EVOLVE_COST[stars];
    if (ctx.p.fitas < cost.fitas) throw new HttpError(400, 'Fitas insuficientes.');
    if (ctx.p.gold < cost.gold) throw new HttpError(400, 'Ouro insuficiente.');
    ctx.p.fitas -= cost.fitas; ctx.p.gold -= cost.gold;
    track(ctx.p, 'grow', 1);
    await commit(db, ctx.p, [db.prepare(`UPDATE heroes SET stars = ? WHERE user_id = ? AND hero_key = ? AND ${GUARD}`)
      .bind(stars + 1, user.id, h.hero_key, user.id, ctx.p.version)]);
    return json({ ok: true, stars: stars + 1, state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/hero/awaken'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { hero } = await readBody(request);
    const ctx = await loadPlayer(db, user.id);
    const h = ownedHero(ctx, hero);
    const a = h.awaken || 0;
    if (a >= AWAKEN_MAX) throw new HttpError(400, 'Esse herói já está totalmente desperto.');
    const copies = user.free ? 0 : 1;
    const gold = user.free ? 0 : awakenGold(a);
    if (h.dupes < copies) throw new HttpError(400, 'Precisa de uma cópia repetida desse herói (vem da Invocação).');
    if (ctx.p.gold < gold) throw new HttpError(400, 'Ouro insuficiente.');
    ctx.p.gold -= gold;
    track(ctx.p, 'grow', 1);
    await commit(db, ctx.p, [db.prepare(`UPDATE heroes SET awaken = awaken + 1, dupes = dupes - ? WHERE user_id = ? AND hero_key = ? AND dupes >= ? AND ${GUARD}`)
      .bind(copies, user.id, h.hero_key, copies, user.id, ctx.p.version)]);
    return json({ ok: true, awaken: a + 1, state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/hero/release'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { hero, count } = await readBody(request);
    if (!Number.isInteger(count) || count < 1 || count > 999) throw new HttpError(400, 'Quantidade inválida.');
    const ctx = await loadPlayer(db, user.id);
    const h = ownedHero(ctx, hero);
    if (h.dupes < count) throw new HttpError(400, 'Você não tem tantas cópias repetidas.');
    const fitas = count * RELEASE_FITAS[HEROES[h.hero_key].rarity];
    ctx.p.fitas += fitas;
    await commit(db, ctx.p, [db.prepare(`UPDATE heroes SET dupes = dupes - ? WHERE user_id = ? AND hero_key = ? AND dupes >= ? AND ${GUARD}`)
      .bind(count, user.id, h.hero_key, count, user.id, ctx.p.version)]);
    return json({ ok: true, fitas, state: stateView(await loadPlayer(db, user.id), user, Date.now()) });
  },

  async 'POST /api/summon'(request, env) {
    const user = await requireUser(request, env);
    const db = env.DB;
    const { banner, count } = await readBody(request);
    if (!['padrao', 'novato'].includes(banner) || ![1, 10].includes(count)) throw new HttpError(400, 'Invocação inválida.');
    const ctx = await loadPlayer(db, user.id);
    const { p, heroes } = ctx;
    let cost;
    if (banner === 'novato') {
      if (p.novato_got5 || p.novato_pulls + count > NOVATO_LIMIT) throw new HttpError(400, 'Banner de novato encerrado ou sem invocações suficientes.');
      cost = NOVATO_COST * count;
    } else {
      cost = count === 10 ? SUMMON10_COST : SUMMON_COST;
    }
    if (user.free) cost = 0;
    if (p.patacas < cost) throw new HttpError(400, 'Patacas insuficientes.');
    const now = Date.now();
    const results = rollMany(p, banner, count, secureRandom, festaFeatured(now));
    p.patacas -= cost;
    p.total_pulls += count;
    track(p, 'summon', count, now);
    const stmts = [];
    for (const r of results) {
      const owned = heroes.find(h => h.hero_key === r.hero_key);
      r.isNew = !owned;
      if (owned) owned.dupes++;
      else heroes.push({ user_id: user.id, hero_key: r.hero_key, level: 1, xp: 0, dupes: 0, created_at: now });
      stmts.push(db.prepare(
        `INSERT INTO heroes (user_id, hero_key, created_at) SELECT ?, ?, ? WHERE ${GUARD}
         ON CONFLICT(user_id, hero_key) DO UPDATE SET dupes = dupes + 1`
      ).bind(user.id, r.hero_key, now, user.id, p.version));
      stmts.push(db.prepare(
        `INSERT INTO summon_log (user_id, banner, hero_key, rarity, pity_at, at) SELECT ?, ?, ?, ?, ?, ? WHERE ${GUARD}`
      ).bind(user.id, banner, r.hero_key, r.rarity, r.pity_at, now, user.id, p.version));
    }
    await commit(db, p, stmts);
    return json({ results, state: stateView(await loadPlayer(db, user.id), user, now) });
  },
};
