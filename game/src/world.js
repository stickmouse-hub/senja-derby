// The match itself: kickoff, goals, throw-ins, corners, goal kicks, the clock,
// golden goal, stamina, and who controls whom. Physics lives in physics.js
// and decisions in ai.js; this file is the rules and the state machine.
//
// Phases: kickoff (a beat before play) -> play -> goal / throwin / goalkick
// (short pauses) -> kickoff again, and finally fulltime. The clock only runs
// in play. A draw at 0:00 becomes golden goal: the next goal ends the match.

import { BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { bestPassReceiver, decide, passLeadPoint, pickKickoffReceiver, shootAim } from './ai.js';
import { goalMouthCentre, stepBall, stepPlayer } from './physics.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_OUT = 4;
export const EVENT_KICK = 8;
export const EVENT_TACKLE = 16;
export const EVENT_SAVE = 32;
export const EVENT_WHISTLE = 64;

const KICKOFF_PAUSE = 0.9;
const SET_PIECE_PAUSE = 0.85;
const GOAL_PAUSE = 2.6;

function makePlayer(team, indexInTeam) {
  return {
    team,
    indexInTeam,
    role: FORMATION[indexInTeam].role,
    num: team * 5 + indexInTeam + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    dir: team === 0 ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprint: false,
    dive: false,
    kickCd: 0,
    tackleCd: 0,
    think: 0,
    tx: 0,
    ty: 0,
    wantPass: null,
    wantPassPoint: null,
    wantShoot: null,
    wantTackle: false,
  };
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < 5; i += 1) players.push(makePlayer(team, i));
  }
  const world = {
    rng: random,
    players,
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: -1, lastTouch: 0 },
    phase: 'kickoff',
    phaseTimer: KICKOFF_PAUSE,
    clock: MATCH_SECONDS,
    score: [0, 0],
    goldenGoal: false,
    goldenGoalTime: 0,
    kickoffTeam: 0,
    controlled: 4,
    message: '',
    messageTimer: 0,
    crowdExcite: 0.25,
    winner: null,
    goalTeam: null,
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0] },
    time: 0,
  };
  resetPositions(world, 0);
  return world;
}

/** Start a brand-new match: score, clock, stats and positions all reset. */
export function resetMatch(world, kickoffTeam = 0) {
  world.score = [0, 0];
  world.clock = MATCH_SECONDS;
  world.goldenGoal = false;
  world.goldenGoalTime = 0;
  world.winner = null;
  world.goalTeam = null;
  world.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0] };
  world.time = 0;
  world.crowdExcite = 0.25;
  world.message = '';
  world.messageTimer = 0;
  resetPositions(world, kickoffTeam);
  world.phase = 'kickoff';
  world.phaseTimer = KICKOFF_PAUSE;
  say(world, kickoffTeam === 0 ? 'Kick-off — Senja memulai' : 'Kick-off — Ombak memulai', 1.2);
}

/** Put everyone on their formation spots; the kickoff team's forward takes the ball. */
export function resetPositions(world, kickoffTeam) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  world.kickoffTeam = kickoffTeam;
  for (const p of world.players) {
    const team = TEAMS[p.team];
    const spot = FORMATION[p.indexInTeam];
    const fx = team.attackDir === 1 ? spot.x : 1 - spot.x;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + spot.y * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.dir = team.attackDir === 1 ? 0 : Math.PI;
    p.kickCd = 0;
    p.tackleCd = 0;
    p.wantPass = null;
    p.wantPassPoint = null;
    p.wantShoot = null;
    p.wantTackle = false;
    p.tx = p.x;
    p.ty = p.y;
    p.stamina = PLAYER.staminaMax;
  }
  // Kickoff shape: the forward stands on the ball, the midfielder just behind.
  const fw = world.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  const mf = world.players.find((p) => p.team === kickoffTeam && p.role === 'MF');
  fw.x = cx;
  fw.y = cy;
  mf.x = cx - TEAMS[kickoffTeam].attackDir * 46;
  mf.y = cy + 30;
  // The other team stays outside the centre circle, as the laws require —
  // otherwise their midfielder would stand on the ball at the whistle.
  for (const p of world.players) {
    if (p.team === kickoffTeam) continue;
    const dx = p.x - cx;
    const dy = p.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 110 && dist > 0) {
      p.x = cx + (dx / dist) * 110;
      p.y = cy + (dy / dist) * 110;
    }
  }
  world.ball.x = cx;
  world.ball.y = cy;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = world.players.indexOf(fw);
  world.ball.lastTouch = kickoffTeam;
  world.controlled = world.players.indexOf(mf);
  world.goalTeam = null;
}

