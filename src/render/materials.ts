import * as THREE from 'three';

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createSandstoneTexture(seed = 0): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tone = (hash(seed, 1) - 0.5) * 16;
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, `rgb(${238 + tone}, ${210 + tone}, ${156 + tone * 0.5})`);
  grad.addColorStop(1, `rgb(${210 + tone}, ${176 + tone}, ${120 + tone * 0.5})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 850; i++) {
    const x = hash(i + seed * 31, 2) * size;
    const y = hash(i + seed * 17, 3) * size;
    const r = 0.8 + hash(i, 4) * 1.8;
    ctx.fillStyle =
      hash(i, 5) > 0.5 ? 'rgba(255, 246, 224, 0.16)' : 'rgba(110, 78, 38, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (hash(seed, 9) > 0.3) {
    ctx.fillStyle = 'rgba(78, 122, 68, 0.62)';
    for (let m = 0; m < 10; m++) {
      const mx = size * (0.06 + hash(m + seed, 11) * 0.22);
      const my = size * (0.74 + hash(m + seed, 12) * 0.2);
      ctx.beginPath();
      ctx.arc(mx, my, 3 + hash(m, 13) * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = 'rgba(255, 246, 220, 0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);
  ctx.strokeStyle = 'rgba(68, 48, 24, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStoneBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b8b8b8';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1000; i++) {
    const x = hash(i, 41) * size;
    const y = hash(i, 42) * size;
    const v = hash(i, 44) > 0.5 ? 215 : 145;
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + hash(i, 43) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#505050';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  return new THREE.CanvasTexture(canvas);
}

export function createMonolithTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm sculpted ivory-sandstone top grading to cool mossy slate base
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#dfd0b8');
  grad.addColorStop(0.28, '#bfb09a');
  grad.addColorStop(0.72, '#877d78');
  grad.addColorStop(1, '#4f5260');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle carved ashlar stone joints for hand-crafted architecture feel
  ctx.strokeStyle = 'rgba(28, 24, 34, 0.28)';
  ctx.lineWidth = 3;
  [size * 0.25, size * 0.52, size * 0.78].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 246, 226, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(size, y + 3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(28, 24, 34, 0.28)';
    ctx.lineWidth = 3;
  });

  // Fine mineral grain & weathering speckles
  for (let i = 0; i < 900; i++) {
    const x = hash(i, 21) * size;
    const y = hash(i, 22) * size;
    ctx.fillStyle =
      hash(i, 24) > 0.5 ? 'rgba(255, 245, 225, 0.16)' : 'rgba(26, 22, 34, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + hash(i, 23) * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft creeping moss patches near the bottom of each stone pillar
  for (let m = 0; m < 18; m++) {
    const mx = hash(m, 31) * size;
    const my = size * (0.78 + hash(m, 32) * 0.2);
    const mr = 5 + hash(m, 33) * 11;
    ctx.fillStyle = `rgba(56, 118, 86, ${0.28 + hash(m, 34) * 0.26})`;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp glacial ice texture with frosted snow top, deep blue-teal base, and crystalline crack facets */
export function createIceTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#f0f9ff');
  grad.addColorStop(0.24, '#bae6fd');
  grad.addColorStop(0.62, '#38bdf8');
  grad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Diagonal faceted shimmer bands (classic stylized iceberg look)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.12);
  ctx.lineTo(size * 0.55, 0);
  ctx.lineTo(size * 0.72, 0);
  ctx.lineTo(0, size * 0.34);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.moveTo(size * 0.2, size);
  ctx.lineTo(size, size * 0.32);
  ctx.lineTo(size, size * 0.46);
  ctx.lineTo(size * 0.42, size);
  ctx.closePath();
  ctx.fill();

  // Sharp hairline crystalline crack lines
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
  ctx.lineWidth = 2.2;
  [
    [[34, 48], [86, 98], [62, 165]],
    [[172, 28], [134, 112], [190, 178]],
    [[96, 174], [142, 224]],
  ].forEach((pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  });

  // Frosted white snow cap along top edge
  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.fillRect(0, 0, size, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPillarCapTexture(
  axis: 'VERTICAL' | 'HORIZONTAL',
  momentum: boolean,
  linked: boolean
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = momentum ? '#38bdf8' : linked ? '#a855f7' : '#b5a288';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  ctx.fillStyle = momentum || linked ? '#ffffff' : '#fef3c7';
  ctx.font = 'bold 62px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(axis === 'VERTICAL' ? '↕' : '↔', size / 2, size / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(255, 240, 190, 0.55)');
  grad.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** Crisp illustrated Fairy sprite texture — stays sharp and readable under bloom! */
export function createFairyTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer magical aura (subtle so wings & dress stay razor-sharp)
  const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 108);
  aura.addColorStop(0, 'rgba(186, 230, 253, 0.28)');
  aura.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  // Upper butterfly wings (translucent aqua-lavender with dark crisp rim)
  const drawWing = (flip: number, oy: number, rx: number, ry: number, rot: number, c1: string, c2: string) => {
    ctx.save();
    ctx.translate(cx + flip * 14, cy + oy);
    ctx.rotate(flip * rot);
    const wg = ctx.createLinearGradient(0, -ry, flip * rx, ry);
    wg.addColorStop(0, c1);
    wg.addColorStop(1, c2);
    ctx.fillStyle = wg;
    ctx.strokeStyle = '#312e81';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(flip * rx * 0.72, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Delicate inner vein
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(flip * 8, 0);
    ctx.quadraticCurveTo(flip * rx * 0.65, -ry * 0.35, flip * rx * 1.15, -ry * 0.12);
    ctx.stroke();
    ctx.restore();
  };

  drawWing(-1, -18, 48, 28, -0.45, 'rgba(125, 211, 252, 0.92)', 'rgba(192, 132, 252, 0.85)');
  drawWing(1, -18, 48, 28, -0.45, 'rgba(125, 211, 252, 0.92)', 'rgba(192, 132, 252, 0.85)');
  drawWing(-1, 20, 32, 18, 0.55, 'rgba(167, 243, 208, 0.88)', 'rgba(125, 211, 252, 0.82)');
  drawWing(1, 20, 32, 18, 0.55, 'rgba(167, 243, 208, 0.88)', 'rgba(125, 211, 252, 0.82)');

  // Petal dress body (rich teal-rose gradient with dark crisp outline)
  const dg = ctx.createLinearGradient(cx, cy - 16, cx, cy + 72);
  dg.addColorStop(0, '#f472b6');
  dg.addColorStop(0.55, '#c084fc');
  dg.addColorStop(1, '#38bdf8');
  ctx.fillStyle = dg;
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 12);
  ctx.lineTo(cx + 12, cy - 12);
  ctx.quadraticCurveTo(cx + 32, cy + 36, cx + 26, cy + 62);
  ctx.lineTo(cx + 10, cy + 50);
  ctx.lineTo(cx, cy + 68);
  ctx.lineTo(cx - 10, cy + 50);
  ctx.lineTo(cx - 26, cy + 62);
  ctx.quadraticCurveTo(cx - 32, cy + 36, cx - 12, cy - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hair halo & golden bun
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy - 58, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Face
  ctx.fillStyle = '#fde6d2';
  ctx.beginPath();
  ctx.arc(cx, cy - 34, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute swept hair bangs
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(cx, cy - 41, 21, Math.PI * 0.98, Math.PI * 2.02);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny smiling eyes + rosy cheeks
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(cx - 7, cy - 32, 3, 0, Math.PI * 2);
  ctx.arc(cx + 7, cy - 32, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 114, 182, 0.6)';
  ctx.beginPath();
  ctx.arc(cx - 11, cy - 26, 3.8, 0, Math.PI * 2);
  ctx.arc(cx + 11, cy - 26, 3.8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const chromaCanvasCache = new Map<string, Promise<HTMLCanvasElement | null>>();
const chromaDataUrlCache = new Map<string, Promise<string>>();

/** Loads a sprite from public/assets and cleanly chroma-keys its neon green background into a cropped canvas */
function loadChromaKeyCanvas(src: string): Promise<HTMLCanvasElement | null> {
  const existing = chromaCanvasCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLCanvasElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const raw = document.createElement('canvas');
      raw.width = w;
      raw.height = h;
      const rctx = raw.getContext('2d')!;
      rctx.drawImage(img, 0, 0);

      const data = rctx.getImageData(0, 0, w, h);
      const d = data.data;
      let minX = w, minY = h, maxX = 0, maxY = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const maxRB = Math.max(r, b);
          const excess = g - maxRB;

          if (excess > 58 && g > 125) {
            d[i + 3] = 0;
          } else if (excess > 26 && g > 105) {
            const scale = Math.max(0, Math.min(1, 1 - (excess - 26) / 32));
            d[i + 3] = Math.round(d[i + 3] * scale * 0.9);
            d[i + 1] = Math.min(g, maxRB + 6);
          }

          if (d[i + 3] > 14) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      rctx.putImageData(data, 0, 0);

      const cw = Math.max(1, maxX - minX + 1);
      const ch = Math.max(1, maxY - minY + 1);
      const cropped = document.createElement('canvas');
      cropped.width = cw;
      cropped.height = ch;
      cropped.getContext('2d')!.drawImage(raw, minX, minY, cw, ch, 0, 0, cw, ch);
      resolve(cropped);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  chromaCanvasCache.set(src, promise);
  return promise;
}

/** Loads a sprite (.png transparent directly, or .jpg with green chroma-key) as a Three.js Texture */
export function loadChromaKeyTexture(src: string): Promise<THREE.Texture | null> {
  if (src.toLowerCase().endsWith('.png')) {
    return new Promise((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        src,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });
  }
  return loadChromaKeyCanvas(src).then((canvas) => {
    if (!canvas) return null;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

/** Loads a sprite as a transparent URL (returns .png directly, or chroma-keys .jpg) */
export function loadChromaKeyDataUrl(src: string): Promise<string> {
  if (src.toLowerCase().endsWith('.png')) {
    return Promise.resolve(src);
  }
  const existing = chromaDataUrlCache.get(src);
  if (existing) return existing;

  const promise = loadChromaKeyCanvas(src).then((canvas) => {
    if (!canvas) return src;
    return canvas.toDataURL('image/png');
  });
  chromaDataUrlCache.set(src, promise);
  return promise;
}

/** Loads default Snow Lumi PNG sprite */
export function loadLumiTexture(): Promise<THREE.Texture | null> {
  return loadChromaKeyTexture('/assets/skins/snow.png');
}

/** Loads starberry.jpg and cleanly chroma-keys neon green background */
export function loadFairyTexture(): Promise<THREE.Texture | null> {
  return loadChromaKeyTexture('/assets/starberry.jpg');
}

