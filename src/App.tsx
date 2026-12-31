import { useCallback, useEffect, useRef, useState } from 'react';
import { applyPillarMove, calculateLevelReward, calculateStars, evaluateBoard } from './core/rules';
import { solveLevel } from './core/solver';
import type { BoardEvaluation, GridPos, LevelDefinition, PillarPiece, SolutionStep } from './core/types';
import { LEVELS } from './levels/levels';
import { SceneManager } from './render/SceneManager';
import { loadChromaKeyDataUrl } from './render/materials';
import { adService } from './services/ads';
import { audioService } from './services/audio';
import { hapticsService } from './services/haptics';
import {
  CAVE_WORLDS,
  FOX_SKINS,
  HINT_PACKS,
  getCaveWorld,
  getFoxSkin,
} from './services/shop';
import {
  AD_COIN_REWARD,
  DAILY_AD_COIN_CAP,
  DAILY_CHECKIN_REWARD,
  canClaimDailyGift,
  getAvailableStarberries,
  getDailyAdCoinsEarned,
  getFreeHintsLeft,
  getTodayKey,
  loadProgress,
  saveProgress,
  type PlayerProgress,
} from './services/storage';

function ChromaSprite({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string>('');
  useEffect(() => {
    let alive = true;
    void loadChromaKeyDataUrl(src).then((out) => {
      if (alive) setUrl(out);
    });
    return () => {
      alive = false;
    };
  }, [src]);

  if (!url) return null;
  return <img src={url} alt={alt} className={className} draggable={false} />;
}

/** Mini Isometric 3D-styled Board + Pillars + Shadow + Burrow Diorama (no Lumi) */
function WorldDiorama({
  world,
  size = 'lg',
}: {
  world: ReturnType<typeof getCaveWorld>;
  size?: 'sm' | 'lg';
}) {
  const w = size === 'lg' ? 196 : 118;
  const h = size === 'lg' ? 148 : 82;
  return (
    <svg width={w} height={h} viewBox="0 0 200 150" fill="none" className="world-diorama-svg">
      <defs>
        <radialGradient id={`bg-${world.id}-${size}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={world.hearthColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={world.bgHex} stopOpacity="0.95" />
        </radialGradient>
      </defs>
      <rect x="6" y="6" width="188" height="138" rx="18" fill={`url(#bg-${world.id}-${size})`} stroke="rgba(255,255,255,0.1)" />

      {/* Floating cave spores */}
      <circle cx="34" cy="42" r="3" fill={world.sporeHex} opacity="0.8" />
      <circle cx="164" cy="34" r="2.5" fill={world.sporeHex} opacity="0.7" />
      <circle cx="150" cy="112" r="2" fill={world.sporeHex} opacity="0.6" />
      <circle cx="48" cy="116" r="2.2" fill={world.sporeHex} opacity="0.65" />

      {/* Isometric Stone Board Base */}
      <polygon points="100,46 164,78 100,112 36,78" fill={world.borderHex} />
      <polygon points="36,78 100,112 100,122 36,88" fill={world.borderHex} opacity="0.85" />
      <polygon points="164,78 100,112 100,122 164,88" fill="#090c18" opacity="0.55" />

      {/* Checkered Playable Tiles */}
      <polygon points="100,52 128,66 100,80 72,66" fill={world.tileLightHex} />
      <polygon points="128,66 156,80 128,94 100,80" fill={world.tileDarkHex} />
      <polygon points="72,66 100,80 72,94 44,80" fill={world.tileDarkHex} />
      <polygon points="100,80 128,94 100,108 72,94" fill={world.tileLightHex} />

      {/* Cast Shadow Strip across tiles */}
      <polygon points="84,72 122,91 108,98 70,79" fill="#141a3d" opacity="0.58" />

      {/* Carved Stone Pillar 1 (tall back) */}
      <polygon points="80,26 92,32 92,66 80,60" fill={world.pillarTintHex} />
      <polygon points="92,32 104,26 104,60 92,66" fill={world.pillarTintHex} opacity="0.72" />
      <polygon points="80,26 92,20 104,26 92,32" fill="#ffffff" opacity="0.9" />

      {/* Carved Stone Pillar 2 (medium front-left) */}
      <polygon points="56,46 66,51 66,76 56,71" fill={world.pillarTintHex} />
      <polygon points="66,51 76,46 76,71 66,76" fill={world.pillarTintHex} opacity="0.72" />
      <polygon points="56,46 66,41 76,46 66,51" fill="#ffffff" opacity="0.9" />

      {/* Cozy Glowing Burrow on right corner */}
      <ellipse cx="142" cy="70" rx="14" ry="11" fill="#2e3a32" />
      <path d="M133 74 A9 9 0 0 1 151 74 Z" fill={world.hearthColor} />
      <circle cx="142" cy="72" r="11" fill={world.hearthColor} opacity="0.28" />
    </svg>
  );
}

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
  const [showShop, setShowShop] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [lumiHopping, setLumiHopping] = useState(false);
  const [shopTab, setShopTab] = useState<'SKINS' | 'BURROW' | 'BOOSTERS'>('SKINS');
  const [previewSkinId, setPreviewSkinId] = useState<string | null>(null);
  const [previewThemeId, setPreviewThemeId] = useState<string | null>(null);
  const [showHintChoice, setShowHintChoice] = useState(false);
  const [usedExtraMoves, setUsedExtraMoves] = useState(false);
  const [showHome, setShowHome] = useState(true);
  const [homeLeaving, setHomeLeaving] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const [stageFading, setStageFading] = useState(false);
  const [fireflyCaught, setFireflyCaught] = useState(false);
  const [tipDismissedThisRun, setTipDismissedThisRun] = useState(false);

  // Data-driven first-time mechanic coach tip — NEVER shows on already-cleared levels!
  const activeMechanicTip: { id: string; tone: string; text: string } | null = (() => {
    if (progress.records[currentLevel.id]) return null;
    const seen = new Set(progress.seenTips);
    if (currentLevel.id === 1 && !seen.has('NORMAL')) {
      return { id: 'NORMAL', tone: 'normal', text: "Drag stones to shade Lumi's path" };
    }
    if (currentLevel.pillars.some((p) => p.momentum) && !seen.has('ICE')) {
      return { id: 'ICE', tone: 'ice', text: 'Ice slides till blocked — use a stone to stop it' };
    }
    if (currentLevel.pillars.some((p) => Boolean(p.linkGroup)) && !seen.has('TWINS')) {
      return { id: 'TWINS', tone: 'twins', text: 'Linked stones move opposite together' };
    }
    if ((currentLevel.sunSwitches?.length ?? 0) > 0 && !seen.has('CRYSTAL')) {
      return { id: 'CRYSTAL', tone: 'crystal', text: 'Shine light on the red crystal to unlock the Burrow' };
    }
    if (Boolean(currentLevel.bonusFirefly) && !seen.has('STARBERRY')) {
      return { id: 'STARBERRY', tone: 'starberry', text: "Route Lumi's shadow path through the Starberry" };
    }
    return null;
  })();

  const totalStarsEarned = Object.values(progress.records).reduce((sum, r) => sum + r.stars, 0);
  const totalBerriesInGame = LEVELS.filter((l) => Boolean(l.bonusFirefly)).length;
  const hasAnyProgress = Object.keys(progress.records).length > 0;
  const levelsClearedCount = Object.keys(progress.records).length;
  const berriesCollectedCount = Object.values(progress.records).filter((r) => r.firefly).length;
  const threeStarCount = Object.values(progress.records).filter((r) => r.stars === 3).length;

  const dailyGiftReady = canClaimDailyGift(progress);
  const adCoinsToday = getDailyAdCoinsEarned(progress);
  const adCoinsLeftToday = Math.max(0, DAILY_AD_COIN_CAP - adCoinsToday);

  const questsList = [
    {
      id: 'clear_2',
      title: 'Clear 2 Levels',
      current: Math.min(2, levelsClearedCount),
      target: 2,
      reward: 40,
    },
    {
      id: 'berry_1',
      title: 'Collect 1 Starberry',
      current: Math.min(1, berriesCollectedCount),
      target: 1,
      reward: 50,
    },
    {
      id: 'stars_3',
      title: 'Earn 3 Stars on a Level',
      current: Math.min(1, threeStarCount),
      target: 1,
      reward: 60,
    },
  ];
  const questsClaimable = questsList.filter(
    (q) => q.current >= q.target && !progress.questClaims.includes(q.id)
  ).length;
  const questsDoneCount = questsList.filter((q) => progress.questClaims.includes(q.id)).length;

  const triggerLumiTap = () => {
    audioService.select();
    hapticsService.tick();
    setLumiHopping(true);
    window.setTimeout(() => setLumiHopping(false), 450);
  };

  const handleClaimDailyGift = () => {
    if (!dailyGiftReady) return;
    audioService.gateUnlock();
    hapticsService.unlock();
    const today = getTodayKey();
    setProgress((p) => ({
      ...p,
      sunstones: p.sunstones + DAILY_CHECKIN_REWARD,
      dailyGiftDate: today,
      dailyGiftStreak: p.dailyGiftStreak + 1,
    }));
  };

  const handleWatchAdForCoins = async () => {
    if (adCoinsLeftToday < AD_COIN_REWARD) return;
    const ok = await adService.showRewarded('HINT');
    if (!ok) return;
    audioService.gateUnlock();
    hapticsService.unlock();
    const today = getTodayKey();
    setProgress((p) => {
      const prevEarned = p.dailyAdCoinsDate === today ? p.dailyAdCoinsEarned : 0;
      const grant = Math.min(AD_COIN_REWARD, DAILY_AD_COIN_CAP - prevEarned);
      return {
        ...p,
        sunstones: p.sunstones + grant,
        dailyAdCoinsDate: today,
        dailyAdCoinsEarned: prevEarned + grant,
      };
    });
  };

  const goHome = () => {
    audioService.select();
    setShowLevelMap(false);
    setShowSettings(false);
    setShowShop(false);
    setShowWinModal(false);
    setShowOutOfMoves(false);
    setShowHintChoice(false);
    if (foxRef.current.status !== 'IDLE') {
      initLevel(currentLevel);
    }
    setShowHome(true);
  };

  const startFromHome = () => {
    audioService.select();
    if (foxRef.current.status !== 'IDLE') {
      initLevel(currentLevel);
    }
    setHomeLeaving(true);
    window.setTimeout(() => {
      setShowHome(false);
      setHomeLeaving(false);
    }, 360);
  };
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

  const runWithTransition = useCallback((fn: () => void) => {
    setStageFading(true);
    window.setTimeout(() => {
      fn();
      window.requestAnimationFrame(() => setStageFading(false));
    }, 180);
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
      setUsedExtraMoves(false);
      setShowHintChoice(false);
      setShowWinModal(false);
      setShowOutOfMoves(false);
      setFireflyCaught(false);
      setTipDismissedThisRun(false);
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
    const initSkin = getFoxSkin(progress.equippedSkin);
    const initTheme = getCaveWorld(progress.equippedTheme);
    manager.setCosmetics(
      initSkin.sparkColor,
      initTheme,
      initSkin.spriteSrc
    );

    // Fade out minimal loader the exact instant real WebGL textures finish loading (zero fake timer!)
    let cancelled = false;
    void manager.assetsReady.then(() => {
      if (cancelled) return;
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        setSplashFading(true);
        window.setTimeout(() => {
          if (!cancelled) setShowSplash(false);
        }, 360);
      });
    });

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      manager.resize(rect.width, rect.height);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', handleResize);
      manager.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    initLevel(currentLevel);
  }, [currentLevel, initLevel]);

  const activeSkinObj = getFoxSkin(previewSkinId ?? progress.equippedSkin);
  const activeThemeObj = getCaveWorld(previewThemeId ?? progress.equippedTheme);

  useEffect(() => {
    const mgr = sceneRef.current;
    if (!mgr) return;
    mgr.setSceneMode(showHome || showShop ? 'LOBBY' : 'GAME');
  }, [showHome, showShop]);

  useEffect(() => {
    sceneRef.current?.setCosmetics(
      activeSkinObj.sparkColor,
      activeThemeObj,
      activeSkinObj.spriteSrc
    );
  }, [activeSkinObj, activeThemeObj, currentLevel]);

  const closeShop = () => {
    audioService.select();
    setPreviewSkinId(null);
    setPreviewThemeId(null);
    setShowShop(false);
  };

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        last = performance.now();
        rafId = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(rafId);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const loop = (now: number) => {
      if (paused) return;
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
        pa.t += dt * 2.6;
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
              showToast('Starberry eaten! +1 Berry', 'firefly', 1400);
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
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelAnimationFrame(rafId);
    };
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
        setTipDismissedThisRun(true);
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
          const prevStars = (existing?.stars ?? 0) as 0 | 1 | 2 | 3;
          const rewardRes = calculateLevelReward(
            stars,
            prevStars,
            evalAfter.fireflyCollected,
            Boolean(existing?.firefly)
          );
          setWinReward(rewardRes.sunstones);
          setWinWasReplay(!isFirstClear);

          foxRef.current.status = 'RUNNING';
          pathAnimRef.current = { path: evalAfter.bridgePath, idx: 0, t: 0 };

          setProgress((prev) => {
            const prevRec = prev.records[currentLevel.id];
            const bestStars = prevRec ? (Math.max(prevRec.stars, stars) as 1 | 2 | 3) : stars;
            const bestMoves = prevRec ? Math.min(prevRec.bestMoves, nextMovesUsed) : nextMovesUsed;
            const firefly = Boolean(prevRec?.firefly || evalAfter.fireflyCollected);
            const nextSeen = activeMechanicTip && !prev.seenTips.includes(activeMechanicTip.id)
              ? [...prev.seenTips, activeMechanicTip.id]
              : prev.seenTips;
            return {
              ...prev,
              sunstones: prev.sunstones + rewardRes.sunstones,
              seenTips: nextSeen,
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

  const freeHintsLeft = getFreeHintsLeft(progress);
  const totalHintsLeft = freeHintsLeft + progress.bonusHints;
  const availableBerries = getAvailableStarberries(progress);
  const HINT_COST = 50;

  const revealHintStep = () => {
    const res = solveLevel({
      ...currentLevel,
      pillars: pillarsRef.current.map((p) => ({ ...p })),
    });
    if (res.solvable && res.steps.length > 0) {
      hintRef.current = res.steps[0];
    }
  };

  const handleHint = () => {
    if (foxRef.current.status !== 'IDLE') return;
    if (freeHintsLeft > 0) {
      const today = getTodayKey();
      setProgress((prev) => ({
        ...prev,
        freeHintsDate: today,
        freeHintsUsed: prev.freeHintsDate === today ? prev.freeHintsUsed + 1 : 1,
      }));
      revealHintStep();
      return;
    }
    if (progress.bonusHints > 0) {
      setProgress((prev) => ({
        ...prev,
        bonusHints: Math.max(0, prev.bonusHints - 1),
      }));
      revealHintStep();
      return;
    }
    setShowHintChoice(true);
  };

  const claimWinAndAdvance = async (double: boolean) => {
    if (double && winReward > 0) {
      const ok = await adService.showRewarded('TRIPLE_REWARD');
      if (!ok) return;
    }
    const bonus = double ? winReward : 0;
    const nextIdx = (levelIndex + 1) % LEVELS.length;
    runWithTransition(() => {
      setProgress((prev) => ({
        ...prev,
        sunstones: prev.sunstones + bonus,
        currentLevelId: LEVELS[nextIdx].id,
        unlockedLevelId: Math.max(prev.unlockedLevelId, LEVELS[nextIdx].id),
      }));
    });
  };

  return (
    <div className="app-shell">
      <div className="phone-frame">
        {!showHome && !showShop && (
          <div className="top-bar">
            <div className="top-left-group">
              <button className="icon-btn" onClick={goHome} aria-label="Home" title="Home">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 10.5L12 3l9 7.5" />
                  <path d="M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10" />
                </svg>
              </button>
              <button className="icon-btn" onClick={() => setShowLevelMap(true)} aria-label="Chapters" title="Chapters">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
              </button>
              <div className="level-pill">
                <div className="title">LVL {currentLevel.id}</div>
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

            <div className="top-right-group">
              <div className="sunstone-pill" title="Sunstones">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#fde047">
                  <path d="M12 2l3.1 6.9L22 12l-6.9 3.1L12 22l-3.1-6.9L2 12l6.9-3.1L12 2z" />
                </svg>
                <span>{progress.sunstones}</span>
              </div>
              <button className="icon-btn" onClick={() => setShowSettings(true)} aria-label="Settings" title="Settings">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </button>
            </div>
          </div>
        )}

        <div className="stage-wrap">
          {!showHome && toast && <div className={`toast ${toast.tone}`}>{toast.text}</div>}
          {!showHome && !tipDismissedThisRun && !showWinModal && !showOutOfMoves && activeMechanicTip && (
            <div className={`coach-pill ${activeMechanicTip.tone}`}>
              <span className="coach-dot" />
              <span>{activeMechanicTip.text}</span>
            </div>
          )}
          <canvas
            ref={canvasRef}
            className="stage-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          />
          <div className={`stage-curtain ${stageFading ? 'active' : ''}`} />
        </div>

        {showHome && !showShop && !showLevelMap && (() => {
          const CHAPTER_LABELS: Record<number, string> = {
            1: 'Chapter 1 • Sunlit Courtyard',
            2: 'Chapter 2 • Crystal Locks',
            3: 'Chapter 3 • Mirror Sanctuary',
            4: 'Chapter 4 • Prism Conservatory',
          };
          const chapterLabel = CHAPTER_LABELS[currentLevel.chapter] ?? `Chapter ${currentLevel.chapter}`;
          const equippedSkinName = getFoxSkin(progress.equippedSkin).name;

          return (
            <div className={`lobby-overlay ${homeLeaving ? 'leaving' : ''}`}>
              <div className="lobby-stage-box">
                <div className="lobby-backdrop-img" />
                <div className="lobby-fireflies" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                    <span
                      key={i}
                      className="lobby-firefly"
                      style={{
                        left: `${18 + ((i * 19) % 64)}%`,
                        top: `${22 + ((i * 23) % 52)}%`,
                        animationDelay: `${(i * 0.45).toFixed(2)}s`,
                        animationDuration: `${3.2 + (i % 4) * 0.7}s`,
                      }}
                    />
                  ))}
                </div>
                <div className="lobby-hero-pedestal" onClick={triggerLumiTap} role="button" tabIndex={0} aria-label="Tap Lumi">
                  <div
                    className="lobby-hero-aura"
                    style={{ background: `radial-gradient(circle, ${activeSkinObj.sparkColor}44 0%, transparent 68%)` }}
                  />
                  <div className="lobby-ground-shadow" />
                  <ChromaSprite
                    src={activeSkinObj.spriteSrc}
                    alt={equippedSkinName}
                    className={`lobby-hero-lumi ${lumiHopping ? 'hopping' : ''}`}
                  />
                </div>
              </div>
              <div className="lobby-vignette" />
              {/* Top Bar */}
              <div className="lobby-top">
                <div className="lobby-profile-pill">
                  <img className="lobby-avatar" src="/assets/app-icon.png" alt="Lumi" />
                  <div className="lobby-profile-text">
                    <div className="lobby-profile-title">LVL {currentLevel.id}</div>
                    <div className="lobby-profile-sub">★ {totalStarsEarned} / {LEVELS.length * 3}</div>
                  </div>
                </div>

                <div className="lobby-logo-center">
                  <svg className="lobby-sun-crest" width="44" height="22" viewBox="0 0 64 28" fill="none">
                    <path d="M32 2l3 9 7-6-2 9 9-2-6 7 9 3H12l9-3-6-7 9 2-2-9 7 6 3-9z" fill="url(#crestGold)" />
                    <defs>
                      <linearGradient id="crestGold" x1="32" y1="2" x2="32" y2="24" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#fef08a" />
                        <stop offset="1" stopColor="#d97706" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="lobby-logo-wordmark">SUNNYSTEP</span>
                </div>

                <div className="lobby-top-right">
                  <div className="currency-pill-v2 gold" title="Sunstones">
                    <span className="currency-badge gold">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                        <path d="M12 2l3.4 6.6L22 12l-6.6 3.4L12 22l-3.4-6.6L2 12l6.6-3.4L12 2z" fill="url(#coinGem)" stroke="#fef08a" strokeWidth="1.2" />
                        <defs>
                          <linearGradient id="coinGem" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
                            <stop stopColor="#fef08a" />
                            <stop offset="0.55" stopColor="#f59e0b" />
                            <stop offset="1" stopColor="#b45309" />
                          </linearGradient>
                        </defs>
                      </svg>
                    </span>
                    <span className="currency-val">{progress.sunstones}</span>
                  </div>
                  {totalBerriesInGame > 0 && (
                    <div className="currency-pill-v2 berry" title="Starberries">
                      <span className="currency-badge berry">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                          <path d="M12 6c-2.8-2.8-5.5-2.4-6.6-.4 2.2.6 4 .8 6.6 1.7 2.6-.9 4.4-1.1 6.6-1.7-1.1-2-3.8-2.4-6.6.4z" fill="#4ade80" />
                          <path d="M12 7.2l2.4 4.5 5 .8-3.6 3.5.9 5-4.7-2.4L7.3 21l.9-5-3.6-3.5 5-.8L12 7.2z" fill="#f43f5e" stroke="#ffe4e6" strokeWidth="1.1" />
                        </svg>
                      </span>
                      <span className="currency-val">{availableBerries}</span>
                    </div>
                  )}
                  <button
                    className="icon-btn"
                    onClick={() => {
                      audioService.select();
                      setShowSettings(true);
                    }}
                    aria-label="Settings"
                    title="Settings"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Main Stage: Interactive Left Rail | Center Lumi | Right Action Rail */}
              <div className="lobby-body">
                <div className="lobby-rail left">
                  <button
                    className={`lobby-left-card ${dailyGiftReady ? 'highlight' : ''}`}
                    onClick={handleClaimDailyGift}
                    disabled={!dailyGiftReady}
                  >
                    <span className="left-card-icon gift">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect x="4" y="11" width="16" height="10" rx="2" fill="#e11d48" />
                        <rect x="3" y="7" width="18" height="4" rx="1.2" fill="#f43f5e" />
                        <rect x="10.5" y="7" width="3" height="14" fill="#fde047" />
                        <path d="M12 7C9.5 7 7.5 5.6 8 4.2 8.4 3 10.6 3.5 12 7z" fill="#fbbf24" />
                        <path d="M12 7C14.5 7 16.5 5.6 16 4.2 15.6 3 13.4 3.5 12 7z" fill="#fde047" />
                      </svg>
                    </span>
                    <div className="left-card-text">
                      <div className="left-card-title">DAILY CHECK-IN</div>
                      <div className={`left-card-sub ${dailyGiftReady ? 'claim' : ''}`}>
                        {dailyGiftReady
                          ? `CLAIM +${DAILY_CHECKIN_REWARD} ✦`
                          : `Claimed • Day ${progress.dailyGiftStreak}`}
                      </div>
                    </div>
                  </button>

                  <button
                    className={`lobby-left-card ${questsClaimable > 0 ? 'highlight' : ''}`}
                    onClick={() => {
                      audioService.select();
                      setShowQuests(true);
                    }}
                  >
                    <span className="left-card-icon quests">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect x="5" y="4" width="14" height="17" rx="2.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.4" />
                        <rect x="8.5" y="2.5" width="7" height="3" rx="1" fill="#f59e0b" />
                        <path d="M8.5 10l1.5 1.5 3-3" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <line x1="14" y1="10" x2="16.5" y2="10" stroke="#92400e" strokeWidth="1.6" strokeLinecap="round" />
                        <path d="M8.5 14.5l1.5 1.5 3-3" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <line x1="14" y1="14.5" x2="16.5" y2="14.5" stroke="#92400e" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                    </span>
                    <div className="left-card-text">
                      <div className="left-card-title">QUESTS</div>
                      <div className={`left-card-sub ${questsClaimable > 0 ? 'claim' : ''}`}>
                        {questsClaimable > 0
                          ? `${questsClaimable} Ready to Claim!`
                          : `${questsDoneCount}/${questsList.length} Done`}
                      </div>
                    </div>
                  </button>

                  <button
                    className={`lobby-left-card ${adCoinsLeftToday >= AD_COIN_REWARD ? '' : 'done'}`}
                    onClick={() => void handleWatchAdForCoins()}
                    disabled={adCoinsLeftToday < AD_COIN_REWARD}
                  >
                    <span className="left-card-icon ad">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="9.5" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
                        <polygon points="10,8 17,12 10,16" fill="#fffbeb" />
                      </svg>
                    </span>
                    <div className="left-card-text">
                      <div className="left-card-title">FREE COINS</div>
                      <div className="left-card-sub">
                        {adCoinsLeftToday >= AD_COIN_REWARD
                          ? `+${AD_COIN_REWARD} ✦ (${adCoinsToday}/${DAILY_AD_COIN_CAP})`
                          : `Daily Max (${DAILY_AD_COIN_CAP}/${DAILY_AD_COIN_CAP})`}
                      </div>
                    </div>
                  </button>
                </div>

                <div className="lobby-rail right">
                  <button className="lobby-play-card" onClick={startFromHome}>
                    <div className="lobby-play-main">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                        <polygon points="6,4 20,12 6,20" />
                      </svg>
                      <span>{hasAnyProgress ? `PLAY • LEVEL ${currentLevel.id}` : 'PLAY'}</span>
                    </div>
                    <div className="lobby-play-sub">{chapterLabel}</div>
                  </button>
                </div>
              </div>

              {/* Slim Functional Bottom Dock */}
              <div className="lobby-bottom-nav">
                <button
                  className="lobby-nav-btn"
                  onClick={() => {
                    audioService.select();
                    setShopTab('SKINS');
                    setShowShop(true);
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
                  </svg>
                  <span>SKINS</span>
                </button>
                <button
                  className="lobby-nav-btn"
                  onClick={() => {
                    audioService.select();
                    setShopTab('BURROW');
                    setShowShop(true);
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                  <span>WORLDS</span>
                </button>
                <button
                  className="lobby-nav-btn"
                  onClick={() => {
                    audioService.select();
                    setShopTab('BOOSTERS');
                    setShowShop(true);
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18h6" />
                    <path d="M10 22h4" />
                    <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
                  </svg>
                  <span>BOOSTERS</span>
                </button>
                <button
                  className="lobby-nav-btn"
                  onClick={() => {
                    audioService.select();
                    setShowLevelMap(true);
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                  <span>LEVELS</span>
                </button>
              </div>
            </div>
          );
        })()}

        {showSplash && (
          <div className={`splash-overlay ${splashFading ? 'fading' : ''}`}>
            <img className="loader-emblem" src="/assets/app-icon.png" alt="SunnyStep" />
          </div>
        )}

        {!showHome && !showShop && (
          <div className="bottom-dock">
            <button
              className="dock-btn"
              onClick={() => runWithTransition(() => initLevel(currentLevel))}
              aria-label="Restart"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
            <div className={`moves-pill ${movesLeft <= 1 ? 'low' : ''}`} aria-label={`${movesLeft} moves left`}>
              <span className="moves-num">{movesLeft}</span>
              <span className="moves-label">moves</span>
            </div>
            <button className="dock-btn hint" onClick={handleHint}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18h6" />
                <path d="M10 22h4" />
                <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
              </svg>
              <span>{totalHintsLeft > 0 ? `HINT (${totalHintsLeft})` : 'HINT'}</span>
            </button>
          </div>
        )}

        {showHintChoice && (
          <div className="modal-backdrop" onClick={() => setShowHintChoice(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <h2>Need a Hint?</h2>
              <p>Daily free hints used (2/2). Reveal the next optimal move:</p>
              <button
                className="action-btn primary"
                onClick={async () => {
                  const ok = await adService.showRewarded('HINT');
                  if (!ok) return;
                  setShowHintChoice(false);
                  revealHintStep();
                }}
              >
                Watch Ad for Free Hint
              </button>
              <button
                className="action-btn secondary"
                disabled={progress.sunstones < HINT_COST}
                style={progress.sunstones < HINT_COST ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                onClick={() => {
                  if (progress.sunstones < HINT_COST) return;
                  setProgress((p) => ({ ...p, sunstones: p.sunstones - HINT_COST }));
                  setShowHintChoice(false);
                  revealHintStep();
                }}
              >
                Use {HINT_COST} Sunstones
              </button>
              <button className="action-btn secondary" onClick={() => setShowHintChoice(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {showOutOfMoves && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h2>Out of Moves</h2>
              <p>
                {usedExtraMoves
                  ? 'No extra moves left this attempt — give it another shot!'
                  : 'Watch 1 short ad for +2 extra moves (max 1 per attempt).'}
              </p>
              {!usedExtraMoves && (
                <button
                  className="action-btn primary"
                  onClick={async () => {
                    const ok = await adService.showRewarded('EXTRA_MOVES');
                    if (!ok) return;
                    setUsedExtraMoves(true);
                    setExtraMoves((m) => m + 2);
                    setShowOutOfMoves(false);
                  }}
                >
                  Watch Ad for +2 Moves
                </button>
              )}
              <button
                className={`action-btn ${usedExtraMoves ? 'primary' : 'secondary'}`}
                onClick={() => initLevel(currentLevel)}
              >
                Retry Level
              </button>
              <button className="action-btn secondary" onClick={goHome}>
                Home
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
                {winReward > 0
                  ? ` • +${winReward} Sunstones Earned!`
                  : winWasReplay
                    ? ' • Already claimed'
                    : ''}
              </p>
              {winReward > 0 && (
                <button className="action-btn primary" onClick={() => void claimWinAndAdvance(true)}>
                  Watch Ad for 2x Sunstones (+{winReward} Bonus)
                </button>
              )}
              <button
                className={`action-btn ${winReward > 0 ? 'secondary' : 'primary'}`}
                onClick={() => void claimWinAndAdvance(false)}
              >
                Next Level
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
              <button className="action-btn secondary" onClick={goHome}>
                Home
              </button>
            </div>
          </div>
        )}

        {showLevelMap && (() => {
          const CHAPTER_NAMES: Record<number, string> = {
            1: 'Chapter 1 • Sunlit Courtyard',
            2: 'Chapter 2 • Crystal Locks',
            3: 'Chapter 3 • Mirror Sanctuary',
            4: 'Chapter 4 • Prism Conservatory',
          };
          const chapterNums = Array.from(new Set(LEVELS.map((l) => l.chapter))).sort((a, b) => a - b);
          const totalBerries = LEVELS.filter((l) => Boolean(l.bonusFirefly)).length;
          const earnedBerries = LEVELS.filter(
            (l) => l.bonusFirefly && progress.records[l.id]?.firefly
          ).length;

          return (
            <div className="modal-backdrop" onClick={() => setShowLevelMap(false)}>
              <div className="modal-card map-card" onClick={(e) => e.stopPropagation()}>
                <div className="map-header">
                  <h2>Chapters</h2>
                  <div className="map-stats">
                    <span className="map-stat-pill">★ {totalStarsEarned} / {LEVELS.length * 3}</span>
                    {totalBerries > 0 && (
                      <span className="map-stat-pill berry" title="Starberries Collected">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                          <path d="M12 6c-2.5-2.5-5-2.2-6-.5 2 .5 3.6.7 6 1.5 2.4-.8 4-1 6-1.5-1-1.7-3.5-2-6 .5z" fill="#4ade80" />
                          <path d="M12 7.5l2.2 4.3 4.8.7-3.5 3.3.8 4.7-4.3-2.2-4.3 2.2.8-4.7L5 12.5l4.8-.7L12 7.5z" fill="#fb7185" stroke="#ffe4e6" strokeWidth="1" />
                        </svg>
                        <span>{earnedBerries} / {totalBerries}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="map-scroll">
                  {chapterNums.map((ch) => {
                    const list = LEVELS.filter((l) => l.chapter === ch);
                    const chStars = list.reduce(
                      (sum, l) => sum + (progress.records[l.id]?.stars ?? 0),
                      0
                    );
                    return (
                      <div key={ch} className="chapter-section">
                        <div className="chapter-title">
                          <span>{CHAPTER_NAMES[ch] ?? `Chapter ${ch}`}</span>
                          <span>★ {chStars} / {list.length * 3}</span>
                        </div>
                        <div className="chapter-grid">
                          {list.map((lvl) => {
                            const rec = progress.records[lvl.id];
                            const locked = lvl.id > progress.unlockedLevelId;
                            return (
                              <button
                                key={lvl.id}
                                disabled={locked}
                                className={`level-card-v2 ${lvl.id === currentLevel.id ? 'active' : ''} ${locked ? 'locked' : ''}`}
                                onClick={() => {
                                  setShowLevelMap(false);
                                  setShowHome(false);
                                  runWithTransition(() => {
                                    setProgress((p) => ({ ...p, currentLevelId: lvl.id }));
                                  });
                                }}
                              >
                                {lvl.bonusFirefly && (
                                  <span
                                    className={`berry-badge ${rec?.firefly ? 'eaten' : ''}`}
                                    title={rec?.firefly ? 'Starberry Eaten!' : 'Has Starberry'}
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                                      <path d="M12 6c-2.5-2.5-5-2.2-6-.5 2 .5 3.6.7 6 1.5 2.4-.8 4-1 6-1.5-1-1.7-3.5-2-6 .5z" fill={rec?.firefly ? '#4ade80' : '#64748b'} />
                                      <path d="M12 7.5l2.2 4.3 4.8.7-3.5 3.3.8 4.7-4.3-2.2-4.3 2.2.8-4.7L5 12.5l4.8-.7L12 7.5z" fill={rec?.firefly ? '#fb7185' : 'rgba(251,113,133,0.35)'} />
                                    </svg>
                                  </span>
                                )}
                                <div className="level-card-num">
                                  {locked ? '🔒' : `#${lvl.id}`}
                                </div>
                                <div className="level-card-title">{lvl.title}</div>
                                <div className="level-card-stars">
                                  {[1, 2, 3].map((s) => (
                                    <span key={s} className={rec && s <= rec.stars ? 'star-on' : 'star-off'}>★</span>
                                  ))}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button className="action-btn primary" onClick={() => setShowLevelMap(false)}>
                  Close
                </button>
              </div>
            </div>
          );
        })()}

        {showShop && (() => {
          const isSkinTab = shopTab === 'SKINS';
          const isWorldTab = shopTab === 'BURROW';
          const selectedSkin = getFoxSkin(previewSkinId ?? progress.equippedSkin);
          const selectedWorld = getCaveWorld(previewThemeId ?? progress.equippedTheme);
          const showcaseItem = isWorldTab ? selectedWorld : selectedSkin;
          const showcaseOwned = isWorldTab
            ? progress.ownedThemes.includes(selectedWorld.id)
            : progress.ownedSkins.includes(selectedSkin.id);
          const showcaseEquipped = isWorldTab
            ? progress.equippedTheme === selectedWorld.id
            : progress.equippedSkin === selectedSkin.id;
          const showcaseAffordable =
            progress.sunstones >= showcaseItem.costSunstones &&
            availableBerries >= showcaseItem.costBerries;

          const handleShowcaseAction = () => {
            if (showcaseEquipped) return;
            if (isWorldTab) {
              if (showcaseOwned) {
                audioService.select();
                setProgress((p) => ({ ...p, equippedTheme: selectedWorld.id }));
                return;
              }
              if (!showcaseAffordable) return;
              audioService.gateUnlock();
              hapticsService.unlock();
              setProgress((p) => ({
                ...p,
                sunstones: p.sunstones - selectedWorld.costSunstones,
                starberriesSpent: p.starberriesSpent + selectedWorld.costBerries,
                ownedThemes: [...p.ownedThemes, selectedWorld.id],
                equippedTheme: selectedWorld.id,
              }));
            } else {
              if (showcaseOwned) {
                audioService.select();
                setProgress((p) => ({ ...p, equippedSkin: selectedSkin.id }));
                return;
              }
              if (!showcaseAffordable) return;
              audioService.gateUnlock();
              hapticsService.unlock();
              setProgress((p) => ({
                ...p,
                sunstones: p.sunstones - selectedSkin.costSunstones,
                starberriesSpent: p.starberriesSpent + selectedSkin.costBerries,
                ownedSkins: [...p.ownedSkins, selectedSkin.id],
                equippedSkin: selectedSkin.id,
              }));
            }
          };

          return (
            <div className="den-screen">
              <div className="den-topbar">
                <div className="den-topbar-left">
                  <button className="den-back-btn" onClick={closeShop} aria-label="Back">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>
                  <h2 className="den-title">
                    {isSkinTab ? 'LUMI SKINS' : isWorldTab ? 'CAVE WORLDS' : 'BOOSTERS'}
                  </h2>
                </div>
                <div className="den-balances">
                  <div className="currency-pill gold">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#fde047">
                      <path d="M12 2l3.1 6.9L22 12l-6.9 3.1L12 22l-3.1-6.9L2 12l6.9-3.1L12 2z" />
                    </svg>
                    <span>{progress.sunstones}</span>
                  </div>
                  <div className="currency-pill berry">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M12 6c-2.5-2.5-5-2.2-6-.5 2 .5 3.6.7 6 1.5 2.4-.8 4-1 6-1.5-1-1.7-3.5-2-6 .5z" fill="#4ade80" />
                      <path d="M12 7.5l2.2 4.3 4.8.7-3.5 3.3.8 4.7-4.3-2.2-4.3 2.2.8-4.7L5 12.5l4.8-.7L12 7.5z" fill="#fb7185" stroke="#ffe4e6" strokeWidth="1" />
                    </svg>
                    <span>{availableBerries}</span>
                  </div>
                </div>
              </div>

              <div className="den-split">
                {/* Left 36% Minimal Studio Pedestal Showcase (zero jungle clutter!) */}
                <div className="den-preview-col">
                  <div className="den-preview-studio-bg" />
                  <div className="den-preview-label">
                    {isWorldTab ? '3D WORLD PREVIEW' : 'LUMI SKIN PREVIEW'}
                  </div>
                  <div className="den-preview-stage">
                    <div
                      className="den-preview-aura"
                      style={{
                        background: `radial-gradient(circle, ${isWorldTab ? selectedWorld.sporeHex : selectedSkin.sparkColor}44 0%, transparent 68%)`,
                      }}
                    />
                    <div
                      className="den-pedestal-ring"
                      style={{
                        borderColor: isWorldTab ? selectedWorld.hearthColor : selectedSkin.sparkColor,
                        boxShadow: `0 0 26px ${isWorldTab ? selectedWorld.hearthColor : selectedSkin.sparkColor}55`,
                      }}
                    />
                    {isWorldTab ? (
                      <WorldDiorama world={selectedWorld} size="lg" />
                    ) : (
                      <ChromaSprite
                        src={selectedSkin.spriteSrc}
                        alt={selectedSkin.name}
                        className="den-preview-sprite"
                      />
                    )}
                  </div>
                  <div className="den-preview-footer">
                    <div className="den-preview-name">{showcaseItem.name}</div>
                    <div className="den-preview-meta">
                      <span className={`rarity-badge ${showcaseItem.rarity.toLowerCase()}`}>
                        {showcaseItem.rarity}
                      </span>
                      <span className="den-preview-status">
                        {showcaseEquipped ? 'Equipped' : showcaseOwned ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                    <div className="den-preview-tagline">{showcaseItem.tagline}</div>
                    <button
                      className={`den-primary-btn ${showcaseEquipped ? 'is-equipped' : showcaseOwned ? 'is-equip' : ''}`}
                      disabled={showcaseEquipped || (!showcaseOwned && !showcaseAffordable)}
                      onClick={handleShowcaseAction}
                    >
                      {showcaseEquipped
                        ? 'EQUIPPED'
                        : showcaseOwned
                          ? 'EQUIP NOW'
                          : `BUY${showcaseItem.costSunstones > 0 ? ` • ${showcaseItem.costSunstones} ✦` : ''}${showcaseItem.costBerries > 0 ? ` • ${showcaseItem.costBerries} ★` : ''}`}
                    </button>
                  </div>
                </div>

                {/* Right 64% Dedicated Catalog Panel (no redundant cross-tabs!) */}
                <div className="den-catalog-col">
                  <div className="den-grid-scroll">
                    {isSkinTab && (
                      <div className="den-grid">
                        {FOX_SKINS.map((skin) => {
                          const owned = progress.ownedSkins.includes(skin.id);
                          const equipped = progress.equippedSkin === skin.id;
                          const selected = selectedSkin.id === skin.id;
                          const canAfford =
                            progress.sunstones >= skin.costSunstones &&
                            availableBerries >= skin.costBerries;
                          return (
                            <div
                              key={skin.id}
                              className={`den-card ${skin.rarity.toLowerCase()} ${selected ? 'selected' : ''}`}
                              onClick={() => {
                                audioService.select();
                                setPreviewSkinId(skin.id);
                              }}
                            >
                              <div className="den-card-head">
                                <span className="den-card-name">{skin.name}</span>
                                <span className={`rarity-dot ${skin.rarity.toLowerCase()}`} />
                              </div>
                              <div className="den-card-art" style={{ background: skin.cardGlow }}>
                                <ChromaSprite
                                  src={skin.spriteSrc}
                                  alt={skin.name}
                                  className="den-card-sprite"
                                />
                              </div>
                              <div className="den-card-price">
                                {owned ? (
                                  <span className="shop-owned-tag">{equipped ? 'Active' : 'Owned'}</span>
                                ) : (
                                  <>
                                    {skin.costSunstones > 0 && (
                                      <span className="price-chip gold">✦ {skin.costSunstones}</span>
                                    )}
                                    {skin.costBerries > 0 && (
                                      <span className="price-chip berry">★ {skin.costBerries}</span>
                                    )}
                                  </>
                                )}
                              </div>
                              <button
                                className={`den-card-btn ${equipped ? 'is-equipped' : owned ? 'is-equip' : ''}`}
                                disabled={equipped || (!owned && !canAfford)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewSkinId(skin.id);
                                  if (equipped) return;
                                  if (owned) {
                                    audioService.select();
                                    setProgress((p) => ({ ...p, equippedSkin: skin.id }));
                                    return;
                                  }
                                  if (!canAfford) return;
                                  audioService.gateUnlock();
                                  hapticsService.unlock();
                                  setProgress((p) => ({
                                    ...p,
                                    sunstones: p.sunstones - skin.costSunstones,
                                    starberriesSpent: p.starberriesSpent + skin.costBerries,
                                    ownedSkins: [...p.ownedSkins, skin.id],
                                    equippedSkin: skin.id,
                                  }));
                                }}
                              >
                                {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {isWorldTab && (
                      <div className="den-grid">
                        {CAVE_WORLDS.map((world) => {
                          const owned = progress.ownedThemes.includes(world.id);
                          const equipped = progress.equippedTheme === world.id;
                          const selected = selectedWorld.id === world.id;
                          const canAfford =
                            progress.sunstones >= world.costSunstones &&
                            availableBerries >= world.costBerries;
                          return (
                            <div
                              key={world.id}
                              className={`den-card ${world.rarity.toLowerCase()} ${selected ? 'selected' : ''}`}
                              onClick={() => {
                                audioService.select();
                                setPreviewThemeId(world.id);
                              }}
                            >
                              <div className="den-card-head">
                                <span className="den-card-name">{world.name}</span>
                                <span className={`rarity-dot ${world.rarity.toLowerCase()}`} />
                              </div>
                              <div className="den-card-art" style={{ background: world.cardGlow }}>
                                <WorldDiorama world={world} size="sm" />
                              </div>
                              <div className="den-card-price">
                                {owned ? (
                                  <span className="shop-owned-tag">{equipped ? 'Active' : 'Owned'}</span>
                                ) : (
                                  <>
                                    {world.costSunstones > 0 && (
                                      <span className="price-chip gold">✦ {world.costSunstones}</span>
                                    )}
                                    {world.costBerries > 0 && (
                                      <span className="price-chip berry">★ {world.costBerries}</span>
                                    )}
                                  </>
                                )}
                              </div>
                              <button
                                className={`den-card-btn ${equipped ? 'is-equipped' : owned ? 'is-equip' : ''}`}
                                disabled={equipped || (!owned && !canAfford)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewThemeId(world.id);
                                  if (equipped) return;
                                  if (owned) {
                                    audioService.select();
                                    setProgress((p) => ({ ...p, equippedTheme: world.id }));
                                    return;
                                  }
                                  if (!canAfford) return;
                                  audioService.gateUnlock();
                                  hapticsService.unlock();
                                  setProgress((p) => ({
                                    ...p,
                                    sunstones: p.sunstones - world.costSunstones,
                                    starberriesSpent: p.starberriesSpent + world.costBerries,
                                    ownedThemes: [...p.ownedThemes, world.id],
                                    equippedTheme: world.id,
                                  }));
                                }}
                              >
                                {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {shopTab === 'BOOSTERS' && (
                      <div className="den-boosters">
                        <div className="booster-balance-bar">
                          <span>Owned Bonus Hints: <strong>{progress.bonusHints}</strong></span>
                          <span>Daily Free Hints: <strong>{freeHintsLeft} / 2</strong></span>
                        </div>
                        <div className="den-grid">
                          {HINT_PACKS.map((pack) => {
                            const canAfford = progress.sunstones >= pack.costSunstones;
                            return (
                              <div key={pack.id} className="den-card rare">
                                <div className="den-card-head">
                                  <span className="den-card-name">{pack.name}</span>
                                  {pack.badge && <span className="booster-badge">{pack.badge}</span>}
                                </div>
                                <div
                                  className="den-card-art"
                                  style={{
                                    background: 'radial-gradient(circle at 50% 42%, rgba(251, 191, 36, 0.34), rgba(32, 24, 18, 0.94) 76%)',
                                  }}
                                >
                                  <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
                                    <circle cx="32" cy="34" r="22" fill="url(#lanternGlow)" />
                                    <path d="M24 16h16l-2 5H26l-2-5z" fill="#d97706" stroke="#fde68a" strokeWidth="1.5" />
                                    <path d="M22 21h20l3 22H19l3-22z" fill="rgba(253, 224, 71, 0.28)" stroke="#fcd34d" strokeWidth="2" />
                                    <ellipse cx="32" cy="32" rx="6" ry="9" fill="#fef08a" />
                                    <rect x="20" y="43" width="24" height="5" rx="2.5" fill="#92400e" stroke="#fbbf24" strokeWidth="1.5" />
                                    <path d="M28 16a4 4 0 0 1 8 0" stroke="#fde68a" strokeWidth="2" />
                                    <circle cx="15" cy="24" r="2" fill="#fde047" />
                                    <circle cx="49" cy="20" r="2.5" fill="#fde047" />
                                    <circle cx="50" cy="38" r="1.8" fill="#fef08a" />
                                    <defs>
                                      <radialGradient id="lanternGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(32 34) rotate(90) scale(22)">
                                        <stop stopColor="#fde047" stopOpacity="0.6" />
                                        <stop offset="1" stopColor="#fde047" stopOpacity="0" />
                                      </radialGradient>
                                    </defs>
                                  </svg>
                                </div>
                                <div className="den-card-price">
                                  <span className="price-chip gold">✦ {pack.costSunstones}</span>
                                </div>
                                <button
                                  className="den-card-btn"
                                  disabled={!canAfford}
                                  onClick={() => {
                                    if (!canAfford) return;
                                    audioService.gateUnlock();
                                    hapticsService.unlock();
                                    setProgress((p) => ({
                                      ...p,
                                      sunstones: p.sunstones - pack.costSunstones,
                                      bonusHints: p.bonusHints + pack.count,
                                    }));
                                  }}
                                >
                                  BUY +{pack.count}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {showQuests && (
          <div className="modal-backdrop" onClick={() => setShowQuests(false)}>
            <div className="modal-card quests-card" onClick={(e) => e.stopPropagation()}>
              <h2>Quests</h2>
              <p>Complete cave goals to earn bonus Sunstones</p>
              <div className="quests-list">
                {questsList.map((q) => {
                  const claimed = progress.questClaims.includes(q.id);
                  const ready = q.current >= q.target && !claimed;
                  return (
                    <div key={q.id} className={`quest-row ${ready ? 'ready' : ''}`}>
                      <div className="quest-info">
                        <div className="quest-title">{q.title}</div>
                        <div className="quest-bar-wrap">
                          <div className="quest-bar">
                            <div
                              className="quest-bar-fill"
                              style={{ width: `${Math.round((q.current / q.target) * 100)}%` }}
                            />
                          </div>
                          <span className="quest-count">{q.current}/{q.target}</span>
                        </div>
                      </div>
                      <button
                        className={`quest-claim-btn ${claimed ? 'claimed' : ready ? 'ready' : ''}`}
                        disabled={!ready}
                        onClick={() => {
                          if (!ready) return;
                          audioService.gateUnlock();
                          hapticsService.unlock();
                          setProgress((p) => ({
                            ...p,
                            sunstones: p.sunstones + q.reward,
                            questClaims: [...p.questClaims, q.id],
                          }));
                        }}
                      >
                        {claimed ? 'DONE' : ready ? `CLAIM +${q.reward} ✦` : `+${q.reward} ✦`}
                      </button>
                    </div>
                  );
                })}
              </div>
              <button className="action-btn primary" onClick={() => setShowQuests(false)}>
                Close
              </button>
            </div>
          </div>
        )}

        {showSettings && (
          <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <h2>Settings</h2>
              <p>Cozy Light &amp; Shadow Puzzle</p>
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
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

