import type { CatalogAssetDef } from './assetCatalog';
import { getOfficialBedTexturePath } from './destroyStageEngine';
import { getGunPreviewDataUrl } from './minecraftGunModels';
import { mojangTextureUrl } from './officialMojangAssets';

const iconDataUrlCache = new Map<string, string>();
const iconPendingKeys = new Set<string>();
const iconLoadedListeners = new Set<() => void>();

const loadedImgCache = new Map<string, HTMLImageElement>();
const loadingImgPromises = new Map<string, Promise<HTMLImageElement | null>>();

export function onOfficialIconLoaded(listener: () => void): () => void {
  iconLoadedListeners.add(listener);
  return () => {
    iconLoadedListeners.delete(listener);
  };
}

function notifyIconLoaded() {
  iconLoadedListeners.forEach((cb) => cb());
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  if (typeof document === 'undefined') return Promise.resolve(null);
  const existing = loadedImgCache.get(url);
  if (existing) return Promise.resolve(existing);
  const inflight = loadingImgPromises.get(url);
  if (inflight) return inflight;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgCache.set(url, img);
      loadingImgPromises.delete(url);
      resolve(img);
    };
    img.onerror = () => {
      loadingImgPromises.delete(url);
      resolve(null);
    };
    img.src = url;
  });
  loadingImgPromises.set(url, promise);
  return promise;
}

interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

interface IsoBoxSpec {
  /** Center X, Y on 48x48 canvas */
  cx: number;
  cy: number;
  /** Half-width in isometric projection along X/Z axes (standard full block = 17) */
  rx: number;
  rz: number;
  /** Vertical pixel height of side faces (standard full block = 19.5) */
  h: number;
  topImg: HTMLImageElement;
  leftImg: HTMLImageElement;
  rightImg: HTMLImageElement;
  topCrop?: CropRect;
  leftCrop?: CropRect;
  rightCrop?: CropRect;
  topTint?: string;
  alpha?: number;
}

/**
 * Helper to optionally tint a cropped grayscale Mojang texture (like grass_block_top or oak_leaves).
 */
function prepareTintedSource(
  img: HTMLImageElement,
  crop?: CropRect,
  tintHex?: string
): HTMLCanvasElement {
  const sx = crop?.sx ?? 0;
  const sy = crop?.sy ?? 0;
  const natW = img.naturalWidth || 16;
  const natH = img.naturalHeight || 16;
  const sw = crop?.sw ?? natW;
  // Auto-crop official Mojang vertical animated texture strips (e.g., 16x512 respawn_anchor_top, 16x64 command_block) to Frame 0!
  const sh = crop?.sh ?? (natH > natW ? natW : natH);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw));
  c.height = Math.max(1, Math.round(sh));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  if (tintHex) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'source-over';
  }
  return c;
}

/**
 * Draws an authentic Minecraft Creative Inventory 3D isometric box using real Mojang PNGs.
 * Standard 30° isometric projection: Top = 100%, Left = 82%, Right = 62% brightness.
 */
