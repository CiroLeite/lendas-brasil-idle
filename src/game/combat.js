// Simulador de combate. Roda só no servidor, com semente aleatória gerada no servidor.
// Devolve o resultado e um registro (log) que o cliente apenas anima.
import { CLASSES, heroStats, elementMultiplier, HEROES } from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_ACTIONS = 160;
const GINGA_MAX = 100;

export function buildParty(partyHeroes) {
  // partyHeroes: [{hero_key, level, stats?}] — stats já com patuás e equipamentos, se houver
  return partyHeroes.map((h, i) => {
    const s = h.stats || { ...heroStats(h.hero_key, h.level), crit: 10, cdmg: 50 };
    const def = HEROES[h.hero_key];
    return unit(`h${i}`, 'ally', def.name, def.el, s, def.cls, h.hero_key);
  });
}

export function buildEnemies(enemies) {
  return enemies.map((e, i) => unit(`e${i}`, 'enemy', e.name, e.el, e, null, null, e.boss));
}

function unit(id, side, name, el, s, cls, key, boss = false) {
  return { id, side, name, el, cls, key, boss,
    hp: s.hp, maxHp: s.hp, atk: s.atk, def: s.def, spd: s.spd, crit: s.crit ?? 5, cdmg: s.cdmg ?? 50,
    gauge: 0, cd: 0, ginga: 0, buffs: [], actions: 0 };
}

function has(u, type) { return u.buffs.some(b => b.type === type); }
function effAtk(u) { return u.atk * (has(u, 'atk_up') ? 1.3 : 1); }
function effDef(u) {
  let d = u.def;
  if (has(u, 'def_up')) d *= 1.4;
  if (has(u, 'def_break')) d *= 0.6;
  return d;
}
function effSpd(u) { return u.spd * (has(u, 'slow') ? 0.7 : 1) * (has(u, 'spd_up') ? 1.3 : 1); }
function addBuff(u, type, turns, val = 0) {
  u.buffs = u.buffs.filter(b => b.type !== type);
  u.buffs.push({ type, turns, val });
}

