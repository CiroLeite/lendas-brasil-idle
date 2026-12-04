// Simulador de economia: joga N dias como diferentes perfis de jogador, usando as regras reais
// do jogo (combate, gacha, curva, custos) e um modelo simplificado de equipamento.
// Uso: node scripts/economy-sim.mjs [dias=30] [semente=1]
import { simulate, buildParty, buildEnemies } from '../src/game/combat.js';
import { teamStats } from '../src/game/team.js';
import {
  HEROES, STARTER_HEROES, STARTING_PATACAS, SUMMON_COST, SUMMON10_COST, MAX_STAGE, stageInfo, heroStats,
  EVOLVE_COST, STAR_MAX_LEVEL, heroStarsOf, xpToNext,
} from '../src/game/data.js';
import { fullStats, patuaUpgradeCost, refineCost, refineChance, STICKERS } from '../src/game/gear.js';
import { rollMany } from '../src/game/gacha.js';
import { powerOf } from '../src/game/player.js';
import { DAILY, DAILY_ALL, WEEKLY, LOGIN } from '../src/game/routine.js';
import { BOSS_TIERS, towerEnemies } from '../src/game/events.js';

const DAYS = Number(process.argv[2] || 30);
const SEED = Number(process.argv[3] || 1);

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Perfis. idleH: horas de idle coletadas por dia (o limite é 12 h por coleta).
const PROFILES = {
  casual: { name: 'Casual grátis', idleH: 16, claims: 2, dungeonRuns: 12, dailyDone: 3, dailyAll: false, weekly: 0.4, bossTries: 1, tower: false, buyPatacas: 0 },
  dedicado: { name: 'Dedicado grátis', idleH: 22, claims: 4, dungeonRuns: 40, dailyDone: 5, dailyAll: true, weekly: 1, bossTries: 3, tower: true, buyPatacas: 0 },
  pagante: { name: 'Pagante (≈ 300 patacas/dia)', idleH: 22, claims: 4, dungeonRuns: 40, dailyDone: 5, dailyAll: true, weekly: 1, bossTries: 3, tower: true, buyPatacas: 300 },
};

const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const patacasOf = rw => rw.patacas || 0;

// Equipamento modelado: raridade dos patuás sobe com as masmorras; nível dos patuás e refino sobem com ouro.
function gearItems(g) {
  const subs = [{ s: 'atk_pct', v: 3 + 2 * g.pr }, { s: 'crit', v: 2 + 2 * g.pr }, { s: 'spd', v: 2 + g.pr }];
  const p = (slot, main, set) => ({ kind: 'patua', slot: String(slot), main, set_key: set, rarity: g.pr, level: g.pl, subs });
  return [p(1, 'atk', 'facao'), p(2, 'atk_pct', 'facao'), p(3, 'def', 'mandacaru'), p(4, 'hp_pct', 'mandacaru'), p(5, 'hp', 'gaviao'), p(6, 'atk_pct', 'gaviao'),
    ...['arma', 'armadura', 'acessorio'].map(slot => ({ kind: 'equip', slot, rarity: Math.min(4, 1 + Math.floor(g.pr / 1.5)), level: g.ref, subs: [], sticker: null }))];
}

