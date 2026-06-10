/**
 * BATTERY CHARGE 20 VOLT — central palette.
 *
 * Conceptual mapping (battery charge meter):
 *   GREY    → chassis / structure / inactive UI
 *   GREEN   → high charge / wins / high-pay symbols
 *   YELLOW  → mid charge / accents / total-win highlights
 *   RED     → low charge / scatter / alerts / freespin emphasis
 *
 * No other colours are used in the UI. SymbolView, Reel, WinLinesView,
 * UIPanel, PaytableView all read from here.
 */

export const PALETTE = {
  // Greys (chassis)
  black:        0x05070a,
  bgDeep:       0x0d1014,
  bgPanel:      0x14181f,
  bgCard:       0x1b2029,
  bgCardAlt:    0x232a35,
  border:       0x2e3744,
  borderSoft:   0x232a35,
  textPrimary:  0xe6e8eb,
  textMuted:    0x8a93a0,
  textDim:      0x5d6470,

  // Yellow (primary accent)
  yellow:       0xffd84a,
  yellowSoft:   0xfff0a8,
  yellowDeep:   0xc7a000,

  // Green (positive)
  green:        0x4ade80,
  greenSoft:    0xa6efbf,
  greenDeep:    0x1f7a3a,

  // Red (alert)
  red:          0xff5454,
  redSoft:      0xffa3a3,
  redDeep:      0xa31818,
} as const;

/**
 * Per-symbol display colour. Mapped to the palette so that the
 * battery meter intuition holds:
 *   - top high pays     -> green (peak charge)
 *   - mid pays          -> yellow
 *   - low pays (cards)  -> grey
 *   - WILD              -> yellow-soft
 *   - FS scatter        -> red
 */
export const SYMBOL_COLOR = {
  BATTERY: PALETTE.green,
  BOLT:    PALETTE.greenSoft,
  PLUG:    PALETTE.yellow,
  BULB:    PALETTE.yellowSoft,
  A:       0xc6cdd6,
  K:       0xa9b1bc,
  Q:       0x8d95a1,
  J:       0x707783,
  WILD:    PALETTE.yellow,
  FS:      PALETTE.red,
} as const;

/**
 * 20 line colours, recycled from green / yellow / red shades so
 * paylines stay on-theme even when many wins overlap.
 * Greens are reserved for top symbols on the central rows; reds for
 * V-shapes; yellows for diagonals.
 */
export const LINE_COLORS: number[] = [
  PALETTE.green,    PALETTE.yellow,   PALETTE.red,      PALETTE.greenSoft, PALETTE.yellowSoft,
  PALETTE.redSoft,  PALETTE.green,    PALETTE.yellow,   PALETTE.red,       PALETTE.greenSoft,
  PALETTE.yellowSoft, PALETTE.redSoft, PALETTE.green,    PALETTE.yellow,    PALETTE.red,
  PALETTE.greenSoft, PALETTE.yellowSoft, PALETTE.redSoft, PALETTE.greenDeep, PALETTE.yellowDeep,
];

export const FONT = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
export const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