export function simulate(allies, enemies, seed) {
  const R = rng(seed);
  const all = [...allies, ...enemies];
  const log = [];
  const snapshot = all.map(u => ({ id: u.id, side: u.side, name: u.name, el: u.el, cls: u.cls, key: u.key,
    boss: u.boss, hp: u.hp, maxHp: u.maxHp }));
  const alive = side => all.filter(u => u.side === side && u.hp > 0);

  function hit(att, tgt, mult, ev) {
    const em = elementMultiplier(att.el, tgt.el);
    const crit = R() < att.crit / 100;
    const variance = 0.9 + R() * 0.2;
    const marked = has(tgt, 'marked') ? 1.25 : 1;
    let dmg = effAtk(att) * mult * (100 / (100 + effDef(tgt))) * em * variance * (crit ? 1 + att.cdmg / 100 : 1) * marked * 3;
    dmg = Math.max(1, Math.round(dmg));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    tgt.ginga = Math.min(GINGA_MAX, tgt.ginga + 8);
    ev.hits.push({ t: tgt.id, dmg, crit, adv: em > 1 ? 1 : em < 1 ? -1 : 0, hp: tgt.hp });
    if (tgt.hp === 0) ev.deaths.push(tgt.id);
  }
  function heal(src, tgt, amount, ev) {
    const v = Math.round(amount);
    tgt.hp = Math.min(tgt.maxHp, tgt.hp + v);
    ev.heals.push({ t: tgt.id, v, hp: tgt.hp });
  }
  function pickTarget(att) {
    const foes = alive(att.side === 'ally' ? 'enemy' : 'ally');
    if (!foes.length) return null;
    if (att.side === 'enemy') {
      const taunter = foes.find(f => has(f, 'taunt'));
      if (taunter) return taunter;
      return foes[Math.floor(R() * foes.length)];
    }
    // party foca o inimigo mais fraco
    return foes.reduce((a, b) => (a.hp < b.hp ? a : b));
  }

  let actions = 0;
  let winner = null;
  while (actions < MAX_ACTIONS) {
    if (!alive('ally').length) { winner = 'enemy'; break; }
    if (!alive('enemy').length) { winner = 'ally'; break; }
    // barra de turno (ATB): quem enche primeiro age
    let actor = null;
    while (!actor) {
      for (const u of all) if (u.hp > 0) u.gauge += effSpd(u);
      const ready = all.filter(u => u.hp > 0 && u.gauge >= 1000);
      if (ready.length) actor = ready.reduce((a, b) => (a.gauge > b.gauge ? a : b));
    }
    actor.gauge -= 1000;
    actions++;
    actor.actions++;
    const ev = { a: actor.id, kind: 'atk', name: 'Ataque', hits: [], heals: [], buffs: [], deaths: [] };

    // dano contínuo no começo do turno
    const dot = actor.buffs.find(b => b.type === 'dot');
    if (dot) {
      const d = Math.max(1, Math.round(dot.val));
      actor.hp = Math.max(0, actor.hp - d);
      ev.dot = { dmg: d, hp: actor.hp };
      if (actor.hp === 0) {
        ev.deaths.push(actor.id);
        ev.kind = 'dot';
        log.push(ev);
        continue;
      }
    }

    if (actor.side === 'ally') allyAct(actor, ev);
    else enemyAct(actor, ev);

    actor.ginga = Math.min(GINGA_MAX, actor.ginga + (ev.kind === 'ginga' ? 0 : 20));
    if (actor.cd > 0 && ev.kind !== 'skill') actor.cd--;
    actor.buffs = actor.buffs.map(b => ({ ...b, turns: b.turns - 1 })).filter(b => b.turns > 0);
    ev.g = actor.ginga;
    log.push(ev);
  }
  if (!winner) winner = 'enemy'; // estourou o tempo: derrota

  function allyAct(u, ev) {
    const cls = CLASSES[u.cls];
    const allies = alive('ally');
    const foes = alive('enemy');
    if (u.ginga >= GINGA_MAX) {
      u.ginga = 0;
      ev.kind = 'ginga';
      if (u.cls === 'rezadeira') {
        ev.name = 'Reza Forte';
        for (const a of allies) heal(u, a, effAtk(u) * 2.2, ev);
      } else {
        ev.name = 'Golpe de Ginga';
        const t = pickTarget(u);
        hit(u, t, 2.6, ev);
      }
      return;
    }
    if (u.cd === 0) {
      const s = cls.skill;
      let used = true;
      switch (s.id) {
        case 'aboio':
          addBuff(u, 'taunt', 2); addBuff(u, 'def_up', 2);
          ev.buffs.push({ t: u.id, b: 'taunt' }, { t: u.id, b: 'def_up' });
          hit(u, pickTarget(u), 0.8, ev);
          break;
        case 'desafio': {
          for (const a of allies) { addBuff(a, 'atk_up', 3); ev.buffs.push({ t: a.id, b: 'atk_up' }); }
          const t = pickTarget(u); addBuff(t, 'def_break', 2); ev.buffs.push({ t: t.id, b: 'def_break' });
          hit(u, t, 1.0, ev);
          break;
        }
        case 'benzimento': {
          const hurt = allies.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b));
          if (hurt.hp / hurt.maxHp > 0.75) { used = false; break; }
          heal(u, hurt, effAtk(u) * 3.2, ev);
          hurt.buffs = hurt.buffs.filter(b => !['dot', 'slow', 'def_break'].includes(b.type));
          break;
        }
        case 'martelo': {
          const t = pickTarget(u);
          hit(u, t, 1.3, ev);
          if (t.hp > 0) hit(u, t, 1.3, ev);
          break;
        }
        case 'tarrafa':
          for (const f of foes) { hit(u, f, 0.75, ev); if (f.hp > 0) { addBuff(f, 'slow', 2); ev.buffs.push({ t: f.id, b: 'slow' }); } }
          break;
        case 'roda':
          for (const a of allies) {
            addBuff(a, 'spd_up', 2); ev.buffs.push({ t: a.id, b: 'spd_up' });
            heal(u, a, effAtk(u) * 0.9, ev);
          }
          break;
        case 'rima':
          // acerta todos; quem está abaixo da metade da vida leva mais
          for (const f of foes) hit(u, f, f.hp / f.maxHp < 0.5 ? 1.15 : 0.8, ev);
          break;
        case 'marca': {
          const t = foes.reduce((a, b) => (a.maxHp > b.maxHp ? a : b)); // marca o mais resistente
          addBuff(t, 'marked', 3); ev.buffs.push({ t: t.id, b: 'marked' });
          hit(u, t, 0.9, ev);
          break;
        }
        case 'cortejo':
          for (const a of allies) {
            addBuff(a, 'atk_up', 2); addBuff(a, 'spd_up', 2);
            ev.buffs.push({ t: a.id, b: 'atk_up' }, { t: a.id, b: 'spd_up' });
          }
          hit(u, pickTarget(u), 0.6, ev);
          break;
        case 'arapuca':
          for (const f of foes) { hit(u, f, 0.5, ev); if (f.hp > 0) { addBuff(f, 'dot', 3, effAtk(u) * 0.9); ev.buffs.push({ t: f.id, b: 'dot' }); } }
          break;
      }
      if (used) { ev.kind = 'skill'; ev.name = s.name; u.cd = s.cd; return; }
    }
    hit(u, pickTarget(u), 1.0, ev);
  }

  function enemyAct(u, ev) {
    if (u.boss && u.actions % 4 === 0) {
      ev.kind = 'skill'; ev.name = 'Fúria da Lenda';
      for (const a of alive('ally')) hit(u, a, 0.85, ev);
      return;
    }
    hit(u, pickTarget(u), 1.0, ev);
  }

  return { win: winner === 'ally', units: snapshot, log, actions };
}
