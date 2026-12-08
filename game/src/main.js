// Bootstrap + game loop + state machine for Kampung Kickoff.

import { G, resetGame, kickoffPositions, mulberry32, TEAM_HOME, TEAM_AWAY } from './state.js';
import { Input } from './input.js';
import { updateBall } from './ball.js';
import { updatePlayers } from './players.js';
import { startMatch, updateMatch, goalScored } from './match.js';
import { drawGame, buttonAt } from './render.js';
import { ensureAudio, playClick, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);

const params = new URLSearchParams(window.location.search);
G.seed = Number(params.get('seed') || 1) || 1;
G.rng = mulberry32(G.seed);
const shot = params.get('shot');

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function stageShot(mode) {
  if (mode === 'start') {
    resetGame();
    G.state = 'menu';
    return;
  }
  if (mode === 'play') {
    resetGame();
    kickoffPositions(TEAM_HOME);
    G.state = 'playing';
    G.clock = 47;
    G.score.home = 1;
    G.score.away = 0;
    // Mid-action: home FW carries the ball toward the blue box.
    const fw = G.players.find((p) => p.team === TEAM_HOME && p.role === 'FW');
    const df = G.players.find((p) => p.team === TEAM_AWAY && p.role === 'DF');
    fw.x = 980;
    fw.y = 330;
    G.ball.owner = fw;
    if (df) {
      df.x = 1040;
      df.y = 360;
    }
    G.message = '';
    G.messageTimer = 0;
    return;
  }
  if (mode === 'goal') {
    resetGame();
    kickoffPositions(TEAM_HOME);
    G.clock = 63;
    G.score.home = 2;
    G.score.away = 1;
    G.state = 'goal';
    G.goalTeam = TEAM_HOME;
    G.goalFlash = 2.4;
    G.ball.owner = null;
    G.ball.x = 1252;
    G.ball.y = 350;
    G.ball.vx = 0;
    G.ball.vy = 0;
    G.message = 'GOOOL! MERAH!';
    G.messageTimer = 2.4;
    return;
  }
  if (mode === 'end') {
    resetGame();
    G.clock = 120;
    G.score.home = 3;
    G.score.away = 2;
    G.stats.homeShots = 11;
    G.stats.awayShots = 8;
    G.stats.homePoss = 68;
    G.stats.awayPoss = 52;
    G.state = 'ended';
    G.winner = TEAM_HOME;
    return;
  }
  resetGame();
  G.state = 'menu';
}

function handleGlobalKeys() {
  if (input.down('enter')) {
    input.keys.delete('enter');
    ensureAudio();
    if (G.state === 'menu' || G.state === 'ended') {
      playClick();
      startMatch(G.difficulty);
      setStatus('Pertandingan dimulai.');
    }
  }
  if (input.down('r')) {
    input.keys.delete('r');
    ensureAudio();
    if (G.state === 'ended' || G.state === 'paused' || G.state === 'playing' || G.state === 'goal') {
      playClick();
      startMatch(G.difficulty);
    }
  }
  if (input.down('p') || input.down('escape')) {
    input.keys.delete('p');
    input.keys.delete('escape');
    if (G.state === 'playing') {
      G.state = 'paused';
      setStatus('Jeda.');
    } else if (G.state === 'paused') {
      G.state = 'playing';
      setStatus('Lanjut.');
    }
  }
  if (input.down('m')) {
    input.keys.delete('m');
    ensureAudio();
    setMuted(!G.muted);
  }
  if (G.state === 'menu') {
    if (input.down('1')) {
      input.keys.delete('1');
      G.difficulty = 'easy';
      playClick();
    }
    if (input.down('2')) {
      input.keys.delete('2');
      G.difficulty = 'normal';
      playClick();
    }
    if (input.down('3')) {
      input.keys.delete('3');
      G.difficulty = 'hard';
      playClick();
    }
  }
}

function handleClicks() {
  const click = input.consumeClick();
  if (!click) return;
  ensureAudio();
  const btn = buttonAt(click.x, click.y);
  if (btn) {
    playClick();
    if (btn === 'start') startMatch(G.difficulty);
    else if (btn === 'restart') startMatch(G.difficulty);
    else if (btn === 'resume') G.state = 'playing';
    else if (btn === 'easy') G.difficulty = 'easy';
    else if (btn === 'normal') G.difficulty = 'normal';
    else if (btn === 'hard') G.difficulty = 'hard';
    return;
  }
  // In-play clicks are passes/shots, handled by controlPlayer via the
  // input object; re-arm the click so it is not lost.
  if (G.state === 'playing') {
    input.mouse.clicked = true;
    input.mouse.clickX = click.x;
    input.mouse.clickY = click.y;
  }
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
  last = now;
  handleGlobalKeys();
  handleClicks();
  if (G.state === 'playing') {
    updatePlayers(input, dt);
    const goal = updateBall(dt);
    if (goal) goalScored(goal);
    updateMatch(dt);
  } else if (G.state === 'goal') {
    updateMatch(dt);
  }
  drawGame(ctx);
  requestAnimationFrame(frame);
}

stageShot(shot);
requestAnimationFrame(frame);
