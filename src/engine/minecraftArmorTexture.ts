import * as THREE from 'three';
import type {
  ArmorMaterial,
  ArmorTrimMaterial,
  ArmorTrimPattern,
  PlayerVariant,
} from '../types/studio';
import {
  computeMinecraftBoxUVArray,
  MC_PIXEL,
  type BoxUVSpec,
} from './minecraftSkinUV';
import { buildSmoothBentLimbGeometry } from './minecraftBendGeometry';
import {
  OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS,
  OFFICIAL_MOJANG_TRIM_MATERIAL_URLS,
  OFFICIAL_MOJANG_TRIM_REF_PALETTE_URL,
} from './officialMojangAssets';

/**
 * Official Minecraft Java Edition 64x32 HumanoidArmorLayer UV Layout.
 * Exact Mojang texture box coordinates (64 wide x 32 tall):
 * - Layer 1: Helmet (0,0) 8x8x8, Body/Chestplate (16,16) 8x12x4, Arms/Pauldrons (40,16) 4x12x4, Boots (0,16) 4x12x4
 * - Layer 2: Leggings Waist (16,16) 8x12x4, Leggings Legs (0,16) 4x12x4
 */
export const ARMOR_UV_SPECS: Record<
  'helmet' | 'chestBody' | 'chestArm' | 'bootsLeg' | 'leggingsWaist' | 'leggingsLeg',
  BoxUVSpec
> = {
  helmet: { u: 0, v: 0, w: 8, h: 8, d: 8 },
  chestBody: { u: 16, v: 16, w: 8, h: 12, d: 4 },
  chestArm: { u: 40, v: 16, w: 4, h: 12, d: 4 },
  bootsLeg: { u: 0, v: 16, w: 4, h: 12, d: 4 },
  leggingsWaist: { u: 16, v: 16, w: 8, h: 12, d: 4 },
  leggingsLeg: { u: 0, v: 16, w: 4, h: 12, d: 4 },
};

/**
 * All 18 official Minecraft Java Edition 1.21.4 Armor Trim Patterns
 * (each paired with its verified Mojang Smithing Template icon URL).
 */
export const ARMOR_TRIM_PATTERNS: Array<{
  id: ArmorTrimPattern;
  label: string;
  iconUrl?: string;
}> = [
  { id: 'none', label: 'No Trim' },
  { id: 'silence', label: 'Silence', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.silence.icon },
  { id: 'ward', label: 'Ward', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.ward.icon },
  { id: 'vex', label: 'Vex', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.vex.icon },
  { id: 'tide', label: 'Tide', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.tide.icon },
  { id: 'spire', label: 'Spire', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.spire.icon },
  { id: 'coast', label: 'Coast', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.coast.icon },
  { id: 'rib', label: 'Rib', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.rib.icon },
  { id: 'snout', label: 'Snout', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.snout.icon },
  { id: 'eye', label: 'Eye', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.eye.icon },
  { id: 'dune', label: 'Dune', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.dune.icon },
  { id: 'sentry', label: 'Sentry', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.sentry.icon },
  { id: 'wild', label: 'Wild', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.wild.icon },
  { id: 'bolt', label: 'Bolt', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.bolt.icon },
  { id: 'flow', label: 'Flow', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.flow.icon },
  { id: 'host', label: 'Host', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.host.icon },
  { id: 'raiser', label: 'Raiser', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.raiser.icon },
  { id: 'shaper', label: 'Shaper', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.shaper.icon },
  { id: 'wayfinder', label: 'Wayfinder', iconUrl: OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS.wayfinder.icon },
];

/**
 * All 11 official Minecraft Java Edition 1.21.4 Armor Trim Material Palettes.
 */
