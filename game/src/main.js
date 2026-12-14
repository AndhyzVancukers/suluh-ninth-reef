// SULUH — Lanterns of the Ninth Reef. Controller: input, animation, campaign flow.

import { CHAPTERS, CLASSES, DIFFICULTIES } from './data.js';
import {
  newBattle, reachable, pathTo, unitAt, canHit, forecast, strike, checkEnd,
  endPlayerTurn, startPlayerTurn, planEnemy, alive, dist, gainXp, key,
} from './engine.js';
import { render, W, H, TILE, BX, BY, PX, PW, pxTile } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

const s = {
  screen: 'title', chapter: 0, difficulty: 'tide', carry: {},
  battle: null, chapterData: CHAPTERS[0], difficultyLabel: DIFFICULTIES.tide.label,
  selected: null, inspect: null, reach: null, mode: 'idle', targets: [],
  forecast: null, forecastTarget: null, pendingSkill: false,
  hoverTile: null, hoverBtn: null, cursor: null, buttons: [],
  particles: [], floaters: [], banner: null, busy: false,
  showThreat: true, threatTiles: new Set(), help: '', undo: null,
  endTitle: '', endText: '', endStats: null, campaignStats: { dealt: 0, kills: 0, turns: 0 },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const announce = (msg) => { statusEl.textContent = msg; };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}

// ---------- buttons ----------
function btn(id, label, x, y, w, h = 44, active = false, size = 16) {
  return { id, label, x, y, w, h, active, size };
}

function refreshButtons() {
  const b = [];
  if (s.screen === 'title') {
    b.push(btn('start', '🏮  Begin the Campaign', 490, 408, 300, 56, false, 19));
    Object.entries(DIFFICULTIES).forEach(([id, d], i) => {
      b.push(btn('diff:' + id, d.label, 430 + i * 146, 484, 132, 44, s.difficulty === id));
    });
    b.push(btn('mute', isMuted() ? '🔇 Sound: off' : '🔊 Sound: on', 540, 544, 200, 40, false, 14));
  } else if (s.screen === 'intro') {
    b.push(btn('begin', '⚔  To Battle', 520, 566, 240, 54, false, 19));
    b.push(btn('back', '← Title', 340, 566, 150, 54, false, 16));
  } else if (s.screen === 'battle') {
    const x = PX + 22, w = (PW - 56) / 2, y = 382;
    if (s.mode === 'forecast') {
      b.push(btn('confirm', s.pendingSkill ? '✦ Use Skill' : '⚔ Strike!', x, y, w, 48, true, 17));
      b.push(btn('cancel', '← Back', x + w + 12, y, w, 48));
    } else if (s.mode === 'menu' && s.selected) {
      const u = s.selected;
      const foes = alive(s.battle, 'enemy').filter((e) => canHit(s.battle, u, e));
      b.push(btn('attack', foes.length ? `⚔ Attack (${foes.length})` : '⚔ No target', x, y, w, 48, foes.length > 0));
      const sk = u.skill;
      b.push(btn('skill', sk ? (sk.cd ? `✦ ${sk.name} (${sk.cd})` : `✦ ${sk.name}`) : '✦ No skill',
        x + w + 12, y, w, 48, !!(sk && !sk.cd), 15));
      b.push(btn('wait', '☾ Wait', x, y + 54, w, 44));
      b.push(btn('undo', '↩ Undo move', x + w + 12, y + 54, w, 44, false, 15));
    } else if (s.mode === 'move' && s.selected) {
      b.push(btn('wait', '☾ Wait here', x, y, w, 48));
      b.push(btn('cancel', '← Deselect', x + w + 12, y, w, 48));
      b.push(btn('endturn', '⏭ End Turn (E)', x, y + 54, w, 44, false, 15));
      b.push(btn('threat', s.showThreat ? '🔴 Threat: on' : '⚪ Threat: off', x + w + 12, y + 54, w, 44, s.showThreat, 15));
    } else if (s.mode === 'attack' || s.mode === 'skill') {
      b.push(btn('cancel', '← Back', x, y, w, 48));
      b.push(btn('wait', '☾ Wait', x + w + 12, y, w, 48));
    } else {
      b.push(btn('endturn', '⏭ End Turn (E)', x, y, w, 48, s.battle?.phase === 'player', 16));
      b.push(btn('threat', s.showThreat ? '🔴 Threat: on' : '⚪ Threat: off', x + w + 12, y, w, 48, s.showThreat, 15));
      b.push(btn('nextunit', '⇥ Next warden', x, y + 54, w, 44, false, 15));
      b.push(btn('mute', isMuted() ? '🔇 Muted' : '🔊 Sound', x + w + 12, y + 54, w, 44, false, 15));
    }
  } else if (s.screen === 'chapterEnd') {
    b.push(btn('next', '🏮 Next Chapter →', 500, 540, 280, 54, false, 18));
    b.push(btn('title', 'Title', 560, 608, 160, 42, false, 15));
  } else if (s.screen === 'campaignEnd') {
    b.push(btn('again', '🏮 Play Again', 500, 540, 280, 54, false, 18));
    b.push(btn('title', 'Title', 560, 608, 160, 42, false, 15));
  } else if (s.screen === 'gameover') {
    b.push(btn('retry', '↻ Retry Chapter', 500, 540, 280, 54, false, 18));
    b.push(btn('title', 'Title', 560, 608, 160, 42, false, 15));
  }
  s.buttons = b;
  updateHelp();
}

