// Original procedural art: textured tiles and silhouette-distinct units,
// all drawn with canvas paths. No image assets anywhere in the game.
import { tileHash } from './rng.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const TILE_BASE = {
  '.': ['#4a4238', '#554a3c'], f: ['#33482e', '#3d5736'], h: ['#6b5a43', '#7a684c'],
  w: ['#1d4e63', '#25647d'], l: ['#7a2408', '#9c3208'], '#': ['#3a3a42', '#45454f'],
  b: ['#6e4f2e', '#7d5a35'], s: ['#5c4a2a', '#6d5832'],
};

export function drawTile(ctx, ch, gx, gy, px, py, size, time) {
  const [base, alt] = TILE_BASE[ch] || TILE_BASE['.'];
  ctx.fillStyle = (gx + gy) % 2 ? base : alt;
  ctx.fillRect(px, py, size, size);
  // Procedural speckle so no two tiles look stamped.
  for (let i = 0; i < 7; i++) {
    const hx = tileHash(gx, gy, i), hy = tileHash(gy, gx, i + 9);
    ctx.fillStyle = hx > 0.5 ? 'rgba(255,235,200,0.07)' : 'rgba(0,0,0,0.13)';
    ctx.fillRect(px + 4 + hx * (size - 10), py + 4 + hy * (size - 10), 3, 2);
  }
  const cx = px + size / 2, cy = py + size / 2;
  if (ch === 'f') drawEmberwood(ctx, gx, gy, px, py, size);
  else if (ch === 'h') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.moveTo(px + 6, py + size - 8); ctx.lineTo(cx, py + 14); ctx.lineTo(px + size - 6, py + size - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,180,0.5)';
    ctx.beginPath(); ctx.moveTo(cx - 7, py + 24); ctx.lineTo(cx, py + 14); ctx.lineTo(cx + 7, py + 24); ctx.lineTo(cx, py + 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('▲', px + size - 11, py + 16);
  } else if (ch === 'w') {
    ctx.strokeStyle = 'rgba(170,225,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18, off = Math.sin(time / 700 + gx + i * 2) * 4;
      ctx.beginPath(); ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(cx, wy - 5, px + size - 8 + off, wy); ctx.stroke();
    }
  } else if (ch === 'l') {
    ctx.fillStyle = '#ff7a26';
    for (let i = 0; i < 4; i++) {
      const hx = tileHash(gx, gy, i + 30), hy = tileHash(gy, gx, i + 40);
      const r = 4 + hx * 7 + Math.sin(time / 400 + i * 2 + gx) * 1.5;
      ctx.beginPath(); ctx.ellipse(px + 10 + hx * (size - 20), py + 10 + hy * (size - 20), r, r * 0.55, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.ellipse(cx, cy, 7, 4, 0, 0, 7); ctx.fill();
  } else if (ch === '#') {
    ctx.fillStyle = '#2c2c33'; ctx.fillRect(px + 5, py + 8, size - 10, size - 12);
    ctx.fillStyle = '#55555f'; ctx.fillRect(px + 5, py + 8, size - 10, 9);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 8, size - 10, size - 12);
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 30); ctx.lineTo(px + size - 5, py + 30);
    ctx.moveTo(cx, py + 17); ctx.lineTo(cx, py + 30);
    ctx.moveTo(px + 20, py + 30); ctx.lineTo(px + 20, py + size - 4);
    ctx.moveTo(px + size - 20, py + 30); ctx.lineTo(px + size - 20, py + size - 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,150,60,0.8)';
    ctx.fillRect(px + 12 + tileHash(gx, gy, 3) * 30, py + 12, 3, 3);
  } else if (ch === 'b') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 15, size - 6, 3);
    ctx.fillStyle = '#8a683d'; ctx.fillRect(px, py + 2, size, 5); ctx.fillRect(px, py + size - 7, size, 5);
  } else if (ch === 's') {
    const glow = 0.6 + Math.sin(time / 500) * 0.25;
    ctx.fillStyle = `rgba(255,190,70,${glow})`;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 7); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(12,10,8,0.45)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
}

