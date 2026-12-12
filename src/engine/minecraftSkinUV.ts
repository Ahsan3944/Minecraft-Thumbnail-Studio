import type { PlayerVariant } from '../types/studio';

/**
 * Exact Minecraft Java Edition 64x64 Skin UV Mapping Specification.
 *
 * Texture space uses pixel coordinates with origin (0, 0) at TOP-LEFT,
 * matching standard Minecraft PNG skin files (64x64 modern or 64x32 legacy).
 *
 * Three.js BoxGeometry face order:
 * 0: +X (character's Left when facing +Z)
 * 1: -X (character's Right when facing +Z)
 * 2: +Y (Top)
 * 3: -Y (Bottom)
 * 4: +Z (Front)
 * 5: -Z (Back)
 */

export interface BoxUVSpec {
  u: number;
  v: number;
  w: number;
  h: number;
  d: number;
}

export interface FacePixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  flipY?: boolean;
}

export interface NormalizedFaceUVs {
  /** 4 UV pairs [u0,v0, u1,v1, u2,v2, u3,v3] for Three.js BoxGeometry face vertices (TL, TR, BL, BR) */
  faceUVs: [number[], number[], number[], number[], number[], number[]];
}

export interface PlayerPartUVDefinitions {
  head: { inner: BoxUVSpec; outer: BoxUVSpec };
  body: { inner: BoxUVSpec; outer: BoxUVSpec };
  rightArm: { inner: BoxUVSpec; outer: BoxUVSpec };
  leftArm: { inner: BoxUVSpec; outer: BoxUVSpec };
  rightLeg: { inner: BoxUVSpec; outer: BoxUVSpec };
  leftLeg: { inner: BoxUVSpec; outer: BoxUVSpec };
}

export function getPlayerUVSpecs(variant: PlayerVariant): PlayerPartUVDefinitions {
  const armW = variant === 'slim' ? 3 : 4;
  return {
    head: {
      inner: { u: 0, v: 0, w: 8, h: 8, d: 8 },
      outer: { u: 32, v: 0, w: 8, h: 8, d: 8 },
    },
    body: {
      inner: { u: 16, v: 16, w: 8, h: 12, d: 4 },
      outer: { u: 16, v: 32, w: 8, h: 12, d: 4 },
    },
    rightArm: {
      inner: { u: 40, v: 16, w: armW, h: 12, d: 4 },
      outer: { u: 40, v: 32, w: armW, h: 12, d: 4 },
    },
    leftArm: {
      inner: { u: 32, v: 48, w: armW, h: 12, d: 4 },
      outer: { u: 48, v: 48, w: armW, h: 12, d: 4 },
    },
    rightLeg: {
      inner: { u: 0, v: 16, w: 4, h: 12, d: 4 },
      outer: { u: 0, v: 32, w: 4, h: 12, d: 4 },
    },
    leftLeg: {
      inner: { u: 16, v: 48, w: 4, h: 12, d: 4 },
      outer: { u: 0, v: 48, w: 4, h: 12, d: 4 },
    },
  };
}

/**
 * Computes the 6 pixel-space rectangles for a standard Minecraft Box UV layout.
 * Ordered for Three.js BoxGeometry faces: [+X, -X, +Y, -Y, +Z, -Z].
 */
export function computeMinecraftBoxFaceRects(spec: BoxUVSpec): [
  FacePixelRect,
  FacePixelRect,
  FacePixelRect,
  FacePixelRect,
  FacePixelRect,
  FacePixelRect,
] {
  const { u, v, w, h, d } = spec;
  return [
    // 0: +X (Character's Left side, viewed from +X looking toward origin)
    { x: u + d + w, y: v + d, w: d, h },
    // 1: -X (Character's Right side, viewed from -X looking toward origin)
    { x: u, y: v + d, w: d, h },
    // 2: +Y (Top)
    { x: u + d, y: v, w, h: d },
    // 3: -Y (Bottom — Minecraft stores bottom oriented inverted along Z)
    { x: u + d + w, y: v, w, h: d, flipY: true },
    // 4: +Z (Front)
    { x: u + d, y: v + d, w, h },
    // 5: -Z (Back)
    { x: u + d + w + d, y: v + d, w, h },
  ];
}

/**
 * Converts a pixel rectangle on a texWidth x texHeight texture (top-left origin)
 * into normalized Three.js UV coordinates (bottom-left origin, WebGL flipY = true).
 * Returns 8 floats for the 4 vertices of a Three.js BoxGeometry face:
 * vertex 0 = Top-Left, vertex 1 = Top-Right, vertex 2 = Bottom-Left, vertex 3 = Bottom-Right.
 */