function updateHelp() {
  if (s.screen !== 'battle') { s.help = ''; return; }
  const map = {
    idle: 'Select a warden with a gold ring. Red wash = tiles wraiths can reach and strike.',
    move: 'Blue tiles: where they can walk. Terrain matters — reef cover, basalt height, lantern healing.',
    menu: 'Attack, use the ✦ skill, wait, or undo the move.',
    attack: 'Choose a red-outlined wraith. You will see the forecast before committing.',
    skill: 'Choose a teal-outlined target for the skill.',
    forecast: 'Check the forecast — triangle, counter, follow-up — then strike or step back.',
  };
  s.help = s.battle.phase === 'enemy' ? 'The tide-wraiths are moving…' : (map[s.mode] ?? '');
}

// ---------- effects ----------
function burst(x, y, color, n = 16, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
    s.particles.push({
      x: BX + (x + 0.5) * TILE, y: BY + (y + 0.5) * TILE,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2 + Math.random() * 3.5, color, t: 0, life: 0.55 + Math.random() * 0.4,
    });
  }
}
function floater(u, txt, color, size = 21) {
  s.floaters.push({ x: BX + (u.px + 0.5) * TILE, y: BY + u.py * TILE + 6, txt, color, size, t: 0 });
}
function banner(txt) { s.banner = { txt, t: 0 }; announce(txt); }

async function animateMove(unit, path) {
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 7;
    for (let k = 1; k <= steps; k++) {
      unit.px = from.x + (to.x - from.x) * (k / steps);
      unit.py = from.y + (to.y - from.y) * (k / steps) - Math.sin((k / steps) * Math.PI) * 0.12;
      await sleep(16);
    }
  }
  unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
}

async function animateStrike(atk, def, ev) {
  const dx = Math.sign(def.px - atk.px), dy = Math.sign(def.py - atk.py);
  atk.px += dx * 0.28; atk.py += dy * 0.28;
  await sleep(110);
  atk.px = atk.x; atk.py = atk.y;
  if (!ev.hit) {
    sfx.miss(); floater(def, 'MISS', '#cfe3ee', 18);
  } else {
    def.flash = 0.18; def.shake = 0.25;
    if (ev.crit) { sfx.crit(); floater(def, `${ev.dmg} CRIT!`, '#ffd23e', 26); burst(def.x, def.y, '#ffd23e', 22, 130); }
    else { sfx.hit(); floater(def, `-${ev.dmg}`, '#ff8a7a', 22); burst(def.x, def.y, '#ffb454', 12, 90); }
  }
  await sleep(340);
  if (ev.killed) {
    sfx.death(); burst(def.x, def.y, def.side === 'enemy' ? '#9db4c0' : '#ffd98a', 30, 120);
    floater(def, def.side === 'enemy' ? 'DISSOLVED' : 'FALLEN', '#e9e2d0', 17);
    s.battle.log.push(`${def.name} ${def.side === 'enemy' ? 'dissolved into the tide' : 'has fallen'}!`);
    await sleep(420);
  }
}

