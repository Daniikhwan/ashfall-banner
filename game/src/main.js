// Ashfall Banner — game shell: screens, input, animation queue, shot states.
import {
  createCampaign, createSkirmish, startBattle, reachableTiles, attackableFoes,
  moveUnit, attackUnit, useAbility, endPlayerTurn, runEnemyPhase, unitAt,
  heroesOf, enemiesOf, perkChoices, applyPerk, settleBattle, campaignRating,
  canAttack, dist, hasLineOfSight,
} from './engine.js';
import { drawBattle, drawTitle, drawPerkChoice, drawEnd, drawHelp, drawPause, L, tileCenter } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

const G = {
  screen: 'title', camp: null, battle: null, selected: null, hover: null,
  hoverButton: null, mode: 'move', queue: [], busy: false, pendingEnemy: false,
  floaters: [], particles: [], projectiles: [], animPos: new Map(), flash: new Map(),
  shake: 0, banner: null, bannerUntil: 0, help: false, paused: false,
  perks: [], rating: null, time: 0, cursor: { x: 1, y: 3 }, settled: false,
};

function buttons() {
  if (G.screen === 'title') return [
    { id: 'campaign', x: 470, y: 336, w: 340, h: 60, label: '⚔  CAMPAIGN', sub: '3 battles · boons between', size: 24 },
    { id: 'skirmish', x: 470, y: 408, w: 340, h: 60, label: '🎲  SKIRMISH', sub: 'one seeded battle', size: 24 },
    { id: 'help', x: 470, y: 480, w: 340, h: 60, label: '?  HOW TO PLAY', size: 22 },
  ];
  if (G.screen === 'end') return [
    { id: 'again', x: 400, y: 566, w: 220, h: 58, label: '↻ PLAY AGAIN', size: 21 },
    { id: 'title', x: 660, y: 566, w: 220, h: 58, label: 'TITLE', size: 21 },
  ];
  if (G.screen !== 'battle') return [];
  const u = G.selected;
  const abBtn = (which, x) => {
    const ab = u ? (which === 1 ? u.ability : u.ability2) : null;
    const cd = u ? (which === 1 ? u.cd : u.cd2) : 0;
    return {
      id: 'ability' + which, x, y: 474, w: 225, h: 52,
      label: ab ? `${ab.key} · ${ab.name}` : '— ability —',
      sub: ab ? (cd > 0 ? `ready in ${cd} round${cd > 1 ? 's' : ''}` : ab.desc) : 'select a hero',
      disabled: !ab || cd > 0 || u.ap < 1 || G.busy || G.battle.phase !== 'player',
      active: G.mode === 'ability' + which, size: 17,
    };
  };
  return [
    abBtn(1, 800), abBtn(2, 1037),
    { id: 'endturn', x: 800, y: 534, w: 298, h: 56, label: 'END TURN  ⏎ E', size: 22,
      disabled: G.busy || G.battle.phase !== 'player' || G.battle.over },
    { id: 'help', x: 1110, y: 534, w: 72, h: 56, label: '?', size: 24 },
    { id: 'mute', x: 1190, y: 534, w: 72, h: 56, label: sfx.isMuted() ? '🔇' : '🔊', size: 22 },
  ];
}

function select(unit) {
  G.selected = unit; G.mode = 'move';
  if (unit) { G.cursor = { x: unit.x, y: unit.y }; sfx.select(); }
}

function startCampaign() {
  G.camp = createCampaign(seed);
  G.battle = startBattle(G.camp, 0);
  G.screen = 'battle'; G.settled = false; G.queue = []; G.busy = false;
  select(heroesOf(G.battle)[0]);
  showBanner('⚔ EMBER FORD');
  sfx.turn();
}

function startSkirmish() {
  G.battle = createSkirmish(seed);
  G.camp = G.battle.camp;
  G.screen = 'battle'; G.settled = false; G.queue = []; G.busy = false;
  select(heroesOf(G.battle)[0]);
  showBanner('🎲 SKIRMISH');
  sfx.turn();
}

function showBanner(str) {
  G.banner = str; G.bannerUntil = performance.now() + 1400;
}

