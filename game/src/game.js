// Stormlume Wardens — battle rules. Grid movement with BFS ranges,
// terrain that matters (cover / high perch / sky-void / storm rift),
// damage forecasts with counters, four hero abilities on cooldown,
// a wraith AI that hunts the weakest reachable warden, and a
// three-isle campaign that ends in a graded victory or a dark lamp.

import { GRID, MAPS, HEROES, ENEMY_TYPES, TERRAIN } from './config.js';
import { makeRng, clamp, dist } from './random.js';
import { sfx } from './audio.js';

export const tileCenter = (col, row) => ({
  x: GRID.x + col * GRID.tile + GRID.tile / 2,
  y: GRID.y + row * GRID.tile + GRID.tile / 2,
});
export const key = (col, row) => col + ',' + row;
export const inGrid = (col, row) =>
  col >= 0 && row >= 0 && col < GRID.cols && row < GRID.rows;

export function createGame(seed) {
  const state = {
    seed, rng: makeRng(seed), t: 0, frozen: false,
    mapIndex: 0, round: 1, phase: 'player', // player|enemy|mapclear|victory|defeat
    units: [], selectedId: null, mode: 'move', hover: null,
    log: [], particles: [], floaters: [], projectiles: [], slashes: [],
    explosions: [], anims: [], shake: 0, banner: null, bannerT: 0,
    message: '', messageT: 0,
    stats: { kills: 0, damage: 0, rounds: 0, heals: 0 },
    heroHp: null, // carried between isles
  };
  loadMap(state, 0);
  return state;
}

export function loadMap(state, idx) {
  const map = MAPS[idx];
  state.mapIndex = idx;
  state.round = 1;
  state.phase = 'player';
  state.mode = 'move';
  state.anims = []; state.projectiles = []; state.slashes = []; state.explosions = [];
  state.units = [];
  HEROES.forEach((def, i) => {
    const [col, row] = map.heroes[i];
    const carried = state.heroHp && state.heroHp[def.id];
    state.units.push(makeUnit(def, 'hero', col, row, carried));
  });
  map.enemies.forEach(([type, col, row], i) => {
    const def = { ...ENEMY_TYPES[type], id: type + '-' + i, type };
    state.units.push(makeUnit(def, 'enemy', col, row));
  });
  state.selectedId = state.units[0].id;
  state.log = [
    `— ${map.name} —`,
    map.objective,
    'Click a warden, move on cyan, strike the red.',
  ];
  banner(state, map.name, '#fbbf24');
}

function makeUnit(def, team, col, row, carriedHp) {
  const c = tileCenter(col, row);
  const hp = carriedHp ? clamp(carriedHp, 1, def.hp) : def.hp;
  return {
    ...def, team, col, row, px: c.x, py: c.y,
    maxHp: def.hp, hp, moved: false, acted: false, cd: 0,
    dead: false, alpha: 1, flash: 0, lunge: 0, lungeX: 0, lungeY: 0,
    phase: (col * 7 + row * 13) % 6.28,
  };
}

export const mapOf = (s) => MAPS[s.mapIndex];
export const tileAt = (s, col, row) =>
  inGrid(col, row) ? mapOf(s).rows[row][col] : '~';
export const terrainAt = (s, col, row) => TERRAIN[tileAt(s, col, row)];
export const alive = (s, team) => s.units.filter((u) => !u.dead && (!team || u.team === team));
export const unitAt = (s, col, row) =>
  s.units.find((u) => !u.dead && u.col === col && u.row === row) || null;
export const selected = (s) => s.units.find((u) => u.id === s.selectedId) || null;
export const busy = (s) => s.anims.length > 0;
export const turnOrder = (s) =>
  alive(s).slice().sort((a, b) => b.spd - a.spd || (a.team === 'hero' ? -1 : 1));

export function log(s, text) {
  s.log.push(text);
  if (s.log.length > 40) s.log.splice(0, s.log.length - 40);
}
export function banner(s, text, color = '#e0f2fe') {
  s.banner = { text, color }; s.bannerT = 2.2;
}
export function say(s, text) { s.message = text; s.messageT = 2.6; }

