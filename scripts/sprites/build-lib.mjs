// Monta um herói a partir da definição (usado pelo gerador e pelos testes).
import { Canvas } from './engine.mjs';
import { BODIES, BODY_Y, PROPS, CREATURES } from './parts.mjs';
import { ENEMY_TEMPLATES, EYE } from './enemies.mjs';

function stampProp(cv, p, slots, off = [0, 0]) {
  let prop = typeof p === 'string' ? PROPS[p] : p;
  if (prop && prop.p) { const base = PROPS[prop.p]; if (!base) throw new Error(`adereço desconhecido: ${prop.p}`); prop = { ...base, x: base.x + (prop.dx || 0), y: base.y + (prop.dy || 0), legend: { ...base.legend, ...prop.legend } }; }
  if (!prop) throw new Error(`adereço desconhecido: ${p}`);
  cv.stamp(prop.rows, prop.x + off[0], prop.y + off[1], { ...slots, ...prop.legend });
}

export function buildHero(def) {
  const cv = new Canvas();
  const off = def.offset || [0, 0];
  for (const p of def.behind || []) stampProp(cv, p, def.slots, off);
  if (def.creature) cv.stamp(CREATURES[def.creature].rows, 0, 0, { ...def.slots, ...CREATURES[def.creature].legend });
  if (def.body) cv.stamp(BODIES[def.body], off[0], BODY_Y + off[1], def.slots);
  for (const p of def.front || []) stampProp(cv, p, def.slots, off);
  for (const a of def.after || []) cv.stamp(CREATURES[a.creature].rows, a.x, a.y, CREATURES[a.creature].legend);
  cv.outline();
  if (!def.floating) cv.shadow(16, 30, 7, 1); else cv.shadow(16, 30, 5, 1);
  return [cv, cv.breathe(22)];
}


// Inimigos: modelo (ou corpo humano) + adereços, espelhado para olhar para a esquerda.
export function buildEnemy(def) {
  let cv = new Canvas();
  const slots = { E: EYE[def.el], ...def.slots };
  for (const p of def.behind || []) stampProp(cv, p, slots);
  if (def.tpl) {
    const t = ENEMY_TEMPLATES[def.tpl] || CREATURES[def.tpl]?.rows;
    const base = CREATURES[def.tpl]?.legend || {};
    cv.stamp(t, 0, 0, { ...base, ...slots, ...(def.tpl === 'boitata' ? def.slots : {}), E: slots.E });
  }
  if (def.body) cv.stamp(BODIES[def.body], 0, BODY_Y, slots);
  for (const p of def.front || []) stampProp(cv, p, slots);
  if (!def.noMirror) cv = cv.mirror();
  cv.outline();
  cv.shadow(16, 30, 7, 1);
  return [cv, cv.breathe(22)];
}
