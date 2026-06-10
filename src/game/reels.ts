/**
 * Reel stripes for BATTERY CHARGE 20 VOLT.
 *
 * Constraints / design goals:
 *  - Target RTP ~97% (verified via simulation in src/sim/rtpSim.ts).
 *  - At most 5 FS scatters can ever land in the visible window.
 *    Since the visible window is 3 rows per reel and we have 5 reels,
 *    we guarantee at most 1 FS per reel by spacing FS symbols on each
 *    stripe so that no two FS appear within any 3-row window.
 *    Combined with reels including FS at all (one per reel), the
 *    max number of FS on screen is exactly 5.
 *  - Wilds only appear on reels 2, 3, 4 (classic design).
 *  - High pays are rarer on later reels to keep 5-of-a-kind hits scarce.
 *
 * Each stripe is a circular array. A spin picks a random starting
 * index per reel and reads ROWS consecutive entries.
 */

import type { SymbolId } from "./config";

type Stripe = SymbolId[];

/**
 * Build a stripe from symbol counts and shuffle while ensuring the
 * FS scatter symbols are spaced by at least `minFsGap` positions on a
 * circular stripe. minFsGap >= ROWS guarantees at most one FS in any
 * 3-row window.
 *
 * Deterministic for a given counts shape; uses an internal LCG only
 * during stripe construction (fixed seed) so reels are stable across
 * builds / sessions.
 */
function buildStripe(
  counts: Partial<Record<SymbolId, number>>,
  seed: number,
  minFsGap = 4
): Stripe {
  const pool: SymbolId[] = [];
  for (const [sym, n] of Object.entries(counts) as [SymbolId, number][]) {
    for (let i = 0; i < n; i++) pool.push(sym);
  }

  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x1_0000_0000;
  };

  const fsCount = pool.filter((x) => x === "FS").length;
  const nonFs = pool.filter((x) => x !== "FS");

  for (let i = nonFs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [nonFs[i], nonFs[j]] = [nonFs[j], nonFs[i]];
  }

  if (fsCount === 0) return nonFs;

  const len = pool.length;
  const slotEvery = Math.max(minFsGap, Math.floor(len / fsCount));

  const stripe: Stripe = new Array(len);
  const fsPositions: number[] = [];
  for (let i = 0; i < fsCount; i++) {
    fsPositions.push((i * slotEvery + Math.floor(rand() * Math.max(1, slotEvery - minFsGap))) % len);
  }

  for (const p of fsPositions) stripe[p] = "FS";
  let k = 0;
  for (let i = 0; i < len; i++) {
    if (stripe[i] === undefined) stripe[i] = nonFs[k++];
  }

  for (let i = 0; i < len; i++) {
    if (stripe[i] !== "FS") continue;
    for (let d = 1; d < minFsGap; d++) {
      const ni = (i + d) % len;
      if (stripe[ni] === "FS") {
        for (let j = 0; j < len; j++) {
          if (stripe[j] !== "FS") {
            let ok = true;
            for (let dd = 1; dd < minFsGap; dd++) {
              if (
                stripe[(j + dd) % len] === "FS" ||
                stripe[(j - dd + len) % len] === "FS"
              ) {
                ok = false;
                break;
              }
            }
            if (ok) {
              [stripe[ni], stripe[j]] = [stripe[j], stripe[ni]];
              break;
            }
          }
        }
      }
    }
  }

  return stripe;
}

/**
 * Base game reel stripes.
 * High pays are progressively rarer on later reels, lows more frequent.
 * Wilds appear only on reels 2, 3, 4.
 */
export const BASE_REELS: Stripe[] = [
  buildStripe(
    { BATTERY: 1, BOLT: 2, PLUG: 3, BULB: 4, A: 12, K: 14, Q: 16, J: 18, FS: 1 },
    1001
  ),
  buildStripe(
    { BATTERY: 1, BOLT: 2, PLUG: 3, BULB: 3, A: 12, K: 14, Q: 16, J: 18, WILD: 1, FS: 1 },
    2002
  ),
  buildStripe(
    { BATTERY: 1, BOLT: 2, PLUG: 2, BULB: 3, A: 13, K: 14, Q: 16, J: 18, WILD: 2, FS: 1 },
    3003
  ),
  buildStripe(
    { BATTERY: 1, BOLT: 2, PLUG: 3, BULB: 3, A: 12, K: 14, Q: 16, J: 18, WILD: 1, FS: 1 },
    4004
  ),
  buildStripe(
    { BATTERY: 1, BOLT: 2, PLUG: 3, BULB: 4, A: 12, K: 14, Q: 16, J: 18, FS: 1 },
    5005
  ),
];

/**
 * Freespins reel stripes.
 *
 * Distinct from the base reels:
 *   - NO `FS` scatter symbols anywhere — once the freespins game is
 *     active, scatters cannot land, so the bonus cannot retrigger and
 *     no scatter pay is ever awarded during free spins.
 *   - More wilds and slightly heavier high-pay distribution to lift
 *     the per-spin EV inside the bonus, since the player risks no bet.
 */
export const FREE_REELS: Stripe[] = [
  buildStripe(
    { BATTERY: 2, BOLT: 3, PLUG: 4, BULB: 5, A: 11, K: 12, Q: 14, J: 16 },
    11001
  ),
  buildStripe(
    { BATTERY: 2, BOLT: 3, PLUG: 4, BULB: 4, A: 10, K: 12, Q: 14, J: 16, WILD: 3 },
    12002
  ),
  buildStripe(
    { BATTERY: 2, BOLT: 3, PLUG: 3, BULB: 4, A: 11, K: 12, Q: 14, J: 16, WILD: 4 },
    13003
  ),
  buildStripe(
    { BATTERY: 2, BOLT: 3, PLUG: 4, BULB: 4, A: 10, K: 12, Q: 14, J: 16, WILD: 3 },
    14004
  ),
  buildStripe(
    { BATTERY: 2, BOLT: 3, PLUG: 4, BULB: 5, A: 11, K: 12, Q: 14, J: 16 },
    15005
  ),
];

/**
 * Sanity-check helper used by the simulator and tests:
 * verifies that no 3-row window on any stripe contains more than 1 FS.
 */
export function maxFsInWindow(stripe: Stripe, windowSize = 3): number {
  const len = stripe.length;
  let max = 0;
  for (let i = 0; i < len; i++) {
    let count = 0;
    for (let r = 0; r < windowSize; r++) {
      if (stripe[(i + r) % len] === "FS") count++;
    }
    if (count > max) max = count;
  }
  return max;
}
