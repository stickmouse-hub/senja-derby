// Senja Derby — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. A night match under
// floodlights: deep indigo around an emerald pitch, sunset-orange home kits
// against ocean-blue away kits — colour is the information system.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes; a draw goes to golden goal (next goal wins). */
export const MATCH_SECONDS = 120;

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 112, y: 108, w: 1056, h: 504 };
export const GOAL = { mouth: 150, depth: 30, post: 5, barHeight: 48 };

export const BALL = {
  radius: 7,
  /** Ground friction, per second, while the ball rolls. */
  friction: 0.9,
  /** Air drag while the ball flies. */
  airDrag: 0.25,
  gravity: 1500,
  passSpeed: 560,
  shootMin: 640,
  shootMax: 1020,
  /** How long Space must be held for a full-power shot. */
  chargeTime: 0.65,
};

export const PLAYER = {
  radius: 13,
  accel: 1500,
  /** Base running speed, pixels per second. */
  speed: 208,
  sprintSpeed: 292,
  /** Stamina: sprint drains it, rest restores it; empty legs run and shoot weaker. */
  staminaMax: 100,
  staminaDrain: 30,
  staminaRegen: 15,
  /** Seconds a player cannot pick the ball up right after kicking it. */
  pickupDelay: 0.35,
  /** How close a player must be to trap a loose ball. */
  trapRadius: 20,
  tackleRange: 24,
  tackleCooldown: 1.6,
};

/** The two teams: original names, kits and numbers of our own. */
export const TEAMS = [
  {
    name: 'Senja',
    short: 'SEN',
    shirt: '#ff7a2e',
    trim: '#ffd166',
    shorts: '#7a2d12',
    socks: '#ff7a2e',
    gkShirt: '#f4f1e8',
    gkTrim: '#2b2b2b',
    attackDir: 1,
  },
  {
    name: 'Ombak',
    short: 'OMB',
    shirt: '#1f8fff',
    trim: '#7ee0ff',
    shorts: '#0b2a5b',
    socks: '#1f8fff',
    gkShirt: '#ffe066',
    gkTrim: '#2b2b2b',
    attackDir: -1,
  },
];

/** Kickoff formation spots, as fractions of the pitch (x from the team's own goal). */
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.26 },
  { role: 'DF', x: 0.26, y: 0.74 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.72, y: 0.5 },
];

export const PALETTE = {
  night: '#0c1030',
  nightDeep: '#070a1e',
  stand: '#1a2044',
  standEdge: '#2c3566',
  board: '#101736',
  boardText: '#ffd166',
  pitchA: '#2fa055',
  pitchB: '#29954e',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.75)',
  post: '#f8fafc',
  ball: '#f8fafc',
  ballMark: '#1e293b',
  shadow: 'rgba(0,0,0,0.35)',
  text: '#f4f1e8',
  muted: '#aab3d6',
  gold: '#ffd166',
  panel: 'rgba(10,14,38,0.88)',
  panelEdge: 'rgba(255,209,102,0.45)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Where the win count is kept between visits (this browser only). */
export const BEST_KEY = 'senja-derby.wins';