function say(world, text, seconds = 1.6) {
  world.message = text;
  world.messageTimer = seconds;
}

function startKickoff(world, team) {
  resetPositions(world, team);
  world.phase = 'kickoff';
  world.phaseTimer = KICKOFF_PAUSE;
  say(world, team === 0 ? 'Kick-off — Senja memulai' : 'Kick-off — Ombak memulai', 1.2);
}

function endMatch(world) {
  world.phase = 'fulltime';
  world.phaseTimer = 0;
  world.winner = world.score[0] === world.score[1] ? null : world.score[0] > world.score[1] ? 0 : 1;
  const text = world.winner === null ? 'Seri!' : `${TEAMS[world.winner].name} menang!`;
  say(world, `Peluit panjang — ${text}`, 3);
}

function scoreGoal(world, team) {
  world.score[team] += 1;
  world.goalTeam = team;
  world.phase = 'goal';
  world.phaseTimer = GOAL_PAUSE;
  world.crowdExcite = 1;
  world.ball.owner = -1;
  say(world, `GOOOL! ${TEAMS[team].name}!`, GOAL_PAUSE);
  if (world.goldenGoal) {
    endMatch(world);
    return EVENT_GOAL | EVENT_FULLTIME | EVENT_WHISTLE;
  }
  return EVENT_GOAL | EVENT_WHISTLE;
}

function placeDeadBall(world, kind, x, y, team, message) {
  world.ball.x = x;
  world.ball.y = y;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  const taker = world.players
    .filter((p) => p.team === team && (kind === 'goalkick' ? p.role === 'GK' : p.role !== 'GK'))
    .reduce((a, b) => (Math.hypot(x - a.x, y - a.y) < Math.hypot(x - b.x, y - b.y) ? a : b));
  if (kind !== 'goalkick') {
    taker.x = x + (team === 0 ? -20 : 20) * (x > PITCH.x + PITCH.w / 2 ? -1 : 1);
    taker.y = y;
    taker.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, taker.x));
    taker.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, taker.y));
  }
  world.ball.owner = world.players.indexOf(taker);
  world.ball.lastTouch = team;
  world.phase = kind === 'goalkick' ? 'goalkick' : 'throwin';
  world.phaseTimer = SET_PIECE_PAUSE;
  if (team === 0) world.controlled = world.players.indexOf(taker);
  say(world, message, SET_PIECE_PAUSE + 0.4);
}

function handleOutOfBounds(world) {
  const ball = world.ball;
  const cy = PITCH.y + PITCH.h / 2;
  const events = EVENT_OUT | EVENT_WHISTLE;
  if (ball.y < PITCH.y - 2 || ball.y > PITCH.y + PITCH.h + 2) {
    // Touchline: throw-in for the team that did not touch it last.
    const team = 1 - ball.lastTouch;
    const y = ball.y < PITCH.y ? PITCH.y + 4 : PITCH.y + PITCH.h - 4;
    const x = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.w - 30, ball.x));
    placeDeadBall(world, 'throwin', x, y, team, `Lemparan ke dalam — ${TEAMS[team].name}`);
    return events;
  }
  if (ball.x < PITCH.x - 2) {
    const defending = 0;
    const attacking = 1;
    if (Math.abs(ball.y - cy) < GOAL.mouth / 2 - 4 && ball.z < GOAL.barHeight) {
      return scoreGoal(world, attacking);
    }
    if (ball.lastTouch === attacking) {
      placeDeadBall(world, 'goalkick', PITCH.x + 130, cy + 60, defending, `Tendangan gawang — ${TEAMS[defending].name}`);
    } else {
      placeDeadBall(world, 'throwin', PITCH.x + 6, ball.y < cy ? PITCH.y + 6 : PITCH.y + PITCH.h - 6, attacking, `Tendangan sudut — ${TEAMS[attacking].name}`);
    }
    return events;
  }
  if (ball.x > PITCH.x + PITCH.w + 2) {
    const defending = 1;
    const attacking = 0;
    if (Math.abs(ball.y - cy) < GOAL.mouth / 2 - 4 && ball.z < GOAL.barHeight) {
      return scoreGoal(world, attacking);
    }
    if (ball.lastTouch === attacking) {
      placeDeadBall(world, 'goalkick', PITCH.x + PITCH.w - 130, cy - 60, defending, `Tendangan gawang — ${TEAMS[defending].name}`);
    } else {
      placeDeadBall(world, 'throwin', PITCH.x + PITCH.w - 6, ball.y < cy ? PITCH.y + 6 : PITCH.y + PITCH.h - 6, attacking, `Tendangan sudut — ${TEAMS[attacking].name}`);
    }
    return events;
  }
  return EVENT_NONE;
}