export const ARMOR_TRIM_MATERIALS: Array<{
  id: ArmorTrimMaterial;
  label: string;
  main: string;
  light: string;
  dark: string;
  iconUrl: string;
}> = [
  { id: 'gold', label: 'Gold', main: '#DEB12D', light: '#FCE36B', dark: '#9C6D11', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.gold.icon },
  { id: 'diamond', label: 'Diamond', main: '#39DFD2', light: '#99FBF3', dark: '#158A82', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.diamond.icon },
  { id: 'emerald', label: 'Emerald', main: '#17C964', light: '#7AF5AE', dark: '#0B7A3B', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.emerald.icon },
  { id: 'amethyst', label: 'Amethyst', main: '#A855F7', light: '#DCA4FF', dark: '#6B21A8', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.amethyst.icon },
  { id: 'redstone', label: 'Redstone', main: '#DC2626', light: '#F87171', dark: '#881313', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.redstone.icon },
  { id: 'quartz', label: 'Quartz', main: '#EAE5DC', light: '#FFFFFF', dark: '#B3ABA0', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.quartz.icon },
  { id: 'lapis', label: 'Lapis', main: '#2563EB', light: '#60A5FA', dark: '#1E3A8A', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.lapis.icon },
  { id: 'netherite', label: 'Netherite', main: '#524952', light: '#736873', dark: '#2E272E', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.netherite.icon },
  { id: 'iron', label: 'Iron', main: '#ECECEC', light: '#FFFFFF', dark: '#8E939B', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.iron.icon },
  { id: 'copper', label: 'Copper', main: '#C46F4E', light: '#E89B79', dark: '#7E3E26', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.copper.icon },
  { id: 'resin', label: 'Resin', main: '#FC7812', light: '#FFAD42', dark: '#A83F07', iconUrl: OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.resin.icon },
];

// =============================================================================
// Official Mojang 1.21.4 Pixel-Accurate Armor Trim Loader & Palette Remapper
// =============================================================================

const trimImageCache = new Map<string, HTMLImageElement>();
const trimPendingUrls = new Set<string>();
const trimFetchQueue: string[] = [];
let activeTrimFetches = 0;
const MAX_CONCURRENT_TRIM_FETCHES = 6;
const trimLoadedListeners = new Set<() => void>();

export function onOfficialArmorTrimLoaded(cb: () => void): () => void {
  trimLoadedListeners.add(cb);
  return () => {
    trimLoadedListeners.delete(cb);
  };
}

function notifyTrimLoaded() {
  trimLoadedListeners.forEach((cb) => cb());
}

function pumpTrimQueue() {
  if (typeof Image === 'undefined') return;
  while (activeTrimFetches < MAX_CONCURRENT_TRIM_FETCHES && trimFetchQueue.length > 0) {
    const url = trimFetchQueue.shift()!;
    activeTrimFetches++;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      activeTrimFetches--;
      trimPendingUrls.delete(url);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        trimImageCache.set(url, img);
        notifyTrimLoaded();
      }
      pumpTrimQueue();
    };
    img.onerror = () => {
      activeTrimFetches--;
      trimPendingUrls.delete(url);
      pumpTrimQueue();
    };
    img.src = url;
  }
}

function getOrLoadTrimImage(url: string): HTMLImageElement | null {
  const existing = trimImageCache.get(url);
  if (existing) return existing;
  if (typeof Image === 'undefined') return null;
  if (!trimPendingUrls.has(url)) {
    trimPendingUrls.add(url);
    trimFetchQueue.push(url);
    pumpTrimQueue();
  }
  return null;
}

/**
 * Determines whether Minecraft uses the darker trim palette variant (when trim material matches
 * the armor material itself, e.g. Diamond trim on Diamond armor, Gold trim on Golden armor).
 */
export function shouldUseDarkerTrimPalette(
  armorMaterial: ArmorMaterial,
  trimMaterial: ArmorTrimMaterial
): boolean {
  if (armorMaterial === 'diamond' && trimMaterial === 'diamond') return true;
  if (armorMaterial === 'golden' && trimMaterial === 'gold') return true;
  if (armorMaterial === 'iron' && trimMaterial === 'iron') return true;
  if (armorMaterial === 'netherite' && trimMaterial === 'netherite') return true;
  return false;
}

