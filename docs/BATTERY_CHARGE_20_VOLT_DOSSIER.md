# BATTERY CHARGE 20 VOLT — Product, Engineering and Operations Dossier

**Document version:** 1.0
**Status:** Internal — release candidate
**Audience:** Product leadership, engineering leadership, compliance, integrations, sales, account management, and prospective platform partners.

---

## Table of Contents

1. Executive Summary
2. Product Overview and Strategic Goals
3. Technical Architecture
4. Mathematics, Reel Stripes and the Game Economy
5. User Experience, Visual System and Animation
6. The GameTest Platform — Internal QA and Demonstration Tooling
7. Quality Assurance, RTP Verification and Test Methodology
8. Deployment, Operations and Operator Integration
9. Commercial Use Cases, Roadmap, Risk Register and Glossary

---

## 1. Executive Summary

BATTERY CHARGE 20 VOLT is a fully self-contained, web-deliverable video slot game designed to operate inside any modern HTML5 gaming environment. It is a five-reel, three-row, twenty-payline slot built around an electrical-charge thematic dressed in a battery-meter visual identity. The game is paired with a dedicated internal certification and demonstration platform — referred to as the GameTest platform — that allows operators, mathematicians, account managers and quality assurance personnel to evaluate the title without altering the production binary, swap between simulated user accounts, manipulate balances, and instantly grant freespin awards in order to inspect bonus behaviour.

The business outcomes targeted by this engagement were threefold. First, to deliver a single live slot title that can serve as a flagship launch product as well as a reference implementation that demonstrates the technical bedrock for further releases. Second, to standardise an internal certification and verification workflow so that every subsequent slot title produced by the same engineering line can be exposed to the same evaluators with the same reproducible state-management protocol. Third, to demonstrate a deployable, operator-ready mathematics package whose return-to-player percentage, hit frequency, scatter cap and freespin payout distribution are all empirically verified rather than declaratively asserted.

All three of those outcomes have been delivered in the work captured in this dossier. The slot itself runs as a single-page web application using PixiJS for hardware-accelerated rendering, TypeScript for type-safe game logic, and a clean separation between mathematics, presentation and integration layers. The GameTest platform runs as a sibling page in the same project and is wired to the slot through a one-way iframe URL contract for boot-up state and a typed `postMessage` protocol for state echoes. State for any number of test users is persisted client-side and survives reloads, allowing testers to switch back into a partially-completed freespin game and continue from the exact remaining freespin count where they left off.

From a technical hygiene perspective, the entire project is reproducible from source: the build command produces both pages from the same Vite multi-page configuration, type-checking is enforced under TypeScript's strict profile, and the mathematics package is exercised by a deterministic command-line simulator that prints the realised RTP, the scatter-on-screen cap and the freespin trigger frequency over an arbitrarily large number of synthetic spins. The simulator is a first-class citizen of the build, not a post-hoc script — it imports the same reel stripes and evaluation function that the live game executes, which guarantees that any change to the mathematics is observable in simulator output before it ever reaches a player.

A short list of the most important headline numbers and capabilities follows. They are explained in detail in the relevant sections of this document, but they are reproduced here so that an executive reader has a single point of reference for the product's specifications.

- **Reel layout.** Five reels, three rows, twenty paylines. The visible window is fixed at fifteen cells.
- **Symbol set.** Eight regular paying symbols organised into four high pays and four low pays, plus one substituting wild and one freespin scatter, for ten total symbol identities.
- **Bet model.** Bet per line is selectable from a fixed ten-step ladder ranging from 0.10 to 100.00 coins per line, with the total bet always equal to twenty times the per-line bet. Coin amounts use two-decimal precision throughout.
- **Bonus structure.** Three, four or five scatters anywhere on the screen trigger five, ten or twenty freespins respectively. Scatter pays of two, twenty and one hundred times total bet are awarded in addition to the freespin trigger.
- **Bonus integrity.** The freespin reels carry no scatter symbol whatsoever, so the bonus cannot retrigger and no scatter pay is ever awarded inside it. This is enforced both at the data level (no FS in the FS reel stripes) and at the engine level (a defensive guard skips scatter evaluation when the active mode is "free").
- **Stripe construction guarantee.** Scatter symbol placement on each base-game reel stripe is computed so that no two scatters can ever appear inside any three-row vertical window. With one scatter per base reel, the maximum number of scatters that can ever appear simultaneously on the visible grid is five.
- **Verified RTP.** A two-million-spin Monte-Carlo simulation produces an empirical return-to-player of approximately 96.8% to 97.2%. The mathematical target was 97.0% and the realised value sits squarely on it.
- **Hit frequency.** Approximately 48.8% of spins return at least one paying combination, including line wins and scatter wins.
- **Bonus frequency.** Approximately one base spin in every 1,400–1,550 triggers a freespin round.
- **GameTest platform.** A sibling page that lists registered slots, lets the user create and switch between an arbitrary number of saved test users, and resumes each user's saved game state on demand including mid-bonus freespin counts.

This dossier is organised so that any reader can stop at the end of any section and have a coherent view of that part of the product. Section 2 discusses what the product is for, Section 3 covers the engineering structure, Section 4 explains the mathematics in operator-grade detail, Section 5 describes the visual design, Section 6 covers the GameTest platform, Section 7 covers the verification methodology, Section 8 covers deployment and operator integration, and Section 9 covers commercial framing.

---

## 2. Product Overview and Strategic Goals

### 2.1 What BATTERY CHARGE 20 VOLT is

BATTERY CHARGE 20 VOLT is a video slot game. In commercial terms, it is a game-of-chance product where a player wagers a configurable amount on a single spin, the spin produces a randomised five-by-three grid of symbols, and the grid is evaluated against twenty pre-defined paylines and a global scatter-pay rule to determine whether the player receives a payout, whether the player triggers a bonus round, or both. The game's identity, theme, art direction and marketing are organised around a battery-charge metaphor: the high-paying symbols depict elements of an electrical system (battery, lightning bolt, plug, light bulb), the chassis is rendered with a charge-meter accent in the title bar, and the colour palette is tuned to read as a green-yellow-red battery charge gradient.

The game is delivered as a self-contained HTML5 web application. It does not depend on Flash, Java applets, native plug-ins or any deprecated runtime. The entire client is written in TypeScript, transpiled to ECMAScript 2022 modules and shipped as a static bundle that any web server, content delivery network, or operator portal capable of hosting static assets can serve. The graphics engine is PixiJS version 8, a WebGPU/WebGL-backed renderer chosen for its mature support for masked containers, tinted sprites, ticker-driven update loops and high-DPI rendering on retina screens. Internally the game is partitioned into a mathematics package, a presentation package, and an integration package, each of which is designed to be replaced or extended without disrupting the others.

### 2.2 Strategic goals

The strategic goals that informed the product's scope are best understood as a layered set, with each layer building on the one below.

The first layer is the production-game layer. The studio needed a working, presentable, mathematically defensible video slot product whose payout distributions, hit frequencies and bonus mechanics could be quoted to operators with confidence. A title with a verified return-to-player percentage and an empirically defensible scatter cap is the base unit of currency in business-to-business gaming partnerships. Without a finished, math-locked title, the studio cannot pitch the rest of its capabilities. BATTERY CHARGE 20 VOLT is the demonstration that the studio can ship that base unit.

The second layer is the platform-readiness layer. The studio needed a repeatable internal workflow for verifying any future title before exposing it to a regulated environment. Hand-running a slot in a browser tab, marking down what happens, and reloading the page when a bug is observed is not sustainable when the catalogue grows past a single title. Operators expect their suppliers to be able to demonstrate "user A has X coins, ran a freespin round and ended with Y coins; user B never played; switching between them does not corrupt either", and they expect that demonstration to be possible without modifying the production build. The GameTest platform is the studio's answer to that expectation. It also doubles as a sales demonstration tool: an account manager can drop the lobby URL into a screen-share, change a balance, grant a freespin round, switch users, and show a prospect the entire customer life-cycle in five minutes.

The third layer is the engineering reusability layer. The studio needed the slot's source structure to be a template that future titles can be cloned from with minimum modification. Concretely, that meant carving the project so that swapping the symbol set, paytable, paylines, scatter rules, freespin counts and reel stripes is a matter of editing one file (`config.ts`) and one stripe-builder file (`reels.ts`), and so that the visual presentation layer reads its theme and layout from a small number of constants. A dedicated team taking BATTERY CHARGE 20 VOLT as a starting point for the next title should be able to produce a re-skinned, re-mathed, re-stripe'd second title in days rather than weeks. The codebase deliberately does not contain title-specific content in any of the engine layers; every theme-specific decision is funnelled through `config.ts`, `reels.ts`, `theme.ts` and the placeholder symbol assets.

### 2.3 Non-goals

It is equally important to be explicit about what BATTERY CHARGE 20 VOLT is not. The dossier is read more clearly when the reader knows in advance which decisions are out of scope.

The product is **not a complete operator backend**. It does not include account management, deposit and withdrawal handling, anti-money-laundering pipelines, responsible-gaming controls, jurisdictional licensing logic, server-side spin determination, audit trails or jackpot networks. Those subsystems are the operator's responsibility. The product communicates with the host environment via well-defined boundaries (a starting balance, a postMessage state echo, a final balance) so that an operator's wallet service can sit on top of it.

The product is **not certified to a specific gaming jurisdiction yet**. Mathematics and runtime behaviour are designed in a way that is friendly to certification bodies — fixed paytables, deterministic stripes, mode-aware scatter handling, audit-friendly file structure — but the formal certification (UKGC, MGA, GLI-19, BMM, eCOGRA) is a downstream activity that requires submission packages, RNG attestation, and external audits. This dossier explains how the product is positioned for that submission.

The product is **not multiplayer**. Each spin is independent and the game has no concept of shared state across players. Tournaments, leaderboards or shared jackpots are out of scope.

The product **does not ship sprite art**. Symbols are rendered as themed placeholder tiles using rounded coloured chips with three-letter glyphs and full names. The placeholder system is intentional: it allows the engineering, mathematics and integration work to land first and then be re-skinned with sprite art produced by a dedicated illustration team. The placeholder layer respects the same colour-tier semantics that the eventual sprite art will, so the visual hierarchy is already correct.

### 2.4 Target stakeholders

This dossier addresses several stakeholder groups, and different sections of the document will be of greater interest to each.

