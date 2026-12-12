import type { PlayerVariant, SkinAsset } from '../types/studio';
import {
  analyzeSkinDimensions,
  detectSkinVariantFromPixels,
  enforceOpaqueInnerSkinPixels,
} from './minecraftSkinUV';

interface SkinPalette {
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  eyes: string;
  shirt: string;
  shirtShade: string;
  shirtAccent: string;
  pants: string;
  pantsShade: string;
  shoes: string;
  hatAccent?: string;
  jacketTrim?: string;
  sleeveTrim?: string;
  outerHatStyle?: 'hair-tuft' | 'bandana' | 'visor' | 'hood' | 'crown';
}

function drawRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function fillBoxRegion(
  ctx: CanvasRenderingContext2D,
  u: number,
  v: number,
  w: number,
  h: number,
  d: number,
  base: string,
  shade: string
) {
  // Top & Bottom
  drawRect(ctx, u + d, v, w, d, base);
  drawRect(ctx, u + d + w, v, w, d, shade);
  // Sides & Front & Back
  drawRect(ctx, u, v + d, d, h, shade);
  drawRect(ctx, u + d, v + d, w, h, base);
  drawRect(ctx, u + d + w, v + d, d, h, shade);
  drawRect(ctx, u + d + w + d, v + d, w, h, base);
}

function addSubtlePixelNoise(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
) {
  let s = seed;
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = (s % 100) / 100;
      if (v < 0.14) {
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(px, py, 1, 1);
      } else if (v > 0.88) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}

/**
 * Generates an authentic pixel-accurate 64x64 Minecraft Java skin PNG data URL
 * including inner layers and outer overlay layers (Hat, Jacket, Sleeves, Pants).
 */