/**
 * Pure, unit-testable Official Minecraft Java Edition Armor Trim Palette Remapper.
 * Maps every non-transparent pixel of Mojang's grayscale trim mask PNG against
 * `trim_palette.png` (8 reference grayscale stops) into the corresponding stop of
 * Mojang's official `<material>.png` (or `<material>_darker.png`) 8-pixel color palette!
 */
export function remapTrimMaskWithPalette(
  maskRgba: Uint8ClampedArray,
  refPaletteRgba: Uint8ClampedArray,
  targetPaletteRgba: Uint8ClampedArray
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(maskRgba.length);
  const stopCount = Math.min(
    Math.floor(refPaletteRgba.length / 4),
    Math.floor(targetPaletteRgba.length / 4)
  );
  if (stopCount <= 0) return out;

  // Build exact RGB -> palette stop lookup table + luminance fallback
  const refStops: Array<[number, number, number]> = [];
  const targetStops: Array<[number, number, number]> = [];
  for (let i = 0; i < stopCount; i++) {
    refStops.push([refPaletteRgba[i * 4], refPaletteRgba[i * 4 + 1], refPaletteRgba[i * 4 + 2]]);
    targetStops.push([
      targetPaletteRgba[i * 4],
      targetPaletteRgba[i * 4 + 1],
      targetPaletteRgba[i * 4 + 2],
    ]);
  }

  for (let i = 0; i < maskRgba.length; i += 4) {
    const a = maskRgba[i + 3];
    if (a < 16) continue;

    const r = maskRgba[i];
    const g = maskRgba[i + 1];
    const b = maskRgba[i + 2];

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let s = 0; s < stopCount; s++) {
      const dr = r - refStops[s][0];
      const dg = g - refStops[s][1];
      const db = b - refStops[s][2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = s;
        if (dist === 0) break;
      }
    }

    const [tr, tg, tb] = targetStops[bestIdx];
    out[i] = tr;
    out[i + 1] = tg;
    out[i + 2] = tb;
    out[i + 3] = a;
  }

  return out;
}

function readImageRgba(img: HTMLImageElement, width: number, height: number): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height).data;
}

/**
 * Composites the genuine official Mojang 1.21.4 Armor Trim PNG (`trims/entity/humanoid/<pattern>.png`
 * or `trims/entity/humanoid_leggings/<pattern>.png`) palette-swapped via Mojang's official
 * `trims/color_palettes/<material>.png` onto a 64x32 armor texture canvas!
 * Returns `true` if all official trim PNGs were loaded and composited, or `false` if still fetching.
 */
function compositeOfficialMojangTrim(
  ctx: CanvasRenderingContext2D,
  armorMaterial: ArmorMaterial,
  layer: 1 | 2,
  trimPattern: ArmorTrimPattern,
  trimMaterial: ArmorTrimMaterial
): boolean {
  if (!trimPattern || trimPattern === 'none') return true;
  const patEntry = OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS[trimPattern];
  const matEntry = OFFICIAL_MOJANG_TRIM_MATERIAL_URLS[trimMaterial] ?? OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.gold;
  if (!patEntry || !matEntry) return false;

  const maskUrl = layer === 1 ? patEntry.layer1 : patEntry.layer2;
  const useDarker = shouldUseDarkerTrimPalette(armorMaterial, trimMaterial) && Boolean(matEntry.darkerPalette);
  const targetPaletteUrl = useDarker ? matEntry.darkerPalette! : matEntry.palette;

  const maskImg = getOrLoadTrimImage(maskUrl);
  const refPalImg = getOrLoadTrimImage(OFFICIAL_MOJANG_TRIM_REF_PALETTE_URL);
  const targetPalImg = getOrLoadTrimImage(targetPaletteUrl);

  if (!maskImg || !refPalImg || !targetPalImg) {
    return false; // Async loader will trigger `onOfficialArmorTrimLoaded` once ready!
  }

  const maskRgba = readImageRgba(maskImg, 64, 32);
  const refW = Math.max(1, refPalImg.naturalWidth || 8);
  const targetW = Math.max(1, targetPalImg.naturalWidth || 8);
  const refRgba = readImageRgba(refPalImg, refW, 1);
  const targetRgba = readImageRgba(targetPalImg, targetW, 1);

  const coloredTrim = remapTrimMaskWithPalette(maskRgba, refRgba, targetRgba);

  // Alpha-composite exact official trim pixels onto the 64x32 armor canvas
  const baseData = ctx.getImageData(0, 0, 64, 32);
  const bd = baseData.data;
  for (let i = 0; i < bd.length; i += 4) {
    const ta = coloredTrim[i + 3];
    if (ta < 16) continue;
    // Official Minecraft trim renders directly over the armor surface pixels
    const alpha = ta / 255;
    const inv = 1 - alpha;
    bd[i] = Math.round(coloredTrim[i] * alpha + bd[i] * inv);
    bd[i + 1] = Math.round(coloredTrim[i + 1] * alpha + bd[i + 1] * inv);
    bd[i + 2] = Math.round(coloredTrim[i + 2] * alpha + bd[i + 2] * inv);
    bd[i + 3] = Math.max(bd[i + 3], ta);
  }
  ctx.putImageData(baseData, 0, 0);
  return true;
}