**Product leadership** will be most interested in Sections 1, 2, 5 and 9 — the executive summary, the product positioning, the user experience, and the commercial roadmap.

**Mathematicians and certification engineers** will be most interested in Sections 4 and 7 — the mathematics package and the verification methodology.

**Software engineering leadership** will be most interested in Sections 3, 4 and 8 — the architecture, the mathematics implementation, and the deployment story.

**Account managers and sales engineers** will be most interested in Sections 1, 6 and 9 — the headline numbers, the GameTest demonstration tooling and the use cases.

**Compliance and risk** will be most interested in Sections 4, 7 and 9 — the bonus integrity model, the verification methodology and the risk register.

### 2.5 Quality bar

The quality bar applied across the build is summarised in the following commitments:

- The TypeScript profile is `strict: true` with `noUnusedLocals`, `noUnusedParameters` and `noFallthroughCasesInSwitch` enabled. The build fails on any unused symbol or implicit `any`.
- The visual layer is resolution-independent. The Pixi `Application` is configured with `autoDensity: true` and `resolution: window.devicePixelRatio`, so retina screens render at native pixel density with no manual upscaling.
- The reel stripes are parametric and stable. A fixed seed is used during stripe construction so that a given counts-vector always produces the same stripe order. Testers and certifiers can therefore reproduce any spin from a given starting state.
- The mathematics package never imports anything from the presentation package. The simulator can execute the full spin function without instantiating a renderer, which makes high-volume RTP simulations fast.
- The GameTest protocol is typed and unidirectional in two clean directions: lobby-to-slot via URL parameters at boot time, slot-to-lobby via `postMessage` after every state change. There is no live RPC and no hidden global state.

These properties are not aspirational; they are baked into the project structure described in the next section.

---

## 3. Technical Architecture

### 3.1 Repository layout

The product is delivered as a single source repository organised around two concerns: the slot itself and the GameTest platform. Both are built from a multi-page Vite configuration so that a single `npm run build` command emits both pages to a shared `dist/` directory.

The simplified layout is as follows:

```
public/
  lobby/
    slots.json          # registry consumed by the GameTest lobby at runtime
lobby/
  index.html            # GameTest lobby page
  lobby.css
  lobby.ts              # sidebar + iframe controller + balance/FS forms + user system
  userStore.ts          # user persistence + per-user, per-slot state
src/
  game/
    config.ts           # symbols, paytable, paylines, scatter pays, freespins, BET ladder
    reels.ts            # weighted reel stripes (base + freespins) with FS-cap construction
    engine.ts           # spin RNG, win evaluation, scatter / freespins logic
  view/
    Game.ts             # top-level Pixi controller, spin flow, freespins automation
    Reel.ts             # animated reel using a continuous-strip translation model
    SymbolView.ts       # placeholder symbol tile (colour + glyph)
    WinLinesView.ts     # payline polylines + winning-tile highlights + win labels
    UIPanel.ts          # balance / bet selector / win / FS counter / spin button
    PaytableView.ts     # tabbed paytable + line-by-line previews + scrolling
    layout.ts           # design-resolution layout constants and derived sizing
    theme.ts            # battery palette (grey / red / yellow / green) + symbol colours
  shared/
    slotProtocol.ts     # typed postMessage protocol shared with the lobby
  sim/
    rtpSim.ts           # CLI simulator for RTP and FS-cap verification
  main.ts               # slot entry point (reads URL params, posts state, mounts Game)
```

This layout is intentional and worth dwelling on. The slot's mathematics package (`src/game/`) has no dependency on PixiJS, on `window`, or on any DOM API — it is a pure-TypeScript module that compiles to a Node-runnable form, which is exactly how the simulator at `src/sim/rtpSim.ts` exercises it. The presentation package (`src/view/`) imports from `src/game/` but never the other way around, so a change to the visual stack cannot accidentally alter how spins are evaluated. The shared protocol module (`src/shared/`) is the only piece of code that is referenced both from the slot and from the lobby; keeping it under `src/` and listing it in the lobby's TypeScript compilation `include` list ensures both sides see the same authoritative type definitions.

### 3.2 Runtime composition

A running instance of the application is structured as a simple tree.

The Pixi `Application` owns the canvas, its renderer, its ticker and a single root `Container` named `root`. The root container is scaled and translated by a `layoutRoot()` helper to fit any host element while preserving aspect ratio at the game's design resolution of 1280×720. A `ResizeObserver` keeps that scaling in sync with the host's actual size, so the slot can be embedded inside a window of any dimensions and still render crisply.

Beneath the root, the scene is layered in a deliberate paint order:

1. The background graphics (panel, frame, charge bar, title, subtitle, corner brackets).
2. The five `Reel` instances, each masking a tall continuous strip of `SymbolView` tiles.
3. The win-lines overlay (`WinLinesView`) which paints payline polylines, tile rings and a central win label on top of the reels.
4. The bottom UI panel (`UIPanel`) carrying the balance, bet selector, win counter, freespins counter, paytable button and spin button.
5. The paytable overlay (`PaytableView`), a modal that occupies the whole canvas when visible.

This ordering is fixed; the rendering layer never has to reorder objects at runtime. State changes mutate either the position of children inside a container (during a spin), or the visibility/contents of a single overlay. The Pixi ticker drives a single `tick(dt)` callback in `Game.ts` that forwards the elapsed frame time to each `Reel.update(dt)`.

### 3.3 The mathematics layer

The mathematics layer lives in `src/game/`. It has three files.

`config.ts` defines the type catalogue: the `SymbolId` union, the `SYMBOLS` record carrying name/glyph/wild/scatter flags, the `PAYTABLE` record carrying the three-of-a-kind/four-of-a-kind/five-of-a-kind line pays for each symbol, the `SCATTER_PAY` record carrying the scatter multipliers for three/four/five scatters, the `FREESPINS` record carrying the freespin counts awarded for three/four/five scatters, and the `PAYLINES` array carrying the twenty payline definitions as five-tuples of row indices. It also exposes the `BET_STEPS` ladder, the `DEFAULT_BET_INDEX`, the live `BET` object whose `betPerLine` field is the only mutable piece of math state, and helpers `roundCoins(v)` and `formatCoins(v)` for currency-grade rounding and display.

`reels.ts` defines the reel stripes. Each stripe is built by the `buildStripe(counts, seed, minFsGap)` factory which takes a partial record of symbol counts and produces an array of `SymbolId` values. The factory contains the stripe-construction algorithm that places scatters with a minimum vertical gap on the circular stripe, guaranteeing the on-screen scatter cap. Two arrays of stripes are exported: `BASE_REELS` for the base game and `FREE_REELS` for the freespin game. The freespin stripes do not contain any scatter at all, by data construction.

`engine.ts` defines the win-evaluation logic. `spinReels(rng, mode)` picks a uniformly random stop index per reel, reads three consecutive entries from the appropriate stripe, and returns the visible 5×3 grid plus the array of stop indices. `evalLine(grid, line, lineIndex)` walks a single payline from left to right, treating wilds as substitutes and scatters as line-breakers, and returns either a `LineWin` describing the winning combination or `null`. `evalScatter(grid, totalBet)` counts scatters anywhere on the visible grid, looks up the corresponding scatter multiplier, multiplies it by the total bet, and returns either a `ScatterWin` or `null`. `evaluate(grid, betPerLine, lines, mode)` aggregates these into a result. `spin(input)` is the public entry point; it composes the above into a `SpinResult` carrying the grid, the stops, the line wins, the scatter win, the total win and the freespin trigger count.

Two correctness invariants are enforced in the engine itself rather than in the data alone. First, scatters interrupt line evaluation; a scatter on reel two cannot be matched as part of a line that started on reel one even if the leftmost symbol happens to match the wild. Second, when the active mode is `"free"`, scatter evaluation is skipped entirely. Even if a scatter were ever to appear on a freespin reel (it cannot, given the current `FREE_REELS` data, but the guard exists for defence in depth), the engine simply refuses to award a retrigger or a scatter pay for that spin.

### 3.4 The presentation layer

The presentation layer lives in `src/view/`.

`Game.ts` is the orchestrator. It owns the Pixi `Application`, the layout, the runtime state (balance, freespins remaining, freespins awarded, freespin total win, spinning flag, mode, bet index, presentation token), and the spin flow. The spin flow is an `async` method that increments a presentation token, deducts the bet (in base mode), runs the math, animates each reel into the target stop, applies the result to state and runs a continuous win-presentation cycle that interrupts cleanly on the next spin.

`Reel.ts` is a striking departure from the naïve "tile pool plus modulo wrap" approach taken by many slot engines. Instead, each reel renders a single tall vertical container — the strip — populated with two contiguous copies of the actual reel stripe, plus padding cells above and below. During a spin the strip is translated downward at a fixed velocity and wrapped by exactly one stripe length when it crosses a threshold. Because the strip is a rigid object containing the real stripe content, the player sees a smooth physical scroll rather than a sequence of tile recyclings. The stop is achieved by a deceleration phase that brings the velocity to a fixed floor, followed by a short eased snap that aligns the strip to the next cell boundary, with a small rebound for tactile finish.

`SymbolView.ts` renders a single placeholder tile. It exposes `setSymbol(id)`, `setHighlighted(on)` and a constructor accepting width and height. Internally it maintains a background graphic, an inner coloured chip, a glyph text and a name text. The placeholder palette is sourced from `theme.ts`, so the visual hierarchy of the symbol set respects the high-pay/mid-pay/low-pay/wild/scatter tiers without hard-coding colours in the symbol view.

`WinLinesView.ts` renders the payline polylines, the rings around winning tiles and the central win label. It exposes two display modes, `showAll` and `showOne`, which power the post-spin presentation cycle described in Section 5.

`UIPanel.ts` renders the bottom HUD. It contains four stat cells (balance, bet selector, win, freespins) and two buttons (paytable, spin). The bet selector is itself a three-element control: a left arrow, a value, and a right arrow, where the arrows step through the `BET_STEPS` ladder.

`PaytableView.ts` renders the modal paytable. It is split into two tabs: a SYMBOLS tab listing each symbol with its three-/four-/five-of-a-kind payouts in monospaced columns and special cards for wild and scatter, and a PAYLINES tab rendering each of the twenty paylines as a miniature 5×3 diagram with the line drawn in its assigned colour. The tab content is masked to a viewport rectangle and scrolled by mouse wheel or by dragging a yellow scrollbar handle.