export function generateProceduralMinecraftSkin(
  palette: SkinPalette,
  variant: PlayerVariant,
  seed = 1
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  const armW = variant === 'slim' ? 3 : 4;

  // --- 1. HEAD INNER (0,0, 8x8x8) ---
  fillBoxRegion(ctx, 0, 0, 8, 8, 8, palette.skin, palette.skinShade);
  // Hair cap on top, back, and sides
  drawRect(ctx, 8, 0, 8, 8, palette.hair); // top
  drawRect(ctx, 24, 8, 8, 8, palette.hair); // back
  drawRect(ctx, 0, 8, 8, 3, palette.hair); // right side top
  drawRect(ctx, 0, 11, 4, 2, palette.hairShade);
  drawRect(ctx, 16, 8, 8, 3, palette.hair); // left side top
  drawRect(ctx, 20, 11, 4, 2, palette.hairShade);
  // Front hairline
  drawRect(ctx, 8, 8, 8, 2, palette.hair);
  drawRect(ctx, 8, 10, 1, 1, palette.hairShade);
  drawRect(ctx, 15, 10, 1, 1, palette.hairShade);
  // Eyes (front is x=8..15, y=8..15)
  drawRect(ctx, 9, 12, 1, 1, '#FFFFFF');
  drawRect(ctx, 10, 12, 1, 1, palette.eyes);
  drawRect(ctx, 13, 12, 1, 1, palette.eyes);
  drawRect(ctx, 14, 12, 1, 1, '#FFFFFF');
  // Nose & mouth subtle detail
  drawRect(ctx, 11, 13, 2, 1, palette.skinShade);
  drawRect(ctx, 10, 14, 4, 1, palette.hairShade);
  addSubtlePixelNoise(ctx, 8, 0, 8, 8, seed + 1);

  // --- 2. BODY INNER (16,16, 8x12x4) ---
  fillBoxRegion(ctx, 16, 16, 8, 12, 4, palette.shirt, palette.shirtShade);
  // Collar & tunic detail
  drawRect(ctx, 22, 20, 4, 1, palette.skin);
  drawRect(ctx, 23, 21, 2, 1, palette.skinShade);
  drawRect(ctx, 20, 29, 8, 2, palette.shirtAccent);
  // Belt line
  drawRect(ctx, 20, 31, 8, 1, '#262322');
  drawRect(ctx, 23, 31, 2, 1, '#D4A843');
  addSubtlePixelNoise(ctx, 16, 20, 24, 12, seed + 2);

  // --- 3. RIGHT ARM INNER (40,16, armW x 12 x 4) ---
  fillBoxRegion(ctx, 40, 16, armW, 12, 4, palette.skin, palette.skinShade);
  // Short sleeve shirt top 4px
  fillBoxRegion(ctx, 40, 16, armW, 4, 4, palette.shirt, palette.shirtShade);
  addSubtlePixelNoise(ctx, 40, 20, armW * 2 + 8, 12, seed + 3);

  // --- 4. LEFT ARM INNER (32,48, armW x 12 x 4) ---
  fillBoxRegion(ctx, 32, 48, armW, 12, 4, palette.skin, palette.skinShade);
  fillBoxRegion(ctx, 32, 48, armW, 4, 4, palette.shirt, palette.shirtShade);
  addSubtlePixelNoise(ctx, 32, 52, armW * 2 + 8, 12, seed + 4);

  // --- 5. RIGHT LEG INNER (0,16, 4x12x4) ---
  fillBoxRegion(ctx, 0, 16, 4, 12, 4, palette.pants, palette.pantsShade);
  // Shoes bottom 2px
  drawRect(ctx, 0, 30, 16, 2, palette.shoes);
  drawRect(ctx, 8, 16, 4, 4, palette.shoes); // sole
  addSubtlePixelNoise(ctx, 0, 20, 16, 10, seed + 5);

  // --- 6. LEFT LEG INNER (16,48, 4x12x4) ---
  fillBoxRegion(ctx, 16, 48, 4, 12, 4, palette.pants, palette.pantsShade);
  drawRect(ctx, 16, 62, 16, 2, palette.shoes);
  drawRect(ctx, 24, 48, 4, 4, palette.shoes);
  addSubtlePixelNoise(ctx, 16, 52, 16, 10, seed + 6);

  // =========================================================================
  // OUTER OVERLAY LAYERS (with genuine transparency!)
  // =========================================================================

  // --- 7. HAT / HEAD OUTER LAYER (32,0, 8x8x8) ---
  const hatAccent = palette.hatAccent ?? palette.hairShade;
  if (palette.outerHatStyle === 'visor') {
    // Sleek headband + front visor rim
    drawRect(ctx, 32, 10, 32, 2, hatAccent);
    drawRect(ctx, 41, 10, 6, 2, palette.shirtAccent);
  } else if (palette.outerHatStyle === 'crown') {
    drawRect(ctx, 32, 9, 32, 2, '#EAB308');
    drawRect(ctx, 41, 8, 2, 1, '#FDE047');
    drawRect(ctx, 45, 8, 2, 1, '#FDE047');
    drawRect(ctx, 43, 9, 2, 1, '#38BDF8');
  } else if (palette.outerHatStyle === 'bandana') {
    drawRect(ctx, 32, 9, 32, 2, hatAccent);
    drawRect(ctx, 58, 11, 2, 3, hatAccent);
  } else if (palette.outerHatStyle === 'hood') {
    drawRect(ctx, 40, 0, 8, 8, hatAccent); // top
    drawRect(ctx, 56, 8, 8, 8, hatAccent); // back
    drawRect(ctx, 32, 8, 8, 8, hatAccent); // right
    drawRect(ctx, 48, 8, 8, 8, hatAccent); // left
    drawRect(ctx, 40, 8, 8, 2, hatAccent); // front top rim
  } else {
    // Textured 3D hair tuft & fringe on outer hat layer
    drawRect(ctx, 40, 8, 8, 2, palette.hair);
    drawRect(ctx, 40, 10, 2, 2, palette.hairShade);
    drawRect(ctx, 46, 10, 2, 1, palette.hairShade);
    drawRect(ctx, 56, 8, 8, 5, palette.hairShade);
    drawRect(ctx, 32, 8, 6, 4, palette.hair);
    drawRect(ctx, 50, 8, 6, 4, palette.hair);
  }

  // --- 8. JACKET / BODY OUTER LAYER (16,32, 8x12x4) ---
  const jTrim = palette.jacketTrim ?? palette.shirtAccent;
  // Open jacket sides on front (front is x=20..27, y=36..47)
  drawRect(ctx, 20, 36, 2, 11, jTrim);
  drawRect(ctx, 26, 36, 2, 11, jTrim);
  // Jacket sides & back
  drawRect(ctx, 16, 36, 4, 11, jTrim);
  drawRect(ctx, 28, 36, 4, 11, jTrim);
  drawRect(ctx, 32, 36, 8, 11, jTrim);
  // Subtle shoulder lapels on top
  drawRect(ctx, 20, 32, 2, 4, jTrim);
  drawRect(ctx, 26, 32, 2, 4, jTrim);

  // --- 9. SLEEVES OUTER LAYER ---
  const sTrim = palette.sleeveTrim ?? jTrim;
  // Right Sleeve (40,32): cuffs & upper shoulder pads
  drawRect(ctx, 40, 36, armW * 2 + 8, 4, sTrim);
  drawRect(ctx, 40, 44, armW * 2 + 8, 2, palette.shirtShade);
  // Left Sleeve (48,48): cuffs & upper shoulder pads
  drawRect(ctx, 48, 52, armW * 2 + 8, 4, sTrim);
  drawRect(ctx, 48, 60, armW * 2 + 8, 2, palette.shirtShade);

  // --- 10. PANTS OUTER LAYER ---
  // Right Pants (0,32): knee pads & boot cuffs
  drawRect(ctx, 0, 41, 16, 2, palette.pantsShade);
  drawRect(ctx, 0, 45, 16, 3, palette.shoes);
  // Left Pants (0,48): knee pads & boot cuffs
  drawRect(ctx, 0, 57, 16, 2, palette.pantsShade);
  drawRect(ctx, 0, 61, 16, 3, palette.shoes);

  return canvas.toDataURL('image/png');
}

