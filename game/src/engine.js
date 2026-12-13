// Ashfall Banner — pure tactics rules. No DOM: the same engine drives the
// browser game and the headless balance simulator.
import { makeRng } from './rng.js';
import { TERRAIN, HEROES, ENEMY_KINDS, MAPS, PERKS } from './data.js';

export const W = 12, H = 8;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const key = (x, y) => x + ',' + y;

let nextId = 1;
function makeUnit(side, spec, x, y, name) {
  return {
    id: nextId++, side, kind: spec.kind, name: name || spec.title, title: spec.title,
    x, y, hp: spec.hp, maxHp: spec.hp, move: spec.move, range: spec.range,
    minRange: spec.minRange, dmg: spec.dmg, acc: spec.acc,
    color: spec.color, dark: spec.dark,
    ability: spec.ability || null, ability2: spec.ability2 || null,
    ap: 2, maxAp: 2, cd: 0, cd2: 0, shield: 0, burn: 0, stun: 0,
    alive: true, facing: side === 'hero' ? 1 : -1, moved: false,
  };
}

export function createCampaign(seed) {
  const rng = makeRng(seed);
  const heroes = HEROES.map((h) => ({ ...h, bonusHp: 0, bonusDmg: 0, bonusMove: 0, bonusAcc: 0 }));
  return {
    seed, rng, mode: 'campaign', mapIdx: 0, heroes, perks: [],
    reviveFrac: 0.5, ward: 0,
    stats: { turns: 0, shots: 0, hits: 0, damage: 0, kills: 0, heals: 0 },
  };
}

export function startBattle(camp, mapIdx = camp.mapIdx) {
  const map = MAPS[mapIdx];
  const units = [];
  camp.heroes.forEach((h, i) => {
    const u = makeUnit('hero', h, map.heroes[i][0], map.heroes[i][1], h.name);
    u.maxHp += h.bonusHp; u.hp = Math.min(u.maxHp, h.hp + h.bonusHp);
    if (h.savedHp != null) u.hp = Math.max(1, Math.min(u.maxHp, h.savedHp));
    u.dmg += h.bonusDmg; u.move += h.bonusMove; u.acc += h.bonusAcc;
    u.shield = camp.ward; u.heroIdx = i;
    units.push(u);
  });
  for (const [kind, x, y] of map.enemies) {
    const spec = { kind, ...ENEMY_KINDS[kind] };
    units.push(makeUnit('enemy', spec, x, y));
  }
  return {
    camp, map, mapIdx, units, turn: 1, phase: 'player', over: false, won: false,
    log: [`${map.name} — ${map.objective}.`], events: [],
  };
}

export function createSkirmish(seed) {
  const camp = createCampaign(seed);
  camp.mode = 'skirmish';
  camp.mapIdx = camp.rng.int(MAPS.length);
  const battle = startBattle(camp, camp.mapIdx);
  // Shuffle the enemy force a little so skirmishes vary by seed.
  for (const u of battle.units) {
    if (u.side !== 'enemy' || u.kind === 'ashlord') continue;
    const nx = Math.max(6, Math.min(W - 1, u.x + camp.rng.range(-1, 1)));
    if (!unitAt(battle, nx, u.y) && !terrainAt(battle, nx, u.y).blocked) u.x = nx;
  }
  battle.log = [`Skirmish at ${battle.map.name} — ${battle.map.objective}.`];
  return battle;
}

export const terrainAt = (b, x, y) => TERRAIN[b.map.rows[y][x]];
export const unitAt = (b, x, y) => b.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const heroesOf = (b) => b.units.filter((u) => u.side === 'hero');
export const enemiesOf = (b) => b.units.filter((u) => u.side === 'enemy');
export const foesOf = (b, u) => b.units.filter((v) => v.alive && v.side !== u.side);
export const alliesOf = (b, u) => b.units.filter((v) => v.alive && v.side === u.side);

// Dijkstra over terrain costs; occupied tiles block passage and landing.
export function reachableTiles(b, unit) {
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, prev: null }]]);
  const queue = [best.get(key(unit.x, unit.y))];
  while (queue.length) {
    queue.sort((a, c) => a.cost - c.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(b, x, y);
      if (t.blocked) continue;
      const occ = unitAt(b, x, y);
      if (occ && occ !== unit) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(x, y), old = best.get(k);
      if (!old || cost < old.cost) {
        const node = { x, y, cost, prev: cur };
        best.set(k, node); queue.push(node);
      }
    }
  }
  best.delete(key(unit.x, unit.y));
  return best;
}