// --- animation queue: engine events become motion, projectiles, floaters --
function enqueue(events) {
  for (const ev of events) G.queue.push({ ev, t: 0, started: false });
  G.battle.events = [];
  G.busy = G.queue.length > 0;
}

function spawnParticles(x, y, color, n, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      r: 2 + Math.random() * 3, color, life: 0.7 + Math.random() * 0.5 });
  }
}

function floater(x, y, str, color, size = 24) {
  G.floaters.push({ x, y, str, color, size, life: 1.15 });
}

function eventDuration(ev) {
  if (ev.type === 'move') return Math.max(0.28, ev.path.length * 0.13);
  if (ev.type === 'attack') return 0.5;
  if (ev.type === 'aoe') return 0.55;
  if (ev.type === 'blink') return 0.4;
  return 0.38;
}

function startEvent(ev) {
  const at = (u) => tileCenter(u.x, u.y);
  if (ev.type === 'attack') {
    const a = at(ev.unit), b = at(ev.target);
    if (ev.fx === 'shot') {
      G.projectiles.push({ x: a.x, y: a.y - 26, tx: b.x, ty: b.y - 26, r: 3.4, color: '#ffe98a', t: 0, dur: 0.3 });
      sfx.shot();
    } else sfx.slash();
    setTimeout(() => {
      if (ev.hit) {
        G.flash.set(ev.target.id, 0.18);
        spawnParticles(b.x, b.y - 22, ev.crit ? '#ffd94c' : '#ff7a5a', ev.crit ? 22 : 12);
        floater(b.x, b.y - 58, (ev.crit ? 'CRIT ' : '') + '-' + ev.dmg, ev.crit ? '#ffd94c' : '#ff9a7a', ev.crit ? 30 : 25);
        if (ev.crit) { sfx.crit(); G.shake = 7; } else sfx.hit();
      } else {
        floater(b.x, b.y - 58, 'MISS', '#c9d4e8', 22);
        sfx.miss();
      }
    }, ev.fx === 'shot' ? 280 : 160);
  } else if (ev.type === 'aoe') {
    const c = tileCenter(ev.x, ev.y);
    spawnParticles(c.x, c.y - 10, ev.fx === 'fireball' ? '#ff8a3c' : '#ffe98a', 42, 210);
    spawnParticles(c.x, c.y - 10, '#fff3c4', 16, 120);
    G.shake = 8; sfx.fire();
  } else if (ev.type === 'heal') {
    const c = at(ev.target);
    spawnParticles(c.x, c.y - 18, '#8ae88a', 16, 70);
    floater(c.x, c.y - 58, '+' + ev.dmg + ' HP', '#8ae88a', 24);
    sfx.heal();
  } else if (ev.type === 'shield') {
    const c = at(ev.target);
    spawnParticles(c.x, c.y - 20, '#7fd0ff', 12, 70);
    floater(c.x, c.y - 58, '🛡+' + ev.dmg, '#7fd0ff', 21);
    sfx.shield();
  } else if (ev.type === 'burn') {
    const c = at(ev.target);
    spawnParticles(c.x, c.y - 20, '#ff8a3c', 14, 80);
    floater(c.x, c.y - 58, '🔥-3', '#ff9a4c', 22);
    sfx.fire();
  } else if (ev.type === 'death') {
    const c = at(ev.unit);
    spawnParticles(c.x, c.y - 18, ev.unit.color, 30, 160);
    floater(c.x, c.y - 62, '☠', '#ffffff', 30);
    sfx.death();
  } else if (ev.type === 'blink') {
    const a = tileCenter(ev.from.x, ev.from.y), b = tileCenter(ev.to.x, ev.to.y);
    spawnParticles(a.x, a.y - 20, '#c792ff', 18, 90);
    spawnParticles(b.x, b.y - 20, '#c792ff', 18, 90);
    sfx.blink();
  } else if (ev.type === 'move') sfx.move();
}

