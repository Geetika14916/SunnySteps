import type {
  BoardEvaluation,
  Direction,
  GridPos,
  LevelDefinition,
  MoveResult,
  PillarPiece,
} from './types';

export const DIR_DELTAS: Record<Direction, GridPos> = {
  UP: { row: -1, col: 0 },
  DOWN: { row: 1, col: 0 },
  LEFT: { row: 0, col: -1 },
  RIGHT: { row: 0, col: 1 },
};

const CARDINAL_MOVES: GridPos[] = [
  { row: 1, col: 0 },
  { row: -1, col: 0 },
  { row: 0, col: 1 },
  { row: 0, col: -1 },
];

export function isVoidTile(level: LevelDefinition, row: number, col: number): boolean {
  return Boolean(level.voidTiles?.some((v) => v.row === row && v.col === col));
}

export function isInBounds(level: LevelDefinition, row: number, col: number): boolean {
  return row >= 0 && col >= 0 && row < level.rows && col < level.cols;
}

export function isCellSolidForPillar(
  level: LevelDefinition,
  pillars: PillarPiece[],
  row: number,
  col: number,
  ignoreIds: Set<string>
): boolean {
  if (!isInBounds(level, row, col)) return true;
  if (isVoidTile(level, row, col)) return true;
  if (row === level.foxStart.row && col === level.foxStart.col) return true;
  if (row === level.burrowGoal.row && col === level.burrowGoal.col) return true;
  if (
    level.staticObstacles.some(
      (o) => (o.blocksMovement ?? o.kind !== 'OVERHANG') && o.row === row && o.col === col
    )
  ) {
    return true;
  }
  if (pillars.some((p) => !ignoreIds.has(p.id) && p.row === row && p.col === col)) return true;
  return false;
}

/**
 * Slides a single pillar (and any linked rune twins) step-by-step along its track.
 * Handles:
 *  - Normal sliding (stop anywhere reachable)
 *  - Momentum / Ice-sliding (slide until hitting an obstacle or track bound)
 *  - Linked twins (move simultaneously in same or opposite direction)
 */
export function applyPillarMove(
  level: LevelDefinition,
  pillars: PillarPiece[],
  pillarId: string,
  desiredRow: number,
  desiredCol: number
): MoveResult {
  const lead = pillars.find((p) => p.id === pillarId);
  if (!lead) return { changed: false, pillars };

  const isVert = lead.trackAxis === 'VERTICAL';
  const currentPos = isVert ? lead.row : lead.col;
  const rawDesired = isVert ? desiredRow : desiredCol;
  const deltaRequested = rawDesired - currentPos;
  if (deltaRequested === 0) return { changed: false, pillars };

  const stepSign = deltaRequested > 0 ? 1 : -1;
  const maxSteps = lead.momentum
    ? Math.max(level.rows, level.cols)
    : Math.abs(deltaRequested);

  const nextPillars = pillars.map((p) => ({ ...p }));
  const group = lead.linkGroup
    ? nextPillars.filter((p) => p.linkGroup === lead.linkGroup)
    : [nextPillars.find((p) => p.id === pillarId)!];

  const leadRef = group.find((p) => p.id === pillarId)!;
  const leadDir = leadRef.linkDir ?? 1;
  const groupIds = new Set(group.map((p) => p.id));

  let movedAny = false;

  for (let s = 0; s < maxSteps; s++) {
    // Compute proposed 1-step shift for every pillar in the link group
    const proposals = group.map((p) => {
      const pVert = p.trackAxis === 'VERTICAL';
      const rel = (p.linkDir ?? 1) * leadDir;
      const move = stepSign * rel;
      const nr = pVert ? p.row + move : p.row;
      const nc = pVert ? p.col : p.col + move;
      const axisPos = pVert ? nr : nc;
      const inTrack = axisPos >= p.trackMin && axisPos <= p.trackMax;
      const blocked = !inTrack || isCellSolidForPillar(level, nextPillars, nr, nc, groupIds);
      return { pillar: p, nr, nc, blocked };
    });

    // Reject if two group members would collide onto the same tile
    const targetKeys = proposals.map((pr) => `${pr.nr},${pr.nc}`);
    const hasInternalCollision = new Set(targetKeys).size !== targetKeys.length;
    if (hasInternalCollision || proposals.some((pr) => pr.blocked)) {
      break;
    }

    for (const pr of proposals) {
      pr.pillar.row = pr.nr;
      pr.pillar.col = pr.nc;
    }
    movedAny = true;
  }

  return { changed: movedAny, pillars: movedAny ? nextPillars : pillars };
}

