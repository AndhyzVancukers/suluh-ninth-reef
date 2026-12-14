// SULUH tactics engine: grid, movement, combat maths, enemy AI and turn flow.
// Pure logic — rendering and input live elsewhere and read this state.

import { COLS, ROWS, TERRAIN, BEATS, CLASSES, CHAPTERS, DIFFICULTIES } from './data.js';

let nextId = 1;
export const key = (x, y) => x + ',' + y;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function makeUnit(clsId, name, x, y, side, diff) {
  const c = CLASSES[clsId];
  const hpBonus = side === 'enemy' ? diff.enemyHp : 0;
  const atkBonus = side === 'enemy' ? diff.enemyAtk : 0;
  return {
    id: nextId++, cls: clsId, name, x, y, side,
    maxHp: Math.max(8, c.hp + hpBonus), hp: Math.max(8, c.hp + hpBonus),
    atk: c.atk + atkBonus, def: c.def, spd: c.spd, mov: c.mov,
    range: c.range, weapon: c.weapon, hit: c.hit, crit: c.crit,
    flies: !!c.flies, boss: !!c.boss,
    skill: c.skill ? { ...c.skill, cd: 0 } : null,
    acted: false, moved: false, rooted: 0, burning: 0, level: 1, xp: 0,
    px: x, py: y, // render position (tiles, fractional while animating)
    flash: 0, shake: 0, dead: false, deathT: 0,
  };
}

export function newBattle(chapterIdx, diffId, carry = {}) {
  const ch = CHAPTERS[chapterIdx];
  const diff = DIFFICULTIES[diffId];
  const units = [];
  for (const [cls, name, x, y] of ch.player) {
    const u = makeUnit(cls, name, x, y, 'player', diff);
    const saved = carry[name];
    if (saved) { // campaign carry-over: levels and growths persist between chapters
      u.level = saved.level; u.xp = saved.xp;
      u.maxHp += saved.hpUp; u.hp = u.maxHp;
      u.atk += saved.atkUp; u.def += saved.defUp; u.spd += saved.spdUp;
    }
    units.push(u);
  }
  for (const [cls, name, x, y] of ch.enemy) units.push(makeUnit(cls, name, x, y, 'enemy', diff));
  return {
    chapter: chapterIdx, diff: diffId, title: ch.title, goal: ch.goal,
    terrain: ch.map.map((row) => row.split('')),
    units, turn: 1, phase: 'player', // player | enemy | won | lost
    log: [`${ch.title} — ${ch.goal}.`],
    reinforcements: ch.reinforcements.map((r) => ({ ...r, done: false })),
    stats: { dealt: 0, taken: 0, kills: 0, heals: 0 },
  };
}

export const unitAt = (b, x, y) => b.units.find((u) => !u.dead && u.x === x && u.y === y);
export const terrainAt = (b, x, y) => TERRAIN[b.terrain[y][x]];
export const alive = (b, side) => b.units.filter((u) => !u.dead && u.side === side);