export function pixelRectToThreeFaceUV(
  rect: FacePixelRect,
  texWidth = 64,
  texHeight = 64
): number[] {
  // Subtle inset epsilon prevents pixel bleeding across UV seams on nearest boundaries
  const epsU = 0.0002;
  const epsV = 0.0002;

  const u0 = rect.x / texWidth + epsU;
  const u1 = (rect.x + rect.w) / texWidth - epsU;

  // In Three.js with texture.flipY = true, v=1 is top of image (pixel y=0) and v=0 is bottom (pixel y=texHeight).
  const vTop = 1 - rect.y / texHeight - epsV;
  const vBottom = 1 - (rect.y + rect.h) / texHeight + epsV;

  if (rect.flipY) {
    // Flip vertical mapping for bottom face to match Minecraft bottom UV orientation
    return [u0, vBottom, u1, vBottom, u0, vTop, u1, vTop];
  }
  return [u0, vTop, u1, vTop, u0, vBottom, u1, vBottom];
}

/**
 * Computes all 48 UV floats (6 faces * 4 vertices * 2 components) for a Three.js BoxGeometry.
 */
export function computeMinecraftBoxUVArray(
  spec: BoxUVSpec,
  texWidth = 64,
  texHeight = 64
): Float32Array {
  const rects = computeMinecraftBoxFaceRects(spec);
  const out = new Float32Array(48);
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const faceUV = pixelRectToThreeFaceUV(rects[faceIdx], texWidth, texHeight);
    out.set(faceUV, faceIdx * 8);
  }
  return out;
}

/**
 * Splits a standard Minecraft limb BoxUVSpec (typically 4x12x4 or 3x12x4) horizontally at `splitY`
 * into seamless upper & lower UV arrays for articulated elbow and knee bending.
 * - Vertical side faces (+X, -X, +Z, -Z) divide cleanly at exact pixel row `v + d + splitY`
 *   so there is zero seam when straight (0 deg).
 * - Inner joint faces (upper -Y cap and lower +Y cap) sample the adjacent midpoint skin/armor row
 *   so bent joints (up to 135 deg) stay solid with zero hollow gaps.
 */
export function splitMinecraftLimbBoxUV(
  spec: BoxUVSpec,
  splitY = 6,
  texWidth = 64,
  texHeight = 64
): { upper: Float32Array; lower: Float32Array } {
  const { u, v, w, h, d } = spec;
  const upperH = Math.max(1, Math.min(h - 1, splitY));
  const lowerH = Math.max(1, h - upperH);

  const upperRects: [
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
  ] = [
    { x: u + d + w, y: v + d, w: d, h: upperH },
    { x: u, y: v + d, w: d, h: upperH },
    { x: u + d, y: v, w, h: d },
    // Clean solid inner elbow/knee bottom cap sampled from midpoint row
    { x: u + d, y: v + d + upperH - 1, w, h: 1 },
    { x: u + d, y: v + d, w, h: upperH },
    { x: u + d + w + d, y: v + d, w, h: upperH },
  ];

  const lowerRects: [
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
    FacePixelRect,
  ] = [
    { x: u + d + w, y: v + d + upperH, w: d, h: lowerH },
    { x: u, y: v + d + upperH, w: d, h: lowerH },
    // Clean solid inner elbow/knee top cap sampled from midpoint row
    { x: u + d, y: v + d + upperH, w, h: 1 },
    { x: u + d + w, y: v, w, h: d, flipY: true },
    { x: u + d, y: v + d + upperH, w, h: lowerH },
    { x: u + d + w + d, y: v + d + upperH, w, h: lowerH },
  ];

  const upper = new Float32Array(48);
  const lower = new Float32Array(48);
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    upper.set(pixelRectToThreeFaceUV(upperRects[faceIdx], texWidth, texHeight), faceIdx * 8);
    lower.set(pixelRectToThreeFaceUV(lowerRects[faceIdx], texWidth, texHeight), faceIdx * 8);
  }
  return { upper, lower };
}

/**
 * Validates skin dimensions and determines if it is a legacy 64x32 skin,
 * standard 64x64 skin, or HD scaled skin (e.g. 128x128, 256x256, 512x512).
 */
export function analyzeSkinDimensions(width: number, height: number): {
  valid: boolean;
  isLegacy64x32: boolean;
  scaleFactor: number;
  reason?: string;
} {
  if (width <= 0 || height <= 0) {
    return { valid: false, isLegacy64x32: false, scaleFactor: 1, reason: 'Invalid image dimensions' };
  }
  if (width === height && width >= 64 && width % 64 === 0) {
    return { valid: true, isLegacy64x32: false, scaleFactor: width / 64 };
  }
  if (width === height * 2 && width >= 64 && width % 64 === 0) {
    return { valid: true, isLegacy64x32: true, scaleFactor: width / 64 };
  }
  return {
    valid: false,
    isLegacy64x32: false,
    scaleFactor: 1,
    reason: `Unsupported skin resolution ${width}x${height}. Expected 64x64, 64x32 (legacy), or a square multiple of 64 (128x128, 256x256, etc.).`,
  };
}

/**
 * Official Minecraft Java Edition `SkinTextureDownloader.setNoAlpha` inner base regions
 * (in 64x64 pixel space). Base skin body layers are always rendered opaque in Minecraft;
 * enforcing alpha=255 here eliminates any hollow gaps on uploaded real Minecraft skins
 * while keeping all 6 outer overlay regions (hat, jacket, sleeves, pants) transparent-capable.
 */