// Strike-by-strike combat so HP bars and counters read clearly.
async function doCombat(atk, def, bonusDmg = 0) {
  const b = s.battle;
  const f = forecast(b, atk, def);
  const seq = [[atk, def, bonusDmg]];
  if (f.counter) seq.push([def, atk, 0]);
  if (f.doubles) seq.push([atk, def, bonusDmg]);
  else if (f.counter && def.spd >= atk.spd + 4) seq.push([def, atk, 0]);
  for (const [a, d, bonus] of seq) {
    if (a.dead || d.dead) continue;
    const before = a.level;
    const ev = strike(b, a, d, bonus);
    await animateStrike(a, d, ev);
    if (a.level > before) { sfx.levelup(); floater(a, `LEVEL ${a.level}!`, '#7ad97a', 20); await sleep(360); }
  }
  if (atk.side === 'player' && !def.dead) gainXp(b, atk, 12);
  computeThreat();
}

function computeThreat() {
  const set = new Set();
  if (!s.battle) { s.threatTiles = set; return; }
  for (const e of alive(s.battle, 'enemy')) {
    for (const k of reachable(s.battle, e).keys()) {
      const [x, y] = k.split(',').map(Number);
      for (let dx = -e.range[1]; dx <= e.range[1]; dx++) {
        for (let dy = -e.range[1]; dy <= e.range[1]; dy++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < e.range[0] || d > e.range[1]) continue;
          const tx = x + dx, ty = y + dy;
          if (tx >= 0 && ty >= 0 && tx < 13 && ty < 9) set.add(key(tx, ty));
        }
      }
    }
  }
  s.threatTiles = set;
}

// ---------- flow ----------
function startChapter(idx) {
  s.chapter = idx;
  s.chapterData = CHAPTERS[idx];
  s.difficultyLabel = DIFFICULTIES[s.difficulty].label;
  s.screen = 'intro';
  refreshButtons();
}

function beginBattle() {
  s.battle = newBattle(s.chapter, s.difficulty, s.carry);
  s.selected = null; s.inspect = null; s.mode = 'idle'; s.reach = null;
  s.forecast = null; s.forecastTarget = null; s.busy = false;
  s.screen = 'battle';
  computeThreat();
  banner(`Turn 1 — Your Move`);
  sfx.turn();
  refreshButtons();
  announce(`${s.battle.title}. ${s.battle.goal}.`);
}

function deselect() {
  s.selected = null; s.reach = null; s.targets = [];
  s.forecast = null; s.forecastTarget = null; s.mode = 'idle'; s.undo = null;
  refreshButtons();
}

function selectUnit(u) {
  s.selected = u; s.inspect = u;
  s.reach = reachable(s.battle, u);
  s.mode = 'move'; s.undo = null;
  sfx.select();
  refreshButtons();
}

function afterAction(unit) {
  unit.acted = true;
  deselect();
  s.inspect = unit;
  const end = checkEnd(s.battle);
  computeThreat();
  if (end) return finishBattle(end);
  if (alive(s.battle, 'player').every((u) => u.acted)) {
    s.battle.log.push('All wardens have acted.');
    return enemyPhase();
  }
  refreshButtons();
}

