/**
 * GameTest Lobby
 *
 * Loads a slot registry from `slots.json`, renders a sidebar of slot
 * cards, and opens the selected slot inside an iframe with the active
 * user's saved state (balance, freespins, mode, betIndex) baked into
 * the URL as query params.
 *
 * State flow:
 *   1. Lobby reads users + per-slot states from localStorage on boot.
 *   2. Active user's saved state for the active slot is encoded into
 *      the iframe URL when the slot is loaded or reloaded.
 *   3. The slot reports state changes back via postMessage; the lobby
 *      writes those onto the active user.
 *   4. Switching the active user (or applying balance / granting FS)
 *      reloads the iframe so the slot picks up the new state.
 */

import { UserStore, defaultSlotState, type User } from "./userStore";
import { isSlotMessage, type SlotState } from "../src/shared/slotProtocol";

interface SlotEntry {
  id: string;
  name: string;
  subtitle?: string;
  rtp?: number;
  tags?: string[];
  url: string;
  color?: string;
  status?: "live" | "wip" | "broken";
}

const DEFAULT_BALANCE = 1000;

const store = new UserStore();
store.ensureDefault(DEFAULT_BALANCE);

interface LobbyRuntime {
  slots: SlotEntry[];
  activeSlotId: string | null;
  /**
   * Local pending overrides for the next iframe load. Cleared once the
   * load happens. Used by Apply Balance / Grant Freespins so the user
   * state is updated AND the iframe reload uses fresh URL params.
   */
  pendingBalance: number | null;
  pendingFreespins: number | null;
}

const runtime: LobbyRuntime = {
  slots: [],
  activeSlotId: null,
  pendingBalance: null,
  pendingFreespins: null,
};

const els = {
  list: document.getElementById("slot-list") as HTMLUListElement,
  frame: document.getElementById("slot-frame") as HTMLIFrameElement,
  empty: document.getElementById("stage-empty") as HTMLDivElement,
  balanceInput: document.getElementById("balance-input") as HTMLInputElement,
  balanceForm: document.getElementById("balance-form") as HTMLFormElement,
  balanceHint: document.getElementById("balance-hint") as HTMLParagraphElement,
  presets: document.querySelectorAll<HTMLButtonElement>("[data-preset]"),
  fsInput: document.getElementById("fs-input") as HTMLInputElement,
  fsForm: document.getElementById("fs-form") as HTMLFormElement,
  fsHint: document.getElementById("fs-hint") as HTMLParagraphElement,
  fsPresets: document.querySelectorAll<HTMLButtonElement>("[data-fs-preset]"),
  activeName: document.getElementById("active-slot-name") as HTMLSpanElement,
  reloadBtn: document.getElementById("reload-btn") as HTMLButtonElement,
  userList: document.getElementById("user-list") as HTMLUListElement,
  newUserBtn: document.getElementById("new-user-btn") as HTMLButtonElement,

  // top-bar
  statusDot: document.getElementById("status-dot") as HTMLSpanElement,
  topbtnUsers: document.getElementById("topbtn-users") as HTMLButtonElement,
  topbtnBalance: document.getElementById("topbtn-balance") as HTMLButtonElement,
  topbtnFs: document.getElementById("topbtn-fs") as HTMLButtonElement,
  topbtnUsersMeta: document.getElementById("topbtn-users-meta") as HTMLSpanElement,
  topbtnBalanceMeta: document.getElementById("topbtn-balance-meta") as HTMLSpanElement,
  topbtnFsMeta: document.getElementById("topbtn-fs-meta") as HTMLSpanElement,

  // popovers
  popoverUsers: document.getElementById("popover-users") as HTMLDivElement,
  popoverBalance: document.getElementById("popover-balance") as HTMLDivElement,
  popoverFs: document.getElementById("popover-fs") as HTMLDivElement,
};

// ---------------------------------------------------------------- registry

