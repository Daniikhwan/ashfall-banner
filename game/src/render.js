// Canvas rendering: board, turn-order bar, unit cards, forecast card,
// battle log and every screen. Pure drawing — input lives in main.js.
import { drawTile, drawFigure, drawBackdrop, roundRect } from './art.js';
import { TERRAIN } from './data.js';
import { terrainAt, unitAt, forecast, dist } from './engine.js';

export const L = { boardX: 18, boardY: 88, tile: 64, panelX: 800, panelW: 462 };
export const tileCenter = (x, y) => ({
  x: L.boardX + x * L.tile + L.tile / 2,
  y: L.boardY + y * L.tile + L.tile / 2,
});

const INK = '#f5ead2', DIM = '#c9b896', PANEL = 'rgba(26,18,22,0.92)', EDGE = '#8a6a3a';

function panel(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function drawButton(ctx, b, hovered) {
  const fill = b.disabled ? 'rgba(70,58,48,0.85)' : b.active ? '#a83c22' : hovered ? '#7a4a26' : '#5c3a20';
  ctx.fillStyle = fill; roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
  ctx.strokeStyle = b.active ? '#ffd94c' : '#c99a54'; ctx.lineWidth = b.active ? 2.4 : 1.6;
  roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + (b.sub ? 24 : b.h / 2 + 7), b.size || 19,
    b.disabled ? '#9a8a72' : '#fff3d8', 'center', true);
  if (b.sub) text(ctx, b.sub, b.x + b.w / 2, b.y + 43, 13.5, b.disabled ? '#8a7a62' : DIM, 'center');
}

function hpBar(ctx, x, y, w, unit, h = 7) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#62c95e' : frac > 0.25 ? '#e8b64c' : '#e04c3c';
  ctx.fillRect(x, y, w * frac, h);
  if (unit.shield > 0) {
    ctx.fillStyle = '#7fd0ff';
    ctx.fillRect(x, y, Math.min(w, w * unit.shield / unit.maxHp), 3);
  }
}

