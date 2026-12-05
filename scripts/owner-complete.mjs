// Completa o progresso da conta do dono (pedido de 05/12/2026): campanha 1–70, masmorras, Serra do Roncador
// até onde a party vence, marcos do Chefe da Semana, tutorial — pagando as recompensas de primeira vitória.
// node scripts/owner-complete.mjs > migrations/0015_owner_complete.sql
import { MAX_STAGE, stageInfo } from '../src/game/data.js';
import { DUNGEONS } from '../src/game/gear.js';
import { teamStats } from '../src/game/team.js';
import { simulate, buildParty, buildEnemies } from '../src/game/combat.js';
import { towerEnemies, towerReward, towerSeason, weeklyBoss, BOSS_TIERS } from '../src/game/events.js';
import { weekKey } from '../src/game/routine.js';
import { maxed } from './owner-optimize.mjs';

const OWNER = 'cirok4';
const PARTY = ['ravenna', 'ogum', 'caipora', 'garimpeiro'];
const TAC = { target: 'fraco', ginga: 'logo', back: ['garimpeiro'] };
const party = teamStats(PARTY.map(k => ({ ...maxed(k), tac: TAC, back: TAC.back.includes(k) })));
const wins = (enemies, n = 10) => { let w = 0; for (let i = 1; i <= n; i++) if (simulate(buildParty(party), buildEnemies(enemies), i * 7919).win) w++; return w / n; };

// Serra: sobe enquanto vence ao menos metade das vezes (como um jogador tentando de novo).
let floor = 0;
while (wins(towerEnemies(floor + 1)) >= 0.5) floor++;
// Chefe da Semana: melhor de 3 tentativas.
const now = Date.now();
const boss = weeklyBoss(now);
let dmg = 0;
for (let i = 1; i <= 3; i++) dmg = Math.max(dmg, simulate(buildParty(party), buildEnemies([boss.enemy]), i * 104729).damage);
const tiers = BOSS_TIERS.filter(t => dmg >= t.dmg);
const goldMin = stageInfo(MAX_STAGE).rate.gold;

const q = s => `'${String(s).replace(/'/g, "''")}'`;
const owner = `(SELECT id FROM users WHERE username = ${q(OWNER)})`;
const stages = Array.from({ length: MAX_STAGE }, (_, i) => { const fc = stageInfo(i + 1).firstClear; return `(${i + 1}, ${fc.patacas}, ${fc.gold})`; }).join(', ');
const towerRows = Array.from({ length: floor }, (_, i) => { const r = towerReward(i + 1, goldMin); return `(${i + 1}, ${r.patacas}, ${r.gold}, ${r.fitas})`; }).join(', ');
const tierRows = tiers.map((t, i) => `(${i}, ${t.reward.patacas || 0}, ${t.reward.fitas || 0}, ${t.reward.protecao || 0})`).join(', ');
const W = weekKey(now), SEASON = q(towerSeason(now));
// paga só o que ainda não foi pago: estágios acima do recorde, patamares acima do recorde do mês, marcos ainda não ganhos na semana
const sum = (rows, col, cond) => `COALESCE((SELECT SUM(${col}) FROM (VALUES ${rows}) WHERE ${cond}), 0)`;
const stageCond = 'column1 > players.stage_max';
const towerCond = `column1 > (CASE WHEN players.tower_season = ${SEASON} THEN players.tower_best ELSE 0 END)`;
const tierCond = `column1 >= (CASE WHEN players.boss_week = ${W} THEN players.boss_tiers ELSE 0 END)`;
const out = [
  `-- Progresso completo da conta do dono (pedido de 05/12/2026). Gerado por scripts/owner-complete.mjs.`,
  `-- Serra do Roncador: patamar ${floor} (temporada ${towerSeason(now)}). Chefe da Semana (${boss.name}): ${dmg} de dano, ${tiers.length} marcos.`,
  `UPDATE players SET`,
  `  patacas = patacas + ${sum(stages, 'column2', stageCond)} + ${sum(towerRows, 'column2', towerCond)}${tierRows ? ` + ${sum(tierRows, 'column2', tierCond)}` : ''},`,
  `  gold = gold + ${sum(stages, 'column3', stageCond)} + ${sum(towerRows, 'column3', towerCond)},`,
  `  fitas = fitas + ${sum(towerRows, 'column4', towerCond)}${tierRows ? ` + ${sum(tierRows, 'column3', tierCond)}` : ''},`,
  `  protecao = protecao + ${tierRows ? sum(tierRows, 'column4', tierCond) : 0}`,
  `  WHERE user_id = ${owner};`,
  `UPDATE players SET stage_max = ${MAX_STAGE}, farm_stage = ${MAX_STAGE}, tutorial = 20,`,
  `  dungeon_max = ${q(JSON.stringify(Object.fromEntries(Object.keys(DUNGEONS).map(k => [k, 10]))))},`,
  `  tower_best = MAX(CASE WHEN tower_season = ${SEASON} THEN tower_best ELSE 0 END, ${floor}), tower_season = ${SEASON}, tower_at = CAST(strftime('%s','now') AS INTEGER) * 1000,`,
  `  boss_best = MAX(CASE WHEN boss_week = ${W} THEN boss_best ELSE 0 END, ${dmg}), boss_tiers = MAX(CASE WHEN boss_week = ${W} THEN boss_tiers ELSE 0 END, ${tiers.length}), boss_week = ${W},`,
  `  version = version + 1`,
  `  WHERE user_id = ${owner};`,
  `INSERT INTO admin_log (admin_id, target_id, action, detail, at) SELECT id, id, 'complete-progress', ${q(JSON.stringify({ stage: MAX_STAGE, tower: floor, bossDmg: dmg, via: 'migration 0015' }))}, CAST(strftime('%s','now') AS INTEGER) * 1000 FROM users WHERE username = ${q(OWNER)};`,
];
console.log(out.join('\n'));
console.error(`torre ${floor} · chefe ${boss.name} ${dmg} (${tiers.length} marcos)`);
