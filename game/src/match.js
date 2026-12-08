// Match flow for Kampung Kickoff: kickoff, clock, goals, full time.

import { G, MATCH_LEN, kickoffPositions, TEAM_HOME, TEAM_AWAY } from './state.js';
import { playWhistle, playGoal, playWin, startCrowd, stopCrowd } from './audio.js';

export function startMatch(difficulty) {
  G.difficulty = difficulty;
  G.state = 'playing';
  kickoffPositions(TEAM_HOME);
  G.clock = 0;
  G.score = { home: 0, away: 0 };
  G.stats = { homeShots: 0, awayShots: 0, homePoss: 0, awayPoss: 0 };
  G.winner = null;
  G.message = 'Kick off! Merah menyerang ke kanan.';
  G.messageTimer = 2.5;
  playWhistle(1);
  startCrowd();
}

export function goalScored(team) {
  if (team === TEAM_HOME) G.score.home++;
  else G.score.away++;
  G.goalTeam = team;
  G.state = 'goal';
  G.goalFlash = 2.4;
  G.message = team === TEAM_HOME ? 'GOOOL! MERAH!' : 'Gol... Biru mencetak gol.';
  G.messageTimer = 2.4;
  playGoal();
  playWhistle(1);
}

export function endMatch() {
  G.state = 'ended';
  G.clock = MATCH_LEN;
  if (G.score.home > G.score.away) G.winner = TEAM_HOME;
  else if (G.score.away > G.score.home) G.winner = TEAM_AWAY;
  else G.winner = 'draw';
  playWhistle(3);
  stopCrowd();
  if (G.winner === TEAM_HOME) playWin();
}

// Advance the clock and handle goal-freeze / full-time transitions.
export function updateMatch(dt) {
  if (G.state === 'playing') {
    G.clock += dt;
    if (G.kickoffProtect > 0) G.kickoffProtect -= dt;
    if (G.ball.owner) {
      if (G.ball.owner.team === TEAM_HOME) G.stats.homePoss += dt;
      else G.stats.awayPoss += dt;
    }
    if (G.clock >= MATCH_LEN) endMatch();
  } else if (G.state === 'goal') {
    G.goalFlash -= dt;
    if (G.goalFlash <= 0) {
      // The team that conceded kicks off.
      kickoffPositions(G.goalTeam === TEAM_HOME ? TEAM_AWAY : TEAM_HOME);
      G.state = 'playing';
      G.message = 'Kick off!';
      G.messageTimer = 1.5;
      playWhistle(1);
    }
  }
  if (G.messageTimer > 0) G.messageTimer -= dt;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.min(MATCH_LEN, Math.floor(seconds)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

export function possessionPercent(team) {
  const total = G.stats.homePoss + G.stats.awayPoss;
  if (total <= 0) return 50;
  const v = team === TEAM_HOME ? G.stats.homePoss : G.stats.awayPoss;
  return Math.round((v / total) * 100);
}
