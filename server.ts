import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WIKI_API = 'https://minecraft.wiki/api.php';
const WIKI_UA = 'UltraOPMinecraftModelStudio/2.0 (https://minecraft.wiki)';

interface CachedImage {
  buffer: Buffer;
  contentType: string;
}

const imageCache = new Map<string, CachedImage>();
const MAX_IMAGE_CACHE = 700;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB per proxied texture/skin

async function readBoundedImageBuffer(
  upstream: Response,
  maxBytes = MAX_IMAGE_BYTES
): Promise<Buffer | null> {
  const cl = Number(upstream.headers.get('content-length') || '0');
  if (Number.isFinite(cl) && cl > maxBytes) {
    return null;
  }
  const reader = upstream.body?.getReader();
  if (!reader) {
    const arrBuf = await upstream.arrayBuffer();
    return arrBuf.byteLength > maxBytes ? null : Buffer.from(arrBuf);
  }
  // Stream the body and abort as soon as the limit is exceeded (no content-length needed).
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

let cachedCoreSync: {
  ok: boolean;
  source: string;
  fetchedAt: number;
  itemTextures: Record<string, string>;
  blockTextures: Record<string, string>;
  resolvedCount: number;
} | null = null;

function toProxyUrl(rawUrl: string): string {
  return `/api/wiki/image?url=${encodeURIComponent(rawUrl)}`;
}

async function fetchWikiJson(params: Record<string, string>): Promise<Record<string, unknown>> {
  const qs = new URLSearchParams({ format: 'json', ...params });
  const res = await fetch(`${WIKI_API}?${qs.toString()}`, {
    headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    throw new Error(`Minecraft Wiki API returned HTTP ${res.status}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

/**
 * Curated official Minecraft Wiki (minecraft.wiki) texture mappings.
 * MediaWiki `redirects=1` resolves exact latest Java Edition textures cleanly.
 */
const CORE_WIKI_ITEMS: Record<string, string[]> = {
  wooden_sword: ['File:Wooden_Sword_JE2_BE2.png'],
  stone_sword: ['File:Stone_Sword_JE2_BE2.png'],
  iron_sword: ['File:Iron_Sword_JE2_BE2.png'],
  golden_sword: ['File:Golden_Sword_JE3_BE2.png'],
  diamond_sword: ['File:Diamond_Sword_JE3_BE3.png'],
  netherite_sword: ['File:Netherite_Sword_JE2_BE2.png'],
  wooden_axe: ['File:Wooden_Axe_JE2_BE2.png'],
  stone_axe: ['File:Stone_Axe_JE2_BE2.png'],
  iron_axe: ['File:Iron_Axe_JE5_BE2.png', 'File:Iron_Axe_JE2_BE2.png'],
  golden_axe: ['File:Golden_Axe_JE3_BE2.png'],
  diamond_axe: ['File:Diamond_Axe_JE3_BE3.png'],
  netherite_axe: ['File:Netherite_Axe_JE2_BE2.png'],
  wooden_pickaxe: ['File:Wooden_Pickaxe_JE2_BE2.png'],
  stone_pickaxe: ['File:Stone_Pickaxe_JE2_BE2.png'],
  iron_pickaxe: ['File:Iron_Pickaxe_JE3_BE2.png'],
  golden_pickaxe: ['File:Golden_Pickaxe_JE4_BE2.png'],
  diamond_pickaxe: ['File:Diamond_Pickaxe_JE3_BE3.png'],
  netherite_pickaxe: ['File:Netherite_Pickaxe_JE3.png'],
  wooden_shovel: ['File:Wooden_Shovel_JE2_BE2.png'],
  stone_shovel: ['File:Stone_Shovel_JE2_BE2.png'],
  iron_shovel: ['File:Iron_Shovel_JE3_BE2.png'],
  golden_shovel: ['File:Golden_Shovel_JE3_BE2.png'],
  diamond_shovel: ['File:Diamond_Shovel_JE3_BE3.png'],
  netherite_shovel: ['File:Netherite_Shovel_JE2_BE1.png'],
  wooden_hoe: ['File:Wooden_Hoe_JE2_BE2.png'],
  stone_hoe: ['File:Stone_Hoe_JE2_BE2.png'],
  iron_hoe: ['File:Iron_Hoe_JE2_BE2.png'],
  golden_hoe: ['File:Golden_Hoe_JE2_BE2.png'],
  diamond_hoe: ['File:Diamond_Hoe_JE3_BE3.png'],
  netherite_hoe: ['File:Netherite_Hoe_JE2_BE2.png'],
  bow: ['File:Bow_JE2_BE1.png'],
  crossbow_standby: ['File:Crossbow.png'],
  trident: ['File:Trident_(item).png'],
  mace: ['File:Mace_JE1_BE1.png'],
  arrow: ['File:Arrow_JE2_BE1.png'],
  spectral_arrow: ['File:Spectral_Arrow_JE2.png'],
  wind_charge: ['File:Wind_Charge_JE1_BE1.png'],
  fire_charge: ['File:Fire_Charge_JE2_BE2.png'],
  snowball: ['File:Snowball_JE3_BE3.png'],
  flint_and_steel: ['File:Flint_and_Steel_JE4_BE2.png'],
  shears: ['File:Shears_JE2_BE2.png'],
  brush: ['File:Brush_JE1_BE1.png'],
  compass: ['File:Compass_JE3_BE3.gif', 'File:Compass_JE2_BE2.png'],
  clock: ['File:Clock_JE3_BE3.png', 'File:Clock_JE2_BE2.png'],
  bucket: ['File:Bucket_JE2_BE2.png'],
  water_bucket: ['File:Water_Bucket_JE2_BE2.png'],
  lava_bucket: ['File:Lava_Bucket_JE2_BE2.png'],
  milk_bucket: ['File:Milk_Bucket_JE2_BE2.png'],
  lead: ['File:Lead_JE2_BE2.png'],
  name_tag: ['File:Name_Tag_JE2_BE2.png'],
  goat_horn: ['File:Goat_Horn_JE1_BE1.png'],
  totem_of_undying: ['File:Totem_of_Undying_JE2_BE2.png'],
  golden_apple: ['File:Golden_Apple_JE2_BE2.png'],
  ender_pearl: ['File:Ender_Pearl_JE3_BE2.png'],
  ender_eye: ['File:Eye_of_Ender_JE2_BE2.png'],
  potion: ['File:Water_Bottle_JE2_BE2.png'],
  experience_bottle: ['File:Bottle_o%27_Enchanting_JE2_BE2.png'],
  end_crystal: ['File:End_Crystal_JE2_BE2.png'],
  firework_rocket: ['File:Firework_Rocket_JE2_BE2.png'],
  nether_star: ['File:Nether_Star_JE2_BE2.png'],
  diamond: ['File:Diamond_JE3_BE3.png'],
  emerald: ['File:Emerald_JE3_BE3.png'],
  gold_ingot: ['File:Gold_Ingot_JE4_BE2.png'],
  iron_ingot: ['File:Iron_Ingot_JE3_BE2.png'],
  netherite_ingot: ['File:Netherite_Ingot_JE1_BE2.png'],
  blaze_rod: ['File:Blaze_Rod_JE1_BE1.png'],
  breeze_rod: ['File:Breeze_Rod_JE1_BE1.png'],
  enchanted_book: ['File:Enchanted_Book_JE2_BE2.png'],
  torch: ['File:Torch_(item)_JE2.png'],
  cooked_beef: ['File:Steak_JE4_BE3.png'],
  golden_carrot: ['File:Golden_Carrot_JE4_BE2.png'],
  fishing_rod: ['File:Fishing_Rod_JE2_BE2.png'],
  spyglass: ['File:Spyglass_JE2_BE1.png'],
};

const CORE_WIKI_BLOCKS: Record<string, string[]> = {
  grass_block_top: ['File:Grass_Block_(top_texture)_JE4_BE2.png'],
  grass_block_side: ['File:Grass_Block_(side_texture)_JE2_BE2.png'],
  dirt: ['File:Dirt_(texture)_JE2_BE2.png'],
  stone: ['File:Stone_(texture)_JE5_BE3.png'],
  cobblestone: ['File:Cobblestone_(texture)_JE5_BE3.png'],
  stone_bricks: ['File:Stone_Bricks_(texture)_JE3_BE2.png'],
  oak_planks: ['File:Oak_Planks_(texture)_JE6_BE3.png'],
  spruce_planks: ['File:Spruce_Planks_(texture)_JE4_BE2.png'],
  oak_log: ['File:Oak_Log_(texture)_JE4_BE2.png'],
  oak_log_top: ['File:Oak_Log_(top_texture)_JE3_BE2.png', 'File:Oak_Log_(top_texture)_JE2_BE1.png'],
  oak_leaves: ['File:Oak_Leaves_(texture)_JE4_BE3.png', 'File:Oak_Leaves_(texture)_JE3_BE2.png'],
  bricks: ['File:Bricks_(texture)_JE5_BE3.png'],
  sand: ['File:Sand_(texture)_JE5_BE3.png'],
  sandstone: ['File:Sandstone_(texture)_JE4_BE2.png'],
  sandstone_top: ['File:Sandstone_(top_texture)_JE4_BE2.png'],
  glass: ['File:Glass_(texture)_JE4_BE2.png'],
  deepslate: ['File:Deepslate_(texture)_JE3_BE2.png', 'File:Deepslate_(texture)_JE1.png'],
  snow: ['File:Snow_(texture)_JE2_BE2.png'],
  quartz_block_side: ['File:Block_of_Quartz_(side_texture)_JE2_BE2.png'],
  diamond_ore: ['File:Diamond_Ore_(texture)_JE5_BE5.png'],
  emerald_ore: ['File:Emerald_Ore_(texture)_JE4_BE3.png'],
  diamond_block: ['File:Block_of_Diamond_(texture)_JE5_BE3.png', 'File:Block_of_Diamond_(texture)_JE4_BE2.png'],
  gold_block: ['File:Block_of_Gold_(texture)_JE5_BE3.png', 'File:Block_of_Gold_(texture)_JE4_BE2.png'],
  iron_block: ['File:Block_of_Iron_(texture)_JE3_BE3.png'],
  emerald_block: ['File:Block_of_Emerald_(texture)_JE4_BE3.png'],
  obsidian: ['File:Obsidian_(texture)_JE3_BE2.png'],
  crying_obsidian: ['File:Crying_Obsidian_(texture)_JE1_BE1.png'],
  end_stone: ['File:End_Stone_(texture)_JE3_BE2.png'],
  white_wool: ['File:White_Wool_(texture)_JE2_BE2.png'],
  red_wool: ['File:Red_Wool_(texture)_JE3_BE3.png'],
  blue_wool: ['File:Blue_Wool_(texture)_JE3_BE3.png'],
  netherrack: ['File:Netherrack_(texture)_JE4_BE3.png', 'File:Netherrack_(texture)_JE2_BE1.png'],
  nether_bricks: ['File:Nether_Bricks_(texture)_JE3_BE4.png'],
  glowstone: ['File:Glowstone_(texture)_JE2_BE2.png'],
  crafting_table_top: ['File:Crafting_Table_(top_texture)_JE2_BE2.png'],
  crafting_table_front: ['File:Crafting_Table_(front_texture)_JE3_BE2.png', 'File:Crafting_Table_(front_texture)_JE1_BE1.png'],
  furnace_front: ['File:Furnace_(front_texture)_JE4_BE2.png', 'File:Furnace_(front_texture)_JE1_BE1.png'],
  furnace_side: ['File:Furnace_(side_texture)_JE2_BE2.png'],
  furnace_top: ['File:Furnace_(top_texture)_JE2_BE2.png'],
  bookshelf: ['File:Bookshelf_(texture)_JE2_BE2.png'],
  tnt_side: ['File:TNT_(side_texture)_JE3_BE2.png'],
  tnt_top: ['File:TNT_(top_texture)_JE2_BE2.png'],
  bedrock: ['File:Bedrock_(texture)_JE2_BE2.png'],
  destroy_stage_0: ['File:Destroy_stage_0.png'],
  destroy_stage_1: ['File:Destroy_stage_1.png'],
  destroy_stage_2: ['File:Destroy_stage_2.png'],
  destroy_stage_3: ['File:Destroy_stage_3.png'],
  destroy_stage_4: ['File:Destroy_stage_4.png'],
  destroy_stage_5: ['File:Destroy_stage_5.png'],
  destroy_stage_6: ['File:Destroy_stage_6.png'],
  destroy_stage_7: ['File:Destroy_stage_7.png'],
  destroy_stage_8: ['File:Destroy_stage_8.png'],
  destroy_stage_9: ['File:Destroy_stage_9.png'],
};

async function resolveWikiTitlesBatch(titles: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const CHUNK = 40;
  for (let i = 0; i < titles.length; i += CHUNK) {
    const slice = titles.slice(i, i + CHUNK);
    const data = await fetchWikiJson({
      action: 'query',
      redirects: '1',
      titles: slice.join('|'),
      prop: 'imageinfo',
      iiprop: 'url|size',
    });
    const query = data.query as {
      normalized?: Array<{ from: string; to: string }>;
      redirects?: Array<{ from: string; to: string }>;
      pages?: Record<
        string,
        {
          title: string;
          missing?: string;
          imageinfo?: Array<{ url: string; width: number; height: number }>;
        }
      >;
    } | undefined;
    if (!query?.pages) continue;

    // Build reverse redirect + normalization chain so original title keys map back cleanly
    const normMap = new Map<string, string>();
    for (const n of query.normalized ?? []) normMap.set(n.from, n.to);
    const redirMap = new Map<string, string>();
    for (const r of query.redirects ?? []) redirMap.set(r.from, r.to);

    const resolvedByFinalTitle = new Map<string, string>();
    for (const page of Object.values(query.pages)) {
      if (page.missing !== undefined) continue;
      const url = page.imageinfo?.[0]?.url;
      if (url && url.startsWith('https://minecraft.wiki/images/')) {
        resolvedByFinalTitle.set(page.title, url);
      }
    }

    for (const orig of slice) {
      let cur = normMap.get(orig) ?? orig.replace(/_/g, ' ');
      cur = redirMap.get(cur) ?? cur;
      const found = resolvedByFinalTitle.get(cur);
      if (found) result.set(orig, found);
    }
  }
  return result;
}

const MOJANG_CDN_LATEST = 'https://assets.mcasset.cloud/1.21.11/assets/minecraft/textures/';
const MOJANG_CDN_PRIMARY = 'https://assets.mcasset.cloud/1.21.4/assets/minecraft/textures/';
const MOJANG_CDN_FALLBACK = 'https://assets.mcasset.cloud/1.21.1/assets/minecraft/textures/';
const mojangCache = new Map<string, CachedImage>();
const MAX_MOJANG_CACHE = 1000;

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // Report-Only first: observe violations in the browser console before enforcing.
    res.setHeader(
      'Content-Security-Policy-Report-Only',
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"
    );
    next();
  });
  app.use(express.json({ limit: '2mb' }));

  // 0. Official Mojang Java Edition Texture Proxy (pixel-perfect vanilla 1.21.11/1.21.4/1.21.1 PNGs)
  app.get('/api/mojang/texture', async (req, res) => {
    const rawPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
    // Strict allowlist: lowercase alphanumeric, underscores, slashes, ending in .png, no traversal
    if (!/^[a-z0-9_]+(?:\/[a-z0-9_]+)*\.png$/.test(rawPath) || rawPath.length > 140) {
      res.status(400).json({ error: 'Invalid Mojang texture path' });
      return;
    }

    const cached = mojangCache.get(rawPath);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buffer);
      return;
    }

    const candidates = [
      `${MOJANG_CDN_LATEST}${rawPath}`,
      `${MOJANG_CDN_PRIMARY}${rawPath}`,
      `${MOJANG_CDN_FALLBACK}${rawPath}`,
    ];

    try {
      let buffer: Buffer | null = null;
      let contentType = 'image/png';
      for (const url of candidates) {
        const upstream = await fetch(url, {
          headers: { 'User-Agent': WIKI_UA },
          redirect: 'error',
          signal: AbortSignal.timeout(7000),
        });
        if (upstream.ok) {
          const ct = upstream.headers.get('content-type') || 'image/png';
          if (ct.startsWith('image/')) {
            const bounded = await readBoundedImageBuffer(upstream);
            if (bounded) {
              contentType = ct;
              buffer = bounded;
              break;
            }
          }
        }
      }
      if (!buffer) {
        res.status(404).json({ error: `Official texture not found: ${rawPath}` });
        return;
      }
      if (mojangCache.size >= MAX_MOJANG_CACHE) {
        const firstKey = mojangCache.keys().next().value;
        if (firstKey) mojangCache.delete(firstKey);
      }
      mojangCache.set(rawPath, { buffer, contentType });
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Mojang texture proxy error',
      });
    }
  });

  // 0b. Official Mojang Player Skin Lookup & Cached PNG Proxy (for YouTuber skins & username import)
  interface CachedPlayerSkin {
    username: string;
    uuid: string;
    variant: 'classic' | 'slim';
    buffer: Buffer;
    contentType: string;
    fetchedAt: number;
  }
  const playerSkinCache = new Map<string, CachedPlayerSkin>();
  const MAX_PLAYER_SKIN_CACHE = 180;

  async function resolveOfficialMojangPlayerSkin(rawUsername: string): Promise<CachedPlayerSkin | null> {
    const clean = rawUsername.trim();
    if (!/^[a-zA-Z0-9_]{2,16}$/.test(clean)) return null;
    const key = clean.toLowerCase();
    const cached = playerSkinCache.get(key);
    if (cached && Date.now() - cached.fetchedAt < 1000 * 60 * 60 * 12) {
      return cached;
    }

    const profRes = await fetch(
      `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(clean)}`,
      { headers: { 'User-Agent': WIKI_UA }, signal: AbortSignal.timeout(6000) }
    );
    if (!profRes.ok) return null;
    const prof = (await profRes.json()) as { id?: string; name?: string };
    if (!prof.id || !/^[a-f0-9]{32}$/i.test(prof.id)) return null;

    const sessRes = await fetch(
      `https://sessionserver.mojang.com/session/minecraft/profile/${prof.id}`,
      { headers: { 'User-Agent': WIKI_UA }, signal: AbortSignal.timeout(6000) }
    );
    if (!sessRes.ok) return null;
    const sess = (await sessRes.json()) as {
      properties?: Array<{ name: string; value: string }>;
    };
    const texProp = sess.properties?.find((p) => p.name === 'textures');
    if (!texProp?.value) return null;

    const decoded = JSON.parse(Buffer.from(texProp.value, 'base64').toString('utf8')) as {
      textures?: { SKIN?: { url?: string; metadata?: { model?: string } } };
    };
    const rawSkinUrl = decoded.textures?.SKIN?.url;
    if (!rawSkinUrl) return null;

    let skinParsed: URL;
    try {
      skinParsed = new URL(rawSkinUrl);
    } catch {
      return null;
    }
    if (
      (skinParsed.protocol !== 'https:' && skinParsed.protocol !== 'http:') ||
      skinParsed.hostname !== 'textures.minecraft.net'
    ) {
      return null;
    }

    const imgRes = await fetch(skinParsed.toString(), {
      headers: { 'User-Agent': WIKI_UA },
      redirect: 'error',
      signal: AbortSignal.timeout(7000),
    });
    if (!imgRes.ok) return null;
    const contentType = imgRes.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/')) return null;

    const buffer = await readBoundedImageBuffer(imgRes);
    if (!buffer) return null;
    const variant: 'classic' | 'slim' =
      decoded.textures?.SKIN?.metadata?.model === 'slim' ? 'slim' : 'classic';
    const record: CachedPlayerSkin = {
      username: prof.name || clean,
      uuid: prof.id,
      variant,
      buffer,
      contentType,
      fetchedAt: Date.now(),
    };

    if (playerSkinCache.size >= MAX_PLAYER_SKIN_CACHE) {
      const firstKey = playerSkinCache.keys().next().value;
      if (firstKey) playerSkinCache.delete(firstKey);
    }
    playerSkinCache.set(key, record);
    return record;
  }

  app.get('/api/mojang/player-skin', async (req, res) => {
    const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    if (!/^[a-zA-Z0-9_]{2,16}$/.test(username)) {
      res.status(400).json({ ok: false, error: 'Invalid Minecraft username (2-16 letters, numbers, or _)' });
      return;
    }
    try {
      const record = await resolveOfficialMojangPlayerSkin(username);
      if (!record) {
        res.status(404).json({ ok: false, error: `Minecraft player "${username}" not found` });
        return;
      }
      res.json({
        ok: true,
        username: record.username,
        uuid: record.uuid,
        variant: record.variant,
        skinUrl: `/api/mojang/player-skin-image?username=${encodeURIComponent(record.username)}`,
        dataUrl: `data:${record.contentType};base64,${record.buffer.toString('base64')}`,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Mojang skin lookup failed',
      });
    }
  });

  app.get('/api/mojang/player-skin-image', async (req, res) => {
    const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    if (!/^[a-zA-Z0-9_]{2,16}$/.test(username)) {
      res.status(400).json({ error: 'Invalid Minecraft username' });
      return;
    }
    try {
      const record = await resolveOfficialMojangPlayerSkin(username);
      if (!record) {
        res.status(404).json({ error: `Skin not found for "${username}"` });
        return;
      }
      res.setHeader('Content-Type', record.contentType);
      res.setHeader('X-Minecraft-Skin-Model', record.variant);
      res.setHeader('Cache-Control', 'public, max-age=43200');
      res.send(record.buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Mojang skin image proxy error',
      });
    }
  });

  // 1. Strict allowlisted PNG image proxy for official https://minecraft.wiki/images/*
  app.get('/api/wiki/image', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid image URL' });
      return;
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'minecraft.wiki' ||
      !parsed.pathname.startsWith('/images/')
    ) {
      res.status(403).json({ error: 'Only official minecraft.wiki/images/ URLs are allowed' });
      return;
    }

    const cacheKey = parsed.toString();
    const cached = imageCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buffer);
      return;
    }

    try {
      const upstream = await fetch(cacheKey, {
        headers: { 'User-Agent': WIKI_UA },
        redirect: 'error',
        signal: AbortSignal.timeout(9000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Failed to load wiki texture' });
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) {
        res.status(415).json({ error: 'Upstream resource is not an image' });
        return;
      }
      const buffer = await readBoundedImageBuffer(upstream);
      if (!buffer) {
        res.status(413).json({ error: 'Upstream image exceeds maximum allowed size' });
        return;
      }
      if (imageCache.size >= MAX_IMAGE_CACHE) {
        const firstKey = imageCache.keys().next().value;
        if (firstKey) imageCache.delete(firstKey);
      }
      imageCache.set(cacheKey, { buffer, contentType });
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Wiki texture proxy error',
      });
    }
  });

  // 2. Sync Core Official Minecraft Wiki Textures (one-click sync for swords, tools, items, blocks)
  app.get('/api/wiki/sync-core', async (_req, res) => {
    try {
      if (cachedCoreSync && Date.now() - cachedCoreSync.fetchedAt < 1000 * 60 * 30) {
        res.json(cachedCoreSync);
        return;
      }

      const allTitles = [
        ...Object.values(CORE_WIKI_ITEMS).flat(),
        ...Object.values(CORE_WIKI_BLOCKS).flat(),
      ];
      const resolved = await resolveWikiTitlesBatch(allTitles);

      const itemTextures: Record<string, string> = {};
      for (const [key, candidates] of Object.entries(CORE_WIKI_ITEMS)) {
        for (const c of candidates) {
          const url = resolved.get(c);
          if (url) {
            itemTextures[key] = toProxyUrl(url);
            break;
          }
        }
      }

      const blockTextures: Record<string, string> = {};
      for (const [key, candidates] of Object.entries(CORE_WIKI_BLOCKS)) {
        for (const c of candidates) {
          const url = resolved.get(c);
          if (url) {
            blockTextures[key] = toProxyUrl(url);
            break;
          }
        }
      }

      const resolvedCount =
        Object.keys(itemTextures).length + Object.keys(blockTextures).length;

      cachedCoreSync = {
        ok: true,
        source: 'https://minecraft.wiki',
        fetchedAt: Date.now(),
        itemTextures,
        blockTextures,
        resolvedCount,
      };
      res.json(cachedCoreSync);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Could not reach minecraft.wiki',
      });
    }
  });

  // 3. Live Official Minecraft Wiki Search (A-to-Z Blocks, Items, Weapons, Enchantments, Mobs)
  app.get('/api/wiki/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const kind = typeof req.query.kind === 'string' ? req.query.kind : 'all';
    if (!rawQ || rawQ.length > 80) {
      res.json({ query: rawQ, textures: [], articles: [] });
      return;
    }

    try {
      const textureQuery =
        kind === 'block'
          ? `${rawQ} texture`
          : kind === 'item'
            ? `${rawQ} JE`
            : rawQ;

      const [fileSearch, articleSearch] = await Promise.all([
        fetchWikiJson({
          action: 'query',
          list: 'search',
          srsearch: textureQuery,
          srnamespace: '6',
          srlimit: '18',
        }),
        fetchWikiJson({
          action: 'query',
          list: 'search',
          srsearch: rawQ,
          srnamespace: '0',
          srlimit: '6',
        }),
      ]);

      const fileHits =
        ((fileSearch.query as { search?: Array<{ title: string }> })?.search ?? [])
          .map((h) => h.title)
          .filter((t) => /\.png$/i.test(t) && !/recreation|SDGP|Dungeons|Legends|Earth/i.test(t))
          .slice(0, 14);

      const textures: Array<{
        title: string;
        cleanName: string;
        textureKey: string;
        width: number;
        height: number;
        proxyUrl: string;
        wikiPageUrl: string;
      }> = [];

      if (fileHits.length > 0) {
        const infoRes = await fetchWikiJson({
          action: 'query',
          redirects: '1',
          titles: fileHits.join('|'),
          prop: 'imageinfo',
          iiprop: 'url|size',
        });
        const pages = (infoRes.query as {
          pages?: Record<
            string,
            {
              title: string;
              missing?: string;
              imageinfo?: Array<{
                url: string;
                width: number;
                height: number;
                descriptionurl?: string;
              }>;
            }
          >;
        })?.pages;

        if (pages) {
          for (const p of Object.values(pages)) {
            if (p.missing !== undefined) continue;
            const ii = p.imageinfo?.[0];
            if (!ii?.url || !ii.url.startsWith('https://minecraft.wiki/images/')) continue;
            const cleanName = p.title
              .replace(/^File:/i, '')
              .replace(/\.png$/i, '')
              .replace(/\s*\([^)]*\)/g, '')
              .replace(/\s+(JE\d+|BE\d+)/gi, '')
              .trim();
            const textureKey = cleanName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '_')
              .replace(/^_|_$/g, '');
            textures.push({
              title: p.title,
              cleanName: cleanName || p.title,
              textureKey: textureKey || 'wiki_asset',
              width: ii.width,
              height: ii.height,
              proxyUrl: toProxyUrl(ii.url),
              wikiPageUrl:
                ii.descriptionurl ||
                `https://minecraft.wiki/w/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
            });
          }
        }
      }

      const articles = (
        (articleSearch.query as { search?: Array<{ title: string; snippet: string }> })?.search ??
        []
      ).map((a) => ({
        title: a.title,
        snippet: a.snippet.replace(/<[^>]+>/g, ''),
        url: `https://minecraft.wiki/w/${encodeURIComponent(a.title.replace(/ /g, '_'))}`,
      }));

      res.json({ query: rawQ, textures, articles });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Minecraft Wiki search failed',
        textures: [],
        articles: [],
      });
    }
  });

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Mount Vite dev middleware in dev, or serve static dist/ in prod
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  function resolveServerPort(): number {
    const argv = process.argv.slice(2);
    for (let i = 0; i < argv.length; i++) {
      const arg = argv[i];
      if (arg === '--port' && argv[i + 1]) {
        const parsed = Number(argv[i + 1]);
        if (Number.isInteger(parsed) && parsed > 0) return parsed;
      } else if (arg.startsWith('--port=')) {
        const parsed = Number(arg.slice('--port='.length));
        if (Number.isInteger(parsed) && parsed > 0) return parsed;
      }
    }
    if (process.env.NODE_ENV === 'production') {
      const envPort = Number(process.env.PORT);
      if (Number.isInteger(envPort) && envPort > 0) return envPort;
    }
    const defaultPort = Number(process.env.DEFAULT_APP_PORT);
    if (Number.isInteger(defaultPort) && defaultPort > 0) return defaultPort;
    return 3000;
  }

  function resolveServerHost(): string {
    const argv = process.argv.slice(2);
    for (let i = 0; i < argv.length; i++) {
      const arg = argv[i];
      if (arg === '--host' && argv[i + 1]) return argv[i + 1];
      if (arg.startsWith('--host=')) return arg.slice('--host='.length);
    }
    return '0.0.0.0';
  }

  const PORT = resolveServerPort();
  const HOST = resolveServerHost();
  app.listen(PORT, HOST, () => {
    console.log(`UltraOP Minecraft Model Studio server running on http://${HOST}:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start UltraOP Minecraft Model Studio server:', err);
  process.exit(1);
});