// Dijkstra over terrain costs. Enemies block passage; allies can be passed through
// but not stopped on. Returns Map key -> {cost, from} for path reconstruction.
export function reachable(b, unit) {
  const budget = unit.rooted > 0 ? 0 : unit.mov;
  const best = new Map([[key(unit.x, unit.y), { cost: 0, from: null }]]);
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, c) => a[0] - c[0]);
    const [cost, x, y] = queue.shift();
    if (cost > best.get(key(x, y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inGrid(nx, ny)) continue;
      const t = terrainAt(b, nx, ny);
      const step = unit.flies ? 1 : t.cost;
      if (step >= 99) continue;
      const occ = unitAt(b, nx, ny);
      if (occ && occ.side !== unit.side) continue; // cannot pass through foes
      const nc = cost + step;
      if (nc > budget) continue;
      const k = key(nx, ny);
      if (!best.has(k) || nc < best.get(k).cost) {
        best.set(k, { cost: nc, from: key(x, y) });
        queue.push([nc, nx, ny]);
      }
    }
  }
  // Tiles occupied by allies are pass-through only.
  for (const k of [...best.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(b, x, y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = reach.get(k)?.from;
  }
  return path;
}

// Bresenham line of sight: wreck masts (#) block ranged attacks (range >= 2).
export function hasLoS(b, a, c) {
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(c.x - x0), dy = -Math.abs(c.y - y0);
  const sx = x0 < c.x ? 1 : -1, sy = y0 < c.y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (!(x0 === a.x && y0 === a.y) && !(x0 === c.x && y0 === c.y)) {
      if (b.terrain[y0][x0] === '#') return false;
    }
    if (x0 === c.x && y0 === c.y) return true;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

export function inRange(unit, target, range = unit.range) {
  const d = dist(unit, target);
  return d >= range[0] && d <= range[1];
}

export function canHit(b, unit, target) {
  if (!inRange(unit, target)) return false;
  if (unit.range[1] >= 2 && dist(unit, target) >= 2 && !hasLoS(b, unit, target)) return false;
  return true;
}

function triangle(atkWeapon, defWeapon) {
  if (BEATS[atkWeapon] === defWeapon) return 1;
  if (BEATS[defWeapon] === atkWeapon) return -1;
  return 0;
}

// The full combat forecast the UI shows before you commit: damage, hit, crit,
// whether the defender counters, and whether speed grants a follow-up strike.
export function forecast(b, atk, def, atkPos = atk, defPos = def) {
  const tri = triangle(atk.weapon, def.weapon);
  const aTerr = terrainAt(b, atkPos.x, atkPos.y);
  const dTerr = terrainAt(b, defPos.x, defPos.y);
  const dmg = Math.max(0, atk.atk + tri * 2 + aTerr.atk - def.def - dTerr.def);
  const hit = Math.max(5, Math.min(100, atk.hit + tri * 15 + aTerr.hit - dTerr.evade - Math.max(0, def.spd - atk.spd) * 2));
  const crit = Math.max(0, atk.crit + (tri > 0 ? 5 : 0));
  const doubles = atk.spd >= def.spd + 4;
  const counter = canHit(b, { ...def, x: defPos.x, y: defPos.y }, { ...atk, x: atkPos.x, y: atkPos.y });
  let counterDmg = 0, counterHit = 0;
  if (counter) {
    const cTri = triangle(def.weapon, atk.weapon);
    counterDmg = Math.max(0, def.atk + cTri * 2 + dTerr.atk - atk.def - aTerr.def);
    counterHit = Math.max(5, Math.min(100, def.hit + cTri * 15 + dTerr.hit - aTerr.evade - Math.max(0, atk.spd - def.spd) * 2));
  }
  return { dmg, hit, crit, doubles, counter, counterDmg, counterHit, tri };
}

const roll = (pct) => Math.random() * 100 < pct;

// Resolve one strike; returns an event the renderer animates.
export function strike(b, atk, def, bonusDmg = 0) {
  const f = forecast(b, atk, def);
  const ev = { type: 'strike', atkId: atk.id, defId: def.id, hit: roll(f.hit), crit: false, dmg: 0 };
  if (ev.hit) {
    ev.crit = roll(f.crit);
    ev.dmg = Math.max(0, f.dmg + bonusDmg) * (ev.crit ? 3 : 1);
    def.hp = Math.max(0, def.hp - ev.dmg);
    if (atk.side === 'player') b.stats.dealt += ev.dmg; else b.stats.taken += ev.dmg;
    if (def.hp <= 0 && !def.dead) {
      def.dead = true; def.deathT = 0;
      ev.killed = true;
      if (atk.side === 'player') { b.stats.kills++; gainXp(b, atk, def.boss ? 60 : 34); }
    }
  }
  return ev;
}

export function gainXp(b, unit, amount) {
  if (unit.side !== 'player' || unit.dead) return null;
  unit.xp += amount;
  if (unit.xp >= 100) {
    unit.xp -= 100; unit.level++;
    const ups = [];
    if (Math.random() < 0.8) { unit.maxHp += 2; unit.hp += 2; ups.push('+2 HP'); }
    if (Math.random() < 0.55) { unit.atk += 1; ups.push('+1 ATK'); }
    if (Math.random() < 0.45) { unit.def += 1; ups.push('+1 DEF'); }
    if (Math.random() < 0.45) { unit.spd += 1; ups.push('+1 SPD'); }
    if (!ups.length) { unit.maxHp += 1; unit.hp += 1; ups.push('+1 HP'); }
    b.log.push(`${unit.name} reached level ${unit.level} (${ups.join(', ')}).`);
    return { unit, ups };
  }
  return null;
}

// Full combat sequence: attacker strikes, defender counters if able, faster side follows up.
export function resolveCombat(b, atk, def, bonusDmg = 0) {
  const events = [];
  const f = forecast(b, atk, def);
  events.push(strike(b, atk, def, bonusDmg));
  if (!def.dead && f.counter) events.push(strike(b, def, atk));
  if (!def.dead && !atk.dead && f.doubles) events.push(strike(b, atk, def, bonusDmg));
  else if (!atk.dead && !def.dead && def.spd >= atk.spd + 4 && f.counter) events.push(strike(b, def, atk));
  if (atk.side === 'player' && !def.dead) gainXp(b, atk, 12);
  return events;
}

export function checkEnd(b) {
  if (alive(b, 'enemy').length === 0) { b.phase = 'won'; return 'won'; }
  if (alive(b, 'player').length === 0) { b.phase = 'lost'; return 'lost'; }
  const warden = b.units.find((u) => u.cls === 'warden');
  if (warden && warden.dead) { b.phase = 'lost'; return 'lost'; }
  return null;
}

// Start-of-turn upkeep for a side: lantern healing, burn ticks, cooldowns, root expiry.
export function upkeep(b, side) {
  const events = [];
  for (const u of alive(b, side)) {
    u.acted = false; u.moved = false;
    if (u.skill && u.skill.cd > 0) u.skill.cd--;
    if (b.terrain[u.y][u.x] === 'L' && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      events.push({ type: 'heal', id: u.id, amount: healed, source: 'lantern' });
    }
    if (u.burning > 0) {
      u.burning--;
      u.hp = Math.max(0, u.hp - 3);
      events.push({ type: 'burn', id: u.id, amount: 3 });
      if (u.hp <= 0) { u.dead = true; u.deathT = 0; events.push({ type: 'death', id: u.id }); }
    }
  }
  return events;
}

export function endPlayerTurn(b) {
  for (const u of alive(b, 'player')) if (u.rooted > 0) u.rooted--;
  b.phase = 'enemy';
  return upkeep(b, 'enemy');
}

export function startPlayerTurn(b) {
  b.turn++;
  for (const u of alive(b, 'enemy')) if (u.rooted > 0) u.rooted--;
  b.phase = 'player';
  const events = upkeep(b, 'player');
  const diff = DIFFICULTIES[b.diff];
  for (const r of b.reinforcements) {
    if (!r.done && r.turn === b.turn) {
      r.done = true;
      for (const [cls, name, x, y] of r.units) {
        if (!unitAt(b, x, y)) {
          const u = makeUnit(cls, name, x, y, 'enemy', diff);
          b.units.push(u);
          events.push({ type: 'spawn', id: u.id });
        }
      }
      b.log.push('More wraiths climb out of the tide!');
    }
  }
  return events;
}

// --- Enemy AI -------------------------------------------------------------
// Each wraith scores every tile it can reach: prefer a tile it can attack from,
// value expected damage and kills, prefer soft targets and safe terrain,
// and drift toward the nearest warden when nothing is in reach.
export function planEnemy(b, unit) {
  const reach = reachable(b, unit);
  const targets = alive(b, 'player');
  let best = null;
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    const terr = terrainAt(b, x, y);
    let score = terr.def * 1.5 + terr.evade * 0.04 - reach.get(k).cost * 0.05;
    let target = null;
    for (const t of targets) {
      const ghost = { ...unit, x, y };
      if (!canHit(b, ghost, t)) continue;
      const f = forecast(b, ghost, t, { x, y }, t);
      let value = f.dmg * (f.hit / 100) * (f.doubles ? 1.7 : 1);
      if (f.dmg >= t.hp) value += 40;                    // secure the kill
      if (t.cls === 'warden') value += 3;                 // hunt the lantern, but not suicidally
      if (t.hp <= t.maxHp * 0.35) value += 5;             // finish the wounded
      value -= f.counterDmg * (f.counterHit / 100) * 0.55; // respect the counter
      if (f.counterDmg >= unit.hp) value -= 25;           // do not suicide
      if (!target || value > target.value) target = { unit: t, value };
    }
    if (target) score += 30 + target.value;
    else {
      const nearest = Math.min(...targets.map((t) => Math.abs(t.x - x) + Math.abs(t.y - y)));
      score -= nearest * 1.2;
    }
    if (!best || score > best.score) best = { x, y, score, target: target?.unit ?? null };
  }
  return best;
}

// Initiative order shown in the UI: fastest first, players win ties.
export function turnOrder(b) {
  return b.units.filter((u) => !u.dead)
    .slice().sort((a, c) => c.spd - a.spd || (a.side === c.side ? a.id - c.id : a.side === 'player' ? -1 : 1));
}
