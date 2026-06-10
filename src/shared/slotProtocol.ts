/**
 * postMessage protocol shared between the slot and the gametest lobby.
 *
 * The lobby spawns the slot inside an iframe with the slot's URL
 * carrying initial state via query params:
 *   ?balance=<float>            starting balance
 *   ?freespins=<int>            free spins to grant on launch
 *   ?mode=base|free             which game mode to start in
 *   ?betIndex=<int>             bet ladder index (0..BET_STEPS.length-1)
 *
 * The slot reports its state changes to the parent via:
 *   { type: "slot:state", state: SlotState }
 *
 * The slot announces it has booted via:
 *   { type: "slot:ready" }
 *
 * Both sides only act on messages whose `type` string matches one of
 * the known constants below — anything else is ignored.
 */

export interface SlotState {
  balance: number;
  freespinsRemaining: number;
  mode: "base" | "free";
  betIndex: number;
  /** Total cumulative coins won in the current FS run (UI summary only). */
  freespinTotalWin?: number;
}

export type SlotMessage =
  | { type: "slot:ready" }
  | { type: "slot:state"; state: SlotState };

export const SLOT_MESSAGE_TYPES = ["slot:ready", "slot:state"] as const;

export function isSlotMessage(value: unknown): value is SlotMessage {
  if (!value || typeof value !== "object") return false;
  const t = (value as { type?: unknown }).type;
  return typeof t === "string" && (SLOT_MESSAGE_TYPES as readonly string[]).includes(t);
}