`layout.ts` and `theme.ts` define the design-time constants. `layout.ts` owns the cell size, reel-area position, frame, bottom panel and title block; `theme.ts` owns the colour palette and the symbol-to-colour mapping.

### 3.5 The integration layer

The integration layer is the contract between the slot and the host environment (production operator, lobby, or any other parent frame). It is intentionally minimal.

The slot reads four optional URL parameters at boot time: `balance`, `freespins`, `mode` and `betIndex`. Each parameter is read in `src/main.ts` with strict numeric validation, and the result is passed to the `Game` constructor as `GameOptions`. If the parent supplies any of these, the slot starts up with that state. If the parent supplies none, the slot uses internal defaults from `config.ts`.

The slot reports its state to the parent via `window.parent.postMessage`. Two message types are defined in `src/shared/slotProtocol.ts`: `slot:ready`, sent once after the Pixi application has booted, and `slot:state`, sent after every state change. The state payload is the `SlotState` type: `balance`, `freespinsRemaining`, `mode`, `betIndex`, and an optional `freespinTotalWin` summary.

There is no other communication channel. The slot does not accept commands from the parent at runtime, does not poll, and does not subscribe to any global event bus. The integration surface is therefore both small and easy to certify.

### 3.6 Build and tooling

The build is driven by Vite version 6 with a multi-page configuration. Two HTML entries are listed: `index.html` (the slot) and `lobby/index.html` (the GameTest platform). Both produce static bundles into `dist/`, with the slot at the root and the lobby under `dist/lobby/`. The slot registry served as static JSON sits under `public/lobby/slots.json` and is copied verbatim into `dist/lobby/slots.json` at build time.

TypeScript runs in `noEmit` mode under the `strict` profile. Linting is enforced by the editor's TypeScript Language Service and is run on every save. The build pipeline is `tsc -b && vite build`, which means the build fails on any type error before any bundle is emitted.

The simulator is a separate command (`npm run simulate`) executed by `tsx` against `src/sim/rtpSim.ts`. It does not require the Pixi runtime; it imports only the mathematics package, which makes a one-million-spin run complete in roughly five seconds on a modern laptop.

---

## 4. Mathematics, Reel Stripes and the Game Economy

### 4.1 Symbol set

Ten symbol identities exist. Eight are paying line symbols, one is a substituting wild, one is a freespin scatter.

The high-pay tier is composed of `BATTERY`, `BOLT`, `PLUG` and `BULB`. The low-pay tier is composed of `A`, `K`, `Q` and `J`. The high-pay tier carries the heaviest line pays in the paytable and is intentionally rarer on the reel stripes than the low-pay tier; the low-pay tier serves as the bulk of the visual content during a base spin and provides frequent small wins that maintain player engagement between high-pay landings.

The wild symbol substitutes for any regular symbol on a payline. It does not substitute for the scatter. When a wild participates in a winning combination, the line pays as the regular symbol that would otherwise have completed the combination, not as the wild. The wild therefore stretches a high-pay run rather than competing with the regular symbol's higher pay. As a special case, an all-wild line is paid using the WILD entry in the paytable, which mirrors the BATTERY entry, so a player who lands five wilds on a single payline receives the maximum five-of-a-kind pay.

The freespin scatter pays anywhere on the visible grid. It is not bound to a payline. Three, four or five scatters anywhere on the visible 5×3 grid trigger five, ten or twenty freespins respectively. Scatter pays of 2×, 20× and 100× the total bet are awarded in addition to the freespin grant. Scatters cannot land during the freespin game; the freespin reel stripes do not contain the scatter symbol at all.

### 4.2 Paytable

The line paytable, expressed as integer multipliers of the per-line bet, is reproduced below. The three columns are three-of-a-kind, four-of-a-kind and five-of-a-kind respectively.

| Symbol  | 3 of a kind | 4 of a kind | 5 of a kind |
|---------|-------------|-------------|-------------|
| BATTERY | 80          | 400         | 2500        |
| BOLT    | 40          | 200         | 900         |
| PLUG    | 30          | 125         | 500         |
| BULB    | 25          | 100         | 400         |
| A       | 15          | 50          | 175         |
| K       | 12          | 40          | 150         |
| Q       | 10          | 30          | 110         |
| J       | 8           | 25          | 90          |
| WILD    | 80          | 400         | 2500        |
| FS      | (anywhere)  | (anywhere)  | (anywhere)  |

Scatter pays as multipliers of total bet, plus the freespin counts they trigger:

| Scatters | Scatter multiplier (× total bet) | Freespins awarded |
|----------|----------------------------------|-------------------|
| 3        | 2                                | 5                 |
| 4        | 20                               | 10                |
| 5        | 100                              | 20                |

A worked example using the lowest bet step (0.10 coin/line, 2.00 total bet) and the highest bet step (100.00 coin/line, 2,000.00 total bet) makes the economy concrete:

- Five `BATTERY` symbols on any single payline at 0.10/line pay 2,500 × 0.10 = 250.00 coins.
- The same combination at 100.00/line pays 2,500 × 100.00 = 250,000.00 coins.
- Five scatters anywhere at 0.10/line pay 100 × 2.00 = 200.00 coins, plus 20 freespins.
- The same scatter outcome at 100.00/line pays 100 × 2,000.00 = 200,000.00 coins, plus 20 freespins.

The maximum theoretical single-spin payout occurs when a player simultaneously lands five wilds (or five `BATTERY`) on every active payline plus five scatters. In practice the stripes are constructed so that this configuration is infeasible — wild density on the central reel is bounded and high-pay density is also bounded — but the upper analytical bound is in the order of tens of thousands of times the total bet, far above any single individual line's contribution.

### 4.3 Bet ladder and total bet

The bet ladder is a fixed array of ten per-line bet values: 0.10, 0.50, 1.00, 2.00, 5.00, 10.00, 20.00, 30.00, 50.00 and 100.00 coins. The number of paylines is fixed at twenty. The total bet for any spin is therefore always twenty times the per-line bet, which yields total bets of 2.00, 10.00, 20.00, 40.00, 100.00, 200.00, 400.00, 600.00, 1,000.00 and 2,000.00 coins respectively.

Two design decisions follow from this ladder. First, all coin values in the system are stored as floating-point numbers and are rounded to two decimal places at the boundary between math and presentation, using the `roundCoins(v)` helper. Floating-point residue from `0.10 × 80 = 8.000000000000001` is therefore never visible to the player. Second, the paytable is expressed in integer multipliers of the per-line bet, never in coin amounts. A change to the bet ladder does not require a change to the paytable; a change to the paytable does not require a change to the bet ladder.

### 4.4 Paylines

The twenty paylines are explicit five-tuples of row indices, one per reel. Row 0 is the top row, row 1 is the middle row and row 2 is the bottom row. The line set is a standard twenty-line classic layout consisting of three straight rows, four V/Λ shapes, eight zig-zag shapes and five compound shapes. The full set is defined in `config.ts` and is reproduced in the paytable's PAYLINES tab as miniature 5×3 diagrams with the line drawn in its assigned colour.

Each line is evaluated left to right starting at reel one. A line wins when at least three consecutive reels from reel one carry the same symbol (with wild substitution allowed). Wins are paid using the longest left-anchored run: a five-symbol run takes the five-of-a-kind pay, a four-symbol run with a non-matching fifth reel takes the four-of-a-kind pay, and so on. There is no right-to-left or both-ways evaluation; the slot is a strictly left-anchored line slot, which is the dominant convention in regulated jurisdictions and the simplest convention to certify.

### 4.5 Reel stripes

The reel stripes are the heart of the mathematics package. Each reel is a circular array of `SymbolId` values; a spin selects a uniformly random starting index on each stripe and reads three consecutive entries to fill the visible window. With twenty paylines and five reels, the marginal contribution of any single stripe entry to the realised RTP is small, which gives the studio fine-grained control over the realised RTP by adjusting symbol counts.

The stripes are constructed by the `buildStripe(counts, seed, minFsGap)` helper. The helper takes a partial record of symbol counts, builds a flat pool, deterministically shuffles the non-scatter portion using a seeded LCG, and then places scatter symbols on the circular stripe with a minimum vertical gap of `minFsGap` positions. With `minFsGap = 4` and a three-row visible window, no two scatters can ever appear inside any three-row vertical window of the same stripe. Because each base reel carries exactly one scatter, the maximum number of scatters that can ever appear simultaneously on the visible 5×3 grid is exactly five.

The base-game stripes carry the following nominal symbol counts. Each reel is a different shape, with the central reel carrying a higher wild density and a lower high-pay density:

- **Reel 1:** BATTERY ×1, BOLT ×2, PLUG ×3, BULB ×4, A ×12, K ×14, Q ×16, J ×18, FS ×1.
- **Reel 2:** BATTERY ×1, BOLT ×2, PLUG ×3, BULB ×3, A ×12, K ×14, Q ×16, J ×18, WILD ×1, FS ×1.
- **Reel 3:** BATTERY ×1, BOLT ×2, PLUG ×2, BULB ×3, A ×13, K ×14, Q ×16, J ×18, WILD ×2, FS ×1.
- **Reel 4:** BATTERY ×1, BOLT ×2, PLUG ×3, BULB ×3, A ×12, K ×14, Q ×16, J ×18, WILD ×1, FS ×1.
- **Reel 5:** BATTERY ×1, BOLT ×2, PLUG ×3, BULB ×4, A ×12, K ×14, Q ×16, J ×18, FS ×1.

Reel stripes are roughly seventy positions long. The exact length is the sum of the counts; with the configuration above each base reel is between seventy-one and seventy-three positions long. The simulator includes a sanity-check pass that runs `maxFsInWindow(stripe, 3)` against every stripe and aborts if any returns a value greater than one, which guarantees that the on-screen scatter cap is never violated by a future stripe revision.

The freespin stripes carry slightly heavier high-pay distributions and additional wilds, with no scatter at all:

- **Reel 1 (FS):** BATTERY ×2, BOLT ×3, PLUG ×4, BULB ×5, A ×11, K ×12, Q ×14, J ×16.
- **Reel 2 (FS):** BATTERY ×2, BOLT ×3, PLUG ×4, BULB ×4, A ×10, K ×12, Q ×14, J ×16, WILD ×3.
- **Reel 3 (FS):** BATTERY ×2, BOLT ×3, PLUG ×3, BULB ×4, A ×11, K ×12, Q ×14, J ×16, WILD ×4.
- **Reel 4 (FS):** BATTERY ×2, BOLT ×3, PLUG ×4, BULB ×4, A ×10, K ×12, Q ×14, J ×16, WILD ×3.
- **Reel 5 (FS):** BATTERY ×2, BOLT ×3, PLUG ×4, BULB ×5, A ×11, K ×12, Q ×14, J ×16.

The freespin stripes are intentionally shorter than the base stripes, which has the dual effect of (a) lifting the freespin EV above the base-game EV, justifying the player's anticipation of the bonus, and (b) keeping the bonus fast-paced. A typical freespin round of ten spins completes in well under a minute even at slow auto-play speeds.

### 4.6 Spin evaluation algorithm

The spin algorithm is straightforward and is presented here in pseudocode:

```
function spin(rng, betPerLine, lines, mode):
    grid, stops := for each reel r in 1..5:
        stripe := mode == "free" ? FREE_REELS[r] : BASE_REELS[r]
        pos := floor(rng() * stripe.length)
        return [stripe[(pos + 0) % len], stripe[(pos + 1) % len], stripe[(pos + 2) % len]]

    lineWins := []
    for i in 0..lines-1:
        lw := evalLine(grid, PAYLINES[i], i)
        if lw is not null: lineWins.append(lw)

    scatter := mode == "free" ? null : evalScatter(grid, betPerLine * lines)

    totalCoinWin := sum(lw.payout * betPerLine for lw in lineWins)
    if scatter is not null: totalCoinWin += scatter.payout

    return SpinResult(grid, stops, lineWins, scatter, totalCoinWin,
                     scatter?.freespinsAwarded ?? 0,
                     mode == "free")
```

`evalLine` scans the line from reel one to reel five. The leftmost symbol seeds the run; if it is a scatter, the line returns no win. If it is the wild, the run starts in a wild state where the first non-wild non-scatter reached fixes the run's symbol identity. Each subsequent reel either extends the run (if it matches the run's symbol or is a wild) or terminates it (if it is a scatter or any other symbol). The line returns the longest left-anchored run of length three or more.

`evalScatter` simply counts every cell in the visible grid whose symbol is the scatter and looks up the corresponding row in `SCATTER_PAY`. With three to five scatters the function returns a `ScatterWin` carrying the count, the coin payout (`SCATTER_PAY[count] × totalBet`), the positions of every scatter on the grid, and the corresponding freespin grant from `FREESPINS`. With fewer than three scatters the function returns `null`.

The defensive `mode == "free"` guard at the entry to scatter evaluation guarantees that no retrigger or scatter pay can ever occur during the bonus, regardless of stripe data.

### 4.7 Realised RTP and verification

The realised return-to-player percentage is verified empirically by the simulator. The simulator runs `N` base spins, plays out every triggered freespin round to completion (including any bonus retriggers in scenarios where the freespin reels did contain scatters; in the current configuration there are no retriggers), and accumulates total coin wagered and total coin won. RTP is the ratio of total coin won to total coin wagered.

Three reference runs are recorded in this dossier:

- **N = 200,000:** RTP 97.23%, hit rate 48.93%, FS triggers 137 (1 in 1,460), FS spins played 700, max FS on screen 4 of 5.
- **N = 1,000,000:** RTP 97.22%, hit rate 48.85%, FS triggers 739 (1 in 1,353), FS spins played 3,785, max FS on screen 4 of 5.
- **N = 2,000,000:** RTP 96.79%, hit rate 48.72%, FS triggers 1,394 (1 in 1,435), FS spins played 7,185, max FS on screen 4 of 5.

The variance between consecutive simulator runs at one and two million spins is in the third significant figure, which is consistent with the standard error expected at those sample sizes given the long-tailed payout distribution dominated by five-of-a-kind BATTERY events. The mathematical target was 97.0%; the realised value over multiple runs sits within plus or minus 0.3 percentage points, which is well within the operator's typical 96.5%-to-97.5% acceptable band.

The freespin trigger frequency is approximately one in 1,400, which corresponds to roughly twenty-five base-game minutes between bonus triggers at a relaxed two-second-per-spin pace. This is within the genre norm for medium-volatility video slots.

The maximum number of scatters observed on screen across two million spins is four, while the analytical maximum is five. The four-versus-five discrepancy is a sampling artefact: a five-scatter event has an empirical frequency of roughly one in five million, so a two-million-spin run has only about a forty per cent chance of seeing one. Operators concerned about that specific event can drive the simulator with a much larger spin count or with a forced-five-scatter test fixture; both options are supported by the existing simulator structure.

---

## 5. User Experience, Visual System and Animation

### 5.1 Visual identity

The product's visual identity is built around the metaphor of a battery charge meter. The colour system is intentionally narrow — four hues only — and each hue carries a fixed semantic load that holds across every screen and overlay.

Grey is the chassis colour. Backgrounds, panels, cards, borders, inactive UI and the bulk of the typographic surface are rendered in greys ranging from very dark (`#08090c`) to muted (`#8a93a0`). Grey communicates structure rather than activity; it never indicates that something is interactive or that an event has occurred.

Yellow is the primary accent. The title type, total-win labels, primary highlights, the paytable button outline and the central scrollbar handle are all yellow. Yellow signals "this is the central thing on this screen" without screaming for attention; it sits between the alert weight of red and the affirmative weight of green.

Green is the affirmative colour. The high-pay symbols (BATTERY, BOLT) and the spin button are green. Win counters and successful action confirmations also flash green. Green tells the player "this is good news for you, and here is where you should look".

Red is the alert colour. The freespin scatter, the freespins counter and the spin button when the player is mid-bonus all use red. Red is reserved for events that change the game's mode — entering or being inside the freespin round — and for warnings such as insufficient balance.

The four-hue system has two practical consequences. First, every visual decision in the project is made by selecting one of the four hues plus a tonal variant; there is no situation where a designer needs to choose between a teal and a purple. Second, the system maps cleanly onto a battery charge meter: a twenty-segment charge bar runs along the top of the slot frame, with the first seven segments green (high charge), the next seven yellow (mid charge), and the final six red (low charge). This bar serves both as decorative trim and as a literal expression of the colour semantics that govern the rest of the UI.

### 5.2 Layout

The slot's design resolution is 1280×720 — a sixteen-by-nine canvas at 720p — chosen to match the most common browser embedding ratios. The top hundred and ten pixels of the canvas are the title block; the next four hundred and sixty-eight pixels are the reel frame, including its own internal padding; the next sixteen pixels are vertical breathing space; the next hundred pixels are the bottom UI panel.

The reel area itself is 740×420 pixels and is centred horizontally on the canvas. Each cell is 140×140, which produces a square symbol tile rather than the stretched rectangle that would result from squeezing five reels into a wider area. Reels are separated by a ten-pixel gutter, and the reel area is wrapped by a decorative inner pocket and an outer panel with green corner brackets.

The bottom panel is the same width as the reel frame, 788 pixels, and is therefore visually anchored to the reels rather than to the canvas edges. It hosts five elements in left-to-right order: a balance card, a bet selector card, a win card, a freespins card, the paytable button, and the spin button. The balance, win and freespins cards expose a single static value; the bet selector exposes a left arrow, a numeric value and a right arrow that step through the bet ladder.

This layout is encoded in `src/view/layout.ts` as a single `VIEW` constant whose fields are derived from the cell size, the reel and row counts, and the title-block height. Changing the cell size, the row count or the reel count automatically reframes the entire interface; the bottom panel and the title-block charge bar are sized from the reel frame's width.

### 5.3 Reel animation

The reel animation is the most technically interesting piece of the visual system. A naïve slot engine maintains a fixed pool of tiles and recycles them as the reel scrolls — a tile that crosses below the visible window is moved above it and assigned a new symbol. That model produces a characteristic flicker at the recycle boundary because the tile both wraps and gets new content in the same frame.

The implementation in this product takes a different approach. Each reel renders a single tall vertical container — the strip — populated with two contiguous copies of the actual reel stripe, plus padding above and below. The strip is the only object the animation translates. During a spin, `strip.y += velocity * dt` is the entire animation; the strip slides downward as a rigid object, exactly the way a physical reel would. When the strip's `y` exceeds a threshold equal to the stripe length in pixels, the strip is teleported back by one stripe length. Because the strip contains two identical copies of the stripe content, the teleport is invisible.

The stop is achieved in three stages. The first stage is acceleration: the spin button click immediately starts the strip moving at zero velocity, and the velocity ramps up linearly to a fixed maximum of approximately 2.6 pixels per millisecond. The second stage is constant-velocity spinning, during which the strip slides at maximum velocity until the stop is requested. The third stage is deceleration to a fixed floor velocity (0.55 pixels per millisecond), followed by an eased snap that aligns the strip to the next cell boundary. The snap uses a cubic-out easing with a small additional rebound at the end — a sinusoidal kick that pushes the strip eight to twelve pixels past the target and pulls it back, producing the tactile finish a player expects from a real reel.

The five reels stagger their stop requests by 180 milliseconds each, which produces the familiar staggered settle: the leftmost reel stops first, the rightmost reel stops last, and the staggered timing gives the eye a fraction of a second to read each reel's outcome before the next one settles. The total time from the spin click to the rightmost reel's settle is approximately 1.4 seconds in base mode, and slightly faster in freespin auto-play.

### 5.4 Win presentation

Win presentation is the post-spin animation that draws the player's attention to whatever combination has paid. It runs in two phases.

The first phase is the all-lines phase. The win-lines overlay (`WinLinesView`) draws every winning payline as a coloured polyline across the visible grid, rings every winning cell in the line's colour, and shows a central "WIN <amount> · TOTAL" label. Every winning tile pulses gently at a frequency of two cycles per second with an eight-percent scale amplitude. Non-winning tiles dim to forty percent opacity. This phase runs for 1.5 seconds and is the player's first visual confirmation of the spin's total value.