function kickBall(world, player, tx, ty, speed, lift) {
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / len) * speed;
  world.ball.vy = (dy / len) * speed;
  world.ball.vz = lift;
  world.ball.owner = -1;
  world.ball.lastTouch = player.team;
  player.kickCd = PLAYER.pickupDelay;
  player.dir = Math.atan2(dy, dx);
}

export function doPass(world, carrier, receiver, targetPoint) {
  const from = { x: world.ball.x, y: world.ball.y };
  let tx;
  let ty;
  if (targetPoint) {
    tx = targetPoint.x;
    ty = targetPoint.y;
  } else if (receiver) {
    const lead = passLeadPoint(world, receiver);
    tx = lead.x;
    ty = lead.y;
  } else {
    return false;
  }
  const dist = Math.hypot(tx - from.x, ty - from.y);
  const speed = BALL.passSpeed * (dist > 320 ? 1.18 : 1);
  const lift = dist > 320 ? 130 : 30;
  kickBall(world, carrier, tx, ty, speed, lift);
  world.stats.passes[carrier.team] += 1;
  if (receiver && carrier.team === 0) world.controlled = world.players.indexOf(receiver);
  return true;
}

export function doShoot(world, shooter, power, aimY) {
  const team = TEAMS[shooter.team];
  const mouth = goalMouthCentre(team.attackDir === 1);
  const tired = 0.7 + 0.3 * (shooter.stamina / PLAYER.staminaMax);
  const speed = BALL.shootMin + (BALL.shootMax - BALL.shootMin) * power * tired;
  const lift = 140 + 320 * power;
  const y = aimY === undefined || aimY === null ? mouth.y : aimY;
  kickBall(world, shooter, mouth.x, y, speed, lift);
  world.stats.shots[shooter.team] += 1;
  return true;
}

export function doTackle(world, player) {
  const ball = world.ball;
  if (ball.owner === -1) return false;
  const carrier = world.players[ball.owner];
  if (carrier.team === player.team) return false;
  const dist = Math.hypot(carrier.x - player.x, carrier.y - player.y);
  if (dist > PLAYER.tackleRange + 6 || player.tackleCd > 0) return false;
  player.tackleCd = PLAYER.tackleCooldown;
  const dx = carrier.x - player.x;
  const dy = carrier.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  // Lunge through the carrier: the ball spills loose ahead of the tackle.
  player.vx = (dx / len) * 420;
  player.vy = (dy / len) * 420;
  if (world.rng() < 0.55) {
    const angle = Math.atan2(dy, dx) + (world.rng() - 0.5) * 0.9;
    ball.vx = Math.cos(angle) * 380;
    ball.vy = Math.sin(angle) * 380;
    ball.vz = 40;
    ball.owner = -1;
    ball.lastTouch = player.team;
    player.kickCd = PLAYER.pickupDelay;
    // The tackled carrier stumbles and cannot snatch it straight back.
    carrier.kickCd = PLAYER.pickupDelay;
    world.stats.tackles[player.team] += 1;
    return true;
  }
  return false;
}

/** The player under the human's control (team 0, Senja). */
export function controlledPlayer(world) {
  return world.players[world.controlled];
}

function movePlayerToward(world, player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) {
    stepPlayer(player, 0, 0, PLAYER.accel, dt, player.role === 'GK');
    return;
  }
  const vx = (dx / dist) * speed;
  const vy = (dy / dist) * speed;
  stepPlayer(player, vx, vy, PLAYER.accel, dt, player.role === 'GK');
}

function updateStamina(player, sprinting, moving, dt) {
  if (sprinting && moving) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
}