export function burst(s, x, y, color, n = 18, speed = 160, size = 4) {
  for (let i = 0; i < n; i++) {
    const a = s.rng() * Math.PI * 2;
    const v = speed * (0.3 + s.rng() * 0.9);
    s.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.55 + s.rng() * 0.5, maxLife: 1, size: 2 + s.rng() * size, color,
    });
  }
}
export function floater(s, x, y, text, color = '#fff', size = 26) {
  s.floaters.push({ x, y, text, color, size, life: 1.25, maxLife: 1.25 });
}

// BFS over passable, unoccupied tiles. Returns Map key -> {col,row,cost,path}
export function reachable(s, unit) {
  const out = new Map();
  const start = { col: unit.col, row: unit.row, cost: 0, path: [] };
  out.set(key(unit.col, unit.row), start);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.cost >= unit.move) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const col = cur.col + dc, row = cur.row + dr;
      if (!inGrid(col, row) || out.has(key(col, row))) continue;
      if (!terrainAt(s, col, row).passable) continue;
      const occ = unitAt(s, col, row);
      if (occ && occ.id !== unit.id) continue;
      const node = { col, row, cost: cur.cost + 1, path: [...cur.path, { col, row }] };
      out.set(key(col, row), node);
      queue.push(node);
    }
  }
  return out;
}

export function rangeTiles(s, unit, minR = unit.minR, maxR = unit.maxR) {
  const tiles = [];
  for (let col = 0; col < GRID.cols; col++)
    for (let row = 0; row < GRID.rows; row++) {
      const d = Math.abs(col - unit.col) + Math.abs(row - unit.row);
      if (d >= minR && d <= maxR) tiles.push({ col, row });
    }
  return tiles;
}

// Damage forecast shown before committing: hit chance, damage after
// terrain, and whether the defender can counter.
export function forecast(s, atk, def, opts = {}) {
  const base = opts.dmg ?? atk.dmg;
  const highAtk = terrainAt(s, atk.col, atk.row).high ? 2 : 0;
  const cover = opts.ignoreCover ? 0 : (terrainAt(s, def.col, def.row).cover || 0);
  const dmg = Math.max(1, base + highAtk - cover);
  let hit = 90;
  if (cover) hit -= 20;
  if (highAtk) hit += 5;
  if (opts.sure) hit = 100;
  const d = dist(atk, def);
  const canCounter = !opts.noCounter && !def.dead && d >= def.minR && d <= def.maxR;
  const counterDmg = canCounter
    ? Math.max(1, Math.floor(def.dmg / 2) - (terrainAt(s, atk.col, atk.row).cover || 0))
    : 0;
  return { hit: clamp(hit, 5, 100), dmg, crit: 10, canCounter, counterDmg, cover, highAtk };
}

function enqueue(s, dur, update, done) {
  s.anims.push({ t: 0, dur, update, done });
}

export function selectUnit(s, unit) {
  if (!unit || unit.dead) return;
  s.selectedId = unit.id;
  s.mode = 'move';
  sfx.select();
}

function afterHeroActed(s, unit) {
  unit.acted = true;
  if (checkEnd(s)) return;
  const next = alive(s, 'hero').find((u) => !u.acted);
  if (next) selectUnit(s, next);
  else {
    s.selectedId = unit.id;
    say(s, 'All wardens have acted — press END TURN (Space).');
  }
}

