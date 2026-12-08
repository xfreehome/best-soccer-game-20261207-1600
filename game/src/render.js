// All drawing for Kampung Kickoff: pitch, goals, players, ball,
// scoreboard HUD, and the menu / goal / pause / full-time screens.
// Also owns the clickable button rectangles used by the menu screens.

import { G, PITCH, BALL_R, PLAYER_R, TEAM_HOME, TEAM_AWAY, MATCH_LEN } from './state.js';
import { formatClock, possessionPercent } from './match.js';

const W = 1280;
const H = 720;

export const BUTTONS = {
  menu: {
    start: { x: 450, y: 560, w: 380, h: 64 },
    easy: { x: 400, y: 470, w: 140, h: 48 },
    normal: { x: 570, y: 470, w: 140, h: 48 },
    hard: { x: 740, y: 470, w: 140, h: 48 },
  },
  ended: {
    restart: { x: 490, y: 560, w: 300, h: 64 },
  },
  paused: {
    resume: { x: 490, y: 420, w: 300, h: 64 },
  },
};

// Which button (if any) sits at canvas point (x, y) in the current state.
export function buttonAt(x, y) {
  const group = BUTTONS[G.state] || BUTTONS.menu;
  if (G.state === 'menu' || G.state === 'ended' || G.state === 'paused') {
    for (const [name, r] of Object.entries(group)) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return name;
    }
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.LEFT + i * 120, PITCH.TOP, 120, PITCH.BOTTOM - PITCH.TOP);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.LEFT, PITCH.TOP, PITCH.RIGHT - PITCH.LEFT, PITCH.BOTTOM - PITCH.TOP);
  // Halfway line + center circle + spot.
  ctx.beginPath();
  ctx.moveTo(640, PITCH.TOP);
  ctx.lineTo(640, PITCH.BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, PITCH.CY, 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(640, PITCH.CY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(PITCH.LEFT, PITCH.CY - 130, 150, 260);
  ctx.strokeRect(PITCH.RIGHT - 150, PITCH.CY - 130, 150, 260);
  ctx.strokeRect(PITCH.LEFT, PITCH.CY - 70, 60, 140);
  ctx.strokeRect(PITCH.RIGHT - 60, PITCH.CY - 70, 60, 140);
  // Penalty spots.
  ctx.beginPath();
  ctx.arc(PITCH.LEFT + 105, PITCH.CY, 5, 0, Math.PI * 2);
  ctx.arc(PITCH.RIGHT - 105, PITCH.CY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.LEFT, PITCH.TOP, 0],
    [PITCH.RIGHT, PITCH.TOP, Math.PI / 2],
    [PITCH.RIGHT, PITCH.BOTTOM, Math.PI],
    [PITCH.LEFT, PITCH.BOTTOM, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of ['left', 'right']) {
    const x0 = side === 'left' ? PITCH.LEFT - PITCH.GOAL_DEPTH : PITCH.RIGHT;
    const x1 = side === 'left' ? PITCH.LEFT : PITCH.RIGHT + PITCH.GOAL_DEPTH;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x1), PITCH.CY - PITCH.GOAL_HALF, PITCH.GOAL_DEPTH, PITCH.GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = PITCH.CY - PITCH.GOAL_HALF + i * (PITCH.GOAL_HALF * 2 / 4);
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), y);
      ctx.lineTo(Math.max(x0, x1), y);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(side === 'left' ? PITCH.LEFT - 4 : PITCH.RIGHT, PITCH.CY - PITCH.GOAL_HALF - 4, 4, 8);
    ctx.fillRect(side === 'left' ? PITCH.LEFT - 4 : PITCH.RIGHT, PITCH.CY + PITCH.GOAL_HALF - 4, 4, 8);
  }
}