function speedFor(player, sprinting) {
  if (!sprinting || player.stamina <= 0) return PLAYER.speed;
  const tired = 0.78 + 0.22 * (player.stamina / PLAYER.staminaMax);
  return PLAYER.sprintSpeed * tired;
}

/** Separate players who overlap, so nobody stands inside a teammate. */
function separatePlayers(world) {
  const ps = world.players;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/**
 * Advance the match one fixed step. `control` steers the human's player and is
 * null for a fully automatic game (screenshot staging); it carries:
 * { mx, my, sprint, pass, shootPower, shootAimY, tackle, clickPass, switch }.
 */
export function stepWorld(world, dt, control) {
  let events = EVENT_NONE;
  world.time += dt;
  if (world.messageTimer > 0) {
    world.messageTimer -= dt;
    if (world.messageTimer <= 0) world.message = '';
  }
  world.crowdExcite = Math.max(0.2, world.crowdExcite - dt * 0.12);

  if (world.phase === 'fulltime') return events;

  if (world.phase !== 'play') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.phase === 'goal') startKickoff(world, 1 - world.goalTeam);
      else world.phase = 'play';
    }
    return events;
  }

  // The clock runs only while the ball is in play.
  world.clock -= dt;
  if (world.goldenGoal) {
    world.goldenGoalTime += dt;
    // Golden goal cannot run forever: after 90 goalless seconds it is a draw.
    if (world.goldenGoalTime > 90) {
      endMatch(world);
      return events | EVENT_FULLTIME | EVENT_WHISTLE;
    }
  }
  if (world.clock <= 0) {
    world.clock = 0;
    if (world.score[0] === world.score[1] && !world.goldenGoal) {
      world.goldenGoal = true;
      say(world, 'GOL EMAS — gol berikutnya menang!', 2.5);
      events |= EVENT_WHISTLE;
    } else if (world.score[0] !== world.score[1]) {
      endMatch(world);
      return events | EVENT_FULLTIME | EVENT_WHISTLE;
    }
  }

  const controlled = controlledPlayer(world);
  const carrier = world.ball.owner === -1 ? null : world.players[world.ball.owner];

  // --- Human control -------------------------------------------------------
  if (control) {
    const moving = Math.hypot(control.mx, control.my) > 0;
    const sprinting = control.sprint && controlled.stamina > 0;
    updateStamina(controlled, sprinting, moving, dt);
    const speed = speedFor(controlled, sprinting);
    movePlayerToward(world, controlled, controlled.x + control.mx * 40, controlled.y + control.my * 40, moving ? speed : 0, dt);
    if (control.switch) {
      const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
      const next = mates.reduce((a, b) => (Math.hypot(world.ball.x - a.x, world.ball.y - a.y) < Math.hypot(world.ball.x - b.x, world.ball.y - b.y) ? a : b));
      world.controlled = world.players.indexOf(next);
    }
    if (control.clickPass) {
      if (carrier === controlled) {
        if (doPass(world, controlled, null, control.clickPass)) events |= EVENT_KICK;
      } else {
        const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
        const next = mates.reduce((a, b) => (Math.hypot(control.clickPass.x - a.x, control.clickPass.y - a.y) < Math.hypot(control.clickPass.x - b.x, control.clickPass.y - b.y) ? a : b));
        world.controlled = world.players.indexOf(next);
      }
    }
    if (control.pass && carrier === controlled) {
      const receiver = bestPassReceiver(world, controlled, control.mx, control.my);
      if (receiver && doPass(world, controlled, receiver, null)) events |= EVENT_KICK;
    }
    if (control.pass && carrier !== controlled && carrier) {
      if (doTackle(world, controlled)) events |= EVENT_TACKLE;
    }
    if (control.shootPower !== null && control.shootPower !== undefined && carrier === controlled) {
      if (doShoot(world, controlled, control.shootPower, control.shootAimY)) events |= EVENT_KICK;
    }
    if (control.tackle && carrier !== controlled) {
      if (doTackle(world, controlled)) events |= EVENT_TACKLE;
    }
  }

  // --- Everyone else thinks and moves --------------------------------------
  // Players act in a freshly shuffled order each step: a fixed order would
  // hand one team a systematic first move (its pressers tackling before the
  // other team's carrier can pass, and never the reverse).
  const order = [...world.players];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(world.rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const p of order) {
    if (control && p === controlled) continue;
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    decide(world, p, dt);
    const moving = Math.hypot(p.tx - p.x, p.ty - p.y) > 6;
    updateStamina(p, p.sprint, moving, dt);
    const pace = p.dive ? 380 : speedFor(p, p.sprint);
    movePlayerToward(world, p, p.tx, p.ty, moving ? pace : 0, dt);
    if (p.wantPass) {
      const receiver = p.wantPass;
      p.wantPass = null;
      if (world.ball.owner !== -1 && world.players[world.ball.owner] === p) {
        if (doPass(world, p, receiver, null)) events |= EVENT_KICK;
      }
    }
    if (p.wantPassPoint) {
      const point = p.wantPassPoint;
      p.wantPassPoint = null;
      if (world.ball.owner !== -1 && world.players[world.ball.owner] === p) {
        if (doPass(world, p, null, point)) events |= EVENT_KICK;
      }
    }
    if (p.wantShoot) {
      const aim = p.shootAim || shootAim(world, p);
      p.wantShoot = null;
      p.shootAim = null;
      if (world.ball.owner !== -1 && world.players[world.ball.owner] === p) {
        if (doShoot(world, p, aim.power, aim.y)) events |= EVENT_KICK;
      }
    }
    if (p.wantTackle) {
      p.wantTackle = false;
      if (doTackle(world, p)) events |= EVENT_TACKLE;
    }
  }
  if (control) {
    controlled.kickCd = Math.max(0, controlled.kickCd - dt);
    controlled.tackleCd = Math.max(0, controlled.tackleCd - dt);
  }

  separatePlayers(world);

  // --- The ball -------------------------------------------------------------
  if (world.ball.owner !== -1) {
    const owner = world.players[world.ball.owner];
    world.ball.x = owner.x + Math.cos(owner.dir) * (PLAYER.radius + 6);
    world.ball.y = owner.y + Math.sin(owner.dir) * (PLAYER.radius + 6);
    world.ball.z = Math.max(0, world.ball.z - 500 * dt);
    world.ball.vx = owner.vx;
    world.ball.vy = owner.vy;
  } else {
    const wasShot = Math.hypot(world.ball.vx, world.ball.vy) > 500;
    stepBall(world.ball, dt);
    // A defender in the way blocks a hard, low shot: it deflects loose.
    if (wasShot && world.ball.z < 20) {
      const speed = Math.hypot(world.ball.vx, world.ball.vy);
      if (speed > 380) {
        for (const p of world.players) {
          if (p.team === world.ball.lastTouch) continue;
          const d = Math.hypot(world.ball.x - p.x, world.ball.y - p.y);
          if (d < 18) {
            const angle = Math.atan2(world.ball.vy, world.ball.vx) + (world.rng() - 0.5) * 1.6;
            world.ball.vx = Math.cos(angle) * speed * 0.35;
            world.ball.vy = Math.sin(angle) * speed * 0.35;
            world.ball.vz = 130;
            world.ball.lastTouch = p.team;
            p.kickCd = PLAYER.pickupDelay;
            break;
          }
        }
      }
    }
    // A loose ball is trapped by the nearest player who can reach it.
    let trapper = null;
    let trapDist = Infinity;
    for (const p of world.players) {
      if (p.kickCd > 0 || world.ball.z > 16) continue;
      const reach = p.role === 'GK' ? PLAYER.trapRadius + 8 : PLAYER.trapRadius;
      const d = Math.hypot(world.ball.x - p.x, world.ball.y - p.y);
      if (d < reach && d < trapDist) {
        trapDist = d;
        trapper = p;
      }
    }
    if (trapper) {
      if (wasShot && trapper.role === 'GK') events |= EVENT_SAVE;
      world.ball.owner = world.players.indexOf(trapper);
      world.ball.z = 0;
      world.ball.vx = 0;
      world.ball.vy = 0;
      world.ball.lastTouch = trapper.team;
      if (trapper.team === 0) world.controlled = world.players.indexOf(trapper);
      else {
        const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
        const next = mates.reduce((a, b) => (Math.hypot(world.ball.x - a.x, world.ball.y - a.y) < Math.hypot(world.ball.x - b.x, world.ball.y - b.y) ? a : b));
        world.controlled = world.players.indexOf(next);
      }
    }
  }

  // --- Goals and dead balls ---------------------------------------------------
  if (world.ball.owner === -1) {
    const out = handleOutOfBounds(world);
    events |= out;
  }

  return events;
}