async function useSkill(unit, target) {
  const b = s.battle, sk = unit.skill;
  sk.cd = sk.cooldown;
  b.log.push(`${unit.name} used ${sk.name}!`);
  if (sk.kind === 'heal') {
    const healed = Math.min(sk.power, target.maxHp - target.hp);
    target.hp += healed;
    target.rooted = 0; target.burning = 0;
    b.stats.heals += healed;
    sfx.heal(); floater(target, `+${healed}`, '#7ad97a', 23);
    burst(target.x, target.y, '#8fe3c0', 18, 70);
    gainXp(b, unit, 16);
    await sleep(450);
  } else if (sk.kind === 'aoe') {
    sfx.burn();
    const victims = alive(b, 'enemy').filter((e) => Math.abs(e.x - target.x) <= 1 && Math.abs(e.y - target.y) <= 1);
    for (const v of victims) {
      v.hp = Math.max(0, v.hp - sk.power);
      v.burning = Math.max(v.burning, 2);
      floater(v, `-${sk.power} 🔥`, '#ff9d76', 20);
      burst(v.x, v.y, '#ff7a5c', 16, 100);
      if (v.hp <= 0 && !v.dead) {
        v.dead = true; v.deathT = 0; b.stats.kills++;
        gainXp(b, unit, v.boss ? 60 : 34);
        b.log.push(`${v.name} burned away!`);
      }
    }
    b.stats.dealt += sk.power * victims.length;
    await sleep(520);
  } else if (sk.kind === 'root') {
    await doCombat(unit, target, 0);
    if (!target.dead) {
      target.rooted = 2;
      floater(target, '⚓ ROOTED', '#7ad9c2', 18);
      b.log.push(`${target.name} is pinned to the reef!`);
      await sleep(380);
    }
  } else if (sk.kind === 'pull') {
    await doCombat(unit, target, sk.power);
    if (!target.dead) {
      const dx = Math.sign(unit.x - target.x), dy = Math.sign(unit.y - target.y);
      const nx = target.x + (Math.abs(unit.x - target.x) >= Math.abs(unit.y - target.y) ? dx : 0);
      const ny = target.y + (Math.abs(unit.x - target.x) >= Math.abs(unit.y - target.y) ? 0 : dy);
      if (!unitAt(b, nx, ny) && s.battle.terrain[ny][nx] !== '~' && s.battle.terrain[ny][nx] !== '#') {
        target.x = nx; target.y = ny; target.px = nx; target.py = ny;
        floater(target, 'UNDERTOW!', '#4fc3d9', 17);
      }
      await sleep(320);
    }
  }
  afterAction(unit);
}

async function enemyPhase() {
  const b = s.battle;
  if (checkEnd(b)) return finishBattle(b.phase);
  s.busy = true; deselect();
  banner('Enemy Turn — the tide moves');
  sfx.enemyTurn();
  const events = endPlayerTurn(b);
  await playUpkeep(events);
  if (checkEnd(b)) { s.busy = false; return finishBattle(b.phase); }
  refreshButtons();
  await sleep(650);
  const foes = alive(b, 'enemy').sort((a, c) => c.spd - a.spd);
  for (const foe of foes) {
    if (foe.dead || checkEnd(b)) break;
    s.inspect = foe;
    const plan = planEnemy(b, foe);
    if (plan && (plan.x !== foe.x || plan.y !== foe.y)) {
      const reach = reachable(b, foe);
      if (reach.has(key(plan.x, plan.y))) await animateMove(foe, pathTo(reach, plan.x, plan.y));
    }
    if (plan?.target && !plan.target.dead && canHit(b, foe, plan.target)) {
      await doCombat(foe, plan.target);
    }
    foe.acted = true;
    computeThreat();
    await sleep(180);
  }
  if (checkEnd(b)) { s.busy = false; return finishBattle(b.phase); }
  const ev2 = startPlayerTurn(b);
  await playUpkeep(ev2);
  if (checkEnd(b)) { s.busy = false; return finishBattle(b.phase); }
  s.busy = false;
  banner(`Turn ${b.turn} — Your Move`);
  sfx.turn();
  computeThreat();
  refreshButtons();
}

async function playUpkeep(events) {
  for (const ev of events) {
    const u = s.battle.units.find((x) => x.id === ev.id);
    if (!u) continue;
    if (ev.type === 'heal') { floater(u, `+${ev.amount} 🏮`, '#ffd98a', 17); sfx.heal(); }
    if (ev.type === 'burn') { floater(u, `-${ev.amount} 🔥`, '#ff9d76', 18); sfx.burn(); burst(u.x, u.y, '#ff7a5c', 10, 70); }
    if (ev.type === 'spawn') { burst(u.x, u.y, '#9db4c0', 22, 90); floater(u, 'RISES!', '#cfe3ee', 17); sfx.death(); }
    if (ev.type === 'death') { burst(u.x, u.y, '#9db4c0', 24, 100); }
    await sleep(330);
  }
}

