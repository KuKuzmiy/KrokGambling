# BATTERY CHARGE 20 VOLT

A 5-reel × 3-row, 20-line PixiJS slot machine.

## Specs

- 5 reels, 3 rows, 20 paylines
- 8 regular symbols (BATTERY, BOLT, PLUG, BULB, A, K, Q, J)
- 1 WILD (substitutes every regular symbol; not the FS scatter)
- 1 FS scatter (3+ trigger freespins: 5 / 10 / 20 spins for 3 / 4 / 5 scatters)
- Reel stripes designed so at most 1 FS appears per reel → max 5 FS on screen
- Target RTP **97%**, verified at **~97.2%** by simulation

## Run

```bash
npm install
npm run dev          # dev server (opens lobby by default)
npm run dev:slot     # dev server, opens the slot directly
npm run dev:lobby    # dev server, opens the GameTest lobby
npm run build        # production build (./dist + ./dist/lobby)
npm run simulate     # RTP simulation, prints RTP + FS-cap report
```

The slot is served at `/`. The GameTest lobby is served at `/lobby/`.
You can also load the slot with a custom starting balance:

```
http://localhost:5173/?balance=50000
```

Set the spin count for the simulator with `SPINS=`:

```bash
SPINS=2000000 npm run simulate
```

## GameTest Lobby

A standalone QA platform for testing slots. It lives in `lobby/` and
loads slots inside an iframe.

- **Sidebar** lists every slot from `public/lobby/slots.json`. Click
  one to open it on the right.
- **Balance** input + presets sets the starting balance; clicking
  Apply (or a preset) reloads the iframe with `?balance=N`.
- **Reload** re-applies the current balance to the active slot.

Add a new slot by appending an entry to `public/lobby/slots.json`:

```json
{
  "id": "my-new-slot",
  "name": "My New Slot",
  "subtitle": "5 reels · 3 rows",
  "rtp": 96.5,
  "tags": ["video-slot"],
  "url": "/games/my-new-slot/",
  "color": "#ffd84a"
}
```

Each slot just needs to be reachable at the given `url` and to read
the optional `?balance=N` query parameter on startup.

## Controls (slot)

- **SPACE** — spin
- **P** — toggle paytable
- Click **SPIN** / **PAYTABLE** buttons in the UI

## Project layout

```
public/
  lobby/
    slots.json    # registry consumed by the lobby at runtime
lobby/
  index.html      # GameTest lobby page
  lobby.css
  lobby.ts        # sidebar + iframe + balance form
src/
  game/
    config.ts     # symbols, paytable, paylines, scatter pays, freespins
    reels.ts      # weighted reel stripes (base + freespin)
    engine.ts     # spin RNG, win evaluation, scatter / freespins logic
  view/
    Game.ts       # top-level Pixi controller, spin flow, freespins automation
    Reel.ts       # animated reel with accelerate / spin / lock-in stages
    SymbolView.ts # placeholder symbol tile (colour + glyph)
    WinLinesView.ts # payline polylines + winning-tile highlights
    UIPanel.ts    # balance / bet / win / FS counter / spin button
    PaytableView.ts # paytable + rules overlay
    layout.ts     # design-resolution layout constants
    theme.ts      # battery palette (grey / red / yellow / green)
  sim/
    rtpSim.ts     # CLI simulator for RTP and FS-cap verification
  main.ts         # entry point (reads ?balance=N URL param)
```

## Math notes

- Stripes are constructed by `buildStripe(counts, seed)` which guarantees
  no two FS scatters land within any 3-row window on a single reel.
- Win evaluation pays left-to-right from reel 1 only. Wilds substitute
  for regular symbols and the line is scored using the base symbol's pay.
- Scatter wins are paid as a multiplier of total bet, in addition to
  the freespins they trigger.

Art is intentionally placeholder (coloured rounded rects with glyphs);
swap `SymbolView.ts` for a sprite-based tile when you have textures.
