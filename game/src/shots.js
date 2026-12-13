// Screenshot director: ?shot=cover|battle|map|victory stages real,
// deterministic mid-battle moments with the game's own rules and
// renderer — cyan move range, red attack range, a blast in flight,
// forecasts, log — never mock-ups.

import { loadMap, tileCenter, burst, floater, log } from './game.js';

function place(s, id, col, row, hp) {
  const u = s.units.find((x) => x.id === id);
  const c = tileCenter(col, row);
  u.col = col; u.row = row; u.px = c.x; u.py = c.y;
  if (hp !== undefined) u.hp = hp;
  u.moved = false; u.acted = false; u.cd = 0; u.dead = false; u.alpha = 1;
  return u;
}
function stageLog(s, lines) { s.log = lines; }

export function stageShot(s, shot) {
  stage(s, shot);
  s.banner = null; s.bannerT = 0; s.message = ''; s.messageT = 0;
}
function stage(s, shot) {
  s.frozen = true;
  s.t = 12.35;
  s.banner = null; s.bannerT = 0;
  s.message = ''; s.messageT = 0;
  s.shake = 0;

  if (shot === 'cover') {
    // Ivo's Tempest Nova detonating on three wraiths at once, his
    // cyan move range and red targets still lit, forecast open.
    loadMap(s, 0);
    s.round = 3; s.phase = 'player'; s.mode = 'ability';
    place(s, 'kael', 3, 3, 26);
    place(s, 'sera', 2, 1, 24);
    const ivo = place(s, 'ivo', 3, 4, 19);
    place(s, 'mira', 1, 5, 26);
    place(s, 'wraith-0', 6, 3, 13);
    place(s, 'wraith-1', 6, 5, 18);
    place(s, 'spitter-2', 6, 4, 15);
    place(s, 'wraith-3', 8, 6, 9);
    place(s, 'spitter-4', 9, 1, 15);
    s.selectedId = 'ivo';
    s.hover = { col: 6, row: 4 };
    const c = tileCenter(6, 4);
    s.explosions.push({ x: c.x, y: c.y, t: 0.16, dur: 0.55, r: 84, color: '#a78bfa' });
    s.projectiles.push({
      x: ivo.px, y: ivo.py - 18, x2: c.x, y2: c.y, t: 0.62, dur: 0.42,
      color: '#c4b5fd', kind: 'orb',
    });
    burst(s, c.x, c.y, '#c4b5fd', 40, 270, 5);
    burst(s, c.x, c.y, '#fde68a', 22, 190, 4);
    floater(s, tileCenter(6, 3).x + 36, tileCenter(6, 3).y - 40, '12', '#fde68a', 38);
    floater(s, tileCenter(6, 4).x + 40, tileCenter(6, 4).y - 44, '18', '#fde047', 40);
    floater(s, tileCenter(6, 4).x + 46, tileCenter(6, 4).y - 84, 'CRITICAL!', '#fde047', 25);
    floater(s, tileCenter(6, 5).x + 36, tileCenter(6, 5).y - 40, '12', '#fde68a', 38);
    stageLog(s, [
      '— Round 3: wardens to act —',
      'Sera on the high perch hits Hail Spitter for 11.',
      'Kael hits Storm Wraith for 11 — cover softened it.',
      'Ivo unleashes Tempest Nova!',
      'The blast catches three wraiths at once!',
      'Mira holds the lamp-light steady (+9 ready).',
      'Objective: rout the wraiths — 5 remain.',
    ]);
    return;
  }

  if (shot === 'battle') {
    // Wraith phase on the causeway: the Gale Brute mauls Kael while
    // its forecast and magenta move range are on screen.
    loadMap(s, 1);
    s.round = 4; s.phase = 'enemy'; s.mode = 'move';
    const kael = place(s, 'kael', 4, 3, 14);
    place(s, 'sera', 3, 3, 18);
    place(s, 'ivo', 2, 5, 22);
    place(s, 'mira', 0, 5, 21);
    place(s, 'wraith-0', 8, 3, 11);
    const brute = place(s, 'brute-1', 5, 3, 29);
    place(s, 'spitter-2', 9, 2, 15);
    place(s, 'wraith-3', 7, 6, 18);
    place(s, 'spitter-4', 8, 5, 8);
    place(s, 'wraith-5', 7, 1, 18);
    s.selectedId = 'brute-1';
    s.hover = { col: 4, row: 3 };
    s.slashes.push({ x: kael.px, y: kael.py - 14, t: 0.1, dur: 0.32, color: '#fb7185', angle: Math.PI });
    burst(s, kael.px, kael.py - 12, '#fda4af', 26, 190, 4);
    floater(s, kael.px - 34, kael.py - 52, '12', '#fda4af', 40);
    floater(s, kael.px, kael.py - 96, 'COUNTER 5', '#a5f3fc', 22);
    void brute;
    stageLog(s, [
      '— Round 4: the wraiths move —',
      'Hail Spitter hits Sera for 6.',
      'Storm Wraith lunges at Mira — MISS (70% to hit).',
      'Gale Brute mauls Kael for 12!',
      'Kael counters for 5.',
      'Mira\'s Dawn Chorus is ready next round.',
      'Hold the causeway — 6 wraiths remain.',
    ]);
    return;
  }

  if (shot === 'map') {
    // Isle III: Sera on a crystal perch lines up Vex himself.
    loadMap(s, 2);
    s.round = 2; s.phase = 'player'; s.mode = 'move';
    place(s, 'kael', 6, 4, 30);
    place(s, 'sera', 5, 3, 24);
    place(s, 'ivo', 3, 5, 20);
    place(s, 'mira', 3, 4, 26);
    place(s, 'boss-0', 8, 3, 47);
    place(s, 'brute-1', 7, 5, 36);
    place(s, 'spitter-2', 9, 1, 15);
    place(s, 'wraith-3', 7, 2, 18);
    place(s, 'wraith-4', 9, 4, 12);
    place(s, 'spitter-5', 9, 6, 15);
    place(s, 'wraith-6', 6, 6, 18);
    s.selectedId = 'sera';
    s.hover = { col: 8, row: 3 };
    const sera = s.units.find((u) => u.id === 'sera');
    const boss = s.units.find((u) => u.id === 'boss-0');
    s.projectiles.push({
      x: sera.px, y: sera.py - 16, x2: boss.px, y2: boss.py - 16, t: 0.45,
      dur: 0.36, color: '#fcd34d', kind: 'arrow',
    });
    burst(s, boss.px, boss.py - 20, '#ff2d78', 18, 140, 4);
    stageLog(s, [
      '— Isle III — Eye of the Tempest —',
      'Destroy Vex, the Tempest Revenant.',
      'Kael cleaves two wraiths for 8 each!',
      'Sera takes the crystal perch — cover + range.',
      'Ivo: "One nova, coming up. Mind the rifts."',
      'Vex gathers the storm… (nova every 3rd round)',
      '7 wraiths remain. The lamp must not fall.',
    ]);
    return;
  }

  if (shot === 'victory') {
    loadMap(s, 2);
    s.round = 4; s.phase = 'victory';
    place(s, 'kael', 6, 4, 21);
    place(s, 'sera', 5, 3, 24);
    place(s, 'ivo', 4, 5, 13);
    place(s, 'mira', 3, 4, 26);
    for (const u of s.units.filter((x) => x.team === 'enemy')) {
      u.dead = true; u.hp = 0; u.alpha = 0;
    }
    s.stats = { kills: 18, damage: 214, heals: 37, rounds: 11 };
    s.selectedId = 'kael';
    s.hover = null;
    log(s, 'Vex dissolves into storm-spray!');
    return;
  }
}
