import type { LevelDefinition } from '../core/types';

/**
 * SunnyStep V2 — Mastermind Campaign (No baby levels!)
 * Every level is strictly verified by scripts/verifyLevels.ts:
 *  - parMoves === solver's exact minMoves
 *  - requireShadedEndpoints = true (no magically safe start/goal)
 *  - Tight maxMoves budget so players must actually think!
 */
export const LEVELS: LevelDefinition[] = [
  // Level 1: Classic 3-move unblock chain (pC blocks pA, pA blocks pB -> C, then A, then B!)
  {
    id: 1,
    chapter: 1,
    title: 'The Blocking Stone',
    rows: 6,
    cols: 6,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 4, col: 1 },
    burrowGoal: { row: 0, col: 5 },
    staticObstacles: [
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 3, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      {
        id: 'pA',
        row: 2,
        col: 2,
        trackAxis: 'VERTICAL',
        trackMin: 0,
        trackMax: 2,
        shadowLength: 3,
      },
      {
        id: 'pB',
        row: 2,
        col: 4,
        trackAxis: 'HORIZONTAL',
        trackMin: 1,
        trackMax: 4,
        shadowLength: 3,
      },
      {
        id: 'pC',
        row: 1,
        col: 2,
        trackAxis: 'HORIZONTAL',
        trackMin: 0,
        trackMax: 3,
        shadowLength: 3,
      },
    ],
    parMoves: 3,
    maxMoves: 4,
  },

  // Level 2: Glacier Trap (Ice Momentum + reusable stopper)
  {
    id: 2,
    chapter: 1,
    title: 'Glacier Trap',
    rows: 6,
    cols: 6,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 5, col: 1 },
    burrowGoal: { row: 1, col: 5 },
    staticObstacles: [
      { row: 5, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      {
        id: 'stop1',
        row: 0,
        col: 4,
        trackAxis: 'HORIZONTAL',
        trackMin: 1,
        trackMax: 4,
        shadowLength: 2,
      },
      {
        id: 'iceA',
        row: 4,
        col: 2,
        trackAxis: 'VERTICAL',
        trackMin: 0,
        trackMax: 4,
        shadowLength: 3,
        momentum: true,
      },
      {
        id: 'iceB',
        row: 3,
        col: 5,
        trackAxis: 'HORIZONTAL',
        trackMin: 1,
        trackMax: 5,
        shadowLength: 3,
        momentum: true,
      },
      {
        id: 'stop2',
        row: 2,
        col: 4,
        trackAxis: 'HORIZONTAL',
        trackMin: 1,
        trackMax: 4,
        shadowLength: 2,
      },
    ],
    parMoves: 4,
    maxMoves: 6,
  },

  // Level 3: Crossfire Paradox (Wide 6x7, Dual Sun LEFT + TOP — Lumi 100% visible, ZERO filler!)
  {
    id: 3,
    chapter: 1,
    title: 'Crossfire Paradox',
    rows: 6,
    cols: 7,
    sunSources: [
      { id: 'left', direction: 'RIGHT' },
      { id: 'top', direction: 'DOWN' },
    ],
    foxStart: { row: 4, col: 1 },
    burrowGoal: { row: 1, col: 5 },
    staticObstacles: [
      { row: 4, col: 0, kind: 'WALL', shadowLength: 4 },
      { row: 3, col: 0, kind: 'WALL', shadowLength: 4 },
      { row: 0, col: 1, kind: 'WALL', shadowLength: 4 },
    ],
    pillars: [
      { id: 'shadeTop', row: 0, col: 5, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 5, shadowLength: 3 },
      { id: 'blocker', row: 1, col: 5, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 5, shadowLength: 3 },
      { id: 'drop', row: 0, col: 4, trackAxis: 'VERTICAL', trackMin: 0, trackMax: 2, shadowLength: 3 },
      { id: 'mid', row: 2, col: 4, trackAxis: 'HORIZONTAL', trackMin: 1, trackMax: 4, shadowLength: 3 },
    ],
    parMoves: 2,
    maxMoves: 4,
  },

  // Level 4: Mirror Twins (Wide 6x7 — clean opposite-moving Linked Twins, ZERO filler!)
  {
    id: 4,
    chapter: 1,
    title: 'Mirror Twins',
    rows: 6,
    cols: 7,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 4, col: 1 },
    burrowGoal: { row: 0, col: 6 },
    bonusFirefly: { row: 2, col: 4 },
    staticObstacles: [
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 3, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      { id: 'twinA', row: 2, col: 0, trackAxis: 'HORIZONTAL', trackMin: 0, trackMax: 4, shadowLength: 3, linkGroup: 'rune1', linkDir: 1 },
      { id: 'twinB', row: 1, col: 5, trackAxis: 'HORIZONTAL', trackMin: 1, trackMax: 5, shadowLength: 3, linkGroup: 'rune1', linkDir: -1 },
      { id: 'cap', row: 0, col: 6, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 6, shadowLength: 4 },
      { id: 'lift', row: 3, col: 3, trackAxis: 'VERTICAL', trackMin: 3, trackMax: 4, shadowLength: 2 },
    ],
    parMoves: 3,
    maxMoves: 5,
  },

  // Level 5: The Cavern Knot (Wide 6x8 — Ice Momentum + stopper reuse + Firefly!)
  {
    id: 5,
    chapter: 1,
    title: 'The Cavern Knot',
    rows: 6,
    cols: 8,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 4, col: 1 },
    burrowGoal: { row: 0, col: 7 },
    bonusFirefly: { row: 2, col: 5 },
    staticObstacles: [
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 3, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      { id: 'stopTop', row: 0, col: 7, trackAxis: 'HORIZONTAL', trackMin: 4, trackMax: 7, shadowLength: 3 },
      { id: 'iceUp', row: 4, col: 3, trackAxis: 'VERTICAL', trackMin: 0, trackMax: 4, shadowLength: 3, momentum: true },
      { id: 'iceSide', row: 2, col: 7, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 7, shadowLength: 3, momentum: true },
      { id: 'bridge', row: 1, col: 7, trackAxis: 'HORIZONTAL', trackMin: 3, trackMax: 7, shadowLength: 3 },
    ],
    parMoves: 3,
    maxMoves: 5,
  },

  // Level 6: Sunlit Lock (Wide 6x8 — clean 1 red crystal switch starting in shadow!)
  {
    id: 6,
    chapter: 2,
    title: 'Sunlit Lock',
    rows: 6,
    cols: 8,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 4, col: 1 },
    burrowGoal: { row: 0, col: 7 },
    sunSwitches: [{ row: 3, col: 5 }],
    staticObstacles: [
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 3, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      { id: 'shade', row: 3, col: 3, trackAxis: 'VERTICAL', trackMin: 2, trackMax: 5, shadowLength: 3 },
      { id: 'mid', row: 2, col: 7, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 7, shadowLength: 3 },
      { id: 'upper', row: 1, col: 4, trackAxis: 'VERTICAL', trackMin: 0, trackMax: 2, shadowLength: 3 },
      { id: 'door', row: 0, col: 7, trackAxis: 'HORIZONTAL', trackMin: 4, trackMax: 7, shadowLength: 3 },
    ],
    parMoves: 3,
    maxMoves: 5,
  },

  // Level 7: Frozen Paradox (Wide 6x8 — Ice Momentum + locked red crystal!)
  {
    id: 7,
    chapter: 2,
    title: 'Frozen Paradox',
    rows: 6,
    cols: 8,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 5, col: 1 },
    burrowGoal: { row: 0, col: 7 },
    sunSwitches: [{ row: 4, col: 5 }],
    staticObstacles: [
      { row: 5, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      { id: 'glacier', row: 4, col: 3, trackAxis: 'VERTICAL', trackMin: 0, trackMax: 4, shadowLength: 3, momentum: true },
      { id: 'anchor', row: 0, col: 7, trackAxis: 'HORIZONTAL', trackMin: 4, trackMax: 7, shadowLength: 3 },
      { id: 'slip', row: 2, col: 7, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 7, shadowLength: 3, momentum: true },
      { id: 'step', row: 3, col: 7, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 7, shadowLength: 3 },
      { id: 'crown', row: 1, col: 7, trackAxis: 'HORIZONTAL', trackMin: 3, trackMax: 7, shadowLength: 3 },
    ],
    parMoves: 4,
    maxMoves: 6,
  },

  // Level 8: Linked Sacrifice (Wide 6x8 — REAL Linked Twins + locked red crystal + Starberry!)
  {
    id: 8,
    chapter: 2,
    title: 'Linked Sacrifice',
    rows: 6,
    cols: 8,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 4, col: 1 },
    burrowGoal: { row: 0, col: 7 },
    sunSwitches: [{ row: 2, col: 6 }],
    bonusFirefly: { row: 2, col: 4 },
    staticObstacles: [
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 3, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      { id: 'twinA', row: 2, col: 5, trackAxis: 'HORIZONTAL', trackMin: 1, trackMax: 5, shadowLength: 3, linkGroup: 'sac1', linkDir: 1 },
      { id: 'twinB', row: 3, col: 2, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 6, shadowLength: 3, linkGroup: 'sac1', linkDir: -1 },
      { id: 'upper', row: 1, col: 7, trackAxis: 'HORIZONTAL', trackMin: 3, trackMax: 7, shadowLength: 3 },
      { id: 'gate', row: 0, col: 7, trackAxis: 'HORIZONTAL', trackMin: 4, trackMax: 7, shadowLength: 3 },
      { id: 'turn', row: 1, col: 4, trackAxis: 'VERTICAL', trackMin: 0, trackMax: 2, shadowLength: 2 },
    ],
    parMoves: 2,
    maxMoves: 4,
  },

  // Level 9: Double Lock (Wide 6x9 — TWO locked red crystals + horizontal journey!)
  {
    id: 9,
    chapter: 2,
    title: 'Double Lock',
    rows: 6,
    cols: 9,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 4, col: 1 },
    burrowGoal: { row: 0, col: 8 },
    sunSwitches: [
      { row: 3, col: 5 },
      { row: 2, col: 7 },
    ],
    staticObstacles: [
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 3, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      { id: 'lock1', row: 3, col: 3, trackAxis: 'VERTICAL', trackMin: 2, trackMax: 5, shadowLength: 3 },
      { id: 'lock2', row: 2, col: 5, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 5, shadowLength: 3 },
      { id: 'span', row: 1, col: 8, trackAxis: 'HORIZONTAL', trackMin: 3, trackMax: 8, shadowLength: 4 },
      { id: 'arch', row: 0, col: 8, trackAxis: 'HORIZONTAL', trackMin: 4, trackMax: 8, shadowLength: 4 },
      { id: 'pivot', row: 3, col: 4, trackAxis: 'VERTICAL', trackMin: 1, trackMax: 4, shadowLength: 2 },
    ],
    parMoves: 4,
    maxMoves: 6,
  },

  // Level 10: The Gatekeeper (Wide 7x9 Boss — Ice + Linked Twins + Locked Red Crystal + Firefly!)
  {
    id: 10,
    chapter: 2,
    title: 'The Gatekeeper',
    rows: 7,
    cols: 9,
    sunSources: [{ id: 'left', direction: 'RIGHT' }],
    foxStart: { row: 5, col: 1 },
    burrowGoal: { row: 0, col: 8 },
    sunSwitches: [{ row: 4, col: 5 }],
    bonusFirefly: { row: 3, col: 5 },
    staticObstacles: [
      { row: 5, col: 0, kind: 'WALL', shadowLength: 3 },
      { row: 4, col: 0, kind: 'WALL', shadowLength: 3 },
    ],
    pillars: [
      { id: 'glacier', row: 4, col: 3, trackAxis: 'VERTICAL', trackMin: 0, trackMax: 4, shadowLength: 3, momentum: true },
      { id: 'stopTop', row: 0, col: 8, trackAxis: 'HORIZONTAL', trackMin: 4, trackMax: 8, shadowLength: 4 },
      { id: 'twinA', row: 2, col: 7, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 7, shadowLength: 3, linkGroup: 'boss1', linkDir: 1 },
      { id: 'twinB', row: 3, col: 2, trackAxis: 'HORIZONTAL', trackMin: 2, trackMax: 7, shadowLength: 4, linkGroup: 'boss1', linkDir: -1 },
      { id: 'upper', row: 1, col: 8, trackAxis: 'HORIZONTAL', trackMin: 3, trackMax: 8, shadowLength: 4 },
    ],
    parMoves: 3,
    maxMoves: 5,
  },
];