function drawMirroredRect(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number
) {
  ctx.save();
  ctx.translate(dx + sw, dy);
  ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  ctx.restore();
}

/**
 * Upgrades a legacy 64x32 Minecraft skin image onto a proper 64x64 (or scaled HD) canvas
 * following Mojang's exact `SkinTextureDownloader` face-by-face horizontal mirroring for
 * Left Leg (16,48) and Left Arm (32,48).
 */
export function upgradeLegacySkinTo64x64(img: HTMLImageElement): string {
  const scale = img.width / 64;
  const outW = 64 * scale;
  const outH = 64 * scale;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);

  const s = (n: number) => n * scale;

  // Mirror Right Leg (0,16) -> Left Leg (16,48) face-by-face (exact Mojang spec)
  drawMirroredRect(ctx, img, s(4), s(16), s(4), s(4), s(20), s(48)); // Top
  drawMirroredRect(ctx, img, s(8), s(16), s(4), s(4), s(24), s(48)); // Bottom
  drawMirroredRect(ctx, img, s(0), s(20), s(4), s(12), s(24), s(52)); // Outer -> Inner
  drawMirroredRect(ctx, img, s(4), s(20), s(4), s(12), s(20), s(52)); // Front
  drawMirroredRect(ctx, img, s(8), s(20), s(4), s(12), s(16), s(52)); // Inner -> Outer
  drawMirroredRect(ctx, img, s(12), s(20), s(4), s(12), s(28), s(52)); // Back

  // Mirror Right Arm (40,16) -> Left Arm (32,48) face-by-face (exact Mojang spec)
  drawMirroredRect(ctx, img, s(44), s(16), s(4), s(4), s(36), s(48)); // Top
  drawMirroredRect(ctx, img, s(48), s(16), s(4), s(4), s(40), s(48)); // Bottom
  drawMirroredRect(ctx, img, s(40), s(20), s(4), s(12), s(40), s(52)); // Outer -> Inner
  drawMirroredRect(ctx, img, s(44), s(20), s(4), s(12), s(36), s(52)); // Front
  drawMirroredRect(ctx, img, s(48), s(20), s(4), s(12), s(32), s(52)); // Inner -> Outer
  drawMirroredRect(ctx, img, s(52), s(20), s(4), s(12), s(44), s(52)); // Back

  // Enforce opaque inner base regions
  const imgData = ctx.getImageData(0, 0, outW, outH);
  enforceOpaqueInnerSkinPixels(imgData.data, outW, outH);
  ctx.putImageData(imgData, 0, 0);

  return canvas.toDataURL('image/png');
}