function snapshotCarry() {
  const carry = {};
  for (const u of alive(s.battle, 'player')) {
    const c = CLASSES[u.cls];
    carry[u.name] = {
      level: u.level, xp: u.xp,
      hpUp: Math.max(0, u.maxHp - c.hp), atkUp: Math.max(0, u.atk - c.atk),
      defUp: Math.max(0, u.def - c.def), spdUp: Math.max(0, u.spd - c.spd),
    };
  }
  return carry;
}

function finishBattle(result) {
  const b = s.battle;
  s.busy = false;
  s.campaignStats.dealt += b.stats.dealt;
  s.campaignStats.kills += b.stats.kills;
  s.campaignStats.turns += b.turn;
  const stats = [
    ['Turns taken', b.turn],
    ['Damage dealt', b.stats.dealt],
    ['Damage taken', b.stats.taken],
    ['Wraiths dissolved', b.stats.kills],
    ['Healing done', b.stats.heals],
  ];
  if (result === 'won') {
    sfx.victory();
    s.carry = snapshotCarry();
    if (s.chapter >= CHAPTERS.length - 1) {
      s.screen = 'campaignEnd';
      s.endTitle = '🏮 The Ninth Lantern Burns Again';
      s.endText = 'Sari sets the lantern back on its post and the whole reef exhales. Nine lights, burning in a row, and the tide — for tonight — going politely back out. The wardens walk home across wet sand, arguing about whose turn it is to cook.';
      s.endStats = [
        ['Campaign turns', s.campaignStats.turns],
        ['Total damage dealt', s.campaignStats.dealt],
        ['Wraiths dissolved', s.campaignStats.kills],
        ['Difficulty', DIFFICULTIES[s.difficulty].label],
      ];
    } else {
      s.screen = 'chapterEnd';
      s.endTitle = '✦ Chapter Clear';
      s.endText = s.chapter === 0
        ? 'The sandbar is quiet. But the wraiths came from somewhere — and Tika has spotted pyre-light over the wreck of the Kelana.'
        : 'The wreck settles. Ahead, the ninth lantern post stands cold, and something in a keeper’s coat is waiting beside it.';
      s.endStats = stats;
    }
  } else {
    sfx.defeat();
    s.screen = 'gameover';
    s.endTitle = '🌊 The Tide Takes the Reef';
    s.endText = 'The lantern gutters and goes out. Somewhere below, the Drowned Keeper adds another light to his collection. But tides turn — and wardens can try the chapter again.';
    s.endStats = stats;
  }
  announce(s.endTitle);
  refreshButtons();
}

// ---------- input ----------
async function onTile(tile) {
  if (s.screen !== 'battle' || s.busy || s.battle.phase !== 'player') return;
  const b = s.battle;
  const u = unitAt(b, tile.x, tile.y);
  if (s.mode === 'attack' && u && s.targets.includes(u)) {
    s.forecastTarget = u; s.forecast = forecast(b, s.selected, u);
    s.pendingSkill = false; s.mode = 'forecast'; s.inspect = u;
    sfx.select(); refreshButtons(); return;
  }
  if (s.mode === 'skill' && u && s.targets.includes(u)) {
    if (s.selected.skill.kind === 'heal') {
      s.busy = true; const unit = s.selected; deselect();
      await useSkill(unit, u); s.busy = false; refreshButtons();
    } else {
      s.forecastTarget = u; s.forecast = forecast(b, s.selected, u);
      s.pendingSkill = true; s.mode = 'forecast'; s.inspect = u;
      sfx.select(); refreshButtons();
    }
    return;
  }
  if (s.mode === 'move' && s.selected && s.reach?.has(key(tile.x, tile.y)) && !(u && u.id !== s.selected.id)) {
    const unit = s.selected;
    s.undo = { x: unit.x, y: unit.y };
    const path = pathTo(s.reach, tile.x, tile.y);
    s.busy = true; s.mode = 'menu'; s.reach = null;
    await animateMove(unit, path);
    unit.moved = true;
    s.busy = false; s.inspect = unit;
    refreshButtons(); return;
  }
  if (u) {
    s.inspect = u;
    if (u.side === 'player' && !u.acted && s.mode !== 'forecast') selectUnit(u);
    else { if (s.mode !== 'forecast') { s.selected = null; s.mode = 'idle'; s.reach = null; } refreshButtons(); }
    return;
  }
  if (s.mode === 'move') deselect();
}

