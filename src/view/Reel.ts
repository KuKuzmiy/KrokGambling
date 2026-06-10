/**
 * Continuous-strip reel for BATTERY CHARGE 20 VOLT.
 *
 * Design:
 *   The reel renders a single tall vertical Container ("strip") that
 *   holds a long contiguous slice of the actual reel stripe. During a
 *   spin the strip is simply translated downward each frame; when its
 *   top crosses a wrap threshold we shift the whole strip up by one
 *   stripe length so the same content appears to keep flowing forever.
 *
 *   Because the player sees one rigid object translating, there is no
 *   recycling pop and no per-tile shake — the spin feels like a real
 *   physical reel sliding past.
 *
 * Stop / snap:
 *   When stopAt(target, delay) is called we compute the exact strip-y
 *   that places the target window inside the visible 3-row area and
 *   ease the strip onto that y with a small overshoot ("bounce").
 *
 * The visible 3 tiles are queried via getVisibleTile(row); we keep an
 * internal map from row -> child index so consumers (Game) can pulse,
 * dim, or scale them without knowing about the strip.
 */

import { Container, Graphics } from "pixi.js";
import { ROWS } from "../game/config";
import type { SymbolId } from "../game/config";
import { BASE_REELS, FREE_REELS } from "../game/reels";
import { SymbolView } from "./SymbolView";

export interface ReelOptions {
  reelIndex: number;
  cellW: number;
  cellH: number;
  initialStop: number;
}

const VISIBLE = ROWS;

/** How many copies of the stripe we lay out vertically inside the strip. */
const STRIPE_REPEATS = 2;
/** Extra rows of padding above the visible window so the strip already
 *  has content visible while sliding. */
const TOP_PAD_ROWS = 2;
/** Extra rows of padding below the visible window for the same reason. */
const BOTTOM_PAD_ROWS = 2;

type State = "idle" | "accelerating" | "spinning" | "decelerating" | "snapping";

export class Reel extends Container {
  private strip: Container;
  private tiles: SymbolView[] = [];
  private mask_: Graphics;

  private state: State = "idle";
  private velocity = 0;
  private readonly maxVelocity = 2.6;
  private readonly accel = 0.012;
  private readonly decel = 0.0035;
  private readonly snapVelocity = 0.55;

  private cellH: number;
  private cellW: number;
  reelIndex: number;
  private mode_: "base" | "free" = "base";

  /** Logical stripe length used to wrap the strip y. */
  private stripeLen = 0;
  /** Current stop index (visible top row maps to this stripe index). */
  private stop_ = 0;

  private pendingStop: number | null = null;
  private snapStartT = 0;
  private snapDuration = 320;
  private snapFromY = 0;
  private snapTargetY = 0;
  /** Small overshoot that rebounds — adds physical feel at the stop. */
  private snapOvershootPx = 0;

  onStopped?: () => void;

  constructor(opts: ReelOptions) {
    super();
    this.reelIndex = opts.reelIndex;
    this.cellH = opts.cellH;
    this.cellW = opts.cellW;
    this.stop_ = opts.initialStop;

    this.mask_ = new Graphics()
      .rect(0, 0, opts.cellW, opts.cellH * VISIBLE)
      .fill(0xffffff);
    this.addChild(this.mask_);
    this.mask = this.mask_;

    this.strip = new Container();
    this.addChild(this.strip);

    this.rebuildStrip();
    this.alignStripToStop(this.stop_);
  }

  // --------------------------------------------------------------- helpers

  private currentStripe(): SymbolId[] {
    return this.mode_ === "free" ? FREE_REELS[this.reelIndex] : BASE_REELS[this.reelIndex];
  }

  /** Build all symbol tiles inside the strip from the current stripe. */
  private rebuildStrip(): void {
    for (const t of this.tiles) this.strip.removeChild(t);
    this.tiles = [];

    const stripe = this.currentStripe();
    this.stripeLen = stripe.length;
    const total = TOP_PAD_ROWS + this.stripeLen * STRIPE_REPEATS + BOTTOM_PAD_ROWS;

    for (let i = 0; i < total; i++) {
      const stripeIdx = ((i - TOP_PAD_ROWS) % this.stripeLen + this.stripeLen) % this.stripeLen;
      const tile = new SymbolView(stripe[stripeIdx], this.cellW - 8, this.cellH - 8);
      tile.x = 4;
      tile.y = i * this.cellH + 4;
      this.tiles.push(tile);
      this.strip.addChild(tile);
    }
  }

  /** Place the strip so that the visible window starts at stripe[stop]. */
  private alignStripToStop(stop: number): void {
    const len = this.stripeLen;
    const s = ((stop % len) + len) % len;
    this.stop_ = s;
    this.strip.y = -((TOP_PAD_ROWS + s) * this.cellH);
    this.normaliseStripY();
  }