async function loadRegistry(): Promise<SlotEntry[]> {
  const res = await fetch("./slots.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`Failed to load slots.json (${res.status})`);
  return (await res.json()) as SlotEntry[];
}

// ---------------------------------------------------------------- helpers

function effectiveSlotState(slotId: string): SlotState {
  const saved = store.getSlotState(slotId);
  return saved ?? defaultSlotState(DEFAULT_BALANCE);
}

function buildSlotURL(slot: SlotEntry, state: SlotState): string {
  const u = new URL(slot.url, window.location.href);
  u.searchParams.set("balance", String(Math.floor(state.balance)));
  if (state.freespinsRemaining > 0) {
    u.searchParams.set("freespins", String(state.freespinsRemaining));
    u.searchParams.set("mode", "free");
  } else {
    u.searchParams.set("mode", state.mode);
  }
  u.searchParams.set("betIndex", String(state.betIndex));
  // cache-bust so the iframe always fully reloads (not just same-URL no-op)
  u.searchParams.set("t", String(Date.now()));
  return u.toString();
}

// ---------------------------------------------------------------- user UI

function renderUserList(): void {
  const users = store.list();
  const activeId = store.activeId();
  els.userList.innerHTML = "";

  if (users.length === 0) {
    const li = document.createElement("li");
    li.className = "slot-list-empty";
    li.textContent = "No users yet.";
    els.userList.appendChild(li);
    refreshTopBar();
    return;
  }

  for (const user of users) {
    els.userList.appendChild(renderUserRow(user, user.id === activeId));
  }
  refreshTopBar();
}

function renderUserRow(user: User, active: boolean): HTMLLIElement {
  const li = document.createElement("li");
  const row = document.createElement("div");
  row.className = "user-row" + (active ? " is-active" : "");

  const main = document.createElement("div");
  main.className = "user-row-main";
  main.title = "Click to switch · double-click name to rename";

  const nameInput = document.createElement("input");
  nameInput.className = "user-row-name";
  nameInput.value = user.name;
  nameInput.readOnly = true;
  nameInput.size = 1;
  nameInput.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    nameInput.readOnly = false;
    nameInput.focus();
    nameInput.select();
  });
  nameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") nameInput.blur();
    if (e.key === "Escape") {
      nameInput.value = user.name;
      nameInput.blur();
    }
  });
  nameInput.addEventListener("blur", () => {
    if (!nameInput.readOnly) {
      store.rename(user.id, nameInput.value);
      nameInput.readOnly = true;
      renderUserList();
    }
  });

  const meta = document.createElement("span");
  meta.className = "user-row-meta";
  const slotState = runtime.activeSlotId
    ? user.slotStates[runtime.activeSlotId]
    : undefined;
  if (slotState) {
    const fsTag = slotState.freespinsRemaining > 0
      ? ` <span class="fs-flag">FS ${slotState.freespinsRemaining}</span>`
      : "";
    meta.innerHTML = `${Math.floor(slotState.balance).toLocaleString()}${fsTag}`;
  } else {
    meta.textContent = "—";
  }

  main.appendChild(nameInput);
  main.appendChild(meta);
  main.addEventListener("click", (e) => {
    if (!nameInput.readOnly) return; // don't switch while editing
    if (e.target === nameInput) return;
    if (user.id !== store.activeId()) {
      store.setActive(user.id);
      renderUserList();
      reloadActiveSlot();
    }
  });

  const actions = document.createElement("div");
  actions.className = "user-row-actions";
  if (store.list().length > 1) {
    const del = document.createElement("button");
    del.type = "button";
    del.className = "user-row-action user-row-action--danger";
    del.title = "Delete user";
    del.textContent = "✕";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!confirm(`Delete ${user.name}? This removes their saved state.`)) return;
      store.remove(user.id);
      renderUserList();
      reloadActiveSlot();
    });
    actions.appendChild(del);
  }

  row.appendChild(main);
  row.appendChild(actions);
  li.appendChild(row);
  return li;
}

// ---------------------------------------------------------------- slot UI

function renderSlotList(): void {
  els.list.innerHTML = "";
  if (runtime.slots.length === 0) {
    const empty = document.createElement("li");
    empty.className = "slot-list-empty";
    empty.textContent = "No slots registered yet.";
    els.list.appendChild(empty);
    return;
  }

  for (const slot of runtime.slots) {
    const li = document.createElement("li");
    const card = document.createElement("button");
    card.type = "button";
    card.className = "slot-card";
    card.dataset.slotId = slot.id;
    if (slot.color) card.style.setProperty("--accent", slot.color);
    if (slot.id === runtime.activeSlotId) card.classList.add("is-active");

    const titleRow = document.createElement("div");
    titleRow.className = "slot-card-title";
    titleRow.textContent = slot.name;
    card.appendChild(titleRow);

    if (slot.subtitle || slot.rtp !== undefined) {
      const meta = document.createElement("div");
      meta.className = "slot-card-meta";
      if (slot.subtitle) {
        const sub = document.createElement("span");
        sub.textContent = slot.subtitle;
        meta.appendChild(sub);
      }
      if (slot.rtp !== undefined) {
        const rtp = document.createElement("span");
        rtp.className = "slot-card-rtp";
        rtp.textContent = `RTP ${slot.rtp.toFixed(1)}%`;
        meta.appendChild(rtp);
      }
      card.appendChild(meta);
    }

    if (slot.tags && slot.tags.length > 0) {
      const tags = document.createElement("div");
      tags.className = "slot-card-tags";
      for (const tag of slot.tags) {
        const t = document.createElement("span");
        t.className = "slot-card-tag";
        t.textContent = tag;
        tags.appendChild(t);
      }
      card.appendChild(tags);
    }

    card.addEventListener("click", () => openSlot(slot.id));
    li.appendChild(card);
    els.list.appendChild(li);
  }
}