function drawIsoBox(ctx: CanvasRenderingContext2D, spec: IsoBoxSpec) {
  const { cx, cy, rx, rz, h } = spec;
  // Vertical rise for isometric diamond
  const dyX = rx * 0.5;
  const dyZ = rz * 0.5;

  const topSrc = prepareTintedSource(spec.topImg, spec.topCrop, spec.topTint);
  const leftSrc = prepareTintedSource(spec.leftImg, spec.leftCrop, spec.topTint && spec.leftImg === spec.topImg ? spec.topTint : undefined);
  const rightSrc = prepareTintedSource(spec.rightImg, spec.rightCrop, spec.topTint && spec.rightImg === spec.topImg ? spec.topTint : undefined);

  // Corner coordinates of top diamond:
  // Back vertex (top): (cx + (rx - rz)/2? Keep centered around (cx, cy)):
  // Let center of top diamond be (cx, cy - h/2)
  const topCy = cy - h * 0.5;
  // Mapping unit square (u in [0..1], v in [0..1]):
  // Top face: origin = back vertex (cx + (rz - rx)*0.5, topCy - (dyX + dyZ))
  //   u goes down-right (+rx, +dyX)
  //   v goes down-left (-rz, +dyZ)
  const ox = cx + (rz - rx) * 0.5;
  const oy = topCy - (dyX + dyZ);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (spec.alpha !== undefined) ctx.globalAlpha = spec.alpha;

  // 1. TOP FACE (100% brightness)
  ctx.save();
  ctx.setTransform(rx / topSrc.width, dyX / topSrc.width, -rz / topSrc.height, dyZ / topSrc.height, ox, oy);
  ctx.drawImage(topSrc, 0, 0);
  ctx.restore();

  // Left-most vertex of top diamond (u=0, v=1): (ox - rz, oy + dyZ)
  const lx = ox - rz;
  const ly = oy + dyZ;
  // Front-most vertex of top diamond (u=1, v=1): (ox + rx - rz, oy + dyX + dyZ)
  const fx = ox + rx - rz;
  const fy = oy + dyX + dyZ;

  // 2. LEFT FACE (82% brightness) — spans from (lx, ly) to (fx, fy) and down by h
  ctx.save();
  ctx.setTransform(rx / leftSrc.width, dyX / leftSrc.width, 0, h / leftSrc.height, lx, ly);
  ctx.drawImage(leftSrc, 0, 0);
  // Subtle Minecraft left-face shading (only over opaque pixels via source-atop on offscreen? Simple translucent fill clipped to quad!)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.fillRect(0, 0, leftSrc.width, leftSrc.height);
  ctx.restore();

  // 3. RIGHT FACE (62% brightness) — spans from (fx, fy) to right vertex (ox + rx, oy + dyX) and down by h
  ctx.save();
  ctx.setTransform(rz / rightSrc.width, -dyZ / rightSrc.width, 0, h / rightSrc.height, fx, fy);
  ctx.drawImage(rightSrc, 0, 0);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(0, 0, rightSrc.width, rightSrc.height);
  ctx.restore();

  ctx.restore();
}

interface BlockIconFacePaths {
  top: string;
  left: string;
  right: string;
  topTint?: string;
}

