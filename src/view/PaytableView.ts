/**
 * Paytable overlay with two scrollable tabs.
 *
 *   SYMBOLS:  every symbol with 3/4/5-of-a-kind payouts laid out as
 *             rows; WILD and FS get accented cards explaining their
 *             special role.
 *   PAYLINES: a grid of all 20 paylines drawn as miniature 5x3
 *             diagrams so the player sees exactly which cells each
 *             line covers.
 *
 * Each tab's content lives inside a Container that is masked to a
 * viewport rectangle. Mouse wheel + a draggable scrollbar handle
 * translate the content's `y`. Content height is computed when the
 * tab is built so the scrollbar can scale itself correctly.
 *
 * Colours come from the central battery palette (grey / red / yellow
 * / green) so the paytable matches the rest of the UI.
 */

import { Container, Graphics, Text, type FederatedPointerEvent } from "pixi.js";
import {
  FREESPINS, PAYLINES, PAYTABLE, REELS, ROWS,
  SCATTER_PAY, SYMBOLS, type SymbolId,
} from "../game/config";
import { SymbolView } from "./SymbolView";
import { FONT, LINE_COLORS, MONO, PALETTE } from "./theme";

const SYMBOL_ORDER: SymbolId[] = [
  "BATTERY", "BOLT", "PLUG", "BULB",
  "A", "K", "Q", "J",
];

interface ScrollableTab {
  root: Container;
  content: Container;
  contentHeight: number;
  viewportHeight: number;
  scrollY: number;
  thumb: Graphics;
  trackHeight: number;
  trackY: number;
  trackX: number;
}

export class PaytableView extends Container {
  private symbolsTab!: ScrollableTab;
  private paylinesTab!: ScrollableTab;
  private symbolsTabLabel!: Text;
  private paylinesTabLabel!: Text;
  private currentTab: "symbols" | "paylines" = "symbols";

  constructor(width: number, height: number) {
    super();
    this.visible = false;
    this.eventMode = "static";

    const overlay = new Graphics()
      .rect(0, 0, width, height)
      .fill({ color: 0x000000, alpha: 0.85 });
    overlay.eventMode = "static";
    overlay.on("pointertap", () => { this.visible = false; });
    this.addChild(overlay);

    const panelW = Math.min(1100, width - 64);
    const panelH = Math.min(640, height - 48);
    const panelX = Math.round((width - panelW) / 2);
    const panelY = Math.round((height - panelH) / 2);

    const panel = new Graphics()
      .roundRect(panelX, panelY, panelW, panelH, 22)
      .fill(PALETTE.bgPanel)
      .roundRect(panelX, panelY, panelW, panelH, 22)
      .stroke({ color: PALETTE.border, width: 2 });
    panel.eventMode = "static";
    panel.on("pointertap", (e) => e.stopPropagation());
    this.addChild(panel);

    const headerStripe = new Graphics()
      .roundRect(panelX, panelY, panelW, 70, 22)
      .fill(PALETTE.bgCard);
    headerStripe.alpha = 0.95;
    this.addChild(headerStripe);

    const accentBar = new Graphics();
    accentBar.roundRect(panelX, panelY, 6, panelH, 22).fill(PALETTE.green);
    this.addChild(accentBar);

    const title = new Text({
      text: "PAYTABLE",
      style: {
        fontFamily: FONT, fontWeight: "900",
        fontSize: 22, fill: PALETTE.yellow, letterSpacing: 8,
      },
    });
    title.x = panelX + 28;
    title.y = panelY + 18;
    this.addChild(title);

    const subtitle = new Text({
      text: "BATTERY CHARGE 20 VOLT  ·  5 REELS · 3 ROWS · 20 LINES",
      style: {
        fontFamily: FONT, fontSize: 11,
        fill: PALETTE.textMuted, letterSpacing: 3,
      },
    });
    subtitle.x = panelX + 28;
    subtitle.y = panelY + 50;
    this.addChild(subtitle);

    const close = this.makeIconButton("×", () => { this.visible = false; });
    close.x = panelX + panelW - 50;
    close.y = panelY + 18;
    this.addChild(close);

    this.symbolsTabLabel = this.makeTabLabel("SYMBOLS");
    const symbolsTabBtn = new Container();
    symbolsTabBtn.addChild(this.symbolsTabLabel);
    symbolsTabBtn.x = panelX + 28;
    symbolsTabBtn.y = panelY + 90;
    symbolsTabBtn.eventMode = "static";
    symbolsTabBtn.cursor = "pointer";
    symbolsTabBtn.on("pointertap", (e) => { e.stopPropagation(); this.showTab("symbols"); });
    this.addChild(symbolsTabBtn);

    this.paylinesTabLabel = this.makeTabLabel("PAYLINES");
    const paylinesTabBtn = new Container();
    paylinesTabBtn.addChild(this.paylinesTabLabel);
    paylinesTabBtn.x = panelX + 28 + 130;
    paylinesTabBtn.y = panelY + 90;
    paylinesTabBtn.eventMode = "static";
    paylinesTabBtn.cursor = "pointer";
    paylinesTabBtn.on("pointertap", (e) => { e.stopPropagation(); this.showTab("paylines"); });
    this.addChild(paylinesTabBtn);

    const tabUnderline = new Graphics()
      .moveTo(panelX + 28, panelY + 122)
      .lineTo(panelX + panelW - 28, panelY + 122)
      .stroke({ color: PALETTE.border, width: 1 });
    this.addChild(tabUnderline);

    const viewportX = panelX + 28;
    const viewportY = panelY + 134;
    const viewportW = panelW - 56 - 16;
    const viewportH = panelH - 134 - 24;

    this.symbolsTab = this.buildSymbolsTab(viewportX, viewportY, viewportW, viewportH);
    this.paylinesTab = this.buildPaylinesTab(viewportX, viewportY, viewportW, viewportH);
    this.addChild(this.symbolsTab.root, this.paylinesTab.root);

    this.installWheelHandler();

    this.showTab("symbols");
  }

