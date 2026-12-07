// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and full time. Behind the title the two teams play each other on
// their own, so the pitch is alive before the first whistle.
//
// Space does double duty: a quick tap passes (or lunges for a tackle when the
// other team has the ball), holding it charges a shot that fires on release.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BALL, BEST_KEY, GOAL, PITCH, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_FULLTIME,
  EVENT_GOAL,
  EVENT_KICK,
  EVENT_SAVE,
  EVENT_TACKLE,
  EVENT_WHISTLE,
  createWorld,
  resetMatch,
  stepWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** A Space press shorter than this is a pass; longer is a charged shot. */
const TAP_SECONDS = 0.18;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function readWins() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveWins(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the win count then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (scene.celebrate) renderer.celebrate();
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, { wins: readWins(), charge: null }, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let wins = readWins();
  let accumulator = 0;
  let last = performance.now();
  let pendingSpace = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    resetMatch(world, 0);
    screen = SCREEN_PLAY;
    announce('Bermain. Senja menyerang ke kanan. Spasi untuk oper, tahan untuk tembak.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.winner === 0) {
      wins += 1;
      saveWins(wins);
    }
    const text = world.winner === null ? `Seri ${world.score[0]}-${world.score[1]}.` : `${world.winner === 0 ? 'Senja' : 'Ombak'} menang ${world.score[0]}-${world.score[1]}.`;
    announce(`Pertandingan selesai. ${text}`);
  }

  /** Where a shot is aimed: the far corner, picked with the movement keys. */
  function aimY(move) {
    const cy = PITCH.y + PITCH.h / 2;
    return cy + move.y * (GOAL.mouth / 2 - 24);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      audio.cheer(true);
      audio.horn();
      renderer.celebrate();
      announce(`Gol! ${world.score[0]}-${world.score[1]}.`);
    }
    if (events & EVENT_WHISTLE) audio.whistle(Boolean(events & EVENT_FULLTIME));
    if (events & EVENT_KICK) audio.kick(0.5);
    if (events & EVENT_TACKLE) audio.tackle();
    if (events & EVENT_SAVE) audio.cheer(false);
    if (events & EVENT_FULLTIME) endGame();
  }

  function buildControl(actions) {
    const move = input.move();
    const control = {
      mx: move.x,
      my: move.y,
      sprint: input.sprint(),
      pass: false,
      shootPower: null,
      shootAimY: null,
      tackle: false,
      clickPass: null,
      switch: false,
    };
    if (actions & ACTION_SWITCH) control.switch = true;
    if (actions & ACTION_SHOOT) {
      control.shootPower = 0.65;
      control.shootAimY = aimY(move);
    }
    if (actions & ACTION_PASS) pendingSpace = true;
    const release = input.takeSpaceRelease();
    if (release !== null && pendingSpace) {
      pendingSpace = false;
      if (release < TAP_SECONDS) control.pass = true;
      else {
        control.shootPower = Math.min(1, release / BALL.chargeTime);
        control.shootAimY = aimY(move);
      }
    }
    if (pendingSpace && input.spaceDown() && input.spaceHoldSeconds() >= BALL.chargeTime) {
      pendingSpace = false;
      control.shootPower = 1;
      control.shootAimY = aimY(move);
    }
    const click = input.takeClick();
    if (click) control.clickPass = click;
    return control;
  }

  function chargeView() {
    if (!pendingSpace || !input.spaceDown()) return null;
    const held = input.spaceHoldSeconds();
    return held < TAP_SECONDS ? null : Math.min(1, held / BALL.chargeTime);
  }

  // One-shot presses are taken once per frame, here, and handed to both the
  // screen handler and the control builder, so nothing is lost or doubled.
  function handleActions(actions) {
    // Space starts and resumes too: the title says so, so it must be true.
    const confirm = actions & (ACTION_CONFIRM | ACTION_PASS);
    if (confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (confirm && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut.');
    }
    audio.setMuted(input.isMuted());
  }

  function step(control) {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the two teams play each other behind the title.
      stepWorld(world, STEP, null);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = stepWorld(world, STEP, control);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      // One control per frame: the one-shot presses (pass, shoot, switch, a
      // click) fire on the first step only, never on catch-up steps.
      const control = screen === SCREEN_PLAY ? buildControl(actions) : null;
      const steady = control ? { ...control, pass: false, shootPower: null, shootAimY: null, switch: false, clickPass: null, tackle: false } : null;
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? control : steady);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, { wins, charge: chargeView() }, STEP);
  }

  // R restarts from the full-time screen; Space and click start from title and full time.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && screen === SCREEN_OVER && !event.repeat) startGame();
  });

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  // A handle for playtests and the hosted build's debugging: the live world
  // and the current screen, read-only from the outside.
  window.__senja = { world, get screen() { return screen; } };

  announce('Senja Derby. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