function resolveBlockFacePaths(
  blockKey: string,
  officialBlockTextures?: Record<string, string>
): BlockIconFacePaths {
  const get = (k: string) =>
    officialBlockTextures?.[k] ?? mojangTextureUrl(`block/${k}.png`);

  const map: Record<string, { top: string; left: string; right?: string; tint?: string }> = {
    grass_block: { top: 'grass_block_top', left: 'grass_block_side', tint: '#79C05A' },
    oak_leaves: { top: 'oak_leaves', left: 'oak_leaves', tint: '#59983B' },
    tnt: { top: 'tnt_top', left: 'tnt_side' },
    crafting_table: { top: 'crafting_table_top', left: 'crafting_table_front', right: 'crafting_table_side' },
    furnace: { top: 'furnace_top', left: 'furnace_front', right: 'furnace_side' },
    furnace_on: { top: 'furnace_top', left: 'furnace_front_on', right: 'furnace_side' },
    blast_furnace: { top: 'blast_furnace_top', left: 'blast_furnace_front_on', right: 'blast_furnace_side' },
    smoker: { top: 'smoker_top', left: 'smoker_front_on', right: 'smoker_side' },
    smithing_table: { top: 'smithing_table_top', left: 'smithing_table_front', right: 'smithing_table_side' },
    cartography_table: { top: 'cartography_table_top', left: 'cartography_table_side1', right: 'cartography_table_side1' },
    fletching_table: { top: 'fletching_table_top', left: 'fletching_table_front', right: 'fletching_table_side' },
    loom: { top: 'loom_top', left: 'loom_front', right: 'loom_side' },
    bookshelf: { top: 'oak_planks', left: 'bookshelf' },
    oak_log: { top: 'oak_log_top', left: 'oak_log' },
    spruce_log: { top: 'spruce_log_top', left: 'spruce_log' },
    birch_log: { top: 'birch_log_top', left: 'birch_log' },
    jungle_log: { top: 'jungle_log_top', left: 'jungle_log' },
    acacia_log: { top: 'acacia_log_top', left: 'acacia_log' },
    dark_oak_log: { top: 'dark_oak_log_top', left: 'dark_oak_log' },
    mangrove_log: { top: 'mangrove_log_top', left: 'mangrove_log' },
    cherry_log: { top: 'cherry_log_top', left: 'cherry_log' },
    bamboo_block: { top: 'bamboo_block_top', left: 'bamboo_block' },
    crimson_stem: { top: 'crimson_stem_top', left: 'crimson_stem' },
    warped_stem: { top: 'warped_stem_top', left: 'warped_stem' },
    cactus: { top: 'cactus_top', left: 'cactus_side' },
    cherry_leaves: { top: 'cherry_leaves', left: 'cherry_leaves' },
    sandstone: { top: 'sandstone_top', left: 'sandstone' },
    quartz_block: { top: 'quartz_block_top', left: 'quartz_block_side' },
    deepslate: { top: 'deepslate_top', left: 'deepslate' },
    snow_block: { top: 'snow', left: 'snow' },
    stone_slab: { top: 'stone_bricks', left: 'stone_bricks' },
    oak_stairs: { top: 'oak_planks', left: 'oak_planks' },
    oak_door: { top: 'oak_planks', left: 'oak_planks' },
    jukebox: { top: 'jukebox_top', left: 'jukebox_side' },
    piston: { top: 'piston_top', left: 'piston_side' },
    sticky_piston: { top: 'piston_top_sticky', left: 'piston_side' },
    observer: { top: 'observer_top', left: 'observer_front', right: 'observer_side' },
    dispenser: { top: 'furnace_top', left: 'dispenser_front', right: 'furnace_side' },
    dropper: { top: 'furnace_top', left: 'dropper_front', right: 'furnace_side' },
    target: { top: 'target_top', left: 'target_side' },
    command_block: { top: 'command_block_side', left: 'command_block_front', right: 'command_block_side' },
    lodestone: { top: 'lodestone_top', left: 'lodestone_side' },
    beehive: { top: 'beehive_end', left: 'beehive_front_honey', right: 'beehive_side' },
    bee_nest: { top: 'bee_nest_top', left: 'bee_nest_front_honey', right: 'bee_nest_side' },
    trial_spawner: { top: 'trial_spawner_top_active', left: 'trial_spawner_side_active' },
    vault: { top: 'vault_top', left: 'vault_front_on', right: 'vault_side_on' },
    respawn_anchor: { top: 'respawn_anchor_top', left: 'respawn_anchor_side4' },
    end_portal_frame: { top: 'end_portal_frame_top', left: 'end_portal_frame_side' },
    bone_block: { top: 'bone_block_top', left: 'bone_block_side' },
    honey_block: { top: 'honey_block_top', left: 'honey_block_side' },
    ochre_froglight: { top: 'ochre_froglight_top', left: 'ochre_froglight_side' },
    verdant_froglight: { top: 'verdant_froglight_top', left: 'verdant_froglight_side' },
    pearlescent_froglight: { top: 'pearlescent_froglight_top', left: 'pearlescent_froglight_side' },
    copper_bulb: { top: 'copper_bulb_lit', left: 'copper_bulb_lit' },
    redstone_lamp: { top: 'redstone_lamp_on', left: 'redstone_lamp_on' },
    ancient_debris: { top: 'ancient_debris_top', left: 'ancient_debris_side' },
    sculk_catalyst: { top: 'sculk_catalyst_top', left: 'sculk_catalyst_side' },
    enchanting_table: { top: 'enchanting_table_top', left: 'enchanting_table_side' },
    anvil: { top: 'anvil_top', left: 'anvil' },
    dragon_egg: { top: 'dragon_egg', left: 'dragon_egg' },
    carved_pumpkin: { top: 'pumpkin_top', left: 'carved_pumpkin', right: 'pumpkin_side' },
    jack_o_lantern: { top: 'pumpkin_top', left: 'jack_o_lantern', right: 'pumpkin_side' },
    pumpkin: { top: 'pumpkin_top', left: 'pumpkin_side', right: 'pumpkin_side' },
    melon: { top: 'melon_top', left: 'melon_side', right: 'melon_side' },
    barrel: { top: 'barrel_top', left: 'barrel_side', right: 'barrel_side' },
    hay_block: { top: 'hay_block_top', left: 'hay_block_side', right: 'hay_block_side' },
    crimson_nylium: { top: 'crimson_nylium', left: 'crimson_nylium_side' },
    warped_nylium: { top: 'warped_nylium', left: 'warped_nylium_side' },
    basalt: { top: 'basalt_top', left: 'basalt_side' },
    blackstone: { top: 'blackstone_top', left: 'blackstone' },
    podzol: { top: 'podzol_top', left: 'podzol_side' },
    mycelium: { top: 'mycelium_top', left: 'mycelium_side' },
    purpur_pillar: { top: 'purpur_pillar_top', left: 'purpur_pillar' },
  };

  const entry = map[blockKey];
  if (entry) {
    return {
      top: get(entry.top),
      left: get(entry.left),
      right: get(entry.right ?? entry.left),
      topTint: entry.tint,
    };
  }
  const single = get(blockKey);
  return { top: single, left: single, right: single };
}