// =============================================================================
// Armor Base Texture Cache & Official 64x32 Sheet Compositor
// =============================================================================

interface ArmorPalette {
  base: string;
  light: string;
  highlight: string;
  dark: string;
  shadow: string;
  isChain?: boolean;
}

const ARMOR_PALETTES: Record<Exclude<ArmorMaterial, 'none' | 'custom'>, ArmorPalette> = {
  leather: { base: '#A06540', light: '#BA7B52', highlight: '#CF8F63', dark: '#7A4B2E', shadow: '#54321E' },
  chainmail: { base: '#9EA4AC', light: '#C4CAD1', highlight: '#E2E7EC', dark: '#636870', shadow: '#3E4248', isChain: true },
  iron: { base: '#D6DADE', light: '#ECEFF2', highlight: '#FFFFFF', dark: '#9DA3AB', shadow: '#6C727A' },
  golden: { base: '#F7CE3B', light: '#FCE476', highlight: '#FFF6B8', dark: '#C99616', shadow: '#8A6209' },
  diamond: { base: '#39DFD2', light: '#74F2E7', highlight: '#C2FCF7', dark: '#1EA69B', shadow: '#126D67' },
  netherite: { base: '#4A444A', light: '#645C64', highlight: '#827882', dark: '#332E33', shadow: '#211D21' },
  turtle: { base: '#3FA449', light: '#5CC466', highlight: '#85DF8E', dark: '#287330', shadow: '#1A4E20' },
};

