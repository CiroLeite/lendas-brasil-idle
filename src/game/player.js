// Regras de progresso do jogador: idle/offline, XP e níveis.
import { HEROES, RARITY_MAX_LEVEL, OFFLINE_CAP_MS, stageInfo, xpToNext, heroStats, CLASSES } from './data.js';

// Calcula o que a party juntou desde a última coleta (máximo de 12 h).
export function pendingIdle(player, now) {
  const elapsed = Math.max(0, now - player.last_claim);
  const capped = Math.min(elapsed, OFFLINE_CAP_MS);
  const minutes = Math.floor(capped / 60000);
  if (player.stage_max < 1 || minutes < 1) {
    return { minutes: 0, gold: 0, xp: 0, elapsed, capped: elapsed >= OFFLINE_CAP_MS, newLastClaim: player.last_claim };
  }
  const st = stageInfo(Math.min(player.farm_stage, player.stage_max));
  return {
    minutes,
    gold: st.rate.gold * minutes,
    xp: st.rate.xp * minutes,
    elapsed,
    capped: elapsed >= OFFLINE_CAP_MS,
    // se passou do limite, o excedente se perde; senão, guarda a fração de minuto
    newLastClaim: elapsed >= OFFLINE_CAP_MS ? now : player.last_claim + minutes * 60000,
  };
}

export function applyXp(hero, xp) {
  const max = RARITY_MAX_LEVEL[HEROES[hero.hero_key].rarity];
  let level = hero.level;
  let cur = hero.xp + xp;
  while (level < max && cur >= xpToNext(level)) {
    cur -= xpToNext(level);
    level++;
  }
  if (level >= max) cur = 0;
  return { level, xp: cur, gained: level - hero.level };
}

export function publicHero(h) {
  const d = HEROES[h.hero_key];
  return {
    key: h.hero_key, name: d.name, short: d.short, cls: d.cls, clsName: CLASSES[d.cls].name, role: CLASSES[d.cls].role,
    el: d.el, rarity: d.rarity, level: h.level, xp: h.xp, xpNext: xpToNext(h.level),
    maxLevel: RARITY_MAX_LEVEL[d.rarity], dupes: h.dupes, stats: heroStats(h.hero_key, h.level),
  };
}

export function partyPower(heroes) {
  return heroes.reduce((s, h) => {
    const st = heroStats(h.hero_key, h.level);
    return s + Math.round(st.hp / 10 + st.atk * 2 + st.def * 1.5 + st.spd);
  }, 0);
}