async function generateOfficialAssetIcon(
  assetDef: CatalogAssetDef,
  officialBlockTextures?: Record<string, string>
): Promise<string | null> {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 48, 48);

  // 1. Official Mojang Shield front plate cropped directly from entity/shield_base_nopattern.png (64x64)
  if (assetDef.shapeType === 'shield') {
    const img = await loadImage(mojangTextureUrl('entity/shield_base_nopattern.png'));
    if (!img) return null;
    // Front shield plate sits at (1, 1, 12, 22) in 64x64 ShieldModel texture!
    const drawW = 22;
    const drawH = 40;
    ctx.drawImage(img, 1, 1, 12, 22, Math.round((48 - drawW) / 2), Math.round((48 - drawH) / 2), drawW, drawH);
    return c.toDataURL('image/png');
  }

  // 1b. Official Mojang Ender Dragon Head (cropped from 256x256 entity/enderdragon/dragon.png)
  if (assetDef.shapeType === 'head_dragon') {
    const img = await loadImage(mojangTextureUrl('entity/enderdragon/dragon.png'));
    if (!img) return null;
    // Cranium (16x16x16 at UV 112,30) + Snout (12x5x16 at UV 176,44)
    drawIsoBox(ctx, {
      cx: 27,
      cy: 22,
      rx: 12,
      rz: 12,
      h: 14,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 128, sy: 30, sw: 16, sh: 16 },
      leftCrop: { sx: 128, sy: 46, sw: 16, sh: 16 },
      rightCrop: { sx: 144, sy: 46, sw: 16, sh: 16 },
    });
    drawIsoBox(ctx, {
      cx: 15,
      cy: 29,
      rx: 8,
      rz: 9,
      h: 6.5,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 192, sy: 44, sw: 12, sh: 16 },
      leftCrop: { sx: 192, sy: 60, sw: 12, sh: 5 },
      rightCrop: { sx: 204, sy: 60, sw: 16, sh: 5 },
    });
    return c.toDataURL('image/png');
  }

  // 1c. Official Mojang Wearable Mob Heads (Creeper, Skeleton, Wither Skeleton, Zombie, Piglin)
  if (assetDef.shapeType === 'head_mob') {
    const texMap: Record<string, string> = {
      creeper_head: 'entity/creeper/creeper.png',
      skeleton_skull: 'entity/skeleton/skeleton.png',
      wither_skeleton_skull: 'entity/skeleton/wither_skeleton.png',
      zombie_head: 'entity/zombie/zombie.png',
      piglin_head: 'entity/piglin/piglin.png',
    };
    const rel = texMap[assetDef.id] ?? 'entity/creeper/creeper.png';
    const img = await loadImage(mojangTextureUrl(rel));
    if (!img) return null;
    const isPiglin = assetDef.id === 'piglin_head';
    drawIsoBox(ctx, {
      cx: 24,
      cy: 25,
      rx: isPiglin ? 16 : 15,
      rz: 15,
      h: 17,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: isPiglin ? { sx: 8, sy: 0, sw: 10, sh: 8 } : { sx: 8, sy: 0, sw: 8, sh: 8 },
      leftCrop: isPiglin ? { sx: 8, sy: 8, sw: 10, sh: 8 } : { sx: 8, sy: 8, sw: 8, sh: 8 },
      rightCrop: isPiglin ? { sx: 18, sy: 8, sw: 8, sh: 8 } : { sx: 16, sy: 8, sw: 8, sh: 8 },
    });
    return c.toDataURL('image/png');
  }

  // 2. Official Mojang Heavy Core (8x8x8 compact isometric block from block/heavy_core.png)
  if (assetDef.shapeType === 'block_heavy_core') {
    const img = await loadImage(officialBlockTextures?.heavy_core ?? mojangTextureUrl('block/heavy_core.png'));
    if (!img) return null;
    drawIsoBox(ctx, {
      cx: 24,
      cy: 26,
      rx: 13,
      rz: 13,
      h: 15,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 0, sy: 0, sw: 8, sh: 8 },
      leftCrop: { sx: 0, sy: 8, sw: 8, sh: 8 },
      rightCrop: { sx: 0, sy: 8, sw: 8, sh: 8 },
    });
    return c.toDataURL('image/png');
  }

  // 3. Official Mojang Beacon (3-layer isometric: obsidian base + cyan core + transparent glass shell!)
  if (assetDef.shapeType === 'block_beacon') {
    const [glassImg, obsImg, coreImg] = await Promise.all([
      loadImage(officialBlockTextures?.glass ?? mojangTextureUrl('block/glass.png')),
      loadImage(officialBlockTextures?.obsidian ?? mojangTextureUrl('block/obsidian.png')),
      loadImage(officialBlockTextures?.beacon ?? mojangTextureUrl('block/beacon.png')),
    ]);
    if (!glassImg || !obsImg || !coreImg) return null;
    // Obsidian base inside bottom
    drawIsoBox(ctx, {
      cx: 24,
      cy: 33,
      rx: 13.5,
      rz: 13.5,
      h: 4.5,
      topImg: obsImg,
      leftImg: obsImg,
      rightImg: obsImg,
      topCrop: { sx: 2, sy: 2, sw: 12, sh: 12 },
      leftCrop: { sx: 2, sy: 13, sw: 12, sh: 3 },
      rightCrop: { sx: 2, sy: 13, sw: 12, sh: 3 },
    });
    // Inner glowing Nether Star crystal core
    drawIsoBox(ctx, {
      cx: 24,
      cy: 24,
      rx: 11,
      rz: 11,
      h: 13.5,
      topImg: coreImg,
      leftImg: coreImg,
      rightImg: coreImg,
      topCrop: { sx: 3, sy: 3, sw: 10, sh: 10 },
      leftCrop: { sx: 3, sy: 2, sw: 10, sh: 11 },
      rightCrop: { sx: 3, sy: 2, sw: 10, sh: 11 },
    });
    // Outer glass cube
    drawIsoBox(ctx, {
      cx: 24,
      cy: 24,
      rx: 17,
      rz: 17,
      h: 19.5,
      topImg: glassImg,
      leftImg: glassImg,
      rightImg: glassImg,
      alpha: 0.9,
    });
    return c.toDataURL('image/png');
  }

  // 4. Official Mojang Chest / Ender Chest (from entity/chest/{normal,ender}.png 64x64!)
  if (assetDef.shapeType === 'block_chest') {
    const rel = assetDef.id === 'ender_chest' ? 'entity/chest/ender.png' : 'entity/chest/normal.png';
    const img = await loadImage(mojangTextureUrl(rel));
    if (!img) return null;
    // Base (14x10x14 at u=0,v=19) + Lid (14x5x14 at u=0,v=0)
    drawIsoBox(ctx, {
      cx: 24,
      cy: 29,
      rx: 15.5,
      rz: 15.5,
      h: 11.5,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 14, sy: 19, sw: 14, sh: 14 },
      leftCrop: { sx: 14, sy: 33, sw: 14, sh: 10 },
      rightCrop: { sx: 28, sy: 33, sw: 14, sh: 10 },
    });
    drawIsoBox(ctx, {
      cx: 24,
      cy: 19.5,
      rx: 15.5,
      rz: 15.5,
      h: 6.5,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 14, sy: 0, sw: 14, sh: 14 },
      leftCrop: { sx: 14, sy: 14, sw: 14, sh: 5 },
      rightCrop: { sx: 28, sy: 14, sw: 14, sh: 5 },
    });
    // Center latch
    drawIsoBox(ctx, {
      cx: 17,
      cy: 26,
      rx: 2.2,
      rz: 1.5,
      h: 5,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 1, sy: 1, sw: 2, sh: 1 },
      leftCrop: { sx: 1, sy: 1, sw: 2, sh: 4 },
      rightCrop: { sx: 3, sy: 1, sw: 1, sh: 4 },
    });
    return c.toDataURL('image/png');
  }

  // 5. Official Mojang 3D Beds (all 8 colors cropped straight from entity/bed/{color}.png 64x64!)
  if (assetDef.shapeType === 'block_bed') {
    const img = await loadImage(mojangTextureUrl(getOfficialBedTexturePath(assetDef.id)));
    if (!img) return null;
    // Head half (pillow + headboard) toward upper-left, Foot half (blanket) toward lower-right
    drawIsoBox(ctx, {
      cx: 18,
      cy: 23,
      rx: 11,
      rz: 11,
      h: 7.5,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 6, sy: 6, sw: 16, sh: 16 },
      leftCrop: { sx: 0, sy: 6, sw: 6, sh: 16 },
      rightCrop: { sx: 6, sy: 0, sw: 16, sh: 6 },
    });
    drawIsoBox(ctx, {
      cx: 29,
      cy: 28.5,
      rx: 11,
      rz: 11,
      h: 7.5,
      topImg: img,
      leftImg: img,
      rightImg: img,
      topCrop: { sx: 6, sy: 28, sw: 16, sh: 16 },
      leftCrop: { sx: 0, sy: 28, sw: 6, sh: 16 },
      rightCrop: { sx: 22, sy: 22, sw: 16, sh: 6 },
    });
    return c.toDataURL('image/png');
  }

  // 5b. Official Mojang Cross-Shaped Flowers, Saplings, Mushrooms & Plants (crisp 2D sprite in Creative Inventory!)
  if (assetDef.shapeType === 'block_cross') {
    const plantKey = assetDef.blockKey ?? assetDef.id;
    const img = await loadImage(
      officialBlockTextures?.[plantKey] ?? mojangTextureUrl(`block/${plantKey}.png`)
    );
    if (!img) return null;
    const tint =
      plantKey === 'fern' || plantKey === 'short_grass'
        ? '#79C05A'
        : plantKey === 'sugar_cane'
          ? '#8EB971'
          : undefined;
    const src = prepareTintedSource(img, undefined, tint);
    ctx.drawImage(src, 0, 0, src.width, src.height, 5, 5, 38, 38);
    return c.toDataURL('image/png');
  }

  // 6. Special Mojang 3D Block Silhouettes (Enchanting Table, Anvil, Dragon Egg, Slab, Stairs, Door)
  const blockKey = assetDef.blockKey ?? assetDef.id;
  const faces = resolveBlockFacePaths(blockKey, officialBlockTextures);
  const [topImg, leftImg, rightImg] = await Promise.all([
    loadImage(faces.top),
    loadImage(faces.left),
    loadImage(faces.right),
  ]);
  if (!topImg || !leftImg || !rightImg) return null;

  if (assetDef.shapeType === 'block_enchanting_table') {
    drawIsoBox(ctx, {
      cx: 24,
      cy: 27,
      rx: 17,
      rz: 17,
      h: 14.5,
      topImg,
      leftImg,
      rightImg,
      leftCrop: { sx: 0, sy: 4, sw: 16, sh: 12 },
      rightCrop: { sx: 0, sy: 4, sw: 16, sh: 12 },
    });
    return c.toDataURL('image/png');
  }

  if (assetDef.shapeType === 'block_anvil') {
    // Base + Stem + Top head
    drawIsoBox(ctx, {
      cx: 24,
      cy: 34,
      rx: 13.5,
      rz: 13.5,
      h: 5.5,
      topImg: leftImg,
      leftImg,
      rightImg,
    });
    drawIsoBox(ctx, {
      cx: 24,
      cy: 28,
      rx: 6.5,
      rz: 9.5,
      h: 7,
      topImg: leftImg,
      leftImg,
      rightImg,
    });
    drawIsoBox(ctx, {
      cx: 24,
      cy: 19,
      rx: 11.5,
      rz: 16.5,
      h: 8,
      topImg,
      leftImg,
      rightImg,
    });
    return c.toDataURL('image/png');
  }

  if (assetDef.shapeType === 'block_dragon_egg') {
    drawIsoBox(ctx, { cx: 24, cy: 33, rx: 12, rz: 12, h: 6, topImg, leftImg, rightImg });
    drawIsoBox(ctx, { cx: 24, cy: 26, rx: 14.5, rz: 14.5, h: 9, topImg, leftImg, rightImg });
    drawIsoBox(ctx, { cx: 24, cy: 18, rx: 11, rz: 11, h: 6, topImg, leftImg, rightImg });
    drawIsoBox(ctx, { cx: 24, cy: 12, rx: 7, rz: 7, h: 4.5, topImg, leftImg, rightImg });
    return c.toDataURL('image/png');
  }

  if (assetDef.shapeType === 'block_slab') {
    drawIsoBox(ctx, {
      cx: 24,
      cy: 29,
      rx: 17,
      rz: 17,
      h: 10,
      topImg,
      leftImg,
      rightImg,
      leftCrop: { sx: 0, sy: 8, sw: 16, sh: 8 },
      rightCrop: { sx: 0, sy: 8, sw: 16, sh: 8 },
    });
    return c.toDataURL('image/png');
  }

  if (assetDef.shapeType === 'block_stairs') {
    drawIsoBox(ctx, {
      cx: 24,
      cy: 29,
      rx: 17,
      rz: 17,
      h: 10,
      topImg,
      leftImg,
      rightImg,
      leftCrop: { sx: 0, sy: 8, sw: 16, sh: 8 },
      rightCrop: { sx: 0, sy: 8, sw: 16, sh: 8 },
    });
    drawIsoBox(ctx, {
      cx: 28,
      cy: 17.5,
      rx: 17,
      rz: 8.5,
      h: 10,
      topImg,
      leftImg,
      rightImg,
      leftCrop: { sx: 0, sy: 0, sw: 16, sh: 8 },
      rightCrop: { sx: 0, sy: 0, sw: 8, sh: 8 },
    });
    return c.toDataURL('image/png');
  }

  if (assetDef.shapeType === 'block_door') {
    drawIsoBox(ctx, {
      cx: 24,
      cy: 24,
      rx: 14,
      rz: 3.5,
      h: 26,
      topImg,
      leftImg,
      rightImg,
    });
    return c.toDataURL('image/png');
  }

  // Standard 16x16x16 Mojang 3D Isometric Cube!
  drawIsoBox(ctx, {
    cx: 24,
    cy: 24,
    rx: 17,
    rz: 17,
    h: 19.5,
    topImg,
    leftImg,
    rightImg,
    topTint: faces.topTint,
  });

  return c.toDataURL('image/png');
}

