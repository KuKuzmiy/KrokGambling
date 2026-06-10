import { Game } from "./view/Game";
import { BET_STEPS } from "./game/config";
import type { SlotMessage, SlotState } from "./shared/slotProtocol";

const stage = document.getElementById("stage");
if (!stage) throw new Error("Missing #stage element");

/**
 * Read the slot's startup state from the URL.
 *
 * Recognised params (all optional):
 *   ?balance=N       starting balance, integer floored
 *   ?freespins=N     freespins to grant on launch
 *   ?mode=base|free  which mode to start in (default: base, or free if FS > 0)
 *   ?betIndex=N      bet ladder index (0..BET_STEPS.length-1)
 */
function readNumericParam(name: string): number | undefined {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get(name);
  if (raw === null) return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function readModeParam(): "base" | "free" | undefined {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("mode");
  if (raw === "base" || raw === "free") return raw;
  return undefined;
}

function readBetIndexParam(): number | undefined {
  const v = readNumericParam("betIndex");
  if (v === undefined) return undefined;
  const i = Math.floor(v);
  if (i < 0 || i >= BET_STEPS.length) return undefined;
  return i;
}

const startingBalance = (() => {
  const v = readNumericParam("balance");
  return v === undefined ? undefined : Math.floor(v);
})();
const startingFreespins = (() => {
  const v = readNumericParam("freespins");
  return v === undefined ? undefined : Math.floor(v);
})();
const startingMode = readModeParam();
const startingBetIndex = readBetIndexParam();

/**
 * Push state changes back to the parent window (the gametest lobby) so
 * it can persist them onto the active user. Safe no-op when not inside
 * an iframe (parent === window).
 */
function emit(msg: SlotMessage): void {
  if (window.parent === window) return;
  try {
    window.parent.postMessage(msg, "*");
  } catch {
    // ignore — parent may not accept messages
  }
}

const game = new Game({
  startingBalance,
  startingFreespins,
  startingMode,
  startingBetIndex,
  onStateChange: (state: SlotState) => {
    emit({ type: "slot:state", state });
  },
});

await game.init(stage);
emit({ type: "slot:ready" });