  /**
   * Keep `strip.y` inside a stable range to avoid drift over long spins.
   * Because the strip contains STRIPE_REPEATS contiguous copies of the
   * stripe, shifting `strip.y` by ±(stripeLen * cellH) does not change
   * what the player sees — we just teleport the strip back inside the
   * window by one period.
   */
  private normaliseStripY(): void {
    const period = this.stripeLen * this.cellH;
    const minY = -((TOP_PAD_ROWS + this.stripeLen) * this.cellH);
    const maxY = -(TOP_PAD_ROWS * this.cellH);
    while (this.strip.y < minY) this.strip.y += period;
    while (this.strip.y > maxY) this.strip.y -= period;
  }

  // --------------------------------------------------------------- API

  setMode(mode: "base" | "free"): void {
    if (this.mode_ === mode) return;
    this.mode_ = mode;
    if (this.state === "idle") {
      this.rebuildStrip();
      this.alignStripToStop(this.stop_);
    }
  }

  /** Place reel statically at `stop` (no animation). */
  placeAtStop(stop: number): void {
    this.alignStripToStop(stop);
    for (const t of this.tiles) {
      t.scale.set(1);
      t.setHighlighted(true);
    }
  }

  startSpin(): void {
    this.state = "accelerating";
    this.velocity = 0;
    this.pendingStop = null;
    for (const t of this.tiles) {
      t.scale.set(1);
      t.setHighlighted(true);
    }
  }

  stopAt(targetStop: number, delayMs: number): void {
    setTimeout(() => this.requestStop(targetStop), delayMs);
  }

  private requestStop(targetStop: number): void {
    if (this.state === "idle") {
      this.placeAtStop(targetStop);
      this.onStopped?.();
      return;
    }
    this.pendingStop = ((targetStop % this.stripeLen) + this.stripeLen) % this.stripeLen;
    this.state = "decelerating";
  }

  /**
   * Once we've decelerated below the snap threshold, ease the remaining
   * (≤ one cell) distance into perfect alignment with stripe[pendingStop].
   * The snap is purely a cosmetic settle — short, small, with a touch
   * of overshoot for physicality.
   */
  private beginSnap(): void {
    if (this.pendingStop === null) return;
    const period = this.stripeLen * this.cellH;
    const aligned = -((TOP_PAD_ROWS + this.pendingStop) * this.cellH);
    const currentY = this.strip.y;

    let delta = aligned - currentY;
    while (delta < 0) delta += period;
    if (delta > this.cellH * 0.6) delta -= this.cellH;
    delta += this.cellH;

    this.snapFromY = currentY;
    this.snapTargetY = currentY + delta;
    this.snapDuration = 260;
    this.snapOvershootPx = Math.min(this.cellH * 0.14, 12);
    this.snapStartT = 0;
    this.state = "snapping";
  }

  // --------------------------------------------------------------- update

  update(dtMs: number): void {
    if (this.state === "idle" || dtMs <= 0) return;

    if (this.state === "accelerating") {
      this.velocity = Math.min(this.velocity + this.accel * dtMs, this.maxVelocity);
      if (this.velocity >= this.maxVelocity) this.state = "spinning";
      this.translateStrip(this.velocity * dtMs);
      return;
    }

    if (this.state === "spinning") {
      this.translateStrip(this.velocity * dtMs);
      return;
    }

    if (this.state === "decelerating") {
      this.velocity = Math.max(this.velocity - this.decel * dtMs, this.snapVelocity);
      this.translateStrip(this.velocity * dtMs);
      if (this.velocity <= this.snapVelocity + 0.001) {
        this.beginSnap();
      }
      return;
    }

    if (this.state === "snapping") {
      this.snapStartT += dtMs;
      const u = Math.min(this.snapStartT / this.snapDuration, 1);
      const eased = 1 - Math.pow(1 - u, 3);
      const baseY = this.snapFromY + (this.snapTargetY - this.snapFromY) * eased;
      const overshoot = this.computeOvershoot(u) * this.snapOvershootPx;
      this.strip.y = baseY + overshoot;
      this.normaliseStripY();
      if (u >= 1) {
        this.state = "idle";
        this.velocity = 0;
        if (this.pendingStop !== null) {
          this.placeAtStop(this.pendingStop);
          this.pendingStop = null;
        }
        this.onStopped?.();
      }
      return;
    }
  }

  /**
   * Translate the strip downward by `delta`, keeping `strip.y` bounded
   * within one stripe length. Because the strip already contains the
   * full stripe content, no tile updates are required.
   */
  private translateStrip(delta: number): void {
    if (delta === 0) return;
    this.strip.y += delta;
    this.normaliseStripY();
  }

  /** Bounce envelope at the very end of the snap (last 25 % of u). */
  private computeOvershoot(u: number): number {
    if (u < 0.75) return 0;
    const v = (u - 0.75) / 0.25;
    return -Math.sin(v * Math.PI);
  }

  // --------------------------------------------------------------- access

  /** SymbolView currently shown at `row` (0..ROWS-1). */
  getVisibleTile(row: number): SymbolView {
    const idx = TOP_PAD_ROWS + this.stop_ + row;
    if (idx >= 0 && idx < this.tiles.length) return this.tiles[idx];
    const safe = ((idx % this.tiles.length) + this.tiles.length) % this.tiles.length;
    return this.tiles[safe];
  }
}