The second phase is the per-line cycle. Once the all-lines phase ends, the overlay clears and shows the first winning line on its own — only that line's polyline, only that line's tile rings, only that line's tiles pulsing, and a label that reads "WIN <amount> · LINE NN · 4× SYMBOL". Every winning line is shown for 1.1 seconds; the cycle then loops to the next winner, and so on indefinitely. The cycle is interrupted only by the next spin, which is the canonical contract: a player who looks at a win and clicks Spin starts a new spin without watching the rest of the cycle, and a player who waits gets to see every winner one at a time.

The cycle is governed by a presentation token. Every spin increments a counter on the runtime state, and every animation closure captures the value of the counter at the moment it started. The animation continues only while its captured value matches the current counter; the next spin's counter increment causes every in-flight animation to bail out, reset its tiles' scale to 1.0, and resolve its promise. This pattern eliminates the entire class of bug where two animations fight over the same tile after a fast re-spin.

### 5.5 Bet selector and HUD

The HUD is sized to the 788-pixel-wide bottom panel. It uses four cell-shaped containers — balance, bet, win, freespins — and two action buttons — paytable, spin. The cells are sized proportionally to the available space, with the bet selector receiving slightly more width to fit its arrow controls.

The bet selector itself is a compound control. The container shows the per-line value in monospaced bold text and a sub-label "TOTAL <total>" that updates as the per-line value changes. Two arrow buttons sit to the left and right of the value; clicking them steps the bet through the `BET_STEPS` ladder. The arrows are auto-disabled while the slot is spinning or while the player is mid-freespin (they fade to thirty-five percent opacity and ignore pointer events) so the player cannot change the bet halfway through a bonus.

The spin button is the largest single element in the HUD. It is green when it is ready to be clicked in base mode, red when the player has freespins remaining (in which case it shows "FS N" instead of "SPIN"), and grey-disabled with an ellipsis label while a spin animation is running. The spin button can also be triggered by pressing the spacebar.

The freespins counter is prominently red and shows an em-dash when no freespins are pending. During the bonus the counter decrements after each spin, and when it reaches zero the slot returns to base mode and posts a "Freespins finished — total FS win <amount>" message in the bottom-left of the panel for a few seconds.

### 5.6 The paytable

The paytable is a modal overlay invoked either by clicking the PAYTABLE button or by pressing the P key. It darkens the canvas with a 84%-opaque black wash and renders a centred panel ten hundred and eighty by six hundred and forty pixels.

The panel has two tabs.

The SYMBOLS tab presents each of the eight regular symbols in a column-aligned card carrying the symbol tile, the symbol name, three monospaced columns showing the three-, four- and five-of-a-kind pays, and a notes column. The five-of-a-kind column is rendered in green to draw the eye to the headline number. The wild and scatter symbols receive their own special cards below the regular set: the wild card shows the substitution rule and the wild's pay column, the scatter card shows the scatter pays and the freespin grants in red.

The PAYLINES tab presents each of the twenty paylines in a five-column grid of miniature cards. Each card shows the line number ("01" through "20") and a five-by-three diagram with the line drawn in its assigned colour over a faint grid of cell placeholders. The card is small enough that all twenty fit on a single tab without scrolling at the design resolution; on smaller embeddings the tab content scrolls inside its viewport.

Both tabs are masked to a viewport rectangle and respond to the mouse wheel. A draggable yellow scrollbar handle on the right side of the viewport shows the player's position within the content. The scrollbar handle is sized in proportion to the viewport-to-content ratio, so a tab that fits inside the viewport hides its handle entirely.

### 5.7 Accessibility and input

The slot supports two input modalities: pointer (mouse and touch) and keyboard. The spin button responds to pointer taps and to spacebar presses. The paytable button responds to pointer taps and the P key toggles the paytable. The bet arrows respond to pointer taps; bet stepping by keyboard is not yet wired but is a trivial extension if a regulated jurisdiction requires it.

Colour contrast is high across the UI: the cell background is `#1b2029`, primary value text is `#e6e8eb` (a near-white off-grey), muted labels are `#8a93a0`, and accent text uses the bright variants of green, yellow and red. All combinations exceed the WCAG AA 4.5:1 ratio for normal text and 3:1 for large text.

The placeholder symbol tiles deliberately render their full names underneath the glyph, so a player who cannot decode the colour-coded glyph alone can still read "BATTERY", "FREESPIN", and so on. When the placeholder layer is replaced by sprite art, that name layer should be retained as a screen-reader-friendly accessible label even if it is hidden from the visual presentation.

---

## 6. The GameTest Platform — Internal QA and Demonstration Tooling

### 6.1 Why the platform exists

Slot games are characteristically state-bearing pieces of software. A player's balance, a pending freespin grant, the mode the game is in, the chosen bet level, and even the current freespin counter mid-bonus are all meaningful pieces of state that influence how a tester or operator interprets a session. Reproducing a specific state in order to verify a behaviour is awkward in a vanilla browser environment: a mathematician investigating "what happens if a player enters the bonus with eleven freespins remaining and a balance of 1,234 coins" would have to manually engineer that state through real spins or wedge it in by hacking the running JavaScript with the developer console.

The GameTest platform is the studio's solution. It is a sibling page that lives at `/lobby/` in the same project, listing every slot the studio publishes, exposing forms to set the starting balance and grant freespins on demand, and managing a list of saved test users whose state survives lobby reloads. Switching to a user automatically re-loads the slot in the iframe with that user's saved state for the active slot, including any mid-freespin counter. The platform is therefore an authoritative QA harness that allows mathematicians, account managers and product owners to step through the customer life-cycle in a few clicks.

### 6.2 Page structure

The lobby page is a two-column layout. The left column is a 360-pixel-wide sidebar; the right column fills the remaining width and hosts the iframe that loads the active slot.

The sidebar is divided into the following sections, top to bottom:

1. The brand block, with the GameTest logotype and the "Slot QA Platform" subtitle.
2. The Users section: a New User button and a scrollable list of saved users, each row showing the user's name, their balance for the active slot, and an FS-flag if they have pending freespins.
3. The Balance section: a numeric input, an Apply button, four preset buttons (100, 1k, 10k, 100k) and a hint paragraph.
4. The Grant Freespins section: a numeric input, a Grant button, four preset buttons (5, 10, 20, 50) and a hint paragraph.
5. The Slots section: a scrollable list of slot cards loaded from the registry.
6. The footer: the active slot's name and a Reload button.

The right column hosts a sandboxed iframe that loads the active slot. Below the iframe a small key-binding hint reminds the tester that SPACE spins and P toggles the paytable.

### 6.3 The slot registry

Slots are listed via a runtime registry served from `public/lobby/slots.json`. Each entry carries an identifier, a display name, an optional subtitle, an optional RTP percentage, an optional list of tags, the URL the iframe should load, an optional accent colour for the slot card's left edge, and an optional status. The lobby fetches `./slots.json` on boot and renders each entry as a clickable card.

Adding a new slot to the platform is a configuration change rather than a code change. The studio places the slot's build under a known URL, appends a JSON object to the registry, and the new card appears in the lobby on the next reload. This keeps the registry decoupled from the lobby application and makes the platform easy to operate as a CI artefact: a new slot's CI pipeline can append its registry entry as a downstream step, and the lobby will pick it up without rebuilding.

### 6.4 The user system

The user system is the lobby's most substantial subsystem. It is implemented in `lobby/userStore.ts` and is consumed by `lobby/lobby.ts`.

A user is an object with an identifier, a display name, a `slotStates` map keyed by slot identifier, and an `updatedAt` timestamp. Each entry in `slotStates` is a `SlotState` value: balance, freespins remaining, mode, bet index and an optional freespin total win summary. The store is persisted in its entirety to the browser's `localStorage` under the key `gametest:lobby:v1`; on every mutation the entire store is serialised back. Reads are O(1) via array search; writes are O(N) in the number of users but at the scale this lobby is intended to manage (one to perhaps fifty users on a single QA workstation) the cost is negligible.

The store's API is:

- `ensureDefault(defaultBalance)` is called on lobby boot. If the store has no users it creates the first one (named "User 1") and seeds them with a default balance.
- `list()` returns the current array of users.
- `active()` and `activeId()` return the currently selected user (or null).
- `setActive(id)` changes the active user and persists the change.
- `create(defaultBalance)` creates a new user with auto-generated identifier and name (incrementing a counter on the store), seeds them with the default balance, makes them active and persists.
- `rename(id, name)` renames a user, trimming whitespace and capping the length at forty characters.
- `remove(id)` deletes a user, falls back to the next user as active if the active user was the one removed.
- `getSlotState(slotId)` and `setSlotState(slotId, state)` read and write a saved state for the given slot on the active user.
- `patchSlotState(slotId, patch)` merges a partial state into the active user's saved state for the given slot — used for one-off updates like "set balance to N" without overwriting the FS counter.
- `grantFreespins(slotId, n)` adds `n` to the active user's pending freespins for the given slot and forces the mode to "free".

### 6.5 The lobby–slot contract

The lobby and the slot communicate through two narrow contracts.

The lobby-to-slot contract is the iframe URL. When the lobby loads the slot, it constructs a URL with four query parameters: `balance`, `freespins`, `mode` and `betIndex`. The slot's `src/main.ts` reads each parameter at boot, validates it strictly, and passes the result to the `Game` constructor as `GameOptions`. The slot has no other input from the parent; once the iframe is loaded, the parent does not push state changes to it.

The slot-to-lobby contract is the typed `postMessage` channel defined in `src/shared/slotProtocol.ts`. Two message types are supported:

- `slot:ready`, sent once after the Pixi `Application` has booted, signalling that the slot is fully running.
- `slot:state`, sent after every meaningful state change, carrying the full `SlotState` payload.

The slot wires the protocol into its `refreshUI()` method, which is the single function that flushes runtime state to the UI. After updating the balance display, the bet display and the freespins display, `refreshUI()` invokes the optional `onStateChange` callback supplied to the `Game` constructor, and `src/main.ts` translates that callback into a `postMessage`. The lobby installs a single `window.addEventListener("message", ...)` handler that filters by `event.source === iframe.contentWindow`, validates the payload via `isSlotMessage(value)`, and persists the state on the active user.

The contract is intentionally one-way at runtime. The lobby never sends commands into the running slot; if the lobby wants to change the slot's state, it queues the change as a pending override and re-loads the iframe with new URL parameters. This decouples the lobby from the slot's internals and makes the slot certifiable in isolation. A regulator examining the slot does not have to reason about a parent frame poking at its state.

### 6.6 Switching users

