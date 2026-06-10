/**
 * Placeholder symbol tile.
 *
 * Each symbol is rendered as a coloured rounded chip with a short glyph
 * and the symbol's name underneath. Colours come from the central
 * theme (battery palette: grey / red / yellow / green) so swapping the
 * palette here recolours every reel and paytable instance at once.
 *
 * Designed to be replaced with sprite art later — the public API
 * (constructor + setSymbol + setHighlighted) stays stable.
 */

import { Container, Graphics, Text } from "pixi.js";
import { SYMBOLS, type SymbolId } from "../game/config";
import { FONT, PALETTE, SYMBOL_COLOR } from "./theme";

export class SymbolView extends Container {
  private bg: Graphics;
  private inner: Graphics;
  private glyphText: Text;
  private nameText: Text;
  private _symbolId: SymbolId;
  private w: number;
  private h: number;

  constructor(symbolId: SymbolId, width: number, height: number) {
    super();
    this._symbolId = symbolId;
    this.w = width;
    this.h = height;

    this.bg = new Graphics();
    this.inner = new Graphics();

    this.glyphText = new Text({
      text: "",
      style: {
        fontFamily: FONT,
        fontWeight: "900",
        fontSize: Math.floor(height * 0.3),
        fill: PALETTE.black,
        align: "center",
      },
    });
    this.glyphText.anchor.set(0.5);

    this.nameText = new Text({
      text: "",
      style: {
        fontFamily: FONT,
        fontWeight: "700",
        fontSize: Math.floor(height * 0.1),
        fill: PALETTE.black,
        align: "center",
        letterSpacing: 2,
      },
    });
    this.nameText.anchor.set(0.5);

    this.addChild(this.bg, this.inner, this.glyphText, this.nameText);
    this.draw();
    this.setSymbol(symbolId);
  }

  get symbolId(): SymbolId {
    return this._symbolId;
  }

  setSymbol(symbolId: SymbolId): void {
    this._symbolId = symbolId;
    const def = SYMBOLS[symbolId];
    const color = SYMBOL_COLOR[symbolId];
    const { w, h } = this;
    const pad = Math.min(w, h) * 0.08;

    this.inner.clear();

    if (def.isWild) {
      this.inner.roundRect(pad, pad, w - pad * 2, h - pad * 2, 14).fill(color);
      this.inner.roundRect(pad + 4, pad + 4, w - pad * 2 - 8, h - pad * 2 - 8, 10)
        .stroke({ color: PALETTE.black, width: 2, alpha: 0.55 });
    } else if (def.isScatter) {
      this.inner.roundRect(pad, pad, w - pad * 2, h - pad * 2, 14).fill(PALETTE.bgDeep);
      this.inner.roundRect(pad, pad, w - pad * 2, h - pad * 2, 14).stroke({ color, width: 4 });
      this.inner.roundRect(pad + 5, pad + 5, w - pad * 2 - 10, h - pad * 2 - 10, 10)
        .stroke({ color, width: 1, alpha: 0.5 });
    } else {
      this.inner.roundRect(pad, pad, w - pad * 2, h - pad * 2, 14).fill(color);
    }

    const isDarkSymbol = def.isScatter;
    const glyphFill = isDarkSymbol ? color : PALETTE.black;
    const nameFill = isDarkSymbol ? color : PALETTE.black;

    this.glyphText.text = def.glyph;
    this.glyphText.style.fill = glyphFill;
    this.nameText.text = def.name.toUpperCase();
    this.nameText.style.fill = nameFill;
  }

  private draw(): void {
    const { w, h } = this;
    this.bg.clear();
    this.bg.roundRect(0, 0, w, h, 16).fill(PALETTE.bgCard);
    this.bg.roundRect(0, 0, w, h, 16).stroke({ color: PALETTE.border, width: 2 });

    this.glyphText.x = w / 2;
    this.glyphText.y = h / 2 - h * 0.06;
    this.nameText.x = w / 2;
    this.nameText.y = h / 2 + h * 0.32;
  }

  /** Dim non-winning tiles during the win presentation. */
  setHighlighted(on: boolean): void {
    this.alpha = on ? 1 : 0.4;
  }
}