function updateQueue(dt) {
  if (!G.queue.length) { G.busy = false; return; }
  G.busy = true;
  const item = G.queue[0];
  if (!item.started) { item.started = true; startEvent(item.ev); }
  item.t += dt;
  const ev = item.ev, dur = eventDuration(ev);
  if (ev.type === 'move') {
    const total = ev.path.length - 1;
    const pos = Math.min(total, (item.t / dur) * total);
    const i = Math.floor(pos), frac = pos - i;
    const a = ev.path[Math.min(i, total)], b = ev.path[Math.min(i + 1, total)];
    const px = (a.x + (b.x - a.x) * frac - ev.unit.x) * L.tile;
    const py = (a.y + (b.y - a.y) * frac - ev.unit.y) * L.tile;
    G.animPos.set(ev.unit.id, { x: px, y: py });
  }
  if (item.t >= dur) {
    if (ev.type === 'move') G.animPos.delete(ev.unit.id);
    G.queue.shift();
  }
}

function afterAction() {
  enqueue(G.battle.events);
  if (G.selected && (!G.selected.alive || G.selected.ap === 0)) {
    const next = heroesOf(G.battle).find((u) => u.alive && u.ap > 0);
    if (next && G.battle.phase === 'player') select(next);
    else if (!G.selected.alive) G.selected = next || null;
  }
  G.mode = 'move';
}

function endTurn() {
  if (G.busy || G.battle.phase !== 'player' || G.battle.over) return;
  showBanner('☠ ENEMY TURN');
  sfx.enemyTurn();
  endPlayerTurn(G.battle);
  enqueue(G.battle.events);
  G.pendingEnemy = true;
}

function runPendingEnemy() {
  G.pendingEnemy = false;
  if (G.battle.over) return;
  runEnemyPhase(G.battle);
  enqueue(G.battle.events);
  if (!G.battle.over) {
    showBanner(`⚔ ROUND ${G.battle.turn}`);
    sfx.turn();
    const first = heroesOf(G.battle).find((u) => u.alive && u.ap > 0);
    if (first) select(first);
  }
}

function checkBattleEnd() {
  if (!G.battle || !G.battle.over || G.busy || G.settled) return;
  G.settled = true;
  if (G.battle.won) sfx.victory(); else sfx.defeat();
  setTimeout(() => {
    if (G.camp.mode === 'campaign' && G.battle.won && G.camp.mapIdx < 2) {
      settleBattle(G.camp, G.battle);
      G.perks = perkChoices(G.camp);
      G.screen = 'perk';
    } else {
      if (G.battle.won) settleBattle(G.camp, G.battle);
      G.rating = campaignRating(G.camp);
      G.screen = 'end';
    }
  }, 900);
}

function choosePerk(i) {
  if (G.screen !== 'perk' || !G.perks[i]) return;
  applyPerk(G.camp, G.perks[i].id);
  G.camp.mapIdx += 1;
  G.battle = startBattle(G.camp, G.camp.mapIdx);
  G.screen = 'battle'; G.settled = false;
  select(heroesOf(G.battle)[0]);
  showBanner('⚔ ' + G.battle.map.name.toUpperCase());
  sfx.perk();
}

// --- player actions ---------------------------------------------------------
function abilityTargets(unit, which) {
  const ab = which === 1 ? unit.ability : unit.ability2;
  if (!ab) return [];
  if (ab.id === 'heal') return heroesOf(G.battle).filter((u) => u.alive && dist(unit, u) <= ab.range);
  if (ab.id === 'bash' || ab.id === 'deadeye') {
    return enemiesOf(G.battle).filter((u) => u.alive && canAttack(G.battle, unit, u, ab.range, 1));
  }
  if (ab.aoe) return enemiesOf(G.battle).filter((u) => u.alive && dist(unit, u) <= ab.range && hasLineOfSight(G.battle, unit, u));
  return [];
}

function activateAbility(which) {
  const u = G.selected;
  if (!u || G.busy || G.battle.phase !== 'player') return;
  const ab = which === 1 ? u.ability : u.ability2;
  if (!ab || (which === 1 ? u.cd : u.cd2) > 0 || u.ap < 1) return;
  if (ab.range === 0) {           // guard / sanctuary fire immediately
    if (useAbility(G.battle, u, which, u.x, u.y)) afterAction();
    return;
  }
  G.mode = G.mode === 'ability' + which ? 'move' : 'ability' + which;
  sfx.select();
}