function setActiveSlotCard(id: string | null): void {
  for (const card of els.list.querySelectorAll<HTMLButtonElement>(".slot-card")) {
    card.classList.toggle("is-active", card.dataset.slotId === id);
  }
}

// ---------------------------------------------------------------- top-bar meta

/**
 * Refresh the three top-bar buttons' inline meta (active-user name,
 * balance, freespins remaining) plus the alert tinting on the
 * Freespins button when a bonus is queued or in-progress.
 */
function refreshTopBar(): void {
  const user = store.active();
  els.topbtnUsersMeta.textContent = user ? user.name : "—";

  const slotId = runtime.activeSlotId;
  const slotState = slotId && user ? user.slotStates[slotId] : undefined;

  if (slotState) {
    els.topbtnBalanceMeta.textContent =
      Math.floor(slotState.balance).toLocaleString();
  } else {
    els.topbtnBalanceMeta.textContent = "—";
  }

  const fsCount = slotState?.freespinsRemaining ?? 0;
  els.topbtnFsMeta.textContent = fsCount > 0 ? String(fsCount) : "—";
  els.topbtnFs.classList.toggle("topbtn--alert", fsCount > 0);

  els.statusDot.classList.toggle("is-active", slotId !== null);
}

// ---------------------------------------------------------------- popovers

type PopoverId = "users" | "balance" | "fs";

const popovers: Record<PopoverId, { trigger: HTMLButtonElement; panel: HTMLDivElement }> = {
  users:   { trigger: els.topbtnUsers,   panel: els.popoverUsers },
  balance: { trigger: els.topbtnBalance, panel: els.popoverBalance },
  fs:      { trigger: els.topbtnFs,      panel: els.popoverFs },
};

let openPopover: PopoverId | null = null;

/**
 * Position a popover panel directly under its trigger button, aligned
 * so the panel never spills off the right edge of the viewport.
 */
function positionPopover(id: PopoverId): void {
  const { trigger, panel } = popovers[id];
  const rect = trigger.getBoundingClientRect();
  const panelW = panel.offsetWidth || 320;
  const margin = 12;
  let left = rect.left;
  if (left + panelW + margin > window.innerWidth) {
    left = window.innerWidth - panelW - margin;
  }
  if (left < margin) left = margin;
  panel.style.left = `${Math.round(left)}px`;
}

function showPopover(id: PopoverId): void {
  closeAllPopovers();
  const { trigger, panel } = popovers[id];
  panel.hidden = false;
  trigger.setAttribute("aria-expanded", "true");
  positionPopover(id);
  openPopover = id;
}

function closeAllPopovers(): void {
  (Object.keys(popovers) as PopoverId[]).forEach((id) => {
    const { trigger, panel } = popovers[id];
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  });
  openPopover = null;
}

function togglePopover(id: PopoverId): void {
  if (openPopover === id) {
    closeAllPopovers();
  } else {
    showPopover(id);
  }
}

function attachPopoverHandlers(): void {
  (Object.keys(popovers) as PopoverId[]).forEach((id) => {
    popovers[id].trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      togglePopover(id);
    });
    popovers[id].panel.addEventListener("click", (e) => e.stopPropagation());
  });

  document.addEventListener("click", () => {
    if (openPopover !== null) closeAllPopovers();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openPopover !== null) closeAllPopovers();
  });

  window.addEventListener("resize", () => {
    if (openPopover !== null) positionPopover(openPopover);
  });
}

// ---------------------------------------------------------------- iframe

/**
 * Load (or reload) the active slot for the active user. Reads the
 * saved state, applies any pending overrides, encodes everything into
 * URL params, and navigates the iframe.
 */
function reloadActiveSlot(): void {
  if (runtime.activeSlotId === null) return;
  const slot = runtime.slots.find((s) => s.id === runtime.activeSlotId);
  if (!slot) return;

  const base = effectiveSlotState(slot.id);
  let nextState: SlotState = { ...base };

  if (runtime.pendingBalance !== null) {
    nextState.balance = runtime.pendingBalance;
  }
  if (runtime.pendingFreespins !== null && runtime.pendingFreespins > 0) {
    nextState.freespinsRemaining = (nextState.freespinsRemaining || 0) + runtime.pendingFreespins;
    nextState.mode = "free";
  }

  // persist the synthesised state up-front so even if the slot
  // doesn't post back (e.g. before it boots) the saved state stays
  // consistent with the URL we just loaded
  store.setSlotState(slot.id, nextState);

  // consume the pending overrides
  runtime.pendingBalance = null;
  runtime.pendingFreespins = null;

  els.frame.src = buildSlotURL(slot, nextState);

  // sync UI inputs
  els.balanceInput.value = String(Math.floor(nextState.balance));
  if (nextState.freespinsRemaining > 0) {
    els.fsInput.value = String(nextState.freespinsRemaining);
  }
}

