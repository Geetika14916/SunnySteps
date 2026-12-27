import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { isVoidTile } from '../core/rules';
import type {
  BoardEvaluation,
  Direction,
  GridPos,
  LevelDefinition,
  PillarPiece,
  SolutionStep,
} from '../core/types';
import {
  createFairyTexture,
  createMonolithTexture,
  createParticleTexture,
  createPillarCapTexture,
  createSandstoneTexture,
  createStoneBumpTexture,
  loadFairyTexture,
  loadLumiTexture,
} from './materials';

interface PillarVisual {
  id: string;
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  plinthMat: THREE.MeshStandardMaterial;
  currentRow: number;
  currentCol: number;
  targetRow: number;
  targetCol: number;
  linkGroup?: string;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

export class SceneManager {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private levelGroup = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private currentLevel: LevelDefinition | null = null;
  private pillarVisuals = new Map<string, PillarVisual>();
  private linkArcs: Array<{
    strandA: THREE.Line;
    strandB: THREE.Line;
    aId: string;
    bId: string;
    spark: THREE.Mesh;
  }> = [];
  private trackMats = new Map<string, { mat: THREE.MeshStandardMaterial; baseColor: string; baseEmissive: string; baseIntensity: number }>();
  private activeDragPillarId: string | null = null;
  private showFirstMovePulse = false;
  private bridgeOverlays = new Map<string, THREE.Mesh>();
  private tileStateOverlays = new Map<string, THREE.Mesh>();
  private ghostMesh: THREE.Mesh | null = null;
  private hintRing: THREE.Mesh | null = null;
  private goalRing: THREE.Mesh | null = null;
  private goalBeacon: THREE.Mesh | null = null;
  private gateMesh: THREE.Mesh | null = null;
  private gateArchLight: THREE.PointLight | null = null;
  private gateOpenAnim = 0;
  private switchVisuals: Array<{
    row: number;
    col: number;
    crystal: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    haloMat: THREE.MeshBasicMaterial;
  }> = [];
  private fireflyGroup: THREE.Group | null = null;
  private fairySprite: THREE.Sprite | null = null;
  private fireflyRing: THREE.Mesh | null = null;
  private fairyState: 'TRAPPED' | 'FLYING' | 'GONE' = 'TRAPPED';
  private fairyOrigin = new THREE.Vector3();
  private fairyTex: THREE.CanvasTexture;
  private foxGroup: THREE.Group | null = null;
  private foxSpriteMat: THREE.SpriteMaterial | null = null;
  private foxTex: THREE.CanvasTexture | null = null;
  private hearthLight: THREE.PointLight | null = null;
  private burrowInnerMat: THREE.MeshStandardMaterial | null = null;
  private dustPoints: THREE.Points | null = null;
  private coolSpores: THREE.Points | null = null;
  private smokePuffs: SmokePuff[] = [];

  private stoneTexCache: THREE.CanvasTexture[] = [];
  private stoneBump: THREE.CanvasTexture;
  private monolithTex: THREE.CanvasTexture;
  private particleTex: THREE.CanvasTexture;

  private width = 1;
  private height = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();
    // Rich Storybook Twilight indigo cavern (replaces washed-out slate grey)
    this.scene.background = new THREE.Color('#0f1430');
    this.scene.fog = new THREE.FogExp2('#0f1430', 0.014);

    this.camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
    // Locked Hero Courtyard angle aimed slightly upward so tall pillars never clip the top edge!
    this.camera.position.set(9, 13.5, 17.5);
    this.camera.lookAt(0, 1.05, 0);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.48, 0.6, 0.78);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.scene.add(this.levelGroup);

    for (let i = 0; i < 4; i++) this.stoneTexCache.push(createSandstoneTexture(i));
    this.stoneBump = createStoneBumpTexture();
    this.monolithTex = createMonolithTexture();
    this.particleTex = createParticleTexture();
    this.fairyTex = createFairyTexture();

    void loadLumiTexture().then((tex) => {
      this.foxTex = tex;
      if (tex && this.foxSpriteMat) {
        this.foxSpriteMat.map = tex;
        this.foxSpriteMat.needsUpdate = true;
      }
    });

