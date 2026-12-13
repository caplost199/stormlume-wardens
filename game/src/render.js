// Stormlume Wardens — rendering. Indigo night sky, teal slate isles,
// cyan/amber wardens against crimson/magenta wraiths. Everything is
// drawn shapes on one 1280x720 canvas; the first screenshot has to
// read at a glance: cyan move tiles, red attack range, a blast in
// the air, damage numbers, turn order, objective and battle log.

import { VIEW, GRID, PANEL, TERRAIN } from './config.js';
import {
  tileCenter, tileAt, terrainAt, unitAt, selected, reachable, rangeTiles,
  forecast, turnOrder, alive, mapOf, grade, key,
} from './game.js';
import { clamp } from './random.js';
import { isMuted } from './audio.js';

export const BTN = {
  ability: { x: 780, y: 260, w: 296, h: 38 },
  wait: { x: 1088, y: 260, w: 152, h: 38 },
  endTurn: { x: 780, y: 586, w: 460, h: 62 },
};
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(15,23,52,0.92)', stroke = '#2dd4bf55') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#e2e8f0', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lineH = size + 5, weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', weight);
      line = w; yy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', weight);
  return yy;
}

function background(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#0b0620'); g.addColorStop(0.55, '#191038'); g.addColorStop(1, '#0c1a3a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Stars + drifting storm clouds (deterministic pseudo-random).
  for (let i = 0; i < 130; i++) {
    const x = (Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1 * VIEW.w;
    const y = ((Math.sin(i * 311.7) * 12543.8 % 1 + 1) % 1) * 300;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(s.t * 1.4 + i));
    ctx.fillStyle = `rgba(224,242,254,${0.5 * tw})`;
    ctx.fillRect(x, y, i % 7 === 0 ? 2.6 : 1.6, i % 7 === 0 ? 2.6 : 1.6);
  }
  ctx.fillStyle = 'rgba(76,29,149,0.35)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 260 + s.t * 9) % (VIEW.w + 320)) - 160;
    const cy = 26 + (i % 3) * 30;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 130, 24, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 70, cy + 8, 90, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon + lighthouse beam sweeping the sky.
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath(); ctx.arc(1218, 42, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(254,249,195,0.16)';
  ctx.beginPath(); ctx.arc(1218, 42, 40, 0, Math.PI * 2); ctx.fill();
  const beamA = Math.sin(s.t * 0.35) * 0.5 + 2.6;
  const bg = ctx.createLinearGradient(70, 60, 70 + Math.cos(beamA) * 620, 60 + Math.sin(beamA) * 620);
  bg.addColorStop(0, 'rgba(253,224,71,0.20)'); bg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(70, 60);
  ctx.lineTo(70 + Math.cos(beamA - 0.07) * 620, 60 + Math.sin(beamA - 0.07) * 620);
  ctx.lineTo(70 + Math.cos(beamA + 0.07) * 620, 60 + Math.sin(beamA + 0.07) * 620);
  ctx.closePath(); ctx.fill();
}

function drawTerrain(ctx, s, col, row) {
  const { tile } = GRID;
  const x = GRID.x + col * tile, y = GRID.y + row * tile;
  const code = tileAt(s, col, row);
  const checker = (col + row) % 2 === 0;
  if (code === '~') {
    ctx.fillStyle = '#0a1030';
    rr(ctx, x + 2, y + 2, tile - 4, tile - 4, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = y + 24 + i * 24 + Math.sin(s.t * 2 + col + i * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(x + 12, wy);
      ctx.quadraticCurveTo(x + 26, wy - 7, x + 40, wy);
      ctx.quadraticCurveTo(x + 52, wy + 6, x + 62, wy);
      ctx.stroke();
    }
    return;
  }
  let fill = checker ? '#14532d' : '#134e4a';
  fill = checker ? '#155e63' : '#0f4c5c';
  if (code === 'H') fill = checker ? '#8a6d1f' : '#7c5e14';
  if (code === '!') fill = checker ? '#4c1d95' : '#3b1478';
  if (code === 'C') fill = checker ? '#175e63' : '#124e63';
  const g = ctx.createLinearGradient(x, y, x, y + tile);
  g.addColorStop(0, fill); g.addColorStop(1, '#0b2239');
  rr(ctx, x + 2, y + 2, tile - 4, tile - 4, 9);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,0.22)'; ctx.lineWidth = 1; ctx.stroke();

  const cx = x + tile / 2, cy = y + tile / 2;
  if (code === 'C') {
    // Lumen crystal cluster = cover.
    for (const [dx, h, w, colr] of [[-14, 30, 11, '#22d3ee'], [2, 42, 14, '#67e8f9'], [17, 24, 9, '#0ea5e9']]) {
      ctx.fillStyle = colr;
      ctx.beginPath();
      ctx.moveTo(cx + dx - w / 2, cy + 20);
      ctx.lineTo(cx + dx, cy + 20 - h);
      ctx.lineTo(cx + dx + w / 2, cy + 20);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(cx + dx - w / 4, cy + 18);
      ctx.lineTo(cx + dx, cy + 20 - h);
      ctx.lineTo(cx + dx + 2, cy + 18);
      ctx.closePath(); ctx.fill();
    }
    text(ctx, 'COVER', cx, y + tile - 9, 10, '#a5f3fc', 'center', 800);
  } else if (code === 'H') {
    ctx.fillStyle = 'rgba(253,224,71,0.28)';
    rr(ctx, x + 8, y + 8, tile - 16, tile - 16, 8); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      const yy = cy + 12 - i * 15;
      ctx.beginPath();
      ctx.moveTo(cx - 16, yy); ctx.lineTo(cx, yy - 11); ctx.lineTo(cx + 16, yy);
      ctx.stroke();
    }
    text(ctx, 'HIGH +2', cx, y + tile - 9, 10, '#fef08a', 'center', 800);
  } else if (code === '!') {
    ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 3;
    ctx.shadowColor = '#d946ef'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 22); ctx.lineTo(cx - 4, cy - 4);
    ctx.lineTo(cx - 12, cy + 4); ctx.lineTo(cx + 8, cy + 24);
    ctx.moveTo(cx + 18, cy - 18); ctx.lineTo(cx + 4, cy + 2); ctx.lineTo(cx + 16, cy + 16);
    ctx.stroke();
    ctx.shadowBlur = 0;
    text(ctx, 'RIFT −3', cx, y + tile - 9, 10, '#f0abfc', 'center', 800);
  }
}