function openSlot(id: string): void {
  const slot = runtime.slots.find((s) => s.id === id);
  if (!slot) return;
  runtime.activeSlotId = id;
  setActiveSlotCard(id);
  els.activeName.textContent = slot.name;
  els.empty.hidden = true;
  els.frame.hidden = false;
  els.reloadBtn.disabled = false;
  reloadActiveSlot();
  renderUserList(); // refresh meta so it shows balance for the chosen slot
}

// ---------------------------------------------------------------- balance + FS

function applyBalance(v: number): void {
  if (!Number.isFinite(v) || v < 0) return;
  const balance = Math.floor(v);
  els.balanceInput.value = String(balance);
  if (runtime.activeSlotId === null) {
    flashHint(els.balanceHint, "Pick a slot first.",
      "Reloads the active slot with the chosen starting balance.", true);
    return;
  }
  runtime.pendingBalance = balance;
  flashHint(els.balanceHint, `Balance set to ${balance.toLocaleString()} coins.`,
    "Reloads the active slot with the chosen starting balance.");
  reloadActiveSlot();
  renderUserList();
}

function grantFreespins(n: number): void {
  if (!Number.isFinite(n) || n <= 0) return;
  if (runtime.activeSlotId === null) {
    flashHint(els.fsHint, "Pick a slot first.",
      "Reloads the slot directly into the freespins game with this many spins.",
      true);
    return;
  }
  runtime.pendingFreespins = Math.floor(n);
  els.fsInput.value = String(runtime.pendingFreespins);
  flashHint(els.fsHint, `Granting ${runtime.pendingFreespins} free spins…`,
    "Reloads the slot directly into the freespins game with this many spins.");
  reloadActiveSlot();
  renderUserList();
}

const hintTimers = new WeakMap<HTMLElement, number>();

function flashHint(
  target: HTMLElement,
  msg: string,
  resetText: string,
  warn = false
): void {
  target.textContent = msg;
  target.style.color = warn ? "var(--red)" : "var(--green)";
  const prev = hintTimers.get(target);
  if (prev !== undefined) window.clearTimeout(prev);
  const id = window.setTimeout(() => {
    target.style.color = "";
    target.textContent = resetText;
  }, 2200);
  hintTimers.set(target, id);
}

// ---------------------------------------------------------------- postMessage

function attachPostMessageHandler(): void {
  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.source !== els.frame.contentWindow) return;
    if (!isSlotMessage(event.data)) return;

    if (event.data.type === "slot:state") {
      const state = event.data.state;
      if (runtime.activeSlotId === null) return;
      store.setSlotState(runtime.activeSlotId, state);
      renderUserList();
      els.balanceInput.value = String(Math.floor(state.balance));
      if (state.freespinsRemaining > 0) {
        els.fsInput.value = String(state.freespinsRemaining);
      }
    }
  });
}

// ---------------------------------------------------------------- bootstrap

function attachEvents(): void {
  attachPopoverHandlers();

  els.balanceForm.addEventListener("submit", (e) => {
    e.preventDefault();
    applyBalance(Number(els.balanceInput.value));
  });
  els.presets.forEach((btn) => {
    btn.addEventListener("click", () => applyBalance(Number(btn.dataset.preset)));
  });

  els.fsForm.addEventListener("submit", (e) => {
    e.preventDefault();
    grantFreespins(Number(els.fsInput.value));
  });
  els.fsPresets.forEach((btn) => {
    btn.addEventListener("click", () => grantFreespins(Number(btn.dataset.fsPreset)));
  });

  els.reloadBtn.addEventListener("click", () => reloadActiveSlot());
  els.reloadBtn.disabled = true;

  els.newUserBtn.addEventListener("click", () => {
    store.create(DEFAULT_BALANCE);
    renderUserList();
    reloadActiveSlot();
  });
}

async function init(): Promise<void> {
  attachEvents();
  attachPostMessageHandler();
  renderUserList();

  try {
    runtime.slots = await loadRegistry();
  } catch (err) {
    console.error(err);
    els.list.innerHTML = "";
    const li = document.createElement("li");
    li.className = "slot-list-empty";
    li.textContent = "Failed to load slot registry.";
    li.style.color = "var(--red)";
    els.list.appendChild(li);
    return;
  }

  renderSlotList();

  if (runtime.slots.length > 0) openSlot(runtime.slots[0].id);
}

void init();