function drawTurnOrder(ctx, battle, selected) {
  panel(ctx, 18, 12, 1244, 64);
  text(ctx, battle.phase === 'player' ? '⚔ YOUR TURN' : '☠ ENEMY TURN', 34, 52, 24,
    battle.phase === 'player' ? '#ffd94c' : '#ff8a6a', 'left', true);
  text(ctx, `Round ${battle.turn} · ${battle.map.name}`, 252, 52, 18, DIM);
  const order = [...battle.units].sort((a, b) =>
    (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
  let x = 560;
  for (const u of order) {
    const activeSide = (battle.phase === 'player') === (u.side === 'hero');
    ctx.globalAlpha = u.alive ? (activeSide && u.ap > 0 ? 1 : 0.55) : 0.22;
    ctx.fillStyle = u.side === 'hero' ? 'rgba(70,110,60,0.55)' : 'rgba(130,50,40,0.55)';
    roundRect(ctx, x, 18, 52, 52, 8); ctx.fill();
    if (selected && u.id === selected.id) {
      ctx.strokeStyle = '#ffd94c'; ctx.lineWidth = 2.6; roundRect(ctx, x, 18, 52, 52, 8); ctx.stroke();
    }
    drawFigure(ctx, u.kind, u.color, u.dark, x + 26, 62, 0.62, u.facing);
    hpBar(ctx, x + 5, 64, 42, u, 4);
    ctx.globalAlpha = 1;
    x += 58;
  }
}

function drawHighlights(ctx, view) {
  const { battle, selected, reachable, targets, hover, mode, time } = view;
  if (selected && battle.phase === 'player' && !view.busy) {
    // attack range first, so the blue move tiles stay readable on top
    if (mode === 'move' || mode === 'ability1' || mode === 'ability2') {
      const ab = mode === 'ability1' ? selected.ability : mode === 'ability2' ? selected.ability2 : null;
      const range = ab ? ab.range : selected.range;
      const minR = ab ? 0 : selected.minRange;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) {
        const d = Math.abs(x - selected.x) + Math.abs(y - selected.y);
        if (d < minR || d > range || d === 0) continue;
        const px = L.boardX + x * L.tile, py = L.boardY + y * L.tile;
        ctx.fillStyle = ab && ab.aoe ? 'rgba(255,140,40,0.20)' : 'rgba(255,70,50,0.16)';
        ctx.fillRect(px + 2, py + 2, L.tile - 4, L.tile - 4);
        ctx.strokeStyle = 'rgba(255,110,80,0.5)'; ctx.lineWidth = 1.2;
        ctx.strokeRect(px + 2.5, py + 2.5, L.tile - 5, L.tile - 5);
      }
      // AoE blast preview around the cursor
      if (ab && ab.aoe && hover) {
        ctx.fillStyle = 'rgba(255,160,40,0.4)';
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = hover.x + dx, y = hover.y + dy;
          if (x < 0 || y < 0 || x > 11 || y > 7) continue;
          ctx.fillRect(L.boardX + x * L.tile + 3, L.boardY + y * L.tile + 3, L.tile - 6, L.tile - 6);
        }
      }
    }
    if (mode === 'move' && reachable) {
      for (const node of reachable.values()) {
        const px = L.boardX + node.x * L.tile, py = L.boardY + node.y * L.tile;
        ctx.fillStyle = 'rgba(60,140,255,0.42)';
        ctx.fillRect(px + 2, py + 2, L.tile - 4, L.tile - 4);
        ctx.strokeStyle = 'rgba(160,215,255,0.9)'; ctx.lineWidth = 1.8;
        ctx.strokeRect(px + 2.5, py + 2.5, L.tile - 5, L.tile - 5);
        ctx.fillStyle = 'rgba(220,240,255,0.95)';
        ctx.beginPath(); ctx.arc(px + L.tile / 2, py + L.tile / 2, 3.4, 0, 7); ctx.fill();
      }
      if (hover && reachable.has(hover.x + ',' + hover.y)) {
        let node = reachable.get(hover.x + ',' + hover.y);
        const pts = [];
        while (node) { pts.unshift(tileCenter(node.x, node.y)); node = node.prev; }
        ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
        ctx.beginPath();
        const start = tileCenter(selected.x, selected.y);
        ctx.moveTo(start.x, start.y);
        for (const p of pts) ctx.lineTo(p.x, p.y);
        ctx.stroke(); ctx.setLineDash([]);
      }
    }
    for (const foe of targets || []) {
      const c = tileCenter(foe.x, foe.y);
      const pulse = 3 + Math.sin(time / 220) * 2;
      ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y, 26 + pulse, 0, 7); ctx.stroke();
      text(ctx, '⚔', c.x, c.y - 34, 20, '#ff7a5a', 'center', true);
    }
    const c = tileCenter(selected.x, selected.y);
    ctx.strokeStyle = '#ffd94c'; ctx.lineWidth = 3.4;
    ctx.strokeRect(L.boardX + selected.x * L.tile + 3, L.boardY + selected.y * L.tile + 3, L.tile - 6, L.tile - 6);
    ctx.fillStyle = '#ffd94c';
    ctx.beginPath(); ctx.moveTo(c.x - 8, L.boardY + selected.y * L.tile - 2);
    ctx.lineTo(c.x + 8, L.boardY + selected.y * L.tile - 2); ctx.lineTo(c.x, L.boardY + selected.y * L.tile + 9);
    ctx.fill();
  }
  if (hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.strokeRect(L.boardX + hover.x * L.tile + 1.5, L.boardY + hover.y * L.tile + 1.5, L.tile - 3, L.tile - 3);
  }
}

