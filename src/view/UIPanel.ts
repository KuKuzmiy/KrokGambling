/**
 * Bottom UI panel: balance / bet selector / win / freespins / spin button.
 *
 * Colours come from the central battery palette so the chassis stays
 * grey, the win counter is yellow (mid charge), the freespins counter
 * is red (alert), and the spin button is green/yellow on the active
 * state to read as "good to go".
 *
 * The bet field is a 3-element selector (◀ value ▶) that cycles
 * through the predefined BET_STEPS ladder.
 */

import { Container, Graphics, Text } from "pixi.js";
import { formatCoins } from "../game/config";
import { FONT, MONO, PALETTE } from "./theme";

export interface UIPanelEvents {
  onSpin: () => void;
  onTogglePaytable: () => void;
  /** Step the bet up (+1) or down (-1) in BET_STEPS. */
  onBetStep: (delta: 1 | -1) => void;
}

const labelStyle = {
  fontFamily: FONT,
  fontSize: 11,
  fill: PALETTE.textMuted,
  letterSpacing: 3,
} as const;

const valueStyle = {
  fontFamily: MONO,
  fontWeight: "800" as const,
  fontSize: 26,
  fill: PALETTE.textPrimary,
};

export class UIPanel extends Container {
  private balanceText: Text;
  private betText: Text;
  private betSubText: Text;
  private betLeftBtn: Container;
  private betRightBtn: Container;
  private winText: Text;
  private fsText: Text;
  private spinBtn: Container;
  private spinLabel: Text;
  private spinBtnBg: Graphics;
  private events: UIPanelEvents;
  private spinning = false;
  private freespinsRemaining = 0;
  private msgText: Text;

  private spinBtnW = 140;
  private spinBtnH = 68;

  constructor(width: number, height: number, events: UIPanelEvents) {
    super();
    this.events = events;

    const bg = new Graphics();
    bg.roundRect(0, 0, width, height, 16)
      .fill({ color: PALETTE.bgPanel, alpha: 0.95 });
    bg.roundRect(0, 0, width, height, 16)
      .stroke({ color: PALETTE.border, width: 2 });
    this.addChild(bg);

    const accent = new Graphics();
    accent.roundRect(10, 10, 4, height - 20, 2).fill(PALETTE.green);
    this.addChild(accent);

    const spinBtnW = 140;
    const spinBtnH = 68;
    const ptBtnW = 110;
    const ptBtnH = 34;

    const rightBlockW = spinBtnW + 12 + ptBtnW + 14;
    const leftPad = 22;
    const rightPad = 16;
    const cellGap = 8;
    const cellsArea = width - leftPad - rightBlockW - rightPad;

    const balanceW = Math.floor(cellsArea * 0.26);
    const betW = Math.floor(cellsArea * 0.30);
    const winW = Math.floor(cellsArea * 0.22);
    const fsW = cellsArea - balanceW - betW - winW - cellGap * 3;
    const cellH = Math.min(64, height - 20);
    const cellY = (height - cellH) / 2;

    let cx = leftPad;

    const balanceCell = this.makeStat("BALANCE", "0", PALETTE.textPrimary, balanceW, cellH);
    balanceCell.x = cx;
    balanceCell.y = cellY;
    this.balanceText = (balanceCell as Container & { _value: Text })._value;
    this.addChild(balanceCell);
    cx += balanceW + cellGap;

    const betUI = this.makeBetCell(betW, cellH);
    betUI.container.x = cx;
    betUI.container.y = cellY;
    this.betText = betUI.value;
    this.betSubText = betUI.sub;
    this.betLeftBtn = betUI.leftBtn;
    this.betRightBtn = betUI.rightBtn;
    this.addChild(betUI.container);
    cx += betW + cellGap;

    const winCell = this.makeStat("WIN", "0", PALETTE.yellow, winW, cellH);
    winCell.x = cx;
    winCell.y = cellY;
    this.winText = (winCell as Container & { _value: Text })._value;
    this.addChild(winCell);
    cx += winW + cellGap;

    const fsCell = this.makeStat("FREESPINS", "—", PALETTE.red, fsW, cellH);
    fsCell.x = cx;
    fsCell.y = cellY;
    this.fsText = (fsCell as Container & { _value: Text })._value;
    this.addChild(fsCell);

    this.msgText = new Text({
      text: "",
      style: {
        fontFamily: FONT,
        fontWeight: "700",
        fontSize: 11,
        fill: PALETTE.green,
        letterSpacing: 2,
      },
    });
    this.msgText.x = leftPad;
    this.msgText.y = height - 16;
    this.addChild(this.msgText);

    const ptBtn = this.makeSecondaryButton("PAYTABLE", ptBtnW, ptBtnH,
      () => this.events.onTogglePaytable());
    ptBtn.x = width - rightPad - spinBtnW - 12 - ptBtnW;
    ptBtn.y = (height - ptBtnH) / 2;
    this.addChild(ptBtn);

    this.spinBtn = new Container();
    this.spinBtnBg = new Graphics();
    this.spinLabel = new Text({
      text: "SPIN",
      style: {
        fontFamily: FONT,
        fontWeight: "900",
        fontSize: 24,
        fill: PALETTE.black,
        letterSpacing: 5,
      },
    });
    this.spinLabel.anchor.set(0.5);
    this.spinBtn.addChild(this.spinBtnBg, this.spinLabel);
    this.spinBtnW = spinBtnW;
    this.spinBtnH = spinBtnH;
    this.drawSpinBtn();
    this.spinBtn.x = width - rightPad - spinBtnW;
    this.spinBtn.y = (height - spinBtnH) / 2;
    this.spinBtn.eventMode = "static";
    this.spinBtn.cursor = "pointer";
    this.spinBtn.on("pointertap", () => {
      if (!this.spinning) this.events.onSpin();
    });
    this.addChild(this.spinBtn);
  }