function clickTile(x, y) {
  const b = G.battle;
  if (G.busy || b.phase !== 'player' || b.over) return;
  const clicked = unitAt(b, x, y);
  if (G.mode === 'ability1' || G.mode === 'ability2') {
    const which = G.mode === 'ability1' ? 1 : 2;
    if (useAbility(b, G.selected, which, x, y)) { afterAction(); return; }
    if (clicked && clicked.side === 'hero' && clicked !== G.selected) { select(clicked); return; }
    G.mode = 'move';
    return;
  }
  if (clicked && clicked.side === 'hero') { select(clicked); return; }
  const u = G.selected;
  if (!u || u.ap < 1) return;
  if (clicked && clicked.side === 'enemy') {
    if (attackUnit(b, u, clicked)) afterAction();
    return;
  }
  if (moveUnit(b, u, x, y)) afterAction();
}

function pressButton(id) {
  sfx.unlock();
  if (id === 'campaign' || id === 'again') startCampaign();
  else if (id === 'skirmish') startSkirmish();
  else if (id === 'title') G.screen = 'title';
  else if (id === 'help') G.help = !G.help;
  else if (id === 'mute') sfx.toggleMute();
  else if (id === 'endturn') endTurn();
  else if (id === 'ability1') activateAbility(1);
  else if (id === 'ability2') activateAbility(2);
  else if (id && id.startsWith('perk')) choosePerk(Number(id.slice(4)));
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

function hitButton(pos) {
  const list = G.screen === 'perk'
    ? G.perks.map((_, i) => ({ id: 'perk' + i, x: 150 + i * 340, y: 230, w: 300, h: 250 }))
    : buttons();
  return list.find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) || null;
}

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  const btn = hitButton(pos);
  G.hoverButton = btn ? btn.id : null;
  canvas.style.cursor = btn ? 'pointer' : 'default';
  if (G.screen === 'battle') {
    const tx = Math.floor((pos.x - L.boardX) / L.tile);
    const ty = Math.floor((pos.y - L.boardY) / L.tile);
    G.hover = tx >= 0 && ty >= 0 && tx < 12 && ty < 8 ? { x: tx, y: ty } : null;
    if (G.hover) G.cursor = G.hover;
  }
});

