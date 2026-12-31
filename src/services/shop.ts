export type CosmeticRarity = 'CLASSIC' | 'RARE' | 'EPIC' | 'MYTHIC';

export interface FoxSkinItem {
  id: string;
  name: string;
  rarity: CosmeticRarity;
  tagline: string;
  spriteSrc: string;
  sparkColor: string;
  cardGlow: string;
  costSunstones: number;
  costBerries: number;
}

export interface CaveWorldItem {
  id: string;
  name: string;
  rarity: CosmeticRarity;
  tagline: string;
  // Genuine Three.js 3D world palette applied to floor, border, fog, spores & burrow!
  bgHex: string;
  tileLightHex: string;
  tileDarkHex: string;
  borderHex: string;
  pillarTintHex: string;
  sporeHex: string;
  hearthColor: string;
  innerColor: string;
  innerEmissive: string;
  beads: [string, string, string];
  cardGlow: string;
  costSunstones: number;
  costBerries: number;
}

export interface HintPackItem {
  id: string;
  name: string;
  count: number;
  costSunstones: number;
  badge?: string;
}

export const HINT_PACK_COST = 120;
export const HINT_PACK_COUNT = 3;

export const HINT_PACKS: HintPackItem[] = [
  { id: 'hint_1', name: 'Single Hint', count: 1, costSunstones: 45 },
  { id: 'hint_3', name: '3 Hints Bundle', count: 3, costSunstones: 120, badge: 'POPULAR' },
  { id: 'hint_5', name: '5 Hints Chest', count: 5, costSunstones: 180, badge: 'BEST VALUE' },
];