function drawPlayers(ctx) {
  // Selection ring under the controlled player.
  if (G.state === 'playing' || G.state === 'goal') {
    const sel = G.players[G.selected];
    if (sel) {
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sel.x, sel.y, PLAYER_R + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const p of G.players) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 5, PLAYER_R, PLAYER_R * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = p.team === TEAM_HOME ? '#e03131' : '#1971c2';
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Goalkeeper gloves: yellow ring.
    if (p.role === 'GK') {
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R - 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Facing tick.
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_R + 4), p.y + p.faceY * (PLAYER_R + 4));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
  }
}

function drawBall(ctx) {
  const b = G.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 4, BALL_R, BALL_R * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx) {
  // Scoreboard bar.
  ctx.fillStyle = 'rgba(10,20,12,0.85)';
  roundRect(ctx, 390, 6, 500, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('MERAH', 470, 29);
  ctx.fillStyle = '#ff6b6b';
  ctx.fillText('MERAH', 470, 29);
  ctx.fillStyle = '#fff';
  ctx.fillText('BIRU', 810, 29);
  ctx.fillStyle = '#74c0fc';
  ctx.fillText('BIRU', 810, 29);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(G.score.home + '  -  ' + G.score.away, 640, 29);
  // Clock below the scoreboard.
  ctx.fillStyle = 'rgba(10,20,12,0.85)';
  roundRect(ctx, 600, 52, 80, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(formatClock(G.clock), 640, 65);
  // Difficulty + mute, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e9ecef';
  ctx.font = '14px sans-serif';
  const diffName = { easy: 'Santai', normal: 'Normal', hard: 'Sulit' }[G.difficulty];
  ctx.fillText('Tingkat: ' + diffName + (G.muted ? '  ·  Suara: mati (M)' : '  ·  Suara: hidup (M)'), 48, 26);
  // Controls hint, bottom.
  ctx.fillStyle = 'rgba(10,20,12,0.7)';
  roundRect(ctx, 40, 668, 1200, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#dee2e6';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Gerak: WASD / Panah   ·   Tembak: Spasi   ·   Umpan: X atau klik   ·   Sprint: Shift   ·   Jeda: P   ·   Ulang: R', 640, 681);
  // Timed message banner.
  if (G.messageTimer > 0 && G.message) {
    ctx.fillStyle = 'rgba(10,20,12,0.8)';
    const w = ctx.measureText(G.message).width + 36;
    roundRect(ctx, 640 - w / 2, 96, w, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(G.message, 640, 114);
  }
  // Stamina bar of the controlled player.
  const sel = G.players[G.selected];
  if (sel && (G.state === 'playing' || G.state === 'goal')) {
    ctx.fillStyle = 'rgba(10,20,12,0.7)';
    roundRect(ctx, 40, 668 - 34, 150, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#495057';
    ctx.fillRect(52, 668 - 34 + 9, 110, 8);
    ctx.fillStyle = sel.stamina > 30 ? '#51cf66' : '#ff922b';
    ctx.fillRect(52, 668 - 34 + 9, 110 * (sel.stamina / 100), 8);
    ctx.fillStyle = '#fff';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Stamina', 52, 668 - 34 + 6);
  }
}

function overlay(ctx, alpha) {
  ctx.fillStyle = 'rgba(6,12,8,' + alpha + ')';
  ctx.fillRect(0, 0, W, H);
}

function bigButton(ctx, r, label, active) {
  ctx.fillStyle = active ? '#ffd43b' : '#fab005';
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#212529';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
}

function drawMenu(ctx) {
  overlay(ctx, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('KAMPUNG KICKOFF', 640, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Sepak Bola Jalanan 5 lawan 5', 640, 200);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ced4da';
  ctx.fillText('Bawa Merah menang atas Biru dalam 2 menit. Gol terbanyak yang menang!', 640, 238);
  // Team preview chips.
  ctx.fillStyle = '#e03131';
  roundRect(ctx, 430, 270, 200, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#1971c2';
  roundRect(ctx, 650, 270, 200, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('MERAH — Kamu', 530, 297);
  ctx.fillText('BIRU — Komputer', 750, 297);
  // Difficulty.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Pilih tingkat kesulitan (1 / 2 / 3):', 640, 440);
  const names = { easy: 'Santai', normal: 'Normal', hard: 'Sulit' };
  for (const key of ['easy', 'normal', 'hard']) {
    const r = BUTTONS.menu[key];
    bigButton(ctx, r, names[key], G.difficulty === key);
  }
  bigButton(ctx, BUTTONS.menu.start, '▶  MULAI PERTANDINGAN', true);
  ctx.fillStyle = '#adb5bd';
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD / Panah bergerak  ·  Spasi menembak  ·  X / klik mengumpan  ·  Shift sprint  ·  P jeda  ·  M suara  ·  Enter mulai', 640, 650);
}

function drawGoalFlash(ctx) {
  overlay(ctx, 0.25);
  ctx.textAlign = 'center';
  ctx.fillStyle = G.goalTeam === TEAM_HOME ? '#ffd43b' : '#74c0fc';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('GOOOL!', 640, 330);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Skor  ' + G.score.home + '  -  ' + G.score.away, 640, 385);
}

function drawPaused(ctx) {
  overlay(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('JEDA', 640, 300);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ced4da';
  ctx.fillText('Tekan P atau klik Lanjutkan untuk bermain lagi.', 640, 350);
  bigButton(ctx, BUTTONS.paused.resume, 'Lanjutkan', true);
}

function drawEnded(ctx) {
  overlay(ctx, 0.78);
  ctx.textAlign = 'center';
  const title = G.winner === TEAM_HOME ? 'MENANG! 🏆' : G.winner === TEAM_AWAY ? 'KALAH' : 'SERI';
  ctx.fillStyle = G.winner === TEAM_HOME ? '#ffd43b' : '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FULL TIME — ' + title, 640, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('MERAH  ' + G.score.home + '  -  ' + G.score.away + '  BIRU', 640, 230);
  // Stats table.
  const rows = [
    ['Tembakan', G.stats.homeShots, G.stats.awayShots],
    ['Penguasaan bola', possessionPercent(TEAM_HOME) + '%', possessionPercent(TEAM_AWAY) + '%'],
  ];
  ctx.font = '20px sans-serif';
  let y = 300;
  ctx.fillStyle = '#ffd43b';
  ctx.fillText('MERAH', 480, y);
  ctx.fillText('BIRU', 800, y);
  y += 40;
  for (const [label, h, a] of rows) {
    ctx.fillStyle = '#ced4da';
    ctx.fillText(label, 640, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(String(h), 480, y);
    ctx.fillText(String(a), 800, y);
    y += 38;
  }
  ctx.fillStyle = '#adb5bd';
  ctx.font = '17px sans-serif';
  const line = G.winner === TEAM_HOME
    ? 'Kampung bersorak! Merah juara jalanan hari ini.'
    : G.winner === TEAM_AWAY
      ? 'Biru lebih tajam hari ini. Ayo balas di pertandingan berikutnya!'
      : 'Imbang! Tidak ada yang mau kalah di kampung ini.';
  ctx.fillText(line, 640, 440);
  bigButton(ctx, BUTTONS.ended.restart, '↻  MAIN LAGI  (R)', true);
  ctx.fillStyle = '#adb5bd';
  ctx.font = '15px sans-serif';
  ctx.fillText('Tekan R atau klik Main Lagi untuk pertandingan baru', 640, 650);
}

export function drawGame(ctx) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1d5c2e';
  ctx.fillRect(0, 0, W, H);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx);
  drawBall(ctx);
  drawHud(ctx);
  if (G.state === 'menu') drawMenu(ctx);
  else if (G.state === 'goal') drawGoalFlash(ctx);
  else if (G.state === 'paused') drawPaused(ctx);
  else if (G.state === 'ended') drawEnded(ctx);
}