/**
 * Returns an authentic official Mojang icon URL for ANY CatalogAssetDef:
 * - Weapons/Tools/Items -> Official Mojang 1.21.4 item PNG (and real cropped Shield plate!)
 * - ALL Blocks/Beds/Chests/Heavy Core/Beacon -> Official 3D Isometric Minecraft Creative Inventory icon
 *   composited directly from real Mojang PNGs (notifies `onOfficialIconLoaded` when ready).
 */
export function getOfficialAssetIconUrl(
  assetDef: CatalogAssetDef,
  officialItemTextures?: Record<string, string>,
  officialBlockTextures?: Record<string, string>
): string | null {
  // 3D Voxel Guns -> instant crisp side-profile pixel preview
  if (assetDef.category === 'guns' || assetDef.shapeType === 'gun_3d') {
    return getGunPreviewDataUrl(assetDef.id);
  }

  // Non-block items (except Shield & 3D Mob/Dragon Heads which composite from entity PNGs)
  if (
    assetDef.category !== 'blocks' &&
    assetDef.shapeType !== 'shield' &&
    assetDef.shapeType !== 'head_dragon' &&
    assetDef.shapeType !== 'head_mob'
  ) {
    const itemKey = assetDef.officialItemTextureKey ?? assetDef.id;
    if (officialItemTextures?.[itemKey]) {
      return officialItemTextures[itemKey];
    }
    if (assetDef.shapeType === 'torch') {
      const torchKey = assetDef.id === 'soul_torch' ? 'soul_torch' : 'torch';
      return mojangTextureUrl(`block/${torchKey}.png`);
    }
    if (assetDef.shapeType === 'end_crystal') {
      return mojangTextureUrl('item/end_crystal.png');
    }
    return mojangTextureUrl(`item/${itemKey}.png`);
  }

  // 3D Isometric Block / Bed / Chest / Heavy Core / Beacon / Shield / Mob & Dragon Head icon
  const cacheKey = `iso_${assetDef.id}`;
  const cached = iconDataUrlCache.get(cacheKey);
  if (cached) return cached;

  if (typeof document !== 'undefined' && !iconPendingKeys.has(cacheKey)) {
    iconPendingKeys.add(cacheKey);
    generateOfficialAssetIcon(assetDef, officialBlockTextures)
      .then((dataUrl) => {
        if (dataUrl) {
          iconDataUrlCache.set(cacheKey, dataUrl);
          notifyIconLoaded();
        }
      })
      .finally(() => {
        iconPendingKeys.delete(cacheKey);
      });
  }

  // Clean instant fallback while isometric PNG composites (~20ms)
  if (
    assetDef.shapeType === 'block_bed' ||
    assetDef.shapeType === 'shield' ||
    assetDef.shapeType === 'head_dragon' ||
    assetDef.shapeType === 'head_mob'
  ) {
    return null;
  }
  const blockKey = assetDef.blockKey ?? assetDef.id;
  if (officialBlockTextures?.[blockKey]) return officialBlockTextures[blockKey];
  return null;
}