    void loadFairyTexture().then((tex) => {
      if (!tex) return;
      this.fairyTex = tex;
      if (this.fairySprite) {
        this.fairySprite.material.map = tex;
        this.fairySprite.material.needsUpdate = true;
      }
    });
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.width, this.height);
    this.bloomPass.setSize(this.width, this.height);
    this.updateCameraFrustum();
  }

  private updateCameraFrustum(): void {
    const aspect = this.width / this.height;
    const rows = this.currentLevel?.rows ?? 6;
    const cols = this.currentLevel?.cols ?? 6;
    // Balanced headroom so tall pillars + caps stay 100% inside the frame on every screen ratio
    const widthSpan = (rows + cols) * 0.68 + 2.4;
    const heightSpan = (rows + cols) * 0.5 + 3.1;
    const frustumH = Math.max(heightSpan, widthSpan / Math.max(aspect, 0.55));
    const frustumW = frustumH * aspect;

    this.camera.left = -frustumW / 2;
    this.camera.right = frustumW / 2;
    this.camera.top = frustumH / 2;
    this.camera.bottom = -frustumH / 2;
    this.camera.updateProjectionMatrix();
  }

  private gridToWorld(row: number, col: number): THREE.Vector3 {
    const rows = this.currentLevel?.rows ?? 6;
    const cols = this.currentLevel?.cols ?? 6;
    return new THREE.Vector3(col - (cols - 1) / 2, 0, row - (rows - 1) / 2);
  }

  private getRaycaster(clientX: number, clientY: number, rect: DOMRect): THREE.Raycaster {
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster;
  }

  /**
   * Direct 3D mesh raycast — accurately picks tall pillars even when tapped near their top.
   */
  pickPillarId(clientX: number, clientY: number, rect: DOMRect): string | null {
    const rc = this.getRaycaster(clientX, clientY, rect);
    const meshes: THREE.Object3D[] = [];
    for (const vis of this.pillarVisuals.values()) {
      meshes.push(...vis.hitMeshes);
    }
    const hits = rc.intersectObjects(meshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.pillarId as string) ?? null;
  }

  screenToGrid(clientX: number, clientY: number, rect: DOMRect): GridPos {
    const rc = this.getRaycaster(clientX, clientY, rect);
    const hit = new THREE.Vector3();
    rc.ray.intersectPlane(this.floorPlane, hit);
    const rows = this.currentLevel?.rows ?? 6;
    const cols = this.currentLevel?.cols ?? 6;
    return {
      row: Math.round(hit.z + (rows - 1) / 2),
      col: Math.round(hit.x + (cols - 1) / 2),
    };
  }

  loadLevel(level: LevelDefinition): void {
    this.currentLevel = level;
    this.pillarVisuals.clear();
    this.linkArcs = [];
    this.trackMats.clear();
    this.activeDragPillarId = null;
    this.showFirstMovePulse = level.id === 1;
    this.bridgeOverlays.clear();
    this.tileStateOverlays.clear();
    this.smokePuffs = [];
    this.ghostMesh = null;
    this.hintRing = null;
    this.goalRing = null;
    this.goalBeacon = null;
    this.gateMesh = null;
    this.gateArchLight = null;
    this.gateOpenAnim = 0;
    this.switchVisuals = [];
    this.fireflyGroup = null;
    this.fairySprite = null;
    this.fireflyRing = null;
    this.fairyState = 'TRAPPED';
    this.foxSpriteMat = null;
    this.hearthLight = null;
    this.burrowInnerMat = null;
    this.dustPoints = null;
    this.coolSpores = null;

    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }

    this.updateCameraFrustum();
    this.buildLighting(level);
    this.buildCourtyard(level);
    this.buildBurrow(level);
    this.buildTracks(level);
    this.buildStaticObstacles(level);
    this.buildPillars(level);
    this.buildLinkTethers();
    this.buildSunSwitches(level);
    this.buildFirefly(level);
    this.buildFox(level);
    this.buildGhostAndHint();
    this.buildDust();
  }

  private buildLighting(level: LevelDefinition): void {
    // Rich Storybook Twilight ambient (deep indigo shadows, warm sunlit stone)
    this.levelGroup.add(new THREE.AmbientLight('#4d5ea8', 0.85));
    this.levelGroup.add(new THREE.HemisphereLight('#93b4ff', '#1b1742', 0.68));

    const dirVectors: Record<Direction, [number, number, number]> = {
      RIGHT: [-12, 12, 0],
      LEFT: [12, 12, 0],
      DOWN: [0, 12, -12],
      UP: [0, 12, 12],
    };

    // Soft feathered gradient texture for natural dusty sunbeams (no harsh cone edge!)
    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 128;
    beamCanvas.height = 256;
    const bctx = beamCanvas.getContext('2d')!;
    const bg = bctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, 'rgba(255, 226, 150, 0.28)');
    bg.addColorStop(0.55, 'rgba(255, 226, 150, 0.12)');
    bg.addColorStop(1, 'rgba(255, 226, 150, 0)');
    bctx.fillStyle = bg;
    bctx.fillRect(0, 0, 128, 256);
    const beamTex = new THREE.CanvasTexture(beamCanvas);

    for (const src of level.sunSources) {
      const [lx, ly, lz] = dirVectors[src.direction];
      const sun = new THREE.DirectionalLight('#ffdf92', level.sunSources.length > 1 ? 1.85 : 2.55);
      sun.position.set(lx, ly, lz);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 38;
      sun.shadow.camera.left = -9.5;
      sun.shadow.camera.right = 9.5;
      sun.shadow.camera.top = 9.5;
      sun.shadow.camera.bottom = -9.5;
      sun.shadow.bias = -0.0007;
      this.levelGroup.add(sun);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 4.6, 15, 24, 1, true),
        new THREE.MeshBasicMaterial({
          map: beamTex,
          color: '#ffe8a8',
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      beam.position.set(lx * 0.34, 4.6, lz * 0.34);
      beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(lx, ly, lz).normalize()
      );
      this.levelGroup.add(beam);
    }
  }

  private buildCourtyard(level: LevelDefinition): void {
    const { rows, cols } = level;

    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshStandardMaterial({ color: '#0d1326', roughness: 0.96 })
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = -0.28;
    bed.receiveShadow = true;
    this.levelGroup.add(bed);

    // Soft bioluminescent cavern mist halo floating beneath the stone rim
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 256;
    mistCanvas.height = 256;
    const mctx = mistCanvas.getContext('2d')!;
    const mGrad = mctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    mGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    mGrad.addColorStop(0.55, 'rgba(129, 140, 248, 0.12)');
    mGrad.addColorStop(1, 'rgba(19, 26, 54, 0)');
    mctx.fillStyle = mGrad;
    mctx.fillRect(0, 0, 256, 256);
    const mistTex = new THREE.CanvasTexture(mistCanvas);
    const mistPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(rows, cols) * 2.55, Math.max(rows, cols) * 2.55),
      new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    mistPlane.rotation.x = -Math.PI / 2;
    mistPlane.position.y = -0.24;
    this.levelGroup.add(mistPlane);

    const tileGeo = new THREE.BoxGeometry(0.95, 0.24, 0.95);
    const overlayGeo = new THREE.PlaneGeometry(0.68, 0.68);
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#252d52',
      bumpMap: this.stoneBump,
      bumpScale: 0.045,
      roughness: 0.9,
    });
    const mossMat = new THREE.MeshStandardMaterial({ color: '#3f7a58', roughness: 0.92 });
    const pebbleMat = new THREE.MeshStandardMaterial({ color: '#4c577d', roughness: 0.88 });

    for (let r = -2; r <= rows + 1; r++) {
      for (let c = -2; c <= cols + 1; c++) {
        const pos = this.gridToWorld(r, c);
        const playable = r >= 0 && r < rows && c >= 0 && c < cols && !isVoidTile(level, r, c);

        if (playable) {
          const slab = new THREE.Mesh(
            tileGeo,
            new THREE.MeshStandardMaterial({
              map: this.stoneTexCache[(r * 3 + c * 5) % this.stoneTexCache.length],
              bumpMap: this.stoneBump,
              bumpScale: 0.035,
              roughness: 0.86,
            })
          );
          slab.position.set(pos.x, -0.12, pos.z);
          slab.receiveShadow = true;
          slab.castShadow = true;
          this.levelGroup.add(slab);

          const ov = new THREE.Mesh(
            overlayGeo,
            new THREE.MeshBasicMaterial({
              color: '#7dd3fc',
              transparent: true,
              opacity: 0,
              depthWrite: false,
            })
          );
          ov.rotation.x = -Math.PI / 2;
          ov.position.set(pos.x, 0.011, pos.z);
          this.levelGroup.add(ov);
          this.bridgeOverlays.set(`${r},${c}`, ov);

          // Clear visual indicator for SAFE (deep indigo) vs PARTIAL-SUN UNSAFE (warm amber)
          const stateOv = new THREE.Mesh(
            new THREE.PlaneGeometry(0.92, 0.92),
            new THREE.MeshBasicMaterial({
              color: '#1e264a',
              transparent: true,
              opacity: 0,
              depthWrite: false,
            })
          );
          stateOv.rotation.x = -Math.PI / 2;
          stateOv.position.set(pos.x, 0.004, pos.z);
          this.levelGroup.add(stateOv);
          this.tileStateOverlays.set(`${r},${c}`, stateOv);
        } else if (r >= -1 && r <= rows && c >= -1 && c <= cols) {
          const rim = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.34, 0.97), rimMat);
          rim.position.set(pos.x, -0.1, pos.z);
          rim.receiveShadow = true;
          this.levelGroup.add(rim);

          // Natural irregular mossy cluster & tiny pebble instead of uniform round "green peas"
          if ((r * 7 + c * 11) % 4 === 0) {
            const mossA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mossMat);
            mossA.scale.set(1.5, 0.24, 0.95);
            mossA.rotation.y = (r + c) * 0.7;
            mossA.position.set(pos.x + 0.16, 0.075, pos.z - 0.18);
            this.levelGroup.add(mossA);

            const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), pebbleMat);
            pebble.scale.set(1.1, 0.6, 0.9);
            pebble.position.set(pos.x - 0.22, 0.085, pos.z + 0.2);
            this.levelGroup.add(pebble);
          }
        }

        if ((r === -2 || c === -2) && r <= rows && c <= cols) {
          const nearBurrow =
            Math.abs(r - (level.burrowGoal.row - 1)) <= 1 &&
            Math.abs(c - level.burrowGoal.col) <= 1;
          if (!nearBurrow) {
            const h = 2.6 + ((Math.abs(r * 7 + c * 11)) % 3) * 0.9;
            const cliff = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.82, 0),
              new THREE.MeshStandardMaterial({
                color: '#1e263c',
                bumpMap: this.stoneBump,
                bumpScale: 0.06,
                roughness: 0.94,
              })
            );
            cliff.scale.set(1.18, h, 1.18);
            cliff.position.set(pos.x, h * 0.42, pos.z);
            cliff.receiveShadow = true;
            this.levelGroup.add(cliff);
          }
        }
      }
    }

    // Glowing cave mushrooms, leaning crystal spires, and cozy amber corner lanterns
    const topL = this.gridToWorld(-1.1, -1.1);
    const topR = this.gridToWorld(-1.25, cols * 0.55);
    const midL = this.gridToWorld(rows * 0.45, -1.25);
    const botL = this.gridToWorld(rows - 0.1, -1.15);
    const botR = this.gridToWorld(rows - 0.1, cols + 0.15);
    const sideR = this.gridToWorld(rows * 0.72, cols + 0.25);

    this.addMushrooms(topL.x - 0.15, topL.z + 0.65, '#38bdf8', '#818cf8');
    this.addMushrooms(midL.x, midL.z, '#2dd4bf', '#38bdf8');
    this.addMushrooms(botL.x, botL.z, '#a855f7', '#38bdf8');
    this.addMushrooms(botR.x, botR.z, '#38bdf8', '#c084fc');
    this.addMushrooms(sideR.x, sideR.z, '#f472b6', '#a855f7');

    this.addCrystalCluster(topL.x + 0.65, topL.z - 0.3, '#67e8f9', '#818cf8');
    this.addCrystalCluster(topR.x, topR.z - 0.15, '#c084fc', '#38bdf8');
    this.addCrystalCluster(botL.x + 0.7, botL.z + 0.6, '#5eead4', '#38bdf8');
    this.addCrystalCluster(botR.x - 0.65, botR.z + 0.55, '#e879f9', '#60a5fa');

    this.addLanternPost(botL.x + 0.15, botL.z - 0.55);
    this.addLanternPost(topR.x - 0.8, topR.z + 0.1);

    // Distant scenic outer cavern cliffs & soft glowing groves to fill widescreen Landscape sides!
    const farCliffMat = new THREE.MeshStandardMaterial({
      color: '#192042',
      bumpMap: this.stoneBump,
      bumpScale: 0.05,
      roughness: 0.96,
    });
    const farSpecs: Array<[number, number, number, number]> = [
      [-cols * 0.5 - 3.6, -1.8, 4.2, 1.5],
      [-cols * 0.5 - 4.4, 0.8, 3.6, 1.8],
      [-cols * 0.5 - 3.4, 3.2, 2.8, 1.3],
      [cols * 0.5 + 4.3, -2.2, 4.0, 1.6],
      [cols * 0.5 + 5.0, 0.7, 3.2, 1.7],
      [cols * 0.5 + 4.4, 3.1, 2.6, 1.35],
    ];
    for (const [fx, fz, fh, fr] of farSpecs) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(fr, 0), farCliffMat);
      rock.scale.set(1.15, fh / (fr * 1.4), 1.05);
      rock.position.set(fx, fh * 0.34, fz);
      rock.receiveShadow = true;
      this.levelGroup.add(rock);
    }

    // Extra side mushroom groves & glowing crystal clusters in the outer cave wings
    this.addMushrooms(-cols * 0.5 - 2.35, 2.1, '#a855f7', '#38bdf8');
    this.addMushrooms(cols * 0.5 + 2.35, 1.8, '#38bdf8', '#f472b6');
    this.addCrystalCluster(-cols * 0.5 - 2.8, -0.35, '#818cf8', '#38bdf8');
    this.addCrystalCluster(cols * 0.5 + 2.75, -0.45, '#e879f9', '#67e8f9');

    // Glowing Golden Goal Tile right in front of the Burrow (no separate floating spotlight cylinder!)
    const gp = this.gridToWorld(level.burrowGoal.row, level.burrowGoal.col);
    const goal = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.45, 4),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    goal.rotation.x = -Math.PI / 2;
    goal.rotation.z = Math.PI / 4;
    goal.position.set(gp.x, 0.018, gp.z);
    this.levelGroup.add(goal);
    this.goalRing = goal;
    this.goalBeacon = null;
  }

  private addMushrooms(wx: number, wz: number, hex1: string, hex2: string): void {
    const g = new THREE.Group();
    g.position.set(wx, 0.1, wz);
    [
      { dx: 0, dz: 0, h: 0.52, r: 0.23, col: hex1 },
      { dx: 0.26, dz: 0.12, h: 0.34, r: 0.16, col: hex2 },
      { dx: -0.18, dz: 0.2, h: 0.24, r: 0.12, col: hex1 },
    ].forEach((m) => {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.052, m.h, 8),
        new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.75 })
      );
      stem.position.set(m.dx, m.h / 2, m.dz);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(m.r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: m.col,
          emissive: m.col,
          emissiveIntensity: 1.9,
          roughness: 0.25,
        })
      );
      cap.position.set(m.dx, m.h, m.dz);
      g.add(stem, cap);
    });
    const pt = new THREE.PointLight(hex1, 2.2, 4.1);
    pt.position.set(0, 0.62, 0);
    g.add(pt);
    this.levelGroup.add(g);
  }

  private addCrystalCluster(wx: number, wz: number, hex1: string, hex2: string): void {
    const g = new THREE.Group();
    g.position.set(wx, 0.08, wz);
    const specs = [
      { dx: 0, dz: 0, h: 1.05, r: 0.18, rx: 0.16, rz: -0.14, col: hex1 },
      { dx: 0.22, dz: 0.1, h: 0.72, r: 0.13, rx: -0.22, rz: 0.28, col: hex2 },
      { dx: -0.18, dz: 0.16, h: 0.56, r: 0.11, rx: 0.26, rz: -0.32, col: hex1 },
    ];
    for (const c of specs) {
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(c.r, c.h, 6),
        new THREE.MeshStandardMaterial({
          color: c.col,
          emissive: c.col,
          emissiveIntensity: 1.55,
          roughness: 0.16,
          metalness: 0.15,
          transparent: true,
          opacity: 0.92,
        })
      );
      spire.position.set(c.dx, c.h * 0.44, c.dz);
      spire.rotation.set(c.rx, Math.random() * Math.PI, c.rz);
      g.add(spire);
    }
    const pt = new THREE.PointLight(hex1, 2.4, 4.4);
    pt.position.set(0, 0.75, 0);
    g.add(pt);
    this.levelGroup.add(g);
  }

  private addLanternPost(wx: number, wz: number): void {
    const g = new THREE.Group();
    g.position.set(wx, 0.08, wz);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.08, 0.92, 6),
      new THREE.MeshStandardMaterial({ color: '#3b4252', roughness: 0.85 })
    );
    post.position.y = 0.46;
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.05, 0.05),
      new THREE.MeshStandardMaterial({ color: '#3b4252', roughness: 0.85 })
    );
    arm.position.set(0.12, 0.88, 0);
    const bulb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 2.2,
      })
    );
    bulb.position.set(0.24, 0.76, 0);
    const pt = new THREE.PointLight('#ffbd59', 2.6, 4.2);
    pt.position.set(0.24, 0.78, 0);
    g.add(post, arm, bulb, pt);
    this.levelGroup.add(g);
  }

  private buildBurrow(level: LevelDefinition): void {
    const gp = this.gridToWorld(level.burrowGoal.row, level.burrowGoal.col);
    const burrow = new THREE.Group();
    // Grounded hobbit-style stone arch den right behind the golden goal tile, facing cleanly toward the Hero camera
    burrow.position.set(gp.x + 0.58, 0, gp.z - 0.34);
    burrow.rotation.y = -0.34;

    const archStoneMat = new THREE.MeshStandardMaterial({
      color: '#6b7296',
      bumpMap: this.stoneBump,
      bumpScale: 0.05,
      roughness: 0.85,
    });
    const moundMat = new THREE.MeshStandardMaterial({
      color: '#2e5948',
      roughness: 0.94,
    });

    // Grassy earth mound tucked BEHIND the stone arch (never covering the doorway!)
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.86, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      moundMat
    );
    mound.scale.set(1.12, 0.98, 0.86);
    mound.position.set(0, 0, -0.44);
    mound.castShadow = true;
    mound.receiveShadow = true;
    burrow.add(mound);

    // Carved stone half-arch framing the cozy entrance
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.14, 10, 20, Math.PI),
      archStoneMat
    );
    arch.position.set(0, 0.08, 0.18);
    arch.castShadow = true;
    burrow.add(arch);

    // Base stone pillars supporting left/right ends of the arch
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.28), archStoneMat);
      post.position.set(side * 0.54, 0.12, 0.18);
      burrow.add(post);
    }

    // Recessed warm amber interior tunnel (shifts smoothly to pulsing crimson red when a crystal lock is closed!)
    const innerMat = new THREE.MeshStandardMaterial({
      color: '#92400e',
      emissive: '#b45309',
      emissiveIntensity: 0.65,
      roughness: 0.9,
    });
    this.burrowInnerMat = innerMat;
    const innerBack = new THREE.Mesh(
      new THREE.CircleGeometry(0.49, 18, 0, Math.PI),
      innerMat
    );
    innerBack.position.set(0, 0.08, 0.05);
    burrow.add(innerBack);

    // Cozy curved golden straw bed inside the arch floor
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.48, 0.12, 14),
      new THREE.MeshStandardMaterial({
        color: '#d97706',
        emissive: '#92400e',
        emissiveIntensity: 0.4,
        roughness: 0.92,
      })
    );
    straw.position.set(0, 0.05, 0.08);
    burrow.add(straw);

    // Stone doorstep connecting seamlessly into the goal tile
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.34), archStoneMat);
    step.position.set(0, 0.02, 0.34);
    step.receiveShadow = true;
    burrow.add(step);

    // Single warm hearth light recessed INSIDE the burrow casting cozy glow outward across the doorstep
    const light = new THREE.PointLight('#ffaa44', 3.2, 4.6);
    light.position.set(0, 0.36, 0.14);
    burrow.add(light);
    this.hearthLight = light;

    // Tiny subtle fairy-light beads along the stone arch rim
    const beadColors = ['#fde047', '#fda4af', '#7dd3fc'];
    for (let i = 0; i < 3; i++) {
      const t = 0.25 + i * 0.25;
      const angle = t * Math.PI;
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 8, 8),
        new THREE.MeshBasicMaterial({ color: beadColors[i] })
      );
      bead.position.set(Math.cos(angle) * 0.56, 0.08 + Math.sin(angle) * 0.56, 0.32);
      burrow.add(bead);
    }

    this.levelGroup.add(burrow);
  }

  private buildTracks(level: LevelDefinition): void {
    for (const p of level.pillars) {
      const isVert = p.trackAxis === 'VERTICAL';
      const len = p.trackMax - p.trackMin + 0.55;
      const midR = isVert ? (p.trackMin + p.trackMax) / 2 : p.row;
      const midC = isVert ? p.col : (p.trackMin + p.trackMax) / 2;
      const pos = this.gridToWorld(midR, midC);

      const baseColor = p.momentum ? '#0284c7' : p.linkGroup ? '#6b21a8' : '#181412';
      const baseEmissive = p.momentum ? '#0369a1' : p.linkGroup ? '#581c87' : '#000000';
      const baseIntensity = p.momentum || p.linkGroup ? 0.55 : 0;
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseEmissive,
        emissiveIntensity: baseIntensity,
        roughness: p.momentum ? 0.25 : 0.95,
      });
      this.trackMats.set(p.id, { mat, baseColor, baseEmissive, baseIntensity });

      const groove = new THREE.Mesh(
        new THREE.BoxGeometry(isVert ? 0.16 : len, 0.024, isVert ? len : 0.16),
        mat
      );
      groove.position.set(pos.x, 0.005, pos.z);
      groove.receiveShadow = true;
      this.levelGroup.add(groove);

      // Clean rounded stone end-caps flush with the recessed rail (no ugly floating cones!)
      for (const dir of [-1, 1]) {
        const endVal = dir === -1 ? p.trackMin : p.trackMax;
        const er = isVert ? endVal + dir * 0.27 : p.row;
        const ec = isVert ? p.col : endVal + dir * 0.27;
        const ep = this.gridToWorld(er, ec);
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.025, 12),
          mat
        );
        cap.position.set(ep.x, 0.005, ep.z);
        this.levelGroup.add(cap);
      }

      // Add chunky icy stopper bumpers at both ends of momentum tracks
      if (p.momentum) {
        const bumperMat = new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#0284c7',
          emissiveIntensity: 0.9,
          roughness: 0.2,
        });
        for (const endVal of [p.trackMin, p.trackMax]) {
          const er = isVert ? endVal + (endVal === p.trackMin ? -0.44 : 0.44) : p.row;
          const ec = isVert ? p.col : endVal + (endVal === p.trackMin ? -0.44 : 0.44);
          const ep = this.gridToWorld(er, ec);
          const bumper = new THREE.Mesh(
            new THREE.BoxGeometry(isVert ? 0.46 : 0.12, 0.18, isVert ? 0.12 : 0.46),
            bumperMat
          );
          bumper.position.set(ep.x, 0.09, ep.z);
          this.levelGroup.add(bumper);
        }
      }
    }
  }

  private buildStaticObstacles(level: LevelDefinition): void {
    for (const obs of level.staticObstacles) {
      const pos = this.gridToWorld(obs.row, obs.col);
      const h = obs.shadowLength + 0.35;
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.44, h, 6),
        new THREE.MeshStandardMaterial({
          map: this.monolithTex,
          bumpMap: this.stoneBump,
          bumpScale: 0.05,
          color: obs.kind === 'OVERHANG' ? '#64748b' : '#8e847a',
          roughness: 0.88,
          transparent: obs.kind === 'OVERHANG',
          opacity: obs.kind === 'OVERHANG' ? 0.65 : 1,
        })
      );
      mesh.position.set(pos.x, obs.kind === 'OVERHANG' ? h / 2 + 1.2 : h / 2, pos.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.levelGroup.add(mesh);
    }
  }

  private buildPillars(level: LevelDefinition): void {
    for (const p of level.pillars) {
      const group = new THREE.Group();
      const pos = this.gridToWorld(p.row, p.col);
      group.position.set(pos.x, 0, pos.z);

      const plinthMat = new THREE.MeshStandardMaterial({
        color: p.momentum ? '#1e3a5f' : p.linkGroup ? '#3b1d5e' : '#333b52',
        bumpMap: this.stoneBump,
        bumpScale: 0.03,
        roughness: 0.8,
      });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), plinthMat);
      plinth.position.y = 0.07;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      plinth.userData.pillarId = p.id;
      group.add(plinth);

      // Keep visual height aligned with 45° sun elevation so real-time shadows match core rules 1:1
      const h = p.shadowLength + 0.35;
      const isShort = p.shadowLength <= 2;
      const isTall = p.shadowLength >= 4;
      const topR = isShort ? 0.37 : isTall ? 0.27 : 0.32;
      const botR = isShort ? 0.41 : isTall ? 0.38 : 0.38;
      const sides = isShort ? 4 : isTall ? 8 : 6;
      const baseColor = p.momentum
        ? '#dbeafe'
        : p.linkGroup
          ? '#f3e8ff'
          : isShort
            ? '#f5e6d3'
            : isTall
              ? '#e2e8f0'
              : '#ffffff';

      const monolith = new THREE.Mesh(
        new THREE.CylinderGeometry(topR, botR, h - 0.14, sides),
        new THREE.MeshStandardMaterial({
          map: this.monolithTex,
          bumpMap: this.stoneBump,
          bumpScale: 0.05,
          color: baseColor,
          roughness: p.momentum ? 0.4 : 0.84,
        })
      );
      monolith.position.y = 0.14 + (h - 0.14) / 2;
      if (isShort) monolith.rotation.y = Math.PI / 4;
      monolith.castShadow = true;
      monolith.receiveShadow = true;
      monolith.userData.pillarId = p.id;
      group.add(monolith);

      // Subtle collar/rune band to make heights visually distinct at a glance
      const bandColor = p.momentum ? '#38bdf8' : p.linkGroup ? '#c084fc' : isTall ? '#fbbf24' : '#94a3b8';
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(topR + 0.035, topR + 0.045, 0.07, sides),
        new THREE.MeshStandardMaterial({
          color: bandColor,
          emissive: bandColor,
          emissiveIntensity: p.momentum || p.linkGroup || isTall ? 0.9 : 0.15,
          roughness: 0.4,
        })
      );
      band.position.y = h - 0.22;
      if (isShort) band.rotation.y = Math.PI / 4;
      band.userData.pillarId = p.id;
      group.add(band);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(isShort ? 0.48 : 0.42, 0.05, isShort ? 0.48 : 0.42),
        new THREE.MeshStandardMaterial({
          map: createPillarCapTexture(p.trackAxis, Boolean(p.momentum), Boolean(p.linkGroup)),
          roughness: 0.6,
        })
      );
      cap.position.y = h + 0.01;
      cap.castShadow = true;
      cap.userData.pillarId = p.id;
      group.add(cap);

      this.levelGroup.add(group);
      this.pillarVisuals.set(p.id, {
        id: p.id,
        group,
        hitMeshes: [plinth, monolith, cap],
        plinthMat,
        currentRow: p.row,
        currentCol: p.col,
        targetRow: p.row,
        targetCol: p.col,
        linkGroup: p.linkGroup,
      });
    }
  }

  private buildLinkTethers(): void {
    const byGroup = new Map<string, PillarVisual[]>();
    for (const vis of this.pillarVisuals.values()) {
      if (!vis.linkGroup) continue;
      const arr = byGroup.get(vis.linkGroup) ?? [];
      arr.push(vis);
      byGroup.set(vis.linkGroup, arr);
    }

    const segments = 24;
    for (const list of byGroup.values()) {
      if (list.length < 2) continue;
      for (let i = 0; i < list.length - 1; i++) {
        const makeStrand = (color: string, opacity: number) => {
          const positions = new Float32Array((segments + 1) * 3);
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          const line = new THREE.Line(
            geo,
            new THREE.LineBasicMaterial({
              color,
              transparent: true,
              opacity,
              blending: THREE.AdditiveBlending,
            })
          );
          this.levelGroup.add(line);
          return line;
        };

        const strandA = makeStrand('#c084fc', 0.9);
        const strandB = makeStrand('#e879f9', 0.72);
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#f5d0fe', transparent: true, opacity: 0.95 })
        );
        this.levelGroup.add(spark);
        this.linkArcs.push({ strandA, strandB, aId: list[i].id, bId: list[i + 1].id, spark });
      }
    }
  }

  private buildSunSwitches(level: LevelDefinition): void {
    const switches = level.sunSwitches ?? [];
    if (switches.length === 0) return;

    const gp = this.gridToWorld(level.burrowGoal.row, level.burrowGoal.col);

    for (const sw of switches) {
      const pos = this.gridToWorld(sw.row, sw.col);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.42, 0.09, 6),
        new THREE.MeshStandardMaterial({ color: '#2e354d', roughness: 0.65 })
      );
      base.position.set(pos.x, 0.045, pos.z);
      this.levelGroup.add(base);

      // Glowing floor halo ring around the crystal switch (red when locked, gold/emerald when lit)
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.47, 6), haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(pos.x, 0.022, pos.z);
      this.levelGroup.add(halo);

      const mat = new THREE.MeshStandardMaterial({
        color: '#fb7185',
        emissive: '#e11d48',
        emissiveIntensity: 1.9,
        roughness: 0.18,
      });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat);
      crystal.position.set(pos.x, 0.38, pos.z);
      this.levelGroup.add(crystal);

      this.switchVisuals.push({ row: sw.row, col: sw.col, crystal, mat, haloMat });
    }

    // No flat red sheet! The Burrow's own hearth light & inner glow turn crimson red when locked.
    this.gateMesh = null;

    // Matching crimson/gold rim light washing the front of the Burrow arch
    const archLight = new THREE.PointLight('#fb7185', 2.8, 3.6);
    archLight.position.set(gp.x + 0.38, 0.58, gp.z);
    this.levelGroup.add(archLight);
    this.gateArchLight = archLight;
  }

  private buildFirefly(level: LevelDefinition): void {
    if (!level.bonusFirefly) return;
    const pos = this.gridToWorld(level.bonusFirefly.row, level.bonusFirefly.col);
    const g = new THREE.Group();
    g.position.set(pos.x, 0.28, pos.z);
    this.fairyOrigin.set(pos.x, 0.28, pos.z);
    this.fairyState = 'TRAPPED';

    // Smaller, cute Starberry with a rich dark-violet magical aura
    const berryMat = new THREE.SpriteMaterial({
      map: this.fairyTex,
      transparent: true,
      color: '#cfd4ea',
    });
    const sprite = new THREE.Sprite(berryMat);
    sprite.scale.set(0.42, 0.42, 1);
    sprite.position.y = 0.03;

    // Dark mystical shadow-violet aura pool on the floor underneath
    const darkAura = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 20),
      new THREE.MeshBasicMaterial({
        color: '#2e1065',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    darkAura.rotation.x = -Math.PI / 2;
    darkAura.position.y = -0.255;

    // Soft glowing dark-purple rim ring pulsing gently around the berry
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.23, 20),
      new THREE.MeshBasicMaterial({
        color: '#7c3aed',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.245;

    const pt = new THREE.PointLight('#6d28d9', 1.25, 2.1);
    g.add(darkAura, ring, sprite, pt);
    this.levelGroup.add(g);
    this.fireflyGroup = g;
    this.fairySprite = sprite;
    this.fireflyRing = ring;
  }

  private buildFox(level: LevelDefinition): void {
    const fox = new THREE.Group();
    const pos = this.gridToWorld(level.foxStart.row, level.foxStart.col);
    fox.position.set(pos.x, 0, pos.z);

    const contact = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 16),
      new THREE.MeshBasicMaterial({ color: '#05070e', transparent: true, opacity: 0.45 })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.014;
    fox.add(contact);

    const mat = new THREE.SpriteMaterial({
      color: '#dce6f5',
      map: this.foxTex ?? undefined,
      transparent: true,
    });
    this.foxSpriteMat = mat;
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.04, 1.04, 1);
    sprite.position.set(0, 0.46, 0);
    fox.add(sprite);

    this.levelGroup.add(fox);
    this.foxGroup = fox;
  }

  private buildGhostAndHint(): void {
    const ghost = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.16, 0.82),
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.55,
      })
    );
    ghost.visible = false;
    this.levelGroup.add(ghost);
    this.ghostMesh = ghost;

    const hint = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.46, 4),
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    hint.rotation.x = -Math.PI / 2;
    hint.rotation.z = Math.PI / 4;
    hint.visible = false;
    this.levelGroup.add(hint);
    this.hintRing = hint;
  }

  private buildDust(): void {
    const makeLayer = (count: number, color: string, size: number, opacity: number) => {
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 10;
        pos[i * 3 + 1] = 0.35 + Math.random() * 4.8;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          map: this.particleTex,
          color,
          size,
          transparent: true,
          opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      this.levelGroup.add(pts);
      return pts;
    };

    // Dual-tone enchanted cave spores: warm golden sun motes + cool moonlit cyan wisps
    this.dustPoints = makeLayer(34, '#fde68a', 0.22, 0.62);
    this.coolSpores = makeLayer(24, '#7dd3fc', 0.18, 0.44);
  }

  private spawnBurst(
    row: number,
    col: number,
    color: string,
    count: number,
    speed: number,
    baseY = 0.24,
    scale = 0.08
  ): void {
    const pos = this.gridToWorld(row, col);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = speed * (0.55 + Math.random() * 0.65);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(scale * (0.7 + Math.random() * 0.6), 8, 8),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        })
      );
      mesh.position.set(pos.x, baseY, pos.z);
      this.levelGroup.add(mesh);
      this.smokePuffs.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          0.65 + Math.random() * 1.15,
          Math.sin(angle) * spd
        ),
        life: 1,
      });
    }
  }

  spawnFireflyBurst(row: number, col: number): void {
    this.spawnBurst(row, col, '#e9d5ff', 12, 1.25, 0.36, 0.085);
    this.spawnBurst(row, col, '#fde047', 8, 0.72, 0.32, 0.065);
  }

  /** Called ONLY when Lumi actually steps onto the Starberry tile during her run! */
  eatStarberry(row: number, col: number): void {
    if (this.fairyState === 'GONE') return;
    this.fairyState = 'GONE';
    if (this.fireflyGroup) this.fireflyGroup.visible = false;
    this.spawnFireflyBurst(row, col);
  }

  spawnPillarMovePuff(row: number, col: number, kind: 'normal' | 'ice' | 'link'): void {
    if (kind === 'ice') {
      this.spawnBurst(row, col, '#7dd3fc', 10, 0.95, 0.16, 0.07);
    } else if (kind === 'link') {
      this.spawnBurst(row, col, '#e879f9', 10, 0.9, 0.25, 0.07);
    } else {
      this.spawnBurst(row, col, '#d6c7b2', 7, 0.6, 0.14, 0.085);
    }
  }

  spawnGateUnlockBurst(): void {
    if (!this.currentLevel) return;
    const { row, col } = this.currentLevel.burrowGoal;
    this.spawnBurst(row, col + 0.35, '#fde047', 14, 1.25, 0.55, 0.085);
    this.spawnBurst(row, col + 0.35, '#6ee7b7', 8, 0.85, 0.5, 0.07);
  }

  spawnFoxStepSpark(row: number, col: number): void {
    this.spawnBurst(row, col, '#bae6fd', 4, 0.38, 0.12, 0.055);
  }

  spawnWinBurst(): void {
    if (!this.currentLevel) return;
    const { row, col } = this.currentLevel.burrowGoal;
    this.spawnBurst(row, col, '#fde047', 18, 1.65, 0.6, 0.095);
    this.spawnBurst(row, col, '#f472b6', 10, 1.2, 0.55, 0.075);
  }

  spawnBurnSmoke(row: number, col: number): void {
    const pos = this.gridToWorld(row, col);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.11 + Math.random() * 0.07, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.75 })
      );
      mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.28,
        0.22,
        pos.z + (Math.random() - 0.5) * 0.28
      );
      this.levelGroup.add(mesh);
      this.smokePuffs.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.4,
          0.9 + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.4
        ),
        life: 1,
      });
    }
  }

  setGhostPreview(target: GridPos | null): void {
    if (!this.ghostMesh) return;
    if (!target) {
      this.ghostMesh.visible = false;
      return;
    }
    const wp = this.gridToWorld(target.row, target.col);
    this.ghostMesh.position.set(wp.x, 0.08, wp.z);
    this.ghostMesh.visible = true;
  }

  setActiveDragPillar(pillarId: string | null): void {
    this.activeDragPillarId = pillarId;
    if (pillarId) this.showFirstMovePulse = false;
  }

  dismissFirstMovePulse(): void {
    this.showFirstMovePulse = false;
  }

  renderFrame(
    dt: number,
    elapsed: number,
    pillars: PillarPiece[],
    evaluation: BoardEvaluation,
    foxRow: number,
    foxCol: number,
    foxStatus: 'IDLE' | 'BURN' | 'RUNNING' | 'WON',
    hintStep: SolutionStep | null
  ): void {
    for (const p of pillars) {
      const vis = this.pillarVisuals.get(p.id);
      if (!vis) continue;
      vis.targetRow = p.row;
      vis.targetCol = p.col;
      vis.currentRow += (vis.targetRow - vis.currentRow) * Math.min(1, dt * 16);
      vis.currentCol += (vis.targetCol - vis.currentCol) * Math.min(1, dt * 16);
      const wp = this.gridToWorld(vis.currentRow, vis.currentCol);
      vis.group.position.set(wp.x, 0, wp.z);

      const isHinted = hintStep?.pillarId === p.id;
      const isFirstPulse = this.showFirstMovePulse && p.id === 'pC';
      const isActive = this.activeDragPillarId === p.id;
      if (isHinted || isActive) {
        vis.plinthMat.emissive.set(isActive ? '#fbbf24' : '#d97706');
        vis.plinthMat.emissiveIntensity = isActive ? 0.72 : 0.65;
      } else if (isFirstPulse) {
        vis.plinthMat.emissive.set('#fbbf24');
        vis.plinthMat.emissiveIntensity = 0.25 + Math.sin(elapsed * 4.2) * 0.22;
      } else {
        vis.plinthMat.emissive.set('#000000');
        vis.plinthMat.emissiveIntensity = 0;
      }

      const tm = this.trackMats.get(p.id);
      if (tm) {
        if (isActive) {
          tm.mat.emissive.set('#fbbf24');
          tm.mat.emissiveIntensity = 0.8;
        } else if (isFirstPulse) {
          tm.mat.emissive.set('#f59e0b');
          tm.mat.emissiveIntensity = 0.22 + Math.sin(elapsed * 4.2) * 0.18;
        } else {
          tm.mat.emissive.set(tm.baseEmissive);
          tm.mat.emissiveIntensity = tm.baseIntensity;
        }
      }
    }

    for (const l of this.linkArcs) {
      const a = this.pillarVisuals.get(l.aId);
      const b = this.pillarVisuals.get(l.bId);
      if (!a || !b) continue;

      const ax = a.group.position.x;
      const az = a.group.position.z;
      const bx = b.group.position.x;
      const bz = b.group.position.z;
      const dx = bx - ax;
      const dz = bz - az;
      const dist = Math.hypot(dx, dz) || 1;
      const perpX = -dz / dist;
      const perpZ = dx / dist;

      const attrA = l.strandA.geometry.getAttribute('position') as THREE.BufferAttribute;
      const attrB = l.strandB.geometry.getAttribute('position') as THREE.BufferAttribute;
      const count = attrA.count - 1;

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const arch = Math.sin(t * Math.PI) * 0.72;
        const env = Math.sin(t * Math.PI);
        const phase = t * Math.PI * 5 - elapsed * 4.5;
        const wave = Math.sin(phase) * 0.14 * env;
        const lift = Math.cos(phase) * 0.11 * env;

        const baseX = ax + dx * t;
        const baseZ = az + dz * t;
        const baseY = 0.78 + arch;

        attrA.setXYZ(i, baseX + perpX * wave, baseY + lift, baseZ + perpZ * wave);
        attrB.setXYZ(i, baseX - perpX * wave, baseY - lift, baseZ - perpZ * wave);
      }
      attrA.needsUpdate = true;
      attrB.needsUpdate = true;

      // Drifting glowing rune spark traveling along the magical arc
      const st = (elapsed * 0.65) % 1;
      const sArch = Math.sin(st * Math.PI) * 0.72;
      l.spark.position.set(ax + dx * st, 0.78 + sArch, az + dz * st);
    }

    if (this.foxGroup) {
      this.foxGroup.visible = foxStatus !== 'WON';
      const wp = this.gridToWorld(foxRow, foxCol);
      this.foxGroup.position.set(wp.x, Math.sin(elapsed * 4.2) * 0.035, wp.z);
      if (this.foxSpriteMat) {
        this.foxSpriteMat.color.set(foxStatus === 'BURN' ? '#fb923c' : '#dce6f5');
      }
    }

    if (this.fireflyGroup && this.fairyState !== 'GONE') {
      this.fireflyGroup.visible = true;
      this.fireflyGroup.position.y = this.fairyOrigin.y + Math.sin(elapsed * 3.4) * 0.07;
      if (this.fairySprite) {
        this.fairySprite.material.rotation = Math.sin(elapsed * 2.6) * 0.06;
        const s = 0.42 + Math.sin(elapsed * 4.2) * 0.02;
        this.fairySprite.scale.set(s, s, 1);
      }
      if (this.fireflyRing) {
        const rs = 0.88 + Math.sin(elapsed * 3.8) * 0.14;
        this.fireflyRing.scale.setScalar(rs);
        (this.fireflyRing.material as THREE.MeshBasicMaterial).opacity =
          0.38 + Math.sin(elapsed * 3.8) * 0.22;
      }
    }

    const hasSwitches = this.switchVisuals.length > 0;
    const isGateLocked = hasSwitches && !evaluation.gateUnlocked;

    if (this.hearthLight) {
      if (isGateLocked) {
        this.hearthLight.color.set('#f43f5e');
        this.hearthLight.intensity = 3.2 + Math.sin(elapsed * 5.2) * 0.6;
      } else {
        this.hearthLight.color.set('#ffaa44');
        this.hearthLight.intensity = 3.2 + Math.sin(elapsed * 6.5) * 0.35;
      }
    }

    if (this.burrowInnerMat) {
      if (isGateLocked) {
        this.burrowInnerMat.color.set('#be123c');
        this.burrowInnerMat.emissive.set('#e11d48');
        this.burrowInnerMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 5.2) * 0.25;
      } else {
        this.burrowInnerMat.color.set('#92400e');
        this.burrowInnerMat.emissive.set('#b45309');
        this.burrowInnerMat.emissiveIntensity = 0.65;
      }
    }

    const bridgeSet = new Set((evaluation.bridgePath ?? []).map((p) => `${p.row},${p.col}`));
    const totalSuns = this.currentLevel?.sunSources.length ?? 1;

    for (const [k, stateOv] of this.tileStateOverlays) {
      const [rs, cs] = k.split(',');
      const r = Number(rs);
      const c = Number(cs);
      const mat = stateOv.material as THREE.MeshBasicMaterial;
      const isSafe = evaluation.shaded[r]?.[c] ?? false;
      const hits = evaluation.sunHitCount[r]?.[c] ?? 0;

      if (isSafe) {
        // Rich velvety twilight-indigo safe shadow (makes golden tiles & Lumi pop!)
        mat.color.set('#1a214d');
        mat.opacity = 0.52;
      } else if (totalSuns > 1 && hits < totalSuns) {
        // Partial shadow (1 sun blocked, 1 sun still hitting!) — warm amber warning tint
        mat.color.set('#f59e0b');
        mat.opacity = 0.22;
      } else {
        mat.opacity = 0;
      }
    }

    for (const [k, ov] of this.bridgeOverlays) {
      (ov.material as THREE.MeshBasicMaterial).opacity = bridgeSet.has(k)
        ? 0.24 + Math.sin(elapsed * 4) * 0.06
        : 0;
    }

    if (this.goalRing) {
      const gMat = this.goalRing.material as THREE.MeshBasicMaterial;
      gMat.color.set(isGateLocked ? '#fb7185' : '#fde047');
      gMat.opacity = 0.68 + Math.sin(elapsed * (isGateLocked ? 5.2 : 3.5)) * 0.24;
    }

    if (this.goalBeacon) {
      const bMat = this.goalBeacon.material as THREE.MeshBasicMaterial;
      bMat.color.set(isGateLocked ? '#f43f5e' : '#fde68a');
      bMat.opacity = isGateLocked ? 0.18 + Math.sin(elapsed * 5.2) * 0.06 : 0.15;
    }

    for (const sw of this.switchVisuals) {
      sw.crystal.rotation.y = elapsed * 2.2;
      sw.crystal.position.y = 0.38 + Math.sin(elapsed * 3.4) * 0.06;
      const isLit = !(evaluation.shaded[sw.row]?.[sw.col] ?? true);
      sw.mat.color.set(isLit ? '#fde047' : '#fb7185');
      sw.mat.emissive.set(isLit ? '#f59e0b' : '#e11d48');
      sw.mat.emissiveIntensity = isLit ? 2.4 : 1.7 + Math.sin(elapsed * 5.2) * 0.45;
      sw.haloMat.color.set(isLit ? '#34d399' : '#f43f5e');
      sw.haloMat.opacity = isLit ? 0.85 : 0.55 + Math.sin(elapsed * 5.2) * 0.28;
    }

    if (this.gateMesh) {
      const targetOpen = evaluation.gateUnlocked ? 1 : 0;
      this.gateOpenAnim += (targetOpen - this.gateOpenAnim) * Math.min(1, dt * 8);
      this.gateMesh.visible = this.gateOpenAnim < 0.96;
      this.gateMesh.scale.y = Math.max(0.01, 1 - this.gateOpenAnim);
      this.gateMesh.position.y = 0.49 * (1 - this.gateOpenAnim);
      (this.gateMesh.material as THREE.MeshBasicMaterial).opacity =
        (0.62 + Math.sin(elapsed * 5.2) * 0.18) * (1 - this.gateOpenAnim);
    }

    if (this.gateArchLight) {
      if (isGateLocked) {
        this.gateArchLight.color.set('#fb7185');
        this.gateArchLight.intensity = 3.2 + Math.sin(elapsed * 5.2) * 0.9;
      } else {
        this.gateArchLight.color.set('#fde047');
        this.gateArchLight.intensity = 2.2;
      }
    }

    if (this.hintRing) {
      if (hintStep) {
        this.hintRing.visible = true;
        const hp = this.gridToWorld(hintStep.targetRow, hintStep.targetCol);
        this.hintRing.position.set(hp.x, 0.02, hp.z);
        const s = 0.9 + Math.sin(elapsed * 6) * 0.12;
        this.hintRing.scale.set(s, s, 1);
      } else {
        this.hintRing.visible = false;
      }
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.life -= dt * 1.7;
      s.mesh.position.addScaledVector(s.vel, dt);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, s.life * 0.72);
      if (s.life <= 0) {
        this.levelGroup.remove(s.mesh);
        this.smokePuffs.splice(i, 1);
      }
    }

    if (this.dustPoints) {
      const attr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + dt * 0.22;
        if (y > 5.0) y = 0.25;
        attr.setY(i, y);
        attr.setX(i, attr.getX(i) + Math.sin(elapsed * 0.8 + i) * dt * 0.06);
      }
      attr.needsUpdate = true;
    }

    if (this.coolSpores) {
      const attr = this.coolSpores.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + dt * 0.15;
        if (y > 5.0) y = 0.2;
        attr.setY(i, y);
        attr.setZ(i, attr.getZ(i) + Math.cos(elapsed * 0.7 + i) * dt * 0.05);
      }
      attr.needsUpdate = true;
    }

    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
    this.renderer.dispose();
  }
}

