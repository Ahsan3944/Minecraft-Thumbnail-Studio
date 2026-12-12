import * as THREE from 'three';

export interface ExtrudedSpriteGeometryData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  opaquePixelCount: number;
  sideFaceCount: number;
}

export interface SpriteExtrudeOptions {
  /** World-unit width & height of the full sprite (official Minecraft item = 1.0 block = 16px) */
  worldSize?: number;
  /** World-unit extrusion thickness (official Minecraft item = 1/16 block = 0.0625) */
  thickness?: number;
  /** Horizontal pixel coordinate (0..width) to place at local origin */
  pivotX?: number;
  /** Vertical pixel coordinate (0..height, top=0) to place at local origin */
  pivotY?: number;
  /** 'yz' = Minecraft third-person held plane (flat faces ±X, sprite +X -> +Z, sprite top -> +Y). 'xy' = front-facing plane. */
  plane?: 'yz' | 'xy';
  alphaThreshold?: number;
}

/**
 * Pure Mojang `ItemModelGenerator`-style 3D voxel sprite extruder.
 * Converts any RGBA pixel buffer (16x16, 32x32, 64x64) into a single merged,
 * water-tight 1-pixel-thick 3D mesh with exact per-pixel UVs on front, back,
 * and every opaque-to-transparent boundary edge.
 */