export function moveUnit(s, unit, node, done) {
  const path = node.path;
  if (!path.length) { unit.moved = true; if (done) done(); return; }
  sfx.move();
  let step = 0;
  const stepDur = 0.13;
  const doStep = () => {
    if (step >= path.length) {
      unit.col = node.col; unit.row = node.row;
      const c = tileCenter(unit.col, unit.row);
      unit.px = c.x; unit.py = c.y;
      unit.moved = true;
      const hz = terrainAt(s, unit.col, unit.row).hazard;
      if (hz && !unit.dead) {
        log(s, `${unit.name} is scorched by a storm rift (−${hz}).`);
        applyDamage(s, unit, hz, '#c084fc', true);
      }
      if (done) done();
      return;
    }
    const from = { x: unit.px, y: unit.py };
    const to = tileCenter(path[step].col, path[step].row);
    step++;
    enqueue(s, stepDur, (k) => {
      unit.px = from.x + (to.x - from.x) * k;
      unit.py = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 7;
    }, () => { sfx.step(); doStep(); });
  };
  doStep();
}

export function applyDamage(s, target, amount, color = '#fda4af', silent = false) {
  if (target.dead) return;
  target.hp -= amount;
  target.flash = 0.35;
  floater(s, target.px, target.py - 44, String(amount), color, amount >= 12 ? 36 : 27);
  burst(s, target.px, target.py - 10, color, 14, 150);
  if (!silent) sfx.hit();
  if (target.hp <= 0) {
    target.hp = 0; target.dead = true;
    log(s, `${target.name} ${target.team === 'hero' ? 'falls — the lamp dims…' : 'dissolves into storm-spray!'}`);
    burst(s, target.px, target.py - 12, target.color, 34, 230, 5);
    floater(s, target.px, target.py - 72, target.team === 'hero' ? 'FALLEN' : 'BANISHED',
      target.team === 'hero' ? '#fda4af' : '#fde68a', 24);
    sfx.death();
    s.shake = Math.max(s.shake, 5);
    if (target.team === 'enemy') s.stats.kills++;
  }
}

function resolveHit(s, atk, def, opts = {}) {
  const f = forecast(s, atk, def, opts);
  if (s.rng() * 100 >= f.hit) {
    floater(s, def.px, def.py - 46, 'MISS', '#e2e8f0', 24);
    log(s, `${atk.name} misses ${def.name} (${f.hit}% to hit).`);
    sfx.miss();
    return false;
  }
  const crit = s.rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
  if (crit) floater(s, def.px, def.py - 78, 'CRITICAL!', '#fde047', 26);
  log(s, `${atk.name} hits ${def.name} for ${dmg}${crit ? ' (crit!)' : ''}` +
    `${f.cover ? ' — cover softened it' : ''}${f.highAtk ? ' — high perch!' : ''}.`);
  if (atk.team === 'hero') s.stats.damage += dmg;
  applyDamage(s, def, dmg, atk.team === 'hero' ? '#fde68a' : '#fda4af');
  s.shake = Math.max(s.shake, crit ? 7 : 3.5);
  // Counterattack at half strength if the defender still stands.
  if (!def.dead && f.canCounter && !opts.noCounter) {
    const cf = forecast(s, def, atk, { dmg: Math.floor(def.dmg / 2), noCounter: true });
    if (s.rng() * 100 < cf.hit) {
      log(s, `${def.name} counters for ${cf.dmg}.`);
      applyDamage(s, atk, cf.dmg, '#fda4af');
    } else {
      floater(s, atk.px, atk.py - 46, 'COUNTER MISSED', '#e2e8f0', 19);
    }
  }
  return true;
}