  private makeTabLabel(text: string): Text {
    return new Text({
      text,
      style: {
        fontFamily: FONT, fontWeight: "800",
        fontSize: 13, fill: PALETTE.textMuted, letterSpacing: 4,
      },
    });
  }

  private makeIconButton(label: string, onTap: () => void): Container {
    const c = new Container();
    const bg = new Graphics()
      .roundRect(0, 0, 34, 34, 10).fill(PALETTE.bgCard)
      .roundRect(0, 0, 34, 34, 10).stroke({ color: PALETTE.border, width: 1 });
    const t = new Text({
      text: label,
      style: {
        fontFamily: FONT, fontWeight: "900",
        fontSize: 22, fill: PALETTE.textPrimary,
      },
    });
    t.anchor.set(0.5);
    t.x = 17;
    t.y = 17;
    c.addChild(bg, t);
    c.eventMode = "static";
    c.cursor = "pointer";
    c.on("pointertap", (e) => { e.stopPropagation(); onTap(); });
    return c;
  }

  private showTab(which: "symbols" | "paylines"): void {
    this.currentTab = which;
    this.symbolsTab.root.visible = which === "symbols";
    this.paylinesTab.root.visible = which === "paylines";
    this.symbolsTabLabel.style.fill = which === "symbols" ? PALETTE.yellow : PALETTE.textMuted;
    this.paylinesTabLabel.style.fill = which === "paylines" ? PALETTE.yellow : PALETTE.textMuted;
  }

  /** Mouse wheel scrolls the active tab's content and updates its thumb. */
  private installWheelHandler(): void {
    const onWheel = (e: WheelEvent) => {
      if (!this.visible) return;
      e.preventDefault();
      const tab = this.currentTab === "symbols" ? this.symbolsTab : this.paylinesTab;
      this.scrollTab(tab, e.deltaY);
    };
    window.addEventListener("wheel", onWheel, { passive: false });
  }

  private scrollTab(tab: ScrollableTab, dy: number): void {
    const maxScroll = Math.max(0, tab.contentHeight - tab.viewportHeight);
    tab.scrollY = Math.max(0, Math.min(maxScroll, tab.scrollY + dy));
    tab.content.y = tab.trackY - tab.scrollY;
    this.updateThumb(tab);
  }