canvas.addEventListener('click', (event) => {
  sfx.unlock();
  if (G.help) { G.help = false; return; }
  if (G.paused) { G.paused = false; return; }
  const pos = canvasPos(event);
  const btn = hitButton(pos);
  if (btn && !btn.disabled) { pressButton(btn.id); return; }
  if (G.screen === 'battle' && G.hover) clickTile(G.hover.x, G.hover.y);
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  sfx.unlock();
  if (k === 'm') { sfx.toggleMute(); return; }
  if (k === 'h' || k === '?') { G.help = !G.help; return; }
  if (G.help) { if (k === 'escape') G.help = false; return; }
  if (k === 'p') { G.paused = !G.paused; return; }
  if (G.paused) return;
  if (G.screen === 'title') {
    if (k === 'enter' || k === 'c') startCampaign();
    if (k === 's') startSkirmish();
    return;
  }
  if (G.screen === 'perk') {
    if (['1', '2', '3'].includes(k)) choosePerk(Number(k) - 1);
    return;
  }
  if (G.screen === 'end') {
    if (k === 'r' || k === 'enter') startCampaign();
    return;
  }
  if (G.screen !== 'battle') return;
  if (k === 'r') { startCampaign(); return; }
  if (k === 'escape') { G.mode = 'move'; return; }
  if (k === 'e') { endTurn(); return; }
  if (k === 'q') { activateAbility(1); return; }
  if (k === 'w') { activateAbility(2); return; }
  if (k === 'tab') {
    event.preventDefault();
    const ready = heroesOf(G.battle).filter((u) => u.alive);
    const i = ready.indexOf(G.selected);
    select(ready[(i + 1) % ready.length]);
    return;
  }
  if (['1', '2', '3', '4'].includes(k)) {
    const u = heroesOf(G.battle)[Number(k) - 1];
    if (u && u.alive) select(u);
    return;
  }
  const moves = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
  if (moves[k]) {
    event.preventDefault();
    G.cursor = {
      x: Math.max(0, Math.min(11, G.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(7, G.cursor.y + moves[k][1])),
    };
    G.hover = G.cursor;
    return;
  }
  if (k === 'enter' || k === ' ') {
    event.preventDefault();
    if (G.hover) clickTile(G.hover.x, G.hover.y);
  }
});

// --- screenshot states: real engine states, posed mid-battle ---------------
function poseUnit(b, index, x, y, hp, extra = {}) {
  const u = b.units[index];
  u.x = x; u.y = y;
  if (hp != null) u.hp = hp;
  Object.assign(u, extra);
  return u;
}

function setupShot(name) {
  G.camp = createCampaign(seed);
  if (name === 'title') { G.screen = 'title'; return; }
  if (name === 'start') {
    G.battle = startBattle(G.camp, 0);
    const b = G.battle; b.turn = 3;
    poseUnit(b, 0, 5, 3, 31, { shield: 8 });            // Bram on the ford
    poseUnit(b, 1, 5, 1, 25);                            // Syl in the emberwood
    poseUnit(b, 2, 4, 5, 19);                            // Noor
    poseUnit(b, 3, 3, 4, 28);                            // Pell
    poseUnit(b, 4, 7, 3, 9);                             // goblin on the bridge
    poseUnit(b, 5, 8, 5, 14);
    poseUnit(b, 6, 9, 1, 13);
    poseUnit(b, 7, 8, 2, 11, { burn: 1 });
    poseUnit(b, 8, 11, 6, 13);
    poseUnit(b, 9, 9, 4, 16);
    b.log = ['Bram raises Raise Guard (+8 shield).', 'Noor scorches Cinder Goblin for 6 — burning!',
      '— Round 3: your move. —', 'Syl takes the emberwood: cover −25%.'];
    G.screen = 'battle';
    G.selected = b.units[1];
    G.hover = { x: 7, y: 3 }; G.cursor = G.hover;
  } else if (name === 'ability') {
    G.camp.mapIdx = 1;
    G.battle = startBattle(G.camp, 1);
    const b = G.battle; b.turn = 4;
    poseUnit(b, 0, 4, 4, 29);
    poseUnit(b, 1, 3, 5, 18);
    poseUnit(b, 2, 5, 4, 23);                            // Noor, fireball ready
    poseUnit(b, 3, 3, 6, 24);
    poseUnit(b, 4, 7, 3, 14);
    poseUnit(b, 5, 8, 4, 13);
    poseUnit(b, 6, 8, 3, 16);
    poseUnit(b, 7, 7, 4, 26);
    poseUnit(b, 8, 10, 6, 14);
    poseUnit(b, 9, 11, 5, 13);
    poseUnit(b, 10, 6, 0, 14);
    b.log = ['Crag Brute charges Bram for 9.', 'Pell mends Bram (+12 HP).',
      '— Round 4: your move. —', 'Noor lines up a Fireball on the pack…'];
    G.screen = 'battle';
    G.selected = b.units[2];
    G.mode = 'ability1';
    G.hover = { x: 7, y: 3 }; G.cursor = G.hover;
  } else if (name === 'boss') {
    G.camp.mapIdx = 2;
    applyPerk(G.camp, 'sharpen'); applyPerk(G.camp, 'vigor');
    G.battle = startBattle(G.camp, 2);
    const b = G.battle; b.turn = 6;
    poseUnit(b, 0, 5, 2, 30, { shield: 6 });             // Bram beside the Ashlord
    poseUnit(b, 1, 3, 4, 17);
    poseUnit(b, 2, 4, 5, 15);
    poseUnit(b, 3, 6, 3, 22);                            // Pell on the shrine, flanking
    poseUnit(b, 4, 6, 2, 29);                            // the Ashlord, wounded
    poseUnit(b, 5, 4, 1, 16);
    poseUnit(b, 6, 8, 1, 12);
    poseUnit(b, 7, 5, 3, 0, { alive: false });
    poseUnit(b, 8, 7, 3, 21, { burn: 1 });
    poseUnit(b, 9, 2, 2, 13);
    poseUnit(b, 10, 10, 2, 13);
    poseUnit(b, 11, 4, 4, 8);
    poseUnit(b, 12, 8, 4, 14);
    b.log = ['The Ashlord calls down Ash Nova!', 'Syl deadeyes Smoke Shaman for 11 — CRIT!',
      '— Round 6: your move. —', 'Bram flanks the Ashlord with Pell.'];
    G.screen = 'battle';
    G.selected = b.units[0];
    G.hover = { x: 6, y: 2 }; G.cursor = G.hover;
  }
}

if (shot) setupShot(shot);

// --- main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time = shot ? 1200 : now;
  if (!G.paused) {
    updateQueue(dt);
    if (!G.busy && G.pendingEnemy) runPendingEnemy();
    checkBattleEnd();
    for (const f of G.floaters) { f.y -= 42 * dt; f.life -= dt; }
    G.floaters = G.floaters.filter((f) => f.life > 0);
    for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
    G.particles = G.particles.filter((p) => p.life > 0);
    for (const p of G.projectiles) {
      p.t += dt / p.dur;
      const t = Math.min(1, p.t);
      p.vx = (p.tx - p.x); p.vy = (p.ty - p.y);
      p.x += (p.tx - p.x) * Math.min(1, dt / Math.max(0.01, p.dur * (1 - t + 0.2)));
      p.y += (p.ty - p.y) * Math.min(1, dt / Math.max(0.01, p.dur * (1 - t + 0.2))) - Math.sin(t * Math.PI) * 1.6;
    }
    G.projectiles = G.projectiles.filter((p) => p.t < 1);
    for (const [id, v] of G.flash) { if (v - dt <= 0) G.flash.delete(id); else G.flash.set(id, v - dt); }
    G.shake = Math.max(0, G.shake - dt * 26);
    if (G.banner && now > G.bannerUntil) G.banner = null;
  }
  const view = {
    battle: G.battle, camp: G.camp, selected: G.selected, hover: G.hover,
    hoverUnit: G.battle && G.hover ? unitAt(G.battle, G.hover.x, G.hover.y) : null,
    mode: G.mode, busy: G.busy, time: G.time, buttons: buttons(),
    hoverButton: G.hoverButton, floaters: G.floaters, particles: G.particles,
    projectiles: G.projectiles, animPos: G.animPos, flash: G.flash,
    shake: shot ? 0 : G.shake, banner: shot ? null : G.banner,
    perks: G.perks, rating: G.rating, seed,
    reachable: G.battle && G.selected && G.selected.ap > 0 ? reachableTiles(G.battle, G.selected) : null,
    targets: G.battle && G.selected
      ? (G.mode === 'move' ? attackableFoes(G.battle, G.selected)
        : abilityTargets(G.selected, G.mode === 'ability2' ? 2 : 1))
      : [],
  };
  if (G.screen === 'title') drawTitle(ctx, view);
  else if (G.screen === 'perk') drawPerkChoice(ctx, view);
  else if (G.screen === 'end') drawEnd(ctx, view);
  else drawBattle(ctx, view);
  if (G.help) drawHelp(ctx, view);
  if (G.paused) drawPause(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Read-only handle for automated playtests.
window.__ashfall = {
  state: () => ({
    screen: G.screen, busy: G.busy, mode: G.mode, help: G.help, paused: G.paused,
    muted: sfx.isMuted(),
    battle: G.battle ? {
      map: G.battle.map.name, turn: G.battle.turn, phase: G.battle.phase,
      over: G.battle.over, won: G.battle.won,
      units: G.battle.units.map((u) => ({ name: u.name, kind: u.kind, side: u.side,
        x: u.x, y: u.y, hp: u.hp, ap: u.ap, alive: u.alive })),
      log: G.battle.log.slice(-3),
    } : null,
    selected: G.selected ? G.selected.name : null,
  }),
};
