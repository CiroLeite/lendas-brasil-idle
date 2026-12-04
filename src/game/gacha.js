// Gacha justo: chances públicas, pity de 5★ que não zera entre banners,
// banner de novato com 5★ garantido nas primeiras 30, e 10x garante pelo menos um 4★.
import { HEROES, RATES, PITY_5, NOVATO_LIMIT, LIMITED } from './data.js';

export function secureRandom() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 4294967296;
}

// featured: heróis em destaque (festas). Metade das vezes que sai uma raridade, vem um herói em destaque dela.
function pickHeroOfRarity(rarity, rand, featured = []) {
  const pool = Object.keys(HEROES).filter(k => HEROES[k].rarity === rarity && !HEROES[k].limited);
  const hot = featured.filter(k => pool.includes(k));
  if (hot.length && rand() < 0.5) return hot[Math.floor(rand() * hot.length)];
  return pool[Math.floor(rand() * pool.length)];
}

/**
 * state: { pity5, novato_pulls, novato_got5 }  (alterado no lugar)
 * banner: 'padrao' | 'novato'
 */
export function rollMany(state, banner, count, rand = secureRandom, featured = []) {
  const results = [];
  for (let i = 0; i < count; i++) {
    state.pity5++;
    let rarity;
    const r = rand();
    // edição limitada: uma fatia minúscula do começo do sorteio (não muda a chance total de 5★)
    let limitedEdge = 0, limitedHit = null;
    for (const [k, l] of Object.entries(LIMITED)) {
      if (!l.active) continue;
      if (!limitedHit && r >= limitedEdge && r < limitedEdge + l.rate) limitedHit = k;
      limitedEdge += l.rate;
    }
    if (limitedHit) {
      const pityAt = state.pity5;
      state.pity5 = 0;
      if (banner === 'novato') { state.novato_pulls++; state.novato_got5 = 1; }
      results.push({ hero_key: limitedHit, rarity: 5, pity_at: pityAt, limited: true });
      continue;
    }
    if (state.pity5 >= PITY_5) rarity = 5;
    else if (r < RATES[5]) rarity = 5;
    else if (r < RATES[5] + RATES[4]) rarity = 4;
    else rarity = 3;

    if (banner === 'novato') {
      state.novato_pulls++;
      if (!state.novato_got5 && state.novato_pulls >= NOVATO_LIMIT) rarity = 5;
    }
    // 10x: a última garante 4★ ou mais se nenhuma veio
    if (count === 10 && i === 9 && results.every(x => x.rarity === 3) && rarity === 3) rarity = 4;

    const pityAt = state.pity5;
    if (rarity === 5) {
      state.pity5 = 0;
      if (banner === 'novato') state.novato_got5 = 1;
    }
    results.push({ hero_key: pickHeroOfRarity(rarity, rand, featured), rarity, pity_at: pityAt });
  }
  return results;
}
