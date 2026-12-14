// SULUH renderer: everything is drawn with canvas paths — no images, no fonts to load.

import { COLS, ROWS, TERRAIN, CLASSES } from './data.js';
import { terrainAt, turnOrder } from './engine.js';

export const W = 1280, H = 720;
export const TILE = 56;
export const BX = 34, BY = 104;               // board origin
export const PX = 792, PW = 454;              // right panel
export const tilePx = (x, y) => ({ x: BX + x * TILE, y: BY + y * TILE });
export const pxTile = (mx, my) => {
  const x = Math.floor((mx - BX) / TILE), y = Math.floor((my - BY) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
};

const INK = '#e9e2d0', DIM = '#9db4c0', GOLD = '#ffb454', PANEL = 'rgba(10,26,38,0.92)';
const PLAYER = '#ffd98a', ENEMY = '#ff8a7a';

// Deterministic per-tile hash so speckles never shimmer between frames.
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0; h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size = 16, color = INK, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function wrap(ctx, s, x, y, maxW, size = 15, color = INK, lh = 21) {
  ctx.font = `500 ${size}px Georgia, serif`;
  const words = s.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color, 'left', 500);
      line = ''; yy += lh;
    }
    line += w + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color, 'left', 500);
  return yy + lh;
}

export function drawButton(ctx, b, hover, active = false) {
  rr(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.fillStyle = active ? '#8a5a1e' : hover ? '#1d4258' : '#122c3e';
  ctx.fill();
  ctx.strokeStyle = active ? GOLD : hover ? '#7ad9c2' : '#33566b';
  ctx.lineWidth = hover || active ? 2 : 1;
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size ?? 17, active ? '#ffe9bd' : INK, 'center', 700);
}

function sky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1c2c'); g.addColorStop(0.55, '#0d2a3d'); g.addColorStop(1, '#071018');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // dusk band + stars
  const dusk = ctx.createLinearGradient(0, 300, 0, 560);
  dusk.addColorStop(0, 'rgba(255,150,80,0)'); dusk.addColorStop(1, 'rgba(255,150,80,0.13)');
  ctx.fillStyle = dusk; ctx.fillRect(0, 300, W, 260);
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 7) * W, y = hash(i, 13) * 330;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = '#dfeaf2';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon
  ctx.fillStyle = '#f2e8c9';
  ctx.beginPath(); ctx.arc(1226, 40, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0a1c2c';
  ctx.beginPath(); ctx.arc(1216, 33, 18, 0, Math.PI * 2); ctx.fill();
}

function lantern(ctx, x, y, s, t, lit = true) {
  const flick = lit ? 0.85 + 0.15 * Math.sin(t * 7 + x) : 0;
  if (lit) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 90 * s);
    g.addColorStop(0, `rgba(255,190,90,${0.5 * flick})`);
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 90 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(x, y + 34 * s); ctx.lineTo(x, y - 6 * s); ctx.stroke();
  rr(ctx, x - 11 * s, y - 26 * s, 22 * s, 28 * s, 5 * s);
  ctx.fillStyle = lit ? `rgba(255,${Math.round(196 * flick + 30)},110,0.95)` : '#3a4650';
  ctx.fill();
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 2 * s; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 14 * s, y - 26 * s); ctx.lineTo(x, y - 38 * s); ctx.lineTo(x + 14 * s, y - 26 * s);
  ctx.closePath(); ctx.fillStyle = '#2c2118'; ctx.fill();
}

