import * as THREE from 'three';
import {
  computeMinecraftBoxFaceRects,
  MC_PIXEL,
  pixelRectToThreeFaceUV,
  type BoxUVSpec,
} from './minecraftSkinUV';

export interface SmoothBendLimbOptions {
  /** Box width in Minecraft pixels (e.g. 4 for classic arm/leg, 3 for slim arm) */
  widthPx: number;
  /** Total box height in Minecraft pixels (typically 12) */
  heightPx: number;
  /** Box depth in Minecraft pixels (typically 4) */
  depthPx: number;
  /** Inflate amount in Minecraft pixels (0 for inner skin, 0.25 for sleeve/pants, 0.5 leggings, 1.0 outer armor) */
  inflatePx: number;
  /** Pixel Y offset of the box top relative to the limb bone pivot (Arm: +2, Leg: 0) */
  topOffsetPx: number;
  /** Pixel Y distance down from box top where the mid-limb joint sits (typically 6 = exact midpoint) */
  jointFromTopPx?: number;
  /** Flexible bend zone span in pixels centered at the joint (default 4.4px for soft, natural crease) */
  bendZonePx?: number;
  /** Bend angle in degrees (0..130) */
  bendDeg: number;
  /** Bend direction around X: -1 for Elbow (forearm bends forward +Z), +1 for Knee (shin bends backward -Z) */
  bendDirection: -1 | 1;
  /** Reference skin depth in pixels (4) so inner skin, outer sleeve, leggings, and boots share ONE concentric bend arc! */
  referenceDepthPx?: number;
  /** Minecraft box UV spec */
  uvSpec: BoxUVSpec;
  /** Texture atlas dimensions (64x64 for skins, 64x32 for armor) */
  texWidth?: number;
  texHeight?: number;
  /** Mirror X UVs for symmetric left-side armor pieces */
  mirrorX?: boolean;
  /** Number of ring slices inside the flexible bend zone (default 7 for silky smooth fold) */
  bendSegments?: number;
}

export interface BentLimbEndFrame {
  /** Offset Y (world units) of the bottom center of the limb from the bone pivot */
  endY: number;
  /** Offset Z (world units) of the bottom center of the limb from the bone pivot */
  endZ: number;
  /** Final rotation around X in radians (matches bendDirection * bendRad) */
  rotX: number;
}

interface CrossSectionSample {
  /** Distance s from top of reference 12px limb in world units (0..heightPx*MC_PIXEL) */
  s: number;
  /** Normalized v fraction along the 12px side face (0 at top, 1 at bottom) */
  vFrac: number;
  /** Centerline point Y in bone-local coordinates */
  cy: number;
  /** Centerline point Z in bone-local coordinates */
  cz: number;
  /** Tangent angle theta around X at this ring */
  theta: number;
  /** Soft crease inward compression factor on the inner bend face (prevents self-intersection/cutting) */
  innerDepthScale: number;
  /** Subtle outer arc volume retention on the outer elbow/knee */
  outerDepthScale: number;
}

/**
 * Computes the smooth centerline point & tangent orientation at distance `s` (in world units,
 * measured downward from the top of the un-inflated 12px limb) along an articulated circular-arc bend.
 *
 * Because inner skin, outer sleeve/pants, leggings, and boots all evaluate this EXACT same
 * centerline function, all concentric layers fold together harmoniously with zero clipping or cutting!
 */
export function evaluateLimbCenterline(
  s: number,
  topY: number,
  jointS: number,
  zoneH: number,
  bendRad: number,
  bendDirection: -1 | 1,
  refHalfD: number
): { cy: number; cz: number; theta: number; zoneProgress: number } {
  const halfZone = zoneH * 0.5;
  const sStart = jointS - halfZone;
  const sEnd = jointS + halfZone;

  if (bendRad < 1e-4) {
    return { cy: topY - s, cz: 0, theta: 0, zoneProgress: -1 };
  }

  // Ensure arc radius stays large enough that the inner crease compresses smoothly instead of folding inside-out
  const minArcRadius = refHalfD * 1.18;
  const effectiveZoneH = Math.max(zoneH, minArcRadius * bendRad);
  const effHalfZone = effectiveZoneH * 0.5;
  const effStart = Math.max(0.5 * MC_PIXEL, jointS - effHalfZone);
  const effEnd = Math.min(11.5 * MC_PIXEL, jointS + effHalfZone);
  const span = Math.max(MC_PIXEL, effEnd - effStart);
  const R = span / bendRad;

  // Direction sign in Z:
  // Elbow (bendDirection = -1): rotating around X by -alpha sends -Y toward +Z => zSign = +1
  // Knee  (bendDirection = +1): rotating around X by +alpha sends -Y toward -Z => zSign = -1
  const zSign = -bendDirection;

  if (s <= effStart) {
    return { cy: topY - s, cz: 0, theta: 0, zoneProgress: -1 };
  }

  const arcStartY = topY - effStart;

  if (s < effEnd) {
    const t = (s - effStart) / span; // 0..1 inside flexible bend arc
    const phi = bendRad * t;
    const cy = arcStartY - R * Math.sin(phi);
    const cz = zSign * R * (1 - Math.cos(phi));
    return {
      cy,
      cz,
      theta: bendDirection * phi,
      zoneProgress: t,
    };
  }

  // Straight lower segment cleanly continuing along tangent at phi = bendRad (C1 continuous!)
  const rem = s - effEnd;
  const endArcY = arcStartY - R * Math.sin(bendRad);
  const endArcZ = zSign * R * (1 - Math.cos(bendRad));
  const cy = endArcY - rem * Math.cos(bendRad);
  const cz = endArcZ + zSign * rem * Math.sin(bendRad);
  return {
    cy,
    cz,
    theta: bendDirection * bendRad,
    zoneProgress: 2,
  };
}