function highlights(ctx, s) {
  const unit = selected(s);
  if (!unit || unit.dead) return;
  const showFor = s.frozen || (s.phase === 'player' && unit.team === 'hero')
    || (s.phase === 'enemy' && unit.team === 'enemy');
  if (!showFor) return;
  const { tile } = GRID;
  // Move range — cyan (magenta-red for wraiths).
  if (!unit.moved || s.frozen) {
    const reach = reachable(s, unit);
    for (const node of reach.values()) {
      if (node.col === unit.col && node.row === unit.row) continue;
      const x = GRID.x + node.col * tile, y = GRID.y + node.row * tile;
      ctx.fillStyle = unit.team === 'hero' ? 'rgba(34,211,238,0.52)' : 'rgba(244,63,94,0.45)';
      rr(ctx, x + 4, y + 4, tile - 8, tile - 8, 9); ctx.fill();
      ctx.strokeStyle = unit.team === 'hero' ? '#22d3ee' : '#fb7185';
      ctx.lineWidth = 2.6; ctx.stroke();
    }
    // Path preview to hovered tile.
    if (s.hover && reach.has(key(s.hover.col, s.hover.row))) {
      const node = reach.get(key(s.hover.col, s.hover.row));
      ctx.fillStyle = '#fef08a';
      for (const step of node.path) {
        const c = tileCenter(step.col, step.row);
        ctx.beginPath(); ctx.arc(c.x, c.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#854d0e'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
  }
  // Attack range — red tiles holding a foe (green for Mira's mend).
  if (!unit.acted || s.frozen) {
    let minR = unit.minR, maxR = unit.maxR;
    if (s.mode === 'ability' && unit.id === 'sera') { minR = 1; maxR = 4; }
    if (s.mode === 'ability' && unit.id === 'ivo') { minR = 0; maxR = 3; }
    for (const t of rangeTiles(s, unit, minR, maxR)) {
      const occ = unitAt(s, t.col, t.row);
      const x = GRID.x + t.col * tile, y = GRID.y + t.row * tile;
      if (occ && occ.team !== unit.team) {
        ctx.fillStyle = 'rgba(239,68,68,0.42)';
        rr(ctx, x + 3, y + 3, tile - 6, tile - 6, 10); ctx.fill();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.5; ctx.stroke();
        // Crosshair corners.
        ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 3;
        for (const [cx, cy, dx, dy] of [[x + 8, y + 8, 1, 1], [x + tile - 8, y + 8, -1, 1],
          [x + 8, y + tile - 8, 1, -1], [x + tile - 8, y + tile - 8, -1, -1]]) {
          ctx.beginPath();
          ctx.moveTo(cx + dx * 13, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 13);
          ctx.stroke();
        }
      } else if (occ && occ.team === unit.team && unit.healer && occ.id !== unit.id) {
        ctx.fillStyle = 'rgba(52,211,153,0.38)';
        rr(ctx, x + 3, y + 3, tile - 6, tile - 6, 10); ctx.fill();
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 3; ctx.stroke();
      } else if (s.mode === 'ability' && unit.id === 'ivo') {
        ctx.fillStyle = 'rgba(167,139,250,0.20)';
        rr(ctx, x + 5, y + 5, tile - 10, tile - 10, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(196,181,253,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
  }
  // Selected ring.
  const c = tileCenter(unit.col, unit.row);
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
  ctx.setLineDash([9, 6]); ctx.lineDashOffset = -s.t * 26;
  ctx.beginPath(); ctx.arc(unit.px, unit.py + 16, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  if (s.hover) {
    const x = GRID.x + s.hover.col * tile, y = GRID.y + s.hover.row * tile;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
    rr(ctx, x + 2, y + 2, tile - 4, tile - 4, 9); ctx.stroke();
  }
  void c;
}

function drawUnit(ctx, s, u) {
  if (u.alpha <= 0) return;
  const bob = Math.sin(s.t * 2.6 + u.phase) * 2.4;
  const x = u.px + (u.lungeX || 0);
  const y = u.py + (u.lungeY || 0) + bob;
  const scale = u.big ? 1.22 : 1;
  ctx.save();
  ctx.globalAlpha = u.alpha * (u.team === 'hero' && u.acted && s.phase === 'player' && !s.frozen ? 0.62 : 1);
  // Shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(x, u.py + 24, 24 * scale, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.team === 'hero' ? '#22d3ee' : '#f43f5e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, u.py + 23, 25 * scale, 9, 0, 0, Math.PI * 2); ctx.stroke();

  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (u.flash > 0) { ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 26; }
  else { ctx.shadowColor = u.color; ctx.shadowBlur = 13; }

  if (u.team === 'enemy') {
    // Wraith: torn ghost cloak, glowing eyes, claws.
    const g = ctx.createLinearGradient(0, -34, 0, 26);
    g.addColorStop(0, u.color); g.addColorStop(1, u.dark);
    ctx.fillStyle = u.flash > 0 ? '#ffffff' : g;
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.quadraticCurveTo(20, -30, 18, -2);
    ctx.lineTo(14, 24); ctx.lineTo(7, 14); ctx.lineTo(0, 26);
    ctx.lineTo(-7, 14); ctx.lineTo(-14, 24); ctx.lineTo(-18, -2);
    ctx.quadraticCurveTo(-20, -30, 0, -36);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Hood void + eyes.
    ctx.fillStyle = '#1b0530';
    ctx.beginPath(); ctx.ellipse(0, -20, 11, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(-4.5, -21, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.5, -21, 2.6, 0, Math.PI * 2); ctx.fill();
    // Claws / hail shards.
    ctx.strokeStyle = '#fecdd3'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 15, -4); ctx.lineTo(dir * 25, 4);
      ctx.moveTo(dir * 15, 2); ctx.lineTo(dir * 26, 12);
      ctx.stroke();
    }
    if (u.boss) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-13, -34); ctx.lineTo(-9, -48); ctx.lineTo(-3, -37);
      ctx.lineTo(2, -50); ctx.lineTo(7, -37); ctx.lineTo(13, -47); ctx.lineTo(14, -33);
      ctx.closePath(); ctx.fill();
    } else if (u.type === 'brute') {
      ctx.strokeStyle = '#fecdd3'; ctx.lineWidth = 4;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 10, -32);
        ctx.quadraticCurveTo(dir * 22, -42, dir * 18, -50);
        ctx.stroke();
      }
    } else if (u.type === 'spitter') {
      ctx.fillStyle = '#a5f3fc';
      for (const [dx, dy] of [[-12, -34], [0, -40], [12, -34]]) {
        ctx.beginPath();
        ctx.moveTo(dx - 4, dy + 8); ctx.lineTo(dx, dy - 6); ctx.lineTo(dx + 4, dy + 8);
        ctx.closePath(); ctx.fill();
      }
    }
  } else {
    // Warden: cloak, hood, face, class weapon.
    const g = ctx.createLinearGradient(0, -30, 0, 26);
    g.addColorStop(0, u.color); g.addColorStop(1, u.dark);
    ctx.fillStyle = u.flash > 0 ? '#ffffff' : g;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(17, -24, 15, 4);
    ctx.lineTo(18, 24); ctx.lineTo(-18, 24); ctx.lineTo(-15, 4);
    ctx.quadraticCurveTo(-17, -24, 0, -30);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Belt + chest lamp.
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-14, 8, 28, 5);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(0, -2, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(254,240,138,0.35)';
    ctx.beginPath(); ctx.arc(0, -2, 11, 0, Math.PI * 2); ctx.fill();
    // Face + hood rim.
    ctx.fillStyle = '#fcd9b8';
    ctx.beginPath(); ctx.arc(0, -19, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.dark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -19, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(-3.4, -19, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.4, -19, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, -15.5, 3.4, 0.25, Math.PI - 0.25); ctx.stroke();
    // Weapons.
    ctx.lineCap = 'round';
    if (u.id === 'kael') {
      ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(14, 6); ctx.lineTo(30, -22); ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(19, 10); ctx.stroke();
      ctx.fillStyle = '#0e7490';
      rr(ctx, -27, -8, 13, 24, 5); ctx.fill();
      ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2.5; ctx.stroke();
    } else if (u.id === 'sera') {
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(19, -6, 19, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.8;
      const a1 = -1.25, a2 = 1.25;
      ctx.beginPath();
      ctx.moveTo(19 + Math.cos(a1) * 19, -6 + Math.sin(a1) * 19);
      ctx.lineTo(19 + Math.cos(a2) * 19, -6 + Math.sin(a2) * 19);
      ctx.stroke();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(34, -6); ctx.stroke();
    } else if (u.id === 'ivo') {
      ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(22, -26); ctx.stroke();
      ctx.fillStyle = '#c4b5fd';
      ctx.shadowColor = '#a78bfa'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(23, -30, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(23, -30, 3, 0, Math.PI * 2); ctx.fill();
    } else if (u.id === 'mira') {
      ctx.strokeStyle = '#065f46'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(-18, 22); ctx.lineTo(-22, -24); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      rr(ctx, -29, -38, 14, 17, 4); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(-22, -29.5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
      rr(ctx, -29, -38, 14, 17, 4); ctx.stroke();
    }
  }
  ctx.restore();

  // Name + HP bar above the unit.
  ctx.save();
  ctx.globalAlpha = u.alpha;
  const bw = u.big ? 62 : 54;
  const bx = x - bw / 2, by = u.py - (u.big ? 66 : 56);
  text(ctx, u.team === 'hero' ? u.name : (u.boss ? 'Vex ♛' : u.cls), x, by - 9, 12.5,
    u.team === 'hero' ? '#cffafe' : '#ffe4e6', 'center', 800);
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  rr(ctx, bx - 1.5, by - 1.5, bw + 3, 11, 5); ctx.fill();
  const frac = clamp(u.hp / u.maxHp, 0, 1);
  ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#ef4444';
  if (frac > 0) { rr(ctx, bx, by, Math.max(7, bw * frac), 8, 4); ctx.fill(); }
  text(ctx, `${u.hp}`, x, by + 4.5, 10.5, '#ffffff', 'center', 900);
  if (u.team === 'hero' && u.cd > 0 && !u.dead)
    text(ctx, '✦' + u.cd, x + bw / 2 + 11, by + 4, 12, '#c4b5fd', 'center', 900);
  ctx.restore();
}

function effects(ctx, s) {
  for (const e of s.explosions) {
    const k = e.t / e.dur;
    const r = e.r * (0.35 + 0.75 * k);
    const g = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, r);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.95 * (1 - k)) + ')');
    g.addColorStop(0.35, e.color + 'dd');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1 - k * 0.55;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = e.color; ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.92, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const p of s.projectiles) {
    const k = clamp(p.t, 0, 1);
    const x = p.x + (p.x2 - p.x) * k;
    const y = p.y + (p.y2 - p.y) * k - Math.sin(k * Math.PI) * 56;
    // Trail.
    for (let i = 1; i <= 7; i++) {
      const kk = clamp(k - i * 0.035, 0, 1);
      const tx = p.x + (p.x2 - p.x) * kk;
      const ty = p.y + (p.y2 - p.y) * kk - Math.sin(kk * Math.PI) * 56;
      ctx.fillStyle = p.color + Math.floor(160 - i * 20).toString(16).padStart(2, '0');
      ctx.beginPath(); ctx.arc(tx, ty, 7 - i * 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(p.y2 - p.y - Math.cos(k * Math.PI) * 56, p.x2 - p.x));
    if (p.kind === 'arrow') {
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(15, 0); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(15, -5); ctx.lineTo(24, 0); ctx.lineTo(15, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-24, -6); ctx.lineTo(-21, 0); ctx.lineTo(-24, 6); ctx.closePath(); ctx.fill();
    } else {
      ctx.shadowColor = p.color; ctx.shadowBlur = 22;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const sl of s.slashes) {
    const k = sl.t / sl.dur;
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.rotate(sl.spin ? k * Math.PI * 2 : sl.angle);
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = sl.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.shadowColor = sl.color; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(0, 0, 34, -1.15 + k * 1.5, 0.55 + k * 1.5); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 34, -0.9 + k * 1.5, 0.4 + k * 1.5); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const p of s.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife + 0.25, 0, 1);
    ctx.font = `900 ${f.size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(2,6,23,0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function topBar(ctx, s) {
  panel(ctx, 16, 10, VIEW.w - 32, 62, 'rgba(10,14,40,0.94)', '#f59e0b66');
  text(ctx, '🏮 STORMLUME', 34, 29, 24, '#fde68a', 'left', 900);
  text(ctx, 'WARDENS', 34, 54, 17, '#67e8f9', 'left', 900);
  // Turn order by speed.
  text(ctx, 'TURN ORDER', 252, 22, 11, '#94a3b8', 'left', 800);
  const order = turnOrder(s);
  order.forEach((u, i) => {
    const cx = 278 + i * 46, cy = 48;
    const isSel = u.id === s.selectedId;
    ctx.fillStyle = u.dark;
    ctx.beginPath(); ctx.arc(cx, cy, isSel ? 19 : 16.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isSel ? '#fde047' : u.color;
    ctx.lineWidth = isSel ? 3.5 : 2.2; ctx.stroke();
    text(ctx, u.icon, cx, cy + 1, 16, '#ffffff', 'center', 900);
    // Mini HP arc.
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, isSel ? 22.5 : 20, -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * clamp(u.hp / u.maxHp, 0, 1));
    ctx.stroke();
    if (u.team === 'hero' && u.acted && s.phase === 'player')
      text(ctx, '✓', cx + 13, cy - 13, 14, '#4ade80', 'center', 900);
  });
  const phaseTxt = s.phase === 'player' ? `ROUND ${s.round} · WARDENS`
    : s.phase === 'enemy' ? `ROUND ${s.round} · WRAITHS`
    : s.phase === 'victory' ? 'VICTORY' : s.phase === 'defeat' ? 'DEFEAT' : 'ISLE SECURED';
  const phaseCol = s.phase === 'enemy' ? '#fb7185' : s.phase === 'player' ? '#67e8f9' : '#fde68a';
  text(ctx, phaseTxt, 1250, 30, 21, phaseCol, 'right', 900);
  text(ctx, `Isle ${s.mapIndex + 1}/3 · Wraiths left ${alive(s, 'enemy').length} · ${isMuted() ? '🔇 M' : '🔊 M'}`,
    1250, 55, 14.5, '#cbd5e1', 'right', 700);
}

function sidePanel(ctx, s) {
  const { x, w } = PANEL;
  // Objective.
  panel(ctx, x, 84, w, 62, 'rgba(69,26,3,0.88)', '#f59e0b88');
  text(ctx, '🎯 ' + mapOf(s).name.toUpperCase(), x + 16, 102, 17.5, '#fde68a', 'left', 900);
  text(ctx, mapOf(s).objective, x + 16, 127, 16, '#fef3c7', 'left', 700);

  // Selected unit card.
  panel(ctx, x, 154, w, 152);
  const unit = selected(s);
  if (unit) {
    ctx.fillStyle = unit.dark;
    ctx.beginPath(); ctx.arc(x + 46, 196, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = unit.color; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, unit.icon, x + 46, 198, 30, '#ffffff', 'center', 900);
    text(ctx, unit.name, x + 88, 182, 25, '#ffffff', 'left', 900);
    text(ctx, unit.cls + (unit.team === 'enemy' ? ' · wraith' : ' · warden'),
      x + 88, 206, 15.5, unit.color, 'left', 800);
    // HP bar.
    const bx = x + 88, bw = w - 112;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    rr(ctx, bx, 220, bw, 17, 8); ctx.fill();
    const frac = clamp(unit.hp / unit.maxHp, 0, 1);
    ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#ef4444';
    if (frac > 0) { rr(ctx, bx + 2, 222, Math.max(10, (bw - 4) * frac), 13, 6); ctx.fill(); }
    text(ctx, `HP ${unit.hp} / ${unit.maxHp}`, bx + bw / 2, 229, 14, '#ffffff', 'center', 900);
    const stats = [
      ['MOVE', unit.move], ['RANGE', unit.minR === unit.maxR ? unit.maxR : `${unit.minR}–${unit.maxR}`],
      ['DAMAGE', unit.dmg], ['SPEED', unit.spd],
    ];
    stats.forEach(([label, val], i) => {
      const sx = x + 22 + i * 118;
      text(ctx, label, sx, 252, 11.5, '#94a3b8', 'left', 800);
      text(ctx, String(val), sx + 62, 252, 17, '#e0f2fe', 'left', 900);
    });
    // Buttons.
    const canAct = s.phase === 'player' && unit.team === 'hero' && !unit.acted;
    const ab = BTN.ability;
    const abReady = canAct && unit.ability && unit.cd === 0;
    rr(ctx, ab.x, ab.y, ab.w, ab.h, 10);
    ctx.fillStyle = s.mode === 'ability' ? '#7c3aed' : abReady ? '#5b21b6' : 'rgba(51,65,85,0.7)';
    ctx.fill();
    ctx.strokeStyle = abReady ? '#c4b5fd' : '#475569'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, unit.ability
      ? `✦ ${unit.ability.name}${unit.cd > 0 ? ` (ready in ${unit.cd})` : ''}`
      : '✦ No ability', ab.x + ab.w / 2, ab.y + ab.h / 2, 17,
      abReady || s.mode === 'ability' ? '#ffffff' : '#94a3b8', 'center', 900);
    const wb = BTN.wait;
    rr(ctx, wb.x, wb.y, wb.w, wb.h, 10);
    ctx.fillStyle = canAct ? '#164e63' : 'rgba(51,65,85,0.7)'; ctx.fill();
    ctx.strokeStyle = canAct ? '#22d3ee' : '#475569'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '⏸ WAIT', wb.x + wb.w / 2, wb.y + wb.h / 2, 17,
      canAct ? '#cffafe' : '#94a3b8', 'center', 900);
  }

  // Forecast / terrain / help box.
  panel(ctx, x, 314, w, 90, 'rgba(30,10,50,0.92)', '#e879f955');
  drawForecast(ctx, s, x);

  // Battle log.
  panel(ctx, x, 412, w, 164, 'rgba(8,20,38,0.92)', '#38bdf844');
  text(ctx, '📜 BATTLE LOG', x + 16, 430, 14, '#7dd3fc', 'left', 900);
  const lines = s.log.slice(-7);
  lines.forEach((line, i) => {
    const isHead = line.startsWith('—');
    text(ctx, line.length > 62 ? line.slice(0, 61) + '…' : line,
      x + 16, 454 + i * 17.5, 14.5, isHead ? '#fde68a' : '#dbeafe', 'left', isHead ? 800 : 600);
  });

  // End turn.
  const eb = BTN.endTurn;
  const canEnd = s.phase === 'player' && !s.anims.length;
  const pulse = canEnd ? 0.5 + 0.5 * Math.sin(s.t * 4) : 0;
  rr(ctx, eb.x, eb.y, eb.w, eb.h, 14);
  const g = ctx.createLinearGradient(eb.x, eb.y, eb.x, eb.y + eb.h);
  if (canEnd) { g.addColorStop(0, '#f59e0b'); g.addColorStop(1, '#ea580c'); }
  else { g.addColorStop(0, '#334155'); g.addColorStop(1, '#1e293b'); }
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = canEnd ? `rgba(253,224,71,${0.6 + pulse * 0.4})` : '#475569';
  ctx.lineWidth = 3; ctx.stroke();
  text(ctx, s.phase === 'enemy' ? '☁ WRAITHS ARE MOVING…' : '▶  END TURN  (Space)',
    eb.x + eb.w / 2, eb.y + eb.h / 2, 25, canEnd ? '#fff7ed' : '#94a3b8', 'center', 900);
}

export function hoverForecast(s) {
  const unit = selected(s);
  if (!unit || !s.hover || unit.acted) return null;
  const occ = unitAt(s, s.hover.col, s.hover.row);
  if (!occ || occ.team === unit.team) return null;
  const d = Math.abs(occ.col - unit.col) + Math.abs(occ.row - unit.row);
  let minR = unit.minR, maxR = unit.maxR, opts = {};
  if (s.mode === 'ability' && unit.id === 'sera') { minR = 1; maxR = 4; opts = { dmg: 14, ignoreCover: true, noCounter: true }; }
  if (s.mode === 'ability' && unit.id === 'ivo') { minR = 0; maxR = 3; opts = { dmg: 12, noCounter: true }; }
  if (d < minR || d > maxR) return null;
  return { atk: unit, def: occ, f: forecast(s, unit, occ, opts) };
}

function drawForecast(ctx, s, x) {
  const hf = hoverForecast(s);
  const unit = selected(s);
  if (hf) {
    const { atk, def, f } = hf;
    text(ctx, `⚔ FORECAST — ${atk.name} → ${def.name}`, x + 16, 332, 16.5, '#fda4af', 'left', 900);
    text(ctx, `Hit ${f.hit}%`, x + 16, 362, 22, '#ffffff', 'left', 900);
    text(ctx, `Damage ${f.dmg}`, x + 145, 362, 22, '#fde68a', 'left', 900);
    text(ctx, `Crit ${f.crit}%`, x + 300, 362, 22, '#f0abfc', 'left', 900);
    const bits = [];
    if (atk.aoe || (s.mode === 'ability' && atk.id === 'ivo')) bits.push('blast radius 1');
    if (f.cover) bits.push(`cover −${f.cover} dmg, −20% hit`);
    if (f.highAtk) bits.push('high perch +2 dmg');
    bits.push(f.canCounter ? `counter ${f.counterDmg} dmg if it survives` : 'no counter');
    if (f.dmg >= def.hp) bits.push('☠ LETHAL');
    text(ctx, bits.join(' · '), x + 16, 388, 15, '#e9d5ff', 'left', 700);
    return;
  }
  if (s.hover) {
    const terr = terrainAt(s, s.hover.col, s.hover.row);
    const occ = unitAt(s, s.hover.col, s.hover.row);
    text(ctx, occ ? `${occ.name} — ${occ.cls} · HP ${occ.hp}/${occ.maxHp}` : 'TERRAIN',
      x + 16, 332, 16.5, occ ? occ.color : '#a5f3fc', 'left', 900);
    text(ctx, TERRAIN[tileAt(s, s.hover.col, s.hover.row)].name, x + 16, 360, 17, '#e2e8f0', 'left', 700);
    void terr;
  } else if (unit && unit.ability) {
    text(ctx, `✦ ${unit.ability.name}`, x + 16, 332, 16.5, '#c4b5fd', 'left', 900);
    wrap(ctx, unit.ability.desc + (unit.cd > 0 ? ` Ready in ${unit.cd} round(s).` : ' Ready now — press Q or the purple button.'),
      x + 16, 358, PANEL.w - 32, 15.5, '#e9d5ff', 21);
  } else {
    text(ctx, 'Hover a wraith in red range for a forecast.', x + 16, 348, 16, '#cbd5e1', 'left', 700);
  }
  if (!hf)
    text(ctx, 'Cyan = move · Red = attack · Tab next warden · Esc cancel',
      x + 16, 390, 14, '#94a3b8', 'left', 600);
}

function overlay(ctx, s) {
  if (s.phase === 'mapclear') {
    panel(ctx, 190, 300, 400, 130, 'rgba(6,40,30,0.95)', '#34d399');
    text(ctx, '🏮 ISLE SECURED!', 390, 338, 34, '#6ee7b7', 'center', 900);
    text(ctx, 'Wardens recover +8 HP.', 390, 374, 18, '#d1fae5', 'center', 700);
    text(ctx, 'Press ENTER / click for the next isle', 390, 402, 16, '#a7f3d0', 'center', 800);
    return;
  }
  if (s.phase !== 'victory' && s.phase !== 'defeat') return;
  ctx.fillStyle = 'rgba(4,6,24,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const win = s.phase === 'victory';
  panel(ctx, 330, 110, 620, 500, win ? 'rgba(40,26,4,0.97)' : 'rgba(40,6,20,0.97)',
    win ? '#f59e0b' : '#f43f5e');
  text(ctx, win ? '☀ THE STORM BREAKS ☀' : '☁ THE LAMP GOES DARK', 640, 168, 40,
    win ? '#fde68a' : '#fda4af', 'center', 900);
  text(ctx, win
    ? 'Vex dissolves. Three lamps burn again over the sky-sea.'
    : 'The wraiths snuff the last lamp. The isles go dark.',
    640, 208, 17.5, '#e2e8f0', 'center', 700);
  if (win) {
    const g = grade(s);
    // Grade medallion.
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(640, 300, 52, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 5; ctx.stroke();
    text(ctx, g.letter, 640, 304, 64, '#451a03', 'center', 900);
    text(ctx, `SCORE ${g.score}`, 640, 384, 30, '#ffffff', 'center', 900);
    const rows = [
      ['Wardens standing', `${g.survivors} / 4`],
      ['Wraiths banished', String(s.stats.kills)],
      ['Damage dealt', String(s.stats.damage)],
      ['Healing done', String(s.stats.heals)],
      ['Rounds fought', String(g.rounds)],
    ];
    rows.forEach(([label, val], i) => {
      const y = 424 + i * 30;
      text(ctx, label, 470, y, 17, '#cbd5e1', 'left', 700);
      text(ctx, val, 810, y, 17, '#fde68a', 'right', 900);
    });
  } else {
    text(ctx, `Wraiths banished: ${s.stats.kills} · reached Isle ${s.mapIndex + 1} of 3`,
      640, 300, 20, '#e2e8f0', 'center', 800);
  }
  text(ctx, 'Press R or click to play again  ·  ?seed=N replays a storm',
    640, 578, 16.5, '#94a3b8', 'center', 700);
}

export function render(ctx, s) {
  background(ctx, s);
  ctx.save();
  if (s.shake > 0.1)
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  // Board frame (floating isle slab).
  const bw = GRID.cols * GRID.tile, bh = GRID.rows * GRID.tile;
  ctx.fillStyle = 'rgba(2,6,23,0.75)';
  rr(ctx, GRID.x - 10, GRID.y - 8, bw + 20, bh + 26, 18); ctx.fill();
  ctx.strokeStyle = '#2dd4bf88'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.moveTo(GRID.x + 60, GRID.y + bh + 16);
  ctx.lineTo(GRID.x + bw - 60, GRID.y + bh + 16);
  ctx.lineTo(GRID.x + bw / 2, GRID.y + bh + 52);
  ctx.closePath(); ctx.fill();
  for (let row = 0; row < GRID.rows; row++)
    for (let col = 0; col < GRID.cols; col++) drawTerrain(ctx, s, col, row);
  highlights(ctx, s);
  const sorted = s.units.slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, s, u);
  effects(ctx, s);
  ctx.restore();

  topBar(ctx, s);
  sidePanel(ctx, s);

  // Controls strip under the board.
  text(ctx, 'Click warden → cyan tile to move → red wraith to strike · Q ability · Tab next · Space end turn · M mute',
    24, 692, 15, '#a5b4fc', 'left', 700);

  if (s.banner && s.bannerT > 0 && s.phase !== 'victory' && s.phase !== 'defeat') {
    const a = clamp(s.bannerT / 0.6, 0, 1);
    ctx.globalAlpha = a;
    panel(ctx, 170, 96, 440, 54, 'rgba(10,14,40,0.92)', '#fde04788');
    text(ctx, s.banner.text, 390, 124, 25, s.banner.color, 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (s.message && s.messageT > 0) {
    ctx.globalAlpha = clamp(s.messageT / 0.5, 0, 1);
    panel(ctx, 120, 612, 540, 40, 'rgba(10,14,40,0.94)', '#67e8f988');
    text(ctx, s.message, 390, 633, 16.5, '#e0f2fe', 'center', 800);
    ctx.globalAlpha = 1;
  }
  overlay(ctx, s);
}
