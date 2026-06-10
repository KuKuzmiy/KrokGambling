/**
 * Top-level Pixi game controller for BATTERY CHARGE 20 VOLT.
 *
 * Owns the PixiJS Application, the reel set, win-line overlay, UI panel,
 * paytable, and orchestrates spin flow + freespins automation.
 */

import { Application, Container, Graphics, Text, Ticker } from "pixi.js";
import { BET, BET_STEPS, DEFAULT_BET_INDEX, ROWS, roundCoins } from "../game/config";
import { spin, type LineWin, type ScatterWin, type SpinResult } from "../game/engine";
import type { SlotState } from "../shared/slotProtocol";
import { Reel } from "./Reel";
import { UIPanel } from "./UIPanel";
import { WinLinesView, type Focus } from "./WinLinesView";
import { PaytableView } from "./PaytableView";
import { VIEW, cellSize } from "./layout";
import { FONT, PALETTE } from "./theme";

interface RuntimeState {
  balance: number;
  freespinsRemaining: number;
  freespinsAwarded: number;
  freespinTotalWin: number;
  spinning: boolean;
  mode: "base" | "free";
  betIndex: number;
  /** Increments every time we start a new spin; cancels in-flight cycles. */
  presentToken: number;
}

export interface GameOptions {
  /** Optional starting balance override (e.g. from URL ?balance=N). */
  startingBalance?: number;
  /** Optional freespins to grant on startup (e.g. from URL ?freespins=N). */
  startingFreespins?: number;
  /** Optional starting mode override; defaults to free if FS > 0 else base. */
  startingMode?: "base" | "free";
  /** Optional bet ladder index (0..BET_STEPS.length-1). */
  startingBetIndex?: number;
  /** Called after every meaningful state change (balance/FS/mode/bet). */
  onStateChange?: (state: SlotState) => void;
}

export class Game {
  app!: Application;
  private root = new Container();
  private reels: Reel[] = [];
  private winLines!: WinLinesView;
  private ui!: UIPanel;
  private paytable!: PaytableView;
  private state: RuntimeState;
  private onStateChange?: (state: SlotState) => void;

  constructor(opts: GameOptions = {}) {
    const startingBalance = opts.startingBalance ?? BET.startingBalance;
    const grantedFs = Math.max(0, Math.floor(opts.startingFreespins ?? 0));
    const betIndex = opts.startingBetIndex !== undefined &&
      opts.startingBetIndex >= 0 &&
      opts.startingBetIndex < BET_STEPS.length
      ? opts.startingBetIndex
      : DEFAULT_BET_INDEX;
    const mode: "base" | "free" = opts.startingMode
      ? opts.startingMode
      : (grantedFs > 0 ? "free" : "base");
    BET.betPerLine = BET_STEPS[betIndex];
    this.state = {
      balance: startingBalance,
      freespinsRemaining: grantedFs,
      freespinsAwarded: grantedFs,
      freespinTotalWin: 0,
      spinning: false,
      mode,
      betIndex,
      presentToken: 0,
    };
    this.onStateChange = opts.onStateChange;
  }

  /** Build the public slot state snapshot used by the lobby protocol. */
  private snapshot(): SlotState {
    return {
      balance: roundCoins(this.state.balance),
      freespinsRemaining: this.state.freespinsRemaining,
      mode: this.state.mode,
      betIndex: this.state.betIndex,
      freespinTotalWin: roundCoins(this.state.freespinTotalWin),
    };
  }

  /** Notify the lobby of the current state. */
  private emitState(): void {
    if (this.onStateChange) this.onStateChange(this.snapshot());
  }

  async init(host: HTMLElement): Promise<void> {
    this.app = new Application();
    await this.app.init({
      width: VIEW.designWidth,
      height: VIEW.designHeight,
      background: PALETTE.black,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
      resizeTo: host,
    });
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.root);

    this.root.scale.set(1);
    this.layoutRoot(host.clientWidth, host.clientHeight);

    this.buildBackground();
    this.buildReels();
    this.buildOverlay();
    this.buildUI();
    this.buildPaytable();

    this.app.ticker.add((tk: Ticker) => this.tick(tk.deltaMS));