export function pathTo(b, unit, x, y) {
  const node = reachableTiles(b, unit).get(key(x, y));
  if (!node) return null;
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
}

// Bresenham line; ruin walls between the endpoints block sight.
export function hasLineOfSight(b, a, c) {
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(c.x - x0), dy = Math.abs(c.y - y0);
  const sx = x0 < c.x ? 1 : -1, sy = y0 < c.y ? 1 : -1;
  let err = dx - dy;
  while (x0 !== c.x || y0 !== c.y) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === c.x && y0 === c.y) break;
    if (terrainAt(b, x0, y0).sight) return false;
  }
  return true;
}

export function isFlanked(b, attacker, defender) {
  // Another ally of the attacker stands beside the defender: flanked.
  return alliesOf(b, attacker).some((u) => u !== attacker && dist(u, defender) === 1);
}

// The forecast card: every modifier named, so a miss is never a mystery.
export function forecast(b, attacker, defender, opts = {}) {
  const d = dist(attacker, defender);
  const from = terrainAt(b, attacker.x, attacker.y);
  const into = terrainAt(b, defender.x, defender.y);
  const flank = isFlanked(b, attacker, defender);
  const parts = [{ label: 'Base', value: attacker.acc }];
  if (from.high && !into.high) parts.push({ label: 'High ground', value: 15 });
  if (into.high && !from.high) parts.push({ label: 'Uphill', value: -10 });
  if (into.cover && d > 1) parts.push({ label: into.name + ' cover', value: -into.cover });
  if (flank) parts.push({ label: 'Flanked', value: 15 });
  if (d > 3) parts.push({ label: 'Long shot', value: -(d - 3) * 4 });
  if (opts.accBonus) parts.push({ label: opts.accLabel || 'Ability', value: opts.accBonus });
  let hit = parts.reduce((s, p) => s + p.value, 0);
  hit = Math.max(15, Math.min(98, hit));
  if (opts.sure) hit = 100;
  const crit = opts.sure ? 100 : 10 + (flank ? 15 : 0);
  const dmg = Math.round(attacker.dmg * (opts.dmgMul ?? 1)) + (flank ? 2 : 0);
  return { hit, crit, dmg, critDmg: Math.round(dmg * 1.6), parts, flank, dist: d };
}

export function canAttack(b, attacker, defender, range = attacker.range, minRange = attacker.minRange) {
  if (!attacker.alive || !defender.alive || attacker.side === defender.side) return false;
  const d = dist(attacker, defender);
  if (d < minRange || d > range + (terrainAt(b, attacker.x, attacker.y).high && range > 1 ? 1 : 0)) return false;
  return d === 1 || hasLineOfSight(b, attacker, defender);
}

export function attackableFoes(b, unit) {
  return foesOf(b, unit).filter((f) => canAttack(b, unit, f));
}

function pushEvent(b, ev) { b.events.push(ev); }
function log(b, text) { b.log.push(text); if (b.log.length > 40) b.log.shift(); }

function hurt(b, target, amount, source) {
  let left = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed; left -= absorbed;
  }
  target.hp -= left;
  if (source && source.side === 'hero') b.camp.stats.damage += amount;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false;
    if (target.side === 'enemy') b.camp.stats.kills++;
    log(b, `${target.name} falls!`);
    pushEvent(b, { type: 'death', unit: target });
  }
  return left;
}

function checkEnd(b) {
  if (b.over) return;
  const boss = b.units.find((u) => u.kind === 'ashlord');
  const enemiesLeft = enemiesOf(b).some((u) => u.alive);
  const heroesLeft = heroesOf(b).some((u) => u.alive);
  if (!heroesLeft) { b.over = true; b.won = false; log(b, 'The banner falls…'); }
  else if (boss && b.mapIdx === 2 && !boss.alive) { b.over = true; b.won = true; log(b, 'The Ashlord is slain!'); }
  else if (!enemiesLeft) { b.over = true; b.won = true; log(b, 'The field is yours!'); }
}

