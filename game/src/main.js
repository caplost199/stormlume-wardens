// Stormlume Wardens — entry point. Mouse + keyboard tactics:
// click a warden, move on cyan, strike the red, Q for abilities,
// Tab cycles wardens, Space ends the turn. ?seed=N replays a storm;
// ?shot=cover|battle|map|victory stages the repo screenshots.

import { VIEW, GRID } from './config.js';
import {
  createGame, update, selected, unitAt, reachable, attack, useAbility,
  waitUnit, endTurn, nextMap, selectUnit, say, key, inGrid, busy, moveUnit,
} from './game.js';
import { render, BTN } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
let state = createGame(seed);
const shot = params.get('shot');
if (shot) stageShot(state, shot);
else say(state, 'Click a warden, move on cyan, strike a red wraith!');

const status = document.getElementById('status');
const announce = (msg) => { if (status) status.textContent = msg; };
// Playtest hook: lets headless QC read the battle state.
window.__stormlume = { get state() { return state; } };

function restart() {
  state = createGame(seed);
  say(state, 'A new storm gathers. Click a warden to begin!');
  announce('New game. Round 1, wardens to act.');
}

function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
function tileAtPx(x, y) {
  const col = Math.floor((x - GRID.x) / GRID.tile);
  const row = Math.floor((y - GRID.y) / GRID.tile);
  return inGrid(col, row) ? { col, row } : null;
}
const manhattan = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

function abilityButton() {
  const unit = selected(state);
  if (!unit || unit.team !== 'hero' || unit.acted || state.phase !== 'player' || busy(state)) return;
  if (unit.cd > 0) { sfx.deny(); say(state, `${unit.ability.name} is ready in ${unit.cd} round(s).`); return; }
  if (unit.id === 'kael' || unit.id === 'mira') useAbility(state, unit);
  else {
    state.mode = state.mode === 'ability' ? 'move' : 'ability';
    sfx.select();
    say(state, state.mode === 'ability'
      ? `${unit.ability.name}: pick a target in range.`
      : 'Ability cancelled.');
  }
}

function clickTile(tile) {
  const unit = selected(state);
  const occ = unitAt(state, tile.col, tile.row);
  // Mira mends a clicked ally in range instead of selecting them.
  if (unit && unit.healer && !unit.acted && occ && occ.team === 'hero'
      && occ.id !== unit.id && manhattan(unit, occ) <= unit.maxR
      && occ.hp < occ.maxHp && state.mode === 'move') {
    attack(state, unit, occ);
    announce(`Mira mends ${occ.name}`);
    return;
  }
  if (occ && occ.team === 'hero') { selectUnit(state, occ); return; }
  if (!unit || unit.team !== 'hero' || unit.acted) {
    if (occ) { selectUnit(state, occ); say(state, `${occ.name}: HP ${occ.hp}/${occ.maxHp}, damage ${occ.dmg}.`); }
    return;
  }
  if (state.mode === 'ability') {
    if (unit.id === 'ivo' && manhattan(unit, tile) <= 3) {
      useAbility(state, unit, tile);
      announce('Ivo unleashes Tempest Nova');
    } else if (unit.id === 'sera' && occ && occ.team === 'enemy' && manhattan(unit, occ) <= 4) {
      useAbility(state, unit, occ);
      announce(`Sera fires Piercing Gale at ${occ.name}`);
    } else { sfx.deny(); say(state, 'No valid ability target there. Esc cancels.'); }
    return;
  }
  if (occ && occ.team === 'enemy') {
    const d = manhattan(unit, occ);
    if (d >= unit.minR && d <= unit.maxR) {
      attack(state, unit, occ);
      announce(`${unit.name} attacks ${occ.name}`);
    } else {
      sfx.deny();
      say(state, `${occ.name} is ${d} tiles away — ${unit.name}'s range is ${unit.minR}–${unit.maxR}. Move closer (cyan).`);
      selectUnit(state, unit);
    }
    return;
  }
  if (!unit.moved) {
    const node = reachable(state, unit).get(key(tile.col, tile.row));
    if (node && node.path.length) {
      moveSelected(node);
      return;
    }
  }
  sfx.deny();
  say(state, unit.moved
    ? `${unit.name} has moved — strike a red wraith, Q for ability, or WAIT.`
    : 'That tile is out of reach. Cyan tiles are move range.');
}

function moveSelected(node) {
  const unit = selected(state);
  moveUnit(state, unit, node, () => {
    if (state.phase === 'player')
      say(state, `${unit.name} moved. Strike a red wraith, Q ability, or WAIT.`);
  });
}

function press(x, y) {
  ensureAudio();
  if (state.frozen) return;
  if (state.phase === 'victory' || state.phase === 'defeat') { restart(); return; }
  if (state.phase === 'mapclear') { nextMap(state); return; }
  if (inRect(x, y, BTN.endTurn)) { endTurn(state); return; }
  if (inRect(x, y, BTN.ability)) { abilityButton(); return; }
  if (inRect(x, y, BTN.wait)) {
    const unit = selected(state);
    if (unit && unit.team === 'hero' && !unit.acted && state.phase === 'player' && !busy(state))
      waitUnit(state, unit);
    return;
  }
  if (state.phase !== 'player' || busy(state)) return;
  const tile = tileAtPx(x, y);
  if (tile) clickTile(tile);
}

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * VIEW.w / rect.width,
    y: (ev.clientY - rect.top) * VIEW.h / rect.height,
  };
}
canvas.addEventListener('pointerdown', (ev) => {
  const p = canvasPos(ev);
  press(p.x, p.y);
});
canvas.addEventListener('pointermove', (ev) => {
  if (state.frozen) return;
  const p = canvasPos(ev);
  state.hover = tileAtPx(p.x, p.y);
});
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'tab') ev.preventDefault();
  ensureAudio();
  if (state.frozen) return;
  if (k === 'm') { say(state, toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (state.phase === 'victory' || state.phase === 'defeat') {
    if (k === 'r' || k === 'enter' || k === ' ') restart();
    return;
  }
  if (state.phase === 'mapclear') {
    if (k === 'enter' || k === ' ') nextMap(state);
    return;
  }
  if (state.phase !== 'player' || busy(state)) return;
  if (k === ' ' || k === 'e') { ev.preventDefault(); endTurn(state); }
  else if (k === 'q') abilityButton();
  else if (k === 'escape') {
    if (state.mode === 'ability') { state.mode = 'move'; say(state, 'Ability cancelled.'); }
    else say(state, 'Select a warden, or Space to end the turn.');
  } else if (k === 'tab') {
    const heroes = state.units.filter((u) => u.team === 'hero' && !u.dead && !u.acted);
    if (!heroes.length) { say(state, 'All wardens have acted — Space ends the turn.'); return; }
    const cur = heroes.findIndex((u) => u.id === state.selectedId);
    selectUnit(state, heroes[(cur + 1) % heroes.length]);
  } else if (k === 'w') {
    const unit = selected(state);
    if (unit && unit.team === 'hero' && !unit.acted) waitUnit(state, unit);
  } else if (k === 'r') restart();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(state, dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