function drawEmberwood(ctx, gx, gy, px, py, size) {
  for (let i = 0; i < 3; i++) {
    const tx = px + 14 + tileHash(gx, gy, i + 50) * (size - 28);
    const ty = py + 16 + tileHash(gy, gx, i + 60) * (size - 26);
    const r = 10 + tileHash(gx, gy, i + 70) * 6;
    ctx.fillStyle = '#241a10'; ctx.fillRect(tx - 2, ty + r - 4, 4, 8);
    ctx.fillStyle = i ? '#2c5226' : '#38662f';
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,50,0.85)';
    ctx.beginPath(); ctx.arc(tx - r * 0.35, ty - r * 0.3, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + r * 0.4, ty + r * 0.15, 1.8, 0, 7); ctx.fill();
  }
}

// One figure, drawn at (cx, feetY). kind decides the silhouette: shield,
// bow, pointed hat, halo, ears, mask, horns or crown — readable at 64px.
export function drawFigure(ctx, kind, color, dark, cx, feetY, s, facing, bob = 0, flash = 0) {
  const y = feetY - bob;
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(facing * s, s);
  const big = kind === 'brute' || kind === 'ashlord' ? 1.22 : 1;
  ctx.scale(big, big);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2, 15, 4.5, 0, 0, 7); ctx.fill();
  // cloak / body
  ctx.fillStyle = flash > 0 ? '#ffffff' : dark;
  ctx.beginPath();
  ctx.moveTo(-11, 0); ctx.quadraticCurveTo(-13, -22, -6, -30);
  ctx.lineTo(6, -30); ctx.quadraticCurveTo(13, -22, 11, 0);
  ctx.quadraticCurveTo(0, 3, -11, 0); ctx.fill();
  ctx.fillStyle = flash > 0 ? '#ffe9e9' : color;
  ctx.beginPath();
  ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-8, -20, -4, -29);
  ctx.lineTo(4, -29); ctx.quadraticCurveTo(8, -20, 7, 0);
  ctx.quadraticCurveTo(0, 2, -7, 0); ctx.fill();
  ctx.strokeStyle = flash > 0 ? '#fff' : dark; ctx.lineWidth = 3; // sash + belt
  ctx.beginPath(); ctx.moveTo(-6, -27); ctx.lineTo(6, -14); ctx.stroke();
  ctx.fillStyle = flash > 0 ? '#fff' : '#2c2016'; ctx.fillRect(-7, -11, 14, 3);
  ctx.fillStyle = '#ffd94c'; ctx.fillRect(-1.6, -11, 3.2, 3);
  // head
  const skin = kind === 'goblin' ? '#a8d86a' : kind === 'ashlord' ? '#5a2c1c' : '#f0c8a0';
  ctx.fillStyle = flash > 0 ? '#ffffff' : skin;
  ctx.beginPath(); ctx.arc(0, -36, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#201812';
  ctx.beginPath(); ctx.arc(2.8, -37, 1.3, 0, 7); ctx.fill();
  drawKindGear(ctx, kind, color, dark, flash);
  ctx.restore();
}