export function moveUnit(b, unit, x, y) {
  if (b.over || unit.ap < 1) return false;
  const path = pathTo(b, unit, x, y);
  if (!path) return false;
  unit.ap -= 1; unit.moved = true;
  if (x !== unit.x) unit.facing = x > unit.x ? 1 : -1;
  pushEvent(b, { type: 'move', unit, path });
  unit.x = x; unit.y = y;
  log(b, `${unit.name} moves to ${terrainAt(b, x, y).name}.`);
  return true;
}

function strike(b, attacker, defender, opts = {}) {
  const f = forecast(b, attacker, defender, opts);
  const rng = b.camp.rng;
  if (attacker.side === 'hero') b.camp.stats.shots++;
  const roll = rng.range(1, 100);
  const hit = roll <= f.hit;
  const crit = hit && rng.chance(f.crit);
  let dmg = 0;
  if (hit) {
    if (attacker.side === 'hero') b.camp.stats.hits++;
    dmg = crit ? f.critDmg : f.dmg;
    dmg = Math.max(1, dmg + rng.range(-1, 1));
  }
  pushEvent(b, { type: 'attack', unit: attacker, target: defender, hit, crit, dmg, fx: opts.fx || 'hit' });
  if (hit) {
    hurt(b, defender, dmg, attacker);
    if (opts.burn && defender.alive) defender.burn = Math.max(defender.burn, 2);
    if (opts.stun && defender.alive) defender.stun = Math.max(defender.stun, 1);
    log(b, `${attacker.name} ${opts.verb || 'hits'} ${defender.name} for ${dmg}${crit ? ' — CRIT!' : ''}` +
      `${opts.stun && defender.alive ? ' and stuns them' : ''}${opts.burn && defender.alive ? ' — burning!' : ''}`);
  } else {
    const why = f.parts.filter((p) => p.value < 0).map((p) => p.label).join(', ');
    log(b, `${attacker.name} misses ${defender.name} (${f.hit}%${why ? ' — ' + why : ''}).`);
  }
  checkEnd(b);
  return { hit, crit, dmg, forecast: f };
}

export function attackUnit(b, attacker, defender) {
  if (b.over || attacker.ap < 1 || !canAttack(b, attacker, defender)) return null;
  attacker.ap -= 1;
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  return strike(b, attacker, defender, { fx: attacker.range > 1 ? 'shot' : 'slash' });
}

export function useAbility(b, unit, which, tx, ty) {
  if (b.over || unit.ap < 1) return false;
  const ab = which === 2 ? unit.ability2 : unit.ability;
  if (!ab) return false;
  if ((which === 2 ? unit.cd2 : unit.cd) > 0) return false;
  const target = unitAt(b, tx, ty);
  const spend = () => { unit.ap -= 1; if (which === 2) unit.cd2 = ab.cd; else unit.cd = ab.cd; };
  switch (ab.id) {
    case 'bash': {
      if (!target || !canAttack(b, unit, target, 1, 1)) return false;
      spend(); strike(b, unit, target, { dmgMul: 0.7, accBonus: 10, accLabel: 'Shield Bash', stun: true, verb: 'bashes', fx: 'bash' });
      return true;
    }
    case 'deadeye': {
      if (!target || !canAttack(b, unit, target, ab.range, 1)) return false;
      spend(); strike(b, unit, target, { sure: true, verb: 'deadeyes', fx: 'shot' });
      return true;
    }
    case 'volley': case 'fireball': {
      if (dist(unit, { x: tx, y: ty }) > ab.range || !hasLineOfSight(b, unit, { x: tx, y: ty })) return false;
      const victims = foesOf(b, unit).filter((f) => Math.abs(f.x - tx) <= 1 && Math.abs(f.y - ty) <= 1);
      if (!victims.length) return false;
      spend();
      pushEvent(b, { type: 'aoe', unit, x: tx, y: ty, fx: ab.id });
      log(b, `${unit.name} unleashes ${ab.name}!`);
      for (const v of victims) {
        strike(b, unit, v, { dmgMul: ab.id === 'fireball' ? 0.85 : 0.75, accBonus: 5, accLabel: ab.name,
          burn: ab.id === 'fireball', verb: ab.id === 'fireball' ? 'scorches' : 'riddles', fx: ab.id });
        if (b.over) break;
      }
      return true;
    }
    case 'heal': {
      if (!target || target.side !== unit.side || dist(unit, target) > ab.range) return false;
      spend();
      const amount = Math.min(12, target.maxHp - target.hp);
      target.hp += amount;
      if (unit.side === 'hero') b.camp.stats.heals += amount;
      pushEvent(b, { type: 'heal', unit, target, dmg: amount });
      log(b, `${unit.name} mends ${target.name} (+${amount} HP).`);
      return true;
    }
    case 'guard': case 'sanctuary': {
      spend();
      const amount = ab.id === 'guard' ? 8 : 6;
      const radius = ab.id === 'guard' ? 1 : 3;
      for (const ally of alliesOf(b, unit)) {
        if (dist(unit, ally) <= radius) {
          ally.shield += amount;
          pushEvent(b, { type: 'shield', unit, target: ally, dmg: amount });
        }
      }
      log(b, `${unit.name} raises ${ab.name} (+${amount} shield).`);
      return true;
    }
    case 'blink': {
      if (target || terrainAt(b, tx, ty).blocked || dist(unit, { x: tx, y: ty }) > ab.range || dist(unit, { x: tx, y: ty }) === 0) return false;
      spend();
      pushEvent(b, { type: 'blink', unit, from: { x: unit.x, y: unit.y }, to: { x: tx, y: ty } });
      unit.x = tx; unit.y = ty;
      log(b, `${unit.name} blinks across the field.`);
      return true;
    }
    default: return false;
  }
}

