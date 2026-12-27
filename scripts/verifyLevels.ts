import { applyPillarMove, evaluateBoard, findSafePath } from '../src/core/rules';
import { solveLevel } from '../src/core/solver';
import type { LevelDefinition, SolutionStep } from '../src/core/types';
import { LEVELS } from '../src/levels/levels';

/**
 * Counts how many adjacent step pairs (i, i+1) in the optimal solution CANNOT be swapped
 * without failing legality or losing the win condition.
 */
function countStrictOrderPairs(lvl: LevelDefinition, steps: SolutionStep[]): number {
  let strict = 0;
  for (let i = 0; i < steps.length - 1; i++) {
    const swapped = [...steps];
    [swapped[i], swapped[i + 1]] = [swapped[i + 1], swapped[i]];
    let pillars = lvl.pillars.map((p) => ({ ...p }));
    let legal = true;
    for (const s of swapped) {
      const r = applyPillarMove(lvl, pillars, s.pillarId, s.targetRow, s.targetCol);
      if (!r.changed) {
        legal = false;
        break;
      }
      pillars = r.pillars;
    }
    if (!legal || !evaluateBoard(lvl, pillars).bridgePath) {
      strict += 1;
    }
  }
  return strict;
}

/**
 * Detects mindless "platter" patterns: 3+ distinct pillars sliding the exact same axis+direction
 * in a row with no interleaved blocker/axis change.
 */
function hasPlatterRun(lvl: LevelDefinition, steps: SolutionStep[]): string | null {
  let pillars = lvl.pillars.map((p) => ({ ...p }));
  let lastSig = '';
  let run = 0;
  for (const s of steps) {
    const piece = pillars.find((p) => p.id === s.pillarId);
    if (!piece) continue;
    const dr = Math.sign(s.targetRow - piece.row);
    const dc = Math.sign(s.targetCol - piece.col);
    const sig = `${piece.trackAxis}:${dr},${dc}`;
    if (sig === lastSig) {
      run += 1;
    } else {
      lastSig = sig;
      run = 1;
    }
    if (run >= 3) {
      return `3+ consecutive identical moves (${sig})`;
    }
    pillars = applyPillarMove(lvl, pillars, s.pillarId, s.targetRow, s.targetCol).pillars;
  }
  return null;
}

let failed = false;
console.log(`Validating ${LEVELS.length} SunnyStep V2 level(s) [Micro + Macro Checks]...\n`);

