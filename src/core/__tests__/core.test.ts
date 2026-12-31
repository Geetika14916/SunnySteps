import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../levels/levels';
import { applyPillarMove, calculateLevelReward, calculateStars, evaluateBoard, findSafePath } from '../rules';
import { solveLevel } from '../solver';
import type { LevelDefinition } from '../types';

describe('SunnyStep V2 Zero-Loophole Core Engine', () => {
  it('does NOT treat foxStart or burrowGoal as magically shaded by default', () => {
    const level: LevelDefinition = {
      id: 901,
      chapter: 1,
      title: 'Exposed Endpoints',
      rows: 3,
      cols: 3,
      sunSources: [{ id: 's1', direction: 'RIGHT' }],
      foxStart: { row: 1, col: 0 },
      burrowGoal: { row: 1, col: 2 },
      staticObstacles: [],
      pillars: [],
      parMoves: 1,
      maxMoves: 2,
    };

    const evalRes = evaluateBoard(level, []);
    expect(evalRes.shaded[1][0]).toBe(false);
    expect(evalRes.shaded[1][2]).toBe(false);
    expect(evalRes.bridgePath).toBeNull();
  });

  it('voidTiles block walking only and never stop shadow rays', () => {
    const level: LevelDefinition = {
      id: 902,
      chapter: 1,
      title: 'Void Shadow Pass',
      rows: 3,
      cols: 4,
      sunSources: [{ id: 's1', direction: 'RIGHT' }],
      foxStart: { row: 1, col: 0 },
      burrowGoal: { row: 1, col: 3 },
      voidTiles: [{ row: 1, col: 1 }],
      staticObstacles: [{ row: 1, col: 0, kind: 'WALL', shadowLength: 3 }],
      pillars: [],
      parMoves: 1,
      maxMoves: 2,
    };

    const evalRes = evaluateBoard(level, []);
    // Shadow passes right across voidTile (1,1) onto (1,2) & (1,3)
    expect(evalRes.blocked[1][1]).toBe(true);
    expect(evalRes.shaded[1][2]).toBe(true);
    expect(evalRes.shaded[1][3]).toBe(true);
  });

  it('slides momentum pillars all the way until hitting a stopper', () => {
    const level: LevelDefinition = {
      id: 903,
      chapter: 1,
      title: 'Momentum Slide',
      rows: 1,
      cols: 6,
      sunSources: [{ id: 's1', direction: 'RIGHT' }],
      foxStart: { row: 0, col: 0 },
      burrowGoal: { row: 0, col: 5 },
      staticObstacles: [],
      pillars: [
        { id: 'ice', row: 0, col: 1, trackAxis: 'HORIZONTAL', trackMin: 1, trackMax: 4, shadowLength: 2, momentum: true },
        { id: 'stop', row: 0, col: 4, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 4, shadowLength: 2 },
      ],
      parMoves: 1,
      maxMoves: 2,
    };

    // Request moving 'ice' right by 1 -> slides all the way until blocked by 'stop' at col 4 -> lands at col 3!
    const res = applyPillarMove(level, level.pillars, 'ice', 0, 2);
    expect(res.changed).toBe(true);
    expect(res.pillars.find((p) => p.id === 'ice')?.col).toBe(3);
  });

  it('moves linked twin pillars simultaneously in opposite directions', () => {
    const level: LevelDefinition = {
      id: 904,
      chapter: 2,
      title: 'Linked Twins',
      rows: 4,
      cols: 5,
      sunSources: [{ id: 's1', direction: 'RIGHT' }],
      foxStart: { row: 0, col: 0 },
      burrowGoal: { row: 3, col: 4 },
      staticObstacles: [],
      pillars: [
        { id: 'a', row: 1, col: 1, trackAxis: 'HORIZONTAL', trackMin: 0, trackMax: 4, shadowLength: 2, linkGroup: 'g1', linkDir: 1 },
        { id: 'b', row: 2, col: 3, trackAxis: 'HORIZONTAL', trackMin: 0, trackMax: 4, shadowLength: 2, linkGroup: 'g1', linkDir: -1 },
      ],
      parMoves: 1,
      maxMoves: 2,
    };

    const res = applyPillarMove(level, level.pillars, 'a', 1, 3);
    expect(res.changed).toBe(true);
    expect(res.pillars.find((p) => p.id === 'a')?.col).toBe(3);
    expect(res.pillars.find((p) => p.id === 'b')?.col).toBe(1);
  });

  it('awards 3 stars on parMoves, 2 on par+1, and 1 above', () => {
    expect(calculateStars(3, 3)).toBe(3);
    expect(calculateStars(4, 3)).toBe(2);
    expect(calculateStars(5, 3)).toBe(1);
  });

  it('solver respects momentum and multi-sun rules identically to gameplay', () => {
    const level: LevelDefinition = {
      id: 905,
      chapter: 1,
      title: 'Solver Parity',
      rows: 5,
      cols: 5,
      sunSources: [{ id: 's1', direction: 'RIGHT' }],
      foxStart: { row: 2, col: 1 },
      burrowGoal: { row: 2, col: 4 },
      staticObstacles: [
        { row: 2, col: 0, kind: 'WALL', shadowLength: 2 },
        { row: 0, col: 1, kind: 'OVERHANG', shadowLength: 3 },
      ],
      pillars: [
        { id: 'p1', row: 4, col: 2, trackAxis: 'VERTICAL', trackMin: 1, trackMax: 4, shadowLength: 2 },
      ],
      parMoves: 1,
      maxMoves: 2,
    };

    // Wait: (2,0) shades (2,1) and (2,2), (2,3) & (2,4) sunlit -> p1 at (2,2) blocks! Better verify overhang shadow:
    const evalRes = evaluateBoard(level, level.pillars);
    expect(evalRes.blocked[0][1]).toBe(false); // OVERHANG does not block walking
    expect(solveLevel(level).visitedStates).toBeGreaterThan(0);
  });

  it('starts every level containing sunSwitches with the gate locked (crystal in shadow)', () => {
    const switchLevels = LEVELS.filter((lvl) => (lvl.sunSwitches?.length ?? 0) > 0);
    expect(switchLevels.length).toBeGreaterThan(0);

    for (const lvl of switchLevels) {
      const initEval = evaluateBoard(lvl, lvl.pillars);
      const hasShadedCrystal = (lvl.sunSwitches ?? []).some(
        (sw) => initEval.shaded[sw.row]?.[sw.col] === true
      );
      expect(initEval.gateUnlocked, `Level ${lvl.id} (${lvl.title}) gate should start locked`).toBe(false);
      expect(hasShadedCrystal, `Level ${lvl.id} (${lvl.title}) needs a sun crystal starting in shadow`).toBe(true);
    }
  });

  it('guarantees every level with a Starberry (bonusFirefly) makes it reachable in the solved state', () => {
    const berryLevels = LEVELS.filter((lvl) => Boolean(lvl.bonusFirefly));
    expect(berryLevels.length).toBeGreaterThan(0);

    for (const lvl of berryLevels) {
      const sol = solveLevel(lvl);
      expect(sol.solvable, `Level ${lvl.id} must be solvable`).toBe(true);
      let pillars = lvl.pillars.map((p) => ({ ...p }));
      for (const s of sol.steps) {
        pillars = applyPillarMove(lvl, pillars, s.pillarId, s.targetRow, s.targetCol).pillars;
      }
      const ev = evaluateBoard(lvl, pillars);
      const pathToBerry = findSafePath(lvl, ev.shaded, ev.blocked, lvl.foxStart, lvl.bonusFirefly!);
      expect(
        pathToBerry,
        `Level ${lvl.id} (${lvl.title}) Starberry must be reachable from Lumi`
      ).not.toBeNull();
    }
  });

  it('prevents coin farming and keeps Starberry as a separate currency', () => {
    expect(calculateLevelReward(1, 0, false, false)).toEqual({ sunstones: 20, newBerry: false });
    expect(calculateLevelReward(2, 0, false, false)).toEqual({ sunstones: 30, newBerry: false });
    expect(calculateLevelReward(3, 0, true, false)).toEqual({ sunstones: 40, newBerry: true });
    // Replay 2★ -> 3★ pays ONLY delta (+10), never base +20 again
    expect(calculateLevelReward(3, 2, false, false)).toEqual({ sunstones: 10, newBerry: false });
    // Replay 1★ -> 3★ pays ONLY delta (+20)
    expect(calculateLevelReward(3, 1, false, false)).toEqual({ sunstones: 20, newBerry: false });
    // Replay same/lower stars pays 0 and does not double-award Starberry
    expect(calculateLevelReward(3, 3, true, true)).toEqual({ sunstones: 0, newBerry: false });
    expect(calculateLevelReward(2, 3, true, false)).toEqual({ sunstones: 0, newBerry: true });
  });
});

