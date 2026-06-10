/**
 * Visual layout constants and helpers for the slot view.
 *
 * Layout policy:
 *   - Cell size and reel/row counts are fixed first.
 *   - The reel area is then computed from cell size + gaps, and is
 *     centred horizontally on the design canvas.
 *   - The frame and bottom UI panel are derived from the reel area,
 *     not the canvas, so changing reel/cell counts re-frames cleanly.
 */

const REELS = 5;
const ROWS = 3;
const CELL_W = 140;
const CELL_H = 140;
const REEL_GAP = 10;

const designWidth = 1280;
const designHeight = 720;

const reelAreaWidth = REELS * CELL_W + (REELS - 1) * REEL_GAP;
const reelAreaHeight = ROWS * CELL_H;

const TITLE_BLOCK_HEIGHT = 110;
const BOTTOM_PANEL_HEIGHT = 100;
const BOTTOM_PANEL_GAP = 16;
const FRAME_PAD = 24;

const reelAreaX = Math.round((designWidth - reelAreaWidth) / 2);
const reelAreaY = TITLE_BLOCK_HEIGHT;

const framePadX = FRAME_PAD;
const frameX = reelAreaX - framePadX;
const frameY = TITLE_BLOCK_HEIGHT - FRAME_PAD;
const frameWidth = reelAreaWidth + framePadX * 2;
const frameHeight = reelAreaHeight + FRAME_PAD * 2;

const bottomPanelWidth = frameWidth;
const bottomPanelX = frameX;
const bottomPanelY = frameY + frameHeight + BOTTOM_PANEL_GAP;

export const VIEW = {
  designWidth,
  designHeight,
  reels: REELS,
  rows: ROWS,
  cellW: CELL_W,
  cellH: CELL_H,
  reelGap: REEL_GAP,
  reelArea: {
    x: reelAreaX,
    y: reelAreaY,
    width: reelAreaWidth,
    height: reelAreaHeight,
  },
  frame: {
    x: frameX,
    y: frameY,
    width: frameWidth,
    height: frameHeight,
  },
  bottomPanel: {
    x: bottomPanelX,
    y: bottomPanelY,
    width: bottomPanelWidth,
    height: BOTTOM_PANEL_HEIGHT,
  },
  title: {
    centerX: designWidth / 2,
    y: 24,
    subY: 70,
  },
} as const;

/** Cell size for a single symbol slot. */
export function cellSize(): { w: number; h: number } {
  return { w: VIEW.cellW, h: VIEW.cellH };
}