function drawUnits(ctx, view) {
  const { battle, time, animPos, flash } = view;
  const sorted = [...battle.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const c = tileCenter(u.x, u.y);
    const off = animPos.get(u.id) || { x: 0, y: 0 };
    const bob = Math.sin(time / 480 + u.id * 1.7) * 1.6;
    const spent = u.side === 'hero' && battle.phase === 'player' && u.ap === 0;
    ctx.globalAlpha = spent ? 0.62 : 1;
    // side ring
    ctx.strokeStyle = u.side === 'hero' ? 'rgba(110,220,110,0.9)' : 'rgba(255,90,70,0.9)';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(c.x + off.x, c.y + 24 + off.y, 22, 7, 0, 0, 7); ctx.stroke();
    drawFigure(ctx, u.kind, u.color, u.dark, c.x + off.x, c.y + 26 + off.y, 1.02, u.facing, bob,
      flash.get(u.id) > 0 ? 1 : 0);
    ctx.globalAlpha = 1;
    hpBar(ctx, c.x + off.x - 24, c.y - 40 + off.y, 48, u, 6);
    // AP pips for heroes
    if (u.side === 'hero') {
      for (let i = 0; i < u.maxAp; i++) {
        ctx.fillStyle = i < u.ap ? '#ffd94c' : 'rgba(90,80,60,0.8)';
        ctx.beginPath(); ctx.arc(c.x + off.x - 8 + i * 16, c.y - 47 + off.y, 4.4, 0, 7); ctx.fill();
        ctx.strokeStyle = '#201812'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    const badges = [];
    if (u.burn > 0) badges.push('🔥');
    if (u.stun > 0) badges.push('💫');
    if (u.shield > 0) badges.push('🛡' + u.shield);
    if (badges.length) text(ctx, badges.join(' '), c.x + off.x + 26, c.y - 34 + off.y, 14, '#ffe9a8', 'left', true);
  }
}

function drawForecastCard(ctx, view, x, y, w) {
  const { battle, selected, hoverUnit } = view;
  panel(ctx, x, y, w, 158, 'rgba(40,20,18,0.94)');
  const foe = hoverUnit;
  text(ctx, `⚔ ${selected.name} → ${foe.name}`, x + 16, y + 30, 21, '#ffb03c', 'left', true);
  const f = forecast(battle, selected, foe);
  text(ctx, `${f.hit}% to hit`, x + 16, y + 66, 30, f.hit >= 70 ? '#8ae88a' : f.hit >= 45 ? '#ffd94c' : '#ff8a6a', 'left', true);
  text(ctx, `${f.dmg} dmg · ${f.crit}% crit (${f.critDmg})`, x + 190, y + 66, 19, INK, 'left', true);
  let ly = y + 94;
  for (const p of f.parts) {
    text(ctx, p.label, x + 16, ly, 15.5, DIM);
    text(ctx, (p.value > 0 ? '+' : '') + p.value + '%', x + 205, ly, 15.5,
      p.value < 0 ? '#ff8a6a' : '#8ae88a', 'right', true);
    ly += 20;
    if (ly > y + 148) break;
  }
  text(ctx, `Enemy HP ${foe.hp}/${foe.maxHp}${foe.shield ? ' +' + foe.shield + ' shield' : ''} · click to attack`,
    x + w - 16, y + 94, 15.5, DIM, 'right');
  if (f.dmg >= foe.hp + foe.shield) text(ctx, '☠ LETHAL', x + w - 16, y + 122, 19, '#ff5040', 'right', true);
  else if (f.flank) text(ctx, 'Flanked: +2 dmg', x + w - 16, y + 122, 15.5, '#8ae88a', 'right', true);
}

function drawUnitCard(ctx, view, x, y, w) {
  const u = view.selected || view.hoverUnit;
  panel(ctx, x, y, w, 158);
  if (!u) {
    text(ctx, 'Select a hero', x + 16, y + 40, 22, INK, 'left', true);
    text(ctx, 'Click a hero, then a blue tile to move', x + 16, y + 72, 16.5, DIM);
    text(ctx, 'or a red-ringed enemy to attack.', x + 16, y + 96, 16.5, DIM);
    text(ctx, 'Keys 1–4 select · Tab cycles · E ends turn', x + 16, y + 128, 16.5, DIM);
    return;
  }
  ctx.fillStyle = u.side === 'hero' ? 'rgba(70,110,60,0.4)' : 'rgba(130,50,40,0.4)';
  roundRect(ctx, x + 12, y + 12, 84, 96, 9); ctx.fill();
  drawFigure(ctx, u.kind, u.color, u.dark, x + 54, y + 100, 1.25, 1);
  text(ctx, u.name, x + 110, y + 38, 27, INK, 'left', true);
  text(ctx, u.title, x + 110, y + 62, 16.5, u.color, 'left', true);
  hpBar(ctx, x + 110, y + 72, 200, u, 11);
  text(ctx, `${u.hp}/${u.maxHp} HP${u.shield ? ' · 🛡' + u.shield : ''}`, x + 320, y + 84, 16.5, INK, 'left', true);
  const apPips = '●'.repeat(u.ap) + '○'.repeat(Math.max(0, u.maxAp - u.ap));
  text(ctx, `AP ${apPips}   Move ${u.move}   Range ${u.minRange > 1 ? u.minRange + '–' : ''}${u.range}   Dmg ${u.dmg}   Acc ${u.acc}%`,
    x + 110, y + 108, 16.5, DIM, 'left', true);
  const status = [u.burn ? '🔥 Burning' : '', u.stun ? '💫 Stunned' : '',
    terrainAt(view.battle, u.x, u.y).name].filter(Boolean).join(' · ');
  text(ctx, status, x + 110, y + 132, 15.5, '#ffd98a');
}

export function drawBattle(ctx, view) {
  const { battle, time, shake } = view;
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawBackdrop(ctx, 1280, 720, time);
  ctx.fillStyle = 'rgba(10,6,10,0.55)'; ctx.fillRect(0, 0, 1280, 720);
  drawTurnOrder(ctx, battle, view.selected);
  // board frame + tiles
  ctx.fillStyle = '#17100c';
  roundRect(ctx, L.boardX - 6, L.boardY - 6, 12 * L.tile + 12, 8 * L.tile + 12, 10); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2;
  roundRect(ctx, L.boardX - 6, L.boardY - 6, 12 * L.tile + 12, 8 * L.tile + 12, 10); ctx.stroke();
  for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) {
    drawTile(ctx, battle.map.rows[y][x], x, y, L.boardX + x * L.tile, L.boardY + y * L.tile, L.tile, time);
  }
  drawHighlights(ctx, view);
  drawUnits(ctx, view);
  // projectiles, particles, floaters
  for (const p of view.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    ctx.strokeStyle = p.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.stroke();
  }
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of view.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    text(ctx, f.str, f.x, f.y, f.size, f.color, 'center', true);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // right panel
  const px = L.panelX, pw = L.panelW;
  panel(ctx, px, 88, pw, 46, 'rgba(60,26,18,0.94)');
  text(ctx, `🎯 ${battle.map.objective}`, px + 16, 118, 20, '#ffd94c', 'left', true);
  const left = battle.units.filter((u) => u.side === 'enemy' && u.alive).length;
  text(ctx, `${left} foes left`, px + pw - 16, 118, 17, DIM, 'right', true);
  drawUnitCard(ctx, view, px, 142, pw);
  const showForecast = view.selected && view.hoverUnit && view.hoverUnit.side === 'enemy' &&
    view.mode === 'move' && battle.phase === 'player' &&
    (view.targets || []).some((t) => t.id === view.hoverUnit.id);
  if (showForecast) drawForecastCard(ctx, view, px, 308, pw);
  else {
    panel(ctx, px, 308, pw, 158);
    text(ctx, 'Battle log', px + 16, 336, 18, '#ffd98a', 'left', true);
    const lines = battle.log.slice(-5);
    lines.forEach((line, i) => text(ctx, line, px + 16, 364 + i * 21, 15.5, i === lines.length - 1 ? INK : DIM));
  }
  for (const b of view.buttons) drawButton(ctx, b, view.hoverButton === b.id);
  // bottom hint bar under the board
  panel(ctx, 18, 612, 768, 96);
  const hoverInfo = view.hover ? terrainInfo(view) : '';
  text(ctx, hoverInfo || 'Blue = move · Red = attack range · Forest = cover · ▲ = high ground', 34, 642, 17, '#ffd98a', 'left', true);
  text(ctx, 'Click hero → blue tile moves, red-ringed foe attacks. Hover a foe for the forecast.', 34, 670, 16, DIM);
  text(ctx, '1–4/Tab select · Q/W abilities · Arrow keys cursor + Enter · E end turn · H help · M mute · R restart', 34, 694, 15.5, DIM);
  if (view.banner) {
    ctx.fillStyle = 'rgba(10,6,10,0.45)'; ctx.fillRect(0, 300, 1280, 110);
    text(ctx, view.banner, 640, 372, 54, '#ffd94c', 'center', true);
  }
}

function terrainInfo(view) {
  const { battle, hover } = view;
  const t = terrainAt(battle, hover.x, hover.y);
  const u = unitAt(battle, hover.x, hover.y);
  const bits = [t.name];
  if (t.cover) bits.push(`cover −${t.cover}% to be hit`);
  if (t.high) bits.push('+15% hit, +1 range from here');
  if (t.blocked) bits.push('impassable');
  else if (t.cost > 1) bits.push(`move cost ${t.cost}`);
  if (t.shrine) bits.push('heals +4 each round');
  if (u) bits.push(`${u.name} ${u.hp}/${u.maxHp} HP`);
  return bits.join(' · ');
}

export function drawTitle(ctx, view) {
  drawBackdrop(ctx, 1280, 720, view.time);
  // hero line-up on the left
  const kinds = [['knight', '#e8b64c', '#8a5a1d'], ['archer', '#7fd08a', '#2e6b3a'],
    ['mage', '#c792ff', '#5b2ea6'], ['cleric', '#ffe9a8', '#a67c1f']];
  kinds.forEach(([kind, color, dark], i) => {
    drawFigure(ctx, kind, color, dark, 118 + i * 102, 618, 2.1, 1, Math.sin(view.time / 500 + i) * 3);
  });
  drawFigure(ctx, 'ashlord', '#ff7a3c', '#6b1f0a', 1130, 612, 2.3, -1, Math.sin(view.time / 600) * 3);
  drawFigure(ctx, 'brute', '#d05a5a', '#7a2222', 1010, 624, 1.9, -1);
  text(ctx, 'ASHFALL', 640, 150, 96, '#fff3d8', 'center', true);
  text(ctx, 'B A N N E R', 640, 222, 64, '#ffb03c', 'center', true);
  text(ctx, 'Four heroes. Three burning maps. One Ashlord.', 640, 268, 24, INK, 'center');
  text(ctx, 'Turn-based tactics: cover, high ground, flanks and fire — every shot forecast before you take it.',
    640, 302, 18, DIM, 'center');
  for (const b of view.buttons) drawButton(ctx, b, view.hoverButton === b.id);
  text(ctx, `Seed ${view.seed} · add ?seed=N to replay a campaign · H help · M mute`, 640, 700, 15.5, DIM, 'center');
}

export function drawPerkChoice(ctx, view) {
  drawBackdrop(ctx, 1280, 720, view.time);
  ctx.fillStyle = 'rgba(10,6,10,0.6)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, '⚑ VICTORY — THE BANNER ADVANCES', 640, 130, 44, '#ffd94c', 'center', true);
  text(ctx, `${view.battle.map.name} is yours. The squad rests (+60% HP, fallen revive). Choose one boon:`,
    640, 172, 20, INK, 'center');
  view.perks.forEach((perk, i) => {
    const x = 150 + i * 340, y = 230;
    panel(ctx, x, y, 300, 250, view.hoverButton === 'perk' + i ? 'rgba(80,44,24,0.96)' : PANEL);
    text(ctx, '✦', x + 150, y + 74, 52, '#ffb03c', 'center', true);
    text(ctx, perk.name, x + 150, y + 128, 26, INK, 'center', true);
    wrapText(ctx, perk.desc, x + 150, y + 164, 250, 19, DIM);
    text(ctx, `Press ${i + 1}`, x + 150, y + 224, 16, '#ffd98a', 'center', true);
  });
  const heroes = view.battle.units.filter((u) => u.side === 'hero');
  heroes.forEach((u, i) => {
    drawFigure(ctx, u.kind, u.color, u.dark, 440 + i * 130, 612, 1.7, 1);
    text(ctx, u.name, 440 + i * 130, 640, 17, INK, 'center', true);
  });
}

function wrapText(ctx, str, cx, y, maxW, size, color) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), cx, ly, size, color, 'center'); ly += size + 6; line = '';
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), cx, ly, size, color, 'center');
}

