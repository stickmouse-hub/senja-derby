// The brains: what every player who is not under the human's control does.
// Teammates make support runs, opponents press the carrier, goalkeepers hold
// their line and dive at shots, and an AI carrier dribbles, passes when
// pressed and shoots when the lane opens. Decisions refresh on a short think
// timer, so the game reads as eleven minds, not one script.

import { BALL, FORMATION, GOAL, PITCH, PLAYER, TEAMS } from './config.js';
import { distanceToSegment, goalMouthCentre } from './physics.js';
import { pickWeighted } from './random.js';

const THINK_EVERY = 0.12;

/** The formation anchor for a player, shifted toward the ball. */
export function formationSpot(world, player) {
  const team = TEAMS[player.team];
  const spot = FORMATION[player.indexInTeam];
  const dir = team.attackDir;
  const px = PITCH.x + PITCH.w / 2;
  const py = PITCH.y + PITCH.h / 2;
  // x is measured from the team's own goal line, so flip for the away team.
  const fx = spot.x * dir > 0 ? spot.x : 1 - spot.x;
  const anchorX = PITCH.x + fx * PITCH.w;
  const anchorY = PITCH.y + spot.y * PITCH.h;
  // The whole shape leans toward the ball: forwards push up, defenders hold.
  const lean = player.role === 'FW' ? 0.42 : player.role === 'MF' ? 0.3 : 0.18;
  return {
    x: anchorX + (world.ball.x - px) * lean * 0.55,
    y: anchorY + (world.ball.y - py) * lean * 0.5,
  };
}

function clampToPitch(x, y) {
  return {
    x: Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, x)),
    y: Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, y)),
  };
}

