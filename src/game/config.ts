/**
 * BATTERY CHARGE 20 VOLT - Game Configuration
 *
 * 5 reels x 3 rows, 20 paylines.
 * 8 regular symbols, 1 WILD, 1 FREESPIN (scatter).
 *
 * Theme symbols:
 *   High pays: BATTERY, BOLT, PLUG, BULB
 *   Low pays:  A, K, Q, J
 *   Special:   WILD (substitutes regular symbols, not FS)
 *              FS   (Freespin scatter, triggers freespins game)
 */

export type SymbolId =
  | "BATTERY"
  | "BOLT"
  | "PLUG"
  | "BULB"
  | "A"
  | "K"
  | "Q"
  | "J"
  | "WILD"
  | "FS";

export interface SymbolDef {
  id: SymbolId;
  name: string;
  /** Placeholder fill colour for the rendered tile. */
  color: number;
  /** Short glyph used as placeholder art. */
  glyph: string;
  /** Whether this symbol is a wild substitute. */
  isWild: boolean;
  /** Whether this symbol is the freespin scatter. */
  isScatter: boolean;
}

export const SYMBOLS: Record<SymbolId, SymbolDef> = {
  BATTERY: { id: "BATTERY", name: "Battery",  color: 0xffe14a, glyph: "BAT", isWild: false, isScatter: false },
  BOLT:    { id: "BOLT",    name: "Bolt",     color: 0x38e1ff, glyph: "BLT", isWild: false, isScatter: false },
  PLUG:    { id: "PLUG",    name: "Plug",     color: 0xff8a3d, glyph: "PLG", isWild: false, isScatter: false },
  BULB:    { id: "BULB",    name: "Bulb",     color: 0xb47bff, glyph: "BLB", isWild: false, isScatter: false },
  A:       { id: "A",       name: "Ace",      color: 0xff5f73, glyph: "A",   isWild: false, isScatter: false },
  K:       { id: "K",       name: "King",     color: 0x6dd3a1, glyph: "K",   isWild: false, isScatter: false },
  Q:       { id: "Q",       name: "Queen",    color: 0x4ea3ff, glyph: "Q",   isWild: false, isScatter: false },
  J:       { id: "J",       name: "Jack",     color: 0xc0c8d8, glyph: "J",   isWild: false, isScatter: false },
  WILD:    { id: "WILD",    name: "Wild",     color: 0xffffff, glyph: "WLD", isWild: true,  isScatter: false },
  FS:      { id: "FS",      name: "Freespin", color: 0xff2bd6, glyph: "FS",  isWild: false, isScatter: true  },
};

export const REELS = 5;
export const ROWS = 3;
export const VISIBLE_CELLS = REELS * ROWS;

/**
 * Paytable: payout multipliers (in coins per bet line) for matching N kind.
 * Index 0 -> 3 of a kind, index 1 -> 4 of a kind, index 2 -> 5 of a kind.
 * Wild uses the highest applicable line value.
 *
 * Designed so that high pays are rare and lows are frequent. Final RTP
 * is tuned by reel stripe distributions, not by payouts alone.
 */
export const PAYTABLE: Record<SymbolId, [number, number, number]> = {
  BATTERY: [80, 400, 2500],
  BOLT:    [40, 200,  900],
  PLUG:    [30, 125,  500],
  BULB:    [25, 100,  400],
  A:       [15,  50,  175],
  K:       [12,  40,  150],
  Q:       [10,  30,  110],
  J:       [ 8,  25,   90],
  WILD:    [80, 400, 2500],
  FS:      [ 0,   0,    0],
};

/**
 * Scatter (FS) pay: total bet multipliers for landing N scatters anywhere.
 * Counts are 3 / 4 / 5. These are paid on top of the freespins trigger.
 */
export const SCATTER_PAY: Record<3 | 4 | 5, number> = {
  3: 2,
  4: 20,
  5: 100,
};

/**
 * Freespins awarded on N scatters.
 */
export const FREESPINS: Record<3 | 4 | 5, number> = {
  3: 5,
  4: 10,
  5: 20,
};

/**
 * 20 paylines defined as row indices per reel (0 = top row, 2 = bottom row).
 * Standard 20-line layout used in many classic slots.
 */
export const PAYLINES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 2, 0, 2, 0],
  [2, 0, 2, 0, 2],
  [0, 2, 2, 2, 0],
];

/**
 * Bet configuration.
 *
 * The slot uses a stepped bet ladder. `betPerLine` × 20 lines = total
 * bet. Payouts in PAYTABLE are integer multipliers of the per-line bet,
 * so the final coin amount is `multiplier * betPerLine`, which keeps
 * fractional bets working without changing the math layer.
 */
export const BET_STEPS: readonly number[] = [
  0.1, 0.5, 1, 2, 5, 10, 20, 30, 50, 100,
] as const;

export const DEFAULT_BET_INDEX = 2;

export const BET = {
  startingBalance: 1000,
  betPerLine: BET_STEPS[DEFAULT_BET_INDEX],
  lines: 20,
  /** total bet per spin = betPerLine * lines */
  get total(): number {
    return this.betPerLine * this.lines;
  },
};

/**
 * Cleanly clamp tiny floating-point residue from bet * multiplier
 * arithmetic. Two decimals is enough for our smallest unit of
 * 0.1 coin/line × 20 = 2.0 minimum total bet.
 */
export function roundCoins(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Format a coin amount for UI display. Whole numbers show no decimals. */
export function formatCoins(v: number): string {
  const r = roundCoins(v);
  if (Number.isInteger(r)) return r.toLocaleString();
  return r.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