/**
 * Returns the exact analytical wrist/ankle endpoint frame of a smoothly bent limb
 * so attached items (swords, shields, tools) lock seamlessly to the bent hand!
 */
export function computeSmoothBentLimbEndFrame(
  heightPx: number,
  topOffsetPx: number,
  bendDeg: number,
  bendDirection: -1 | 1,
  jointFromTopPx = 6,
  bendZonePx = 4.4,
  referenceDepthPx = 4
): BentLimbEndFrame {
  const clampedDeg = Math.max(0, Math.min(130, bendDeg));
  const bendRad = THREE.MathUtils.degToRad(clampedDeg);
  const topY = topOffsetPx * MC_PIXEL;
  const totalS = heightPx * MC_PIXEL;
  const pt = evaluateLimbCenterline(
    totalS,
    topY,
    jointFromTopPx * MC_PIXEL,
    bendZonePx * MC_PIXEL,
    bendRad,
    bendDirection,
    (referenceDepthPx * 0.5) * MC_PIXEL
  );
  return {
    endY: pt.cy,
    endZ: pt.cz,
    rotX: pt.theta,
  };
}

/**
 * Builds a single, watertight, smoothly bending Minecraft limb BufferGeometry with
 * exact Mojang pixel-art UVs and soft flexible crease deformation at the elbow or knee.
 *
 * - Zero rigid cut/notch at the elbow or knee: the limb flexes smoothly along an arc.
 * - Keeps crisp 90-degree Minecraft face boundaries (separate vertex normals per face)
 *   while shading smoothly along the bend curve.
 * - Supports inner skin (inflate=0), outer sleeve/pants (inflate=0.25), leggings (inflate=0.5),
 *   and chestplate sleeves/boots (inflate=1.0) in exact concentric harmony.
 */