function drawTerrain(ctx, b, t) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = b.terrain[y][x];
    const terr = TERRAIN[ch];
    const { x: px, y: py } = tilePx(x, y);
    ctx.fillStyle = (x + y) % 2 ? terr.color : terr.dark;
    ctx.fillRect(px, py, TILE, TILE);
    if (ch === '.' || ch === 'L') {
      ctx.fillStyle = 'rgba(90,70,40,0.35)';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + hash(x, y, i) * 44, py + 6 + hash(y, x, i) * 44, 3, 2);
    } else if (ch === ',' || ch === '~') {
      ctx.strokeStyle = 'rgba(220,245,255,0.5)'; ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 16 + i * 24 + Math.sin(t * 1.6 + x + i * 2) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 8, wy);
        ctx.quadraticCurveTo(px + 20, wy - 5, px + 30, wy);
        ctx.quadraticCurveTo(px + 40, wy + 5, px + 48, wy);
        ctx.stroke();
      }
    } else if (ch === 'r') {
      ctx.strokeStyle = '#a34a3e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const cx = px + 14 + i * 15, cy = py + 42;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (hash(x, y, i) - 0.5) * 10, cy - 16 - hash(y, x, i) * 10);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + (hash(x, y, i) - 0.5) * 10, cy - 18 - hash(y, x, i) * 10, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f2a08e'; ctx.fill();
      }
    } else if (ch === '^') {
      ctx.fillStyle = 'rgba(30,32,40,0.55)';
      ctx.beginPath();
      ctx.moveTo(px + 6, py + 48); ctx.lineTo(px + 22, py + 14); ctx.lineTo(px + 34, py + 34);
      ctx.lineTo(px + 44, py + 20); ctx.lineTo(px + 52, py + 48); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,170,0.75)';
      ctx.beginPath(); ctx.moveTo(px + 22, py + 14); ctx.lineTo(px + 27, py + 24); ctx.lineTo(px + 18, py + 24); ctx.closePath(); ctx.fill();
    } else if (ch === '#') {
      ctx.fillStyle = 'rgba(40,60,80,0.35)'; ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = '#3d2c1c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px + 16, py + 52); ctx.lineTo(px + 38, py + 6); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(px + 24, py + 30); ctx.lineTo(px + 50, py + 22); ctx.stroke();
      ctx.fillStyle = 'rgba(233,226,208,0.8)';
      ctx.beginPath();
      ctx.moveTo(px + 38, py + 8); ctx.lineTo(px + 50, py + 22); ctx.lineTo(px + 30, py + 24);
      ctx.closePath(); ctx.fill();
    }
    if (ch === 'L') lantern(ctx, px + TILE / 2, py + TILE / 2 + 8, 0.62, t + x * 1.7);
    ctx.strokeStyle = 'rgba(10,25,35,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  // board frame
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 4;
  ctx.strokeRect(BX - 3, BY - 3, COLS * TILE + 6, ROWS * TILE + 6);
}

