// Guia público: descrições + onde conseguir cada coisa.
// Calculado no servidor a partir dos dados reais do jogo (nunca fica desatualizado).
// As fórmulas e efeitos internos das habilidades (fx) não são enviados: só nome e descrição.
import { HEROES, CLASSES, MOBS, BOSSES, REGIONS, MAPS, MAX_STAGE, stageInfo } from './data.js';
import { SETS, STICKERS, DUNGEONS } from './gear.js';
import { KITS, CLASS_INFO } from './kits.js';
import { COMPS } from './comps.js';
import { leaderOf, SYNERGIES } from './team.js';
import { MOB_LORE, BOSS_LORE, REGION_LORE, MAP_LORE, DUNGEON_LORE, SET_TIPS, EQUIP_INFO, EQUIP_SOURCE, RESOURCES } from './lore.js';

function ranges(nums) {
  const out = [];
  for (const n of [...new Set(nums)].sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && n === last[1] + 1) last[1] = n; else out.push([n, n]);
  }
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`));
}

function buildGuide() {
  // em quais estágios cada inimigo aparece
  const appears = {};
  for (let n = 1; n <= MAX_STAGE; n++) {
    for (const e of stageInfo(n).enemies) if (e.key) (appears[e.key] ||= []).push(n);
  }
  const bossStage = Object.fromEntries(Object.entries(BOSSES).map(([n, b]) => [b.key, Number(n)]));

  const stickerSource = {};
  for (const k of Object.keys(STICKERS)) {
    if (bossStage[k]) {
      stickerSource[k] = `Chefe do estágio ${bossStage[k]}: garantida na primeira vitória e 4% de chance nas repetições.`;
    } else {
      const r = ranges(appears[k] || []);
      stickerSource[k] = r.length
        ? `6% de chance a cada vitória nos estágios ${r.join(', ')}; também aparece de vez em quando enquanto a party farma nesses estágios.`
        : 'Ainda não aparece na campanha.';
    }
  }

  const setSource = {};
  for (const [id, d] of Object.entries(DUNGEONS)) {
    for (const s of d.sets) (setSource[s] ||= []).push({ dungeon: id, name: d.name, unlock: d.unlock });
  }
  const setUsers = {};
  for (const [k, kit] of Object.entries(KITS)) for (const s of kit.build.sets) (setUsers[s] ||= []).push(k);

  return {
    heroes: Object.fromEntries(Object.entries(KITS).map(([k, kit]) => {
      const cls = CLASSES[HEROES[k].cls];
      return [k, {
        lore: kit.lore,
        skills: [
          { slot: 'Ataque básico', name: kit.basic.name, desc: kit.basic.desc },
          { slot: 'Habilidade de classe', name: cls.skill.name, cd: cls.skill.cd, desc: cls.skill.desc },
          { slot: 'Habilidade própria', name: kit.s2.name, cd: kit.s2.cd, desc: kit.s2.desc },
          { slot: 'Passiva', name: kit.passive.name, desc: kit.passive.desc },
          { slot: 'Golpe de Ginga', name: kit.ginga.name, desc: `${kit.ginga.desc} Sai quando a barra de Ginga enche (ela enche ao agir e ao apanhar).` },
        ],
        build: kit.build,
        comps: Object.keys(COMPS).filter(c => COMPS[c].heroes.includes(k)),
        leader: (({ name, desc }) => ({ name, desc }))(leaderOf(k)),
      }];
    })),
    classes: Object.fromEntries(Object.keys(CLASSES).map(k => [k, CLASS_INFO[k]])),
    mobs: Object.fromEntries(Object.entries(MOBS).map(([k, m]) => [k, {
      name: m.name, el: m.el, region: m.region, lore: MOB_LORE[k], stages: ranges(appears[k] || []),
    }])),
    bosses: Object.fromEntries(Object.entries(BOSSES).map(([n, b]) => [b.key, {
      name: b.name, el: b.el, stage: Number(n), guardian: !!b.guardian, lore: BOSS_LORE[b.key], region: REGIONS.find(r => n >= r.from && n <= r.to).id,
    }])),
    regions: Object.fromEntries(REGIONS.map(r => [r.id, REGION_LORE[r.id]])),
    maps: Object.fromEntries(MAPS.map(m => [m.id, MAP_LORE[m.id]])),
    dungeons: Object.fromEntries(Object.keys(DUNGEONS).map(k => [k, DUNGEON_LORE[k]])),
    sets: Object.fromEntries(Object.keys(SETS).map(k => [k, { tip: SET_TIPS[k], from: setSource[k] || [], users: setUsers[k] || [] }])),
    stickers: stickerSource,
    equip: { info: EQUIP_INFO, source: EQUIP_SOURCE },
    resources: RESOURCES,
    comps: COMPS,
    synergies: SYNERGIES,
  };
}

export const GUIDE = buildGuide();