export function buildSmoothBentLimbGeometry(options: SmoothBendLimbOptions): THREE.BufferGeometry {
  const {
    widthPx,
    heightPx,
    depthPx,
    inflatePx,
    topOffsetPx,
    jointFromTopPx = 6,
    bendZonePx = 4.4,
    bendDeg,
    bendDirection,
    referenceDepthPx = 4,
    uvSpec,
    texWidth = 64,
    texHeight = 64,
    mirrorX = false,
    bendSegments = 7,
  } = options;

  const clampedDeg = Math.max(0, Math.min(130, bendDeg));
  const bendRad = THREE.MathUtils.degToRad(clampedDeg);

  const halfW = (widthPx * 0.5 + inflatePx) * MC_PIXEL;
  const halfD = (depthPx * 0.5 + inflatePx) * MC_PIXEL;
  const topY = topOffsetPx * MC_PIXEL;
  const totalH = heightPx * MC_PIXEL;
  const infWorld = inflatePx * MC_PIXEL;
  const jointS = jointFromTopPx * MC_PIXEL;
  const zoneH = bendZonePx * MC_PIXEL;
  const refHalfD = (referenceDepthPx * 0.5) * MC_PIXEL;

  // Build ordered vertical sample coordinates along the limb:
  // top cap (-infWorld) -> bend zone rings -> bottom cap (totalH + infWorld)
  const sValues: number[] = [];
  const sTop = -infWorld;
  const sBot = totalH + infWorld;

  if (bendRad < 1e-4) {
    sValues.push(sTop, sBot);
  } else {
    const minArcRadius = refHalfD * 1.18;
    const effectiveZoneH = Math.max(zoneH, minArcRadius * bendRad);
    const effHalfZone = effectiveZoneH * 0.5;
    const effStart = Math.max(0.5 * MC_PIXEL, jointS - effHalfZone);
    const effEnd = Math.min(11.5 * MC_PIXEL, jointS + effHalfZone);

    sValues.push(sTop);
    if (effStart > sTop + 0.001) {
      sValues.push(effStart);
    }
    const segs = Math.max(3, bendSegments);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      sValues.push(effStart + (effEnd - effStart) * t);
    }
    if (effEnd < sBot - 0.001) {
      sValues.push(effEnd);
    }
    sValues.push(sBot);
  }

  // Precompute cross-section transforms for each ring
  const bendStrength = Math.sin(Math.min(Math.PI * 0.5, bendRad * 0.72));
  const rings: CrossSectionSample[] = sValues.map((s) => {
    const clampedSForCenter = Math.max(0, Math.min(totalH, s));
    let cy: number;
    let cz: number;
    let theta: number;
    let zoneProgress: number;

    if (s < 0) {
      // Inflated top extension extends straight up (+Y) from top of limb
      cy = topY - s;
      cz = 0;
      theta = 0;
      zoneProgress = -1;
    } else if (s > totalH) {
      // Inflated bottom extension extends straight along the bent lower limb tangent!
      const base = evaluateLimbCenterline(
        totalH,
        topY,
        jointS,
        zoneH,
        bendRad,
        bendDirection,
        refHalfD
      );
      const extra = s - totalH;
      const zSign = -bendDirection;
      cy = base.cy - extra * Math.cos(bendRad);
      cz = base.cz + zSign * extra * Math.sin(bendRad);
      theta = base.theta;
      zoneProgress = 2;
    } else {
      const pt = evaluateLimbCenterline(
        clampedSForCenter,
        topY,
        jointS,
        zoneH,
        bendRad,
        bendDirection,
        refHalfD
      );
      cy = pt.cy;
      cz = pt.cz;
      theta = pt.theta;
      zoneProgress = pt.zoneProgress;
    }

    // Subtle organic soft-fold crease at the inner joint peak (t ~ 0.5) so limbs/armor gently tuck
    // instead of bulging or self-intersecting when bent steeply!
    let innerDepthScale = 1.0;
    let outerDepthScale = 1.0;
    if (zoneProgress >= 0 && zoneProgress <= 1) {
      const bell = Math.sin(zoneProgress * Math.PI); // 0 at ends, 1 at exact elbow/knee crease
      // Gentle soft tuck on inner crease (max ~22% compression at extreme bend), subtle 4% rounding on outer
      innerDepthScale = 1.0 - 0.22 * bendStrength * bell;
      outerDepthScale = 1.0 + 0.04 * bendStrength * bell;
    }

    // Map s in [sTop, sBot] linearly to vFrac in [0, 1] matching Mojang BoxGeometry UV mapping
    const vFrac = (s - sTop) / Math.max(1e-6, sBot - sTop);
    return { s, vFrac, cy, cz, theta, innerDepthScale, outerDepthScale };
  });

  // Helper to map a local cross-section point (lx, lz) at ring `r` into 3D bone-local coordinates.
  // Local cross-section lies perpendicular to the limb centerline rotated by `r.theta` around X:
  // Normal along +Z rotates by +theta around X:
  //   dy = +lz * sin(theta)
  //   dz = +lz * cos(theta)
  const zInnerSign = -bendDirection; // +1 for elbow (inner crease is +Z front), -1 for knee (inner crease is -Z back)
  const evalRingCorner = (r: CrossSectionSample, xSign: -1 | 1, zSign: -1 | 1): [number, number, number] => {
    const isInner = zSign === zInnerSign;
    const depthScale = isInner ? r.innerDepthScale : r.outerDepthScale;
    const lx = xSign * halfW;
    const lz = zSign * halfD * depthScale;
    const sinT = Math.sin(r.theta);
    const cosT = Math.cos(r.theta);
    // Standard Three.js rotation around X by theta applied to (lx, 0, lz):
    // y' = y*cos - z*sin = -lz * sin(theta)
    // z' = y*sin + z*cos =  lz * cos(theta)
    const py = r.cy - lz * sinT;
    const pz = r.cz + lz * cosT;
    return [lx, py, pz];
  };

  // Compute Mojang pixel-exact UV rectangles for all 6 faces: [+X, -X, +Y, -Y, +Z, -Z]
  const rawRects = computeMinecraftBoxFaceRects(uvSpec);
  const faceUVs = rawRects.map((rect) => pixelRectToThreeFaceUV(rect, texWidth, texHeight));

  // Optional horizontal mirroring (Minecraft `mirror = true` swaps +X/-X faces and flips U on each face)
  const getFaceUVRect = (faceIdx: number): { u0: number; u1: number; vTop: number; vBot: number; flipY: boolean } => {
    let mappedIdx = faceIdx;
    if (mirrorX) {
      if (faceIdx === 0) mappedIdx = 1;
      else if (faceIdx === 1) mappedIdx = 0;
    }
    const arr = faceUVs[mappedIdx]; // [u0, vA, u1, vA, u0, vB, u1, vB]
    const u0 = mirrorX ? arr[2] : arr[0];
    const u1 = mirrorX ? arr[0] : arr[2];
    const vTop = arr[1];
    const vBot = arr[5];
    return { u0, u1, vTop, vBot, flipY: Boolean(rawRects[mappedIdx].flipY) };
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  const pushVertex = (p: [number, number, number], u: number, v: number) => {
    positions.push(p[0], p[1], p[2]);
    uvs.push(u, v);
  };

  // Build the 4 vertical faces subdivided across all rings, keeping exact outward CCW winding!
  // Face corner definitions (leftCol, rightCol) when looking at the face from outside:
  // 0: +X (Left side):  leftCol=(+1,+1), rightCol=(+1,-1)
  // 1: -X (Right side): leftCol=(-1,-1), rightCol=(-1,+1)
  // 4: +Z (Front):      leftCol=(-1,+1), rightCol=(+1,+1)
  // 5: -Z (Back):       leftCol=(+1,-1), rightCol=(-1,-1)
  const sideFaceDefs: Array<{
    faceIdx: number;
    left: [-1 | 1, -1 | 1];
    right: [-1 | 1, -1 | 1];
  }> = [
    { faceIdx: 0, left: [1, 1], right: [1, -1] },
    { faceIdx: 1, left: [-1, -1], right: [-1, 1] },
    { faceIdx: 4, left: [-1, 1], right: [1, 1] },
    { faceIdx: 5, left: [1, -1], right: [-1, -1] },
  ];

  for (const def of sideFaceDefs) {
    const uv = getFaceUVRect(def.faceIdx);
    const baseVertex = vertexOffset;

    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const v = uv.vTop + (uv.vBot - uv.vTop) * r.vFrac;
      const pL = evalRingCorner(r, def.left[0], def.left[1]);
      const pR = evalRingCorner(r, def.right[0], def.right[1]);
      pushVertex(pL, uv.u0, v);
      pushVertex(pR, uv.u1, v);
      vertexOffset += 2;
    }

    for (let i = 0; i < rings.length - 1; i++) {
      const tl = baseVertex + i * 2;
      const tr = baseVertex + i * 2 + 1;
      const bl = baseVertex + (i + 1) * 2;
      const br = baseVertex + (i + 1) * 2 + 1;
      // Outward CCW triangles: (tl, bl, tr) and (bl, br, tr)
      indices.push(tl, bl, tr, bl, br, tr);
    }
  }

  // 2: +Y (Top cap at rings[0])
  // Viewed from +Y looking down (-Y): TL=(-1,-1), TR=(+1,-1), BL=(-1,+1), BR=(+1,+1)
  {
    const uv = getFaceUVRect(2);
    const rTop = rings[0];
    const base = vertexOffset;
    pushVertex(evalRingCorner(rTop, -1, -1), uv.u0, uv.vTop);
    pushVertex(evalRingCorner(rTop, 1, -1), uv.u1, uv.vTop);
    pushVertex(evalRingCorner(rTop, -1, 1), uv.u0, uv.vBot);
    pushVertex(evalRingCorner(rTop, 1, 1), uv.u1, uv.vBot);
    vertexOffset += 4;
    indices.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
  }

  // 3: -Y (Bottom cap at rings[rings.length - 1])
  // Viewed from -Y looking up (+Y): TL=(-1,+1), TR=(+1,+1), BL=(-1,-1), BR=(+1,-1)
  {
    const uv = getFaceUVRect(3);
    const rBot = rings[rings.length - 1];
    const base = vertexOffset;
    pushVertex(evalRingCorner(rBot, -1, 1), uv.u0, uv.vTop);
    pushVertex(evalRingCorner(rBot, 1, 1), uv.u1, uv.vTop);
    pushVertex(evalRingCorner(rBot, -1, -1), uv.u0, uv.vBot);
    pushVertex(evalRingCorner(rBot, 1, -1), uv.u1, uv.vBot);
    vertexOffset += 4;
    indices.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