export function drawEnd(ctx, view) {
  drawBackdrop(ctx, 1280, 720, view.time);
  ctx.fillStyle = 'rgba(10,6,10,0.62)'; ctx.fillRect(0, 0, 1280, 720);
  const won = view.battle.won;
  text(ctx, won ? '🏆 THE ASHLORD FALLS' : '☠ THE BANNER FALLS', 640, 150, 58,
    won ? '#ffd94c' : '#ff8a6a', 'center', true);
  text(ctx, won ? 'Ash settles over a free valley. The banner still flies.'
    : 'The ash takes another banner. Raise it again.', 640, 196, 22, INK, 'center');
  if (won) text(ctx, '★'.repeat(view.rating.stars) + '☆'.repeat(3 - view.rating.stars), 640, 256, 52, '#ffd94c', 'center', true);
  const s = view.camp.stats;
  const acc = s.shots ? Math.round(100 * s.hits / s.shots) : 0;
  const rows = [
    ['Rounds fought', s.turns], ['Shots taken', s.shots], ['Accuracy', acc + '%'],
    ['Damage dealt', s.damage], ['Enemies slain', s.kills], ['Healing done', s.heals],
    ['Boons claimed', view.camp.perks.length],
  ];
  panel(ctx, 440, 290, 400, 250);
  rows.forEach(([label, value], i) => {
    text(ctx, label, 480, 332 + i * 30, 19, DIM);
    text(ctx, String(value), 800, 332 + i * 30, 19, INK, 'right', true);
  });
  for (const b of view.buttons) drawButton(ctx, b, view.hoverButton === b.id);
}