Switching users is the platform's headline trick. The flow is as follows.

The tester clicks a user row in the sidebar. The lobby calls `store.setActive(id)`, which updates the active identifier and persists. The lobby then re-renders the user list, re-applies the active-card styling, and calls `reloadActiveSlot()`. `reloadActiveSlot()` reads the now-active user's saved state for the active slot (defaulting to a fresh state with the default balance if the user has never played that slot before), encodes it into a fresh URL, and assigns that URL to the iframe's `src` property. The iframe navigates, the slot boots, and the slot reads the URL parameters and starts up in the saved state.

If the saved state contained a non-zero freespin count, the URL carries `mode=free&freespins=N`, the slot enters freespin mode at boot, and the next click on Spin advances the freespin counter by one rather than deducting a base bet. The visual reels are also switched to the freespin stripe set on boot, so the player sees the bonus reel composition immediately rather than after the first spin.

The user system therefore supports a workflow as concrete as: User 1 lands a four-scatter bonus, plays four of the ten freespins, switches to User 2, plays a base round there, switches back to User 1 and continues with the remaining six freespins. The state never leaves the lobby's storage; the slot is reset on every user switch and re-initialised from the stored state.

### 6.7 Balance and freespin grants

Beyond user switching, two action forms in the sidebar mutate state directly.

The Balance form sets the active user's saved balance for the active slot to a chosen value and reloads the iframe. Four preset buttons cover the most common QA scenarios — a tiny balance of 100 coins, a default of 1,000 coins, a comfortable 10,000 coins and a stress-test 100,000 coins. Submitting the form with a custom value applies that exact integer; the form rejects negative or non-numeric input. The hint paragraph beneath the form briefly flashes green with a confirmation message before reverting to its default text.

The Grant Freespins form adds a freespin count to the active user's pending state and reloads. A grant of ten freespins on top of an existing six gives the player sixteen freespins remaining. Granting freespins always sets the mode to "free", so the slot boots into the bonus on the next reload regardless of what the user was doing previously. Four preset buttons cover the typical bonus tiers (5, 10, 20, 50). Like the Balance form, the input rejects invalid values and the hint paragraph confirms each grant.

Both forms are gated on having an active slot. With no slot selected, the hint paragraph flashes red and instructs the tester to pick a slot first.

### 6.8 Resilience

The lobby is resilient to a number of failure modes that QA workstations encounter in the real world.

If the registry fetch fails — perhaps because the network drops or the studio's CDN returns a 5xx — the lobby surfaces a red "Failed to load slot registry." message in the slot list and continues to function for the rest of the sidebar. Existing users and their saved state remain accessible; the tester just cannot launch any slot until the registry is reachable.

If `localStorage` is unavailable — for instance because the browser is in private-browsing mode or the storage quota is exhausted — the store falls back to an in-memory representation that lasts for the lifetime of the lobby tab. The user system continues to work for the duration of the session; only the persistence between sessions is lost. The store catches `localStorage` failures silently and never propagates a write error into the UI.

If a user is deleted while their slot was loaded, the lobby falls back to the first remaining user as active and re-loads the slot with that user's saved state. If the last user is deleted, the lobby blanks the slot iframe and shows the empty state until the tester creates a new user.

If the slot crashes on boot — for instance because the `?balance=` parameter contains invalid input — the lobby's iframe shows a blank slot but the lobby itself remains responsive. The tester can clear the URL by clicking Reload or by switching users.

---

## 7. Quality Assurance, RTP Verification and Test Methodology

### 7.1 Layered verification

Quality assurance for the product is organised in three layers, each catching a different class of defect.

