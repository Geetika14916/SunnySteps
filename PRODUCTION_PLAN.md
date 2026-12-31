# SunnyStep — Production Roadmap & Tracker

Living checklist taking **SunnyStep** from playable prototype → **Play Store / App Store production game**.

---

## Completed Foundation (V2)
- [x] Zero-loophole core engine (`src/core/rules.ts`, `src/core/solver.ts`)
- [x] Strict Micro + Macro level validator (`scripts/verifyLevels.ts`) & unit tests (`8/8 PASS`)
- [x] Full-screen responsive **Landscape** layout (`100vw × 100dvh`, `safe-area-inset-*`)
- [x] **Hero** isometric camera with breathing & micro-shake
- [x] Custom GLSL shaders (volumetric god-rays, undulating cavern mist, bridge shimmer)
- [x] Carved stone pillars, swaying ferns, Burrow embers, spring physics, Lumi hop
- [x] Red Crystal ↔ Red Inner Burrow lock matching (no tether clutter)
- [x] Grounded Starberry with dark violet aura + auto-routing + eat crunch/burst
- [x] Audio chimes (kalimba/harp), haptics, and `localStorage` persistence
- [x] GitHub Actions cloud Android APK build (Java 21, `sensorLandscape`, immersive fullscreen)

---

## Production Tasks (Track From Here!)

### Phase A — First Impression & Core Flow
- [x] **Task 1: Live Title / Home Screen**
  - Animated live cave backdrop + crescent/star `SunnyStep` crest & logo + `PLAY` / `CONTINUE • LVL X` + `LEVELS` (with total stars) + `Settings` + `Title Screen` option in Settings
- [x] **Task 2: FTUE & First-Time Mechanic Coach Hand**
  - Visual sliding arrow + 3–4 word whisper pill for `NORMAL`, `ICE`, `TWINS`, `CRYSTAL`, `STARBERRY` — repeats on retry until cleared once, then saved in `seenTips` permanently
- [x] **Task 3: Smooth Transitions & Auto-Pause Lifecycle**
  - Dark-indigo crossfade on restart/level change + `visibilitychange` WebGL loop auto-pause (battery safe) + low-moves pulsing warning (`movesLeft <= 1`)

### Phase B — Retention & Meta-Loop
- [x] **Task 4: Chapter & Level Map Screen Upgrade**
  - Grouped chapters (`Sunlit Courtyard`, `Crystal Locks`), total Stars (`X/Y`), total Starberries (`X/N`), level titles shown inside cards, mini Starberry completion dot
- [x] **Task 5: "Lumi's Den" / Garage Glow-Up Store**
  - Home-only dual-currency store (`Sunstones` + `Starberries`): 5 Lumi Skins, 3 Burrow Glow themes, and `3 Hints Bundle (120 ✦)` — instant 3D tint/spark/hearth updates with auto-equip
- [ ] **Task 6: Mechanic Breathing Pacing & 20–50 Level Campaign**
  - Soft-launch target: **25–30 handcrafted non-platter levels**, scaling to **50** post-launch
  - *"Introduce → Breathe → Twist → Combine"* (3–4 levels per mechanic) + **90° Rotating Mirrors**

### Phase C — Economy Audit, Polish & Accessibility
- [x] **Task 7: Economy & Open-Ends Audit**
  - **Free Hints:** `2 free hints per day` (saved by date). Choice modal: **`50 Sunstones`** OR **`Watch Ad`**.
  - **Extra Moves (`Out of Moves`):** Watch Ad for `+2 Moves`, capped at **`1` continue per attempt**.
  - **Anti-Farming Reward Rules (`calculateLevelReward` + unit tested):**
    - First clear: `1★=+20`, `2★=+30`, `3★=+40`
    - Replay delta only: `2★→3★ = +10`, `1★→3★ = +20`, same/lower = `0`
    - **1 Ad for `2x` Sunstones** (user-friendly, zero greedy double-ad!)
    - **Starberry = separate currency** (`+1` only first time eaten — no coin double-pay!)
  - **Future Store Dual-Currency Vision:** Sunstones + Starberries combos + direct IAP bundles via **RevenueCat** (free up to \$2,500/mo revenue).
- [x] **Task 8: Small-Screen Ergonomics & Color-Blind Clarity**
  - 44×44px min touch targets, forgiving floor-plane pillar grab fallback (`0.58` tile radius), glanceable big-number `MOVES` badge (`4` + micro `moves`), shape+height silhouettes already distinct
- [ ] **Task 9: Ambient Music Bed & Audio Settings**
  - Separate Music / SFX toggles persisted cleanly
- [ ] **Task 10: Performance Fallback**
  - Optional Low-Effects toggle for older budget Android phones

### Phase D — Monetization & Store Launch Readiness
- [x] **Task 11: App Icon, Real Loader & Seamless Live-3D Title Overlay**
  - Yin-Yang Sun/Shadow Fox emblem (`public/assets/app-icon.png`)
  - Minimal real asset loader (`manager.assetsReady`, zero fake timer!)
  - Unified Live-3D Title Overlay over actual twilight cave (zero art-style clash, clean `PLAY` + corner icons)
  - *(Remaining for Play Store: generate Android adaptive mipmap icons via Capacitor Assets)*
- [ ] **Task 12: AdMob Setup & Integration** *(First-time guided setup!)*
  - Create AdMob account, register Android/iOS apps, add `@capacitor-community/admob`, test ads first → real Rewarded + Interstitial IDs + UMP consent banner
- [ ] **Task 13: RevenueCat In-App Purchases (Optional Store Bundles)**
  - Free up to \$2,500/mo revenue (1% after). Setup Google Play Billing / App Store products for Sunstones & Starberry bundles.
- [ ] **Task 14: Legal, Analytics & Release Build**
  - Privacy Policy page, basic funnel events (`level_start`, `level_complete`, `hint_used`, `ad_watched`), signed `.aab` bundle via GitHub Actions