async function onButton(id) {
  sfx.confirm();
  if (id === 'start') { s.carry = {}; s.campaignStats = { dealt: 0, kills: 0, turns: 0 }; startChapter(0); }
  else if (id.startsWith('diff:')) { s.difficulty = id.slice(5); refreshButtons(); }
  else if (id === 'mute') { setMuted(!isMuted()); refreshButtons(); }
  else if (id === 'begin') beginBattle();
  else if (id === 'back' || id === 'title') { s.screen = 'title'; refreshButtons(); }
  else if (id === 'next') startChapter(s.chapter + 1);
  else if (id === 'again') { s.carry = {}; s.campaignStats = { dealt: 0, kills: 0, turns: 0 }; startChapter(0); }
  else if (id === 'retry') startChapter(s.chapter);
  else if (s.screen === 'battle' && !s.busy) {
    const u = s.selected;
    if (id === 'endturn' && s.battle.phase === 'player') enemyPhase();
    else if (id === 'threat') { s.showThreat = !s.showThreat; refreshButtons(); }
    else if (id === 'nextunit') {
      const ready = alive(s.battle, 'player').filter((x) => !x.acted);
      if (ready.length) selectUnit(ready[0]);
    } else if (id === 'cancel') {
      if (s.mode === 'forecast') { s.mode = s.pendingSkill ? 'skill' : 'attack'; s.forecast = null; refreshButtons(); }
      else if (s.mode === 'attack' || s.mode === 'skill') { s.mode = 'menu'; s.targets = []; refreshButtons(); }
      else deselect();
    } else if (id === 'wait' && u) { sfx.move(); afterAction(u); }
    else if (id === 'undo' && u && s.undo) {
      u.x = s.undo.x; u.y = s.undo.y; u.px = u.x; u.py = u.y; u.moved = false;
      selectUnit(u);
    } else if (id === 'attack' && u) {
      s.targets = alive(s.battle, 'enemy').filter((e) => canHit(s.battle, u, e));
      if (s.targets.length) { s.mode = 'attack'; refreshButtons(); }
    } else if (id === 'skill' && u?.skill && !u.skill.cd) {
      const sk = u.skill;
      const pool = sk.kind === 'heal' ? alive(s.battle, 'player') : alive(s.battle, 'enemy');
      s.targets = pool.filter((t) => t.id !== u.id || sk.kind === 'heal')
        .filter((t) => { const d = dist(u, t); return d >= sk.range[0] && d <= sk.range[1]; });
      if (sk.kind === 'heal') s.targets = s.targets.filter((t) => t.hp < t.maxHp || t.rooted || t.burning);
      if (s.targets.length) { s.mode = 'skill'; refreshButtons(); }
      else { s.battle.log.push(`${sk.name}: no valid target in range.`); refreshButtons(); }
    } else if (id === 'confirm' && u && s.forecastTarget) {
      const target = s.forecastTarget, useSk = s.pendingSkill;
      s.busy = true; s.forecast = null; s.forecastTarget = null; s.mode = 'idle';
      if (useSk) await useSkill(u, target);
      else { await doCombat(u, target); afterAction(u); }
      s.busy = false; refreshButtons();
    }
  }
}

canvas.addEventListener('pointermove', (ev) => {
  const p = toGame(ev);
  s.hoverTile = pxTile(p.x, p.y);
  const hit = s.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  s.hoverBtn = hit?.id ?? null;
  canvas.style.cursor = hit || s.hoverTile ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', (ev) => {
  const p = toGame(ev);
  const hit = s.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { onButton(hit.id); return; }
  const tile = pxTile(p.x, p.y);
  if (tile) { s.cursor = tile; onTile(tile); }
});
addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { setMuted(!isMuted()); refreshButtons(); return; }
  if (s.screen === 'title' && (k === 'enter' || k === ' ')) { onButton('start'); return; }
  if (s.screen === 'intro' && k === 'enter') { onButton('begin'); return; }
  if (s.screen !== 'battle') return;
  if (!s.cursor) s.cursor = { x: 2, y: 4 };
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    ev.preventDefault();
    s.cursor.x = Math.max(0, Math.min(12, s.cursor.x + moves[k][0]));
    s.cursor.y = Math.max(0, Math.min(8, s.cursor.y + moves[k][1]));
    const u = unitAt(s.battle, s.cursor.x, s.cursor.y);
    if (u) s.inspect = u;
  } else if (k === 'enter' || k === ' ') { ev.preventDefault(); onTile({ ...s.cursor }); }
  else if (k === 'escape') onButton('cancel');
  else if (k === 'e' && !s.busy && s.battle.phase === 'player') enemyPhase();
  else if (k === 't') { s.showThreat = !s.showThreat; refreshButtons(); }
  else if (k === 'tab') { ev.preventDefault(); onButton('nextunit'); }
});