function run(profKey) {
  const P = PROFILES[profKey];
  const rand = rng(SEED * 7919 + profKey.length);
  const s = { patacas: STARTING_PATACAS, gold: 0, fitas: 0, minerio: 10, stage: 0, pity5: 0, novato_pulls: 0, novato_got5: 0,
    heroes: {}, runs: 0, gear: { pr: 1, pl: 0, ref: 0 }, tower: 0, pulls: 0, patacasIn: 0, patacasBought: 0, goldSpent: 0 };
  for (const k of STARTER_HEROES) s.heroes[k] = { hero_key: k, level: 1, xp: 0, stars: 0, awaken: 0, dupes: 0 };
  const album = () => { const n = Math.round(Object.keys(STICKERS).length * Math.min(1, s.stage / MAX_STAGE)); return { hp_pct: n, atk_pct: 3 * Math.floor(n / 6) }; };
  const statsOf = h => fullStats(heroStats(h.hero_key, h.level, heroStarsOf(h), h.awaken), gearItems(s.gear), album());
  const party = () => Object.values(s.heroes).map(h => ({ h, stats: statsOf(h) }))
    .sort((a, b) => powerOf(b.stats) - powerOf(a.stats)).slice(0, 4)
    .map(x => ({ hero_key: x.h.hero_key, level: x.h.level, awaken: x.h.awaken, stats: x.stats }));
  const winRate = (enemies, sims = 8) => {
    const pt = teamStats(party());
    let w = 0; for (let i = 1; i <= sims; i++) if (simulate(buildParty(pt), buildEnemies(enemies), Math.floor(rand() * 1e9)).win) w++;
    return w / sims;
  };
  const rows = [];
  for (let day = 1; day <= DAYS; day++) {
    const farm = Math.max(1, s.stage);
    const rate = stageInfo(farm).rate;
    const minutes = P.idleH * 60;
    // idle
    s.gold += rate.gold * minutes; s.fitas += Math.floor(rate.fitas * minutes); s.minerio += Math.floor(rate.minerio * minutes);
    const xp = rate.xp * minutes;
    for (const ph of party()) {
      const h = s.heroes[ph.hero_key];
      let cur = h.xp + xp; const max = STAR_MAX_LEVEL[heroStarsOf(h)];
      while (h.level < max && cur >= xpToNext(h.level)) { cur -= xpToNext(h.level); h.level++; }
      h.xp = h.level >= max ? 0 : cur;
    }
    // rotina
    const daily = DAILY.slice(0, P.dailyDone).reduce((a, m) => a + patacasOf(m.reward), 0) + (P.dailyAll ? patacasOf(DAILY_ALL.reward) : 0);
    const login = patacasOf(LOGIN[(day - 1) % 7]);
    const weekly = day % 7 === 0 ? Math.round(WEEKLY.reduce((a, m) => a + patacasOf(m.reward), 0) * P.weekly) : 0;
    let inc = daily + login + weekly;
    s.fitas += P.dailyAll ? 20 : 5;
    // masmorras: Fitas, minério e ouro; raridade dos patuás melhora com o tempo
    s.runs += P.dungeonRuns;
    const floor = Math.min(10, 3 + Math.floor(s.runs / 80));
    s.fitas += P.dungeonRuns * (floor >= 7 ? 2 : 1); s.minerio += P.dungeonRuns * (2 + floor); s.gold += P.dungeonRuns * 60 * floor;
    s.gear.pr = Math.min(5, 1 + Math.floor(s.runs / 90) + (s.stage >= 33 ? 1 : 0));
    // campanha: avança enquanto vence ~60%
    let pushed = 0;
    while (s.stage < MAX_STAGE && pushed < 12 && winRate(stageInfo(s.stage + 1).enemies) >= 0.6) {
      s.stage++; pushed++;
      const fc = stageInfo(s.stage).firstClear; inc += fc.patacas; s.gold += fc.gold;
    }
    // chefe da semana: marcos pagos no 1º dia da semana (aproximação pelo estágio)
    if (day % 7 === 1 && s.stage >= 20) {
      const tiers = s.stage >= 70 ? 5 : s.stage >= 60 ? 4 : s.stage >= 45 ? 3 : s.stage >= 30 ? 2 : 1;
      inc += BOSS_TIERS.slice(0, tiers).reduce((a, t) => a + patacasOf(t.reward), 0);
    }
    s.fitas += P.bossTries * 2;
    // torre (mensal): sobe enquanto vence
    if (P.tower && s.stage >= 30) {
      if (day % 30 === 1) s.tower = 0;
      let climbs = 0;
      while (climbs < 15 && winRate(towerEnemies(s.tower + 1), 6) >= 0.6) {
        s.tower++; climbs++; s.fitas += 3 + Math.floor(s.tower / 10);
        if (s.tower % 5 === 0) inc += s.tower % 10 === 0 ? 50 : 20;
      }
    }
    s.patacasIn += inc; s.patacas += inc;
    s.patacas += P.buyPatacas; s.patacasBought += P.buyPatacas;
    // invocação: 10x sempre que dá
    while (s.patacas >= SUMMON10_COST) {
      s.patacas -= SUMMON10_COST; s.pulls += 10;
      for (const r of rollMany(s, 'padrao', 10, rand)) {
        if (s.heroes[r.hero_key]) s.heroes[r.hero_key].dupes++;
        else s.heroes[r.hero_key] = { hero_key: r.hero_key, level: 1, xp: 0, stars: 0, awaken: 0, dupes: 0 };
      }
    }
    // gastos de ouro: refino seguro (+10), níveis de patuá, evolução e despertar da party
    const spend = c => { if (s.gold >= c) { s.gold -= c; s.goldSpent += c; return true; } return false; };
    let changed = true;
    while (changed) {
      changed = false;
      if (s.gear.ref < 10 && s.minerio >= 12 * refineCost(s.gear.ref + 1).minerio && spend(12 * refineCost(s.gear.ref + 1).gold)) { s.minerio -= 12 * refineCost(s.gear.ref + 1).minerio; s.gear.ref++; changed = true; }
      if (s.gear.pl < 12 && spend(24 * patuaUpgradeCost({ level: s.gear.pl, rarity: s.gear.pr }))) { s.gear.pl++; changed = true; }
      if (s.gear.ref >= 10 && s.gear.ref < 15) {
        const t = s.gear.ref + 1, c = refineCost(t), k = 12 / refineChance(t);
        if (s.minerio >= c.minerio * k && spend(c.gold * k)) { s.minerio -= Math.round(c.minerio * k); s.gear.ref++; changed = true; }
      }
      for (const ph of party()) {
        const h = s.heroes[ph.hero_key], st = heroStarsOf(h);
        if (st < 6 && h.level >= STAR_MAX_LEVEL[st] && s.fitas >= EVOLVE_COST[st].fitas && spend(EVOLVE_COST[st].gold)) { s.fitas -= EVOLVE_COST[st].fitas; h.stars = st + 1; changed = true; }
        if (h.awaken < 5 && h.dupes > 0 && spend(20000 * (h.awaken + 1))) { h.dupes--; h.awaken++; changed = true; }
      }
    }
    const pt = teamStats(party());
    rows.push({ day, stage: s.stage, tower: s.tower, power: pt.reduce((a, x) => a + powerOf(x.stats), 0), pulls: s.pulls,
      five: Object.keys(s.heroes).filter(k => HEROES[k].rarity === 5).length, heroes: Object.keys(s.heroes).length,
      party: party().map(x => `${HEROES[x.hero_key].short}${heroStarsOf(s.heroes[x.hero_key])}★`).join(' '),
      gold: Math.round(s.gold), fitas: s.fitas, patacasIn: s.patacasIn, gear: `${s.gear.pr}★ +${s.gear.pl} / refino +${s.gear.ref}` });
  }
  return { P, rows, s };
}