  // ------------------------------------------------------------- bet cell

  private makeBetCell(w: number, h: number): {
    container: Container;
    value: Text;
    sub: Text;
    leftBtn: Container;
    rightBtn: Container;
  } {
    const c = new Container();

    const bg = new Graphics()
      .roundRect(0, 0, w, h, 10).fill(PALETTE.bgCard)
      .roundRect(0, 0, w, h, 10).stroke({ color: PALETTE.borderSoft, width: 1 });
    c.addChild(bg);

    const lbl = new Text({
      text: "BET / LINE",
      style: { ...labelStyle, fontSize: 9, letterSpacing: 2 },
    });
    lbl.anchor.set(0.5, 0);
    lbl.x = w / 2;
    lbl.y = 8;
    c.addChild(lbl);

    const arrowW = 22;
    const arrowH = h - 26;

    const leftBtn = this.makeArrowButton("◀", arrowW, arrowH,
      () => this.events.onBetStep(-1));
    leftBtn.x = 8;
    leftBtn.y = (h - arrowH) / 2 + 4;
    c.addChild(leftBtn);

    const rightBtn = this.makeArrowButton("▶", arrowW, arrowH,
      () => this.events.onBetStep(+1));
    rightBtn.x = w - arrowW - 8;
    rightBtn.y = (h - arrowH) / 2 + 4;
    c.addChild(rightBtn);

    const value = new Text({
      text: "0",
      style: { ...valueStyle, fontSize: 18 },
    });
    value.anchor.set(0.5, 0);
    value.x = w / 2;
    value.y = 22;
    c.addChild(value);

    const sub = new Text({
      text: "",
      style: {
        fontFamily: MONO,
        fontWeight: "700",
        fontSize: 10,
        fill: PALETTE.textMuted,
        letterSpacing: 1,
      },
    });
    sub.anchor.set(0.5, 0);
    sub.x = w / 2;
    sub.y = 44;
    c.addChild(sub);

    return { container: c, value, sub, leftBtn, rightBtn };
  }

  private makeArrowButton(
    glyph: string, w: number, h: number, onTap: () => void
  ): Container {
    const c = new Container();
    const bg = new Graphics()
      .roundRect(0, 0, w, h, 6).fill(PALETTE.bgCardAlt)
      .roundRect(0, 0, w, h, 6).stroke({ color: PALETTE.border, width: 1 });
    const t = new Text({
      text: glyph,
      style: {
        fontFamily: FONT, fontWeight: "900",
        fontSize: 14, fill: PALETTE.yellow,
      },
    });
    t.anchor.set(0.5);
    t.x = w / 2;
    t.y = h / 2;
    c.addChild(bg, t);
    c.eventMode = "static";
    c.cursor = "pointer";
    c.on("pointertap", onTap);
    c.on("pointerover", () => { bg.clear()
      .roundRect(0, 0, w, h, 6).fill(PALETTE.yellowDeep)
      .roundRect(0, 0, w, h, 6).stroke({ color: PALETTE.yellow, width: 1 });
      t.style.fill = PALETTE.black;
    });
    c.on("pointerout", () => { bg.clear()
      .roundRect(0, 0, w, h, 6).fill(PALETTE.bgCardAlt)
      .roundRect(0, 0, w, h, 6).stroke({ color: PALETTE.border, width: 1 });
      t.style.fill = PALETTE.yellow;
    });
    return c;
  }

  // ------------------------------------------------------------- helpers