// ---------- screenshot scenes (?shot=...) ----------
function setupShot(kind) {
  if (kind === 'title') { s.screen = 'title'; refreshButtons(); return; }
  s.chapter = kind === 'boss' ? 2 : 0;
  s.battle = newBattle(s.chapter, 'tide', {});
  s.screen = 'battle';
  const b = s.battle;
  if (kind === 'battle') {
    b.turn = 2;
    const sari = b.units.find((u) => u.name === 'Sari');
    const bimo = b.units.find((u) => u.name === 'Bimo');
    bimo.x = 6; bimo.y = 5; bimo.px = 6; bimo.py = 5; bimo.hp = 19;
    const husk = b.units.find((u) => u.side === 'enemy');
    husk.x = 7; husk.y = 5; husk.px = 7; husk.py = 5; husk.hp = 15;
    b.log.push('Bimo speared the Salt Husk for 9.', 'Turn 2 — the reef holds, for now.');
    selectUnit(sari);
    s.cursor = { x: 5, y: 4 };
  } else if (kind === 'forecast') {
    b.turn = 3;
    const bimo = b.units.find((u) => u.name === 'Bimo');
    const husk = b.units.find((u) => u.side === 'enemy');
    bimo.x = 6; bimo.y = 4; bimo.px = 6; bimo.py = 4; bimo.hp = 21;
    husk.x = 7; husk.y = 4; husk.px = 7; husk.py = 4; husk.hp = 13;
    const tika = b.units.find((u) => u.name === 'Tika');
    tika.x = 4; tika.y = 6; tika.px = 4; tika.py = 6;
    b.log.push('Tika pinned the skitter to the coral.', 'Bimo lines up the undertow…');
    s.selected = bimo; s.inspect = husk;
    s.forecastTarget = husk; s.forecast = forecast(b, bimo, husk);
    s.mode = 'forecast'; s.pendingSkill = false;
    floater(husk, '-9', '#ff8a7a', 22);
  } else if (kind === 'boss') {
    b.turn = 4;
    const sari = b.units.find((u) => u.name === 'Sari');
    sari.x = 7; sari.y = 4; sari.px = 7; sari.py = 4; sari.hp = 24; sari.level = 3;
    const keeper = b.units.find((u) => u.boss);
    keeper.hp = 31;
    b.log.push('The Keeper laughs like a drowning bell.', 'Sari raises the ninth lantern.');
    selectUnit(sari);
    s.cursor = { x: 8, y: 4 };
  } else if (kind === 'victory') {
    s.screen = 'campaignEnd';
    s.endTitle = '🏮 The Ninth Lantern Burns Again';
    s.endText = 'Sari sets the lantern back on its post and the whole reef exhales. Nine lights, burning in a row, and the tide — for tonight — going politely back out.';
    s.endStats = [['Campaign turns', 14], ['Total damage dealt', 212], ['Wraiths dissolved', 19], ['Difficulty', 'Tide']];
  }
  computeThreat();
  refreshButtons();
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  for (const p of s.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; }
  s.particles = s.particles.filter((p) => p.t < p.life);
  for (const f of s.floaters) f.t += dt;
  s.floaters = s.floaters.filter((f) => f.t < 1.15);
  if (s.banner) { s.banner.t += dt; if (s.banner.t > 1.6) s.banner = null; }
  if (s.battle) for (const u of s.battle.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.shake > 0) u.shake -= dt;
    if (u.dead) u.deathT += dt;
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  render(ctx, s, t);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) setupShot(shot); else refreshButtons();
requestAnimationFrame(frame);