export function buildExtrudedSpriteGeometryData(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options?: SpriteExtrudeOptions
): ExtrudedSpriteGeometryData {
  const worldSize = options?.worldSize ?? 1.0;
  const thickness = options?.thickness ?? 1 / 16;
  const pivotX = options?.pivotX ?? width / 2;
  const pivotY = options?.pivotY ?? height / 2;
  const plane = options?.plane ?? 'yz';
  const alphaThreshold = options?.alphaThreshold ?? 128;

  const halfT = thickness / 2;
  const cellW = worldSize / width;
  const cellH = worldSize / height;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let vertCount = 0;
  let opaquePixelCount = 0;
  let sideFaceCount = 0;

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return rgba[(y * width + x) * 4 + 3] >= alphaThreshold;
  };

  // Map 2D sprite coordinates (sx = right, sy = up, sz = extrusion normal) to 3D world coords
  const mapPt = (sx: number, sy: number, sz: number): [number, number, number] => {
    if (plane === 'yz') {
      // Sprite right (+sx) -> Forward (+Z), Sprite up (+sy) -> Up (+Y), Extrusion (+sz) -> Right/Left (+X)
      return [sz, sy, sx];
    }
    return [sx, sy, sz];
  };

  const mapNorm = (nx: number, ny: number, nz: number): [number, number, number] => {
    if (plane === 'yz') {
      return [nz, ny, nx];
    }
    return [nx, ny, nz];
  };

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    u0: number,
    v0: number,
    u1: number,
    v1: number
  ) => {
    const base = vertCount;
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...n, ...n, ...n, ...n);
    // p0=BL, p1=BR, p2=TR, p3=TL in quad UV space
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    vertCount += 4;
  };

  const epsU = 0.001 / width;
  const epsV = 0.001 / height;

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      if (!isOpaque(px, py)) continue;
      opaquePixelCount++;

      const x0 = (px - pivotX) * cellW;
      const x1 = (px + 1 - pivotX) * cellW;
      // Top of image (py=0) is +Y; bottom (py=height) is -Y
      const yTop = (pivotY - py) * cellH;
      const yBot = (pivotY - (py + 1)) * cellH;

      // Three.js flipY=true: v=1 at top (py=0), v=0 at bottom (py=height)
      const u0 = px / width + epsU;
      const u1 = (px + 1) / width - epsU;
      const vTop = 1 - py / height - epsV;
      const vBot = 1 - (py + 1) / height + epsV;
      const uMid = (px + 0.5) / width;
      const vMid = 1 - (py + 0.5) / height;

      // Front face (+sz)
      if (plane === 'yz') {
        // With X = +sz, Y = sy, Z = sx, CCW winding facing +X needs (yBot,x1) -> (yBot,x0) -> (yTop,x0) -> (yTop,x1)
        pushQuad(
          mapPt(x1, yBot, halfT),
          mapPt(x0, yBot, halfT),
          mapPt(x0, yTop, halfT),
          mapPt(x1, yTop, halfT),
          mapNorm(0, 0, 1),
          u1,
          vBot,
          u0,
          vTop
        );
        // Back face (-X)
        pushQuad(
          mapPt(x0, yBot, -halfT),
          mapPt(x1, yBot, -halfT),
          mapPt(x1, yTop, -halfT),
          mapPt(x0, yTop, -halfT),
          mapNorm(0, 0, -1),
          u0,
          vBot,
          u1,
          vTop
        );
      } else {
        pushQuad(
          mapPt(x0, yBot, halfT),
          mapPt(x1, yBot, halfT),
          mapPt(x1, yTop, halfT),
          mapPt(x0, yTop, halfT),
          mapNorm(0, 0, 1),
          u0,
          vBot,
          u1,
          vTop
        );
        pushQuad(
          mapPt(x1, yBot, -halfT),
          mapPt(x0, yBot, -halfT),
          mapPt(x0, yTop, -halfT),
          mapPt(x1, yTop, -halfT),
          mapNorm(0, 0, -1),
          u1,
          vBot,
          u0,
          vTop
        );
      }

      // Extruded side wall: Top edge (py - 1 transparent) -> normal +Y
      if (!isOpaque(px, py - 1)) {
        sideFaceCount++;
        if (plane === 'yz') {
          pushQuad(
            mapPt(x0, yTop, -halfT),
            mapPt(x1, yTop, -halfT),
            mapPt(x1, yTop, halfT),
            mapPt(x0, yTop, halfT),
            mapNorm(0, 1, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        } else {
          pushQuad(
            mapPt(x0, yTop, halfT),
            mapPt(x1, yTop, halfT),
            mapPt(x1, yTop, -halfT),
            mapPt(x0, yTop, -halfT),
            mapNorm(0, 1, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        }
      }

      // Bottom edge (py + 1 transparent) -> normal -Y
      if (!isOpaque(px, py + 1)) {
        sideFaceCount++;
        if (plane === 'yz') {
          pushQuad(
            mapPt(x0, yBot, halfT),
            mapPt(x1, yBot, halfT),
            mapPt(x1, yBot, -halfT),
            mapPt(x0, yBot, -halfT),
            mapNorm(0, -1, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        } else {
          pushQuad(
            mapPt(x0, yBot, -halfT),
            mapPt(x1, yBot, -halfT),
            mapPt(x1, yBot, halfT),
            mapPt(x0, yBot, halfT),
            mapNorm(0, -1, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        }
      }

      // Left edge (px - 1 transparent) -> normal -sx
      if (!isOpaque(px - 1, py)) {
        sideFaceCount++;
        if (plane === 'yz') {
          pushQuad(
            mapPt(x0, yBot, halfT),
            mapPt(x0, yBot, -halfT),
            mapPt(x0, yTop, -halfT),
            mapPt(x0, yTop, halfT),
            mapNorm(-1, 0, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        } else {
          pushQuad(
            mapPt(x0, yBot, -halfT),
            mapPt(x0, yBot, halfT),
            mapPt(x0, yTop, halfT),
            mapPt(x0, yTop, -halfT),
            mapNorm(-1, 0, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        }
      }

      // Right edge (px + 1 transparent) -> normal +sx
      if (!isOpaque(px + 1, py)) {
        sideFaceCount++;
        if (plane === 'yz') {
          pushQuad(
            mapPt(x1, yBot, -halfT),
            mapPt(x1, yBot, halfT),
            mapPt(x1, yTop, halfT),
            mapPt(x1, yTop, -halfT),
            mapNorm(1, 0, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        } else {
          pushQuad(
            mapPt(x1, yBot, halfT),
            mapPt(x1, yBot, -halfT),
            mapPt(x1, yTop, -halfT),
            mapPt(x1, yTop, halfT),
            mapNorm(1, 0, 0),
            uMid,
            vMid,
            uMid,
            vMid
          );
        }
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
    opaquePixelCount,
    sideFaceCount,
  };
}

const extrudedMeshGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Builds a Three.js Mesh from any 16x16 (or HD) HTMLCanvasElement or HTMLImageElement
 * using exact Mojang voxel extrusion & true-color MeshLambertMaterial.
 */
export function buildExtrudedSpriteMesh(
  source: HTMLCanvasElement | HTMLImageElement,
  cacheKey: string,
  options?: SpriteExtrudeOptions
): THREE.Mesh {
  const width = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || source.width;
  const height = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || source.height;

  // Official Minecraft Wiki item PNGs are often 10x nearest-upscaled (160x160) from exact 16x16 textures.
  // Detect 160x160 (or exact 10x/20x multiples of 16) and sample cleanly at 16x16 so voxels match Minecraft 1:1!
  const isWikiUpscaled16 =
    width === height && (width === 160 || width === 320 || width === 16);
  const sampleW = isWikiUpscaled16 ? 16 : Math.min(Math.max(width, 16), 32);
  const sampleH = isWikiUpscaled16 ? 16 : Math.min(Math.max(height, 16), 32);

  let geo = extrudedMeshGeoCache.get(cacheKey);
  if (!geo) {
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sampleW;
    sampleCanvas.height = sampleH;
    const ctx = sampleCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0, sampleW, sampleH);
    const imgData = ctx.getImageData(0, 0, sampleW, sampleH);

    const safeSrcW = Math.max(1, width);
    const safeSrcH = Math.max(1, height);
    const data = buildExtrudedSpriteGeometryData(imgData.data, sampleW, sampleH, {
      ...options,
      pivotX:
        options?.pivotX !== undefined ? (options.pivotX / safeSrcW) * sampleW : sampleW / 2,
      pivotY:
        options?.pivotY !== undefined ? (options.pivotY / safeSrcH) * sampleH : sampleH / 2,
    });
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
    geo.computeBoundingSphere();
    extrudedMeshGeoCache.set(cacheKey, geo);
  }

  const tex =
    source instanceof HTMLCanvasElement
      ? new THREE.CanvasTexture(source)
      : new THREE.Texture(source);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    color: 0xffffff,
    alphaTest: 0.5,
    side: THREE.FrontSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Helper to draw an ASCII 16x16 pixel-art sprite grid onto a 16x16 HTMLCanvasElement
 * using a palette map ('.' or ' ' = transparent).
 */
export function renderPixelGridCanvas(
  rows: readonly string[],
  palette: Record<string, string>
): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0]?.length ?? 16;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (!ch || ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

// =========================================================================
// Authentic 16x16 Minecraft Pixel-Art Item Sprites (diagonal handheld spec!)
// =========================================================================

const SWORD_GRID = [
  '.............DDF',
  '............DLBF',
  '...........DLBFD',
  '..........DLBFDD',
  '.........DLBFDD.',
  '........DLBFDD..',
  '.......DLBFDD...',
  '....DDDLBFDD....',
  '....DGLBFDD.....',
  '.....DGFDD......',
  '....DHGD........',
  '...DHWDGD.......',
  '..DHWD..DD......',
  '.DGGD...........',
  '.DGD............',
  '................',
];

const AXE_GRID = [
  '........DDDDD...',
  '.......DLBBFFD..',
  '......DLBBLBFFD.',
  '......DLBWDLFFD.',
  '.......DDWD.DFD.',
  '........HWD..DD.',
  '.......HWD......',
  '......HWD.......',
  '.....HWD........',
  '....HWD.........',
  '...HWD..........',
  '..HWD...........',
  '.HWD............',
  '.HD.............',
  '................',
  '................',
];

const PICKAXE_GRID = [
  '.....DDDDDD.....',
  '....DLBBBBFD....',
  '...DLBFFDDBFD...',
  '...DDD..DWLBFD..',
  '........HW.LBFD.',
  '.......HWD..BFD.',
  '......HWD...DFD.',
  '.....HWD....DFD.',
  '....HWD.....DDD.',
  '...HWD..........',
  '..HWD...........',
  '.HWD............',
  '.HD.............',
  '................',
  '................',
  '................',
];

const SHOVEL_GRID = [
  '...........DDDD.',
  '..........DLBFFD',
  '.........DLBBLFD',
  '.........DLBBFFD',
  '.........DLBFFD.',
  '........HWDDDD..',
  '.......HWD......',
  '......HWD.......',
  '.....HWD........',
  '....HWD.........',
  '...HWD..........',
  '..HWD...........',
  '.HWD............',
  '.HD.............',
  '................',
  '................',
];

const HOE_GRID = [
  '.....DDDDDD.....',
  '....DLBBBBFD....',
  '...DLBFFFBBFD...',
  '...DDD..DWLFD...',
  '........HWD.....',
  '.......HWD......',
  '......HWD.......',
  '.....HWD........',
  '....HWD.........',
  '...HWD..........',
  '..HWD...........',
  '.HWD............',
  '.HD.............',
  '................',
  '................',
  '................',
];

const BOW_GRID = [
  '.........DD.....',
  '........HWD.....',
  '.......HWS......',
  '......HWS.......',
  '.....HWS........',
  '.....HWS........',
  '....HWS.........',
  '....HWS.........',
  '....HWS.........',
  '....HWS.........',
  '.....HWS........',
  '.....HWS........',
  '......HWS.......',
  '.......HWS......',
  '........HWD.....',
  '.........DD.....',
];

const CROSSBOW_GRID = [
  '......DDDD......',
  '....DDIIBBDD....',
  '...DII....IID...',
  '..DI..SSSS..ID..',
  '..D.SS.HW.SS.D..',
  '....S..HW..S....',
  '.......HW.......',
  '......HWW.......',
  '.....HWW........',
  '....HWW.........',
  '...HWW..........',
  '..HWW...........',
  '.HWW............',
  '.DD.............',
  '................',
  '................',
];

const TRIDENT_GRID = [
  '.............F..',
  '...........F.BF.',
  '..........BFBF..',
  '..........DBFD..',
  '.........DBBD...',
  '........DBBD....',
  '.......DBBD.....',
  '......DBBD......',
  '.....DBBD.......',
  '....DBBD........',
  '...DBBD.........',
  '..DBBD..........',
  '.DBBD...........',
  '.DBD............',
  '................',
  '................',
];

const MACE_GRID = [
  '..........DDDDD.',
  '.........DSSSSSD',
  '.........DSCCCSD',
  '.........DSCSCSD',
  '.........DSSSSSD',
  '........HWDDDDD.',
  '.......HWD......',
  '......HWD.......',
  '.....HWD........',
  '....HWD.........',
  '...HWD..........',
  '..HWD...........',
  '.HWD............',
  '.HD.............',
  '................',
  '................',
];

const TOTEM_GRID = [
  '....DDDDDDDD....',
  '...DGGGGGGGGD...',
  '...DGEGGGGGGD...',
  '...DGGGGGGGED...',
  '..DDGGGGGGGGDD..',
  '.DGGDGGGGGGDGGD.',
  '.DGGGDGGGGDGGGD.',
  '..DDDGGGGGGDDD..',
  '....DGGGGGGD....',
  '....DGLGGGLD....',
  '....DGGGGGGD....',
  '.....DGGGGD.....',
  '.....DGGGGD.....',
  '......DDDD......',
  '................',
  '................',
];

const PEARL_GRID = [
  '................',
  '.....DDDDDD.....',
  '...DDTTTTTTDD...',
  '..DTTLLLLLLTTD..',
  '..DTLFFLLLLTTD..',
  '.DTTLFFLLLLTTTD.',
  '.DTTLLLLLLTTTTD.',
  '.DTTTLLLLTTTTTD.',
  '.DTTTTTTTTTTTTD.',
  '.DTTTTTTTTTTTTD.',
  '..DTTTTTTTTTTD..',
  '..DTTTTTTTTTTD..',
  '...DDTTTTTTDD...',
  '.....DDDDDD.....',
  '................',
  '................',
];

const APPLE_GRID = [
  '........WW......',
  '.......WW.......',
  '.....DDDDDD.....',
  '...DDGGGGGGDD...',
  '..DGGLLGGGGGGD..',
  '..DGLFFGGGGGGD..',
  '.DGGLFFGGGGGGGD.',
  '.DGGGGGGGGGGGGD.',
  '.DGGGGGGGGGGGGD.',
  '.DGGGGGGGGGGGGD.',
  '..DGGGGGGGGGGD..',
  '..DGGGGGGGGGGD..',
  '...DDGGGGGGDD...',
  '.....DDDDDD.....',
  '................',
  '................',
];

const POTION_GRID = [
  '......WWWW......',
  '......WWWW......',
  '.....DGGGGD.....',
  '......DGGD......',
  '.....DGGGGD.....',
  '....DGLLLLGD....',
  '...DGRRRRRRGD...',
  '...DGRFFRRRGD...',
  '...DGRRRRRRGD...',
  '...DGRRRRRRGD...',
  '...DGRRRRRRGD...',
  '....DGRRRRGD....',
  '.....DDDDDD.....',
  '................',
  '................',
  '................',
];

const FISHING_ROD_GRID = [
  '............DD..',
  '...........HWD..',
  '..........HW.S..',
  '.........HW..S..',
  '........HW...S..',
  '.......HW....S..',
  '......HW.....S..',
  '.....HW......S..',
  '....HW.......S..',
  '...HW.......SS..',
  '..HW.......S.S..',
  '.HW........SR...',
  '.HD.........R...',
  '................',
  '................',
  '................',
];

const SPYGLASS_GRID = [
  '............DDD.',
  '...........DAAD.',
  '..........DAAD..',
  '.........DCCD...',
  '........DCCD....',
  '.......DGGD.....',
  '......DCCD......',
  '.....DCCD.......',
  '....DCCD........',
  '...DGGD.........',
  '..DCCD..........',
  '.DCCD...........',
  '.DDD............',
  '................',
  '................',
  '................',
];

const ARROW_GRID = [
  '...........DDDD.',
  '..........DWWWD.',
  '...........DWWD.',
  '..........HWDD..',
  '.........HWD....',
  '........HWD.....',
  '.......HWD......',
  '......HWD.......',
  '.....HWD........',
  '....HWD.........',
  '..FFHD..........',
  '.FWWF...........',
  '.FWF............',
  '..F.............',
  '................',
  '................',
];

const FLINT_AND_STEEL_GRID = [
  '......DDDDD.....',
  '....DDIIIIIDD...',
  '...DIILLLLLIID..',
  '..DIIL....DLIID.',
  '..DII......DIID.',
  '..DII....DDDIID.',
  '...DI...DFFFFD..',
  '....D..DFFGGFD..',
  '......DFFGGGFD..',
  '.....DFFFGGFD...',
  '.....DFFFFFD....',
  '......DDDDD.....',
  '................',
  '................',
  '................',
  '................',
];

const SHEARS_GRID = [
  '.........DDDD...',
  '........DILLD...',
  '.......DIILLD...',
  '....DDDDIIID....',
  '...DILLDIIID....',
  '..DIILLDIID.....',
  '..DIIIIDDD......',
  '...DDDDHHD......',
  '.....DHWWHD.....',
  '....DHW..WHD....',
  '...DHW....WHD...',
  '...DHD....DHD...',
  '....DD.....DD...',
  '................',
  '................',
  '................',
];

const BUCKET_GRID = [
  '................',
  '....DDDDDDDD....',
  '..DDIIIIIIIIID..',
  '.DIICCCCCCCCIID.',
  '.DIICCCCCCCCIID.',
  '..DDIICCCCIIDD..',
  '..DIILLLLLLIID..',
  '..DIIIIIIIIIIID.',
  '...DIIIIIIIIID..',
  '...DIILLLLIIID..',
  '...DIIIIIIIIID..',
  '....DIIIIIIID...',
  '....DIIIIIIID...',
  '.....DDDDDDD....',
  '................',
  '................',
];

const COMPASS_GRID = [
  '.....DDDDDD.....',
  '...DDIIIIIIDD...',
  '..DIILLLLLLIID..',
  '.DILCCCCCCCCLID.',
  '.DILCCCRRCCCLID.',
  '.DILCCCRRCCCLID.',
  '.DILCCCRRCCCLID.',
  '.DILCCCWWCCCLID.',
  '.DILCCCWWCCCLID.',
  '.DILCCCCCCCCLID.',
  '..DIILLLLLLIID..',
  '...DDIIIIIIDD...',
  '.....DDDDDD.....',
  '................',
  '................',
  '................',
];

const TORCH_GRID = [
  '......FFFF......',
  '.....FYYYYF.....',
  '.....FYOOYF.....',
  '......DDDD......',
  '......DHWD......',
  '......DHWD......',
  '......DHWD......',
  '......DHWD......',
  '......DHWD......',
  '......DHWD......',
  '......DHWD......',
  '......DHWD......',
  '......DHWD......',
  '......DDDD......',
  '................',
  '................',
];

const LANTERN_GRID = [
  '......DDDD......',
  '.....DIIIIID....',
  '......DIIID.....',
  '....DDIIIIIDD...',
  '...DIIYYYYYIID..',
  '...DIIYFFFYIID..',
  '...DIIYFFFYIID..',
  '...DIIYYYYYIID..',
  '...DIIYOOOYIID..',
  '...DIIYYYYYIID..',
  '...DDIIIIIIIDD..',
  '....DIIIIIIID...',
  '.....DDDDDDD....',
  '................',
  '................',
  '................',
];

const INGOT_GRID = [
  '................',
  '................',
  '......DDDDDD....',
  '....DDLLLLLLDD..',
  '...DLLFFFFFFLLD.',
  '..DLFFBBBBBBFFD.',
  '..DLMNBBBBBBMMD.',
  '.DLMMBBBBBBBBMD.',
  '.DMMBBBBBBBBMMD.',
  '.DMMBBBBBBBMMMD.',
  '..DMMMMMMMMMMD..',
  '...DDMMMMMMDD...',
  '.....DDDDDD.....',
  '................',
  '................',
  '................',
];

const GEM_GRID = [
  '................',
  '.....DDDDDD.....',
  '...DDLLLLLLDD...',
  '..DLLFFFFFFLLD..',
  '.DLFFBBBBBBFFLD.',
  '.DLFBBBBBBBBFLD.',
  '.DLBBBBBBBBBBMD.',
  '.DLBBBBBBBBBBMD.',
  '..DMBBBBBBBBMD..',
  '...DMBBBBBBMD...',
  '....DMBBBBMD....',
  '.....DMBBMD.....',
  '......DDDD......',
  '................',
  '................',
  '................',
];

const BOOK_GRID = [
  '................',
  '....DDDDDDDDD...',
  '...DBBBBBBBBBD..',
  '..DBBGGGGGGGBBD.',
  '..DBBBBBBBBBBBWD',
  '..DBBGGGGGGGBBWD',
  '..DBBBBBBBBBBBWD',
  '..DBBBBBBBBBBBWD',
  '..DBBBBBBBBBBBWD',
  '..DBBBBBBBBBBBWD',
  '...DBBBBBBBBBWD.',
  '....DWWWWWWWWD..',
  '.....DDDDDDDD...',
  '................',
  '................',
  '................',
];

const ROD_GRID = [
  '............DDD.',
  '...........DLLFD',
  '..........DLBFFD',
  '.........DLBFFD.',
  '........DLBFFD..',
  '.......DLBFFD...',
  '......DLBFFD....',
  '.....DLBFFD.....',
  '....DLBFFD......',
  '...DLBFFD.......',
  '..DLBFFD........',
  '.DLBFFD.........',
  '.DFFDD..........',
  '..DD............',
  '................',
  '................',
];

const ROCKET_GRID = [
  '........DD......',
  '.......DRRD.....',
  '......DRRRRD....',
  '.....DRWWWWWD...',
  '.....DWRRRRWD...',
  '.....DWWWWWWWD..',
  '.....DWRRRRWD...',
  '.....DWWWWWWWD..',
  '......DDDDDDD...',
  '.......DHWD.....',
  '.......DHWD.....',
  '......F.HW......',
  '.....F..HW......',
  '........DD......',
  '................',
  '................',
];

const SHIELD_ICON_GRID = [
  '....DDDDDDDD....',
  '...DIIIIIIIID...',
  '...DIWWWWWWIID..',
  '...DIWBBBBWIID..',
  '...DIWBBBBWIID..',
  '...DIWBBBBWIID..',
  '...DIWBBBBWIID..',
  '...DIWBBBBWIID..',
  '...DIWBBBBWIID..',
  '...DIWBBBBWIID..',
  '...DIWBBBBWIID..',
  '...DIWWWWWWIID..',
  '...DIIIIIIIID...',
  '....DDDDDDDD....',
  '................',
  '................',
];

const ORB_GRID = [
  '................',
  '.....DDDDDD.....',
  '...DDLLLLLLDD...',
  '..DLLFFFFFFLLD..',
  '..DLFBBBBBBFLD..',
  '.DLFBBBBBBBBFLD.',
  '.DLBBBBBBBBBBMD.',
  '.DLBBBBBBBBBBMD.',
  '.DMBBBBBBBBBBMD.',
  '.DMBBBBBBBBBBMD.',
  '..DMBBBBBBBBMD..',
  '..DMMBBBBBBMMD..',
  '...DDMMMMMMDD...',
  '.....DDDDDD.....',
  '................',
  '................',
];

const FOOD_GRID = [
  '................',
  '................',
  '.....DDDDDD.....',
  '...DDBBBBBBDD...',
  '..DBBLLLLLLBBD..',
  '.DBBLFFLLLLBBBD.',
  '.DBBBLBBBBBBBBD.',
  '.DBBBBBBBBBBBMD.',
  '.DBBBBBBBBBBBMD.',
  '..DMBBBBBBBBMD..',
  '...DDMMMMMMDD...',
  '.....DDDDDD.....',
  '................',
  '................',
  '................',
  '................',
];

const STAR_GRID = [
  '.......DD.......',
  '......DFFD......',
  '......DFFD......',
  '....DDLLFFDD....',
  '..DDLLFFFFLLDD..',
  '.DLLFFFFFFFFLLD.',
  '..DDLLFFFFLLDD..',
  '....DDLLFFDD....',
  '......DFFD......',
  '......DFFD......',
  '.......DD.......',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const spriteCanvasCache = new Map<string, HTMLCanvasElement>();
const spriteDataUrlCache = new Map<string, string>();

export function getBuiltInItemSpriteCanvas(
  shapeType: string,
  tierPalette: { main: string; light: string; dark: string; handle: string }
): HTMLCanvasElement | null {
  const key = `${shapeType}:${tierPalette.main}:${tierPalette.dark}:${tierPalette.light}`;
  const cached = spriteCanvasCache.get(key);
  if (cached) return cached;

  const toolPalette: Record<string, string> = {
    D: tierPalette.dark,
    B: tierPalette.main,
    L: tierPalette.light,
    F: '#FFFFFF',
    G: tierPalette.dark,
    H: '#4B3219',
    W: tierPalette.handle,
  };

  let canvas: HTMLCanvasElement | null = null;
  switch (shapeType) {
    case 'sword':
      canvas = renderPixelGridCanvas(SWORD_GRID, toolPalette);
      break;
    case 'axe':
      canvas = renderPixelGridCanvas(AXE_GRID, toolPalette);
      break;
    case 'pickaxe':
      canvas = renderPixelGridCanvas(PICKAXE_GRID, toolPalette);
      break;
    case 'shovel':
      canvas = renderPixelGridCanvas(SHOVEL_GRID, toolPalette);
      break;
    case 'hoe':
      canvas = renderPixelGridCanvas(HOE_GRID, toolPalette);
      break;
    case 'bow':
      canvas = renderPixelGridCanvas(BOW_GRID, {
        D: '#4A2F17',
        H: '#6F4A26',
        W: '#9B6B3B',
        S: '#E2E8F0',
      });
      break;
    case 'crossbow':
      canvas = renderPixelGridCanvas(CROSSBOW_GRID, {
        D: '#3B2512',
        H: '#6F4A26',
        W: '#9B6B3B',
        I: '#94A3B8',
        B: '#CBD5E1',
        S: '#F1F5F9',
      });
      break;
    case 'trident':
      canvas = renderPixelGridCanvas(TRIDENT_GRID, {
        D: '#0E7490',
        B: '#2DD4BF',
        F: '#CCFBF1',
      });
      break;
    case 'mace':
      canvas = renderPixelGridCanvas(MACE_GRID, {
        D: '#1E293B',
        S: '#475569',
        C: '#38BDF8',
        H: '#94A3B8',
        W: '#E2E8F0',
      });
      break;
    case 'arrow':
      canvas = renderPixelGridCanvas(ARROW_GRID, {
        D: tierPalette.dark,
        W: tierPalette.main,
        H: '#5C3D1F',
        F: '#F1F5F9',
      });
      break;
    case 'flint_and_steel':
      canvas = renderPixelGridCanvas(FLINT_AND_STEEL_GRID, {
        D: '#334155',
        I: '#94A3B8',
        L: '#E2E8F0',
        F: '#1E293B',
        G: '#475569',
      });
      break;
    case 'shears':
      canvas = renderPixelGridCanvas(SHEARS_GRID, {
        D: '#334155',
        I: '#CBD5E1',
        L: '#F8FAFC',
        H: '#991B1B',
        W: '#EF4444',
      });
      break;
    case 'bucket':
      canvas = renderPixelGridCanvas(BUCKET_GRID, {
        D: '#475569',
        I: '#94A3B8',
        L: '#CBD5E1',
        C: tierPalette.main,
      });
      break;
    case 'compass':
      canvas = renderPixelGridCanvas(COMPASS_GRID, {
        D: '#334155',
        I: '#94A3B8',
        L: '#E2E8F0',
        C: tierPalette.dark,
        R: tierPalette.main,
        W: '#F8FAFC',
      });
      break;
    case 'torch':
      canvas = renderPixelGridCanvas(TORCH_GRID, {
        D: '#4B3219',
        H: '#6F4A26',
        W: '#9B6B3B',
        F: '#FFFFFF',
        Y: tierPalette.main,
        O: tierPalette.light,
      });
      break;
    case 'lantern':
      canvas = renderPixelGridCanvas(LANTERN_GRID, {
        D: '#1E293B',
        I: '#475569',
        Y: tierPalette.main,
        F: '#FEF9C3',
        O: tierPalette.light,
      });
      break;
    case 'ingot':
      canvas = renderPixelGridCanvas(INGOT_GRID, {
        D: tierPalette.dark,
        B: tierPalette.main,
        L: tierPalette.light,
        M: tierPalette.dark,
        N: tierPalette.main,
        F: '#FFFFFF',
      });
      break;
    case 'gem':
      canvas = renderPixelGridCanvas(GEM_GRID, {
        D: tierPalette.dark,
        B: tierPalette.main,
        L: tierPalette.light,
        M: tierPalette.dark,
        F: '#FFFFFF',
      });
      break;
    case 'book':
      canvas = renderPixelGridCanvas(BOOK_GRID, {
        D: '#3B2512',
        B: tierPalette.main,
        G: tierPalette.light,
        W: '#F8FAFC',
      });
      break;
    case 'rod':
      canvas = renderPixelGridCanvas(ROD_GRID, {
        D: tierPalette.dark,
        B: tierPalette.main,
        L: tierPalette.light,
        F: '#FFFFFF',
      });
      break;
    case 'rocket':
      canvas = renderPixelGridCanvas(ROCKET_GRID, {
        D: '#334155',
        R: '#DC2626',
        W: '#F8FAFC',
        H: '#6F4A26',
        F: '#FACC15',
      });
      break;
    case 'orb':
      canvas = renderPixelGridCanvas(ORB_GRID, {
        D: tierPalette.dark,
        B: tierPalette.main,
        L: tierPalette.light,
        M: tierPalette.dark,
        F: '#FFFFFF',
      });
      break;
    case 'food':
      canvas = renderPixelGridCanvas(FOOD_GRID, {
        D: tierPalette.dark,
        B: tierPalette.main,
        L: tierPalette.light,
        M: tierPalette.dark,
        F: '#FEF3C7',
      });
      break;
    case 'star':
      canvas = renderPixelGridCanvas(STAR_GRID, {
        D: '#6366F1',
        L: '#BAE6FD',
        F: '#FFFFFF',
      });
      break;
    case 'shield':
      canvas = renderPixelGridCanvas(SHIELD_ICON_GRID, {
        D: '#334155',
        I: '#94A3B8',
        W: '#7C5331',
        B: '#A67C46',
      });
      break;
    case 'totem':
      canvas = renderPixelGridCanvas(TOTEM_GRID, {
        D: '#854D0E',
        G: '#FACC15',
        L: '#FEF08A',
        E: '#10B981',
      });
      break;
    case 'pearl':
      canvas = renderPixelGridCanvas(PEARL_GRID, {
        D: '#042F2E',
        T: tierPalette.dark,
        L: tierPalette.main,
        F: tierPalette.light,
      });
      break;
    case 'apple':
      canvas = renderPixelGridCanvas(APPLE_GRID, {
        D: '#92400E',
        G: '#F59E0B',
        L: '#FDE047',
        F: '#FEF9C3',
        W: '#78350F',
      });
      break;
    case 'potion':
      canvas = renderPixelGridCanvas(POTION_GRID, {
        D: '#475569',
        G: '#CBD5E1',
        L: '#F8FAFC',
        W: '#8B5E34',
        R: tierPalette.main,
        F: tierPalette.light,
      });
      break;
    case 'fishing_rod':
      canvas = renderPixelGridCanvas(FISHING_ROD_GRID, {
        D: '#4A2F17',
        H: '#6F4A26',
        W: '#9B6B3B',
        S: '#E2E8F0',
        R: '#EF4444',
      });
      break;
    case 'spyglass':
      canvas = renderPixelGridCanvas(SPYGLASS_GRID, {
        D: '#7C2D12',
        C: '#C26A3E',
        G: '#EAB308',
        A: '#A855F7',
      });
      break;
    default:
      return null;
  }

  if (canvas) {
    spriteCanvasCache.set(key, canvas);
  }
  return canvas;
}

/**
 * Converts a 16x16 sprite canvas into a crisp nearest-neighbor 32x32 PNG data URL for UI icons.
 */
export function spriteCanvasToPreviewDataUrl(
  canvas: HTMLCanvasElement,
  cacheKey: string
): string {
  const existing = spriteDataUrlCache.get(cacheKey);
  if (existing) return existing;
  if (typeof document === 'undefined') return '';
  const out = document.createElement('canvas');
  out.width = 32;
  out.height = 32;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, 32, 32);
  const url = out.toDataURL('image/png');
  spriteDataUrlCache.set(cacheKey, url);
  return url;
}