  private makeStat(
    label: string, value: string, valueColor: number,
    w: number, h: number
  ): Container {
    const c = new Container();

    const bg = new Graphics()
      .roundRect(0, 0, w, h, 10).fill(PALETTE.bgCard)
      .roundRect(0, 0, w, h, 10).stroke({ color: PALETTE.borderSoft, width: 1 });
    c.addChild(bg);

    const lbl = new Text({
      text: label,
      style: { ...labelStyle, fontSize: 9, letterSpacing: 2 },
    });
    lbl.x = 10;
    lbl.y = 8;
    c.addChild(lbl);

    const val = new Text({
      text: value,
      style: { ...valueStyle, fill: valueColor, fontSize: 22 },
    });
    val.x = 10;
    val.y = 24;
    c.addChild(val);

    (c as Container & { _value: Text })._value = val;
    return c;
  }

  private makeSecondaryButton(
    label: string, w: number, h: number, onTap: () => void
  ): Container {
    const c = new Container();
    const bg = new Graphics()
      .roundRect(0, 0, w, h, 10).fill(PALETTE.bgCard)
      .roundRect(0, 0, w, h, 10).stroke({ color: PALETTE.yellow, width: 2 });
    const t = new Text({
      text: label,
      style: {
        fontFamily: FONT, fontWeight: "800",
        fontSize: 12, fill: PALETTE.yellow,
        letterSpacing: 3,
      },
    });
    t.anchor.set(0.5);
    t.x = w / 2;
    t.y = h / 2;
    c.addChild(bg, t);
    c.eventMode = "static";
    c.cursor = "pointer";
    c.on("pointertap", onTap);
    c.on("pointerover", () => { bg.clear()
      .roundRect(0, 0, w, h, 10).fill(PALETTE.yellowDeep)
      .roundRect(0, 0, w, h, 10).stroke({ color: PALETTE.yellow, width: 2 });
      t.style.fill = PALETTE.black;
    });
    c.on("pointerout", () => { bg.clear()
      .roundRect(0, 0, w, h, 10).fill(PALETTE.bgCard)
      .roundRect(0, 0, w, h, 10).stroke({ color: PALETTE.yellow, width: 2 });
      t.style.fill = PALETTE.yellow;
    });
    return c;
  }

  private drawSpinBtn(): void {
    this.spinBtnBg.clear();
    const w = this.spinBtnW;
    const h = this.spinBtnH;
    const ringColor = this.spinning ? PALETTE.border : PALETTE.greenSoft;
    const fill = this.spinning
      ? PALETTE.bgCardAlt
      : (this.freespinsRemaining > 0 ? PALETTE.red : PALETTE.green);
    this.spinBtnBg
      .roundRect(0, 0, w, h, 18).fill(fill)
      .roundRect(0, 0, w, h, 18).stroke({ color: ringColor, width: 3, alpha: 0.7 });

    this.spinLabel.x = w / 2;
    this.spinLabel.y = h / 2;
    this.spinLabel.style.fill = this.spinning ? PALETTE.textMuted : PALETTE.black;
    this.spinLabel.text = this.freespinsRemaining > 0
      ? `FS ${this.freespinsRemaining}`
      : (this.spinning ? "..." : "SPIN");
  }

  // ------------------------------------------------------------- public API

  setSpinning(on: boolean): void {
    this.spinning = on;
    this.drawSpinBtn();
    this.setBetButtonsEnabled(!on && this.freespinsRemaining === 0);
  }

  setBalance(v: number): void { this.balanceText.text = formatCoins(v); }
  setBet(perLine: number, total: number): void {
    this.betText.text = formatCoins(perLine);
    this.betSubText.text = `TOTAL ${formatCoins(total)}`;
  }
  setWin(v: number): void { this.winText.text = formatCoins(v); }
  setFreespins(v: number): void {
    this.freespinsRemaining = v;
    this.fsText.text = v > 0 ? String(v) : "—";
    this.drawSpinBtn();
    this.setBetButtonsEnabled(!this.spinning && v === 0);
  }
  setMessage(msg: string): void { this.msgText.text = msg; }

  /** Soft-disable the bet arrow buttons during spin / freespin auto-play. */
  private setBetButtonsEnabled(on: boolean): void {
    const a = on ? 1 : 0.35;
    this.betLeftBtn.alpha = a;
    this.betRightBtn.alpha = a;
    this.betLeftBtn.eventMode = on ? "static" : "none";
    this.betRightBtn.eventMode = on ? "static" : "none";
    this.betLeftBtn.cursor = on ? "pointer" : "not-allowed";
    this.betRightBtn.cursor = on ? "pointer" : "not-allowed";
  }
}
