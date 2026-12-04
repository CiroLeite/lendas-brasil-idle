// Regras de progresso do jogador: idle/offline, XP, níveis e atributos finais.
import { HEROES, STAR_MAX_LEVEL, MAX_STARS, EVOLVE_COST, AWAKEN_MAX, awakenGold, RELEASE_FITAS, heroStarsOf, OFFLINE_CAP_MS, stageInfo, xpToNext, heroStats, CLASSES } from './data.js';
import { fullStats } from './gear.js';

// Calcula o que a party juntou desde a última coleta (máximo de 12 h).
export function pendingIdle(player, now) {
  const elapsed = Math.max(0, now - player.last_claim);
  const minutes = Math.floor(Math.min(elapsed, OFFLINE_CAP_MS) / 60000);
  const capped = elapsed >= OFFLINE_CAP_MS;
  if (player.stage_max < 1 || minutes < 1) {
    return { minutes: 0, gold: 0, xp: 0, minerio: 0, fitas: 0, elapsed, capped, newLastClaim: player.last_claim };
  }
  const st = stageInfo(Math.min(player.farm_stage, player.stage_max));
  return {
    minutes,
    gold: st.rate.gold * minutes,
    xp: st.rate.xp * minutes,
    minerio: Math.floor(st.rate.minerio * minutes),
    fitas: Math.floor(st.rate.fitas * minutes),
    elapsed,
    capped,
    // se passou do limite, o excedente se perde; senão, guarda a fração de minuto
    newLastClaim: capped ? now : player.last_claim + minutes * 60000,
  };
}

export function applyXp(hero, xp) {
  const max = maxLevelOf(hero);
  let level = hero.level;
  let cur = hero.xp + xp;
  while (level < max && cur >= xpToNext(level)) {
    cur -= xpToNext(level);
    level++;
  }
  if (level >= max) cur = 0;
  return { level, xp: cur, gained: level - hero.level };
}

export const maxLevelOf = h => STAR_MAX_LEVEL[heroStarsOf(h)];
const baseOf = h => heroStats(h.hero_key, h.level, heroStarsOf(h), h.awaken || 0);

export function heroFull(h, items, album) {
  const mine = items.filter(i => i.hero_key === h.hero_key);
  return fullStats(baseOf(h), mine, album);
}

// O que falta para evoluir ou despertar (o servidor decide; o cliente só mostra).
export function progressInfo(h) {
  const stars = heroStarsOf(h);
  const awaken = h.awaken || 0;
  return {
    evolve: stars < MAX_STARS ? { to: stars + 1, ...EVOLVE_COST[stars], needLevel: STAR_MAX_LEVEL[stars], toMaxLevel: STAR_MAX_LEVEL[stars + 1] } : null,
    awaken: awaken < AWAKEN_MAX ? { to: awaken + 1, gold: awakenGold(awaken), copies: 1 } : null,
    releaseFitas: RELEASE_FITAS[HEROES[h.hero_key].rarity],
  };
}

export function publicHero(h, items, album) {
  const d = HEROES[h.hero_key];
  const stats = heroFull(h, items, album);
  return {
    key: h.hero_key, name: d.name, short: d.short, cls: d.cls, clsName: CLASSES[d.cls].name, role: CLASSES[d.cls].role,
    el: d.el, rarity: d.rarity, stars: heroStarsOf(h), awaken: h.awaken || 0, level: h.level, xp: h.xp, xpNext: xpToNext(h.level),
    maxLevel: maxLevelOf(h), dupes: h.dupes, progress: progressInfo(h),
    base: baseOf(h),
    stats,
    power: powerOf(stats),
  };
}

export function powerOf(stats) {
  return Math.round(stats.hp / 10 + stats.atk * 2 + stats.def * 1.5 + stats.spd + stats.crit * 3 + stats.cdmg);
}
