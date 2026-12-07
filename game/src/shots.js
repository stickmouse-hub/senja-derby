// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the same AI that plays the game (control null means every player is
// AI-driven), so the frame is what a real match looks like and the same seed
// always gives the same frame.

import { PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL, resetMatch, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 16;
const GOAL_LIMIT_SECONDS = 100;
const END_LIMIT_SECONDS = 260;
const SAMPLE = STEP;

/** Step the world with no human input until `done(state)` or the time runs out. */
function simulate(world, seconds, done) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, SAMPLE, null);
    if (done && done(events)) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it, plus
 * whether the renderer should throw confetti (a goal has just been scored).
 */
export function stageShot(name, world) {
  resetMatch(world, 0);

  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    // Title: the kickoff shape, untouched, behind the title card.
    return { screen: SCREEN_TITLE, celebrate: false };
  }

  if (name === 'play') {
    simulate(world, PLAY_SECONDS, null);
    // Land on open play, not on a set piece or a celebration.
    let guard = 0;
    while (world.phase !== 'play' && guard < 600) {
      stepWorld(world, SAMPLE, null);
      guard += 1;
    }
    return { screen: SCREEN_PLAY, celebrate: false };
  }

  if (name === 'goal') {
    let scored = false;
    simulate(world, GOAL_LIMIT_SECONDS, (events) => {
      if (events & EVENT_GOAL) {
        scored = true;
        return true;
      }
      return false;
    });
    if (!scored) {
      // No goal came in open play: set up a tap-in and let it cross the line.
      const cy = PITCH.y + PITCH.h / 2;
      world.phase = 'play';
      world.ball.owner = -1;
      world.ball.x = PITCH.x + PITCH.w - 150;
      world.ball.y = cy + 12;
      world.ball.z = 0;
      world.ball.vx = 760;
      world.ball.vy = -30;
      world.ball.vz = 0;
      world.ball.lastTouch = 0;
      simulate(world, 3, (events) => (events & EVENT_GOAL) !== 0);
    }
    simulate(world, 1.0, null);
    return { screen: SCREEN_PLAY, celebrate: true };
  }

  // end: play the whole match out, golden goal included.
  simulate(world, END_LIMIT_SECONDS, (events) => (events & EVENT_FULLTIME) !== 0);
  if (world.phase !== 'fulltime') {
    world.phase = 'fulltime';
    world.winner = world.score[0] === world.score[1] ? null : world.score[0] > world.score[1] ? 0 : 1;
  }
  return { screen: SCREEN_OVER, celebrate: false };
}