/**
 * Normalizes any uploaded official Minecraft skin PNG (64x64, legacy 64x32, or HD 128x128+):
 * 1. Auto-detects Classic (4px) vs Slim (3px) geometry.
 * 2. Upgrades legacy 64x32 skins with exact face mirroring.
 * 3. Runs Mojang's `setNoAlpha` on inner body UV regions to eliminate transparent gaps/holes
 *    while preserving all 6 outer overlay layers intact.
 */
export function normalizeUploadedMinecraftSkin(img: HTMLImageElement): {
  valid: boolean;
  reason?: string;
  dataUrl: string;
  variant: PlayerVariant;
  width: number;
  height: number;
  isLegacy64x32: boolean;
} {
  const check = analyzeSkinDimensions(img.width, img.height);
  if (!check.valid) {
    return {
      valid: false,
      reason: check.reason,
      dataUrl: '',
      variant: 'classic',
      width: img.width,
      height: img.height,
      isLegacy64x32: false,
    };
  }

  if (check.isLegacy64x32) {
    return {
      valid: true,
      dataUrl: upgradeLegacySkinTo64x64(img),
      variant: 'classic',
      width: img.width,
      height: img.width,
      isLegacy64x32: true,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);

  const imgData = ctx.getImageData(0, 0, img.width, img.height);
  // Detect Slim vs Classic BEFORE enforcing opaque inner pixels!
  const variant = detectSkinVariantFromPixels(imgData.data, img.width, img.height);
  // Enforce opaque inner body UV regions (eliminates hollow gaps on base body!)
  enforceOpaqueInnerSkinPixels(imgData.data, img.width, img.height);
  ctx.putImageData(imgData, 0, 0);

  return {
    valid: true,
    dataUrl: canvas.toDataURL('image/png'),
    variant,
    width: img.width,
    height: img.height,
    isLegacy64x32: false,
  };
}

let cachedBuiltInSkins: SkinAsset[] | null = null;

export function getBuiltInSkins(): SkinAsset[] {
  if (cachedBuiltInSkins) return cachedBuiltInSkins;

  const now = Date.now();
  cachedBuiltInSkins = [
    {
      id: 'builtin-skin-steve',
      name: 'Classic Steve',
      variant: 'classic',
      width: 64,
      height: 64,
      isLegacy64x32: false,
      builtIn: true,
      createdAt: now,
      dataUrl: generateProceduralMinecraftSkin(
        {
          skin: '#C69571',
          skinShade: '#AE7D5C',
          hair: '#3B2618',
          hairShade: '#2A1A10',
          eyes: '#4A3A8A',
          shirt: '#17A2B8',
          shirtShade: '#117A8B',
          shirtAccent: '#0E6675',
          pants: '#3949AB',
          pantsShade: '#283593',
          shoes: '#4E4E52',
          jacketTrim: '#148A9E',
          outerHatStyle: 'hair-tuft',
        },
        'classic',
        11
      ),
    },
    {
      id: 'builtin-skin-alex',
      name: 'Slim Alex',
      variant: 'slim',
      width: 64,
      height: 64,
      isLegacy64x32: false,
      builtIn: true,
      createdAt: now,
      dataUrl: generateProceduralMinecraftSkin(
        {
          skin: '#E4B896',
          skinShade: '#CE9F7D',
          hair: '#C96A2B',
          hairShade: '#A24E1D',
          eyes: '#388E3C',
          shirt: '#6BA344',
          shirtShade: '#518032',
          shirtAccent: '#82B85B',
          pants: '#5D4A3A',
          pantsShade: '#47382B',
          shoes: '#4A4A4F',
          jacketTrim: '#5A8D39',
          outerHatStyle: 'hair-tuft',
        },
        'slim',
        22
      ),
    },
    {
      id: 'builtin-skin-knight',
      name: 'Emerald Vanguard',
      variant: 'classic',
      width: 64,
      height: 64,
      isLegacy64x32: false,
      builtIn: true,
      createdAt: now,
      dataUrl: generateProceduralMinecraftSkin(
        {
          skin: '#D6A583',
          skinShade: '#BC8B6A',
          hair: '#22252A',
          hairShade: '#14161A',
          eyes: '#10B981',
          shirt: '#334155',
          shirtShade: '#1E293B',
          shirtAccent: '#10B981',
          pants: '#1E293B',
          pantsShade: '#0F172A',
          shoes: '#475569',
          hatAccent: '#059669',
          jacketTrim: '#047857',
          sleeveTrim: '#334155',
          outerHatStyle: 'visor',
        },
        'classic',
        33
      ),
    },
    {
      id: 'builtin-skin-royalty',
      name: 'Golden Sovereign',
      variant: 'classic',
      width: 64,
      height: 64,
      isLegacy64x32: false,
      builtIn: true,
      createdAt: now,
      dataUrl: generateProceduralMinecraftSkin(
        {
          skin: '#D9A785',
          skinShade: '#BE8D6B',
          hair: '#4A2E1B',
          hairShade: '#341F11',
          eyes: '#2563EB',
          shirt: '#991B1B',
          shirtShade: '#7F1D1D',
          shirtAccent: '#D97706',
          pants: '#1F2937',
          pantsShade: '#111827',
          shoes: '#374151',
          jacketTrim: '#B45309',
          outerHatStyle: 'crown',
        },
        'classic',
        44
      ),
    },
    {
      id: 'builtin-skin-end-scout',
      name: 'End Dimension Scout',
      variant: 'slim',
      width: 64,
      height: 64,
      isLegacy64x32: false,
      builtIn: true,
      createdAt: now,
      dataUrl: generateProceduralMinecraftSkin(
        {
          skin: '#C8A696',
          skinShade: '#AF8D7D',
          hair: '#1E1B2E',
          hairShade: '#12101D',
          eyes: '#C084FC',
          shirt: '#2E2640',
          shirtShade: '#1F192E',
          shirtAccent: '#9333EA',
          pants: '#1A1625',
          pantsShade: '#110E19',
          shoes: '#2D263E',
          hatAccent: '#251E36',
          jacketTrim: '#3B2F54',
          outerHatStyle: 'hood',
        },
        'slim',
        55
      ),
    },
    {
      id: 'builtin-skin-explorer',
      name: 'Crimson Adventurer',
      variant: 'classic',
      width: 64,
      height: 64,
      isLegacy64x32: false,
      builtIn: true,
      createdAt: now,
      dataUrl: generateProceduralMinecraftSkin(
        {
          skin: '#B57B56',
          skinShade: '#9B6442',
          hair: '#1C1917',
          hairShade: '#0C0A09',
          eyes: '#D97706',
          shirt: '#D97706',
          shirtShade: '#B45309',
          shirtAccent: '#F59E0B',
          pants: '#3F3F46',
          pantsShade: '#27272A',
          shoes: '#451A03',
          hatAccent: '#DC2626',
          jacketTrim: '#92400E',
          outerHatStyle: 'bandana',
        },
        'classic',
        66
      ),
    },
    ...POPULAR_YOUTUBER_SKINS.map((yt) => ({
      id: `builtin-yt-${yt.username.toLowerCase()}`,
      name: yt.label,
      variant: yt.variant,
      width: 64,
      height: 64,
      isLegacy64x32: false,
      builtIn: true,
      createdAt: now,
      dataUrl: `/api/mojang/player-skin-image?username=${encodeURIComponent(yt.username)}`,
    })),
  ];

  return cachedBuiltInSkins;
}

export interface PopularYouTuberSkinDef {
  username: string;
  label: string;
  tag: string;
  variant: PlayerVariant;
}

export const POPULAR_YOUTUBER_SKINS: readonly PopularYouTuberSkinDef[] = [
  { username: 'UltraOP', label: 'UltraOP', tag: 'Featured', variant: 'slim' },
  { username: 'SenpaiSpider', label: 'SenpaiSpider', tag: 'Indian SMP', variant: 'classic' },
  { username: 'PSD1', label: 'PSD1', tag: 'Indian SMP', variant: 'classic' },
  { username: 'GamerFleet', label: 'GamerFleet', tag: 'Indian SMP', variant: 'classic' },
  { username: 'YesSmartyPie', label: 'YesSmartyPie', tag: 'Indian SMP', variant: 'classic' },
  { username: 'NizGamer', label: 'NizGamer', tag: 'Indian SMP', variant: 'classic' },
  { username: 'Technoblade', label: 'Technoblade', tag: 'Legend', variant: 'classic' },
  { username: 'Dream', label: 'Dream', tag: 'SMP', variant: 'classic' },
  { username: 'ClownPierce', label: 'ClownPierce', tag: 'Lifesteal', variant: 'classic' },
  { username: 'FlameFrags', label: 'FlameFrags', tag: 'Unstable', variant: 'slim' },
  { username: 'Wemmbu', label: 'Wemmbu', tag: 'Unstable', variant: 'classic' },
  { username: 'ParrotX2', label: 'ParrotX2', tag: 'Unstable', variant: 'slim' },
  { username: 'Rekrap2', label: 'Rekrap2', tag: 'Lifesteal', variant: 'classic' },
  { username: 'SpokeIsHere', label: 'SpokeIsHere', tag: 'Lifesteal', variant: 'slim' },
  { username: 'MumboJumbo', label: 'MumboJumbo', tag: 'Hermitcraft', variant: 'classic' },
  { username: 'Grian', label: 'Grian', tag: 'Hermitcraft', variant: 'classic' },
  { username: 'DanTDM', label: 'DanTDM', tag: 'Classic YT', variant: 'classic' },
];

const skinHeadAvatarCache = new Map<string, string>();
const skinHeadAvatarLoading = new Set<string>();
const skinAvatarListeners = new Set<() => void>();

export function onSkinAvatarLoaded(listener: () => void): () => void {
  skinAvatarListeners.add(listener);
  return () => {
    skinAvatarListeners.delete(listener);
  };
}

/**
 * Extracts a crisp pixelated Minecraft 8x8 Player Head + Outer Hat overlay avatar
 * from any 64x64 or 64x32 skin URL/dataUrl so every skin is instantly recognizable in the library.
 */
export function getSkinHeadPreviewDataUrl(skinDataUrl: string): string | null {
  if (!skinDataUrl || typeof document === 'undefined') return null;
  const cached = skinHeadAvatarCache.get(skinDataUrl);
  if (cached) return cached;
  if (skinHeadAvatarLoading.has(skinDataUrl)) return null;

  skinHeadAvatarLoading.add(skinDataUrl);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const w = img.naturalWidth || 64;
      const h = img.naturalHeight || 64;
      const scale = w / 64;
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 48;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 48, 48);
      // Base face: (8, 8, 8, 8)
      ctx.drawImage(img, 8 * scale, 8 * scale, 8 * scale, 8 * scale, 4, 4, 40, 40);
      // Outer hat overlay: (40, 8, 8, 8) drawn slightly larger for authentic 3D hat pop!
      if (h >= 32 * scale) {
        ctx.drawImage(img, 40 * scale, 8 * scale, 8 * scale, 8 * scale, 2, 2, 44, 44);
      }
      skinHeadAvatarCache.set(skinDataUrl, c.toDataURL('image/png'));
      skinAvatarListeners.forEach((cb) => cb());
    } catch {
      // Ignore canvas taint
    } finally {
      skinHeadAvatarLoading.delete(skinDataUrl);
    }
  };
  img.onerror = () => {
    skinHeadAvatarLoading.delete(skinDataUrl);
  };
  img.src = skinDataUrl;
  return null;
}