// Start-of-round upkeep for one side: AP refresh, cooldowns, burn, shrine.
export function beginPhase(b, side) {
  b.phase = side;
  const unitSide = side === 'player' ? 'hero' : 'enemy';
  for (const u of b.units) {
    if (!u.alive || u.side !== unitSide) continue;
    u.ap = u.maxAp; u.moved = false;
    u.cd = Math.max(0, u.cd - 1); u.cd2 = Math.max(0, u.cd2 - 1);
    if (u.burn > 0) {
      u.burn -= 1;
      pushEvent(b, { type: 'burn', unit: u, target: u, dmg: 3 });
      log(b, `${u.name} burns for 3.`);
      hurt(b, u, 3, null);
    }
    if (u.alive && terrainAt(b, u.x, u.y).shrine && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + 4);
      pushEvent(b, { type: 'heal', unit: u, target: u, dmg: 4 });
      log(b, `The shrine restores ${u.name} (+4 HP).`);
    }
    if (u.alive && u.stun > 0) { u.ap = 0; u.stun -= 1; log(b, `${u.name} is stunned and loses the turn.`); }
  }
  checkEnd(b);
}

export function endPlayerTurn(b) {
  if (b.over) return;
  b.camp.stats.turns++;
  beginPhase(b, 'enemy');
}

export function finishEnemyTurn(b) {
  if (b.over) return;
  b.turn += 1;
  beginPhase(b, 'player');
  log(b, `— Round ${b.turn}: your move. —`);
}

// --- Enemy / autopilot brain ---------------------------------------------
// Scores every reachable tile × every attack from it: expected damage,
// kills, cover and high ground, minus exposure to enemy fire.
function exposureAt(b, unit, x, y) {
  let threat = 0;
  for (const foe of foesOf(b, unit)) {
    const d = Math.abs(foe.x - x) + Math.abs(foe.y - y);
    if (d <= foe.move + foe.range) threat += foe.dmg * 0.35;
  }
  return threat;
}

// Multi-source BFS distance to the nearest foe over passable ground, so
// units path around rivers and walls instead of pressing against them.
function foeDistanceField(b, unit) {
  const field = new Map();
  const queue = [];
  for (const foe of foesOf(b, unit)) { field.set(key(foe.x, foe.y), 0); queue.push(foe); }
  while (queue.length) {
    const cur = queue.shift();
    const d = field.get(key(cur.x, cur.y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y) || field.has(key(x, y)) || terrainAt(b, x, y).blocked) continue;
      field.set(key(x, y), d + 1);
      queue.push({ x, y });
    }
  }
  return field;
}

