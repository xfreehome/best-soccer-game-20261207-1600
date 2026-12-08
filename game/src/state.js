// Shared game state and constants for Kampung Kickoff.
// One job: hold the single source of truth every module reads and writes.

export const PITCH = {
  LEFT: 40,
  RIGHT: 1240,
  TOP: 60,
  BOTTOM: 660,
  CY: 360,
  GOAL_HALF: 55,
  GOAL_DEPTH: 26,
};

export const MATCH_LEN = 120; // seconds
export const BALL_R = 9;
export const PLAYER_R = 16;
export const TEAM_HOME = 'home';
export const TEAM_AWAY = 'away';

// Deterministic RNG so ?seed=1 always stages the same screenshots.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const G = {
  state: 'menu', // 'menu' | 'playing' | 'goal' | 'paused' | 'ended'
  difficulty: 'normal', // 'easy' | 'normal' | 'hard'
  score: { home: 0, away: 0 },
  clock: 0,
  stats: { homeShots: 0, awayShots: 0, homePoss: 0, awayPoss: 0 },
  players: [],
  ball: { x: 640, y: 360, vx: 0, vy: 0, owner: null, lastTouch: null, passTarget: null },
  selected: 3,
  goalFlash: 0,
  goalTeam: null,
  message: '',
  messageTimer: 0,
  muted: false,
  seed: 1,
  rng: mulberry32(1),
  winner: null, // 'home' | 'away' | 'draw'
  crowdOn: false,
  kickoffProtect: 0, // seconds after kickoff during which no tackling happens
};

// Home attacks the right goal. Formations: GK, DF, DF, MF, FW.
const HOME_SPOTS = [
  { role: 'GK', x: 78, y: 360 },
  { role: 'DF', x: 300, y: 235 },
  { role: 'DF', x: 300, y: 485 },
  { role: 'MF', x: 560, y: 360 },
  { role: 'FW', x: 800, y: 360 },
];

export function createPlayers() {
  const players = [];
  for (let i = 0; i < 5; i++) {
    const spot = HOME_SPOTS[i];
    players.push(makePlayer(spot.x, spot.y, TEAM_HOME, spot.role, i + 1));
  }
  for (let i = 0; i < 5; i++) {
    const spot = HOME_SPOTS[i];
    players.push(makePlayer(1280 - spot.x, spot.y, TEAM_AWAY, spot.role, i + 1));
  }
  return players;
}

function makePlayer(x, y, team, role, num) {
  return {
    x, y, vx: 0, vy: 0,
    team, role, num,
    homeX: x, homeY: y,
    speed: role === 'GK' ? 175 : role === 'FW' ? 205 : 190,
    stamina: 100,
    cool: 0, // seconds before this player may take the ball again
    think: 0, // AI decision timer
    faceX: team === TEAM_HOME ? 1 : -1,
    faceY: 0,
    kickAnim: 0,
    hold: 0, // seconds this player has held the ball (goalkeeper distribution)
  };
}

// Full reset for a new match. Keeps difficulty and seed.
export function resetGame() {
  G.players = createPlayers();
  G.ball = { x: 640, y: 360, vx: 0, vy: 0, owner: null, lastTouch: null, passTarget: null };
  G.score = { home: 0, away: 0 };
  G.clock = 0;
  G.stats = { homeShots: 0, awayShots: 0, homePoss: 0, awayPoss: 0 };
  G.selected = 3;
  G.goalFlash = 0;
  G.goalTeam = null;
  G.message = '';
  G.messageTimer = 0;
  G.winner = null;
  G.state = 'playing';
}

// Positions for kickoff: everyone back to formation, kicking team's FW on the ball.
export function kickoffPositions(kickingTeam) {
  const spots = createPlayers();
  for (let i = 0; i < G.players.length; i++) {
    const p = G.players[i];
    p.x = spots[i].x;
    p.y = spots[i].y;
    p.vx = 0;
    p.vy = 0;
    p.cool = 0;
    p.stamina = 100;
  }
  G.ball.x = 640;
  G.ball.y = 360;
  G.ball.vx = 0;
  G.ball.vy = 0;
  G.ball.passTarget = null;
  G.ball.lastTouch = kickingTeam;
  const fw = G.players.find((p) => p.team === kickingTeam && p.role === 'FW');
  G.ball.owner = fw;
  if (fw) {
    fw.x = 640 - (kickingTeam === TEAM_HOME ? 24 : -24);
    fw.y = 360;
  }
  G.kickoffProtect = { easy: 2.5, normal: 1.6, hard: 1.2 }[G.difficulty] || 1.6; // let the kicking team build an attack
  G.selected = 3; // home FW
}