function drawKindGear(ctx, kind, color, dark, flash) {
  const metal = flash > 0 ? '#fff' : '#cfd6dd';
  if (kind === 'knight') {
    ctx.fillStyle = flash > 0 ? '#fff' : '#9fb2c4'; // helm + plume
    ctx.beginPath(); ctx.arc(0, -38, 8, Math.PI, 0); ctx.fill();
    ctx.fillRect(-8, -39, 16, 3);
    ctx.fillStyle = '#2c3440'; ctx.fillRect(1, -37, 6, 2.2); // visor slit
    ctx.fillStyle = '#d23c3c';
    ctx.beginPath(); ctx.moveTo(-2, -46); ctx.quadraticCurveTo(6, -50, 10, -44); ctx.quadraticCurveTo(3, -43, -2, -42); ctx.fill();
    ctx.fillStyle = '#8a5a1d'; // shield
    ctx.beginPath(); ctx.moveTo(9, -30); ctx.lineTo(19, -28); ctx.lineTo(18, -12); ctx.quadraticCurveTo(14, -6, 10, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; ctx.fillRect(13, -27, 2.5, 14);
    ctx.strokeStyle = metal; ctx.lineWidth = 3; // sword
    ctx.beginPath(); ctx.moveTo(-9, -22); ctx.lineTo(-17, -34); ctx.stroke();
  } else if (kind === 'archer' || kind === 'slinger') {
    ctx.fillStyle = dark; // hood
    ctx.beginPath(); ctx.arc(0, -37, 9, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(0, -30, -9, -37); ctx.fill();
    ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 2.6; // bow
    ctx.beginPath(); ctx.arc(13, -22, 13, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(17, -34); ctx.lineTo(17, -10); ctx.stroke();
    ctx.strokeStyle = metal; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(4, -22); ctx.lineTo(19, -22); ctx.stroke();
  } else if (kind === 'mage') {
    ctx.fillStyle = dark; // pointed hat
    ctx.beginPath(); ctx.moveTo(-10, -41); ctx.lineTo(3, -60); ctx.quadraticCurveTo(6, -50, 10, -41); ctx.closePath(); ctx.fill();
    ctx.fillRect(-11, -42, 22, 3.5);
    ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.arc(3, -58, 2.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 3; // staff
    ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(14, -40); ctx.stroke();
    ctx.fillStyle = '#ff8a3c'; ctx.beginPath(); ctx.arc(14, -43, 4.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(14, -43, 2.2, 0, 7); ctx.fill();
  } else if (kind === 'cleric') {
    ctx.strokeStyle = '#ffd94c'; ctx.lineWidth = 2.6; // halo
    ctx.beginPath(); ctx.ellipse(0, -47, 8, 3, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff6dd'; ctx.fillRect(-7, -30, 14, 4);
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 3; // mace
    ctx.beginPath(); ctx.moveTo(10, -14); ctx.lineTo(15, -30); ctx.stroke();
    ctx.fillStyle = metal; ctx.beginPath(); ctx.arc(15.5, -33, 4.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd94c'; ctx.fillRect(-1.5, -26, 3, 10); ctx.fillRect(-4.5, -23, 9, 3);
  } else if (kind === 'goblin') {
    ctx.fillStyle = '#a8d86a'; // long ears
    ctx.beginPath(); ctx.moveTo(-6, -40); ctx.lineTo(-17, -46); ctx.lineTo(-7, -33); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -40); ctx.lineTo(16, -45); ctx.lineTo(7, -33); ctx.fill();
    ctx.strokeStyle = metal; ctx.lineWidth = 2.6; // dagger
    ctx.beginPath(); ctx.moveTo(9, -18); ctx.lineTo(17, -26); ctx.stroke();
  } else if (kind === 'shaman') {
    ctx.fillStyle = '#e8e0cc'; // bone mask
    ctx.beginPath(); ctx.ellipse(1, -36, 7, 8.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#201812';
    ctx.beginPath(); ctx.arc(3.5, -38, 1.8, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(-2, -38, 1.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(13, -42); ctx.stroke();
    ctx.fillStyle = '#5ad0c8'; ctx.beginPath(); ctx.arc(13, -45, 4.4, 0, 7); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; // feather
    ctx.beginPath(); ctx.moveTo(-5, -44); ctx.quadraticCurveTo(-13, -54, -9, -58); ctx.stroke();
  } else if (kind === 'brute') {
    ctx.strokeStyle = '#e8ddc8'; ctx.lineWidth = 3.4; // horns
    ctx.beginPath(); ctx.moveTo(-6, -42); ctx.quadraticCurveTo(-15, -48, -14, -55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -42); ctx.quadraticCurveTo(14, -48, 13, -55); ctx.stroke();
    ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 3.4; // axe haft
    ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(16, -34); ctx.stroke();
    ctx.fillStyle = metal;
    ctx.beginPath(); ctx.moveTo(16, -38); ctx.quadraticCurveTo(26, -32, 22, -22); ctx.quadraticCurveTo(17, -28, 15, -30); ctx.closePath(); ctx.fill();
  } else if (kind === 'ashlord') {
    ctx.fillStyle = 'rgba(122,44,20,0.95)'; // ember wings
    ctx.beginPath(); ctx.moveTo(-6, -30); ctx.quadraticCurveTo(-26, -48, -24, -24); ctx.quadraticCurveTo(-14, -30, -8, -18); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -30); ctx.quadraticCurveTo(24, -50, 26, -26); ctx.quadraticCurveTo(15, -31, 8, -18); ctx.fill();
    ctx.fillStyle = '#ffb03c'; // crown of flame
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6 - 3, -43); ctx.quadraticCurveTo(i * 6, -56 - (i === 0 ? 4 : 0), i * 6 + 3, -43);
      ctx.fill();
    }
    ctx.strokeStyle = '#3a1c10'; ctx.lineWidth = 3.6; // greatsword
    ctx.beginPath(); ctx.moveTo(11, -12); ctx.lineTo(20, -40); ctx.stroke();
    ctx.strokeStyle = '#ff8a3c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(12, -15); ctx.lineTo(20, -40); ctx.stroke();
    ctx.fillStyle = '#ff5a26'; // burning eyes
    ctx.beginPath(); ctx.arc(2.8, -37, 1.6, 0, 7); ctx.fill();
  }
}

// Title-screen backdrop: ember sky, ruined keep silhouette, drifting ash.
export function drawBackdrop(ctx, w, h, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1a1226'); sky.addColorStop(0.55, '#47202a'); sky.addColorStop(1, '#7a3418');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffb03c';
  ctx.beginPath(); ctx.arc(w * 0.78, h * 0.26, 52, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,120,40,0.35)';
  ctx.beginPath(); ctx.arc(w * 0.78, h * 0.26, 78, 0, 7); ctx.fill();
  // distant peaks
  ctx.fillStyle = '#2c1a2e';
  ctx.beginPath(); ctx.moveTo(0, h * 0.72);
  for (let i = 0; i <= 8; i++) ctx.lineTo((w / 8) * i, h * (0.52 + tileHash(i, 3, 1) * 0.2));
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  // ruined keep
  ctx.fillStyle = '#170f1c';
  const kx = w * 0.62, ky = h * 0.78;
  ctx.fillRect(kx, ky - 190, 150, 190);
  ctx.fillRect(kx - 42, ky - 140, 42, 140);
  ctx.fillRect(kx + 150, ky - 155, 46, 155);
  for (let i = 0; i < 5; i++) ctx.fillRect(kx + i * 32, ky - 208, 18, 20);
  ctx.fillStyle = '#ffb03c';
  for (let i = 0; i < 7; i++) {
    const flicker = 0.5 + Math.sin(time / 300 + i * 2.4) * 0.4;
    ctx.globalAlpha = flicker;
    ctx.fillRect(kx + 18 + tileHash(i, 8, 2) * 115, ky - 160 + tileHash(i, 9, 2) * 120, 7, 10);
  }
  ctx.globalAlpha = 1;
  // banner on the keep
  ctx.strokeStyle = '#0d0812'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(kx + 75, ky - 208); ctx.lineTo(kx + 75, ky - 268); ctx.stroke();
  ctx.fillStyle = '#c8352a';
  const wave = Math.sin(time / 350) * 5;
  ctx.beginPath();
  ctx.moveTo(kx + 75, ky - 268); ctx.quadraticCurveTo(kx + 112, ky - 262 + wave, kx + 142, ky - 252 + wave);
  ctx.quadraticCurveTo(kx + 110, ky - 244 + wave, kx + 75, ky - 238);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94c'; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('✦', kx + 102, ky - 246 + wave * 0.6);
  // ground + drifting ash
  ctx.fillStyle = '#120a10'; ctx.fillRect(0, h * 0.78, w, h * 0.22);
  for (let i = 0; i < 70; i++) {
    const ax = (tileHash(i, 1, 5) * w + time / (26 + (i % 5) * 9)) % w;
    const ay = (tileHash(i, 2, 5) * h + Math.sin(time / 900 + i) * 14 + h) % h;
    ctx.fillStyle = i % 6 ? 'rgba(255,220,190,0.5)' : 'rgba(255,150,60,0.9)';
    ctx.fillRect(ax, ay, i % 6 ? 2.4 : 3.4, i % 6 ? 2.4 : 3.4);
  }
}