const pick = [1, 2, 3, 5, 7, 10, 14, 21, 30, 45, 60, 90].filter(d => d <= DAYS);
for (const k of Object.keys(PROFILES)) {
  const { P, rows, s } = run(k);
  console.log(`\n=== ${P.name} ===`);
  console.log('dia  estágio torre  poder   invoc. 5★  heróis  ouro guardado  Fitas  patacas ganhas  equipamento       party');
  for (const r of rows.filter(r => pick.includes(r.day)))
    console.log(`${String(r.day).padStart(3)}  ${String(r.stage).padStart(7)} ${String(r.tower).padStart(5)}  ${String(r.power).padStart(6)}  ${String(r.pulls).padStart(5)} ${String(r.five).padStart(3)}  ${String(r.heroes).padStart(6)}  ${String(r.gold).padStart(13)}  ${String(r.fitas).padStart(5)}  ${String(r.patacasIn).padStart(14)}  ${r.gear.padEnd(17)} ${r.party}`);
  const d70 = rows.find(r => r.stage >= MAX_STAGE);
  console.log(`Chegou ao 70: ${d70 ? `dia ${d70.day}` : 'não'} · patacas grátis/semana: ${Math.round(s.patacasIn / DAYS * 7)} · compradas: ${s.patacasBought} · ouro gasto: ${Math.round(s.goldSpent).toLocaleString('pt-BR')}`);
}