/**
 * Returns all distinct reachable destinations for a pillar from the current state.
 * For momentum pillars, only the terminal stopping positions in each direction are valid.
 */
export function getValidPillarTargets(
  level: LevelDefinition,
  pillars: PillarPiece[],
  pillar: PillarPiece
): GridPos[] {
  const seen = new Set<string>();
  const targets: GridPos[] = [];
  const isVert = pillar.trackAxis === 'VERTICAL';

  if (pillar.momentum) {
    for (const dir of [-1, 1]) {
      const nr = isVert ? pillar.row + dir : pillar.row;
      const nc = isVert ? pillar.col : pillar.col + dir;
      const res = applyPillarMove(level, pillars, pillar.id, nr, nc);
      if (!res.changed) continue;
      const moved = res.pillars.find((p) => p.id === pillar.id)!;
      const key = `${moved.row},${moved.col}`;
      if (!seen.has(key)) {
        seen.add(key);
        targets.push({ row: moved.row, col: moved.col });
      }
    }
    return targets;
  }

  for (let pos = pillar.trackMin; pos <= pillar.trackMax; pos++) {
    const nr = isVert ? pos : pillar.row;
    const nc = isVert ? pillar.col : pos;
    const res = applyPillarMove(level, pillars, pillar.id, nr, nc);
    if (!res.changed) continue;
    const moved = res.pillars.find((p) => p.id === pillar.id)!;
    const key = `${moved.row},${moved.col}`;
    if (!seen.has(key)) {
      seen.add(key);
      targets.push({ row: moved.row, col: moved.col });
    }
  }

  return targets;
}

/**
 * Single source of truth for shadow physics & win verification.
 * - voidTiles block walking ONLY (never shadows).
 * - foxStart & burrowGoal are NOT magically shaded when requireShadedEndpoints is true (default).
 * - A tile is safe ONLY if shaded from EVERY active sunSource.
 */
