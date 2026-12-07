// Keyboard and pointer input. Held keys steer the controlled player; one-shot
// presses (pass, shoot, pause, switch) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.
//
// Space does double duty, tap versus hold: a quick tap passes, holding it
// charges a shot that fires on release (or at full power). The loop reads the
// hold length from takeSpaceRelease, so it can tell the two apart.
// The mouse aims: a click on the pitch passes toward that spot while the team
// has the ball, and picks the nearest teammate to the spot while defending.

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_SWITCH = 8;
export const ACTION_CONFIRM = 16;

const MOVE = {
  up: new Set(['ArrowUp', 'KeyW']),
  down: new Set(['ArrowDown', 'KeyS']),
  left: new Set(['ArrowLeft', 'KeyA']),
  right: new Set(['ArrowRight', 'KeyD']),
};
const PASS_KEYS = new Set(['Space']);
const SHOOT_KEYS = new Set(['KeyJ', 'KeyK']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const SWITCH_KEYS = new Set(['KeyQ', 'Tab']);
const CONFIRM_KEYS = new Set(['Enter']);
const SPRINT_KEYS = new Set(['ShiftLeft', 'ShiftRight']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, sprint: false };
  let actions = 0;
  let mouse = { x: 0, y: 0, inside: false, clicked: false, clickX: 0, clickY: 0 };
  let muted = false;
  let spaceDown = false;
  let spaceDownAt = 0;
  let spaceRelease = null;

  window.addEventListener('keydown', (event) => {
    if (MOVE.up.has(event.code)) held.up = true;
    else if (MOVE.down.has(event.code)) held.down = true;
    else if (MOVE.left.has(event.code)) held.left = true;
    else if (MOVE.right.has(event.code)) held.right = true;
    else if (SPRINT_KEYS.has(event.code)) held.sprint = true;
    else if (PASS_KEYS.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_PASS;
        spaceDown = true;
        spaceDownAt = performance.now();
      }
    } else if (SHOOT_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SWITCH_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SWITCH;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) muted = !muted;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (MOVE.up.has(event.code)) held.up = false;
    else if (MOVE.down.has(event.code)) held.down = false;
    else if (MOVE.left.has(event.code)) held.left = false;
    else if (MOVE.right.has(event.code)) held.right = false;
    else if (SPRINT_KEYS.has(event.code)) held.sprint = false;
    else if (PASS_KEYS.has(event.code) && spaceDown) {
      spaceDown = false;
      spaceRelease = (performance.now() - spaceDownAt) / 1000;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.sprint = false;
    spaceDown = false;
    spaceRelease = null;
  });

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse = { ...mouse, x: p.x, y: p.y, inside: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse = { ...mouse, x: p.x, y: p.y, inside: true, clicked: true, clickX: p.x, clickY: p.y };
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse = { ...mouse, inside: false };
  });

  return {
    /** Normalised steering vector from the held movement keys. */
    move() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprint() {
      return held.sprint;
    },
    /** True while Space is held down. */
    spaceDown() {
      return spaceDown;
    },
    /** Seconds Space has been held so far (0 when it is up). */
    spaceHoldSeconds() {
      return spaceDown ? (performance.now() - spaceDownAt) / 1000 : 0;
    },
    /** Seconds Space was held, once, when it is released; null otherwise. */
    takeSpaceRelease() {
      const value = spaceRelease;
      spaceRelease = null;
      return value;
    },
    mouse() {
      return mouse;
    },
    takeClick() {
      const clicked = mouse.clicked;
      mouse = { ...mouse, clicked: false };
      return clicked ? { x: mouse.clickX, y: mouse.clickY } : null;
    },
    isMuted() {
      return muted;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
