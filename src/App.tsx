import { useCallback, useEffect, useRef, useState } from 'react';
import { applyPillarMove, calculateStars, evaluateBoard } from './core/rules';
import { solveLevel } from './core/solver';
import type { BoardEvaluation, GridPos, LevelDefinition, PillarPiece, SolutionStep } from './core/types';
import { LEVELS } from './levels/levels';
import { SceneManager } from './render/SceneManager';
import { adService } from './services/ads';
import { audioService } from './services/audio';
import { hapticsService } from './services/haptics';
import { loadProgress, saveProgress, type PlayerProgress } from './services/storage';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => {
    const saved = loadProgress();
    audioService.setEnabled(saved.soundEnabled);
    hapticsService.setEnabled(saved.hapticsEnabled);
    return saved;
  });

  const levelIndex = Math.max(
    0,
    LEVELS.findIndex((l) => l.id === progress.currentLevelId)
  );
  const currentLevel: LevelDefinition = LEVELS[levelIndex] ?? LEVELS[0];

  const [movesUsed, setMovesUsed] = useState(0);
  const [extraMoves, setExtraMoves] = useState(0);
  const [winStars, setWinStars] = useState<1 | 2 | 3>(3);
  const [winFirefly, setWinFirefly] = useState(false);
  const [winReward, setWinReward] = useState(0);
  const [winWasReplay, setWinWasReplay] = useState(false);
  const [showWinModal, setShowWinModal] = useState(false);
  const [showOutOfMoves, setShowOutOfMoves] = useState(false);
  const [showLevelMap, setShowLevelMap] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [fireflyCaught, setFireflyCaught] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'burn' | 'firefly' | 'unlock' } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'burn' | 'firefly' | 'unlock', durationMs = 1700) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ text, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), durationMs);
    },
    []
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SceneManager | null>(null);
  const pillarsRef = useRef<PillarPiece[]>([]);
  const evalRef = useRef<BoardEvaluation>(evaluateBoard(currentLevel, currentLevel.pillars));
  const hintRef = useRef<SolutionStep | null>(null);
  const foxRef = useRef<{ row: number; col: number; status: 'IDLE' | 'BURN' | 'RUNNING' | 'WON' }>({
    row: currentLevel.foxStart.row,
    col: currentLevel.foxStart.col,
    status: 'IDLE',
  });
  const berryEatenRef = useRef(false);
  const pathAnimRef = useRef<{ path: GridPos[]; idx: number; t: number }>({
    path: [],
    idx: 0,
    t: 0,
  });
  const burnAnimRef = useRef<{ timer: number; target: GridPos | null }>({
    timer: 0,
    target: null,
  });
  const dragRef = useRef<{ pillarId: string | null; preview: GridPos | null }>({
    pillarId: null,
    preview: null,
  });

  const maxMovesAllowed = currentLevel.maxMoves + extraMoves;
  const movesLeft = Math.max(0, maxMovesAllowed - movesUsed);
  const liveStars = calculateStars(movesUsed, currentLevel.parMoves);

  const recomputeEvaluation = useCallback((lvl: LevelDefinition, pillars: PillarPiece[]) => {
    const nextEval = evaluateBoard(lvl, pillars);
    evalRef.current = nextEval;
    return nextEval;
  }, []);

  const initLevel = useCallback(
    (lvl: LevelDefinition) => {
      const cloned = lvl.pillars.map((p) => ({ ...p }));
      pillarsRef.current = cloned;
      recomputeEvaluation(lvl, cloned);
      hintRef.current = null;
      dragRef.current = { pillarId: null, preview: null };
      sceneRef.current?.setGhostPreview(null);
      setMovesUsed(0);
      setExtraMoves(0);
      setShowWinModal(false);
      setShowOutOfMoves(false);
      setFireflyCaught(false);
      setToast(null);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      foxRef.current = { row: lvl.foxStart.row, col: lvl.foxStart.col, status: 'IDLE' };
      pathAnimRef.current = { path: [], idx: 0, t: 0 };
      berryEatenRef.current = false;
      burnAnimRef.current = { timer: 0, target: null };
      sceneRef.current?.loadLevel(lvl);
    },
    [recomputeEvaluation]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const manager = new SceneManager(canvas);
    sceneRef.current = manager;

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      manager.resize(rect.width, rect.height);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      manager.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    initLevel(currentLevel);
  }, [currentLevel, initLevel]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const fox = foxRef.current;
      if (fox.status === 'BURN' && burnAnimRef.current.target) {
        burnAnimRef.current.timer += dt;
        const t = burnAnimRef.current.timer;
        const tgt = burnAnimRef.current.target;
        if (t < 0.2) {
          const p = t / 0.2;
          fox.row = currentLevel.foxStart.row + (tgt.row - currentLevel.foxStart.row) * p * 0.65;
          fox.col = currentLevel.foxStart.col + (tgt.col - currentLevel.foxStart.col) * p * 0.65;
        } else if (t < 0.55) {
          const p = (t - 0.2) / 0.35;
          fox.row =
            currentLevel.foxStart.row + (tgt.row - currentLevel.foxStart.row) * (1 - p) * 0.65;
          fox.col =
            currentLevel.foxStart.col + (tgt.col - currentLevel.foxStart.col) * (1 - p) * 0.65;
        } else {
          fox.row = currentLevel.foxStart.row;
          fox.col = currentLevel.foxStart.col;
          fox.status = 'IDLE';
        }
      } else if (fox.status === 'RUNNING') {
        const pa = pathAnimRef.current;
        pa.t += dt * 4.4;
        if (pa.t >= 1) {
          pa.t = 0;
          pa.idx += 1;
          audioService.step(pa.idx);
          const stepPos = pa.path[Math.min(pa.idx, pa.path.length - 1)];
          if (stepPos) {
            sceneRef.current?.spawnFoxStepSpark(stepPos.row, stepPos.col);
            const sb = currentLevel.bonusFirefly;
            if (sb && !berryEatenRef.current && stepPos.row === sb.row && stepPos.col === sb.col) {
              berryEatenRef.current = true;
              setFireflyCaught(true);
              sceneRef.current?.eatStarberry(sb.row, sb.col);
              audioService.eatBerry();
              hapticsService.firefly();
              showToast('Starberry eaten! +15 bonus', 'firefly', 1400);
            }
          }
          if (pa.idx >= pa.path.length - 1) {
            fox.status = 'WON';
            audioService.win();
            hapticsService.win();
            sceneRef.current?.spawnWinBurst();
            setTimeout(() => setShowWinModal(true), 280);
          }
        }
        if (fox.status === 'RUNNING') {
          const a = pa.path[pa.idx];
          const b = pa.path[pa.idx + 1];
          fox.row = a.row + (b.row - a.row) * pa.t;
          fox.col = a.col + (b.col - a.col) * pa.t;
        }
      }

      sceneRef.current?.renderFrame(
        dt,
        elapsed,
        pillarsRef.current,
        evalRef.current,
        fox.row,
        fox.col,
        fox.status,
        hintRef.current
      );

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [currentLevel]);

  const triggerFoxBurn = () => {
    if (foxRef.current.status !== 'IDLE') return;
    const { shaded } = evalRef.current;
    const dirs = [
      { row: 0, col: 1 },
      { row: -1, col: 0 },
      { row: 1, col: 0 },
      { row: 0, col: -1 },
    ];
    let target: GridPos = { row: currentLevel.foxStart.row, col: currentLevel.foxStart.col + 1 };
    for (const d of dirs) {
      const nr = currentLevel.foxStart.row + d.row;
      const nc = currentLevel.foxStart.col + d.col;
      if (nr >= 0 && nc >= 0 && nr < currentLevel.rows && nc < currentLevel.cols && !shaded[nr][nc]) {
        target = { row: nr, col: nc };
        break;
      }
    }
    foxRef.current.status = 'BURN';
    burnAnimRef.current = { timer: 0, target };
    showToast('Ouch! Keep Lumi in the shadows!', 'burn', 950);
    sceneRef.current?.spawnBurnSmoke(target.row, target.col);
    audioService.burn();
    hapticsService.burn();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (foxRef.current.status !== 'IDLE' || movesLeft <= 0) return;
    const canvas = canvasRef.current;
    const scene = sceneRef.current;
    if (!canvas || !scene) return;

    const rect = canvas.getBoundingClientRect();
    const pickedId = scene.pickPillarId(e.clientX, e.clientY, rect);
    if (pickedId) {
      audioService.select();
      scene.setActiveDragPillar(pickedId);
      dragRef.current = { pillarId: pickedId, preview: null };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    const g = scene.screenToGrid(e.clientX, e.clientY, rect);
    if (Math.abs(g.row - foxRef.current.row) <= 0.6 && Math.abs(g.col - foxRef.current.col) <= 0.6) {
      triggerFoxBurn();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.pillarId) return;
    const canvas = canvasRef.current;
    const scene = sceneRef.current;
    if (!canvas || !scene) return;

    const rect = canvas.getBoundingClientRect();
    const g = scene.screenToGrid(e.clientX, e.clientY, rect);
    // Anti-cheat: only preview target ghost position while dragging — no free shadow-peeking!
    const sim = applyPillarMove(currentLevel, pillarsRef.current, drag.pillarId, g.row, g.col);
    if (sim.changed) {
      const moved = sim.pillars.find((p) => p.id === drag.pillarId)!;
      drag.preview = { row: moved.row, col: moved.col };
      scene.setGhostPreview(drag.preview);
    } else {
      drag.preview = null;
      scene.setGhostPreview(null);
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag.pillarId) return;
    const scene = sceneRef.current;
    scene?.setGhostPreview(null);
    scene?.setActiveDragPillar(null);

    if (drag.preview) {
      const res = applyPillarMove(
        currentLevel,
        pillarsRef.current,
        drag.pillarId,
        drag.preview.row,
        drag.preview.col
      );
      if (res.changed) {
        const piece = pillarsRef.current.find((p) => p.id === drag.pillarId);
        const moved = res.pillars.find((p) => p.id === drag.pillarId);
        if (piece?.momentum) audioService.iceSlide();
        else audioService.slide();
        hapticsService.tick();
        if (moved) {
          scene?.spawnPillarMovePuff(
            moved.row,
            moved.col,
            piece?.momentum ? 'ice' : piece?.linkGroup ? 'link' : 'normal'
          );
        }

        const prevEval = evalRef.current;
        pillarsRef.current = res.pillars;
        hintRef.current = null;
        const nextMovesUsed = movesUsed + 1;
        setMovesUsed(nextMovesUsed);

        const evalAfter = recomputeEvaluation(currentLevel, res.pillars);

        // Burrow gate unlock / lock reaction (starry burst + chime only — no cluttering toast!)
        if ((currentLevel.sunSwitches?.length ?? 0) > 0) {
          if (!prevEval.gateUnlocked && evalAfter.gateUnlocked) {
            scene?.spawnGateUnlockBurst();
            audioService.gateUnlock();
            hapticsService.unlock();
          } else if (prevEval.gateUnlocked && !evalAfter.gateUnlocked) {
            audioService.gateLock();
          }
        }
        if (evalAfter.bridgePath) {
          const stars = calculateStars(nextMovesUsed, currentLevel.parMoves);
          setWinStars(stars);
          setWinFirefly(evalAfter.fireflyCollected);
          const existing = progress.records[currentLevel.id];
          const isFirstClear = !existing;
          const newStarBonus = existing ? Math.max(0, stars - existing.stars) * 10 : 0;
          const newFireflyBonus = evalAfter.fireflyCollected && !existing?.firefly ? 15 : 0;
          const earned = isFirstClear ? 20 + newFireflyBonus : newStarBonus + newFireflyBonus;
          setWinReward(earned);
          setWinWasReplay(!isFirstClear);

          foxRef.current.status = 'RUNNING';
          pathAnimRef.current = { path: evalAfter.bridgePath, idx: 0, t: 0 };

          setProgress((prev) => {
            const prevRec = prev.records[currentLevel.id];
            const bestStars = prevRec ? (Math.max(prevRec.stars, stars) as 1 | 2 | 3) : stars;
            const bestMoves = prevRec ? Math.min(prevRec.bestMoves, nextMovesUsed) : nextMovesUsed;
            const firefly = Boolean(prevRec?.firefly || evalAfter.fireflyCollected);
            return {
              ...prev,
              records: {
                ...prev.records,
                [currentLevel.id]: { stars: bestStars, bestMoves, firefly },
              },
              unlockedLevelId: Math.max(
                prev.unlockedLevelId,
                LEVELS[Math.min(LEVELS.length - 1, levelIndex + 1)].id
              ),
            };
          });
        } else if (nextMovesUsed >= maxMovesAllowed) {
          setTimeout(() => setShowOutOfMoves(true), 220);
        }
      }
    }

    dragRef.current = { pillarId: null, preview: null };
  };

  const handleHint = async () => {
    if (foxRef.current.status !== 'IDLE') return;
    const ok = await adService.showRewarded('HINT');
    if (!ok) return;
    const res = solveLevel({
      ...currentLevel,
      pillars: pillarsRef.current.map((p) => ({ ...p })),
    });
    if (res.solvable && res.steps.length > 0) {
      hintRef.current = res.steps[0];
    }
  };

  const claimWinAndAdvance = async (triple: boolean) => {
    if (triple && winReward > 0) {
      const ok = await adService.showRewarded('TRIPLE_REWARD');
      if (!ok) return;
    }
    const reward = triple ? winReward * 3 : winReward;
    const nextIdx = (levelIndex + 1) % LEVELS.length;
    setProgress((prev) => ({
      ...prev,
      sunstones: prev.sunstones + reward,
      currentLevelId: LEVELS[nextIdx].id,
      unlockedLevelId: Math.max(prev.unlockedLevelId, LEVELS[nextIdx].id),
    }));
  };

  return (
    <div className="app-shell">
      <div className="phone-frame">
        <div className="top-bar">
          <div className="top-left-group">
            <button className="icon-btn" onClick={() => setShowSettings(true)} aria-label="Settings">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
            <button className="icon-btn" onClick={() => setShowLevelMap(true)} aria-label="Levels">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            </button>
            <div className="level-pill">
              <div className="title">LVL {currentLevel.id} • {currentLevel.title}</div>
              <div className="stars-row">
                {[1, 2, 3].map((s) => (
                  <span key={s} className={s <= liveStars ? 'star-on' : 'star-off'}>★</span>
                ))}
                {currentLevel.bonusFirefly && (
                  <span
                    className={`firefly-badge ${fireflyCaught ? 'caught' : ''}`}
                    title={fireflyCaught ? 'Starberry Eaten!' : 'Starberry'}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z" />
                    </svg>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="sunstone-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="#fde047">
              <path d="M12 2l3.1 6.9L22 12l-6.9 3.1L12 22l-3.1-6.9L2 12l6.9-3.1L12 2z" />
            </svg>
            <span>{progress.sunstones}</span>
          </div>
        </div>

        <div className="stage-wrap">
          {toast && <div className={`toast ${toast.tone}`}>{toast.text}</div>}
          <canvas
            ref={canvasRef}
            className="stage-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          />
        </div>

        <div className="bottom-dock">
          <button className="dock-btn" onClick={() => initLevel(currentLevel)} aria-label="Restart">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
          <div className="moves-pill" style={{ color: movesLeft <= 1 ? '#fb7185' : '#e8eefc' }}>
            MOVES: {movesLeft} / {maxMovesAllowed}
          </div>
          <button className="dock-btn hint" onClick={() => void handleHint()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18h6" />
              <path d="M10 22h4" />
              <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
            </svg>
            <span>HINT</span>
          </button>
        </div>

        {showOutOfMoves && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h2>Out of Moves</h2>
              <p>Try a sharper sequence or watch a short ad for +2 extra moves.</p>
              <button
                className="action-btn primary"
                onClick={async () => {
                  const ok = await adService.showRewarded('EXTRA_MOVES');
                  if (!ok) return;
                  setExtraMoves((m) => m + 2);
                  setShowOutOfMoves(false);
                }}
              >
                Watch Ad for +2 Moves
              </button>
              <button className="action-btn secondary" onClick={() => initLevel(currentLevel)}>
                Retry Level
              </button>
            </div>
          </div>
        )}

        {showWinModal && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div style={{ fontSize: 28, letterSpacing: 6 }}>
                {[1, 2, 3].map((s) => (
                  <span key={s} className={s <= winStars ? 'star-on' : 'star-off'}>★</span>
                ))}
              </div>
              <h2>{winStars === 3 ? 'Perfect Shadow Bridge!' : 'Level Clear'}</h2>
              <p>
                Solved in {movesUsed} move(s) (Par: {currentLevel.parMoves})
                {winFirefly ? ' • Starberry Eaten!' : ''}
                {winWasReplay && winReward === 0 ? ' • Already claimed' : ''}
              </p>
              {winReward > 0 && (
                <button className="action-btn primary" onClick={() => void claimWinAndAdvance(true)}>
                  Watch Ad for 3x Sunstones (+{winReward * 3})
                </button>
              )}
              <button
                className={`action-btn ${winReward > 0 ? 'secondary' : 'primary'}`}
                onClick={() => void claimWinAndAdvance(false)}
              >
                {winReward > 0 ? `Claim +${winReward} & Next Level` : 'Next Level'}
              </button>
              {winStars < 3 ? (
                <button className="action-btn secondary" onClick={() => initLevel(currentLevel)}>
                  Replay for 3 Stars
                </button>
              ) : (
                <button className="action-btn secondary" onClick={() => initLevel(currentLevel)}>
                  Replay Level
                </button>
              )}
            </div>
          </div>
        )}

        {showLevelMap && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h2>Select Level</h2>
              <p>Chase 3 Stars & Bonus Fireflies across the cavern.</p>
              <div className="level-grid">
                {LEVELS.map((lvl) => {
                  const rec = progress.records[lvl.id];
                  const locked = lvl.id > progress.unlockedLevelId;
                  return (
                    <button
                      key={lvl.id}
                      disabled={locked}
                      className={`level-card ${lvl.id === currentLevel.id ? 'active' : ''} ${locked ? 'locked' : ''}`}
                      onClick={() => {
                        setProgress((p) => ({ ...p, currentLevelId: lvl.id }));
                        setShowLevelMap(false);
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 14 }}>#{lvl.id}</div>
                      <div style={{ fontSize: 10, marginTop: 2 }}>
                        {[1, 2, 3].map((s) => (
                          <span key={s} className={rec && s <= rec.stars ? 'star-on' : 'star-off'}>★</span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
              <button className="action-btn primary" onClick={() => setShowLevelMap(false)}>
                Close
              </button>
            </div>
          </div>
        )}

        {showSettings && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h2>Settings</h2>
              <p>SunnyStep V2 • Zero-Loophole Engine</p>
              <button
                className="action-btn secondary"
                onClick={() =>
                  setProgress((p) => {
                    const next = !p.soundEnabled;
                    audioService.setEnabled(next);
                    return { ...p, soundEnabled: next };
                  })
                }
              >
                Sound: {progress.soundEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                className="action-btn secondary"
                onClick={() =>
                  setProgress((p) => {
                    const next = !p.hapticsEnabled;
                    hapticsService.setEnabled(next);
                    return { ...p, hapticsEnabled: next };
                  })
                }
              >
                Haptics: {progress.hapticsEnabled ? 'ON' : 'OFF'}
              </button>
              <button className="action-btn primary" onClick={() => setShowSettings(false)}>
                Back to Cave
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

