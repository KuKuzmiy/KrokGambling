/**
 * Slot math engine: spin, evaluate, freespins.
 */

import {
  PAYLINES,
  PAYTABLE,
  ROWS,
  REELS,
  SCATTER_PAY,
  FREESPINS,
  SYMBOLS,
  type SymbolId,
} from "./config";
import { BASE_REELS, FREE_REELS } from "./reels";

export type Grid = SymbolId[][]; // [reel][row]

export interface LineWin {
  lineIndex: number;
  symbol: SymbolId;
  count: 3 | 4 | 5;
  payout: number;             // in coins, before line bet multiplier
  positions: ReadonlyArray<readonly [number, number]>; // [reel, row]
}

export interface ScatterWin {
  count: 3 | 4 | 5;
  payout: number;             // in coins, multiplier of total bet
  positions: ReadonlyArray<readonly [number, number]>;
  freespinsAwarded: number;
}

export interface SpinResult {
  grid: Grid;
  stops: number[];           // index per reel into the source stripe
  lineWins: LineWin[];
  scatter: ScatterWin | null;
  totalWin: number;          // total coins won this spin
  triggeredFreespins: number;
  isFreespin: boolean;
}

export type RNG = () => number;

export function defaultRng(): RNG {
  return Math.random;
}

/** Spin reels and produce a 5x3 grid plus stop indices. */
export function spinReels(rng: RNG, mode: "base" | "free"): {
  grid: Grid;
  stops: number[];
} {
  const stripes = mode === "free" ? FREE_REELS : BASE_REELS;
  const grid: Grid = [];
  const stops: number[] = [];
  for (let r = 0; r < REELS; r++) {
    const stripe = stripes[r];
    const stop = Math.floor(rng() * stripe.length);
    stops.push(stop);
    const reelView: SymbolId[] = [];
    for (let row = 0; row < ROWS; row++) {
      reelView.push(stripe[(stop + row) % stripe.length]);
    }
    grid.push(reelView);
  }
  return { grid, stops };
}

/**
 * Evaluate one payline. A line wins when the leftmost symbol matches
 * for >=3 consecutive reels (left to right). Wilds substitute for any
 * regular symbol but never for the FS scatter.
 *
 * Wild-only lines pay using the WILD entry of the paytable.
 */
function evalLine(
  grid: Grid,
  line: readonly [number, number, number, number, number],
  lineIndex: number
): LineWin | null {
  const symAt = (reel: number) => grid[reel][line[reel]];

  const first = symAt(0);
  if (SYMBOLS[first].isScatter) return null;

  let baseSym: SymbolId | null = null;
  if (first === "WILD") {
    baseSym = "WILD";
  } else {
    baseSym = first;
  }

  let count = 1;
  for (let r = 1; r < REELS; r++) {
    const s = symAt(r);
    if (SYMBOLS[s].isScatter) break;
    if (s === baseSym || s === "WILD") {
      count++;
      continue;
    }
    if (baseSym === "WILD" && !SYMBOLS[s].isScatter) {
      baseSym = s;
      count++;
      continue;
    }
    break;
  }

  if (count < 3) return null;

  const wildPay = PAYTABLE.WILD[(count - 3) as 0 | 1 | 2];
  const symPay =
    baseSym === "WILD"
      ? wildPay
      : PAYTABLE[baseSym!][(count - 3) as 0 | 1 | 2];
  const payout = symPay;
  if (payout <= 0) return null;

  const positions: Array<readonly [number, number]> = [];
  for (let r = 0; r < count; r++) positions.push([r, line[r]] as const);

  return {
    lineIndex,
    symbol: baseSym!,
    count: count as 3 | 4 | 5,
    payout,
    positions,
  };
}

function evalScatter(grid: Grid, totalBet: number): ScatterWin | null {
  const positions: Array<readonly [number, number]> = [];
  for (let r = 0; r < REELS; r++) {
    for (let row = 0; row < ROWS; row++) {
      if (grid[r][row] === "FS") positions.push([r, row] as const);
    }
  }
  const count = positions.length;
  if (count < 3) return null;
  const c = Math.min(count, 5) as 3 | 4 | 5;
  return {
    count: c,
    payout: SCATTER_PAY[c] * totalBet,
    positions,
    freespinsAwarded: FREESPINS[c],
  };
}

export interface SpinInput {
  rng: RNG;
  betPerLine: number;
  lines: number;
  mode: "base" | "free";
}

export function evaluate(
  grid: Grid,
  betPerLine: number,
  lines: number,
  mode: "base" | "free" = "base"
): {
  lineWins: LineWin[];
  scatter: ScatterWin | null;
  totalWin: number;
} {
  const lineWins: LineWin[] = [];
  for (let i = 0; i < lines && i < PAYLINES.length; i++) {
    const w = evalLine(grid, PAYLINES[i], i);
    if (w) lineWins.push(w);
  }
  const totalBet = betPerLine * lines;
  // Scatters can only land in the base game. Even if a freespin reel
  // somehow rolled a stray FS (it can't, by stripe construction), the
  // engine refuses to award a retrigger or a scatter pay during the
  // bonus.
  const scatter = mode === "free" ? null : evalScatter(grid, totalBet);

  const lineCoinWin = lineWins.reduce((sum, w) => sum + w.payout * betPerLine, 0);
  const scatterCoinWin = scatter ? scatter.payout : 0;
  return { lineWins, scatter, totalWin: lineCoinWin + scatterCoinWin };
}

export function spin(input: SpinInput): SpinResult {
  const { grid, stops } = spinReels(input.rng, input.mode);
  const { lineWins, scatter, totalWin } = evaluate(grid, input.betPerLine, input.lines, input.mode);
  const triggeredFreespins = scatter ? scatter.freespinsAwarded : 0;
  return {
    grid,
    stops,
    lineWins,
    scatter,
    totalWin,
    triggeredFreespins,
    isFreespin: input.mode === "free",
  };
}