export const FOX_SKINS: FoxSkinItem[] = [
  {
    id: 'snow',
    name: 'Snow Lumi',
    rarity: 'CLASSIC',
    tagline: 'Crisp frost spark footsteps',
    spriteSrc: '/assets/skins/snow.png',
    sparkColor: '#bae6fd',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(148, 163, 184, 0.26), rgba(20, 26, 48, 0.94) 76%)',
    costSunstones: 0,
    costBerries: 0,
  },
  // ---------- Avg / Accessible Tier (RARE — Sunstones only) ----------
  {
    id: 'lantern',
    name: 'Lantern Keeper',
    rarity: 'RARE',
    tagline: 'Warm lantern glow footsteps',
    spriteSrc: '/assets/skins/lantern.png',
    sparkColor: '#fde047',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(250, 204, 21, 0.28), rgba(34, 26, 20, 0.94) 76%)',
    costSunstones: 100,
    costBerries: 0,
  },
  {
    id: 'nightcap',
    name: 'Sleepy Nightcap',
    rarity: 'RARE',
    tagline: 'Dreamy starlight dust trail',
    spriteSrc: '/assets/skins/nightcap.png',
    sparkColor: '#93c5fd',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(96, 165, 250, 0.3), rgba(20, 26, 52, 0.94) 76%)',
    costSunstones: 120,
    costBerries: 0,
  },
  {
    id: 'duckling',
    name: 'Rainy Duckling',
    rarity: 'RARE',
    tagline: 'Sunny splash droplet trail',
    spriteSrc: '/assets/skins/duckling.png',
    sparkColor: '#facc15',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(250, 204, 21, 0.32), rgba(34, 28, 18, 0.94) 76%)',
    costSunstones: 140,
    costBerries: 0,
  },
  {
    id: 'acorn',
    name: 'Forest Acorn',
    rarity: 'RARE',
    tagline: 'Emerald clover leaf sparks',
    spriteSrc: '/assets/skins/acorn.png',
    sparkColor: '#4ade80',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(74, 222, 128, 0.28), rgba(18, 32, 26, 0.94) 76%)',
    costSunstones: 160,
    costBerries: 0,
  },
  {
    id: 'bumblebee',
    name: 'Bumblebee Honey',
    rarity: 'RARE',
    tagline: 'Golden nectar sparkle trail',
    spriteSrc: '/assets/skins/bumblebee.png',
    sparkColor: '#fbbf24',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.32), rgba(36, 26, 16, 0.94) 76%)',
    costSunstones: 180,
    costBerries: 0,
  },
  {
    id: 'knit',
    name: 'Cozy Knit',
    rarity: 'RARE',
    tagline: 'Toasty autumn yarn sparks',
    spriteSrc: '/assets/skins/knit.png',
    sparkColor: '#fda4af',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(163, 230, 53, 0.24), rgba(24, 30, 26, 0.94) 76%)',
    costSunstones: 200,
    costBerries: 0,
  },
  // ---------- Mid-Premium Tier (EPIC — Sunstones + Starberries) ----------
  {
    id: 'strawberry',
    name: 'Strawberry Berry',
    rarity: 'EPIC',
    tagline: 'Sweet ruby berry sparkles',
    spriteSrc: '/assets/skins/strawberry.png',
    sparkColor: '#fb7185',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(251, 113, 133, 0.36), rgba(40, 18, 30, 0.94) 76%)',
    costSunstones: 150,
    costBerries: 2,
  },
  {
    id: 'biolume',
    name: 'Biolume Spore',
    rarity: 'EPIC',
    tagline: 'Glowing cavern spore trail',
    spriteSrc: '/assets/skins/biolume.png',
    sparkColor: '#2dd4bf',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(45, 212, 191, 0.36), rgba(14, 32, 36, 0.94) 76%)',
    costSunstones: 180,
    costBerries: 3,
  },
  {
    id: 'moonlight',
    name: 'Midnight Starry',
    rarity: 'EPIC',
    tagline: 'Celestial constellation dust',
    spriteSrc: '/assets/skins/moonlight.png',
    sparkColor: '#c084fc',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(139, 92, 246, 0.4), rgba(22, 18, 48, 0.94) 76%)',
    costSunstones: 220,
    costBerries: 3,
  },
  {
    id: 'aurora',
    name: 'Aurora Lights',
    rarity: 'EPIC',
    tagline: 'Iridescent prism shimmer',
    spriteSrc: '/assets/skins/aurora.png',
    sparkColor: '#a78bfa',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(192, 132, 252, 0.36), rgba(24, 22, 50, 0.94) 76%)',
    costSunstones: 240,
    costBerries: 4,
  },
  {
    id: 'shadow',
    name: 'Shadow Rogue',
    rarity: 'EPIC',
    tagline: 'Phantom violet mist trail',
    spriteSrc: '/assets/skins/shadow.png',
    sparkColor: '#a855f7',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(126, 34, 206, 0.38), rgba(18, 16, 36, 0.94) 76%)',
    costSunstones: 250,
    costBerries: 4,
  },
  {
    id: 'sakura',
    name: 'Sakura Blossom',
    rarity: 'EPIC',
    tagline: 'Floating cherry petal trail',
    spriteSrc: '/assets/skins/sakura.png',
    sparkColor: '#f9a8d4',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(244, 114, 182, 0.34), rgba(38, 20, 36, 0.94) 76%)',
    costSunstones: 260,
    costBerries: 4,
  },
  {
    id: 'patchwork',
    name: 'Patchwork Button',
    rarity: 'EPIC',
    tagline: 'Cozy stitched craft sparks',
    spriteSrc: '/assets/skins/patchwork.png',
    sparkColor: '#fbbf24',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.34), rgba(38, 24, 22, 0.94) 76%)',
    costSunstones: 230,
    costBerries: 2,
  },
  {
    id: 'coral',
    name: 'Coral Sea',
    rarity: 'EPIC',
    tagline: 'Shimmering ocean pearl trail',
    spriteSrc: '/assets/skins/coral.png',
    sparkColor: '#2dd4bf',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(45, 212, 191, 0.38), rgba(14, 34, 38, 0.94) 76%)',
    costSunstones: 280,
    costBerries: 4,
  },
  // ---------- Ultra-Premium Showstoppers (MYTHIC) ----------
  {
    id: 'runestone',
    name: 'Runestone Golem',
    rarity: 'MYTHIC',
    tagline: 'Ancient cyan rune embers',
    spriteSrc: '/assets/skins/runestone.png',
    sparkColor: '#38bdf8',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.42), rgba(14, 28, 44, 0.94) 76%)',
    costSunstones: 350,
    costBerries: 5,
  },
  {
    id: 'stained',
    name: 'Stained Glass',
    rarity: 'MYTHIC',
    tagline: 'Radiant prism jewel sparks',
    spriteSrc: '/assets/skins/stained.png',
    sparkColor: '#f472b6',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(236, 72, 153, 0.38), rgba(28, 20, 48, 0.94) 76%)',
    costSunstones: 380,
    costBerries: 6,
  },
  {
    id: 'phoenix',
    name: 'Solar Phoenix',
    rarity: 'MYTHIC',
    tagline: 'Blazing sunfire flame trail',
    spriteSrc: '/assets/skins/phoenix.png',
    sparkColor: '#fb923c',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(249, 115, 22, 0.44), rgba(42, 20, 14, 0.94) 76%)',
    costSunstones: 420,
    costBerries: 7,
  },
  {
    id: 'sunstone_king',
    name: 'Sunstone King',
    rarity: 'MYTHIC',
    tagline: 'Royal golden sunbeam aura',
    spriteSrc: '/assets/skins/sunstone_king.png',
    sparkColor: '#fde047',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(250, 204, 21, 0.44), rgba(42, 30, 14, 0.94) 76%)',
    costSunstones: 450,
    costBerries: 6,
  },
  {
    id: 'cosmic',
    name: 'Cosmic Nebula',
    rarity: 'MYTHIC',
    tagline: 'Galactic stardust vortex',
    spriteSrc: '/assets/skins/cosmic.png',
    sparkColor: '#e879f9',
    cardGlow: 'radial-gradient(circle at 50% 42%, rgba(217, 70, 239, 0.44), rgba(22, 14, 46, 0.94) 76%)',
    costSunstones: 500,
    costBerries: 8,
  },
];