function drawUnit(ctx, u, t, selected) {
  const c = CLASSES[u.cls];
  const cx = BX + (u.px + 0.5) * TILE + (u.shake > 0 ? (Math.random() - 0.5) * 7 : 0);
  const cy = BY + (u.py + 0.5) * TILE + Math.sin(t * 2.2 + u.id * 1.3) * 1.6;
  const alpha = u.dead ? Math.max(0, 1 - u.deathT * 1.6) : u.acted && u.side === 'player' ? 0.55 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 19, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? PLAYER : ENEMY;
  ctx.lineWidth = selected ? 4 : 2.5;
  ctx.beginPath(); ctx.arc(cx, cy + 2, 21, 0, Math.PI * 2); ctx.stroke();
  if (selected) {
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    ctx.beginPath(); ctx.arc(cx, cy + 2, 25 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  // body: a hooded figure, colour by class
  const body = ctx.createLinearGradient(cx, cy - 24, cx, cy + 22);
  body.addColorStop(0, c.color); body.addColorStop(1, c.dark);
  ctx.fillStyle = u.flash > 0 ? '#ffffff' : body;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + 20);
  ctx.quadraticCurveTo(cx - 15, cy - 8, cx - 7, cy - 18);
  ctx.quadraticCurveTo(cx, cy - 27, cx + 7, cy - 18);
  ctx.quadraticCurveTo(cx + 15, cy - 8, cx + 14, cy + 20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,10,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  // face shadow + eyes
  ctx.fillStyle = u.side === 'player' ? '#f6d9b8' : '#cfd8dc';
  ctx.beginPath(); ctx.arc(cx, cy - 13, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = u.side === 'player' ? '#26303a' : '#b33a2e';
  ctx.fillRect(cx - 4.5, cy - 15, 2.6, 2.6); ctx.fillRect(cx + 2, cy - 15, 2.6, 2.6);
  // class glyph badge
  ctx.fillStyle = 'rgba(8,20,30,0.85)';
  ctx.beginPath(); ctx.arc(cx + 13, cy + 13, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? PLAYER : ENEMY; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, c.glyph, cx + 13, cy + 14, 12, INK, 'center', 800);
  if (u.boss) {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 24); ctx.lineTo(cx - 9, cy - 33); ctx.lineTo(cx - 3, cy - 27);
    ctx.lineTo(cx, cy - 35); ctx.lineTo(cx + 3, cy - 27); ctx.lineTo(cx + 9, cy - 33);
    ctx.lineTo(cx + 9, cy - 24); ctx.closePath(); ctx.fill();
  }
  if (u.cls === 'warden') lantern(ctx, cx + 17, cy - 6, 0.42, t);
  if (u.rooted > 0) text(ctx, '⚓', cx - 15, cy - 16, 14, '#7ad9c2', 'center', 700);
  if (u.burning > 0) text(ctx, '🔥', cx - 15, cy - 16, 13, '#ff9d76', 'center', 700);
  // HP bar
  const pct = Math.max(0, u.hp / u.maxHp);
  rr(ctx, cx - 20, cy + 24, 40, 6, 3);
  ctx.fillStyle = 'rgba(5,12,18,0.8)'; ctx.fill();
  if (pct > 0) {
    rr(ctx, cx - 19, cy + 25, 38 * pct, 4, 2);
    ctx.fillStyle = pct > 0.5 ? '#7ad97a' : pct > 0.25 ? '#ffb454' : '#ff6b5c';
    ctx.fill();
  }
  ctx.restore();
}

function drawHighlights(ctx, s) {
  const b = s.battle;
  if (s.reach && s.mode === 'move') {
    for (const k of s.reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      const { x: px, y: py } = tilePx(x, y);
      ctx.fillStyle = 'rgba(80,190,255,0.30)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,220,255,0.75)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (s.threatTiles && s.showThreat) {
    for (const k of s.threatTiles) {
      const [x, y] = k.split(',').map(Number);
      const { x: px, y: py } = tilePx(x, y);
      ctx.fillStyle = 'rgba(255,70,50,0.13)';
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    }
  }
  if ((s.mode === 'attack' || s.mode === 'skill') && s.targets) {
    for (const u of s.targets) {
      const { x: px, y: py } = tilePx(u.x, u.y);
      ctx.strokeStyle = s.mode === 'attack' ? '#ff5c4a' : '#7ad9c2';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = s.mode === 'attack' ? 'rgba(255,92,74,0.18)' : 'rgba(122,217,194,0.18)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (s.hoverTile && b.phase === 'player') {
    const { x: px, y: py } = tilePx(s.hoverTile.x, s.hoverTile.y);
    ctx.strokeStyle = 'rgba(255,240,200,0.9)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }
  if (s.cursor) {
    const { x: px, y: py } = tilePx(s.cursor.x, s.cursor.y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    const c = 12;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
      ctx.stroke();
    }
  }
}

function panelBox(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = '#33566b'; ctx.lineWidth = 1.5; ctx.stroke();
}

function unitCard(ctx, u, x, y, w, b) {
  const c = CLASSES[u.cls];
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.arc(x + 26, y + 26, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? PLAYER : ENEMY; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, c.glyph, x + 26, y + 27, 24, '#14222e', 'center', 800);
  text(ctx, u.name, x + 58, y + 16, 21, INK, 'left', 800);
  text(ctx, `${c.name} · Lv ${u.level} · ${u.weapon}`, x + 58, y + 40, 14, DIM, 'left', 600);
  // hp
  const pct = Math.max(0, u.hp / u.maxHp);
  rr(ctx, x + 58, y + 52, w - 70, 13, 6);
  ctx.fillStyle = '#0a1824'; ctx.fill();
  if (pct > 0) {
    rr(ctx, x + 59, y + 53, (w - 72) * pct, 11, 5);
    ctx.fillStyle = pct > 0.5 ? '#7ad97a' : pct > 0.25 ? '#ffb454' : '#ff6b5c'; ctx.fill();
  }
  text(ctx, `${u.hp} / ${u.maxHp} HP`, x + w - 12, y + 59, 13, INK, 'right', 800);
  const stats = [
    ['ATK', u.atk], ['DEF', u.def], ['SPD', u.spd], ['MOV', u.rooted > 0 ? 0 : u.mov],
    ['RNG', u.range[0] === u.range[1] ? u.range[0] : `${u.range[0]}–${u.range[1]}`],
    ['HIT', u.hit], ['CRIT', u.crit + '%'],
  ];
  stats.forEach(([k, v], i) => {
    const sx = x + 8 + i * ((w - 16) / stats.length);
    text(ctx, k, sx + 24, y + 84, 11, DIM, 'center', 700);
    text(ctx, String(v), sx + 24, y + 103, 18, INK, 'center', 800);
  });
  let yy = y + 122;
  if (u.skill) {
    const ready = u.skill.cd === 0;
    text(ctx, `✦ ${u.skill.name}${ready ? '' : ` (ready in ${u.skill.cd})`}`, x + 8, yy, 15, ready ? '#7ad9c2' : DIM, 'left', 800);
    yy = wrap(ctx, u.skill.desc, x + 8, yy + 19, w - 16, 13.5, DIM, 18) + 2;
  }
  const terr = terrainAt(b, u.x, u.y);
  const bonuses = [
    terr.def ? `+${terr.def} DEF` : '',
    terr.evade ? `${terr.evade > 0 ? '+' : ''}${terr.evade} evade` : '',
    terr.atk ? `+${terr.atk} ATK` : '',
    terr.hit ? `+${terr.hit} HIT` : '',
  ].filter(Boolean).join(' · ');
  text(ctx, bonuses ? `On ${terr.name}: ${bonuses}` : `On ${terr.name} — no bonus`,
    x + 8, yy + 6, 13.5, '#c9b183', 'left', 600);
  if (u.rooted > 0) text(ctx, '⚓ Rooted — cannot move this turn', x + 8, yy + 26, 13.5, '#7ad9c2', 'left', 700);
  if (u.burning > 0) text(ctx, `🔥 Burning — 3 damage at turn start (${u.burning} left)`, x + 8, yy + 26, 13.5, '#ff9d76', 'left', 700);
  return yy + 40;
}

function forecastCard(ctx, s, x, y, w) {
  const f = s.forecast, a = s.selected, d = s.forecastTarget;
  panelBox(ctx, x, y, w, 196);
  text(ctx, '⚔  COMBAT FORECAST', x + w / 2, y + 24, 16, GOLD, 'center', 800);
  const col = (u, cx, title) => {
    text(ctx, title, cx, y + 50, 12, DIM, 'center', 700);
    text(ctx, u.name, cx, y + 72, 19, INK, 'center', 800);
    text(ctx, `${CLASSES[u.cls].name} · ${u.weapon}`, cx, y + 93, 12.5, DIM, 'center', 600);
    text(ctx, `${u.hp} HP`, cx, y + 114, 15, u.hp <= f.dmg && u === d ? '#ff6b5c' : INK, 'center', 800);
  };
  col(a, x + w * 0.26, 'ATTACKER');
  col(d, x + w * 0.74, 'DEFENDER');
  text(ctx, '➤', x + w / 2, y + 72, 24, GOLD, 'center', 800);
  const triTxt = f.tri > 0 ? 'Triangle won: +2 ATK, +15 HIT' : f.tri < 0 ? 'Triangle lost: −2 ATK, −15 HIT' : 'No triangle advantage';
  text(ctx, triTxt, x + w / 2, y + 134, 13.5, f.tri > 0 ? '#7ad97a' : f.tri < 0 ? '#ff8a7a' : DIM, 'center', 700);
  const lines = [
    `${a.name} deals ${f.dmg}${f.doubles ? ' ×2 (follow-up!)' : ''} · ${f.hit}% hit · ${f.crit}% crit`,
    f.counter ? `${d.name} counters for ${f.counterDmg} · ${f.counterHit}% hit` : `${d.name} cannot counter`,
  ];
  lines.forEach((l, i) => text(ctx, l, x + w / 2, y + 156 + i * 22, 15, INK, 'center', 700));
}

function drawBattle(ctx, s, t) {
  const b = s.battle;
  sky(ctx, t);
  // header
  text(ctx, '🏮 SULUH', 36, 34, 30, GOLD, 'left', 800);
  text(ctx, b.title, 36, 66, 16, INK, 'left', 700);
  text(ctx, `Goal: ${b.goal}`, 340, 66, 15, DIM, 'left', 600);
  const phaseTxt = b.phase === 'player' ? `Turn ${b.turn} — your move` : b.phase === 'enemy' ? `Turn ${b.turn} — the tide moves…` : '';
  rr(ctx, 980, 16, 264, 40, 10);
  ctx.fillStyle = b.phase === 'player' ? '#14532d' : '#5b2333'; ctx.fill();
  ctx.strokeStyle = b.phase === 'player' ? '#7ad97a' : '#ff8a7a'; ctx.stroke();
  text(ctx, phaseTxt, 1112, 37, 17, INK, 'center', 800);
  // turn order strip
  text(ctx, 'Order', 792, 74, 12, DIM, 'left', 700);
  turnOrder(b).slice(0, 11).forEach((u, i) => {
    const cx = 838 + i * 37, cy = 74;
    ctx.globalAlpha = u.acted && u.side === 'player' ? 0.4 : 1;
    ctx.fillStyle = CLASSES[u.cls].color;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? PLAYER : ENEMY; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, CLASSES[u.cls].glyph, cx, cy + 1, 14, '#14222e', 'center', 800);
    ctx.globalAlpha = 1;
  });

  drawTerrain(ctx, b, t);
  drawHighlights(ctx, s);
  const sorted = [...b.units].sort((a, c) => a.py - c.py);
  for (const u of sorted) if (!u.dead || u.deathT < 0.7) drawUnit(ctx, u, t, s.selected?.id === u.id);
  // particles + floaters
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    text(ctx, f.txt, f.x, f.y - f.t * 44, f.size, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;

  // right panel
  panelBox(ctx, PX, BY, PW, 504);
  let y = BY + 16;
  if (s.forecast && s.selected && s.forecastTarget) {
    forecastCard(ctx, s, PX + 14, y, PW - 28);
    y += 210;
  } else if (s.inspect) {
    y = unitCard(ctx, s.inspect, PX + 14, y, PW - 28, b) + 4;
  } else {
    text(ctx, 'The Ninth Reef', PX + 22, y + 12, 20, GOLD, 'left', 800);
    y = wrap(ctx, 'Select a warden (gold ring). Blue tiles are where they can walk; red tiles are where wraiths can strike. Flame beats brine, brine beats gale, gale beats flame.',
      PX + 22, y + 42, PW - 44, 15, DIM, 22) + 6;
  }
  // action menu / buttons
  for (const btn of s.buttons) drawButton(ctx, btn, s.hoverBtn === btn.id, btn.active);
  // log
  const logY = BY + 504 - 96;
  ctx.strokeStyle = '#33566b'; ctx.beginPath(); ctx.moveTo(PX + 16, logY - 12); ctx.lineTo(PX + PW - 16, logY - 12); ctx.stroke();
  text(ctx, 'Chronicle', PX + 22, logY + 2, 13, GOLD, 'left', 800);
  b.log.slice(-4).forEach((l, i) => {
    ctx.font = '500 13.5px Georgia, serif';
    let line = l;
    while (ctx.measureText(line).width > PW - 48 && line.length > 8) line = line.slice(0, -2);
    text(ctx, '· ' + line, PX + 22, logY + 24 + i * 20, 13.5, DIM, 'left', 500);
  });
  // footer help
  text(ctx, s.help, 36, 648, 15, DIM, 'left', 600);
  text(ctx, 'Mouse / touch · Arrows + Enter · Esc back · E end turn · T threat · M mute', 36, 676, 13, '#6d8794', 'left', 500);
  const foes = b.units.filter((u) => !u.dead && u.side === 'enemy').length;
  const ours = b.units.filter((u) => !u.dead && u.side === 'player').length;
  text(ctx, `Wardens ${ours}  ·  Wraiths ${foes}`, 1244, 648, 15, INK, 'right', 700);
  if (s.banner) {
    ctx.globalAlpha = Math.min(1, s.banner.t * 3) * Math.min(1, Math.max(0, (1.6 - s.banner.t) * 2));
    rr(ctx, 240, 300, 800, 92, 16);
    ctx.fillStyle = 'rgba(8,20,30,0.9)'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, s.banner.txt, 640, 346, 40, GOLD, 'center', 800);
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, s, t) {
  sky(ctx, t);
  // sea + reef silhouette
  ctx.fillStyle = '#0e3247';
  ctx.beginPath(); ctx.moveTo(0, 560);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 560 + Math.sin(x * 0.012 + t * 0.8) * 10);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#12222e';
  ctx.beginPath();
  ctx.moveTo(120, 620); ctx.lineTo(360, 520); ctx.lineTo(560, 590); ctx.lineTo(760, 515);
  ctx.lineTo(980, 600); ctx.lineTo(1180, 545); ctx.lineTo(1280, 600); ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
  // lantern posts along the reef, one dark
  [210, 420, 640, 860, 1070].forEach((x, i) => {
    lantern(ctx, x, 545 + Math.sin(i * 2.1) * 22, 1.15, t + i * 2, i !== 2);
  });
  text(ctx, 'S U L U H', 640, 168, 104, GOLD, 'center', 800);
  text(ctx, 'Lanterns of the Ninth Reef', 640, 240, 30, INK, 'center', 600);
  wrap(ctx, 'A turn-based tactics tale in three chapters. Five lantern wardens, one darkening reef, and the tide coming up with teeth. Out-range, out-flank, and mind the triangle: flame > brine > gale > flame.',
    340, 292, 600, 16.5, DIM, 24);
  for (const btn of s.buttons) drawButton(ctx, btn, s.hoverBtn === btn.id, btn.active);
  text(ctx, 'Keyboard + mouse · sound on for gamelan plucks (M to mute)', 640, 692, 13.5, '#6d8794', 'center', 500);
}

function drawIntro(ctx, s, t) {
  sky(ctx, t);
  const ch = s.chapterData;
  text(ctx, ch.title, 640, 110, 40, GOLD, 'center', 800);
  text(ctx, `Goal: ${ch.goal}   ·   Difficulty: ${s.difficultyLabel}`, 640, 152, 17, DIM, 'center', 600);
  panelBox(ctx, 290, 196, 700, 330);
  let y = 248;
  ch.intro.forEach(([who, line], i) => {
    const isFoe = who.includes('Keeper');
    text(ctx, who, 340, y, 16, isFoe ? '#ff8a7a' : '#7ad9c2', 'left', 800);
    y = wrap(ctx, '“' + line + '”', 340, y + 28, 600, 17, INK, 24) + 18;
    if (i < ch.intro.length - 1) {
      ctx.strokeStyle = '#26455a';
      ctx.beginPath(); ctx.moveTo(340, y - 8); ctx.lineTo(940, y - 8); ctx.stroke();
      y += 8;
    }
  });
  for (const btn of s.buttons) drawButton(ctx, btn, s.hoverBtn === btn.id, btn.active);
}

function drawEnd(ctx, s, t) {
  sky(ctx, t);
  const won = s.screen === 'chapterEnd' || s.screen === 'campaignEnd';
  [260, 470, 680, 890].forEach((x, i) => lantern(ctx, x, 560, 1.3, t + i * 1.6, won));
  text(ctx, s.endTitle, 640, 150, 54, won ? GOLD : '#ff8a7a', 'center', 800);
  wrap(ctx, s.endText, 390, 216, 500, 17, INK, 25);
  if (s.endStats) {
    panelBox(ctx, 440, 320, 400, 168);
    s.endStats.forEach(([k, v], i) => {
      text(ctx, k, 480, 352 + i * 32, 16, DIM, 'left', 600);
      text(ctx, String(v), 800, 352 + i * 32, 16, INK, 'right', 800);
    });
  }
  for (const btn of s.buttons) drawButton(ctx, btn, s.hoverBtn === btn.id, btn.active);
}

export function render(ctx, s, t) {
  ctx.clearRect(0, 0, W, H);
  if (s.screen === 'title') drawTitle(ctx, s, t);
  else if (s.screen === 'intro') drawIntro(ctx, s, t);
  else if (s.screen === 'battle') drawBattle(ctx, s, t);
  else drawEnd(ctx, s, t);
}
