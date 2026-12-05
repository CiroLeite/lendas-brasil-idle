// Conteúdo repetível do fim de jogo: a Serra do Roncador (torre sem fim, temporada mensal)
// e o Chefe da Semana (dano contra um chefe gigante, com ranking).
import { REGIONS, BOSSES, MOBS, stageScale, lateScale, mobsOf, scaleMob, regionOf } from './data.js';

// A Serra usa só as 5 regiões e os 7 chefes do jogo base, na curva original (não muda com as expansões).
const TOWER_REGIONS = REGIONS.filter(r => !r.expansion);
const TOWER_BOSSES = Object.entries(BOSSES).filter(([n]) => Number(n) <= 70).map(([, b]) => b);
const BASE_STAGES = 70;
import { dayKey, weekKey } from './routine.js';

// ---------- Serra do Roncador ----------
export const TOWER = {
  name: 'Serra do Roncador',
  desc: 'Dizem que no alto da Serra do Roncador, no Mato Grosso, existe uma passagem para outro mundo. Cada patamar é guardado por assombrações de todo o Brasil, cada vez mais fortes, e ninguém chegou ao topo. A subida recomeça no dia 1º de cada mês.',
  startEq: 14, // o patamar 1 equivale ao estágio 15 da campanha
};
export const towerSeason = now => dayKey(now).slice(0, 7); // AAAA-MM
export const towerEq = f => TOWER.startEq + f;

export function towerEnemies(f) {
  const eq = towerEq(f);
  const s = lateScale(eq);
  const region = TOWER_REGIONS[Math.floor((f - 1) / 10) % TOWER_REGIONS.length];
  const pool = mobsOf(region.id);
  if (f % 10 === 0) {
    const b = TOWER_BOSSES[(f / 10 - 1) % TOWER_BOSSES.length];
    return [scaleMob(b, s * 0.45), ...pool.slice(0, 2).map(k => scaleMob({ ...MOBS[k], key: k }, s * 0.7))];
  }
  return [0, 1, 2, 3].map(i => {
    const k = pool[(f * 7 + i * 3) % pool.length];
    return scaleMob({ ...MOBS[k], key: k }, s * 1.05);
  });
}

// Primeira vez no patamar (em cada temporada): Fitas e ouro sempre; patacas a cada 5 patamares.
export function towerReward(f, goldPerMin) {
  return {
    fitas: 3 + Math.floor(f / 10),
    gold: Math.round(goldPerMin * (20 + f)),
    patacas: f % 5 === 0 ? (f % 10 === 0 ? 50 : 20) : 0,
  };
}

// Poder recomendado aproximado: usa a tabela da campanha e estende a curva depois do estágio 70.
export function towerRecPower(f, table) {
  const eq = towerEq(f);
  if (eq < BASE_STAGES) return table[eq];
  return Math.round(table[BASE_STAGES - 1] * lateScale(eq) / lateScale(BASE_STAGES - 1) / 10) * 10;
}

// ---------- Chefe da Semana ----------
export const BOSS_TRIES_PER_DAY = 3;
export const BOSS_HP = 999_999_999;
// Marcos de dano da semana: ao passar de cada um, a recompensa é paga na hora (uma vez por semana).
export const BOSS_TIERS = [
  { dmg: 15_000, reward: { patacas: 20, fitas: 5 } },
  { dmg: 60_000, reward: { patacas: 30, fitas: 10 } },
  { dmg: 150_000, reward: { patacas: 50, fitas: 15 } },
  { dmg: 300_000, reward: { patacas: 70, fitas: 25 } },
  { dmg: 500_000, reward: { patacas: 100, fitas: 40, protecao: 1 } },
];

export function weeklyBoss(now) {
  const list = Object.entries(BOSSES).filter(([n]) => Number(n) <= BASE_STAGES); // rodízio fixo: expansões não mudam o chefe da semana
  const [stage, b] = list[weekKey(now) % list.length];
  // força fixa (igual para todos, para o ranking ser justo): ataque e defesa de um chefe do estágio 50
  const m = scaleMob(b, stageScale(50) * 0.4);
  return { key: b.key, name: b.name, el: b.el, region: regionOf(Number(stage))?.id || 'sertao', enemy: { ...m, hp: BOSS_HP } };
}

// Estado do jogador no evento, já renovado para o dia/semana/mês atuais.
export function freshEvents(p, now) {
  const season = towerSeason(now), week = weekKey(now), day = dayKey(now);
  if (p.tower_season !== season) Object.assign(p, { tower_season: season, tower_best: 0, tower_at: 0 });
  if (p.boss_week !== week) Object.assign(p, { boss_week: week, boss_best: 0, boss_tiers: 0 });
  if (p.boss_day !== day) Object.assign(p, { boss_day: day, boss_tries: 0 });
  return p;
}
