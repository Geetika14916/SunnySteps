import { applyPillarMove, evaluateBoard, getValidPillarTargets } from './rules';
import type { LevelDefinition, PillarPiece, SolutionStep } from './types';

export interface SolveResult {
  solvable: boolean;
  minMoves: number;
  steps: SolutionStep[];
  visitedStates: number;
}

function encodePillars(pillars: PillarPiece[]): string {
  return pillars.map((p) => `${p.row},${p.col}`).join('|');
}

/**
 * Strict BFS solver using the exact same applyPillarMove & evaluateBoard rules
 * as live gameplay (supports momentum sliding, linked twins, dual sun sources, overhangs).
 */
export function solveLevel(level: LevelDefinition, maxStates = 25000): SolveResult {
  const startPillars = level.pillars.map((p) => ({ ...p }));
  if (evaluateBoard(level, startPillars).bridgePath) {
    return { solvable: true, minMoves: 0, steps: [], visitedStates: 1 };
  }

  const queue: Array<{ pillars: PillarPiece[]; steps: SolutionStep[] }> = [
    { pillars: startPillars, steps: [] },
  ];
  const visited = new Set<string>([encodePillars(startPillars)]);

  while (queue.length > 0 && visited.size < maxStates) {
    const { pillars, steps } = queue.shift()!;

    for (const pillar of pillars) {
      const targets = getValidPillarTargets(level, pillars, pillar);
      for (const target of targets) {
        const moveRes = applyPillarMove(level, pillars, pillar.id, target.row, target.col);
        if (!moveRes.changed) continue;

        const key = encodePillars(moveRes.pillars);
        if (visited.has(key)) continue;
        visited.add(key);

        const nextSteps: SolutionStep[] = [
          ...steps,
          { pillarId: pillar.id, targetRow: target.row, targetCol: target.col },
        ];

        if (evaluateBoard(level, moveRes.pillars).bridgePath) {
          return {
            solvable: true,
            minMoves: nextSteps.length,
            steps: nextSteps,
            visitedStates: visited.size,
          };
        }

        queue.push({ pillars: moveRes.pillars, steps: nextSteps });
      }
    }
  }

  return { solvable: false, minMoves: -1, steps: [], visitedStates: visited.size };
}

