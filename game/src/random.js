// A small seeded random number generator (mulberry32): the same seed gives the
// same match, which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let state = seed | 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one of `items`, weighted by `weight(item)`; returns null when empty. */
export function pickWeighted(random, items, weight) {
  let total = 0;
  for (const item of items) total += Math.max(0, weight(item));
  if (total <= 0) return items.length > 0 ? items[0] : null;
  let roll = random() * total;
  for (const item of items) {
    roll -= Math.max(0, weight(item));
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}