function bestPlan(b, unit) {
  const spots = [{ x: unit.x, y: unit.y, cost: 0 }, ...reachableTiles(b, unit).values()];
  const field = foeDistanceField(b, unit);
  const ghost = { ...unit };
  let best = null;
  for (const spot of spots) {
    ghost.x = spot.x; ghost.y = spot.y;
    const terr = terrainAt(b, spot.x, spot.y);
    let score = terr.cover * 0.06 + (terr.high ? 1.2 : 0) - exposureAt(b, unit, spot.x, spot.y) * 0.45;
    let target = null;
    for (const foe of foesOf(b, unit)) {
      if (!canAttack(b, ghost, foe)) continue;
      const f = forecast(b, ghost, foe);
      let s = (f.hit / 100) * f.dmg * 1.6;
      if (f.dmg >= foe.hp + foe.shield) s += 14;             // secure the kill
      s += (1 - foe.hp / foe.maxHp) * 4;                      // focus the wounded
      if (foe.kind === 'cleric' || foe.kind === 'shaman') s += 2.5;
      if (unit.range > 1 && dist(ghost, foe) <= 2) s -= 3;    // archers keep distance
      if (s > (target ? target.s : -Infinity)) target = { foe, s };
    }
    if (target) score += target.s;
    else {
      // No shot from here: close on the nearest foe along real paths
      // (ranged units stop at their range instead of charging in).
      const nearest = field.get(key(spot.x, spot.y)) ?? 30;
      const want = unit.range > 1 ? unit.range : 1;
      score -= Math.abs(nearest - want) * 1.1 + spot.cost * 0.05;
    }
    if (!best || score > best.score) best = { spot, target: target ? target.foe : null, score };
  }
  return best;
}

function aiAbility(b, unit) {
  // Shamans mend the most wounded ally; the Ashlord novas a clumped squad;
  // heroes (autopilot) use their signature when it clearly pays.
  if (unit.kind === 'shaman') {
    const hurtAlly = alliesOf(b, unit).filter((a) => a.hp < a.maxHp - 4 && dist(unit, a) <= 4)
      .sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
    if (hurtAlly && unit.ap >= 1) {
      unit.ap -= 1;
      const amount = Math.min(9, hurtAlly.maxHp - hurtAlly.hp);
      hurtAlly.hp += amount;
      pushEvent(b, { type: 'heal', unit, target: hurtAlly, dmg: amount });
      log(b, `${unit.name} mends ${hurtAlly.name} (+${amount} HP).`);
      return true;
    }
  }
  if (unit.kind === 'ashlord' && unit.cd === 0) {
    for (const foe of foesOf(b, unit)) {
      const clump = foesOf(b, unit).filter((f) => Math.abs(f.x - foe.x) <= 1 && Math.abs(f.y - foe.y) <= 1);
      if (clump.length >= 2 && dist(unit, foe) <= 4) {
        unit.ap -= 1; unit.cd = 3;
        pushEvent(b, { type: 'aoe', unit, x: foe.x, y: foe.y, fx: 'fireball' });
        log(b, 'The Ashlord calls down Ash Nova!');
        for (const v of clump) strike(b, unit, v, { dmgMul: 0.8, verb: 'sears', fx: 'fireball', burn: true });
        return true;
      }
    }
  }
  if (unit.side === 'hero' && unit.ability && unit.cd === 0 && unit.ap >= 1) {
    const ab = unit.ability;
    if (ab.id === 'heal') {
      const hurtAlly = alliesOf(b, unit).filter((a) => a.hp <= a.maxHp - 8 && dist(unit, a) <= ab.range)
        .sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
      if (hurtAlly) return useAbility(b, unit, 1, hurtAlly.x, hurtAlly.y);
    }
    if (ab.aoe) {
      for (const foe of foesOf(b, unit)) {
        const clump = foesOf(b, unit).filter((f) => Math.abs(f.x - foe.x) <= 1 && Math.abs(f.y - foe.y) <= 1);
        if (clump.length >= 2 && dist(unit, foe) <= ab.range && hasLineOfSight(b, unit, foe)) {
          return useAbility(b, unit, 1, foe.x, foe.y);
        }
      }
    }
    if (ab.id === 'bash') {
      const foe = attackableFoes(b, unit).sort((a, c) => c.dmg - a.dmg)[0];
      if (foe && foe.hp > 6) return useAbility(b, unit, 1, foe.x, foe.y);
    }
  }
  if (unit.side === 'hero' && unit.ability2 && unit.cd2 === 0 && unit.ap >= 1) {
    const ab2 = unit.ability2;
    if (ab2.id === 'deadeye') {
      const foe = foesOf(b, unit).filter((f) => canAttack(b, unit, f, ab2.range, 1) &&
        forecast(b, unit, f, { sure: true }).critDmg >= f.hp + f.shield)
        .sort((a, c) => c.dmg - a.dmg)[0];
      if (foe) return useAbility(b, unit, 2, foe.x, foe.y);
    }
    if (ab2.id === 'guard' && foesOf(b, unit).filter((f) => dist(unit, f) <= 2).length >= 2 && unit.shield === 0) {
      return useAbility(b, unit, 2, unit.x, unit.y);
    }
    if (ab2.id === 'sanctuary' && alliesOf(b, unit).filter((a) => a.shield === 0 && dist(unit, a) <= 3).length >= 3 &&
        foesOf(b, unit).some((f) => dist(unit, f) <= 5)) {
      return useAbility(b, unit, 2, unit.x, unit.y);
    }
    if (ab2.id === 'blink' && foesOf(b, unit).some((f) => dist(unit, f) === 1)) {
      let bestTile = null, bestScore = -Infinity;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (unitAt(b, x, y) || terrainAt(b, x, y).blocked) continue;
        const d = dist(unit, { x, y });
        if (d === 0 || d > ab2.range) continue;
        const nearest = Math.min(...foesOf(b, unit).map((f) => Math.abs(f.x - x) + Math.abs(f.y - y)));
        const score = nearest + terrainAt(b, x, y).cover * 0.05;
        if (score > bestScore) { bestScore = score; bestTile = { x, y }; }
      }
      if (bestTile) return useAbility(b, unit, 2, bestTile.x, bestTile.y);
    }
  }
  return false;
}