  private updateThumb(tab: ScrollableTab): void {
    const maxScroll = Math.max(0, tab.contentHeight - tab.viewportHeight);
    if (maxScroll <= 0) {
      tab.thumb.visible = false;
      return;
    }
    tab.thumb.visible = true;
    const thumbH = Math.max(40, tab.trackHeight * (tab.viewportHeight / tab.contentHeight));
    const thumbY = tab.trackY + (tab.trackHeight - thumbH) * (tab.scrollY / maxScroll);
    tab.thumb.clear()
      .roundRect(tab.trackX, thumbY, 6, thumbH, 3)
      .fill(PALETTE.yellow);
  }

  private makeScrollableTab(
    x: number, y: number, w: number, h: number
  ): ScrollableTab {
    const root = new Container();

    const viewport = new Graphics().rect(x, y, w, h).fill(0xffffff);
    viewport.alpha = 0;
    root.addChild(viewport);

    const content = new Container();
    content.x = x;
    content.y = y;
    root.addChild(content);

    const mask = new Graphics().rect(x, y, w, h).fill(0xffffff);
    root.addChild(mask);
    content.mask = mask;

    const trackX = x + w + 6;
    const trackY = y;
    const trackHeight = h;
    const track = new Graphics()
      .roundRect(trackX, trackY, 6, trackHeight, 3)
      .fill(PALETTE.bgCardAlt);
    root.addChild(track);

    const thumb = new Graphics()
      .roundRect(trackX, trackY, 6, 60, 3)
      .fill(PALETTE.yellow);
    root.addChild(thumb);

    const tab: ScrollableTab = {
      root, content,
      contentHeight: 0,
      viewportHeight: h,
      scrollY: 0,
      thumb,
      trackHeight,
      trackY,
      trackX,
    };

    let dragging = false;
    let dragStartY = 0;
    let dragStartScroll = 0;
    thumb.eventMode = "static";
    thumb.cursor = "grab";
    thumb.on("pointerdown", (e: FederatedPointerEvent) => {
      dragging = true;
      dragStartY = e.global.y;
      dragStartScroll = tab.scrollY;
    });
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const maxScroll = Math.max(0, tab.contentHeight - tab.viewportHeight);
      if (maxScroll <= 0) return;
      const trackUsable = tab.trackHeight - Math.max(40, tab.trackHeight * (tab.viewportHeight / Math.max(1, tab.contentHeight)));
      const scrollPerPx = maxScroll / Math.max(1, trackUsable);
      const dy = (e.clientY - dragStartY) * scrollPerPx;
      tab.scrollY = Math.max(0, Math.min(maxScroll, dragStartScroll + dy));
      tab.content.y = y - tab.scrollY;
      this.updateThumb(tab);
    };
    const onUp = () => { dragging = false; };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    return tab;
  }

  // ----------------------------------------------------------- symbols tab

  private buildSymbolsTab(x: number, y: number, w: number, h: number): ScrollableTab {
    const tab = this.makeScrollableTab(x, y, w, h);
    const c = tab.content;
    let cy = 0;

    const colsHeader = new Graphics();
    colsHeader.roundRect(0, cy, w, 30, 8).fill(PALETTE.bgCardAlt);
    c.addChild(colsHeader);
    const headerCol = (label: string, hx: number) => {
      const t = new Text({
        text: label,
        style: {
          fontFamily: FONT, fontWeight: "800",
          fontSize: 10, fill: PALETTE.textMuted, letterSpacing: 4,
        },
      });
      t.x = hx;
      t.y = cy + 9;
      c.addChild(t);
    };
    headerCol("SYMBOL",       14);
    headerCol("3 OF A KIND",  240);
    headerCol("4 OF A KIND",  360);
    headerCol("5 OF A KIND",  480);
    headerCol("NOTES",        620);
    cy += 30 + 8;

    const cardH = 60;
    const tileSize = 46;

    const drawCard = (sym: SymbolId, special: boolean) => {
      const def = SYMBOLS[sym];
      const accent = def.isWild ? PALETTE.yellow
        : def.isScatter ? PALETTE.red
        : 0;

      const card = new Graphics()
        .roundRect(0, cy, w, cardH, 12).fill(PALETTE.bgCard)
        .roundRect(0, cy, w, cardH, 12)
        .stroke({ color: accent || PALETTE.borderSoft, width: special ? 2 : 1 });
      c.addChild(card);

      const tile = new SymbolView(sym, tileSize, tileSize);
      tile.x = 14;
      tile.y = cy + (cardH - tileSize) / 2;
      c.addChild(tile);

      const name = new Text({
        text: def.name.toUpperCase(),
        style: {
          fontFamily: FONT, fontWeight: "800",
          fontSize: 15, fill: special ? accent : PALETTE.textPrimary,
          letterSpacing: 3,
        },
      });
      name.x = 14 + tileSize + 14;
      name.y = cy + (cardH - 17) / 2;
      c.addChild(name);

      if (sym === "FS") {
        const cells = [
          { cx: 240, mult: SCATTER_PAY[3], fs: FREESPINS[3] },
          { cx: 360, mult: SCATTER_PAY[4], fs: FREESPINS[4] },
          { cx: 480, mult: SCATTER_PAY[5], fs: FREESPINS[5] },
        ];
        for (const cell of cells) {
          const t = new Text({
            text: `× ${cell.mult}\n+${cell.fs} FS`,
            style: {
              fontFamily: MONO, fontWeight: "700",
              fontSize: 13, fill: PALETTE.red, lineHeight: 16,
            },
          });
          t.x = cell.cx;
          t.y = cy + 12;
          c.addChild(t);
        }
        const note = new Text({
          text: "Scatter, pays anywhere on screen.\n3+ trigger FREE SPINS bonus.",
          style: {
            fontFamily: FONT, fontSize: 12,
            fill: PALETTE.red, lineHeight: 16,
            wordWrap: true, wordWrapWidth: w - 620,
          },
        });
        note.x = 620;
        note.y = cy + 14;
        c.addChild(note);
      } else {
        const p = sym === "WILD" ? PAYTABLE.WILD : PAYTABLE[sym];
        const cellsP = [
          { value: p[0], cx: 240, color: PALETTE.textPrimary },
          { value: p[1], cx: 360, color: PALETTE.yellow },
          { value: p[2], cx: 480, color: PALETTE.green },
        ];
        for (const cell of cellsP) {
          const v = new Text({
            text: cell.value > 0 ? `× ${cell.value}` : "—",
            style: {
              fontFamily: MONO, fontWeight: "700",
              fontSize: 17, fill: cell.value > 0 ? cell.color : PALETTE.textDim,
            },
          });
          v.x = cell.cx;
          v.y = cy + (cardH - 18) / 2;
          c.addChild(v);
        }
        const noteText = sym === "WILD"
          ? "Substitutes for any symbol except FS"
          : this.symbolNote(sym);
        const note = new Text({
          text: noteText,
          style: {
            fontFamily: FONT, fontSize: 12,
            fill: special ? accent : PALETTE.textMuted, letterSpacing: 1,
            wordWrap: true, wordWrapWidth: w - 620,
          },
        });
        note.x = 620;
        note.y = cy + (cardH - 16) / 2;
        c.addChild(note);
      }

      cy += cardH + 6;
    };

    for (const sym of SYMBOL_ORDER) drawCard(sym, false);

    cy += 6;
    const sectionLabel = new Text({
      text: "SPECIAL SYMBOLS",
      style: {
        fontFamily: FONT, fontWeight: "800",
        fontSize: 10, fill: PALETTE.textMuted, letterSpacing: 4,
      },
    });
    sectionLabel.x = 0;
    sectionLabel.y = cy;
    c.addChild(sectionLabel);
    cy += 20;

    drawCard("WILD", true);
    drawCard("FS", true);

    cy += 6;
    const rules = new Text({
      text: "WINS PAID LEFT TO RIGHT ON ADJACENT REELS, STARTING AT REEL 1.\nTHEORETICAL RTP ≈ 97.2 %",
      style: {
        fontFamily: FONT, fontSize: 11,
        fill: PALETTE.textDim, letterSpacing: 3, lineHeight: 18,
      },
    });
    rules.x = 0;
    rules.y = cy;
    c.addChild(rules);
    cy += 40;

    tab.contentHeight = cy;
    this.updateThumb(tab);
    return tab;
  }

  private symbolNote(sym: SymbolId): string {
    if (sym === "BATTERY") return "Top symbol";
    if (sym === "BOLT") return "High pay";
    if (sym === "PLUG" || sym === "BULB") return "Mid pay";
    return "Low pay";
  }

  // ---------------------------------------------------------- paylines tab

  private buildPaylinesTab(x: number, y: number, w: number, h: number): ScrollableTab {
    const tab = this.makeScrollableTab(x, y, w, h);
    const c = tab.content;

    const cols = 5;
    const gap = 14;
    const cellW = (w - gap * (cols - 1)) / cols;
    const cellH = 110;

    let cy = 0;
    for (let i = 0; i < PAYLINES.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = col * (cellW + gap);
      const ccy = cy + row * (cellH + gap);
      this.drawPaylineCard(c, i, cx, ccy, cellW, cellH);
    }
    const rows = Math.ceil(PAYLINES.length / cols);
    cy += rows * cellH + (rows - 1) * gap;

    cy += 16;
    const hint = new Text({
      text: "EACH SPIN PAYS THE BEST COMBO ON EACH OF THE 20 LINES, LEFT TO RIGHT FROM REEL 1.",
      style: {
        fontFamily: FONT, fontSize: 11,
        fill: PALETTE.textDim, letterSpacing: 3,
      },
    });
    hint.x = 0;
    hint.y = cy;
    c.addChild(hint);
    cy += 24;

    tab.contentHeight = cy;
    this.updateThumb(tab);
    return tab;
  }

  private drawPaylineCard(
    parent: Container, lineIndex: number,
    x: number, y: number, w: number, h: number
  ): void {
    const card = new Graphics()
      .roundRect(0, 0, w, h, 12).fill(PALETTE.bgCard)
      .roundRect(0, 0, w, h, 12).stroke({ color: PALETTE.borderSoft, width: 1 });
    card.x = x;
    card.y = y;
    parent.addChild(card);

    const num = new Text({
      text: String(lineIndex + 1).padStart(2, "0"),
      style: {
        fontFamily: MONO, fontWeight: "800",
        fontSize: 13, fill: LINE_COLORS[lineIndex],
      },
    });
    num.x = x + 10;
    num.y = y + 8;
    parent.addChild(num);

    const innerPadX = 10;
    const innerPadTop = 28;
    const innerPadBot = 8;
    const innerW = w - innerPadX * 2;
    const innerH = h - innerPadTop - innerPadBot;

    const grid = new Graphics();
    grid.x = x + innerPadX;
    grid.y = y + innerPadTop;
    parent.addChild(grid);

    const colW = innerW / REELS;
    const rowH = innerH / ROWS;
    const dotR = Math.min(colW, rowH) * 0.18;

    for (let r = 0; r < REELS; r++) {
      for (let row = 0; row < ROWS; row++) {
        grid.roundRect(r * colW + 1, row * rowH + 1, colW - 2, rowH - 2, 3)
          .fill({ color: PALETTE.bgPanel, alpha: 0.7 })
          .stroke({ color: PALETTE.border, width: 1, alpha: 0.4 });
      }
    }
    for (let r = 0; r < REELS; r++) {
      for (let row = 0; row < ROWS; row++) {
        const ccx = (r + 0.5) * colW;
        const ccy = (row + 0.5) * rowH;
        grid.circle(ccx, ccy, Math.max(1.5, dotR * 0.35))
          .fill({ color: PALETTE.textDim, alpha: 0.7 });
      }
    }

    const line = PAYLINES[lineIndex];
    const points: Array<[number, number]> = [];
    for (let r = 0; r < line.length; r++) {
      points.push([(r + 0.5) * colW, (line[r] + 0.5) * rowH]);
    }
    grid.moveTo(points[0][0], points[0][1]);
    for (let p = 1; p < points.length; p++) grid.lineTo(points[p][0], points[p][1]);
    grid.stroke({
      color: LINE_COLORS[lineIndex],
      width: Math.max(2, dotR * 0.7),
      cap: "round",
      join: "round",
    });
    for (const [px, py] of points) {
      grid.circle(px, py, dotR).fill(LINE_COLORS[lineIndex]);
    }
  }
}