const armorTexCache = new Map<string, THREE.CanvasTexture>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b)).toString(16).slice(1)}`;
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

function getPaletteForMaterial(material: ArmorMaterial, leatherColor?: string): ArmorPalette {
  if (material === 'leather' && leatherColor) {
    return {
      base: leatherColor,
      light: shadeHex(leatherColor, 1.18),
      highlight: shadeHex(leatherColor, 1.32),
      dark: shadeHex(leatherColor, 0.76),
      shadow: shadeHex(leatherColor, 0.54),
    };
  }
  if (material === 'none' || material === 'custom') {
    return ARMOR_PALETTES.iron;
  }
  return ARMOR_PALETTES[material] ?? ARMOR_PALETTES.diamond;
}

function fillFallbackPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: ArmorPalette,
  seedOffset = 0
) {
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      if (pal.isChain) {
        const ring = (px + py) % 2 === 0;
        if (!ring && px % 2 === 1 && py % 2 === 1) {
          ctx.clearRect(x + px, y + py, 1, 1);
          continue;
        }
        ctx.fillStyle = ring ? pal.light : pal.dark;
        ctx.fillRect(x + px, y + py, 1, 1);
        continue;
      }
      const hash = ((px * 37 + py * 17 + seedOffset) * 2654435761) >>> 28;
      let col = pal.base;
      if (py === 0 || px === 0) col = pal.light;
      if (py === h - 1 || px === w - 1) col = pal.dark;
      if (hash === 0 || hash === 5) col = pal.light;
      if (hash === 1 || hash === 9) col = pal.dark;
      ctx.fillStyle = col;
      ctx.fillRect(x + px, y + py, 1, 1);
    }
  }
}

/**
 * Generates or composites an authentic official Minecraft 64x32 Armor Layer 1 or Layer 2 CanvasTexture.
 * - Draws the EXACT official Mojang Java Edition 1.21.4 PNG pixel-for-pixel.
 * - Composites the EXACT official Mojang 1.21.4 Armor Trim PNG palette-remapped via Mojang's official
 *   8-stop color palette (`trim_palette.png` -> `<material>.png` / `<material>_darker.png`).
 */
export function getOfficialArmorLayerTexture(
  material: ArmorMaterial,
  layer: 1 | 2,
  leatherColor?: string,
  options?: {
    officialImg?: HTMLImageElement | null;
    trimPattern?: ArmorTrimPattern;
    trimMaterial?: ArmorTrimMaterial;
  }
): THREE.CanvasTexture {
  const officialImg = options?.officialImg ?? null;
  const trimPattern = options?.trimPattern ?? 'none';
  const trimMaterial = options?.trimMaterial ?? 'gold';

  // Check whether official trim assets are already cached so cache key invalidates automatically when loaded!
  let trimReadyTag = 'notrim';
  if (trimPattern !== 'none') {
    const patEntry = OFFICIAL_MOJANG_ARMOR_TRIM_PATTERN_URLS[trimPattern];
    const matEntry = OFFICIAL_MOJANG_TRIM_MATERIAL_URLS[trimMaterial] ?? OFFICIAL_MOJANG_TRIM_MATERIAL_URLS.gold;
    const maskUrl = layer === 1 ? patEntry?.layer1 : patEntry?.layer2;
    const useDarker = shouldUseDarkerTrimPalette(material, trimMaterial) && Boolean(matEntry?.darkerPalette);
    const palUrl = useDarker ? matEntry?.darkerPalette : matEntry?.palette;
    const isLoaded = Boolean(
      maskUrl &&
        palUrl &&
        trimImageCache.has(maskUrl) &&
        trimImageCache.has(OFFICIAL_MOJANG_TRIM_REF_PALETTE_URL) &&
        trimImageCache.has(palUrl)
    );
    trimReadyTag = `${trimPattern}:${trimMaterial}:${useDarker ? 'dark' : 'std'}:${isLoaded ? 'ready' : 'loading'}`;
  }

  const imgTag = officialImg ? `img:${officialImg.src.slice(-48)}` : 'fallback';
  const key = `${material}:L${layer}:${material === 'leather' ? leatherColor || '#A06540' : ''}:${trimReadyTag}:${imgTag}`;
  const cached = armorTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 64, 32);

  if (officialImg && officialImg.naturalWidth > 0 && officialImg.naturalHeight > 0) {
    // Draw the EXACT official Mojang Java Edition 64x32 armor PNG pixel-for-pixel!
    ctx.drawImage(officialImg, 0, 0, 64, 32);

    // Official Minecraft leather armor tinting multiplies grayscale/white leather pixels by dye color
    if (material === 'leather') {
      const [tr, tg, tb] = hexToRgb(leatherColor || '#A06540');
      const imgData = ctx.getImageData(0, 0, 64, 32);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 8) continue;
        d[i] = Math.round((d[i] * tr) / 255);
        d[i + 1] = Math.round((d[i + 1] * tg) / 255);
        d[i + 2] = Math.round((d[i + 2] * tb) / 255);
      }
      ctx.putImageData(imgData, 0, 0);
    }
  } else {
    // Brief fallback only while official PNG is still in flight (or in headless node tests)
    const pal = getPaletteForMaterial(material, leatherColor);
    if (layer === 1) {
      fillFallbackPanel(ctx, 8, 0, 8, 8, pal, 11);
      fillFallbackPanel(ctx, 0, 8, 8, 8, pal, 23);
      fillFallbackPanel(ctx, 16, 8, 8, 8, pal, 39);
      fillFallbackPanel(ctx, 24, 8, 8, 8, pal, 41);
      fillFallbackPanel(ctx, 8, 8, 8, 3, pal, 55);
      fillFallbackPanel(ctx, 20, 16, 8, 4, pal, 71);
      fillFallbackPanel(ctx, 16, 20, 24, 10, pal, 77);
      fillFallbackPanel(ctx, 44, 16, 4, 4, pal, 101);
      fillFallbackPanel(ctx, 40, 20, 16, 6, pal, 105);
      fillFallbackPanel(ctx, 0, 27, 16, 5, pal, 121);
      fillFallbackPanel(ctx, 8, 16, 4, 4, pal, 131);
    } else {
      fillFallbackPanel(ctx, 16, 28, 24, 4, pal, 141);
      fillFallbackPanel(ctx, 0, 20, 16, 8, pal, 151);
      fillFallbackPanel(ctx, 4, 16, 4, 4, pal, 161);
    }
  }

  // Official Mojang 1.21.4 Armor Trim overlay (pixel-accurate palette swap!)
  if (trimPattern !== 'none') {
    compositeOfficialMojangTrim(ctx, material, layer, trimPattern, trimMaterial);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  armorTexCache.set(key, tex);
  return tex;
}

/**
 * Helper to create a UV-mapped official Minecraft HumanoidArmorLayer box mesh
 * (used for Helmet, Chestplate Torso, Leggings Waist).
 */
export function makeOfficialArmorBox(
  w: number,
  h: number,
  d: number,
  uvSpec: BoxUVSpec,
  inflatePx: number,
  material: THREE.Material
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(
    (w + inflatePx * 2) * MC_PIXEL,
    (h + inflatePx * 2) * MC_PIXEL,
    (d + inflatePx * 2) * MC_PIXEL
  );
  const uvArr = computeMinecraftBoxUVArray(uvSpec, 64, 32);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a single, continuous, smoothly bending official Minecraft 64x32 limb armor mesh
 * (Chestplate arm sleeves, Leggings legs, or Boots) that bends flexibly right along with
 * the character's elbow/knee with ZERO cut seam and ZERO mid-limb caps!
 */
export function makeOfficialSmoothBentArmorMesh(options: {
  widthPx: number;
  heightPx: number;
  depthPx: number;
  uvSpec: BoxUVSpec;
  inflatePx: number;
  topOffsetPx: number;
  bendDeg: number;
  bendDirection: -1 | 1;
  mirrorX?: boolean;
  material: THREE.Material;
}): THREE.Mesh {
  const geo = buildSmoothBentLimbGeometry({
    widthPx: options.widthPx,
    heightPx: options.heightPx,
    depthPx: options.depthPx,
    inflatePx: options.inflatePx,
    topOffsetPx: options.topOffsetPx,
    bendDeg: options.bendDeg,
    bendDirection: options.bendDirection,
    uvSpec: options.uvSpec,
    texWidth: 64,
    texHeight: 32,
    mirrorX: options.mirrorX ?? false,
  });
  const mesh = new THREE.Mesh(geo, options.material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Returns the exact official Minecraft armor deformation inflate values in pixels
 * (Mojang HumanoidArmorLayer: Layer 1 outer = +1.0px, Layer 2 leggings = +0.5px).
 */
export function getOfficialArmorInflate(slot: 'helmet' | 'chestplate' | 'leggings' | 'boots'): number {
  if (slot === 'leggings') return 0.5;
  return 1.0;
}

/**
 * Utility to compute arm width for official armor pauldrons (Classic 4px vs Slim 3px)
 */
export function getArmorArmWidthPx(variant: PlayerVariant): number {
  return variant === 'slim' ? 3 : 4;
}