export const CAVE_WORLDS: CaveWorldItem[] = [
  {
    id: 'amber',
    name: 'Twilight Cavern',
    rarity: 'CLASSIC',
    tagline: 'Warm sandstone tiles & golden hearth',
    bgHex: '#0f1430',
    tileLightHex: '#f6d89c',
    tileDarkHex: '#e6be78',
    borderHex: '#1c223d',
    pillarTintHex: '#ffffff',
    sporeHex: '#7dd3fc',
    hearthColor: '#ffaa44',
    innerColor: '#92400e',
    innerEmissive: '#b45309',
    beads: ['#fde047', '#fda4af', '#7dd3fc'],
    cardGlow: 'radial-gradient(circle at 50% 40%, rgba(245, 158, 11, 0.36), rgba(26, 22, 36, 0.94) 76%)',
    costSunstones: 0,
    costBerries: 0,
  },
  {
    id: 'sakura',
    name: 'Sakura Grotto',
    rarity: 'RARE',
    tagline: 'Moonlit stone & rose-blossom spores',
    bgHex: '#1c1230',
    tileLightHex: '#f5d0dc',
    tileDarkHex: '#dfb0c4',
    borderHex: '#2b1b3d',
    pillarTintHex: '#f5e6ef',
    sporeHex: '#f9a8d4',
    hearthColor: '#f472b6',
    innerColor: '#831843',
    innerEmissive: '#db2777',
    beads: ['#f9a8d4', '#fde68a', '#e879f9'],
    cardGlow: 'radial-gradient(circle at 50% 40%, rgba(244, 114, 182, 0.38), rgba(36, 18, 42, 0.94) 76%)',
    costSunstones: 180,
    costBerries: 0,
  },
  {
    id: 'glacier',
    name: 'Crystal Glacier',
    rarity: 'EPIC',
    tagline: 'Frost-blue tiles & aurora cyan mist',
    bgHex: '#0a1c33',
    tileLightHex: '#d4ecfa',
    tileDarkHex: '#a9d3ec',
    borderHex: '#142a46',
    pillarTintHex: '#dbeafe',
    sporeHex: '#38bdf8',
    hearthColor: '#38bdf8',
    innerColor: '#0c4a6e',
    innerEmissive: '#0284c7',
    beads: ['#7dd3fc', '#e0f2fe', '#c084fc'],
    cardGlow: 'radial-gradient(circle at 50% 40%, rgba(56, 189, 248, 0.4), rgba(12, 28, 48, 0.94) 76%)',
    costSunstones: 220,
    costBerries: 3,
  },
  {
    id: 'emerald',
    name: 'Emerald Moss',
    rarity: 'EPIC',
    tagline: 'Jade sanctuary & firefly glow',
    bgHex: '#0a201e',
    tileLightHex: '#d9ebd3',
    tileDarkHex: '#b4d2ac',
    borderHex: '#132c28',
    pillarTintHex: '#e2f2e5',
    sporeHex: '#34d399',
    hearthColor: '#34d399',
    innerColor: '#065f46',
    innerEmissive: '#059669',
    beads: ['#6ee7b7', '#fde047', '#7dd3fc'],
    cardGlow: 'radial-gradient(circle at 50% 40%, rgba(16, 185, 129, 0.4), rgba(12, 34, 30, 0.94) 76%)',
    costSunstones: 250,
    costBerries: 4,
  },
];

export function getFoxSkin(id: string): FoxSkinItem {
  return FOX_SKINS.find((s) => s.id === id) ?? FOX_SKINS[0];
}

export function getCaveWorld(id: string): CaveWorldItem {
  if (id === 'lavender') return CAVE_WORLDS[1];
  return CAVE_WORLDS.find((w) => w.id === id) ?? CAVE_WORLDS[0];
}