function nearestOpponent(world, player, maxDist = Infinity) {
  let best = null;
  let bestDist = maxDist;
  for (const other of world.players) {
    if (other.team === player.team || other === player) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}

function nearestTeammate(world, player, exclude = null) {
  let best = null;
  let bestDist = Infinity;
  for (const other of world.players) {
    if (other.team !== player.team || other === player || other === exclude) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}

/** Is the straight line from `from` to `to` free of opponents? */
export function openLane(world, from, to, team) {
  for (const other of world.players) {
    if (other.team === team) continue;
    if (distanceToSegment(other.x, other.y, from.x, from.y, to.x, to.y) < 26) return false;
  }
  return true;
}

/** The best teammate to pass to: open, advanced, and in the wanted direction. */
export function bestPassReceiver(world, carrier, wantX = 0, wantY = 0) {
  const team = TEAMS[carrier.team];
  const mates = world.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK');
  if (mates.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    const dirScore = dist > 0 ? (dx * wantX + dy * wantY) / dist : 0;
    const advance = (mate.x - carrier.x) * team.attackDir;
    const openness = nearestOpponent(world, mate, 120) ? 0 : 1;
    const score = dirScore * 90 + advance * 0.35 + openness * 70 - dist * 0.12 + world.rng() * 25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Where to aim a pass so the receiver runs onto it. */
export function passLeadPoint(world, receiver) {
  const travel = Math.hypot(receiver.x - world.ball.x, receiver.y - world.ball.y) / BALL.passSpeed;
  return {
    x: receiver.x + receiver.vx * travel * 0.8,
    y: receiver.y + receiver.vy * travel * 0.8,
  };
}

/** Aim a shot: the far corner, with a little human-style error. */
export function shootAim(world, shooter) {
  const team = TEAMS[shooter.team];
  const mouth = goalMouthCentre(team.attackDir === 1);
  const dist = Math.hypot(mouth.x - shooter.x, mouth.y - shooter.y);
  const corner = mouth.y + (world.rng() < 0.5 ? -1 : 1) * (GOAL.mouth / 2 - 22);
  const aimY = corner + (world.rng() - 0.5) * 36;
  const power = Math.max(0.45, Math.min(1, dist / 520 + 0.35));
  const lift = 120 + world.rng() * 320 * power;
  return { x: mouth.x, y: aimY, power, lift };
}

function goalkeeperSpot(world, keeper) {
  const team = TEAMS[keeper.team];
  const ownX = team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w;
  const lineX = ownX + (team.attackDir === 1 ? 16 : -16);
  const cy = PITCH.y + PITCH.h / 2;
  // Stand on the line between the ball and the goal's centre, shading toward the ball.
  const t = Math.max(0, Math.min(1, (world.ball.y - cy) / (PITCH.h / 2)));
  const y = cy + t * 62;
  return { x: lineX, y };
}

/** What one AI player wants to do this step: sets tx/ty (target point) and sprint. */
export function decide(world, player, dt) {
  player.think -= dt;
  if (player.think > 0) return;
  player.think = THINK_EVERY;
  const rng = world.rng;
  const ball = world.ball;
  const myTeamHasBall = ball.owner !== -1 && world.players[ball.owner].team === player.team;
  const iAmCarrier = ball.owner !== -1 && world.players[ball.owner] === player;
  const team = TEAMS[player.team];
  const ownGoalX = team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w;

  if (player.role === 'GK') {
    // A goalkeeper with the ball distributes it: pick the most open teammate,
    // or hoof it long toward the forwards when nobody is free.
    if (iAmCarrier) {
      const receiver = bestPassReceiver(world, player, team.attackDir, 0);
      if (receiver) {
        player.wantPass = receiver;
      } else {
        const mates = world.players.filter((p) => p.team === player.team && p.role === 'FW');
        const target = mates.length > 0 ? { x: mates[0].x, y: mates[0].y } : { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
        player.wantPassPoint = target;
      }
      player.tx = player.x;
      player.ty = player.y;
      return;
    }
    // A loose ball in my box is mine to claim.
    if (ball.owner === -1 && ball.z < 20 && Math.abs(ball.x - ownGoalX) < 190 && Math.abs(ball.y - (PITCH.y + PITCH.h / 2)) < 150) {
      const target = clampToPitch(ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15);
      player.tx = target.x;
      player.ty = target.y;
      player.sprint = true;
      return;
    }
    // A shot flying at my goal: dive to cut it off on the line.
    if (ball.owner === -1 && ball.z < GOAL.barHeight) {
      const headingToGoal = team.attackDir === 1 ? ball.vx < -120 : ball.vx > 120;
      const nearLine = Math.abs(ball.x - ownGoalX) < 430;
      if (headingToGoal && nearLine) {
        const t = (ownGoalX - ball.x) / (ball.vx || 1);
        const crossY = ball.y + ball.vy * Math.max(0, t);
        player.tx = ownGoalX + (team.attackDir === 1 ? 10 : -10);
        player.ty = Math.max(PITCH.y + PITCH.h / 2 - GOAL.mouth / 2, Math.min(PITCH.y + PITCH.h / 2 + GOAL.mouth / 2, crossY));
        player.sprint = true;
        player.dive = true;
        return;
      }
    }
    player.dive = false;
    const spot = goalkeeperSpot(world, player);
    player.tx = spot.x;
    player.ty = spot.y;
    player.sprint = false;
    return;
  }

  if (iAmCarrier) {
    const mouth = goalMouthCentre(team.attackDir === 1);
    const distGoal = Math.hypot(mouth.x - player.x, mouth.y - player.y);
    const presser = nearestOpponent(world, player, 90);
    const pressDist = presser ? Math.hypot(presser.x - player.x, presser.y - player.y) : Infinity;
    // Shoot when close with a lane — or take the chance anyway when the
    // keeper is the only thing in the way; a saved shot is still a chance.
    if (distGoal < 350 && (openLane(world, player, mouth, player.team) || rng() < 0.4)) {
      if (rng() < 0.5 || distGoal < 200) {
        player.wantShoot = true;
        player.shootAim = shootAim(world, player);
        player.tx = player.x;
        player.ty = player.y;
        return;
      }
    }
    // Pressed hard, or a teammate is standing free upfield: move the ball on.
    if ((pressDist < 55 && rng() < 0.8) || rng() < 0.08) {
      const receiver = bestPassReceiver(world, player, team.attackDir, 0);
      if (receiver) {
        player.wantPass = receiver;
        player.tx = player.x;
        player.ty = player.y;
        return;
      }
    }
    // Dribble at the goal, steering around the nearest defender.
    const foe = nearestOpponent(world, player, 130);
    let ax = mouth.x - player.x;
    let ay = mouth.y - player.y;
    const alen = Math.hypot(ax, ay) || 1;
    ax /= alen;
    ay /= alen;
    if (foe) {
      const fx = player.x - foe.x;
      const fy = player.y - foe.y;
      const flen = Math.hypot(fx, fy) || 1;
      const push = Math.max(0, 1 - Math.hypot(foe.x - player.x, foe.y - player.y) / 130);
      ax += (fx / flen) * push * 0.9;
      ay += (fy / flen) * push * 0.9;
    }
    const target = clampToPitch(player.x + ax * 70, player.y + ay * 70);
    player.tx = target.x;
    player.ty = target.y;
    player.sprint = distGoal > 260 && rng() < 0.6;
    return;
  }

  if (myTeamHasBall) {
    // Support run: hold the shape, lean toward the ball, stay open.
    const spot = formationSpot(world, player);
    const mate = nearestTeammate(world, player);
    let x = spot.x;
    let y = spot.y;
    if (mate && Math.hypot(mate.x - x, mate.y - y) < 80) {
      const dx = x - mate.x;
      const dy = y - mate.y;
      const len = Math.hypot(dx, dy) || 1;
      x = mate.x + (dx / len) * 90;
      y = mate.y + (dy / len) * 90;
    }
    const target = clampToPitch(x, y);
    player.tx = target.x;
    player.ty = target.y;
    player.sprint = false;
    return;
  }

  if (ball.owner === -1) {
    // Loose ball: the closest outfielders chase it, the rest hold shape.
    const d = Math.hypot(ball.x - player.x, ball.y - player.y);
    const mates = world.players.filter((p) => p.team === player.team && p.role !== 'GK');
    const closest = mates.reduce((a, b) => (Math.hypot(ball.x - a.x, ball.y - a.y) < Math.hypot(ball.x - b.x, ball.y - b.y) ? a : b));
    if (closest === player && d < 420) {
      const target = clampToPitch(ball.x + ball.vx * 0.18, ball.y + ball.vy * 0.18);
      player.tx = target.x;
      player.ty = target.y;
      player.sprint = d > 90;
      return;
    }
    const spot = formationSpot(world, player);
    const target = clampToPitch(spot.x, spot.y);
    player.tx = target.x;
    player.ty = target.y;
    player.sprint = false;
    return;
  }

  // Defending: the nearest presses, the next contains goal-side, the rest drop.
  const carrier = world.players[ball.owner];
  const mates = world.players.filter((p) => p.team === player.team && p.role !== 'GK');
  const sorted = [...mates].sort((a, b) => Math.hypot(ball.x - a.x, ball.y - a.y) - Math.hypot(ball.x - b.x, ball.y - b.y));
  const rank = sorted.indexOf(player);
  if (rank === 0) {
    const lead = 0.12;
    const target = clampToPitch(carrier.x + carrier.vx * lead, carrier.y + carrier.vy * lead);
    player.tx = target.x;
    player.ty = target.y;
    player.sprint = true;
    // A close presser lunges for the ball, but not on every single think.
    if (Math.hypot(carrier.x - player.x, carrier.y - player.y) < PLAYER.tackleRange + 4 && player.tackleCd <= 0 && world.rng() < 0.7) {
      player.wantTackle = true;
    }
  } else if (rank === 1) {
    const midX = (carrier.x + ownGoalX) / 2;
    const midY = (carrier.y + (PITCH.y + PITCH.h / 2)) / 2;
    const target = clampToPitch(midX, midY);
    player.tx = target.x;
    player.ty = target.y;
    player.sprint = false;
  } else {
    const spot = formationSpot(world, player);
    const target = clampToPitch(spot.x, spot.y);
    player.tx = target.x;
    player.ty = target.y;
    player.sprint = false;
  }
}

/** Pick a weighted random teammate for a hopeful long ball (used at kickoff). */
export function pickKickoffReceiver(world, carrier) {
  const mates = world.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK');
  return pickWeighted(world.rng, mates, (m) => (m.role === 'FW' ? 3 : m.role === 'MF' ? 2 : 1));
}