    window.addEventListener("keydown", (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        this.requestSpin();
      } else if (e.code === "KeyP") {
        this.paytable.visible = !this.paytable.visible;
      }
    });

    new ResizeObserver(() => this.layoutRoot(host.clientWidth, host.clientHeight)).observe(host);

    this.refreshUI();
  }

  private layoutRoot(hostW: number, hostH: number): void {
    const sx = hostW / VIEW.designWidth;
    const sy = hostH / VIEW.designHeight;
    const s = Math.min(sx, sy);
    this.root.scale.set(s);
    this.root.x = (hostW - VIEW.designWidth * s) / 2;
    this.root.y = (hostH - VIEW.designHeight * s) / 2;
  }

  private buildBackground(): void {
    const bg = new Graphics();
    bg.rect(0, 0, VIEW.designWidth, VIEW.designHeight)
      .fill(PALETTE.bgDeep);
    this.root.addChild(bg);

    const title = new Text({
      text: "BATTERY CHARGE",
      style: {
        fontFamily: FONT,
        fontWeight: "900",
        fontSize: 38,
        fill: PALETTE.yellow,
        letterSpacing: 8,
        stroke: { color: PALETTE.black, width: 4 },
      },
    });
    title.anchor.set(0.5, 0);
    title.x = VIEW.title.centerX;
    title.y = VIEW.title.y;
    this.root.addChild(title);

    const sub = new Text({
      text: "20 LINES",
      style: {
        fontFamily: FONT,
        fontWeight: "800",
        fontSize: 13,
        fill: PALETTE.green,
        letterSpacing: 8,
      },
    });
    sub.anchor.set(0.5, 0);
    sub.x = VIEW.title.centerX;
    sub.y = VIEW.title.subY;
    this.root.addChild(sub);

    const chargeBar = new Graphics();
    const cbX = VIEW.frame.x;
    const cbY = VIEW.title.subY + 22;
    const cbW = VIEW.frame.width;
    const cbH = 6;
    chargeBar.roundRect(cbX, cbY, cbW, cbH, 3).fill(PALETTE.bgCardAlt);
    const segCount = 20;
    const segGap = 4;
    const segW = (cbW - segGap * (segCount - 1)) / segCount;
    for (let i = 0; i < segCount; i++) {
      const color = i < 7 ? PALETTE.green
        : i < 14 ? PALETTE.yellow
        : PALETTE.red;
      chargeBar.roundRect(cbX + i * (segW + segGap), cbY + 1, segW, cbH - 2, 1)
        .fill({ color, alpha: 0.95 });
    }
    this.root.addChild(chargeBar);

    const frame = new Graphics();
    frame.roundRect(VIEW.frame.x, VIEW.frame.y, VIEW.frame.width, VIEW.frame.height, 18)
      .fill(PALETTE.bgPanel)
      .stroke({ color: PALETTE.border, width: 2 });
    this.root.addChild(frame);

    const innerReelBg = new Graphics();
    innerReelBg.roundRect(
      VIEW.reelArea.x - 8,
      VIEW.reelArea.y - 8,
      VIEW.reelArea.width + 16,
      VIEW.reelArea.height + 16,
      14
    )
      .fill(PALETTE.black)
      .stroke({ color: PALETTE.green, width: 2, alpha: 0.4 });
    this.root.addChild(innerReelBg);

    const cornerSize = 18;
    const cornerColor = PALETTE.green;
    const corners = new Graphics();
    const fx = VIEW.frame.x;
    const fy = VIEW.frame.y;
    const fw = VIEW.frame.width;
    const fh = VIEW.frame.height;
    const cs = cornerSize;
    const drawCorner = (x: number, y: number, dx: number, dy: number) => {
      corners.moveTo(x + dx * cs, y).lineTo(x, y).lineTo(x, y + dy * cs);
    };
    drawCorner(fx + 6, fy + 6, +1, +1);
    drawCorner(fx + fw - 6, fy + 6, -1, +1);
    drawCorner(fx + 6, fy + fh - 6, +1, -1);
    drawCorner(fx + fw - 6, fy + fh - 6, -1, -1);
    corners.stroke({ color: cornerColor, width: 2, alpha: 0.7 });
    this.root.addChild(corners);
  }

  private buildReels(): void {
    const { w, h } = cellSize();
    for (let i = 0; i < VIEW.reels; i++) {
      const reel = new Reel({
        reelIndex: i,
        cellW: w,
        cellH: h,
        initialStop: Math.floor(Math.random() * 100),
      });
      reel.x = VIEW.reelArea.x + i * (w + VIEW.reelGap);
      reel.y = VIEW.reelArea.y;
      this.reels.push(reel);
      this.root.addChild(reel);
    }
    if (this.state.mode === "free") {
      for (const r of this.reels) r.setMode("free");
    }
  }

  private buildOverlay(): void {
    this.winLines = new WinLinesView(VIEW.reelGap);
    this.winLines.x = VIEW.reelArea.x;
    this.winLines.y = VIEW.reelArea.y;
    this.root.addChild(this.winLines);
  }

  private buildUI(): void {
    this.ui = new UIPanel(VIEW.bottomPanel.width, VIEW.bottomPanel.height, {
      onSpin: () => this.requestSpin(),
      onTogglePaytable: () => { this.paytable.visible = !this.paytable.visible; },
      onBetStep: (delta) => this.stepBet(delta),
    });
    this.ui.x = VIEW.bottomPanel.x;
    this.ui.y = VIEW.bottomPanel.y;
    this.root.addChild(this.ui);
  }

  private stepBet(delta: 1 | -1): void {
    if (this.state.spinning) return;
    if (this.state.freespinsRemaining > 0) return;
    const next = Math.max(0, Math.min(BET_STEPS.length - 1, this.state.betIndex + delta));
    if (next === this.state.betIndex) return;
    this.state.betIndex = next;
    BET.betPerLine = BET_STEPS[next];
    this.refreshUI();
  }

  private buildPaytable(): void {
    this.paytable = new PaytableView(VIEW.designWidth, VIEW.designHeight);
    this.root.addChild(this.paytable);
  }

  private refreshUI(): void {
    this.ui.setBalance(this.state.balance);
    this.ui.setBet(BET.betPerLine, BET.total);
    this.ui.setFreespins(this.state.freespinsRemaining);
    this.emitState();
  }

  private tick(dtMs: number): void {
    for (const r of this.reels) r.update(dtMs);
  }

  private requestSpin(): void {
    if (this.state.spinning) return;
    if (this.state.mode === "base" && this.state.balance < BET.total) {
      this.ui.setMessage("Not enough balance.");
      return;
    }
    this.startSpinFlow();
  }

  private async startSpinFlow(): Promise<void> {
    this.state.presentToken++;
    const myToken = this.state.presentToken;
    this.state.spinning = true;
    this.ui.setSpinning(true);
    this.ui.setMessage("");
    this.winLines.clear();
    this.resetTileVisuals();

    if (this.state.mode === "base") {
      this.state.balance = roundCoins(this.state.balance - BET.total);
    }
    this.ui.setWin(0);
    this.refreshUI();

    const result = spin({
      rng: Math.random,
      betPerLine: BET.betPerLine,
      lines: BET.lines,
      mode: this.state.mode,
    });

    for (const r of this.reels) r.startSpin();
    await new Promise((res) => setTimeout(res, 300));

    let pendingStops = this.reels.length;
    const reelStopped = new Promise<void>((resolve) => {
      for (let i = 0; i < this.reels.length; i++) {
        const reel = this.reels[i];
        reel.onStopped = () => {
          pendingStops--;
          if (pendingStops === 0) resolve();
        };
        reel.stopAt(result.stops[i], 350 + i * 180);
      }
    });

    await reelStopped;
    if (myToken !== this.state.presentToken) return;

    this.handleSpinResult(result);

    this.state.spinning = false;
    this.ui.setSpinning(false);
    this.refreshUI();

    void this.runWinPresentation(result, myToken);

    if (this.state.freespinsRemaining > 0) {
      setTimeout(() => {
        if (myToken !== this.state.presentToken) return;
        this.startSpinFlow();
      }, this.presentationDuration(result));
    } else if (this.state.mode === "free") {
      setTimeout(() => {
        if (myToken !== this.state.presentToken) return;
        this.state.mode = "base";
        for (const r of this.reels) r.setMode("base");
        this.ui.setMessage(
          `Freespins finished — total FS win ${roundCoins(this.state.freespinTotalWin)}`
        );
        this.state.freespinTotalWin = 0;
        this.emitState();
      }, this.presentationDuration(result));
    }
  }

  /**
   * Returns how long the auto-advance flow should wait before kicking
   * off the next freespin / closing FS mode. Quick when there is no
   * win to show; otherwise we let the all-lines phase play once.
   */
  private presentationDuration(result: SpinResult): number {
    if (result.totalWin === 0 && !result.scatter) return 350;
    return 1700;
  }

  private handleSpinResult(result: SpinResult): void {
    const win = roundCoins(result.totalWin);
    this.state.balance = roundCoins(this.state.balance + win);
    this.ui.setWin(win);
    if (this.state.mode === "free") this.state.freespinTotalWin = roundCoins(this.state.freespinTotalWin + win);
    if (this.state.mode === "free") {
      this.state.freespinsRemaining--;
    }

    if (result.triggeredFreespins > 0) {
      this.state.freespinsRemaining += result.triggeredFreespins;
      this.state.freespinsAwarded += result.triggeredFreespins;
      const trigger = `Freespins triggered: +${result.triggeredFreespins} (${result.scatter?.count} FS scatters)`;
      this.ui.setMessage(trigger);
      if (this.state.mode === "base") {
        this.state.mode = "free";
        for (const r of this.reels) r.setMode("free");
      }
    } else if (win > 0) {
      this.ui.setMessage(`Win ${win}!`);
    }
  }

  /**
   * Continuous post-spin presentation:
   *   1. Show ALL winning lines simultaneously with the TOTAL win for ~1.6s.
   *   2. Then loop forever (until interrupted) over each individual win,
   *      showing only that line / scatter and its OWN payout.
   *
   * `token` ties the cycle to a specific spin; if presentToken changes
   * (because the next spin started), the cycle bails out cleanly.
   */
  private async runWinPresentation(result: SpinResult, token: number): Promise<void> {
    if (result.totalWin === 0 && !result.scatter) {
      this.resetTileVisuals();
      return;
    }

    const focuses: Array<{ focus: Focus; coins: number }> = [];
    for (const lw of result.lineWins) {
      focuses.push({ focus: { kind: "line", line: lw }, coins: roundCoins(lw.payout * BET.betPerLine) });
    }
    if (result.scatter) {
      focuses.push({ focus: { kind: "scatter", scatter: result.scatter }, coins: roundCoins(result.scatter.payout) });
    }

    this.winLines.showAll(result.lineWins, result.scatter, roundCoins(result.totalWin));
    const allTiles = this.collectAllWinningTiles(result.lineWins, result.scatter);
    this.dimNonWinning(allTiles);
    await this.pulseTiles(allTiles, 1500, token);
    if (token !== this.state.presentToken) return;

    if (focuses.length === 0) return;

    let i = 0;
    while (token === this.state.presentToken) {
      const f = focuses[i % focuses.length];
      this.winLines.showOne(f.focus, f.coins);
      const tiles = this.collectFocusTiles(f.focus);
      this.dimNonWinning(tiles);
      await this.pulseTiles(tiles, 1100, token);
      i++;
    }
  }

  private collectAllWinningTiles(
    lineWins: LineWin[],
    scatter: ScatterWin | null
  ): Array<[number, number]> {
    const seen = new Set<string>();
    const out: Array<[number, number]> = [];
    const add = (r: number, row: number) => {
      const k = `${r},${row}`;
      if (!seen.has(k)) { seen.add(k); out.push([r, row]); }
    };
    for (const w of lineWins) {
      for (const [r, row] of w.positions.slice(0, w.count)) add(r, row);
    }
    if (scatter) {
      for (const [r, row] of scatter.positions) add(r, row);
    }
    return out;
  }

  private collectFocusTiles(focus: Focus): Array<[number, number]> {
    if (focus.kind === "line") {
      return focus.line.positions
        .slice(0, focus.line.count)
        .map(([r, row]) => [r, row] as [number, number]);
    }
    return focus.scatter.positions.map(([r, row]) => [r, row] as [number, number]);
  }

  private dimNonWinning(active: Array<[number, number]>): void {
    const set = new Set(active.map(([r, row]) => `${r},${row}`));
    if (set.size === 0) {
      this.resetTileVisuals();
      return;
    }
    for (let r = 0; r < this.reels.length; r++) {
      for (let row = 0; row < ROWS; row++) {
        const tile = this.reels[r].getVisibleTile(row);
        const on = set.has(`${r},${row}`);
        tile.setHighlighted(on);
        if (!on) tile.scale.set(1);
      }
    }
  }

  private resetTileVisuals(): void {
    for (let r = 0; r < this.reels.length; r++) {
      for (let row = 0; row < ROWS; row++) {
        const tile = this.reels[r].getVisibleTile(row);
        tile.setHighlighted(true);
        tile.scale.set(1);
      }
    }
  }

  /**
   * Pulse-scale a list of tiles for `durationMs`. Resolves when the
   * duration elapses or when the presentation token changes.
   */
  private pulseTiles(
    tiles: Array<[number, number]>,
    durationMs: number,
    token: number
  ): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      const animate = (now: number) => {
        if (token !== this.state.presentToken) {
          for (const [r, row] of tiles) {
            const tile = this.reels[r].getVisibleTile(row);
            tile.scale.set(1);
          }
          return resolve();
        }
        const t = (now - start) / durationMs;
        const phase = (Math.sin(t * Math.PI * 4) + 1) / 2;
        const scale = 1 + 0.08 * phase;
        for (const [r, row] of tiles) {
          const tile = this.reels[r].getVisibleTile(row);
          tile.scale.set(scale);
        }
        if (t >= 1) {
          for (const [r, row] of tiles) {
            const tile = this.reels[r].getVisibleTile(row);
            tile.scale.set(1);
          }
          resolve();
        } else {
          requestAnimationFrame(animate);
        }
      };
      requestAnimationFrame(animate);
    });
  }
}

