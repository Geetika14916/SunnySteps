export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type TrackAxis = 'VERTICAL' | 'HORIZONTAL';

export interface GridPos {
  row: number;
  col: number;
}

export interface SunSource {
  id: string;
  direction: Direction;
}

export interface StaticObstacle {
  row: number;
  col: number;
  kind: 'WALL' | 'OVERHANG';
  shadowLength: number;
  /** Default true for WALL, false for OVERHANG (casts shadow without blocking walking) */
  blocksMovement?: boolean;
}

export interface PillarPiece {
  id: string;
  row: number;
  col: number;
  trackAxis: TrackAxis;
  trackMin: number;
  trackMax: number;
  shadowLength: number;
  /** Ice-slide mode: pillar slides until hitting a wall, pillar, or track end */
  momentum?: boolean;
  /** Linked rune twins move simultaneously when one is slid */
  linkGroup?: string;
  /** Relative direction multiplier for linked twin (1 = same, -1 = opposite) */
  linkDir?: 1 | -1;
}

export interface SolutionStep {
  pillarId: string;
  targetRow: number;
  targetCol: number;
}

export interface LevelDefinition {
  id: number;
  chapter: number;
  title: string;
  rows: number;
  cols: number;
  sunSources: SunSource[];
  foxStart: GridPos;
  burrowGoal: GridPos;
  /** Optional risky side tile for completionists */
  bonusFirefly?: GridPos;
  /** Crystal switches that must be SUNLIT (unshaded) to unlock the Burrow Gate */
  sunSwitches?: GridPos[];
  /** Non-walkable cliff/void tiles (NEVER block shadows!) */
  voidTiles?: GridPos[];
  staticObstacles: StaticObstacle[];
  pillars: PillarPiece[];
  /** Exact optimal moves for 3 Stars */
  parMoves: number;
  /** Hard move limit */
  maxMoves: number;
  /** If true (default), foxStart and burrowGoal must be shaded by real casters */
  requireShadedEndpoints?: boolean;
}

export interface BoardEvaluation {
  shaded: boolean[][];
  blocked: boolean[][];
  sunHitCount: number[][];
  bridgePath: GridPos[] | null;
  gateUnlocked: boolean;
  fireflyCollected: boolean;
}

export interface MoveResult {
  changed: boolean;
  pillars: PillarPiece[];
}