for (const lvl of LEVELS) {
  // --- MICRO CHECK 1: Valid initial pillar placement, no overlaps, no useless filler mini-pillars ---
  const occ = new Set<string>();
  let badPlacement = false;
  for (const p of lvl.pillars) {
    const coord = p.trackAxis === 'VERTICAL' ? p.row : p.col;
    if (coord < p.trackMin || coord > p.trackMax) {
      failed = true;
      badPlacement = true;
      console.error(`[BAD TRACK] Level ${lvl.id} pillar ${p.id} starts outside [${p.trackMin},${p.trackMax}]`);
    }
    if (p.shadowLength < 2) {
      failed = true;
      badPlacement = true;
      console.error(`[FILLER PILLAR] Level ${lvl.id} pillar ${p.id} has shadowLength=${p.shadowLength} (<2)`);
    }
    const key = `${p.row},${p.col}`;
    if (occ.has(key)) {
      failed = true;
      badPlacement = true;
      console.error(`[OVERLAP] Level ${lvl.id} pillars overlap at (${key})`);
    }
    occ.add(key);
  }
  // --- MICRO CHECK 1B: Camera Line-of-Sight check (no tall WALL directly blocking Lumi!) ---
  for (const w of lvl.staticObstacles) {
    if (w.kind !== 'WALL') continue;
    const inFront = w.row >= lvl.foxStart.row && w.col >= lvl.foxStart.col;
    const dist = Math.hypot(w.row - lvl.foxStart.row, w.col - lvl.foxStart.col);
    if (inFront && dist <= 2.3 && w.shadowLength >= 2) {
      failed = true;
      badPlacement = true;
      console.error(
        `[BLOCKED LUMI] Level ${lvl.id} static WALL at (${w.row},${w.col}) obscures Lumi at (${lvl.foxStart.row},${lvl.foxStart.col})!`
      );
    }
  }
  if (badPlacement) continue;

  // --- MICRO CHECK 2: Solvability & parMoves accuracy ---
  const res = solveLevel(lvl);
  if (!res.solvable || res.minMoves <= 0) {
    failed = true;
    console.error(`[FAIL] Level ${lvl.id} (${lvl.title}): solvable=${res.solvable}, minMoves=${res.minMoves}`);
    continue;
  }
  if (res.minMoves !== lvl.parMoves) {
    failed = true;
    console.error(
      `[PAR MISMATCH] Level ${lvl.id} (${lvl.title}): declared parMoves=${lvl.parMoves}, actual minMoves=${res.minMoves}`
    );
    continue;
  }
  if (lvl.maxMoves < res.minMoves) {
    failed = true;
    console.error(
      `[IMPOSSIBLE] Level ${lvl.id} (${lvl.title}): maxMoves=${lvl.maxMoves} < minMoves=${res.minMoves}`
    );
    continue;
  }

  // --- MICRO CHECK 3: Sun crystal must start in shadow (gate locked) ---
  const initEval = evaluateBoard(lvl, lvl.pillars);
  if ((lvl.sunSwitches?.length ?? 0) > 0 && initEval.gateUnlocked) {
    failed = true;
    console.error(
      `[USELESS SWITCH] Level ${lvl.id} (${lvl.title}): gate starts already unlocked (no crystal in shadow)!`
    );
    continue;
  }

  // --- MACRO CHECK 1: Anti-Platter repeated-direction spam ---
  const platterErr = hasPlatterRun(lvl, res.steps);
  if (platterErr) {
    console.warn(`[PLATTER WARN] Level ${lvl.id} (${lvl.title}): ${platterErr}`);
  }

  // --- MACRO CHECK 2: Order-dependency score ---
  const orderDeps = countStrictOrderPairs(lvl, res.steps);
  if (res.minMoves >= 3 && orderDeps < 1) {
    console.warn(
      `[LOW DEPENDENCY] Level ${lvl.id} (${lvl.title}): 0 strict move-order pairs (feels like independent swipes)`
    );
  }

  // --- MICRO CHECK 4: Starberry (bonusFirefly) MUST be reachable when solved ---
  let flyNote = '';
  if (lvl.bonusFirefly) {
    let pillars = lvl.pillars.map((p) => ({ ...p }));
    for (const s of res.steps) {
      pillars = applyPillarMove(lvl, pillars, s.pillarId, s.targetRow, s.targetCol).pillars;
    }
    const ev = evaluateBoard(lvl, pillars);
    const reachable = Boolean(findSafePath(lvl, ev.shaded, ev.blocked, lvl.foxStart, lvl.bonusFirefly));
    if (!reachable) {
      failed = true;
      console.error(
        `[UNREACHABLE STARBERRY] Level ${lvl.id} (${lvl.title}): Starberry at (${lvl.bonusFirefly.row},${lvl.bonusFirefly.col}) is not reachable from foxStart on the solved board!`
      );
      continue;
    }
    flyNote = ' [Starberry OK]';
  }

  const steps = res.steps.map((s) => `${s.pillarId}->(${s.targetRow},${s.targetCol})`).join(', ');
  console.log(
    `[PASS] L${lvl.id} (${lvl.title}) par=${res.minMoves}/${lvl.maxMoves} orderDeps=${orderDeps} states=${res.visitedStates}${flyNote} [${steps}]`
  );
}

if (failed) {
  throw new Error('Level validation failed.');
}
console.log('\nAll V2 levels passed micro checks! Review any [PLATTER WARN] / [LOW DEPENDENCY] items above.');
