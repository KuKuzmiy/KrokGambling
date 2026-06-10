/**
 * Lobby user store.
 *
 * Manages a list of test users, each with their own per-slot state.
 * Persists everything to localStorage so users / balances / pending
 * freespins / mid-bonus state survive lobby reloads and tab restarts.
 *
 * State model:
 *   {
 *     activeId: string | null,
 *     users: User[]
 *   }
 *
 * Per user, we keep a `slotStates` map keyed by slot id, so a single
 * user can have independent state for each slot they've played.
 */

import type { SlotState } from "../src/shared/slotProtocol";

const STORAGE_KEY = "gametest:lobby:v1";

export interface User {
  id: string;
  name: string;
  /** Per-slot saved state, keyed by slot id. */
  slotStates: Record<string, SlotState>;
  /** Wallclock ms of last activity, for sorting / display. */
  updatedAt: number;
}

export interface UserStoreData {
  users: User[];
  activeId: string | null;
  /** Monotonic counter for default user names. */
  userCounter: number;
}

function loadData(): UserStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserStoreData>;
      if (parsed && Array.isArray(parsed.users)) {
        return {
          users: parsed.users as User[],
          activeId: parsed.activeId ?? null,
          userCounter: typeof parsed.userCounter === "number" ? parsed.userCounter : parsed.users.length,
        };
      }
    }
  } catch {
    // fall through to default
  }
  return { users: [], activeId: null, userCounter: 0 };
}

function saveData(d: UserStoreData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  } catch {
    // localStorage may be unavailable (private mode); silently no-op
  }
}

function genId(): string {
  return `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export class UserStore {
  private data: UserStoreData;

  constructor() {
    this.data = loadData();
  }

  /** Initial bootstrap: ensure at least one user exists. */
  ensureDefault(defaultBalance: number): void {
    if (this.data.users.length === 0) {
      this.create(defaultBalance);
    }
    if (this.data.activeId === null && this.data.users.length > 0) {
      this.data.activeId = this.data.users[0].id;
      this.persist();
    }
  }

  list(): User[] {
    return [...this.data.users];
  }

  active(): User | null {
    if (this.data.activeId === null) return null;
    return this.data.users.find((u) => u.id === this.data.activeId) ?? null;
  }

  activeId(): string | null {
    return this.data.activeId;
  }

  setActive(id: string): User | null {
    if (!this.data.users.some((u) => u.id === id)) return null;
    this.data.activeId = id;
    this.persist();
    return this.active();
  }

  create(defaultBalance: number): User {
    this.data.userCounter++;
    const user: User = {
      id: genId(),
      name: `User ${this.data.userCounter}`,
      slotStates: {},
      updatedAt: Date.now(),
    };
    this.data.users.push(user);
    this.data.activeId = user.id;
    this.seedDefaultSlot(user, defaultBalance);
    this.persist();
    return user;
  }

  rename(id: string, name: string): User | null {
    const user = this.data.users.find((u) => u.id === id);
    if (!user) return null;
    const trimmed = name.trim();
    if (trimmed.length === 0) return user;
    user.name = trimmed.slice(0, 40);
    user.updatedAt = Date.now();
    this.persist();
    return user;
  }

  remove(id: string): void {
    this.data.users = this.data.users.filter((u) => u.id !== id);
    if (this.data.activeId === id) {
      this.data.activeId = this.data.users[0]?.id ?? null;
    }
    this.persist();
  }

  /** Read the saved state for `slotId` on the active user, or undefined. */
  getSlotState(slotId: string): SlotState | undefined {
    const u = this.active();
    if (!u) return undefined;
    return u.slotStates[slotId];
  }

  /** Replace the saved state for `slotId` on the active user. */
  setSlotState(slotId: string, state: SlotState): void {
    const u = this.active();
    if (!u) return;
    u.slotStates[slotId] = { ...state };
    u.updatedAt = Date.now();
    this.persist();
  }

  /** Patch a piece of state (e.g. balance only) on the active user. */
  patchSlotState(slotId: string, patch: Partial<SlotState>): void {
    const u = this.active();
    if (!u) return;
    const current = u.slotStates[slotId] ?? defaultSlotState(0);
    u.slotStates[slotId] = { ...current, ...patch };
    u.updatedAt = Date.now();
    this.persist();
  }

  private seedDefaultSlot(user: User, defaultBalance: number): void {
    user.slotStates["__default__"] = defaultSlotState(defaultBalance);
  }

  /**
   * Apply a "Grant Freespins" action: queue them so the next slot load
   * starts in FS mode with this many spins remaining. Only writes the
   * pending grant for the given slotId; other slot states are untouched.
   */
  grantFreespins(slotId: string, n: number): void {
    const u = this.active();
    if (!u) return;
    const current = u.slotStates[slotId] ?? defaultSlotState(0);
    u.slotStates[slotId] = {
      ...current,
      freespinsRemaining: Math.max(0, Math.floor(n)) + (current.freespinsRemaining ?? 0),
      mode: "free",
    };
    u.updatedAt = Date.now();
    this.persist();
  }

  setBalance(slotId: string, balance: number): void {
    const u = this.active();
    if (!u) return;
    const current = u.slotStates[slotId] ?? defaultSlotState(0);
    u.slotStates[slotId] = { ...current, balance };
    u.updatedAt = Date.now();
    this.persist();
  }

  private persist(): void {
    saveData(this.data);
  }
}

export function defaultSlotState(balance: number): SlotState {
  return {
    balance,
    freespinsRemaining: 0,
    mode: "base",
    betIndex: 2,
  };
}