// One unit's whole turn (up to 2 AP), used for enemies and the simulator.
export function aiTakeTurn(b, unit) {
  let guard = 0;
  while (!b.over && unit.alive && unit.ap > 0 && guard++ < 4) {
    if (aiAbility(b, unit)) continue;
    if (unit.ap <= 0) break;
    const plan = bestPlan(b, unit);
    const needsMove = plan.spot.x !== unit.x || plan.spot.y !== unit.y;
    if (needsMove && unit.ap >= 2) {           // keep 1 AP to attack after
      if (!moveUnit(b, unit, plan.spot.x, plan.spot.y)) break;
      continue;
    }
    if (plan.target && canAttack(b, unit, plan.target)) {
      attackUnit(b, unit, plan.target);
      continue;
    }
    if (needsMove && unit.ap >= 1) {           // pure advance
      if (!moveUnit(b, unit, plan.spot.x, plan.spot.y)) break;
      continue;
    }
    break;
  }
  unit.ap = 0;
}

export function runEnemyPhase(b) {
  for (const u of enemiesOf(b)) {
    if (b.over) break;
    if (u.alive && u.ap > 0) aiTakeTurn(b, u);
  }
  finishEnemyTurn(b);
}

// --- Campaign flow ---------------------------------------------------------
export function applyPerk(camp, perkId) {
  camp.perks.push(perkId);
  for (const h of camp.heroes) {
    if (perkId === 'vigor') h.bonusHp += 6;
    if (perkId === 'sharpen') h.bonusDmg += 1;
    if (perkId === 'boots') h.bonusMove += 1;
    if (perkId === 'focus') h.bonusAcc += 6;
  }
  if (perkId === 'ward') camp.ward += 6;
  if (perkId === 'secondwind') camp.reviveFrac = 0.75;
}

export function perkChoices(camp) {
  return camp.rng.shuffle(PERKS.filter((p) => !camp.perks.includes(p.id))).slice(0, 3);
}

// After a won battle: heal 60%, revive the fallen, carry HP forward.
export function settleBattle(camp, battle) {
  for (const u of heroesOf(battle)) {
    const h = camp.heroes[u.heroIdx];
    const maxHp = h.hp + h.bonusHp;
    h.savedHp = u.alive
      ? Math.min(maxHp, u.hp + Math.round(maxHp * 0.6))
      : Math.round(maxHp * camp.reviveFrac);
  }
}

export function campaignRating(camp) {
  const s = camp.stats;
  const acc = s.shots ? s.hits / s.shots : 0;
  let stars = 1;
  if (s.turns <= 16) stars++;
  if (acc >= 0.65) stars++;
  return { stars, acc };
}
