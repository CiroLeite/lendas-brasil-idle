// Simulador de combate. Roda só no servidor, com semente aleatória gerada no servidor.
// Devolve o resultado e um registro (log) que o cliente apenas anima.
import { CLASSES, heroStats, elementMultiplier, HEROES } from './data.js';
import { KITS } from './kits.js';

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
    const u = unit(`h${i}`, 'ally', def.name, def.el, s, def.cls, h.hero_key);
    u.awaken = h.awaken || 0;
    u.back = !!h.back;                     // tática: na retaguarda, é menos atacado
    u.tac = h.tac || {};                   // tática: alvo preferido e uso da Ginga
    if (u.awaken >= 5) u.ginga = 50; // despertar 5: começa com metade da Ginga
    return u;
  });
}

export function buildEnemies(enemies) {
  return enemies.map((e, i) => unit(`e${i}`, 'enemy', e.name, e.el, e, null, e.key || null, e.boss));
}

function unit(id, side, name, el, s, cls, key, boss = false) {
  return { id, side, name, el, cls, key, boss,
    hp: s.hp, maxHp: s.hp, atk: s.atk, def: s.def, spd: s.spd, crit: s.crit ?? 5, cdmg: s.cdmg ?? 50,
    gauge: 0, cd: 0, cd2: 1, ginga: 0, buffs: [], actions: 0, kit: (side === 'ally' && key && KITS[key]) || null, standUsed: false };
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

  const pas = u => u.kit?.passive || {};

  function hit(att, tgt, mult, ev) {
    if (!tgt || tgt.hp <= 0) return;
    // passiva de esquiva
    if (pas(tgt).kind === 'dodge' && R() < pas(tgt).pct / 100) {
      ev.hits.push({ t: tgt.id, dmg: 0, dodge: true, hp: tgt.hp });
      return;
    }
    const em = elementMultiplier(att.el, tgt.el);
    const crit = R() < att.crit / 100;
    const variance = 0.9 + R() * 0.2;
    const marked = has(tgt, 'marked') ? 1.25 : 1;
    let bonus = 1;
    const p = pas(att);
    if (p.kind === 'el_bonus' && tgt.el === p.el) bonus += p.pct / 100;
    if (p.kind === 'low_hp' && tgt.hp / tgt.maxHp < 0.5) bonus += p.pct / 100;
    let dmg = effAtk(att) * mult * (100 / (100 + effDef(tgt))) * em * variance * (crit ? 1 + att.cdmg / 100 : 1) * marked * bonus * 3;
    dmg = Math.max(1, Math.round(dmg));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    tgt.ginga = Math.min(GINGA_MAX, tgt.ginga + 8);
    ev.hits.push({ t: tgt.id, dmg, crit, adv: em > 1 ? 1 : em < 1 ? -1 : 0, hp: tgt.hp });
    if (tgt.hp === 0) { ev.deaths.push(tgt.id); return; }
    if (crit && p.kind === 'crit_debuff') { addBuff(tgt, p.type, p.turns); ev.buffs.push({ t: tgt.id, b: p.type }); }
    // passiva de espinhos: devolve parte do dano
    const tp = pas(tgt);
    if (tp.kind === 'thorns' && att.hp > 0) {
      const back = Math.max(1, Math.round(dmg * tp.pct / 100));
      att.hp = Math.max(0, att.hp - back);
      ev.hits.push({ t: att.id, dmg: back, thorns: true, hp: att.hp });
      if (att.hp === 0) ev.deaths.push(att.id);
    }
    // passiva de última resistência
    if (tp.kind === 'last_stand' && !tgt.standUsed && tgt.hp / tgt.maxHp < 0.3) {
      tgt.standUsed = true;
      heal(tgt, tgt, tgt.maxHp * tp.pct / 100, ev, true);
    }
  }
  function heal(src, tgt, amount, ev, raw = false) {
    if (!tgt || tgt.hp <= 0) return;
    const boost = !raw && pas(src).kind === 'heal_boost' ? 1 + pas(src).pct / 100 : 1;
    const v = Math.round(amount * boost);
    tgt.hp = Math.min(tgt.maxHp, tgt.hp + v);
    ev.heals.push({ t: tgt.id, v, hp: tgt.hp });
  }

  // Executa a lista de efeitos de uma habilidade (dados de kits.js).
  function runEffects(u, fx, ev) {
    const side = u.side;
    const allies = () => alive(side);
    const foes = () => alive(side === 'ally' ? 'enemy' : 'ally');
    let last = null;
    const pick = to => {
      const fs = foes();
      if (!fs.length) return [];
      if (to === 'all') return fs;
      if (to === 'lowest') return [fs.reduce((a, b) => (a.hp < b.hp ? a : b))];
      if (to === 'highest') return [fs.reduce((a, b) => (a.hp > b.hp ? a : b))];
      if (to === 'target') return [last && last.hp > 0 ? last : pickTarget(u)];
      return [pickTarget(u)];
    };
    for (const e of fx) {
      if (e.do === 'dmg') {
        for (const t of pick(e.to)) { hit(u, t, e.mult, ev); last = t; }
      } else if (e.do === 'heal') {
        const list = e.to === 'all' ? allies() : e.to === 'self' ? [u]
          : [allies().reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b))];
        for (const t of list) { heal(u, t, effAtk(u) * e.mult, ev); last = t; }
      } else if (e.do === 'buff') {
        const list = e.to === 'allies' ? allies() : e.to === 'target' && last ? [last] : [u];
        for (const t of list) { addBuff(t, e.type, e.turns); ev.buffs.push({ t: t.id, b: e.type }); }
      } else if (e.do === 'debuff') {
        const list = e.to === 'all' ? foes() : pick('target');
        for (const t of list) {
          if (!t || t.hp <= 0) continue;
          addBuff(t, e.type, e.turns, e.type === 'dot' ? effAtk(u) * (e.mult || 0.9) : 0);
          ev.buffs.push({ t: t.id, b: e.type });
        }
      } else if (e.do === 'cleanse') {
        for (const t of allies()) t.buffs = t.buffs.filter(b => !['dot', 'slow', 'def_break', 'marked'].includes(b.type));
      } else if (e.do === 'gauge') {
        const list = e.to === 'allies' ? allies() : e.to === 'enemies' ? foes() : pick('target');
        for (const t of list) if (t) t.gauge = Math.max(0, t.gauge + e.amount);
      }
    }
  }

  // passivas que agem no começo da luta
  for (const u of all) {
    const p = pas(u);
    if (p.kind === 'start_buff') {
      const list = p.to === 'allies' ? all.filter(x => x.side === u.side) : [u];
      for (const t of list) addBuff(t, p.type, p.turns + 1); // +1: o turno de quem age primeiro já conta
    }
  }
  function pickTarget(att) {
    const foes = alive(att.side === 'ally' ? 'enemy' : 'ally');
    if (!foes.length) return null;
    if (att.side === 'enemy') {
      const taunter = foes.find(f => has(f, 'taunt'));
      if (taunter) return taunter;
      // quem está na frente recebe mais golpes (peso 1) do que quem está atrás (peso 0,4)
      const w = foes.map(f => (f.back ? 0.4 : 1));
      let r = R() * w.reduce((s, x) => s + x, 0);
      for (let i = 0; i < foes.length; i++) { r -= w[i]; if (r < 0) return foes[i]; }
      return foes[foes.length - 1];
    }
    const t = att.tac?.target;
    if (t === 'forte') return foes.reduce((a, b) => (a.hp > b.hp ? a : b));
    if (t === 'chefe') { const b = foes.find(f => f.boss); if (b) return b; }
    // padrão: a party foca o inimigo mais fraco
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

    const gainBase = ev.kind === 'ginga' ? 0 : 20;
    const gfast = pas(actor).kind === 'ginga_fast' ? 1 + pas(actor).pct / 100 : 1;
    actor.ginga = Math.min(GINGA_MAX, actor.ginga + gainBase * gfast);
    if (actor.cd > 0 && ev.used !== 's1') actor.cd--;
    if (actor.cd2 > 0 && ev.used !== 's2') actor.cd2--;
    delete ev.used;
    actor.buffs = actor.buffs.map(b => ({ ...b, turns: b.turns - 1 })).filter(b => b.turns > 0);
    ev.g = actor.ginga;
    log.push(ev);
  }
  if (!winner) winner = 'enemy'; // estourou o tempo: derrota

  function allyAct(u, ev) {
    const cls = CLASSES[u.cls];
    const allies = alive('ally');
    const foes = alive('enemy');
    if (u.ginga >= GINGA_MAX && u.tac?.ginga === 'esperta' && !gingaWorth(u, allies, foes) && (u.held = (u.held || 0) + 1) <= 3) {
      // tática "Ginga na hora certa": segura a Ginga (no máximo 3 turnos) até ela valer a pena
    } else if (u.ginga >= GINGA_MAX) {
      u.held = 0;
      u.ginga = 0;
      ev.kind = 'ginga';
      if (u.kit) {
        ev.name = u.kit.ginga.name;
        runEffects(u, u.kit.ginga.fx, ev);
        return;
      }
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
        case 'redemoinho': {
          const t = pickTarget(u);
          hit(u, t, 1.1, ev);
          if (t.hp > 0) { addBuff(t, 'slow', 2); ev.buffs.push({ t: t.id, b: 'slow' }); }
          for (const f of foes) f.gauge = Math.max(0, f.gauge - 150);
          break;
        }
        case 'mata_viva': {
          for (const f of foes) { addBuff(f, 'dot', 2, effAtk(u) * 0.7); ev.buffs.push({ t: f.id, b: 'dot' }); }
          hit(u, pickTarget(u), 0.8, ev);
          break;
        }
        case 'mare': {
          for (const a of allies) heal(u, a, effAtk(u) * 1.1, ev);
          const t = foes.reduce((a, b) => (a.hp > b.hp ? a : b));
          addBuff(t, 'slow', 2); ev.buffs.push({ t: t.id, b: 'slow' });
          break;
        }
        case 'clarao': {
          for (const f of foes) hit(u, f, 0.85, ev);
          const alive2 = foes.filter(f => f.hp > 0);
          if (alive2.length) { const t = alive2.reduce((a, b) => (a.hp > b.hp ? a : b)); addBuff(t, 'def_break', 2); ev.buffs.push({ t: t.id, b: 'def_break' }); }
          break;
        }
        case 'guarda':
          addBuff(u, 'taunt', 2); ev.buffs.push({ t: u.id, b: 'taunt' });
          for (const a of allies) { addBuff(a, 'def_up', 2); ev.buffs.push({ t: a.id, b: 'def_up' }); }
          hit(u, pickTarget(u), 0.7, ev);
          break;
        case 'feitico':
          for (const f of foes) { hit(u, f, 0.9, ev); if (f.hp > 0) { addBuff(f, 'marked', 2); ev.buffs.push({ t: f.id, b: 'marked' }); } }
          break;
        case 'arapuca':
          for (const f of foes) { hit(u, f, 0.5, ev); if (f.hp > 0) { addBuff(f, 'dot', 3, effAtk(u) * 0.9); ev.buffs.push({ t: f.id, b: 'dot' }); } }
          break;
      }
      if (used) { ev.kind = 'skill'; ev.name = s.name; u.cd = s.cd; ev.used = 's1'; return; }
    }
    // segunda habilidade, própria do herói
    if (u.kit && u.cd2 === 0) {
      const s2 = u.kit.s2;
      const healsFirst = s2.fx[0].do === 'heal';
      const someoneHurt = allies.some(a => a.hp / a.maxHp < 0.75);
      if (!healsFirst || someoneHurt) {
        runEffects(u, s2.fx, ev);
        ev.kind = 'skill'; ev.name = s2.name; u.cd2 = Math.max(1, s2.cd - (u.awaken >= 3 ? 1 : 0)); ev.used = 's2';
        return;
      }
    }
    if (u.kit) ev.name = u.kit.basic.name;
    hit(u, pickTarget(u), 1.0, ev);
  }

  // A Ginga vale a pena agora? Cura: alguém ferido. Dano em área: 2+ inimigos ou um chefe. O resto: sempre.
  function gingaWorth(u, allies, foes) {
    const fx = u.kit?.ginga?.fx || [];
    const heals = fx.some(e => e.do === 'heal');
    const area = fx.some(e => e.do === 'dmg' && e.to === 'all');
    if (heals && !fx.some(e => e.do === 'dmg')) return allies.some(a => a.hp / a.maxHp < 0.6);
    if (area) return foes.length >= 2 || foes.some(f => f.boss);
    return true;
  }

  function enemyAct(u, ev) {
    if (u.boss && u.actions % 4 === 0) {
      ev.kind = 'skill'; ev.name = 'Fúria da Lenda';
      for (const a of alive('ally')) hit(u, a, 0.85, ev);
      return;
    }
    hit(u, pickTarget(u), 1.0, ev);
  }

  const foes = all.filter(u => u.side === 'enemy');
  const damage = foes.reduce((t, u) => t + (u.maxHp - Math.max(0, u.hp)), 0);
  return { win: winner === 'ally', units: snapshot, log, actions, damage };
}
