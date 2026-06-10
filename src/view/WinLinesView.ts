/**
 * Renders winning paylines and the win-amount label on top of the
 * reel grid. Supports two display modes used by the game's
 * continuous win-cycle:
 *
 *   showAll(lineWins, scatter, totalWin):
 *     Every winning line is drawn simultaneously, each in its own
 *     colour, every winning tile gets a coloured ring, and the
 *     central label shows the spin's TOTAL win.
 *
 *   showOne(focus, totalForFocus, scatter):
 *     Only the focus line (a LineWin or "scatter") is drawn. The
 *     central label shows the focused win amount.
 *
 *   clear():
 *     Removes everything.
 *
 * The view itself does not animate tiles — that is handled by Game.
 */

import { Container, Graphics, Text } from "pixi.js";
import { PAYLINES, formatCoins } from "../game/config";
import type { LineWin, ScatterWin } from "../game/engine";
import { cellSize } from "./layout";
import { FONT, LINE_COLORS, PALETTE } from "./theme";

export const SCATTER_COLOR = PALETTE.red;

export type Focus =
  | { kind: "line"; line: LineWin }
  | { kind: "scatter"; scatter: ScatterWin };

export class WinLinesView extends Container {
  private g: Graphics;
  private cellW: number;
  private cellH: number;
  private reelGap: number;
  private winLabelBg: Graphics;
  private winLabel: Text;
  private subLabel: Text;

  constructor(reelGap: number) {
    super();
    const { w, h } = cellSize();
    this.cellW = w;
    this.cellH = h;
    this.reelGap = reelGap;

    this.g = new Graphics();
    this.addChild(this.g);

    this.winLabelBg = new Graphics();
    this.winLabelBg.visible = false;
    this.addChild(this.winLabelBg);

    this.winLabel = new Text({
      text: "",
      style: {
        fontFamily: FONT,
        fontWeight: "900",
        fontSize: 32,
        fill: PALETTE.yellow,
        letterSpacing: 4,
      },
    });
    this.winLabel.anchor.set(0.5);
    this.winLabel.visible = false;
    this.addChild(this.winLabel);

    this.subLabel = new Text({
      text: "",
      style: {
        fontFamily: FONT,
        fontWeight: "700",
        fontSize: 12,
        fill: PALETTE.textPrimary,
        letterSpacing: 4,
      },
    });
    this.subLabel.anchor.set(0.5);
    this.subLabel.visible = false;
    this.addChild(this.subLabel);
  }

  clear(): void {
    this.g.clear();
    this.winLabel.visible = false;
    this.winLabelBg.visible = false;
    this.subLabel.visible = false;
  }

  // --------------------------------------------------------------- helpers

  private cellCenter(reel: number, row: number): { x: number; y: number } {
    return {
      x: reel * (this.cellW + this.reelGap) + this.cellW / 2,
      y: row * this.cellH + this.cellH / 2,
    };
  }

  private cellRect(reel: number, row: number): { x: number; y: number } {
    return {
      x: reel * (this.cellW + this.reelGap) + 4,
      y: row * this.cellH + 4,
    };
  }

  private drawLine(lineIndex: number, color: number): void {
    const line = PAYLINES[lineIndex];
    const points: Array<[number, number]> = [];
    for (let r = 0; r < line.length; r++) {
      const c = this.cellCenter(r, line[r]);
      points.push([c.x, c.y]);
    }
    this.g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      this.g.lineTo(points[i][0], points[i][1]);
    }
    this.g.stroke({ color, width: 4, alignment: 0.5, cap: "round", join: "round" });
  }

  private drawTileRing(reel: number, row: number, color: number, width = 4): void {
    const r = this.cellRect(reel, row);
    this.g.roundRect(r.x, r.y, this.cellW - 8, this.cellH - 8, 16)
      .stroke({ color, width });
  }

  private placeLabel(centerX: number, centerY: number, main: string, sub?: string): void {
    this.winLabel.text = main;
    this.winLabel.x = centerX;
    this.winLabel.y = centerY - (sub ? 10 : 0);
    this.winLabel.visible = true;

    const w = this.winLabel.width + 36;
    const h = (sub ? 56 : 44);
    this.winLabelBg.clear();
    this.winLabelBg.roundRect(
      centerX - w / 2,
      centerY - h / 2,
      w, h,
      14
    ).fill({ color: PALETTE.black, alpha: 0.82 });
    this.winLabelBg.roundRect(
      centerX - w / 2,
      centerY - h / 2,
      w, h,
      14
    ).stroke({ color: PALETTE.yellow, width: 2, alpha: 0.85 });
    this.winLabelBg.visible = true;

    if (sub) {
      this.subLabel.text = sub;
      this.subLabel.x = centerX;
      this.subLabel.y = centerY + 14;
      this.subLabel.visible = true;
    } else {
      this.subLabel.visible = false;
    }
  }

  // --------------------------------------------------------------- showAll

  showAll(lineWins: LineWin[], scatter: ScatterWin | null, totalWin: number): void {
    this.g.clear();

    for (const w of lineWins) {
      const color = LINE_COLORS[w.lineIndex % LINE_COLORS.length];
      this.drawLine(w.lineIndex, color);
      for (const [reel, row] of w.positions.slice(0, w.count)) {
        this.drawTileRing(reel, row, color, 4);
      }
    }
    if (scatter) {
      for (const [reel, row] of scatter.positions) {
        this.drawTileRing(reel, row, SCATTER_COLOR, 5);
      }
    }

    if (totalWin > 0) {
      const cx = (this.cellW * 5 + this.reelGap * 4) / 2;
      const cy = (this.cellH * 3) / 2;
      this.placeLabel(cx, cy, `WIN  ${formatCoins(totalWin)}`, "TOTAL");
    } else {
      this.winLabel.visible = false;
      this.winLabelBg.visible = false;
      this.subLabel.visible = false;
    }
  }

  // --------------------------------------------------------------- showOne

  showOne(focus: Focus, payCoins: number): void {
    this.g.clear();

    if (focus.kind === "line") {
      const w = focus.line;
      const color = LINE_COLORS[w.lineIndex % LINE_COLORS.length];
      this.drawLine(w.lineIndex, color);
      for (const [reel, row] of w.positions.slice(0, w.count)) {
        this.drawTileRing(reel, row, color, 4);
      }
      const cx = (this.cellW * 5 + this.reelGap * 4) / 2;
      const cy = (this.cellH * 3) / 2;
      this.placeLabel(
        cx, cy,
        `WIN  ${formatCoins(payCoins)}`,
        `LINE ${String(w.lineIndex + 1).padStart(2, "0")}  ·  ${w.count}× ${w.symbol}`
      );
    } else {
      const s = focus.scatter;
      for (const [reel, row] of s.positions) {
        this.drawTileRing(reel, row, SCATTER_COLOR, 5);
      }
      const cx = (this.cellW * 5 + this.reelGap * 4) / 2;
      const cy = (this.cellH * 3) / 2;
      this.placeLabel(
        cx, cy,
        `SCATTER  ${formatCoins(payCoins)}`,
        `${s.count} FS  ·  +${s.freespinsAwarded} FREE SPINS`
      );
    }
  }
}