export function evaluateBoard(level: LevelDefinition, pillars: PillarPiece[]): BoardEvaluation {
  const { rows, cols } = level;
  const blocked: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
  const shadowCaster: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
  const sunHitCount: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));

  const casters: Array<{ row: number; col: number; shadowLength: number }> = [];

  for (const obs of level.staticObstacles) {
    const blocksMove = obs.blocksMovement ?? obs.kind !== 'OVERHANG';
    if (isInBounds(level, obs.row, obs.col)) {
      if (blocksMove) blocked[obs.row][obs.col] = true;
      shadowCaster[obs.row][obs.col] = true;
      casters.push(obs);
    }
  }

  // voidTiles block movement ONLY — never shadow rays!
  for (const v of level.voidTiles ?? []) {
    if (isInBounds(level, v.row, v.col)) {
      blocked[v.row][v.col] = true;
    }
  }

  for (const p of pillars) {
    if (isInBounds(level, p.row, p.col)) {
      blocked[p.row][p.col] = true;
      shadowCaster[p.row][p.col] = true;
      casters.push(p);
    }
  }

  const shaded: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(true));

  for (const source of level.sunSources) {
    const delta = DIR_DELTAS[source.direction];
    const shadedFromThisSource: boolean[][] = Array.from({ length: rows }, () =>
      Array(cols).fill(false)
    );

    for (const obj of casters) {
      for (let dist = 1; dist <= obj.shadowLength; dist++) {
        const nr = obj.row + delta.row * dist;
        const nc = obj.col + delta.col * dist;
        if (!isInBounds(level, nr, nc)) break;
        shadedFromThisSource[nr][nc] = true;
        if (shadowCaster[nr][nc]) break;
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!shadedFromThisSource[r][c]) {
          shaded[r][c] = false;
          sunHitCount[r][c] += 1;
        }
      }
    }
  }

  // Only allow legacy auto-shelter if explicitly opted in
  if (level.requireShadedEndpoints === false) {
    shaded[level.foxStart.row][level.foxStart.col] = true;
    shaded[level.burrowGoal.row][level.burrowGoal.col] = true;
    sunHitCount[level.foxStart.row][level.foxStart.col] = 0;
    sunHitCount[level.burrowGoal.row][level.burrowGoal.col] = 0;
  }

  const switches = level.sunSwitches ?? [];
  const gateUnlocked = switches.every(
    (sw) => isInBounds(level, sw.row, sw.col) && !shaded[sw.row][sw.col]
  );

  let bridgePath: GridPos[] | null = null;
  let fireflyCollected = false;

  if (gateUnlocked) {
    if (level.bonusFirefly) {
      const toBerry = findSafePath(level, shaded, blocked, level.foxStart, level.bonusFirefly);
      const fromBerry = toBerry
        ? findSafePath(level, shaded, blocked, level.bonusFirefly, level.burrowGoal)
        : null;
      if (toBerry && fromBerry) {
        bridgePath = [...toBerry, ...fromBerry.slice(1)];
        fireflyCollected = true;
      }
    }
    if (!bridgePath) {
      bridgePath = findSafePath(level, shaded, blocked, level.foxStart, level.burrowGoal);
      if (bridgePath && level.bonusFirefly) {
        fireflyCollected = Boolean(
          findSafePath(level, shaded, blocked, level.foxStart, level.bonusFirefly)
        );
      }
    }
  }

  return { shaded, blocked, sunHitCount, bridgePath, gateUnlocked, fireflyCollected };
}

export function findSafePath(
  level: LevelDefinition,
  shaded: boolean[][],
  blocked: boolean[][],
  start: GridPos,
  goal: GridPos
): GridPos[] | null {
  if (!isInBounds(level, start.row, start.col) || !isInBounds(level, goal.row, goal.col)) {
    return null;
  }
  if (!shaded[start.row][start.col] || blocked[start.row][start.col]) {
    return null;
  }
  if (!shaded[goal.row][goal.col] || blocked[goal.row][goal.col]) {
    return null;
  }

  const queue: GridPos[][] = [[start]];
  const visited = new Set<string>([`${start.row},${start.col}`]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const curr = path[path.length - 1];
    if (curr.row === goal.row && curr.col === goal.col) return path;

    for (const move of CARDINAL_MOVES) {
      const nr = curr.row + move.row;
      const nc = curr.col + move.col;
      if (!isInBounds(level, nr, nc)) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      if (!shaded[nr][nc] || blocked[nr][nc]) continue;
      visited.add(key);
      queue.push([...path, { row: nr, col: nc }]);
    }
  }

  return null;
}

export function calculateStars(movesUsed: number, parMoves: number): 1 | 2 | 3 {
  if (movesUsed <= parMoves) return 3;
  if (movesUsed <= parMoves + 1) return 2;
  return 1;
}

/**
 * Anti-farming reward matrix (single source of truth):
 * - First clear: base +20 + +10 per star above 1 (1★=20, 2★=30, 3★=40)
 * - Replay upgrade (e.g. 2★→3★): ONLY the new-star delta (+10/star), never base +20 again
 * - Replay same/worse: 0 Sunstones
 * - Starberry is its own separate currency (+1 only first time eaten — no coin double-pay!)
 */
export function calculateLevelReward(
  starsEarned: 1 | 2 | 3,
  prevBestStars: 0 | 1 | 2 | 3,
  ateBerry: boolean,
  prevHadBerry: boolean
): { sunstones: number; newBerry: boolean } {
  const isFirstClear = prevBestStars === 0;
  const sunstones = isFirstClear
    ? 20 + (starsEarned - 1) * 10
    : Math.max(0, starsEarned - prevBestStars) * 10;
  const newBerry = ateBerry && !prevHadBerry;
  return { sunstones, newBerry };
}