export const INNER_SKIN_OPAQUE_RECTS: ReadonlyArray<{ x: number; y: number; w: number; h: number }> = [
  { x: 0, y: 0, w: 32, h: 16 },   // Head inner
  { x: 0, y: 16, w: 64, h: 16 },  // Right Leg, Body, Right Arm inner
  { x: 16, y: 48, w: 32, h: 16 }, // Left Leg & Left Arm inner
];

/**
 * Auto-detects Slim (3px Alex) vs Classic (4px Steve) from a 64x64 (or scaled HD) RGBA buffer.
 * Uses Mojang/NameMC standard check: columns x=54..55, y=20..31 (and x=50..51, y=16..19)
 * are completely transparent on Slim (3px) skins, whereas Classic (4px) skins populate them.
 */
export function detectSkinVariantFromPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): PlayerVariant {
  if (width < 64 || height < 32) return 'classic';
  const scale = width / 64;

  const isRegionEmpty = (rx: number, ry: number, rw: number, rh: number): boolean => {
    const x0 = Math.floor(rx * scale);
    const y0 = Math.floor(ry * scale);
    const x1 = Math.min(width, Math.ceil((rx + rw) * scale));
    const y1 = Math.min(height, Math.ceil((ry + rh) * scale));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = (y * width + x) * 4;
        if (rgba[idx + 3] > 16) return false;
      }
    }
    return true;
  };

  // Classic right arm uses x=40..55 (width 16) at y=20..31; Slim uses x=40..53 (width 14), leaving 54..55 empty.
  const rightArmEdgeEmpty = isRegionEmpty(54, 20, 2, 12);
  const rightArmTopEdgeEmpty = isRegionEmpty(50, 16, 2, 4);
  if (rightArmEdgeEmpty && rightArmTopEdgeEmpty) {
    return 'slim';
  }
  return 'classic';
}

/**
 * Runs Mojang's official `setNoAlpha` pass on inner base skin regions so uploaded skins
 * never display hollow gaps/holes on the base body while preserving outer overlay transparency.
 */
export function enforceOpaqueInnerSkinPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): void {
  const scale = width / 64;
  for (const rect of INNER_SKIN_OPAQUE_RECTS) {
    const x0 = Math.floor(rect.x * scale);
    const y0 = Math.floor(rect.y * scale);
    const x1 = Math.min(width, Math.ceil((rect.x + rect.w) * scale));
    const y1 = Math.min(height, Math.ceil((rect.y + rect.h) * scale));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = (y * width + x) * 4;
        const a = rgba[idx + 3];
        if (a < 255) {
          // Composite semi-transparent pixel cleanly over dark skin base (matches Minecraft Java)
          const alpha = a / 255;
          rgba[idx] = Math.round(rgba[idx] * alpha);
          rgba[idx + 1] = Math.round(rgba[idx + 1] * alpha);
          rgba[idx + 2] = Math.round(rgba[idx + 2] * alpha);
          rgba[idx + 3] = 255;
        }
      }
    }
  }
}

/**
 * Anatomical bone pivot positions in Three.js world units (1 Minecraft pixel = 1/16 unit = 0.0625).
 * Total player height = 32 pixels = 2.0 units. Feet rest cleanly at y = 0.
 */
export const MC_PIXEL = 1 / 16;

export function getAnatomicalMetrics(variant: PlayerVariant) {
  const armWidthPx = variant === 'slim' ? 3 : 4;
  return {
    pixel: MC_PIXEL,
    headSizePx: [8, 8, 8] as [number, number, number],
    bodySizePx: [8, 12, 4] as [number, number, number],
    armSizePx: [armWidthPx, 12, 4] as [number, number, number],
    legSizePx: [4, 12, 4] as [number, number, number],
    // Exact official Minecraft Java Edition PlayerModel pivots (feet at Y=0, total height 32px = 2.0 blocks)
    waistPivotY: 12 * MC_PIXEL,
    neckPivotRelBodyY: 12 * MC_PIXEL,
    shoulderPivotRelBodyY: (variant === 'slim' ? 9.5 : 10) * MC_PIXEL,
    shoulderOffsetX: (4 + armWidthPx / 2) * MC_PIXEL,
    hipPivotY: 12 * MC_PIXEL,
    hipOffsetX: 2 * MC_PIXEL,
    // Mesh center offsets relative to each bone's anatomical pivot
    headCenterOffsetY: 4 * MC_PIXEL,
    bodyCenterOffsetY: 6 * MC_PIXEL,
    armCenterOffsetY: -4 * MC_PIXEL,
    legCenterOffsetY: -6 * MC_PIXEL,
    // Official Minecraft third-person hand item anchor relative to shoulder pivot
    handAnchorOffsetY: -10 * MC_PIXEL,
    handAnchorOffsetZ: 1.0 * MC_PIXEL,
  };
}
