// The physics: a ball with a height (z) that rises on chips and shots, ground
// friction and air drag, posts it can bounce off, and players who accelerate
// toward a target velocity. Nothing here knows about teams or rules — world.js
// owns those. All units are pixels and seconds.

import { BALL, GOAL, PITCH, PLAYER } from './config.js';

export const POST_TOP = { x: PITCH.x, y: PITCH.y + PITCH.h / 2 - GOAL.mouth / 2 };
export const POST_BOTTOM = { x: PITCH.x, y: PITCH.y + PITCH.h / 2 + GOAL.mouth / 2 };
export const POST_TOP_R = { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 - GOAL.mouth / 2 };
export const POST_BOTTOM_R = { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 + GOAL.mouth / 2 };

/** The centre of each goal mouth, where a shot is aimed. */
export function goalMouthCentre(teamAttackingRight) {
  const x = teamAttackingRight ? PITCH.x + PITCH.w : PITCH.x;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

/** Step a loose ball one fixed step: roll, fly, fall, and bounce off the posts. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.vx *= 1 - BALL.airDrag * dt;
    ball.vy *= 1 - BALL.airDrag * dt;
  } else {
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 4) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  if (ball.z < 0) {
    ball.z = 0;
    if (Math.abs(ball.vz) > 120) {
      ball.vz = -ball.vz * 0.45;
    } else {
      ball.vz = 0;
    }
  }
  bounceOffPost(ball, POST_TOP);
  bounceOffPost(ball, POST_BOTTOM);
  bounceOffPost(ball, POST_TOP_R);
  bounceOffPost(ball, POST_BOTTOM_R);
}

/** A post is a small circle the ball bounces off while it is below the bar. */
export function bounceOffPost(ball, post) {
  if (ball.z > GOAL.barHeight) return;
  const dx = ball.x - post.x;
  const dy = ball.y - post.y;
  const dist = Math.hypot(dx, dy);
  const min = BALL.radius + GOAL.post;
  if (dist === 0 || dist >= min) return;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = post.x + nx * min;
  ball.y = post.y + ny * min;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= 1.7 * dot * nx;
    ball.vy -= 1.7 * dot * ny;
  }
}

/**
 * Accelerate a player toward `target` velocity (pixels per second) with the
 * given accel, then move them, keeping them inside the pitch plus the goal
 * mouths (goalkeepers may step a little behind their line).
 */
export function stepPlayer(player, tx, ty, accel, dt, allowBehindLine = false) {
  const maxSpeed = Math.hypot(tx, ty);
  const wantX = maxSpeed > 0 ? (tx / maxSpeed) * Math.min(maxSpeed, 1000) : 0;
  const wantY = maxSpeed > 0 ? (ty / maxSpeed) * Math.min(maxSpeed, 1000) : 0;
  const dvx = wantX - player.vx;
  const dvy = wantY - player.vy;
  const change = accel * dt;
  const len = Math.hypot(dvx, dvy);
  if (len > change) {
    player.vx += (dvx / len) * change;
    player.vy += (dvy / len) * change;
  } else {
    player.vx = wantX;
    player.vy = wantY;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const margin = allowBehindLine ? GOAL.depth + 6 : 0;
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(player.y - cy) < GOAL.mouth / 2;
  const minX = inMouth ? PITCH.x - margin : PITCH.x + PLAYER.radius * 0.4;
  const maxX = inMouth ? PITCH.x + PITCH.w + margin : PITCH.x + PITCH.w - PLAYER.radius * 0.4;
  player.x = Math.max(minX, Math.min(maxX, player.x));
  player.y = Math.max(PITCH.y + PLAYER.radius * 0.4, Math.min(PITCH.y + PITCH.h - PLAYER.radius * 0.4, player.y));
  if (Math.hypot(player.vx, player.vy) > 12) {
    player.dir = Math.atan2(player.vy, player.vx);
  }
}

/** Distance from a point to the segment between two points. */
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
