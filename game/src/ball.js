// Ball physics for Kampung Kickoff: dribbling, passing, shooting,
// wall bounces, goal detection and loose-ball pickup.

import { G, PITCH, BALL_R, PLAYER_R, TEAM_HOME, TEAM_AWAY } from './state.js';
import { playKick, playBounce, playSave } from './audio.js';

const FRICTION = 1.8; // exponential velocity decay per second
const MAX_BALL_SPEED = 950;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Launch the ball from a player toward (tx, ty) at the given speed.
export function launchBall(player, tx, ty, speed, power) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy) || 1;
  G.ball.x = player.x;
  G.ball.y = player.y;
  G.ball.vx = (dx / len) * speed;
  G.ball.vy = (dy / len) * speed;
  G.ball.owner = null;
  G.ball.lastTouch = player.team;
  player.cool = 0.8; // shooter cannot instantly re-trap his own shot
  player.kickAnim = 0.18;
  playKick(power);
}

// Shoot at the opponent's goal. Returns true if it was a shot.
export function shootBall(player) {
  const goalX = player.team === TEAM_HOME ? PITCH.RIGHT : PITCH.LEFT;
  const d = dist(player.x, player.y, goalX, PITCH.CY);
  // Aim widens with distance: long shots often miss.
  const aimY = PITCH.CY + (G.rng() - 0.5) * (100 + d * 0.2);
  // Long shots are weaker: the keeper reads them and defenders can cut them out.
  const power = Math.max(0.35, 1 - d / 900);
  const speed = 420 + power * 300;
  launchBall(player, goalX, aimY, speed, power);
  if (player.team === TEAM_HOME) G.stats.homeShots++;
  else G.stats.awayShots++;
  return true;
}

// Pass to the teammate nearest to the given point (or best ahead teammate).
export function passBall(player, tx, ty) {
  const mates = G.players.filter((p) => p.team === player.team && p !== player);
  if (mates.length === 0) return false;
  let best = mates[0];
  let bestScore = Infinity;
  for (const m of mates) {
    const d = dist(m.x, m.y, tx, ty);
    const ahead = player.team === TEAM_HOME ? m.x - player.x : player.x - m.x;
    const score = d - Math.max(0, ahead) * 0.4;
    if (score < bestScore) {
      bestScore = score;
      best = m;
    }
  }
  const leadX = best.x + best.vx * 0.25;
  const leadY = best.y + best.vy * 0.25;
  const d = dist(player.x, player.y, leadX, leadY);
  launchBall(player, leadX, leadY, Math.min(520, 260 + d * 0.7), 0.45);
  G.ball.passTarget = best;
  return true;
}

// One physics step. Returns 'home' | 'away' when a goal is scored, else null.
export function updateBall(dt) {
  const b = G.ball;
  if (b.owner) {
    // Tackling: an opponent glued to the carrier pokes the ball loose.
    // No tackling during the kickoff protection window.
    let tackler = null;
    let tacklerD = Infinity;
    for (const p of G.players) {
      if (p.team === b.owner.team || G.kickoffProtect > 0) continue;
      const d = dist(p.x, p.y, b.owner.x, b.owner.y);
      // 40px: wider than the 32px minimum the separation loop keeps
      // between two players, so a defender in contact can actually tackle.
      if (d < 40 && d < tacklerD) {
        tacklerD = d;
        tackler = p;
      }
    }
    if (tackler) {
      if (b.tackleBy === tackler) b.tackleTime = (b.tackleTime || 0) + dt;
      else {
        b.tackleBy = tackler;
        b.tackleTime = 0;
      }
      if (b.tackleTime > 0.3) {
        const carrier = b.owner;
        const dx = b.x - tackler.x;
        const dy = b.y - tackler.y;
        const len = Math.hypot(dx, dy) || 1;
        b.owner = null;
        // The ball pops loose hard and wide, so it rarely falls back to the tackler.
        b.vx = (dx / len) * 380 + (G.rng() - 0.5) * 260;
        b.vy = (dy / len) * 380 + (G.rng() - 0.5) * 260;
        b.lastTouch = tackler.team;
        b.passTarget = null;
        b.tackleBy = null;
        b.tackleTime = 0;
        carrier.cool = 0.6;
        tackler.cool = 0.25;
      }
    } else {
      b.tackleBy = null;
      b.tackleTime = 0;
    }
    // Dribbling: ball rides just ahead of its owner.
    const o = b.owner;
    if (!o) return null;
    const fx = o.faceX;
    const fy = o.faceY;
    b.x = o.x + fx * 24;
    b.y = o.y + fy * 24;
    b.vx = o.vx;
    b.vy = o.vy;
    return null;
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const decay = Math.exp(-FRICTION * dt);
  b.vx *= decay;
  b.vy *= decay;
  if (Math.hypot(b.vx, b.vy) > MAX_BALL_SPEED) {
    const s = MAX_BALL_SPEED / Math.hypot(b.vx, b.vy);
    b.vx *= s;
    b.vy *= s;
  }

  // Top and bottom walls always bounce.
  if (b.y < PITCH.TOP + BALL_R) {
    b.y = PITCH.TOP + BALL_R;
    b.vy = Math.abs(b.vy) * 0.75;
    playBounce();
  }
  if (b.y > PITCH.BOTTOM - BALL_R) {
    b.y = PITCH.BOTTOM - BALL_R;
    b.vy = -Math.abs(b.vy) * 0.75;
    playBounce();
  }

  const inMouth = Math.abs(b.y - PITCH.CY) < PITCH.GOAL_HALF;
  // Left end: the ball's centre crossing the goal line inside the mouth is a goal.
  if (b.x < PITCH.LEFT) {
    if (inMouth) return TEAM_AWAY; // away scores
    if (b.x < PITCH.LEFT + BALL_R) {
      b.x = PITCH.LEFT + BALL_R;
      b.vx = Math.abs(b.vx) * 0.75;
      playBounce();
    }
  }
  // Right end.
  if (b.x > PITCH.RIGHT) {
    if (inMouth) return TEAM_HOME; // home scores
    if (b.x > PITCH.RIGHT - BALL_R) {
      b.x = PITCH.RIGHT - BALL_R;
      b.vx = -Math.abs(b.vx) * 0.75;
      playBounce();
    }
  }

  // Loose-ball pickup by the nearest eligible player.
  const speed = Math.hypot(b.vx, b.vy);
  // A fast ball (a shot) can only be stopped by a goalkeeper in its path.
  if (speed > 300) {
    for (const p of G.players) {
      if (p.role !== 'GK' || p.cool > 0) continue;
      if (dist(p.x, p.y, b.x, b.y) < 34) {
        // Big clearance: the parried ball must leave the danger zone.
        b.vx = (p.team === TEAM_HOME ? 1 : -1) * 430 + (G.rng() - 0.5) * 200;
        b.vy = (G.rng() - 0.5) * 420;
        p.cool = 0.6;
        playSave();
        G.message = 'SAVE! Penjaga gawang menepis!';
        G.messageTimer = 1.2;
        return null;
      }
    }
  }
  if (speed < 430) {
    let best = null;
    let bestD = Infinity;
    for (const p of G.players) {
      if (p.cool > 0) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      // 39px: wider than the 32px minimum the separation loop keeps between
      // two players, so a ball in a scrum is never untouchable.
      if (d < PLAYER_R + BALL_R + 14 && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      b.owner = best;
      b.lastTouch = best.team;
      b.passTarget = null;
      b.vx = 0;
      b.vy = 0;
    }
  }
  return null;
}