// kind: 'normal' | 'ability'. target: unit (single) or {col,row} (AoE centre)
export function attack(s, atk, target, kind = 'normal', done) {
  const isAbility = kind === 'ability';
  const finish = () => {
    if (atk.team === 'hero') afterHeroActed(s, atk);
    else { atk.acted = true; checkEnd(s); }
    if (done) done();
  };
  const from = { x: atk.px, y: atk.py - 18 };

  // Mira heals instead of striking an ally.
  if (atk.healer && target && target.team === 'hero' && !isAbility) {
    enqueue(s, 0.45, (k) => {
      if (k > 0.4 && !target._healFx) {
        target._healFx = true;
        const healed = Math.min(11, target.maxHp - target.hp);
        target.hp += healed; s.stats.heals += healed;
        floater(s, target.px, target.py - 48, '+' + healed, '#6ee7b7', 30);
        burst(s, target.px, target.py - 14, '#34d399', 22, 110);
        log(s, `Mira mends ${target.name} for ${healed}.`);
        sfx.heal();
      }
    }, () => { delete target._healFx; finish(); });
    return;
  }

  const aoeCentre = atk.aoe || (isAbility && atk.id === 'ivo')
    ? (target && target.col !== undefined && !target.team ? target : { col: target.col, row: target.row })
    : null;

  if (aoeCentre) {
    const c = tileCenter(aoeCentre.col, aoeCentre.row);
    const proj = { x: from.x, y: from.y, x2: c.x, y2: c.y, t: 0, dur: 0.42, color: '#c4b5fd', kind: 'orb' };
    s.projectiles.push(proj);
    sfx.thunder();
    enqueue(s, 0.42, (k) => { proj.t = k; }, () => {
      s.projectiles = s.projectiles.filter((p) => p !== proj);
      s.explosions.push({ x: c.x, y: c.y, t: 0, dur: 0.55, r: GRID.tile * 1.15, color: '#a78bfa' });
      burst(s, c.x, c.y, '#c4b5fd', 42, 280, 5);
      burst(s, c.x, c.y, '#fde68a', 20, 200, 4);
      s.shake = Math.max(s.shake, 8);
      const victims = alive(s).filter((u) =>
        u.team !== atk.team &&
        Math.abs(u.col - aoeCentre.col) + Math.abs(u.row - aoeCentre.row) <= 1);
      if (!victims.length) log(s, `${atk.name}'s blast scorches empty stone.`);
      for (const v of victims)
        resolveHit(s, atk, v, { dmg: isAbility ? 12 : atk.dmg, noCounter: true });
      enqueue(s, 0.35, () => {}, finish);
    });
    return;
  }

  const def = target;
  const ranged = dist(atk, def) > 1;
  if (ranged) {
    const proj = {
      x: from.x, y: from.y, x2: def.px, y2: def.py - 16, t: 0, dur: 0.36,
      color: atk.id === 'sera' ? '#fcd34d' : atk.team === 'enemy' ? '#f0abfc' : '#a5f3fc',
      kind: atk.id === 'sera' ? 'arrow' : 'orb',
    };
    s.projectiles.push(proj);
    if (atk.id === 'sera') sfx.bow(); else sfx.thunder();
    enqueue(s, 0.36, (k) => { proj.t = k; }, () => {
      s.projectiles = s.projectiles.filter((p) => p !== proj);
      resolveHit(s, atk, def, isAbility && atk.id === 'sera'
        ? { dmg: 14, ignoreCover: true, noCounter: true } : {});
      enqueue(s, 0.3, () => {}, finish);
    });
  } else {
    const dx = Math.sign(def.px - atk.px), dy = Math.sign(def.py - atk.py);
    sfx.slash();
    enqueue(s, 0.34, (k) => {
      const lunge = Math.sin(k * Math.PI) * 20;
      atk.lungeX = dx * lunge; atk.lungeY = dy * lunge;
      if (k > 0.45 && !atk._slashFx) {
        atk._slashFx = true;
        s.slashes.push({ x: def.px, y: def.py - 14, t: 0, dur: 0.32, color: atk.color, angle: Math.atan2(dy, dx) });
        resolveHit(s, atk, def, {});
      }
    }, () => { atk.lungeX = 0; atk.lungeY = 0; delete atk._slashFx; enqueue(s, 0.18, () => {}, finish); });
  }
}