export function drawHelp(ctx, view) {
  ctx.fillStyle = 'rgba(8,5,10,0.82)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 240, 60, 800, 600);
  text(ctx, 'How to play — Ashfall Banner', 640, 116, 34, '#ffd94c', 'center', true);
  const lines = [
    ['Goal', 'Win 3 battles in a row and slay the Ashlord. Between battles pick a boon.'],
    ['Turns', 'Each hero has 2 AP: move + attack, move twice, or strike twice. Then enemies act.'],
    ['Move', 'Click a hero, then a blue tile. Forest and hills cost 2; rivers, lava, walls block.'],
    ['Attack', 'Click a red-ringed enemy. Hover first: the forecast names every hit modifier.'],
    ['Terrain', 'Forest cover −25% to be hit · high ground +15% hit & +1 range · shrine heals.'],
    ['Flanking', 'An ally beside your target: +15% hit, +2 damage, +15% crit.'],
    ['Abilities', 'Q/W: Shield Bash stuns, Volley & Fireball blast 3×3, Mend heals, Blink teleports…'],
    ['Enemies', 'Goblins swarm, slingers kite, shamans mend, brutes charge, the Ashlord novas.'],
    ['Keys', '1–4/Tab select · Arrow keys cursor · Enter confirm · E end turn · Esc cancel'],
    ['', 'H help · P pause · M mute · R restart campaign'],
  ];
  lines.forEach(([head, body], i) => {
    text(ctx, head, 290, 166 + i * 44, 19, '#ffb03c', 'left', true);
    text(ctx, body, 420, 166 + i * 44, 18, INK);
  });
  text(ctx, 'Click or press H / Esc to close', 640, 628, 17, DIM, 'center');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,5,10,0.7)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, '⏸ PAUSED', 640, 340, 56, '#ffd94c', 'center', true);
  text(ctx, 'Press P or click to resume', 640, 392, 20, INK, 'center');
}
