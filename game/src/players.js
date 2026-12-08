// Players for Kampung Kickoff: human control of the nearest player,
// teammate support runs, opponent AI (chase, mark, shoot) and goalkeepers.

import { G, PITCH, PLAYER_R, TEAM_HOME, TEAM_AWAY } from './state.js';
import { shootBall, passBall, launchBall } from './ball.js';

const DIFF = {
  easy: { aiSpeed: 0.82, react: 0.55, shootRange: 260, gk: 0.8 },
  normal: { aiSpeed: 1.0, react: 0.35, shootRange: 300, gk: 1.0 },
  hard: { aiSpeed: 1.16, react: 0.2, shootRange: 340, gk: 1.2 },
};

export function diff() {
  return DIFF[G.difficulty] || DIFF.normal;
}

function clampToPitch(p) {
  p.x = Math.max(PITCH.LEFT + PLAYER_R, Math.min(PITCH.RIGHT - PLAYER_R, p.x));
  p.y = Math.max(PITCH.TOP + PLAYER_R, Math.min(PITCH.BOTTOM - PLAYER_R, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const s = Math.min(speed, (d / dt) * 0.9);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.faceX = dx / d;
  p.faceY = dy / d;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
}

function nearestToBall(team, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of G.players) {
    if (p.team !== team || p === exclude || p.role === 'GK') continue;
    const d = Math.hypot(p.x - G.ball.x, p.y - G.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function goalkeeperUpdate(gk, dt) {
  const d = diff();
  // A goalkeeper who holds the ball must distribute it, never camp on it.
  if (G.ball.owner === gk) {
    gk.hold += dt;
    if (gk.hold > 1.0) {
      gk.hold = 0;
      const mates = G.players.filter((m) => m.team === gk.team && m !== gk);
      // Clear upfield to the furthest-forward teammate.
      const dir = gk.team === TEAM_HOME ? 1 : -1;
      let best = mates[0];
      for (const m of mates) if (dir * m.x > dir * best.x) best = m;
      if (best) passBall(gk, best.x, best.y);
      else launchBall(gk, 640, PITCH.CY, 500, 0.5);
    }
    return;
  }
  gk.hold = 0;
  const ownGoalX = gk.team === TEAM_HOME ? PITCH.LEFT + 26 : PITCH.RIGHT - 26;
  const ballComing = G.ball.owner === null && Math.hypot(G.ball.vx, G.ball.vy) > 240
    && ((gk.team === TEAM_HOME && G.ball.vx < 0) || (gk.team === TEAM_AWAY && G.ball.vx > 0));
  let tx = ownGoalX;
  let ty = PITCH.CY + (G.ball.y - PITCH.CY) * 0.6;
  let speed = gk.speed * 0.9 * d.gk;
  if (ballComing && Math.abs(G.ball.x - ownGoalX) < 420) {
    // Dive to the intercept point: where the ball will cross the goal line.
    const t = G.ball.vx !== 0 ? (ownGoalX - G.ball.x) / G.ball.vx : 0;
    const interceptY = G.ball.y + G.ball.vy * Math.max(0, t);
    tx = ownGoalX;
    ty = Math.max(PITCH.TOP + 20, Math.min(PITCH.BOTTOM - 20, interceptY));
    speed = gk.speed * 1.9 * d.gk;
  } else if (G.ball.owner && G.ball.owner.team !== gk.team) {
    const carrier = G.ball.owner;
    if (Math.abs(carrier.x - ownGoalX) < 300) {
      tx = ownGoalX + (gk.team === TEAM_HOME ? 26 : -26);
      ty = carrier.y * 0.5 + PITCH.CY * 0.5;
      speed = gk.speed * 1.2 * d.gk;
    }
  }
  moveToward(gk, tx, ty, speed, dt);
}

function attackerAI(p, dt) {
  const d = diff();
  const goalX = p.team === TEAM_HOME ? PITCH.RIGHT : PITCH.LEFT;
  const goalDist = Math.hypot(goalX - p.x, PITCH.CY - p.y);
  const nearestFoe = nearestToBall(p.team === TEAM_HOME ? TEAM_AWAY : TEAM_HOME, null);
  const pressure = nearestFoe ? Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) : 999;
  p.think -= dt;
  if (p.think <= 0) {
    p.think = d.react;
    if (goalDist < d.shootRange && Math.abs(p.y - PITCH.CY) < 220) {
      shootBall(p);
      return;
    }
    if (pressure < 70 && goalDist > 300 && G.rng() < 0.5) {
      // Pressured and far from goal: pass forward to the most advanced teammate.
      const dir = p.team === TEAM_HOME ? 1 : -1;
      const mates = G.players.filter((m) => m.team === p.team && m !== p);
      let mate = mates[0];
      for (const m of mates) if (dir * m.x > dir * mate.x) mate = m;
      if (mate) passBall(p, mate.x, mate.y);
      return;
    }
  }
  // Dribble toward goal, veering away from the nearest defender.
  let tx = goalX;
  let ty = PITCH.CY;
  if (nearestFoe && Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) < 90) {
    ty = p.y + (p.y < nearestFoe.y ? -110 : 110);
    tx = goalX;
  }
  moveToward(p, tx, ty, p.speed * 0.95 * d.aiSpeed, dt);
}

function defenderAI(p, dt) {
  const d = diff();
  const ballOwner = G.ball.owner;
  const myGoalX = p.team === TEAM_HOME ? PITCH.LEFT : PITCH.RIGHT;
  if (!ballOwner || ballOwner.team === p.team) {
    // Our ball: push up to support, hold a line.
    const push = p.team === TEAM_HOME ? 90 : -90;
    moveToward(p, p.homeX + push, p.homeY + (G.ball.y - PITCH.CY) * 0.25, p.speed * 0.85 * d.aiSpeed, dt);
    return;
  }
  const chaser = nearestToBall(p.team, null);
  if (chaser === p) {
    // Lead the ball: run to where it will be, not where it is.
    // Chasers get a small burst so a dribbling carrier can actually be caught.
    moveToward(p, G.ball.x + G.ball.vx * 0.3, G.ball.y + G.ball.vy * 0.3, p.speed * 1.05 * d.aiSpeed, dt);
  } else {
    // Second defender: goal-side marking position.
    const tx = (G.ball.x + myGoalX) / 2;
    const ty = (G.ball.y + PITCH.CY) / 2;
    moveToward(p, tx, ty, p.speed * 0.8 * d.aiSpeed, dt);
  }
}

function supportAI(p, dt) {
  const d = diff();
  const ballOwner = G.ball.owner;
  if (ballOwner && ballOwner.team === p.team) {
    // Spread out ahead of the ball carrier.
    const dir = p.team === TEAM_HOME ? 1 : -1;
    const tx = Math.max(PITCH.LEFT + 60, Math.min(PITCH.RIGHT - 60, G.ball.x + dir * 190 + (p.num % 2 === 0 ? 70 : -70)));
    const ty = p.num % 2 === 0 ? PITCH.TOP + 150 : PITCH.BOTTOM - 150;
    moveToward(p, tx, ty, p.speed * 0.9 * d.aiSpeed, dt);
  } else if (!ballOwner) {
    // Loose ball: nearest outfield player chases, leading the ball.
    const chaser = nearestToBall(p.team, null);
    if (chaser === p) moveToward(p, G.ball.x + G.ball.vx * 0.3, G.ball.y + G.ball.vy * 0.3, p.speed * d.aiSpeed, dt);
    else moveToward(p, p.homeX, p.homeY, p.speed * 0.7 * d.aiSpeed, dt);
  } else {
    defenderAI(p, dt);
  }
}

// Human control: move the selected player, shoot / pass / sprint.
export function controlPlayer(input, dt) {
  const p = G.players[G.selected];
  if (!p || p.team !== TEAM_HOME) return;
  const mv = input.moveVector();
  const sprinting = input.down('shift') && p.stamina > 5;
  // Dribbling is slower than running free: the ball has to be kept close.
  const dribble = G.ball.owner === p ? 0.88 : 1;
  const speed = p.speed * dribble * (sprinting ? 1.35 : 1);
  p.stamina = Math.max(0, Math.min(100, p.stamina + (sprinting ? -26 : 14) * dt));
  if (mv.x !== 0 || mv.y !== 0) {
    p.faceX = mv.x;
    p.faceY = mv.y;
    p.vx = mv.x * speed;
    p.vy = mv.y * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  if (G.ball.owner === p) {
    if (input.down(' ')) {
      input.keys.delete(' ');
      shootBall(p);
    } else if (input.down('x') || input.down('z')) {
      input.keys.delete('x');
      input.keys.delete('z');
      passBall(p, input.mouse.x, input.mouse.y);
    }
  }
  const click = input.consumeClick();
  if (click && G.ball.owner === p) {
    const goalX = PITCH.RIGHT;
    const nearGoal = Math.hypot(click.x - goalX, click.y - PITCH.CY) < 150;
    if (nearGoal) shootBall(p);
    else passBall(p, click.x, click.y);
  }
}

// Pick the home outfield player closest to the ball as the controlled one.
export function autoSelect() {
  if (G.ball.owner && G.ball.owner.team === TEAM_HOME) {
    G.selected = G.players.indexOf(G.ball.owner);
    return;
  }
  const best = nearestToBall(TEAM_HOME, null);
  if (best) G.selected = G.players.indexOf(best);
}

export function updatePlayers(input, dt) {
  for (const p of G.players) {
    if (p.cool > 0) p.cool -= dt;
    if (p.kickAnim > 0) p.kickAnim -= dt;
  }
  // Human-controlled player.
  if (G.state === 'playing') controlPlayer(input, dt);
  for (const p of G.players) {
    if (p === G.players[G.selected] && p.team === TEAM_HOME && G.state === 'playing') continue;
    if (p.role === 'GK') {
      goalkeeperUpdate(p, dt);
    } else if (G.ball.owner === p) {
      if (p.team === TEAM_AWAY) attackerAI(p, dt);
      else moveToward(p, PITCH.RIGHT, PITCH.CY, p.speed * 0.9, dt); // home AI carrier dribbles on
    } else {
      supportAI(p, dt);
    }
  }
  // Gentle separation so players never stack on one spot.
  // The ball carrier is never shoved: a defender cannot push him around.
  for (let i = 0; i < G.players.length; i++) {
    for (let j = i + 1; j < G.players.length; j++) {
      const a = G.players[i];
      const b = G.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < PLAYER_R * 2) {
        const push = (PLAYER_R * 2 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        if (G.ball.owner === a) {
          b.x += nx * push * 2;
          b.y += ny * push * 2;
        } else if (G.ball.owner === b) {
          a.x -= nx * push * 2;
          a.y -= ny * push * 2;
        } else {
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }
  if (G.state === 'playing') autoSelect();
}