export function useAbility(s, unit, target) {
  if (unit.cd > 0 || unit.acted) { sfx.deny(); return; }
  unit.cd = unit.ability.cd;
  log(s, `${unit.name} unleashes ${unit.ability.name}!`);
  if (unit.id === 'kael') {
    s.explosions.push({ x: unit.px, y: unit.py, t: 0, dur: 0.5, r: GRID.tile * 1.05, color: '#22d3ee' });
    s.slashes.push({ x: unit.px, y: unit.py - 12, t: 0, dur: 0.4, color: '#a5f3fc', angle: 0, spin: true });
    sfx.slash(); s.shake = Math.max(s.shake, 6);
    const victims = alive(s, 'enemy').filter((u) => dist(unit, u) === 1);
    if (!victims.length) log(s, 'Cleave whistles through empty air.');
    for (const v of victims) resolveHit(s, unit, v, { dmg: 8, noCounter: true, sure: true });
    enqueue(s, 0.4, () => {}, () => afterHeroActed(s, unit));
  } else if (unit.id === 'mira') {
    sfx.heal();
    for (const h of alive(s, 'hero')) {
      const healed = Math.min(9, h.maxHp - h.hp);
      h.hp += healed; s.stats.heals += healed;
      floater(s, h.px, h.py - 48, '+' + healed, '#6ee7b7', 28);
      burst(s, h.px, h.py - 14, '#34d399', 18, 100);
    }
    log(s, 'Dawn Chorus washes over the wardens (+9 each).');
    enqueue(s, 0.5, () => {}, () => afterHeroActed(s, unit));
  } else {
    attack(s, unit, target, 'ability');
  }
  s.mode = 'move';
}

export function waitUnit(s, unit) {
  log(s, `${unit.name} holds position.`);
  afterHeroActed(s, unit);
}

export function endTurn(s) {
  if (s.phase !== 'player' || busy(s)) return;
  s.phase = 'enemy';
  s.mode = 'move';
  for (const u of alive(s, 'enemy')) u.acted = false;
  banner(s, '⚠ WRAITH PHASE ⚠', '#fb7185');
  log(s, `— Round ${s.round}: the wraiths move —`);
  sfx.enemyTurn();
}

function startPlayerRound(s) {
  s.round++;
  s.stats.rounds++;
  s.phase = 'player';
  for (const u of alive(s)) {
    u.moved = false; u.acted = false;
    if (u.cd > 0) u.cd--;
  }
  banner(s, `ROUND ${s.round} — WARDENS`, '#67e8f9');
  log(s, `— Round ${s.round}: wardens to act —`);
  sfx.turn();
  const first = alive(s, 'hero')[0];
  if (first) selectUnit(s, first);
  checkEnd(s);
}

function enemyAct(s, unit) {
  unit.acted = true; // claimed now; attack() re-marks harmlessly
  const heroes = alive(s, 'hero');
  if (!heroes.length) return;
  // Boss nova when wardens cluster close.
  if (unit.boss && s.round % 3 === 0) {
    const near = heroes.filter((h) => dist(unit, h) <= 2);
    if (near.length >= 2) {
      log(s, 'Vex detonates a Tempest Nova!');
      s.explosions.push({ x: unit.px, y: unit.py, t: 0, dur: 0.6, r: GRID.tile * 1.6, color: '#ff2d78' });
      sfx.thunder(); s.shake = Math.max(s.shake, 10);
      for (const h of near) resolveHit(s, unit, h, { dmg: 10, noCounter: true });
      enqueue(s, 0.5, () => {}, () => checkEnd(s));
      return;
    }
  }
  const reach = reachable(s, unit);
  let best = null;
  for (const node of reach.values()) {
    const probe = { col: node.col, row: node.row };
    const terr = terrainAt(s, node.col, node.row);
    for (const h of heroes) {
      const d = Math.abs(h.col - node.col) + Math.abs(h.row - node.row);
      if (d >= unit.minR && d <= unit.maxR) {
        const f = forecast(s, { ...unit, ...probe }, h);
        let score = 1000 + f.dmg * 4 - h.hp * 2 + (f.dmg >= h.hp ? 500 : 0);
        if (terr.cover) score += 25;
        if (terr.high) score += 20;
        if (terr.hazard) score -= 60;
        score -= node.cost * 2;
        if (!best || score > best.score) best = { node, target: h, score };
      }
    }
    if (!best || best.score < 1000) {
      const nearest = Math.min(...heroes.map((h) =>
        Math.abs(h.col - node.col) + Math.abs(h.row - node.row)));
      let score = 500 - nearest * 30 - node.cost * 2;
      if (terr.cover) score += 18;
      if (terr.high) score += 14;
      if (terr.hazard) score -= 60;
      if (!best || score > best.score) best = { node, target: null, score };
    }
  }
  if (!best) return;
  const doAttack = () => {
    if (unit.dead || checkEnd(s)) return;
    if (best.target && !best.target.dead) {
      const d = dist(unit, best.target);
      if (d >= unit.minR && d <= unit.maxR) { attack(s, unit, best.target); return; }
    }
    // Re-scan from the new tile: someone may be in range now.
    const inRange = alive(s, 'hero')
      .filter((h) => { const d = dist(unit, h); return d >= unit.minR && d <= unit.maxR; })
      .sort((a, b) => a.hp - b.hp)[0];
    if (inRange) attack(s, unit, inRange);
  };
  if (best.node.path.length) moveUnit(s, unit, best.node, doAttack);
  else doAttack();
}