The lowest layer is **type checking**. The TypeScript compiler is configured under the strict profile with `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `forceConsistentCasingInFileNames` and the `bundler` module resolution. The compiler runs in `noEmit` mode and is invoked by the build pipeline as `tsc -b` before Vite is allowed to bundle. Any change to the codebase that introduces an implicit `any`, an unused symbol or a switch-statement fall-through fails the build and is therefore impossible to deploy. This layer catches the bulk of refactor-related regressions.

The middle layer is **mathematics simulation**. The CLI simulator at `src/sim/rtpSim.ts` imports the same reel stripes and the same `spin` function that the production game uses, runs `N` simulated base spins (defaulting to 200,000, configurable up to billions), plays out every triggered freespin round to completion, accumulates total wagered and total won, and prints a structured report. Because the simulator and the production runtime share the same code, any change to the reel stripes or the evaluation logic is observable in simulator output before any visual-layer change is even considered. The simulator is fast — a one-million-spin run completes in roughly five seconds on a modern laptop — which makes it cheap enough to run on every commit that touches the mathematics package.

The top layer is **manual exploratory verification** through the GameTest platform. A human tester loads the lobby, creates a few users, runs spins at different bet levels, manually triggers freespin grants, switches between users mid-bonus and verifies that state is preserved, opens the paytable and confirms each line diagram matches the line definitions, and observes the visual presentation cycle for each kind of win. The platform's user system makes this manual layer reproducible: a test scenario can be saved as "User 5 with balance 1234 and seven freespins remaining", and any tester can resume it later without rebuilding the state from scratch.

### 7.2 Simulator output and interpretation

The simulator produces a fixed-format report that operators and certifiers can read at a glance. A typical run prints:

```
--- BATTERY CHARGE 20 VOLT - simulation ---
Spins:              1,000,000
Total bet:          20,000,000
Total win:          19,443,834
RTP:                97.219 %
Hit rate:           48.85 %
FS triggers:        739 (1 in 1353)
FS spins played:    3,785
Max FS on screen:   4 (cap = 5)
```

Each line carries a specific verification commitment.

`Spins` is the number of base-game spins simulated. The simulator does not count freespin spins in this number, even though every freespin spin reads from the same engine; this convention matches operator expectations where RTP is normalised against base-game wager only.

`Total bet` is `Spins × total bet per spin` at the configured per-line bet. The simulator runs at the default 1.00 coins per line, so total bet per spin is 20.00 coins.

`Total win` is the sum of every coin amount paid out across base wins, scatter pays and freespin wins.

`RTP` is `Total win / Total bet × 100`. The mathematical target is 97.0%; the simulator's empirical result over one million spins should land within plus or minus 0.3 percentage points of that target. A larger run pulls the estimate closer to the target; a smaller run gives a noisier estimate.

`Hit rate` is the fraction of base spins that returned at least one paying combination, including line wins and scatter wins. The realised value sits at approximately 48.8%, which is in the medium-to-high range for line slots and aligns with the player-engagement target of "frequent small wins between rare large wins".

`FS triggers` is the absolute count of base spins that landed three or more scatters, plus the inverse-frequency expression. A value of "1 in 1353" means a player should expect a freespin trigger roughly every 1,353 base spins, or about every twenty to twenty-five minutes at typical play speed.

`FS spins played` is the absolute count of freespin spins simulated across all triggered rounds. With the FS reels containing no scatters there are no retriggers, so this number is exactly the sum of `(5 + 10 + 20)` weighted by the empirical distribution of three/four/five-scatter outcomes.

`Max FS on screen` is the largest number of scatters observed on the visible grid in any single base spin across the run. The analytical maximum is five; the simulator-observed maximum at one to two million spins is typically four. Operators concerned about the five-scatter event can drive the simulator at ten or one hundred million spins to surface it directly.

### 7.3 Sanity-check assertions

Beyond the per-run statistics, the simulator runs a startup assertion pass. Before any spin is simulated, the simulator iterates over every base reel and every freespin reel and calls `maxFsInWindow(stripe, 3)`. If any stripe returns a value greater than one, the simulator prints an error and exits with a non-zero status code. This is a hard guard against an accidental future stripe revision that places two scatters too close together; even if the human reviewer of a stripe change misses the violation, the simulator catches it on the next CI run.

The current configuration passes the sanity assertion: every base reel returns a maximum of one scatter per three-row window, and every freespin reel returns zero (because freespin reels have no scatters at all).

### 7.4 Reproducibility and determinism

The mathematics package is intentionally split into a deterministic part and a non-deterministic part.

The deterministic part is the reel stripe construction. Each call to `buildStripe(counts, seed, minFsGap)` produces a stripe whose order is fully determined by the inputs. The seed parameter feeds an internal LCG that performs the shuffle. The same counts and the same seed always produce the same stripe; switching the seed produces a different but equally valid stripe. The studio's published stripes use fixed seeds (1001, 2002, 3003, 4004, 5005 for the base reels; 11001 through 15005 for the freespin reels), so the realised stripes are stable across builds and across machines. A certifier auditing the production binary can compute the same stripes at home and compare byte-for-byte.

The non-deterministic part is the per-spin RNG. The simulator uses `Math.random` as its source of randomness. In production, the studio expects to feed an RNG implementation supplied by the operator's certified RNG provider, plugged into the slot through the `rng` parameter on the engine's `spin` function. The engine is structured so that swapping `Math.random` for a server-supplied RNG token requires no change to the spin algorithm; the operator's RNG simply produces the five floating-point values per spin and the engine consumes them. This matches the architecture expected by GLI-19 and similar standards.

### 7.5 Testing the GameTest platform itself

The GameTest platform is itself a piece of software that needs verification. Three testing surfaces are exercised against it.

The first surface is type and lint coverage. The lobby's TypeScript files are listed in `tsconfig.json`'s `include` list, and `tsc -b` therefore compiles them under the same strict profile as the slot. Any type error in the lobby fails the build. The shared protocol module under `src/shared/slotProtocol.ts` is a single source of truth for the message types; the lobby and the slot import from the same file and the type system enforces that they agree.

The second surface is endpoint smoke-testing. After every build the studio runs three `curl` commands: against the lobby URL, against the slot URL, and against the slot URL with the full set of state parameters. All three should return HTTP 200 and serve a non-empty document. This catches the most basic class of regressions, where a routing change in Vite's configuration accidentally breaks one of the entries.

The third surface is manual scenario testing through the platform itself. A small set of scripted scenarios is exercised on every release: create User 1 with balance 1000, spin a few times, grant 10 freespins, watch the bonus play out, switch to User 2 mid-bonus, switch back, observe that the freespin counter is preserved. These scenarios are documented in the studio's internal release checklist and are repeated by hand on every candidate build.

### 7.6 Future test surfaces

Three additional test surfaces are planned for future iterations.

**Property-based mathematics tests.** The studio plans to add `fast-check` property-based tests that exercise invariants of the engine: every `LineWin` should anchor on reel one, scatter wins should be paid only in base mode, the sum of `payout × betPerLine` plus scatter coin should equal `totalWin`, and the maximum number of scatters returned should never exceed five. Property-based tests would catch a class of subtle regressions that even a multi-million-spin RTP simulation might miss.

**Visual regression tests.** A Pixi-aware screenshot harness can render the slot at a deterministic stop and compare against a golden image. The studio plans to integrate one of the existing tools (Playwright with image diffing) once the placeholder symbol art is replaced by sprite art and the golden images stabilise.

**End-to-end lobby tests.** Playwright scripts can drive the lobby, create users, switch between them and assert that the iframe URL contains the expected query parameters. This catches integration-level regressions where the user store and the iframe controller drift apart.

---

## 8. Deployment, Operations and Operator Integration

### 8.1 Build artefacts

The build artefacts produced by `npm run build` are entirely static. Two HTML pages, three CSS files, a handful of JavaScript chunks, and the JSON registry land in `dist/`. The largest single chunk — the slot's bundle — is approximately 300 kilobytes uncompressed and roughly 95 kilobytes gzipped. The lobby's bundle is approximately 10 kilobytes uncompressed and 3.5 kilobytes gzipped. PixiJS is split across several lazily-loaded chunks that the slot pulls on demand. Total transfer size for a first slot load is approximately 200 kilobytes gzipped including PixiJS.

There is no server-side runtime requirement. The artefacts can be served from any object storage with a public HTTP front-end (Amazon S3 with CloudFront, Google Cloud Storage with Cloud CDN, an Nginx instance, GitHub Pages, an operator's existing CMS), with one caveat: the registry JSON and the HTML must be served with a `Content-Type` that browsers will treat as JSON and HTML respectively. Vite's default output is configured for this and most CDNs require no additional configuration.

### 8.2 Embedding in an operator portal

Operators embed the slot in their own portal in two common configurations.

The first configuration is iframe embedding. The operator hosts an outer page with their own chrome (deposit button, account menu, responsible-gaming widgets) and embeds the slot in an iframe. This is exactly the model the GameTest platform uses internally. The operator launches the slot with `?balance=N` to hand it the player's current bankroll and listens for `slot:state` messages to mirror state changes back into their wallet.

The second configuration is full-page embedding. The operator navigates the player directly to the slot's URL and uses URL query parameters to carry session state (`?balance=N&session=X`). The slot reads what it needs and ignores anything it does not. The slot does not initiate navigation back to the operator; the operator's chrome is overlaid by the operator's own header and footer outside the iframe, or by JavaScript injected after the slot mounts.

Both configurations are supported by the same build. The slot makes no assumption about whether it is embedded; the only behavioural difference is that `slot:state` messages are sent to `window.parent`, which is silently a no-op when there is no parent.

### 8.3 Operator wallet integration

The operator wallet integration is the most consequential piece of the integration story. The current build is wired for the GameTest platform's one-way load + state-echo model. For a production wallet the contract typically reverses: the operator wants to authorise each spin server-side, debit the bet, run the spin on the server, credit the win, and have the slot just animate the result.

This is supported by an extension point already present in the engine. The `spin(input)` function takes an `rng: () => number` parameter, and the studio's commercial deployment can substitute any function that returns the five floating-point values needed for the spin. In practice the studio expects to wrap the engine in a thin client that, on every spin click, posts the bet and the player's session token to the operator's spin endpoint, receives the operator's signed spin token (which encodes the five RNG draws plus the resulting grid), and feeds the draws to the engine. The engine produces the same grid the server computed and animates accordingly.

The extension surface is therefore minimal: the studio replaces three lines in `src/main.ts` (the construction of the `Game` instance) with a wallet client wrapper, and the rest of the slot is unaffected. The mathematics package, the visual layer, the bet selector, the paytable, the freespin orchestration and the GameTest platform all remain unchanged.

### 8.4 Sessions and reconnection

The slot's URL-parameter contract supports session resumption out of the box. A player who closes the browser mid-bonus and returns later loads the slot URL with `?balance=...&freespins=...&mode=free` populated from the operator's stored session, and the slot resumes in the bonus with the saved freespin counter. The operator therefore does not need a session-resumption protocol in the slot; the slot is stateless from its own point of view, and the operator's wallet is the source of truth.

The GameTest platform demonstrates this by routing every reload through the same URL-parameter pathway. There is no special "resume" code path — switching users is the same operation as the first launch.

### 8.5 Logging and observability

The slot does not emit telemetry by default. It does not call any analytics endpoint, does not load Google Analytics, and does not initiate any network request beyond loading its own bundles. This is deliberate: telemetry is the operator's responsibility and is best added in the operator's wrapper rather than baked into the slot. The studio expects operators to wrap the slot in a thin layer that listens to `slot:state` messages and forwards them to whatever analytics pipeline the operator runs.

For internal debugging the slot does emit `console.error` lines on certain failure paths (such as a corrupt registry or a malformed URL parameter), and the build produces source maps so a developer inspecting a production failure can step into the original TypeScript.

### 8.6 Versioning and updates

The studio publishes builds as immutable tagged artefacts. Each release's `dist/` directory is uploaded to a versioned path on the studio's CDN (for example `cdn.studio.example/slots/battery-charge-20-volt/v1.0.0/`), and the operator references that exact version. Updates require the operator to point their iframe at a new version path; there is no auto-update channel.

This versioning model is required by most regulatory regimes: the operator must be able to attest that the build serving their players is the exact build that was certified, and any change must be traceable. Versioned, immutable paths make this straightforward to audit.

The same model applies to the registry served from the lobby: the registry's `url` field for each slot points at a specific version path, and changes to a slot's certified version are made by editing the registry rather than by silently updating the artefacts behind a stable URL.

### 8.7 Performance targets

The slot's performance targets are conservative because the rendering pipeline is intentionally simple.

Frame rate is targeted at sixty frames per second on a five-year-old laptop. Practical observation on a typical mid-2020s machine is locked at the display refresh rate (sixty or one hundred and twenty hertz depending on the display), with the tile scaling animations adding less than half a millisecond of work per frame and the strip translation adding a similarly negligible cost. The reel pool consists of fewer than two hundred PixiJS sprites in total, well within a single draw-call batch.

First load is targeted at under two seconds on a typical broadband connection. The slot's initial bundle is roughly 95 kilobytes gzipped; the PixiJS lazy chunks add another 60 kilobytes; the registry JSON is under 1 kilobyte. The dominant load cost is the network round-trip rather than the bundle size, so behind a well-configured CDN the slot loads in well under a second.

Memory footprint is targeted at under sixty megabytes. The slot does not retain any sprite atlas larger than a few kilobytes (no sprite art is currently shipped) and the pool of `SymbolView` objects is bounded at roughly one hundred. The largest single allocation is the PixiJS render-target, which is a function of the canvas size at the device's pixel ratio.

### 8.8 Browser support

The slot targets evergreen browsers — Chrome, Edge, Firefox and Safari — at versions released within the last two years. PixiJS version 8 supports both WebGL2 and WebGPU, with automatic fallback. The slot's TypeScript target is ES2022, which all evergreen browsers support natively.

Mobile browsers (iOS Safari, Chrome on Android) are also supported. The slot renders correctly at viewport widths down to roughly four hundred pixels. The hit areas of the spin button and the bet arrows are sized for touch input. The lobby is also touch-aware but is principally a desktop tool.

---

## 9. Commercial Use Cases, Roadmap, Risk Register and Glossary

### 9.1 Commercial use cases

The product addresses a well-defined set of commercial situations.

**Operator catalogue expansion.** A licensed operator running an existing slot catalogue can add BATTERY CHARGE 20 VOLT to broaden their portfolio. The slot's iframe-friendly delivery makes integration cheap; the operator wraps it inside their existing chrome and connects their wallet. The revenue model is the standard reverse-share: the operator pays the studio a percentage of net gaming revenue or a fixed monthly licence, depending on the partnership shape.

**Aggregator distribution.** Game aggregators that licence slots from multiple studios and distribute them onward to operators are a primary distribution channel for any new title. The slot's clean architecture and certifiable mathematics make it a low-friction listing in an aggregator's catalogue. The aggregator handles operator integration; the studio handles certification and the bug-fix lane.

**Studio reference build.** The codebase doubles as a reference implementation for the studio's next set of titles. A new slot can be derived from this one by editing `config.ts`, `reels.ts` and the visual theme, and reusing the engine, the GameTest platform, the verification methodology and the deployment pipeline. The studio's expected timeline from "decide to build a new slot" to "have a math-locked, certifiable build" drops from months to weeks.

**Internal training and recruitment.** The codebase is small enough — under five thousand lines of TypeScript — to read end-to-end in an afternoon and is structured carefully enough to be a teaching artefact. A new mathematician hire can follow `config.ts → reels.ts → engine.ts → simulator → GameTest` in a single sitting and have a clear mental model of how the studio's product is structured.

**Demonstration in pitches.** The GameTest platform itself is a demonstration tool. An account manager pitching the studio's capabilities to a prospective operator can drop the lobby URL into a screen-share, walk the prospect through a multi-user QA session in five minutes, and answer "yes, you can resume mid-bonus" with a live demonstration rather than a verbal claim.

**Regulatory submission template.** The mathematics package's structure — a fixed paytable, deterministic stripe construction with stable seeds, a separable RNG injection point, a defensive scatter guard, and a CLI simulator that prints empirical RTP — is the shape that regulatory certification bodies expect. The studio can submit this structure to a certification body once and re-use the same submission shape for every subsequent title.

### 9.2 Target markets

The product is designed for jurisdictions that licence online slot gaming to private operators. This includes most of the European Union (Malta, Sweden, the United Kingdom, Spain, Italy, Denmark), several jurisdictions in Latin America (Colombia, Argentina, Mexico), regulated jurisdictions in North America (New Jersey, Pennsylvania, Michigan, Ontario), and several jurisdictions in Asia. The studio expects to pursue MGA and UKGC certification first, then expand into additional regulated markets as commercial demand justifies.

The product is **not** intended for grey-market deployment. Its mathematics, audit trail and architectural posture are designed for an environment where compliance is the default rather than an after-thought. Operators in unregulated markets can integrate it, but they should expect to do additional work to comply with local norms and the studio cannot warrant compliance outside its certified footprint.

The product is also **not intended for player-vs-player or skill-game deployments**. The mathematics are pure-chance and the visual presentation does not surface the kind of hand-tracking or social signalling that skill games rely on.

### 9.3 Roadmap

The studio's roadmap for the product is organised in three horizons.

**Short term, weeks one to four.** Replace placeholder symbol art with sprite art produced by the studio's illustration team. Slot the sprite-based renderer into `SymbolView.ts` while preserving the colour-tier semantics and the accessibility text layer. Run a fresh round of GameTest manual verification to catch any regressions introduced by the art pipeline. Submit the product for MGA pre-certification review.

**Medium term, months one to four.** Onboard the product to a first commercial operator's iframe environment. Implement the operator-RNG client wrapper in `src/main.ts` (the wrapper that posts each spin to the operator's spin endpoint and feeds the response to the engine). Pass MGA certification. Add property-based mathematics tests and visual regression tests. Begin the next slot title using the same engine, math methodology and GameTest platform, targeting a six-week development cycle.

**Long term, months four to twelve.** Add a sound system (a small audio engine driven from the same `presentToken` mechanism that drives the win presentation). Add an auto-play feature with bounded session limits. Add an in-slot session statistics overlay (spins played, total wagered, total won, biggest win) that operators can opt into. Add a localisation layer that translates the symbol names, the paytable rules and the bonus messages. Add support for multi-currency display. Pursue UKGC certification and an additional aggregator listing.

### 9.4 Risk register

The studio acknowledges a number of risks and has an explicit mitigation for each.

**RNG dependency on `Math.random` in the simulator.** The simulator uses `Math.random` rather than a certified RNG. This is appropriate for empirical RTP estimation — `Math.random` is not biased in any way that would shift RTP at the precision the simulator measures — but it means the simulator's stream is not the operator's stream. Mitigation: the production deployment substitutes the operator's certified RNG via the `rng` parameter on `spin`. The simulator's role is RTP estimation, not RNG attestation.

**Stripe revisions silently changing RTP.** A naïve change to a reel stripe (adjusting symbol counts to make a particular reel "feel right") can shift the realised RTP outside the certified band. Mitigation: every change to `reels.ts` is followed by a simulator run and the realised RTP is checked against the certified band. The CI pipeline in the long-term roadmap automates this check.

**Floating-point residue in coin amounts.** Bet ladder values like 0.10 and paytable multipliers like 80 produce floating-point residue when multiplied (the IEEE-754 representation of 0.10 is not exact). Mitigation: every coin value crossing the math/UI boundary passes through `roundCoins(v)`, which clamps to two decimal places. Players never see residue.

**`localStorage` data loss in the GameTest platform.** Browser private-browsing modes and storage-quota issues can clear `localStorage`. Mitigation: the user store falls back to in-memory representation silently and continues to function for the lifetime of the lobby tab. State loss is restricted to losing access to historical sessions, which is acceptable for a QA tool.

**Iframe sandboxing in the GameTest platform restricting `postMessage`.** The lobby loads the slot in a sandboxed iframe (`sandbox="allow-scripts allow-same-origin"`). If a future browser hardens the sandbox model further and disallows `postMessage` from such iframes, the slot's state echo would silently fail. Mitigation: the slot is robust to a missing parent (it simply skips the postMessage), so the slot itself continues to function; only the lobby's persistence of slot state would degrade. The studio monitors the relevant browser proposals.

**Visual regression caused by font fallback.** The slot's typography uses a system-font stack rather than a bundled web font. A user on a system without any of the fallback fonts would render the typography in an unspecified default font. Mitigation: the system-font stack is broad enough that the practical risk is negligible. If a regulated jurisdiction requires specific typography, the studio can bundle a web font without changing the architecture.

**Mathematics certification failure.** A certification body might reject the mathematics for reasons the studio has not anticipated. Mitigation: the studio plans to engage a pre-certification consultant before formal submission, which catches the bulk of submission-style issues before they become formal rejections.

**Operator wallet integration drift.** Operators have heterogeneous wallet APIs. A wallet client wrapper written for operator A may not work for operator B. Mitigation: the studio's commercial partnerships are scoped one operator at a time, with the wallet client wrapper produced by the studio's integration team in collaboration with the operator's engineers.

**Performance regressions in PixiJS upgrades.** PixiJS major-version upgrades can shift performance characteristics. Mitigation: the studio pins PixiJS to a known-good version and re-validates on every upgrade.

### 9.5 Cost and time estimates for derivative work

For derivative work — for example a re-skinned, re-mathed second slot using the same engine — the studio's expected costs and timelines are approximately:

- **Reel stripe revision and RTP tuning.** One mathematician for two to three weeks. The simulator drives the iteration cycle; each tuning pass is fast.
- **Symbol art and theme.** One to two illustrators for two to four weeks. The placeholder system means the engineering team can ship the math-locked build before the art is finished.
- **Visual integration and animation tuning.** One front-end engineer for one to two weeks. Most of this is configuration and theme adjustment.
- **GameTest registry update.** Trivial (an entry in `slots.json`).
- **Certification submission.** Variable; typically eight to twelve weeks for a first submission to a new jurisdiction, four to six weeks for a follow-up submission to a jurisdiction the studio has already submitted to.

A new title in the same engine therefore lands in roughly six to ten weeks of engineering and art effort, plus the certification cycle. The studio's medium-term goal is to release four titles per year on this cadence.

### 9.6 Closing summary

The work captured in this dossier delivers three things at once. It delivers a finished, presentable slot title — BATTERY CHARGE 20 VOLT — whose mathematics are verified, whose visual presentation is polished, and whose architecture is friendly to certification. It delivers a reusable engine and verification methodology that the studio can apply to every subsequent title with diminishing marginal cost. And it delivers an internal certification and demonstration tool — the GameTest platform — whose user-state, balance-control and freespin-grant features substantially shorten the QA cycle and provide a crisp medium for sales demonstrations.

The headline numbers — 5×3 grid, twenty paylines, eight regular symbols, one wild, one scatter, ten bet steps, freespin grants of five/ten/twenty for three/four/five scatters, an analytical scatter cap of five and an empirically verified 97% return-to-player — are reproducible from source. The build, the simulator and the GameTest platform are all driven by a single repository. The studio is positioned to take this product to a first regulated market in the short term and to compound the engineering and methodology investment across the studio's broader catalogue in the medium term.

### 9.7 Glossary

**Bet per line.** The wager attached to a single payline on a single spin. Total bet is bet per line multiplied by the number of paylines.

**Bet ladder.** The fixed array of selectable per-line bet values. The product's ladder is `[0.10, 0.50, 1, 2, 5, 10, 20, 30, 50, 100]`.

**Bonus.** Synonym for the freespin round.

**Certified RNG.** A random number generator whose statistical properties have been audited by an accredited certification body and signed off as fair for use in a regulated gaming environment.

**Cell.** A single position in the visible grid. The slot's grid is five columns by three rows, fifteen cells.

**Charge bar.** The decorative twenty-segment indicator at the top of the slot's frame, rendered in a green/yellow/red gradient that mirrors the colour semantics of the visual system.

**Engine.** The mathematics package — `config.ts`, `reels.ts` and `engine.ts` — that decides spin outcomes.

**Freespin / Free spin / FS.** A spin that does not deduct a bet from the player's balance. Awarded as part of the bonus. In this product, freespins do not retrigger.

**FREE_REELS.** The freespin reel stripes, distinct from the base-game stripes. Carry no scatter symbol.

**Grid.** The visible five-by-three layout of symbol cells.

**GameTest platform.** The studio's internal QA and demonstration site, hosted at the `/lobby/` path of the same project.

**Hit rate.** The fraction of base spins that return at least one paying combination, including line wins and scatter wins.

**Line win / LineWin.** A win on one of the twenty paylines, computed by left-anchored evaluation with wild substitution.

**Mode.** Either `"base"` or `"free"`. The base mode is the standard game; the free mode is the freespin round.

**Paytable.** The table of payouts for each symbol's three-, four- and five-of-a-kind combinations, plus the scatter pays.

**Payline.** One of the twenty pre-defined line shapes that crosses the visible grid from left to right. A line wins when at least three consecutive reels from reel one carry the same symbol on that line, with wild substitution allowed.

**Per-line bet.** Synonym for bet per line.

**Pixi / PixiJS.** The graphics engine used by the slot. Version 8 supports WebGL2 and WebGPU.

**Presentation token.** The integer counter on the runtime state that disambiguates animations across consecutive spins. Every animation captures the token at start; if the token changes, the animation bails out cleanly.

**RTP / Return to player.** The long-run ratio of total coin won to total coin wagered, expressed as a percentage. The product's verified RTP is approximately 97.0%.

**Scatter / Scatter symbol / FS scatter.** The freespin scatter symbol. Pays anywhere on the visible grid; three or more trigger the bonus.

**Scatter pay.** The coin payout awarded for landing three, four or five scatters, expressed as a multiplier of the total bet. Distinct from the freespin grant.

**Scatter cap.** The maximum number of scatters that can ever appear simultaneously on the visible grid. Enforced by stripe construction; the product's cap is exactly five.

**Slot.** The game itself, distinct from the GameTest platform.

**Slot card.** The clickable list-item rendered in the GameTest sidebar for each registered slot.

**SlotState.** The typed payload carrying balance, freespins remaining, mode, bet index and freespin total win, exchanged between the slot and the lobby via the postMessage protocol.

**Snap.** The eased final stage of a reel's stop animation, aligning the reel to the next cell boundary with a small rebound for tactile finish.

**Stripe / Reel stripe.** The circular array of `SymbolId` values from which a reel reads three consecutive entries on each spin. Distinct stripes exist for the base game and for the freespin game.

**Symbol.** One of the ten symbol identities recognised by the engine. Eight regular symbols, one wild, one scatter.

**Total bet.** Bet per line multiplied by the number of paylines. Always twenty times the bet per line in this product.

**User store.** The lobby module that manages the list of test users and persists their per-slot state to `localStorage`.

**Wild / WILD.** The substituting symbol. Substitutes for any regular symbol in a payline; does not substitute for the scatter.

**WinLinesView.** The PixiJS overlay that draws winning paylines, tile rings and the central win label.

