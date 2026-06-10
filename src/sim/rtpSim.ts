/**
 * RTP simulator for BATTERY CHARGE 20 VOLT.
 *
 * Run with:  npm run simulate
 *
 * Performs N spins of the base game, retriggering / playing freespins
 * to completion when scattered, and reports:
 *   - overall RTP
 *   - hit rate
 *   - freespin trigger frequency
 *   - max FS scatters ever observed in a single window (sanity check)
 */

import { BET } from "../game/config";
import { spin } from "../game/engine";
import { BASE_REELS, FREE_REELS, maxFsInWindow } from "../game/reels";

const TOTAL_SPINS = Number(process.env.SPINS ?? 200_000);

function rng(): number {
  return Math.random();
}

function main(): void {
  for (let i = 0; i < BASE_REELS.length; i++) {
    const m = maxFsInWindow(BASE_REELS[i], 3);
    if (m > 1) {
      console.error(`BASE reel ${i + 1} has ${m} FS in a 3-row window; cap is 1.`);
      process.exit(1);
    }
  }
  for (let i = 0; i < FREE_REELS.length; i++) {
    const m = maxFsInWindow(FREE_REELS[i], 3);
    if (m > 1) {
      console.error(`FREE reel ${i + 1} has ${m} FS in a 3-row window; cap is 1.`);
      process.exit(1);
    }
  }

  let totalBet = 0;
  let totalWin = 0;
  let hits = 0;
  let triggers = 0;
  let totalFsPlayed = 0;
  let maxFsSeen = 0;

  const betPerLine = BET.betPerLine;
  const lines = BET.lines;
  const totalBetPerSpin = betPerLine * lines;

  for (let i = 0; i < TOTAL_SPINS; i++) {
    totalBet += totalBetPerSpin;
    const base = spin({ rng, betPerLine, lines, mode: "base" });
    totalWin += base.totalWin;
    if (base.totalWin > 0) hits++;

    const fsCount = base.grid.flat().filter((s) => s === "FS").length;
    if (fsCount > maxFsSeen) maxFsSeen = fsCount;

    if (base.triggeredFreespins > 0) {
      triggers++;
      let pending = base.triggeredFreespins;
      while (pending > 0) {
        pending--;
        totalFsPlayed++;
        const fs = spin({ rng, betPerLine, lines, mode: "free" });
        totalWin += fs.totalWin;
        if (fs.triggeredFreespins > 0) pending += fs.triggeredFreespins;
        const fsc = fs.grid.flat().filter((s) => s === "FS").length;
        if (fsc > maxFsSeen) maxFsSeen = fsc;
      }
    }
  }

  const rtp = (totalWin / totalBet) * 100;
  console.log("--- BATTERY CHARGE 20 VOLT - simulation ---");
  console.log(`Spins:              ${TOTAL_SPINS.toLocaleString()}`);
  console.log(`Total bet:          ${totalBet.toLocaleString()}`);
  console.log(`Total win:          ${totalWin.toLocaleString()}`);
  console.log(`RTP:                ${rtp.toFixed(3)} %`);
  console.log(`Hit rate:           ${((hits / TOTAL_SPINS) * 100).toFixed(2)} %`);
  console.log(`FS triggers:        ${triggers} (1 in ${(TOTAL_SPINS / Math.max(triggers, 1)).toFixed(0)})`);
  console.log(`FS spins played:    ${totalFsPlayed.toLocaleString()}`);
  console.log(`Max FS on screen:   ${maxFsSeen} (cap = 5)`);
}

main();