export function checkEnd(s) {
  if (s.phase === 'victory' || s.phase === 'defeat' || s.phase === 'mapclear') return true;
  if (!alive(s, 'hero').length) {
    s.phase = 'defeat';
    banner(s, 'THE LAMP GOES DARK', '#fb7185');
    log(s, 'The last warden falls. The Tempest takes the isles.');
    sfx.lose();
    return true;
  }
  if (!alive(s, 'enemy').length) {
    s.heroHp = {};
    for (const h of s.units.filter((u) => u.team === 'hero'))
      s.heroHp[h.id] = h.dead ? 8 : Math.min(h.maxHp, h.hp + 8);
    if (s.mapIndex >= MAPS.length - 1) {
      s.phase = 'victory';
      banner(s, '☀ THE STORM BREAKS ☀', '#fde68a');
      sfx.win();
    } else {
      s.phase = 'mapclear';
      banner(s, 'ISLE SECURED!', '#6ee7b7');
      log(s, 'Isle secured. Wardens recover +8 HP. Press ENTER for the next isle.');
      sfx.win();
    }
    return true;
  }
  return false;
}

export function nextMap(s) {
  if (s.phase !== 'mapclear') return;
  loadMap(s, s.mapIndex + 1);
}

export function grade(s) {
  const survivors = alive(s, 'hero').length;
  const rounds = s.stats.rounds + s.round;
  let score = 1000 + survivors * 250 + s.stats.kills * 60
    + Math.round(s.stats.damage * 1.5) - rounds * 35;
  score = Math.max(0, score);
  const letter = score >= 2400 ? 'S' : score >= 2000 ? 'A' : score >= 1600 ? 'B'
    : score >= 1200 ? 'C' : 'D';
  return { score, letter, survivors, rounds };
}

export function update(s, dt) {
  s.t += dt;
  if (s.bannerT > 0) s.bannerT -= dt;
  if (s.messageT > 0) s.messageT -= dt;
  s.shake = Math.max(0, s.shake - dt * 26);
  for (const u of s.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.dead && u.alpha > 0) u.alpha = Math.max(0, u.alpha - dt * 0.8);
  }
  s.particles = s.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of s.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  s.floaters = s.floaters.filter((f) => (f.life -= dt) > 0);
  for (const f of s.floaters) f.y -= 42 * dt;
  s.slashes = s.slashes.filter((x) => (x.t += dt) < x.dur);
  s.explosions = s.explosions.filter((x) => (x.t += dt) < x.dur);

  if (s.anims.length) {
    const anim = s.anims[0];
    anim.t += dt;
    const k = clamp(anim.t / anim.dur, 0, 1);
    anim.update(k);
    if (k >= 1) { s.anims.shift(); if (anim.done) anim.done(); }
    return;
  }
  if (s.phase === 'enemy') {
    const next = alive(s, 'enemy').find((u) => !u.acted);
    if (next) enemyAct(s, next);
    else if (!checkEnd(s)) startPlayerRound(s);
  }
}
