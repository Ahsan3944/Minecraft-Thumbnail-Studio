import * as THREE from 'three';
import type {
  BoneName,
  MobBoneRotations,
  MobCombatEffect,
  MobEntity,
  MobEquippedItem,
  MobPosePresetId,
  MobType,
  Vec3,
} from '../types/studio';
import { computeMinecraftBoxUVArray, MC_PIXEL, type BoxUVSpec } from './minecraftSkinUV';
import {
  mojangTextureUrl,
  OFFICIAL_ENTITY_TEXTURE_FILES,
  OFFICIAL_ITEM_TEXTURE_FILES,
  OFFICIAL_PARTICLE_TEXTURE_FILES,
} from './officialMojangAssets';
import {
  buildCatalogAssetMesh,
  getCatalogAssetById,
  type OfficialTextureLookup,
} from './assetCatalog';
import { applyEnchantmentOverlayToGroup } from './enchantmentShader';
import { buildExtrudedSpriteMesh } from './minecraftItemExtruder';
import {
  evaluateMobBehaviorState,
  getOfficialParticleSpriteSpec,
  type MobParticleStyle,
} from './mobBehaviorEngine';

export type MobBoneName = keyof MobBoneRotations;
export type MobCategory = 'Hostile' | 'Neutral' | 'Passive' | 'Boss';

export interface MobPartBox {
  bone: MobBoneName;
  /** Dimensions in official Minecraft pixels (1px = 1/16 block) */
  w: number;
  h: number;
  d: number;
  /** Box center offset in pixels relative to its bone pivot */
  offset: Vec3;
  /** Exact Mojang entity texture box UV coordinate (u, v, w, h, d) */
  uv: BoxUVSpec;
  /** Optional local Euler rotation in degrees [rx, ry, rz] */
  rotationDeg?: Vec3;
  /** Optional uniform pixel inflation (e.g. outer layer +0.5px, sheep wool +1.5px) */
  inflate?: number;
  /** Texture layer: 'main' uses mob's main Mojang PNG, 'overlay' uses overlayTextureKey */
  layer?: 'main' | 'overlay';
  /** Render emissively (glowing eyes, warden bioluminescence, charged creeper aura) */
  emissive?: boolean;
  /** Render translucent (slime jelly, charged creeper shell, breeze wind) */
  transparent?: boolean;
  opacity?: number;
  /** Only render when variantToggle is ON (e.g. charged creeper aura) or OFF (e.g. unsheared sheep wool) */
  onlyWhenVariant?: boolean;
  hideWhenVariant?: boolean;
  /** Hide adult-only parts when rendered in Baby Mob form (e.g. Goat horns) */
  hideInBaby?: boolean;
  /** Behavior tags for official Mojang state articulation */
  isFoldedArm?: boolean;
  isNose?: boolean;
  isEndermanSkull?: boolean;
  isDragonJaw?: boolean;
}

export interface MobModelBlueprint {
  /** Official Mojang bone pivot positions in pixels (Y=0 is ground) */
  pivots: Record<MobBoneName, Vec3>;
  /** Overall scale multiplier to match exact official Minecraft entity height in blocks */
  modelScale: number;
  /** Optional initial preview pose rotations in degrees for the library thumbnail */
  previewBoneRotations?: Partial<Record<MobBoneName, Vec3>>;
  parts: MobPartBox[];
}

export interface MobCatalogDef {
  type: MobType;
  name: string;
  category: MobCategory;
  /** Official Minecraft Java Edition hitbox height in blocks */
  heightBlocks: number;
  /** Official Minecraft Java Edition hitbox width in blocks */
  widthBlocks: number;
  /** Official Minecraft Java Edition max health points (HP) */
  maxHealth: number;
  /** Official Mojang entity texture key in OFFICIAL_ENTITY_TEXTURE_FILES */
  textureKey: string;
  /** Optional secondary Mojang overlay texture key (eyes, wool, outer layer, aura) */
  overlayTextureKey?: string;
  /** Official Mojang entity PNG texture width & height in pixels */
  texW: number;
  texH: number;
  /** Optional overlay texture dimensions when overlayTextureKey differs from main texture */
  overlayTexW?: number;
  overlayTexH?: number;
  variantLabel: string;
  defaultAccentColor: string;
  blueprint: MobModelBlueprint;
}

// ---------------------------------------------------------------------------
// Reusable Official Mojang ModelPart Blueprints
// ---------------------------------------------------------------------------

function makeHumanoidBlueprint(opts: {
  is64x64: boolean;
  /** Official Mojang zombie/husk 64x64 textures leave v=32..63 transparent and mirror right arm/leg UVs! */
  legacyMirrorLeftLimbs?: boolean;
  slimLimbs?: boolean;
  modelScale?: number;
  hasHatLayer?: boolean;
  hasDrownedOuter?: boolean;
  zombieArmsForward?: boolean;
  piglinHead?: boolean;
  omitRightEar?: boolean;
}): MobModelBlueprint {
  const armW = opts.slimLimbs ? 2 : 4;
  const armD = opts.slimLimbs ? 2 : 4;
  const legW = opts.slimLimbs ? 2 : 4;
  const legD = opts.slimLimbs ? 2 : 4;
  const armX = opts.slimLimbs ? 5 : 6;
  const legX = opts.slimLimbs ? 2 : 2;
  const useSeparateLeftUVs = opts.is64x64 && !opts.legacyMirrorLeftLimbs;
  const leftArmUV: BoxUVSpec = useSeparateLeftUVs
    ? { u: 32, v: 48, w: armW, h: 12, d: armD }
    : { u: 40, v: 16, w: armW, h: 12, d: armD };
  const leftLegUV: BoxUVSpec = useSeparateLeftUVs
    ? { u: 16, v: 48, w: legW, h: 12, d: legD }
    : { u: 0, v: 16, w: legW, h: 12, d: legD };

  const parts: MobPartBox[] = [];

  if (opts.piglinHead) {
    parts.push(
      { bone: 'head', w: 10, h: 8, d: 8, offset: [0, 4, 0], uv: { u: 0, v: 0, w: 10, h: 8, d: 8 } },
      { bone: 'head', w: 4, h: 4, d: 1, offset: [0, 2, 4.5], uv: { u: 31, v: 1, w: 4, h: 4, d: 1 } }
    );
    if (!opts.omitRightEar) {
      parts.push({
        bone: 'head',
        w: 1,
        h: 5,
        d: 4,
        offset: [-5.5, 4.5, 0],
        uv: { u: 39, v: 6, w: 1, h: 5, d: 4 },
        rotationDeg: [0, 0, 24],
      });
    }
    parts.push({
      bone: 'head',
      w: 1,
      h: 5,
      d: 4,
      offset: [5.5, 4.5, 0],
      uv: { u: 51, v: 6, w: 1, h: 5, d: 4 },
      rotationDeg: [0, 0, -24],
    });
  } else {
    parts.push({
      bone: 'head',
      w: 8,
      h: 8,
      d: 8,
      offset: [0, 4, 0],
      uv: { u: 0, v: 0, w: 8, h: 8, d: 8 },
    });
    if (opts.hasHatLayer) {
      parts.push({
        bone: 'head',
        w: 8,
        h: 8,
        d: 8,
        offset: [0, 4, 0],
        uv: { u: 32, v: 0, w: 8, h: 8, d: 8 },
        inflate: 0.45,
      });
    }
  }

  parts.push(
    { bone: 'body', w: 8, h: 12, d: 4, offset: [0, 6, 0], uv: { u: 16, v: 16, w: 8, h: 12, d: 4 } },
    {
      bone: 'rightArm',
      w: armW,
      h: 12,
      d: armD,
      offset: [0, -4, 0],
      uv: { u: 40, v: 16, w: armW, h: 12, d: armD },
    },
    {
      bone: 'leftArm',
      w: armW,
      h: 12,
      d: armD,
      offset: [0, -4, 0],
      uv: leftArmUV,
    },
    {
      bone: 'rightLeg',
      w: legW,
      h: 12,
      d: legD,
      offset: [0, -6, 0],
      uv: { u: 0, v: 16, w: legW, h: 12, d: legD },
    },
    {
      bone: 'leftLeg',
      w: legW,
      h: 12,
      d: legD,
      offset: [0, -6, 0],
      uv: leftLegUV,
    }
  );

  if (opts.hasDrownedOuter) {
    parts.push(
      {
        bone: 'head',
        w: 8,
        h: 8,
        d: 8,
        offset: [0, 4, 0],
        uv: { u: 0, v: 0, w: 8, h: 8, d: 8 },
        inflate: 0.35,
        layer: 'overlay',
      },
      {
        bone: 'body',
        w: 8,
        h: 12,
        d: 4,
        offset: [0, 6, 0],
        uv: { u: 16, v: 16, w: 8, h: 12, d: 4 },
        inflate: 0.35,
        layer: 'overlay',
      },
      {
        bone: 'rightArm',
        w: 4,
        h: 12,
        d: 4,
        offset: [0, -4, 0],
        uv: { u: 40, v: 16, w: 4, h: 12, d: 4 },
        inflate: 0.35,
        layer: 'overlay',
      },
      {
        bone: 'leftArm',
        w: 4,
        h: 12,
        d: 4,
        offset: [0, -4, 0],
        uv: { u: 32, v: 48, w: 4, h: 12, d: 4 },
        inflate: 0.35,
        layer: 'overlay',
      },
      {
        bone: 'rightLeg',
        w: 4,
        h: 12,
        d: 4,
        offset: [0, -6, 0],
        uv: { u: 0, v: 16, w: 4, h: 12, d: 4 },
        inflate: 0.35,
        layer: 'overlay',
      },
      {
        bone: 'leftLeg',
        w: 4,
        h: 12,
        d: 4,
        offset: [0, -6, 0],
        uv: { u: 16, v: 48, w: 4, h: 12, d: 4 },
        inflate: 0.35,
        layer: 'overlay',
      }
    );
  }

  return {
    pivots: {
      head: [0, 24, 0],
      body: [0, 12, 0],
      rightArm: [-armX, 22, 0],
      leftArm: [armX, 22, 0],
      rightLeg: [-legX, 12, 0],
      leftLeg: [legX, 12, 0],
    },
    modelScale: opts.modelScale ?? 0.975,
    previewBoneRotations: opts.zombieArmsForward
      ? { rightArm: [-80, 0, 0], leftArm: [-80, 0, 0] }
      : undefined,
    parts,
  };
}

function makeVillagerIllagerBlueprint(opts: {
  foldedArms: boolean;
  hasWitchHat?: boolean;
  includeCoat?: boolean;
}): MobModelBlueprint {
  const parts: MobPartBox[] = [
    { bone: 'head', w: 8, h: 10, d: 8, offset: [0, 5, 0], uv: { u: 0, v: 0, w: 8, h: 10, d: 8 } },
    { bone: 'head', w: 2, h: 4, d: 2, offset: [0, 2, 5], uv: { u: 24, v: 0, w: 2, h: 4, d: 2 }, isNose: true },
    { bone: 'body', w: 8, h: 12, d: 6, offset: [0, 6, 0], uv: { u: 16, v: 20, w: 8, h: 12, d: 6 } },
    ...(opts.includeCoat !== false
      ? [
          {
            bone: 'body' as MobBoneName,
            w: 8,
            h: 20,
            d: 6,
            offset: [0, 2, 0] as Vec3,
            uv: { u: 0, v: 38, w: 8, h: 20, d: 6 },
            inflate: 0.5,
          },
        ]
      : []),
    { bone: 'rightLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 22, w: 4, h: 12, d: 4 } },
    { bone: 'leftLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 22, w: 4, h: 12, d: 4 } },
  ];

  if (opts.foldedArms) {
    parts.push(
      {
        bone: 'body',
        w: 4,
        h: 8,
        d: 4,
        offset: [-6, 7, 2],
        uv: { u: 44, v: 22, w: 4, h: 8, d: 4 },
        rotationDeg: [-42, 0, 0],
        isFoldedArm: true,
      },
      {
        bone: 'body',
        w: 4,
        h: 8,
        d: 4,
        offset: [6, 7, 2],
        uv: { u: 44, v: 22, w: 4, h: 8, d: 4 },
        rotationDeg: [-42, 0, 0],
        isFoldedArm: true,
      },
      {
        bone: 'body',
        w: 8,
        h: 4,
        d: 4,
        offset: [0, 5.5, 4.5],
        uv: { u: 40, v: 38, w: 8, h: 4, d: 4 },
        rotationDeg: [-42, 0, 0],
        isFoldedArm: true,
      }
    );
  } else {
    parts.push(
      {
        bone: 'rightArm',
        w: 4,
        h: 12,
        d: 4,
        offset: [0, -4, 0],
        uv: { u: 40, v: 46, w: 4, h: 12, d: 4 },
      },
      {
        bone: 'leftArm',
        w: 4,
        h: 12,
        d: 4,
        offset: [0, -4, 0],
        uv: { u: 40, v: 46, w: 4, h: 12, d: 4 },
      }
    );
  }

  if (opts.hasWitchHat) {
    parts.push(
      { bone: 'head', w: 10, h: 2, d: 10, offset: [0, 10, 0], uv: { u: 0, v: 64, w: 10, h: 2, d: 10 } },
      {
        bone: 'head',
        w: 7,
        h: 4,
        d: 7,
        offset: [0, 13, -0.5],
        uv: { u: 0, v: 76, w: 7, h: 4, d: 7 },
        rotationDeg: [-4, 0, -2],
      },
      {
        bone: 'head',
        w: 4,
        h: 4,
        d: 4,
        offset: [0, 16.5, -1.2],
        uv: { u: 0, v: 87, w: 4, h: 4, d: 4 },
        rotationDeg: [-8, 0, -4],
      }
    );
  }

  return {
    pivots: {
      head: [0, 24, 0],
      body: [0, 12, 0],
      rightArm: [-6, 22, 0],
      leftArm: [6, 22, 0],
      rightLeg: [-2, 12, 0],
      leftLeg: [2, 12, 0],
    },
    modelScale: 0.94,
    parts,
  };
}

function makeSpiderBlueprint(modelScale: number): MobModelBlueprint {
  const legs: MobPartBox[] = [];
  const zAngles = [34, 14, -14, -34];
  for (let i = 0; i < 4; i++) {
    const zOff = 3 - i * 2.1;
    const yaw = zAngles[i];
    legs.push(
      {
        bone: i % 2 === 0 ? 'rightLeg' : 'rightArm',
        w: 16,
        h: 2,
        d: 2,
        offset: [-9, 1, zOff],
        uv: { u: 18, v: 0, w: 16, h: 2, d: 2 },
        rotationDeg: [0, yaw, 28],
      },
      {
        bone: i % 2 === 0 ? 'leftLeg' : 'leftArm',
        w: 16,
        h: 2,
        d: 2,
        offset: [9, 1, zOff],
        uv: { u: 18, v: 0, w: 16, h: 2, d: 2 },
        rotationDeg: [0, -yaw, -28],
      }
    );
  }

  return {
    pivots: {
      head: [0, 9, 4],
      body: [0, 9, 0],
      rightArm: [0, 6, 0],
      leftArm: [0, 6, 0],
      rightLeg: [0, 6, 0],
      leftLeg: [0, 6, 0],
    },
    modelScale,
    parts: [
      { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 0, 3], uv: { u: 32, v: 4, w: 8, h: 8, d: 8 } },
      {
        bone: 'head',
        w: 8,
        h: 8,
        d: 8,
        offset: [0, 0, 3],
        uv: { u: 32, v: 4, w: 8, h: 8, d: 8 },
        inflate: 0.1,
        layer: 'overlay',
        emissive: true,
      },
      { bone: 'body', w: 6, h: 6, d: 6, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 6, h: 6, d: 6 } },
      { bone: 'body', w: 10, h: 8, d: 12, offset: [0, 0, -9], uv: { u: 0, v: 12, w: 10, h: 8, d: 12 } },
      ...legs,
    ],
  };
}

function makeGuardianBlueprint(modelScale: number): MobModelBlueprint {
  const spikes: MobPartBox[] = [];
  const dirs: Array<[Vec3, Vec3]> = [
    [[0, 7, 4], [45, 0, 0]],
    [[0, 7, -4], [-45, 0, 0]],
    [[0, -7, 4], [135, 0, 0]],
    [[0, -7, -4], [-135, 0, 0]],
    [[7, 4, 0], [0, 0, -45]],
    [[-7, 4, 0], [0, 0, 45]],
    [[7, -4, 0], [0, 0, -135]],
    [[-7, -4, 0], [0, 0, 135]],
  ];
  for (const [offset, rotationDeg] of dirs) {
    spikes.push({
      bone: 'body',
      w: 2,
      h: 9,
      d: 2,
      offset,
      uv: { u: 0, v: 0, w: 2, h: 9, d: 2 },
      rotationDeg,
    });
  }
  return {
    pivots: {
      head: [0, 12, 0],
      body: [0, 12, 0],
      rightArm: [0, 12, 0],
      leftArm: [0, 12, 0],
      rightLeg: [0, 12, -8],
      leftLeg: [0, 12, -14],
    },
    modelScale,
    parts: [
      { bone: 'body', w: 12, h: 12, d: 12, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 12, h: 12, d: 12 } },
      { bone: 'head', w: 12, h: 12, d: 16, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 12, h: 12, d: 16 }, inflate: -0.05 },
      { bone: 'rightLeg', w: 4, h: 4, d: 8, offset: [0, 0, -2], uv: { u: 40, v: 0, w: 4, h: 4, d: 8 } },
      { bone: 'leftLeg', w: 3, h: 3, d: 7, offset: [0, 0, -3], uv: { u: 0, v: 54, w: 3, h: 3, d: 7 } },
      { bone: 'leftLeg', w: 2, h: 6, d: 6, offset: [0, 0, -8], uv: { u: 41, v: 32, w: 2, h: 6, d: 6 } },
      ...spikes,
    ],
  };
}

// ---------------------------------------------------------------------------
// Complete Official Mojang Java Edition 1.21.4 Mob Catalog (44 Mobs)
// ---------------------------------------------------------------------------

export const MOB_CATALOG: MobCatalogDef[] = [
  // ===================== HOSTILE MOBS =====================
  {
    type: 'creeper',
    name: 'Creeper',
    category: 'Hostile',
    heightBlocks: 1.7,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'creeper',
    overlayTextureKey: 'creeper_armor',
    texW: 64,
    texH: 32,
    variantLabel: 'Charged Creeper Aura',
    defaultAccentColor: '#38BDF8',
    blueprint: {
      pivots: {
        head: [0, 18, 0],
        body: [0, 12, 0],
        rightArm: [-2, 6, 4],
        leftArm: [2, 6, 4],
        rightLeg: [-2, 6, -4],
        leftLeg: [2, 6, -4],
      },
      modelScale: 1.04,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 4, 0], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 } },
        { bone: 'body', w: 8, h: 12, d: 4, offset: [0, 0, 0], uv: { u: 16, v: 16, w: 8, h: 12, d: 4 } },
        { bone: 'rightArm', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
        { bone: 'leftArm', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
        // Official Charged Creeper Armor overlay
        {
          bone: 'head',
          w: 8,
          h: 8,
          d: 8,
          offset: [0, 4, 0],
          uv: { u: 0, v: 0, w: 8, h: 8, d: 8 },
          inflate: 1.8,
          layer: 'overlay',
          emissive: true,
          transparent: true,
          opacity: 0.65,
          onlyWhenVariant: true,
        },
        {
          bone: 'body',
          w: 8,
          h: 12,
          d: 4,
          offset: [0, 0, 0],
          uv: { u: 16, v: 16, w: 8, h: 12, d: 4 },
          inflate: 1.8,
          layer: 'overlay',
          emissive: true,
          transparent: true,
          opacity: 0.65,
          onlyWhenVariant: true,
        },
      ],
    },
  },
  {
    type: 'zombie',
    name: 'Zombie',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'zombie',
    texW: 64,
    texH: 64,
    variantLabel: 'Aggressive Arms',
    defaultAccentColor: '#5B8731',
    blueprint: makeHumanoidBlueprint({
      is64x64: true,
      legacyMirrorLeftLimbs: true,
      zombieArmsForward: true,
      modelScale: 0.975,
    }),
  },
  {
    type: 'husk',
    name: 'Husk',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'husk',
    texW: 64,
    texH: 64,
    variantLabel: 'Desert Stalker',
    defaultAccentColor: '#C2A86E',
    blueprint: makeHumanoidBlueprint({
      is64x64: true,
      legacyMirrorLeftLimbs: true,
      zombieArmsForward: true,
      modelScale: 1.03,
    }),
  },
  {
    type: 'drowned',
    name: 'Drowned',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'drowned',
    overlayTextureKey: 'drowned_outer_layer',
    texW: 64,
    texH: 64,
    variantLabel: 'Seaweed Outer Layer',
    defaultAccentColor: '#2DD4BF',
    blueprint: makeHumanoidBlueprint({
      is64x64: true,
      hasDrownedOuter: true,
      zombieArmsForward: true,
      modelScale: 0.975,
    }),
  },
  {
    type: 'skeleton',
    name: 'Skeleton',
    category: 'Hostile',
    heightBlocks: 1.99,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'skeleton',
    texW: 64,
    texH: 32,
    variantLabel: 'Bow Aim Stance',
    defaultAccentColor: '#E2E8F0',
    blueprint: makeHumanoidBlueprint({ is64x64: false, slimLimbs: true, modelScale: 0.995 }),
  },
  {
    type: 'stray',
    name: 'Stray',
    category: 'Hostile',
    heightBlocks: 1.99,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'stray',
    texW: 64,
    texH: 32,
    variantLabel: 'Frost Archer',
    defaultAccentColor: '#93C5FD',
    blueprint: makeHumanoidBlueprint({ is64x64: false, slimLimbs: true, modelScale: 0.995 }),
  },
  {
    type: 'bogged',
    name: 'Bogged',
    category: 'Hostile',
    heightBlocks: 1.99,
    widthBlocks: 0.6,
    maxHealth: 16,
    textureKey: 'bogged',
    texW: 64,
    texH: 32,
    variantLabel: 'Swamp Moss',
    defaultAccentColor: '#65A30D',
    blueprint: makeHumanoidBlueprint({ is64x64: false, slimLimbs: true, modelScale: 0.995 }),
  },
  {
    type: 'wither_skeleton',
    name: 'Wither Skeleton',
    category: 'Hostile',
    heightBlocks: 2.4,
    widthBlocks: 0.7,
    maxHealth: 20,
    textureKey: 'wither_skeleton',
    texW: 64,
    texH: 32,
    variantLabel: 'Nether Fortress Guard',
    defaultAccentColor: '#52525B',
    blueprint: makeHumanoidBlueprint({ is64x64: false, slimLimbs: true, modelScale: 1.2 }),
  },
  {
    type: 'spider',
    name: 'Spider',
    category: 'Hostile',
    heightBlocks: 0.9,
    widthBlocks: 1.4,
    maxHealth: 16,
    textureKey: 'spider',
    overlayTextureKey: 'spider_eyes',
    texW: 64,
    texH: 32,
    variantLabel: 'Glowing Red Eyes',
    defaultAccentColor: '#EF4444',
    blueprint: makeSpiderBlueprint(1.0),
  },
  {
    type: 'cave_spider',
    name: 'Cave Spider',
    category: 'Hostile',
    heightBlocks: 0.5,
    widthBlocks: 0.7,
    maxHealth: 12,
    textureKey: 'cave_spider',
    overlayTextureKey: 'spider_eyes',
    texW: 64,
    texH: 32,
    variantLabel: 'Venomous Eyes',
    defaultAccentColor: '#0F766E',
    blueprint: makeSpiderBlueprint(0.7),
  },
  {
    type: 'blaze',
    name: 'Blaze',
    category: 'Hostile',
    heightBlocks: 1.8,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'blaze',
    texW: 64,
    texH: 32,
    variantLabel: 'Fire Rods Flare',
    defaultAccentColor: '#F59E0B',
    blueprint: {
      pivots: {
        head: [0, 22, 0],
        body: [0, 14, 0],
        rightArm: [0, 16, 0],
        leftArm: [0, 16, 0],
        rightLeg: [0, 8, 0],
        leftLeg: [0, 8, 0],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 2, 0], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 } },
        // Upper 4 rods
        { bone: 'rightArm', w: 2, h: 8, d: 2, offset: [8, 4, 0], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'rightArm', w: 2, h: 8, d: 2, offset: [-8, 4, 0], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'leftArm', w: 2, h: 8, d: 2, offset: [0, 4, 8], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'leftArm', w: 2, h: 8, d: 2, offset: [0, 4, -8], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        // Middle 4 rods
        { bone: 'body', w: 2, h: 8, d: 2, offset: [5, -1, 5], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'body', w: 2, h: 8, d: 2, offset: [-5, -1, 5], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'body', w: 2, h: 8, d: 2, offset: [5, -1, -5], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'body', w: 2, h: 8, d: 2, offset: [-5, -1, -5], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        // Lower 4 rods
        { bone: 'rightLeg', w: 2, h: 8, d: 2, offset: [3, -2, 0], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 8, d: 2, offset: [-3, -2, 0], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 8, d: 2, offset: [0, -2, 3], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 8, d: 2, offset: [0, -2, -3], uv: { u: 0, v: 16, w: 2, h: 8, d: 2 } },
      ],
    },
  },
  {
    type: 'breeze',
    name: 'Breeze',
    category: 'Hostile',
    heightBlocks: 1.77,
    widthBlocks: 0.6,
    maxHealth: 30,
    textureKey: 'breeze',
    overlayTextureKey: 'breeze_wind',
    texW: 32,
    texH: 32,
    overlayTexW: 128,
    overlayTexH: 128,
    variantLabel: 'Wind Swirl',
    defaultAccentColor: '#93C5FD',
    blueprint: {
      pivots: {
        head: [0, 20, 0],
        body: [0, 12, 0],
        rightArm: [0, 12, 0],
        leftArm: [0, 12, 0],
        rightLeg: [0, 6, 0],
        leftLeg: [0, 6, 0],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 4, 0], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 } },
        { bone: 'body', w: 2, h: 16, d: 2, offset: [0, 0, 0], uv: { u: 0, v: 17, w: 2, h: 8, d: 2 } },
        { bone: 'rightArm', w: 2, h: 8, d: 2, offset: [5, 2, 0], uv: { u: 0, v: 17, w: 2, h: 8, d: 2 }, rotationDeg: [0, 0, 14] },
        { bone: 'leftArm', w: 2, h: 8, d: 2, offset: [-5, 2, 0], uv: { u: 0, v: 17, w: 2, h: 8, d: 2 }, rotationDeg: [0, 0, -14] },
        // Official Mojang breeze_wind.png (128x128) wind_top, wind_mid & wind_bottom tornado swirl!
        { bone: 'rightLeg', w: 18, h: 8, d: 18, offset: [0, 10, 0], uv: { u: 0, v: 0, w: 18, h: 8, d: 18 }, layer: 'overlay', transparent: true, opacity: 0.78 },
        { bone: 'rightLeg', w: 12, h: 6, d: 12, offset: [0, 4, 0], uv: { u: 74, v: 28, w: 12, h: 6, d: 12 }, layer: 'overlay', transparent: true, opacity: 0.74 },
        { bone: 'leftLeg', w: 6, h: 6, d: 6, offset: [0, -1, 0], uv: { u: 1, v: 83, w: 6, h: 6, d: 6 }, layer: 'overlay', transparent: true, opacity: 0.7 },
      ],
    },
  },
  {
    type: 'ghast',
    name: 'Ghast',
    category: 'Hostile',
    heightBlocks: 4.0,
    widthBlocks: 4.0,
    maxHealth: 10,
    textureKey: 'ghast',
    texW: 64,
    texH: 32,
    variantLabel: 'Hovering Height',
    defaultAccentColor: '#F8FAFC',
    blueprint: {
      pivots: {
        head: [0, 16, 0],
        body: [0, 16, 0],
        rightArm: [-4, 8, 4],
        leftArm: [4, 8, 4],
        rightLeg: [-4, 8, -4],
        leftLeg: [4, 8, -4],
      },
      modelScale: 2.2,
      parts: [
        { bone: 'head', w: 16, h: 16, d: 16, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 16, h: 16, d: 16 } },
        { bone: 'rightArm', w: 2, h: 10, d: 2, offset: [-1, -5, 1], uv: { u: 0, v: 0, w: 2, h: 10, d: 2 } },
        { bone: 'rightArm', w: 2, h: 8, d: 2, offset: [3, -4, 1], uv: { u: 0, v: 0, w: 2, h: 8, d: 2 } },
        { bone: 'leftArm', w: 2, h: 11, d: 2, offset: [1, -5.5, 1], uv: { u: 0, v: 0, w: 2, h: 11, d: 2 } },
        { bone: 'leftArm', w: 2, h: 9, d: 2, offset: [-3, -4.5, -1], uv: { u: 0, v: 0, w: 2, h: 9, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 9, d: 2, offset: [-1, -4.5, -1], uv: { u: 0, v: 0, w: 2, h: 9, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 12, d: 2, offset: [3, -6, 0], uv: { u: 0, v: 0, w: 2, h: 12, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 10, d: 2, offset: [1, -5, -1], uv: { u: 0, v: 0, w: 2, h: 10, d: 2 } },
      ],
    },
  },
  {
    type: 'slime',
    name: 'Slime',
    category: 'Hostile',
    heightBlocks: 2.04,
    widthBlocks: 2.04,
    maxHealth: 16,
    textureKey: 'slime',
    texW: 64,
    texH: 32,
    variantLabel: 'Translucent Outer Jelly',
    defaultAccentColor: '#4ADE80',
    blueprint: {
      pivots: {
        head: [0, 4, 0],
        body: [0, 4, 0],
        rightArm: [0, 4, 0],
        leftArm: [0, 4, 0],
        rightLeg: [0, 4, 0],
        leftLeg: [0, 4, 0],
      },
      modelScale: 2.4,
      parts: [
        { bone: 'body', w: 6, h: 6, d: 6, offset: [0, 0, 0], uv: { u: 0, v: 16, w: 6, h: 6, d: 6 } },
        { bone: 'head', w: 2, h: 2, d: 2, offset: [-1.8, 0.8, 2.3], uv: { u: 32, v: 0, w: 2, h: 2, d: 2 } },
        { bone: 'head', w: 2, h: 2, d: 2, offset: [1.8, 0.8, 2.3], uv: { u: 32, v: 4, w: 2, h: 2, d: 2 } },
        { bone: 'head', w: 1, h: 1, d: 1, offset: [0.5, -1.2, 2.6], uv: { u: 32, v: 8, w: 1, h: 1, d: 1 } },
        {
          bone: 'body',
          w: 8,
          h: 8,
          d: 8,
          offset: [0, 0, 0],
          uv: { u: 0, v: 0, w: 8, h: 8, d: 8 },
          transparent: true,
          opacity: 0.62,
        },
      ],
    },
  },
  {
    type: 'magma_cube',
    name: 'Magma Cube',
    category: 'Hostile',
    heightBlocks: 2.04,
    widthBlocks: 2.04,
    maxHealth: 16,
    textureKey: 'magma_cube',
    texW: 64,
    texH: 64,
    variantLabel: 'Accordion Jump Split',
    defaultAccentColor: '#F97316',
    blueprint: {
      pivots: {
        head: [0, 6, 0],
        body: [0, 4, 0],
        rightArm: [0, 4, 0],
        leftArm: [0, 4, 0],
        rightLeg: [0, 4, 0],
        leftLeg: [0, 4, 0],
      },
      modelScale: 2.4,
      parts: [
        { bone: 'body', w: 4, h: 4, d: 4, offset: [0, 0, 0], uv: { u: 0, v: 16, w: 4, h: 4, d: 4 }, emissive: true },
        { bone: 'head', w: 8, h: 2, d: 8, offset: [0, 1, 0], uv: { u: 0, v: 0, w: 8, h: 2, d: 8 } },
        { bone: 'head', w: 8, h: 2, d: 8, offset: [0, -1, 0], uv: { u: 0, v: 10, w: 8, h: 2, d: 8 } },
        { bone: 'body', w: 8, h: 2, d: 8, offset: [0, -1, 0], uv: { u: 24, v: 10, w: 8, h: 2, d: 8 } },
        { bone: 'body', w: 8, h: 2, d: 8, offset: [0, -3, 0], uv: { u: 0, v: 24, w: 8, h: 2, d: 8 } },
      ],
    },
  },
  {
    type: 'phantom',
    name: 'Phantom',
    category: 'Hostile',
    heightBlocks: 0.5,
    widthBlocks: 0.9,
    maxHealth: 20,
    textureKey: 'phantom',
    texW: 64,
    texH: 64,
    variantLabel: 'Dive Wings',
    defaultAccentColor: '#3B82F6',
    blueprint: {
      pivots: {
        head: [0, 10, 5],
        body: [0, 10, 0],
        rightArm: [-3, 10.5, 0],
        leftArm: [3, 10.5, 0],
        rightLeg: [0, 10, -5],
        leftLeg: [0, 10, -10],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 7, h: 3, d: 5, offset: [0, -0.5, 2], uv: { u: 0, v: 0, w: 7, h: 3, d: 5 } },
        { bone: 'body', w: 5, h: 3, d: 9, offset: [0, 0, 0], uv: { u: 0, v: 8, w: 5, h: 3, d: 9 } },
        { bone: 'rightArm', w: 6, h: 2, d: 9, offset: [-3, 0, 0], uv: { u: 23, v: 12, w: 6, h: 2, d: 9 } },
        { bone: 'rightArm', w: 11, h: 1, d: 9, offset: [-11.5, -0.5, 0], uv: { u: 16, v: 24, w: 11, h: 1, d: 9 }, rotationDeg: [0, 0, 10] },
        { bone: 'leftArm', w: 6, h: 2, d: 9, offset: [3, 0, 0], uv: { u: 23, v: 12, w: 6, h: 2, d: 9 } },
        { bone: 'leftArm', w: 11, h: 1, d: 9, offset: [11.5, -0.5, 0], uv: { u: 16, v: 24, w: 11, h: 1, d: 9 }, rotationDeg: [0, 0, -10] },
        { bone: 'rightLeg', w: 3, h: 2, d: 6, offset: [0, 0, -3], uv: { u: 3, v: 20, w: 3, h: 2, d: 6 } },
        { bone: 'leftLeg', w: 1, h: 1, d: 6, offset: [0, -0.5, -3], uv: { u: 4, v: 29, w: 1, h: 1, d: 6 } },
      ],
    },
  },
  {
    type: 'guardian',
    name: 'Guardian',
    category: 'Hostile',
    heightBlocks: 0.85,
    widthBlocks: 0.85,
    maxHealth: 30,
    textureKey: 'guardian',
    texW: 64,
    texH: 64,
    variantLabel: 'Extended Spikes',
    defaultAccentColor: '#2DD4BF',
    blueprint: makeGuardianBlueprint(1.0),
  },
  {
    type: 'shulker',
    name: 'Shulker',
    category: 'Hostile',
    heightBlocks: 1.0,
    widthBlocks: 1.0,
    maxHealth: 30,
    textureKey: 'shulker',
    texW: 64,
    texH: 64,
    variantLabel: 'Open Shell Lid',
    defaultAccentColor: '#A855F7',
    blueprint: {
      pivots: {
        head: [0, 9, 0],
        body: [0, 4, 0],
        rightArm: [0, 12, 0],
        leftArm: [0, 12, 0],
        rightLeg: [0, 4, 0],
        leftLeg: [0, 4, 0],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'body', w: 16, h: 8, d: 16, offset: [0, 0, 0], uv: { u: 0, v: 28, w: 16, h: 8, d: 16 } },
        { bone: 'head', w: 6, h: 6, d: 6, offset: [0, 1, 0], uv: { u: 0, v: 52, w: 6, h: 6, d: 6 } },
        { bone: 'rightArm', w: 16, h: 12, d: 16, offset: [0, 2, 0], uv: { u: 0, v: 0, w: 16, h: 12, d: 16 } },
      ],
    },
  },
  {
    type: 'pillager',
    name: 'Pillager',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 24,
    textureKey: 'pillager',
    texW: 64,
    texH: 64,
    variantLabel: 'Crossbow Ready',
    defaultAccentColor: '#64748B',
    blueprint: makeVillagerIllagerBlueprint({ foldedArms: false }),
  },
  {
    type: 'vindicator',
    name: 'Vindicator',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 24,
    textureKey: 'vindicator',
    texW: 64,
    texH: 64,
    variantLabel: 'Johnny Axe Charge',
    defaultAccentColor: '#475569',
    blueprint: makeVillagerIllagerBlueprint({ foldedArms: false }),
  },
  {
    type: 'evoker',
    name: 'Evoker',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 24,
    textureKey: 'evoker',
    texW: 64,
    texH: 64,
    variantLabel: 'Spellcast Pose',
    defaultAccentColor: '#FACC15',
    blueprint: makeVillagerIllagerBlueprint({ foldedArms: true }),
  },
  {
    type: 'witch',
    name: 'Witch',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 26,
    textureKey: 'witch',
    texW: 64,
    texH: 128,
    variantLabel: 'Potion Brew',
    defaultAccentColor: '#9333EA',
    blueprint: makeVillagerIllagerBlueprint({ foldedArms: true, hasWitchHat: true }),
  },
  {
    type: 'piglin_brute',
    name: 'Piglin Brute',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 50,
    textureKey: 'piglin_brute',
    texW: 64,
    texH: 64,
    variantLabel: 'Bastion Guard',
    defaultAccentColor: '#EAB308',
    blueprint: makeHumanoidBlueprint({ is64x64: true, piglinHead: true, modelScale: 0.975 }),
  },

  // ===================== NEUTRAL MOBS =====================
  {
    type: 'enderman',
    name: 'Enderman',
    category: 'Neutral',
    heightBlocks: 2.9,
    widthBlocks: 0.6,
    maxHealth: 40,
    textureKey: 'enderman',
    overlayTextureKey: 'enderman_eyes',
    texW: 64,
    texH: 32,
    variantLabel: 'Hold Grass Block',
    defaultAccentColor: '#C026D3',
    blueprint: {
      pivots: {
        head: [0, 42, 0],
        body: [0, 30, 0],
        rightArm: [-5, 40, 0],
        leftArm: [5, 40, 0],
        rightLeg: [-2, 30, 0],
        leftLeg: [2, 30, 0],
      },
      modelScale: 0.93,
      parts: [
        // Official EndermanModel inner lower jaw/mouth (uv 0,16) stays seated on neck when upper skull lifts!
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 4, 0], uv: { u: 0, v: 16, w: 8, h: 8, d: 8 }, inflate: -0.22 },
        // Official EndermanModel upper skull + face (uv 0,0) lifts up by 5px when screaming!
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 4, 0], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 }, isEndermanSkull: true },
        {
          bone: 'head',
          w: 8,
          h: 8,
          d: 8,
          offset: [0, 4, 0],
          uv: { u: 0, v: 0, w: 8, h: 8, d: 8 },
          inflate: 0.14,
          layer: 'overlay',
          emissive: true,
          isEndermanSkull: true,
        },
        { bone: 'body', w: 8, h: 12, d: 4, offset: [0, 6, 0], uv: { u: 32, v: 16, w: 8, h: 12, d: 4 } },
        { bone: 'rightArm', w: 2, h: 30, d: 2, offset: [0, -13, 0], uv: { u: 56, v: 0, w: 2, h: 30, d: 2 } },
        { bone: 'leftArm', w: 2, h: 30, d: 2, offset: [0, -13, 0], uv: { u: 56, v: 0, w: 2, h: 30, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 30, d: 2, offset: [0, -15, 0], uv: { u: 56, v: 0, w: 2, h: 30, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 30, d: 2, offset: [0, -15, 0], uv: { u: 56, v: 0, w: 2, h: 30, d: 2 } },
      ],
    },
  },
  {
    type: 'piglin',
    name: 'Piglin',
    category: 'Neutral',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 16,
    textureKey: 'piglin',
    texW: 64,
    texH: 64,
    variantLabel: 'Gold Barter Pose',
    defaultAccentColor: '#F59E0B',
    blueprint: makeHumanoidBlueprint({ is64x64: true, piglinHead: true, modelScale: 0.975 }),
  },
  {
    type: 'zombified_piglin',
    name: 'Zombified Piglin',
    category: 'Neutral',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'zombified_piglin',
    texW: 64,
    texH: 64,
    variantLabel: 'Nether Horde',
    defaultAccentColor: '#84CC16',
    blueprint: makeHumanoidBlueprint({
      is64x64: true,
      piglinHead: true,
      omitRightEar: true,
      zombieArmsForward: true,
      modelScale: 0.975,
    }),
  },
  {
    type: 'iron_golem',
    name: 'Iron Golem',
    category: 'Neutral',
    heightBlocks: 2.7,
    widthBlocks: 1.4,
    maxHealth: 100,
    textureKey: 'iron_golem',
    texW: 128,
    texH: 128,
    variantLabel: 'Village Protector',
    defaultAccentColor: '#EF4444',
    blueprint: {
      pivots: {
        head: [0, 34, -2],
        body: [0, 16, 0],
        rightArm: [-11, 31, 0],
        leftArm: [11, 31, 0],
        rightLeg: [-4.5, 16, 0],
        leftLeg: [4.5, 16, 0],
      },
      modelScale: 0.98,
      parts: [
        { bone: 'head', w: 8, h: 10, d: 8, offset: [0, 5, 0], uv: { u: 0, v: 0, w: 8, h: 10, d: 8 } },
        { bone: 'head', w: 2, h: 4, d: 2, offset: [0, 2, 5], uv: { u: 24, v: 0, w: 2, h: 4, d: 2 } },
        { bone: 'body', w: 18, h: 12, d: 11, offset: [0, 12, 0], uv: { u: 0, v: 40, w: 18, h: 12, d: 11 } },
        { bone: 'body', w: 9, h: 5, d: 6, offset: [0, 3.5, 0], uv: { u: 0, v: 70, w: 9, h: 5, d: 6 } },
        { bone: 'rightArm', w: 4, h: 30, d: 6, offset: [0, -13, 0], uv: { u: 60, v: 21, w: 4, h: 30, d: 6 } },
        { bone: 'leftArm', w: 4, h: 30, d: 6, offset: [0, -13, 0], uv: { u: 60, v: 58, w: 4, h: 30, d: 6 } },
        { bone: 'rightLeg', w: 6, h: 16, d: 5, offset: [0, -8, 0], uv: { u: 37, v: 0, w: 6, h: 16, d: 5 } },
        { bone: 'leftLeg', w: 6, h: 16, d: 5, offset: [0, -8, 0], uv: { u: 60, v: 0, w: 6, h: 16, d: 5 } },
      ],
    },
  },
  {
    type: 'wolf',
    name: 'Wolf',
    category: 'Neutral',
    heightBlocks: 0.85,
    widthBlocks: 0.6,
    maxHealth: 8,
    textureKey: 'wolf',
    overlayTextureKey: 'wolf_tame',
    texW: 64,
    texH: 32,
    variantLabel: 'Tamed with Collar',
    defaultAccentColor: '#EF4444',
    blueprint: {
      pivots: {
        head: [0, 10.5, 7],
        body: [0, 10, 0],
        rightArm: [-1.5, 8, 4],
        leftArm: [1.5, 8, 4],
        rightLeg: [-1.5, 8, -5],
        leftLeg: [1.5, 8, -5],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 6, h: 6, d: 4, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 6, h: 6, d: 4 } },
        { bone: 'head', w: 3, h: 3, d: 4, offset: [0, -1.5, 5], uv: { u: 0, v: 10, w: 3, h: 3, d: 4 } },
        { bone: 'head', w: 2, h: 2, d: 1, offset: [-2, 4, 1.5], uv: { u: 16, v: 14, w: 2, h: 2, d: 1 } },
        { bone: 'head', w: 2, h: 2, d: 1, offset: [2, 4, 1.5], uv: { u: 16, v: 14, w: 2, h: 2, d: 1 } },
        { bone: 'body', w: 8, h: 6, d: 7, offset: [0, 0, 4], uv: { u: 21, v: 0, w: 8, h: 6, d: 7 }, rotationDeg: [90, 0, 0] },
        { bone: 'body', w: 6, h: 9, d: 6, offset: [0, 0, -2.5], uv: { u: 18, v: 14, w: 6, h: 9, d: 6 }, rotationDeg: [90, 0, 0] },
        { bone: 'body', w: 2, h: 8, d: 2, offset: [0, -1, -9.5], uv: { u: 9, v: 18, w: 2, h: 8, d: 2 }, rotationDeg: [52, 0, 0] },
        { bone: 'rightArm', w: 2, h: 8, d: 2, offset: [0, -4, 0], uv: { u: 0, v: 18, w: 2, h: 8, d: 2 } },
        { bone: 'leftArm', w: 2, h: 8, d: 2, offset: [0, -4, 0], uv: { u: 0, v: 18, w: 2, h: 8, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 8, d: 2, offset: [0, -4, 0], uv: { u: 0, v: 18, w: 2, h: 8, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 8, d: 2, offset: [0, -4, 0], uv: { u: 0, v: 18, w: 2, h: 8, d: 2 } },
      ],
    },
  },
  {
    type: 'bee',
    name: 'Bee',
    category: 'Neutral',
    heightBlocks: 0.6,
    widthBlocks: 0.7,
    maxHealth: 10,
    textureKey: 'bee',
    texW: 64,
    texH: 64,
    variantLabel: 'Wing Buzz',
    defaultAccentColor: '#FACC15',
    blueprint: {
      pivots: {
        head: [0, 8, 5],
        body: [0, 8, 0],
        rightArm: [-2, 11.5, 1],
        leftArm: [2, 11.5, 1],
        rightLeg: [0, 4, 2],
        leftLeg: [0, 4, -2],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'body', w: 7, h: 7, d: 10, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 7, h: 7, d: 10 } },
        { bone: 'head', w: 1, h: 2, d: 3, offset: [-1.5, 1.5, 1.5], uv: { u: 2, v: 0, w: 1, h: 2, d: 3 } },
        { bone: 'head', w: 1, h: 2, d: 3, offset: [1.5, 1.5, 1.5], uv: { u: 2, v: 3, w: 1, h: 2, d: 3 } },
        { bone: 'rightArm', w: 9, h: 0.5, d: 6, offset: [-4.5, 0.5, 0], uv: { u: 0, v: 18, w: 9, h: 1, d: 6 }, rotationDeg: [0, 0, -24], transparent: true, opacity: 0.85 },
        { bone: 'leftArm', w: 9, h: 0.5, d: 6, offset: [4.5, 0.5, 0], uv: { u: 0, v: 18, w: 9, h: 1, d: 6 }, rotationDeg: [0, 0, 24], transparent: true, opacity: 0.85 },
        { bone: 'rightLeg', w: 4, h: 2, d: 1, offset: [0, 0, 0], uv: { u: 26, v: 1, w: 4, h: 2, d: 1 } },
        { bone: 'leftLeg', w: 4, h: 2, d: 1, offset: [0, 0, 0], uv: { u: 26, v: 5, w: 4, h: 2, d: 1 } },
      ],
    },
  },

  // ===================== PASSIVE MOBS =====================
  {
    type: 'villager',
    name: 'Villager',
    category: 'Passive',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'villager',
    texW: 64,
    texH: 64,
    variantLabel: 'Emerald Trade',
    defaultAccentColor: '#22C55E',
    blueprint: makeVillagerIllagerBlueprint({ foldedArms: true, includeCoat: false }),
  },
  {
    type: 'wandering_trader',
    name: 'Wandering Trader',
    category: 'Passive',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'wandering_trader',
    texW: 64,
    texH: 64,
    variantLabel: 'Blue Hood Robe',
    defaultAccentColor: '#3B82F6',
    blueprint: makeVillagerIllagerBlueprint({ foldedArms: true }),
  },
  {
    type: 'snow_golem',
    name: 'Snow Golem',
    category: 'Passive',
    heightBlocks: 1.9,
    widthBlocks: 0.7,
    maxHealth: 4,
    textureKey: 'snow_golem',
    texW: 64,
    texH: 64,
    variantLabel: 'Snowball Toss',
    defaultAccentColor: '#E0F2FE',
    blueprint: {
      pivots: {
        head: [0, 20, 0],
        body: [0, 11, 0],
        rightArm: [-5, 18, 0],
        leftArm: [5, 18, 0],
        rightLeg: [0, 6, 0],
        leftLeg: [0, 6, 0],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 4, 0], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 } },
        { bone: 'body', w: 10, h: 10, d: 10, offset: [0, 4, 0], uv: { u: 0, v: 16, w: 10, h: 10, d: 10 } },
        { bone: 'rightLeg', w: 12, h: 12, d: 12, offset: [0, 0, 0], uv: { u: 0, v: 36, w: 12, h: 12, d: 12 } },
        { bone: 'rightArm', w: 12, h: 2, d: 2, offset: [-5, -1, 0], uv: { u: 32, v: 0, w: 12, h: 2, d: 2 }, rotationDeg: [0, 0, 24] },
        { bone: 'leftArm', w: 12, h: 2, d: 2, offset: [5, -1, 0], uv: { u: 32, v: 0, w: 12, h: 2, d: 2 }, rotationDeg: [0, 0, -24] },
      ],
    },
  },
  {
    type: 'pig',
    name: 'Pig',
    category: 'Passive',
    heightBlocks: 0.9,
    widthBlocks: 0.9,
    maxHealth: 10,
    textureKey: 'pig',
    texW: 64,
    texH: 32,
    variantLabel: 'Mud Trot',
    defaultAccentColor: '#F472B6',
    blueprint: {
      pivots: {
        head: [0, 12, 8],
        body: [0, 10, 0],
        rightArm: [-3, 6, 5],
        leftArm: [3, 6, 5],
        rightLeg: [-3, 6, -6],
        leftLeg: [3, 6, -6],
      },
      modelScale: 0.95,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 } },
        { bone: 'head', w: 4, h: 3, d: 1, offset: [0, -1, 6.5], uv: { u: 16, v: 16, w: 4, h: 3, d: 1 } },
        { bone: 'body', w: 10, h: 16, d: 8, offset: [0, 0, 0], uv: { u: 28, v: 8, w: 10, h: 16, d: 8 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
        { bone: 'leftArm', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 } },
      ],
    },
  },
  {
    type: 'cow',
    name: 'Cow',
    category: 'Passive',
    heightBlocks: 1.4,
    widthBlocks: 0.9,
    maxHealth: 10,
    textureKey: 'cow',
    texW: 64,
    texH: 32,
    variantLabel: 'Graze Head',
    defaultAccentColor: '#78350F',
    blueprint: {
      pivots: {
        head: [0, 20, 9],
        body: [0, 17, 0],
        rightArm: [-4, 12, 6],
        leftArm: [4, 12, 6],
        rightLeg: [-4, 12, -7],
        leftLeg: [4, 12, -7],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 6, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 8, h: 8, d: 6 } },
        { bone: 'head', w: 1, h: 3, d: 1, offset: [-4.5, 3.5, 1], uv: { u: 22, v: 0, w: 1, h: 3, d: 1 } },
        { bone: 'head', w: 1, h: 3, d: 1, offset: [4.5, 3.5, 1], uv: { u: 22, v: 0, w: 1, h: 3, d: 1 } },
        { bone: 'body', w: 12, h: 18, d: 10, offset: [0, 0, 0], uv: { u: 18, v: 4, w: 12, h: 18, d: 10 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'leftArm', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
      ],
    },
  },
  {
    type: 'mooshroom',
    name: 'Mooshroom',
    category: 'Passive',
    heightBlocks: 1.4,
    widthBlocks: 0.9,
    maxHealth: 10,
    textureKey: 'mooshroom',
    texW: 64,
    texH: 32,
    variantLabel: 'Red Island Cow',
    defaultAccentColor: '#DC2626',
    blueprint: {
      pivots: {
        head: [0, 20, 9],
        body: [0, 17, 0],
        rightArm: [-4, 12, 6],
        leftArm: [4, 12, 6],
        rightLeg: [-4, 12, -7],
        leftLeg: [4, 12, -7],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 6, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 8, h: 8, d: 6 } },
        { bone: 'head', w: 1, h: 3, d: 1, offset: [-4.5, 3.5, 1], uv: { u: 22, v: 0, w: 1, h: 3, d: 1 } },
        { bone: 'head', w: 1, h: 3, d: 1, offset: [4.5, 3.5, 1], uv: { u: 22, v: 0, w: 1, h: 3, d: 1 } },
        { bone: 'body', w: 12, h: 18, d: 10, offset: [0, 0, 0], uv: { u: 18, v: 4, w: 12, h: 18, d: 10 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'leftArm', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
      ],
    },
  },
  {
    type: 'sheep',
    name: 'Sheep',
    category: 'Passive',
    heightBlocks: 1.3,
    widthBlocks: 0.9,
    maxHealth: 8,
    textureKey: 'sheep',
    overlayTextureKey: 'sheep_fur',
    texW: 64,
    texH: 32,
    variantLabel: 'Sheared Sheep',
    defaultAccentColor: '#F8FAFC',
    blueprint: {
      pivots: {
        head: [0, 18, 8],
        body: [0, 15, 0],
        rightArm: [-3, 12, 5],
        leftArm: [3, 12, 5],
        rightLeg: [-3, 12, -6],
        leftLeg: [3, 12, -6],
      },
      modelScale: 0.95,
      parts: [
        { bone: 'head', w: 6, h: 6, d: 8, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 6, h: 6, d: 8 } },
        { bone: 'body', w: 8, h: 16, d: 6, offset: [0, 0, 0], uv: { u: 28, v: 8, w: 8, h: 16, d: 6 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'leftArm', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 16, w: 4, h: 12, d: 4 } },
        // Fluffy wool overlay (hidden when sheared!)
        { bone: 'head', w: 6, h: 6, d: 6, offset: [0, 0, 1], uv: { u: 0, v: 0, w: 6, h: 6, d: 6 }, inflate: 0.65, layer: 'overlay', hideWhenVariant: true },
        { bone: 'body', w: 8, h: 16, d: 6, offset: [0, 0, 0], uv: { u: 28, v: 8, w: 8, h: 16, d: 6 }, rotationDeg: [90, 0, 0], inflate: 1.6, layer: 'overlay', hideWhenVariant: true },
        { bone: 'rightArm', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 }, inflate: 0.5, layer: 'overlay', hideWhenVariant: true },
        { bone: 'leftArm', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 }, inflate: 0.5, layer: 'overlay', hideWhenVariant: true },
        { bone: 'rightLeg', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 }, inflate: 0.5, layer: 'overlay', hideWhenVariant: true },
        { bone: 'leftLeg', w: 4, h: 6, d: 4, offset: [0, -3, 0], uv: { u: 0, v: 16, w: 4, h: 6, d: 4 }, inflate: 0.5, layer: 'overlay', hideWhenVariant: true },
      ],
    },
  },
  {
    type: 'chicken',
    name: 'Chicken',
    category: 'Passive',
    heightBlocks: 0.7,
    widthBlocks: 0.4,
    maxHealth: 4,
    textureKey: 'chicken',
    texW: 64,
    texH: 32,
    variantLabel: 'Flap Wings',
    defaultAccentColor: '#F8FAFC',
    blueprint: {
      pivots: {
        head: [0, 9, 4],
        body: [0, 8, 0],
        rightArm: [-3.5, 10, 0],
        leftArm: [3.5, 10, 0],
        rightLeg: [-1.5, 5, 0],
        leftLeg: [1.5, 5, 0],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 4, h: 6, d: 3, offset: [0, 2, 0.5], uv: { u: 0, v: 0, w: 4, h: 6, d: 3 } },
        { bone: 'head', w: 4, h: 2, d: 2, offset: [0, 1.5, 3], uv: { u: 14, v: 0, w: 4, h: 2, d: 2 } },
        { bone: 'head', w: 2, h: 2, d: 2, offset: [0, 0, 2], uv: { u: 14, v: 4, w: 2, h: 2, d: 2 } },
        { bone: 'body', w: 6, h: 8, d: 6, offset: [0, 0, 0], uv: { u: 0, v: 9, w: 6, h: 8, d: 6 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 1, h: 4, d: 6, offset: [0, -2, 0], uv: { u: 24, v: 13, w: 1, h: 4, d: 6 } },
        { bone: 'leftArm', w: 1, h: 4, d: 6, offset: [0, -2, 0], uv: { u: 24, v: 13, w: 1, h: 4, d: 6 } },
        { bone: 'rightLeg', w: 3, h: 5, d: 3, offset: [0, -2.5, 0], uv: { u: 26, v: 0, w: 3, h: 5, d: 3 } },
        { bone: 'leftLeg', w: 3, h: 5, d: 3, offset: [0, -2.5, 0], uv: { u: 26, v: 0, w: 3, h: 5, d: 3 } },
      ],
    },
  },
  {
    type: 'fox',
    name: 'Fox',
    category: 'Passive',
    heightBlocks: 0.7,
    widthBlocks: 0.6,
    maxHealth: 10,
    textureKey: 'fox',
    texW: 48,
    texH: 32,
    variantLabel: 'Alert Ears',
    defaultAccentColor: '#EA580C',
    blueprint: {
      pivots: {
        head: [0, 8, 7],
        body: [0, 8, 0],
        rightArm: [-2, 6, 4],
        leftArm: [2, 6, 4],
        rightLeg: [-2, 6, -4],
        leftLeg: [2, 6, -4],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 8, h: 6, d: 6, offset: [0, 0, 2], uv: { u: 1, v: 5, w: 8, h: 6, d: 6 } },
        { bone: 'head', w: 4, h: 2, d: 3, offset: [0, -2, 6.5], uv: { u: 6, v: 18, w: 4, h: 2, d: 3 } },
        { bone: 'head', w: 2, h: 2, d: 1, offset: [-3, 4, 1], uv: { u: 8, v: 1, w: 2, h: 2, d: 1 } },
        { bone: 'head', w: 2, h: 2, d: 1, offset: [3, 4, 1], uv: { u: 15, v: 1, w: 2, h: 2, d: 1 } },
        { bone: 'body', w: 6, h: 11, d: 6, offset: [0, 0, 0], uv: { u: 24, v: 15, w: 6, h: 11, d: 6 }, rotationDeg: [90, 0, 0] },
        { bone: 'body', w: 4, h: 9, d: 5, offset: [0, -1, -9.5], uv: { u: 30, v: 0, w: 4, h: 9, d: 5 }, rotationDeg: [80, 0, 0] },
        { bone: 'rightArm', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 4, v: 24, w: 2, h: 6, d: 2 } },
        { bone: 'leftArm', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 13, v: 24, w: 2, h: 6, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 4, v: 24, w: 2, h: 6, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 13, v: 24, w: 2, h: 6, d: 2 } },
      ],
    },
  },
  {
    type: 'allay',
    name: 'Allay',
    category: 'Passive',
    heightBlocks: 0.6,
    widthBlocks: 0.35,
    maxHealth: 20,
    textureKey: 'allay',
    texW: 32,
    texH: 32,
    variantLabel: 'Magical Glow',
    defaultAccentColor: '#38BDF8',
    blueprint: {
      pivots: {
        head: [0, 10, 0],
        body: [0, 8, 0],
        rightArm: [-2, 9, 0],
        leftArm: [2, 9, 0],
        rightLeg: [-0.5, 9, -1.2],
        leftLeg: [0.5, 9, -1.2],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 5, h: 5, d: 5, offset: [0, 2.5, 0], uv: { u: 0, v: 0, w: 5, h: 5, d: 5 }, emissive: true },
        { bone: 'body', w: 3, h: 4, d: 2, offset: [0, 0, 0], uv: { u: 0, v: 10, w: 3, h: 4, d: 2 }, emissive: true },
        { bone: 'rightArm', w: 1, h: 4, d: 2, offset: [0, -1.5, 0], uv: { u: 23, v: 0, w: 1, h: 4, d: 2 }, emissive: true },
        { bone: 'leftArm', w: 1, h: 4, d: 2, offset: [0, -1.5, 0], uv: { u: 23, v: 6, w: 1, h: 4, d: 2 }, emissive: true },
        { bone: 'rightLeg', w: 0.5, h: 5, d: 8, offset: [-2.2, 0, -3.5], uv: { u: 16, v: 14, w: 0, h: 5, d: 8 }, rotationDeg: [0, -28, 0], emissive: true },
        { bone: 'leftLeg', w: 0.5, h: 5, d: 8, offset: [2.2, 0, -3.5], uv: { u: 16, v: 14, w: 0, h: 5, d: 8 }, rotationDeg: [0, 28, 0], emissive: true },
      ],
    },
  },
  {
    type: 'axolotl',
    name: 'Axolotl',
    category: 'Passive',
    heightBlocks: 0.42,
    widthBlocks: 0.75,
    maxHealth: 14,
    textureKey: 'axolotl',
    texW: 64,
    texH: 64,
    variantLabel: 'Swim Pose',
    defaultAccentColor: '#F472B6',
    blueprint: {
      pivots: {
        head: [0, 4, 5],
        body: [0, 4, 0],
        rightArm: [-4, 3, 3],
        leftArm: [4, 3, 3],
        rightLeg: [-4, 3, -4],
        leftLeg: [4, 3, -4],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 8, h: 5, d: 5, offset: [0, 0, 2.5], uv: { u: 0, v: 1, w: 8, h: 5, d: 5 } },
        { bone: 'head', w: 8, h: 3, d: 0.5, offset: [0, 4, 1], uv: { u: 3, v: 37, w: 8, h: 3, d: 1 } },
        { bone: 'head', w: 3, h: 7, d: 0.5, offset: [-5.5, 0.5, 1], uv: { u: 0, v: 40, w: 3, h: 7, d: 1 } },
        { bone: 'head', w: 3, h: 7, d: 0.5, offset: [5.5, 0.5, 1], uv: { u: 11, v: 40, w: 3, h: 7, d: 1 } },
        { bone: 'body', w: 8, h: 4, d: 10, offset: [0, 0, 0], uv: { u: 0, v: 11, w: 8, h: 4, d: 10 } },
        { bone: 'body', w: 0.6, h: 5, d: 12, offset: [0, 0.5, -10.5], uv: { u: 2, v: 19, w: 1, h: 5, d: 12 } },
        { bone: 'rightArm', w: 3, h: 5, d: 0.6, offset: [-1, -1.5, 0], uv: { u: 2, v: 13, w: 3, h: 5, d: 1 }, rotationDeg: [0, 0, -25] },
        { bone: 'leftArm', w: 3, h: 5, d: 0.6, offset: [1, -1.5, 0], uv: { u: 2, v: 13, w: 3, h: 5, d: 1 }, rotationDeg: [0, 0, 25] },
        { bone: 'rightLeg', w: 3, h: 5, d: 0.6, offset: [-1, -1.5, 0], uv: { u: 2, v: 13, w: 3, h: 5, d: 1 }, rotationDeg: [0, 0, -25] },
        { bone: 'leftLeg', w: 3, h: 5, d: 0.6, offset: [1, -1.5, 0], uv: { u: 2, v: 13, w: 3, h: 5, d: 1 }, rotationDeg: [0, 0, 25] },
      ],
    },
  },
  {
    type: 'frog',
    name: 'Frog',
    category: 'Passive',
    heightBlocks: 0.5,
    widthBlocks: 0.5,
    maxHealth: 10,
    textureKey: 'frog',
    texW: 48,
    texH: 48,
    variantLabel: 'Croak Pose',
    defaultAccentColor: '#D97706',
    blueprint: {
      pivots: {
        head: [0, 4.5, 0],
        body: [0, 3, 0],
        rightArm: [-4, 2, 3],
        leftArm: [4, 2, 3],
        rightLeg: [-4, 2, -3],
        leftLeg: [4, 2, -3],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'body', w: 7, h: 3, d: 9, offset: [0, 0, 0], uv: { u: 3, v: 1, w: 7, h: 3, d: 9 } },
        { bone: 'head', w: 7, h: 3, d: 9, offset: [0, 1, 0], uv: { u: 0, v: 13, w: 7, h: 3, d: 9 } },
        { bone: 'head', w: 2, h: 2, d: 2, offset: [-2.5, 3, 2.5], uv: { u: 0, v: 0, w: 2, h: 2, d: 2 } },
        { bone: 'head', w: 2, h: 2, d: 2, offset: [2.5, 3, 2.5], uv: { u: 0, v: 5, w: 2, h: 2, d: 2 } },
        { bone: 'rightArm', w: 2, h: 3, d: 3, offset: [0, -0.5, 0], uv: { u: 0, v: 32, w: 2, h: 3, d: 3 } },
        { bone: 'leftArm', w: 2, h: 3, d: 3, offset: [0, -0.5, 0], uv: { u: 0, v: 38, w: 2, h: 3, d: 3 } },
        { bone: 'rightLeg', w: 3, h: 3, d: 4, offset: [0, -0.5, 0], uv: { u: 14, v: 25, w: 3, h: 3, d: 4 } },
        { bone: 'leftLeg', w: 3, h: 3, d: 4, offset: [0, -0.5, 0], uv: { u: 0, v: 25, w: 3, h: 3, d: 4 } },
      ],
    },
  },

  // ===================== BOSS MOBS =====================
  {
    type: 'warden',
    name: 'Warden',
    category: 'Boss',
    heightBlocks: 2.9,
    widthBlocks: 0.9,
    maxHealth: 500,
    textureKey: 'warden',
    overlayTextureKey: 'warden_bioluminescent',
    texW: 128,
    texH: 128,
    variantLabel: 'Sonic Boom Glow',
    defaultAccentColor: '#22D3EE',
    blueprint: {
      pivots: {
        head: [0, 34, 0],
        body: [0, 13, 0],
        rightArm: [-13, 30, 0],
        leftArm: [13, 30, 0],
        rightLeg: [-6, 13, 0],
        leftLeg: [6, 13, 0],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 16, h: 16, d: 10, offset: [0, 8, 0], uv: { u: 0, v: 32, w: 16, h: 16, d: 10 } },
        { bone: 'head', w: 12, h: 12, d: 1, offset: [-12, 13, 0], uv: { u: 52, v: 32, w: 12, h: 12, d: 1 } },
        { bone: 'head', w: 12, h: 12, d: 1, offset: [12, 13, 0], uv: { u: 58, v: 0, w: 12, h: 12, d: 1 } },
        { bone: 'body', w: 18, h: 21, d: 11, offset: [0, 10.5, 0], uv: { u: 0, v: 0, w: 18, h: 21, d: 11 } },
        { bone: 'rightArm', w: 8, h: 28, d: 8, offset: [0, -12, 0], uv: { u: 44, v: 50, w: 8, h: 28, d: 8 } },
        { bone: 'leftArm', w: 8, h: 28, d: 8, offset: [0, -12, 0], uv: { u: 0, v: 58, w: 8, h: 28, d: 8 } },
        { bone: 'rightLeg', w: 6, h: 13, d: 6, offset: [0, -6.5, 0], uv: { u: 76, v: 48, w: 6, h: 13, d: 6 } },
        { bone: 'leftLeg', w: 6, h: 13, d: 6, offset: [0, -6.5, 0], uv: { u: 76, v: 76, w: 6, h: 13, d: 6 } },
        // Official Mojang Bioluminescent Sculk Layer (head + glowing forearms)!
        {
          bone: 'head',
          w: 16,
          h: 16,
          d: 10,
          offset: [0, 8, 0],
          uv: { u: 0, v: 32, w: 16, h: 16, d: 10 },
          inflate: 0.18,
          layer: 'overlay',
          emissive: true,
        },
        {
          bone: 'rightArm',
          w: 8,
          h: 28,
          d: 8,
          offset: [0, -12, 0],
          uv: { u: 44, v: 50, w: 8, h: 28, d: 8 },
          inflate: 0.18,
          layer: 'overlay',
          emissive: true,
        },
        {
          bone: 'leftArm',
          w: 8,
          h: 28,
          d: 8,
          offset: [0, -12, 0],
          uv: { u: 0, v: 58, w: 8, h: 28, d: 8 },
          inflate: 0.18,
          layer: 'overlay',
          emissive: true,
        },
      ],
    },
  },
  {
    type: 'wither',
    name: 'Wither',
    category: 'Boss',
    heightBlocks: 3.5,
    widthBlocks: 0.9,
    maxHealth: 300,
    textureKey: 'wither',
    texW: 64,
    texH: 64,
    variantLabel: 'Wither Armor Shield',
    defaultAccentColor: '#94A3B8',
    blueprint: {
      pivots: {
        head: [0, 34, 0],
        body: [0, 22, 0],
        rightArm: [-10, 30, 0],
        leftArm: [10, 30, 0],
        rightLeg: [0, 14, 0],
        leftLeg: [0, 14, 0],
      },
      modelScale: 1.25,
      parts: [
        { bone: 'head', w: 8, h: 8, d: 8, offset: [0, 4, 0], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 } },
        { bone: 'rightArm', w: 6, h: 6, d: 6, offset: [0, 3, 0], uv: { u: 32, v: 0, w: 6, h: 6, d: 6 } },
        { bone: 'leftArm', w: 6, h: 6, d: 6, offset: [0, 3, 0], uv: { u: 32, v: 0, w: 6, h: 6, d: 6 } },
        { bone: 'body', w: 20, h: 3, d: 3, offset: [0, 9.5, 0], uv: { u: 0, v: 16, w: 20, h: 3, d: 3 } },
        { bone: 'body', w: 3, h: 10, d: 3, offset: [0, 3, 0], uv: { u: 0, v: 22, w: 3, h: 10, d: 3 } },
        { bone: 'body', w: 11, h: 2, d: 2, offset: [0, 6.5, 1], uv: { u: 24, v: 22, w: 11, h: 2, d: 2 } },
        { bone: 'body', w: 11, h: 2, d: 2, offset: [0, 3.5, 1], uv: { u: 24, v: 22, w: 11, h: 2, d: 2 } },
        { bone: 'body', w: 11, h: 2, d: 2, offset: [0, 0.5, 1], uv: { u: 24, v: 22, w: 11, h: 2, d: 2 } },
        { bone: 'rightLeg', w: 3, h: 6, d: 3, offset: [0, 3, -1], uv: { u: 12, v: 22, w: 3, h: 6, d: 3 }, rotationDeg: [18, 0, 0] },
      ],
    },
  },
  {
    type: 'elder_guardian',
    name: 'Elder Guardian',
    category: 'Boss',
    heightBlocks: 2.0,
    widthBlocks: 2.0,
    maxHealth: 80,
    textureKey: 'elder_guardian',
    texW: 64,
    texH: 64,
    variantLabel: 'Monument Boss Spikes',
    defaultAccentColor: '#94A3B8',
    blueprint: makeGuardianBlueprint(2.15),
  },
  // ===================== 23 ADDITIONAL OFFICIAL MOJANG 1.21.4 MOBS =====================
  {
    type: 'creaking',
    name: 'Creaking',
    category: 'Hostile',
    heightBlocks: 2.7,
    widthBlocks: 0.9,
    maxHealth: 1,
    textureKey: 'creaking',
    overlayTextureKey: 'creaking_eyes',
    texW: 64,
    texH: 64,
    variantLabel: 'Pale Garden Eyes',
    defaultAccentColor: '#F97316',
    blueprint: {
      pivots: {
        head: [0, 32, 0],
        body: [0, 17, 0],
        rightArm: [-7, 29, 0],
        leftArm: [7, 29, 0],
        rightLeg: [-2.5, 17, 0],
        leftLeg: [2.5, 17, 0],
      },
      modelScale: 0.98,
      parts: [
        { bone: 'head', w: 6, h: 10, d: 6, offset: [0, 5, 0], uv: { u: 0, v: 0, w: 6, h: 10, d: 6 } },
        { bone: 'head', w: 6, h: 10, d: 6, offset: [0, 5, 0], uv: { u: 0, v: 0, w: 6, h: 10, d: 6 }, inflate: 0.14, layer: 'overlay', emissive: true },
        { bone: 'body', w: 6, h: 15, d: 5, offset: [0, 7.5, 0], uv: { u: 0, v: 16, w: 6, h: 15, d: 5 } },
        { bone: 'rightArm', w: 3, h: 19, d: 3, offset: [0, -9, 0], uv: { u: 30, v: 0, w: 3, h: 19, d: 3 } },
        { bone: 'leftArm', w: 3, h: 19, d: 3, offset: [0, -9, 0], uv: { u: 42, v: 0, w: 3, h: 19, d: 3 } },
        { bone: 'rightLeg', w: 3, h: 17, d: 3, offset: [0, -8.5, 0], uv: { u: 0, v: 36, w: 3, h: 17, d: 3 } },
        { bone: 'leftLeg', w: 3, h: 17, d: 3, offset: [0, -8.5, 0], uv: { u: 42, v: 40, w: 3, h: 16, d: 3 } },
      ],
    },
  },
  {
    type: 'ravager',
    name: 'Ravager',
    category: 'Hostile',
    heightBlocks: 2.2,
    widthBlocks: 1.95,
    maxHealth: 100,
    textureKey: 'ravager',
    texW: 128,
    texH: 128,
    variantLabel: 'Raid Beast Armor',
    defaultAccentColor: '#64748B',
    blueprint: {
      pivots: {
        head: [0, 22, 16],
        body: [0, 19, 0],
        rightArm: [-8, 16, 10],
        leftArm: [8, 16, 10],
        rightLeg: [-8, 16, -10],
        leftLeg: [8, 16, -10],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 16, h: 18, d: 16, offset: [0, 0, 5], uv: { u: 0, v: 0, w: 16, h: 18, d: 16 } },
        { bone: 'head', w: 2, h: 14, d: 4, offset: [-9, 8, 8], uv: { u: 74, v: 55, w: 2, h: 14, d: 4 }, rotationDeg: [48, 0, 0] },
        { bone: 'head', w: 2, h: 14, d: 4, offset: [9, 8, 8], uv: { u: 74, v: 55, w: 2, h: 14, d: 4 }, rotationDeg: [48, 0, 0] },
        { bone: 'body', w: 16, h: 20, d: 16, offset: [0, 2, 4], uv: { u: 0, v: 55, w: 16, h: 20, d: 16 }, rotationDeg: [90, 0, 0] },
        { bone: 'body', w: 14, h: 12, d: 14, offset: [0, 0, -9], uv: { u: 0, v: 91, w: 14, h: 12, d: 14 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 8, h: 20, d: 8, offset: [0, -6, 0], uv: { u: 64, v: 0, w: 8, h: 20, d: 8 } },
        { bone: 'leftArm', w: 8, h: 20, d: 8, offset: [0, -6, 0], uv: { u: 64, v: 0, w: 8, h: 20, d: 8 } },
        { bone: 'rightLeg', w: 8, h: 20, d: 8, offset: [0, -6, 0], uv: { u: 96, v: 0, w: 8, h: 20, d: 8 } },
        { bone: 'leftLeg', w: 8, h: 20, d: 8, offset: [0, -6, 0], uv: { u: 96, v: 0, w: 8, h: 20, d: 8 } },
      ],
    },
  },
  {
    type: 'hoglin',
    name: 'Hoglin',
    category: 'Hostile',
    heightBlocks: 1.4,
    widthBlocks: 1.4,
    maxHealth: 40,
    textureKey: 'hoglin',
    texW: 128,
    texH: 64,
    variantLabel: 'Nether Tusks',
    defaultAccentColor: '#D97706',
    blueprint: {
      pivots: {
        head: [0, 18, 9],
        body: [0, 14, 0],
        rightArm: [-5, 11, 7],
        leftArm: [5, 11, 7],
        rightLeg: [-5, 10, -8],
        leftLeg: [5, 10, -8],
      },
      modelScale: 0.94,
      parts: [
        { bone: 'head', w: 14, h: 6, d: 19, offset: [0, -2, 6], uv: { u: 61, v: 1, w: 14, h: 6, d: 19 }, rotationDeg: [32, 0, 0] },
        { bone: 'head', w: 2, h: 11, d: 2, offset: [-7.5, -1, 13], uv: { u: 1, v: 13, w: 2, h: 11, d: 2 }, rotationDeg: [18, 0, -14] },
        { bone: 'head', w: 2, h: 11, d: 2, offset: [7.5, -1, 13], uv: { u: 10, v: 13, w: 2, h: 11, d: 2 }, rotationDeg: [18, 0, 14] },
        { bone: 'body', w: 16, h: 14, d: 26, offset: [0, 2, 0], uv: { u: 1, v: 1, w: 16, h: 14, d: 26 } },
        { bone: 'rightArm', w: 6, h: 14, d: 6, offset: [0, -4, 0], uv: { u: 66, v: 42, w: 6, h: 14, d: 6 } },
        { bone: 'leftArm', w: 6, h: 14, d: 6, offset: [0, -4, 0], uv: { u: 41, v: 42, w: 6, h: 14, d: 6 } },
        { bone: 'rightLeg', w: 5, h: 11, d: 5, offset: [0, -4.5, 0], uv: { u: 21, v: 45, w: 5, h: 11, d: 5 } },
        { bone: 'leftLeg', w: 5, h: 11, d: 5, offset: [0, -4.5, 0], uv: { u: 0, v: 45, w: 5, h: 11, d: 5 } },
      ],
    },
  },
  {
    type: 'silverfish',
    name: 'Silverfish',
    category: 'Hostile',
    heightBlocks: 0.3,
    widthBlocks: 0.4,
    maxHealth: 8,
    textureKey: 'silverfish',
    texW: 64,
    texH: 32,
    variantLabel: 'Stronghold Crawler',
    defaultAccentColor: '#94A3B8',
    blueprint: {
      pivots: {
        head: [0, 2, 5],
        body: [0, 2, 0],
        rightArm: [0, 2, 0],
        leftArm: [0, 2, 0],
        rightLeg: [0, 1.5, -5],
        leftLeg: [0, 1.5, -5],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 3, h: 2, d: 2, offset: [0, 0, 1], uv: { u: 0, v: 0, w: 3, h: 2, d: 2 } },
        { bone: 'body', w: 4, h: 3, d: 2, offset: [0, 0.5, 3], uv: { u: 0, v: 4, w: 4, h: 3, d: 2 } },
        { bone: 'body', w: 6, h: 4, d: 3, offset: [0, 1, 0.5], uv: { u: 0, v: 9, w: 6, h: 4, d: 3 } },
        { bone: 'body', w: 3, h: 3, d: 3, offset: [0, 0.5, -2.5], uv: { u: 0, v: 16, w: 3, h: 3, d: 3 } },
        { bone: 'rightLeg', w: 2, h: 2, d: 3, offset: [0, 0, -0.5], uv: { u: 0, v: 22, w: 2, h: 2, d: 3 } },
        { bone: 'rightLeg', w: 2, h: 1, d: 2, offset: [0, -0.5, -3], uv: { u: 11, v: 0, w: 2, h: 1, d: 2 } },
      ],
    },
  },
  {
    type: 'endermite',
    name: 'Endermite',
    category: 'Hostile',
    heightBlocks: 0.3,
    widthBlocks: 0.4,
    maxHealth: 8,
    textureKey: 'endermite',
    texW: 64,
    texH: 32,
    variantLabel: 'Ender Pearl Mite',
    defaultAccentColor: '#A855F7',
    blueprint: {
      pivots: {
        head: [0, 2, 4],
        body: [0, 2, 0],
        rightArm: [0, 2, 0],
        leftArm: [0, 2, 0],
        rightLeg: [0, 1.5, -4],
        leftLeg: [0, 1.5, -4],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 4, h: 3, d: 2, offset: [0, 0.5, 0], uv: { u: 0, v: 0, w: 4, h: 3, d: 2 } },
        { bone: 'body', w: 6, h: 4, d: 5, offset: [0, 1, 0.5], uv: { u: 0, v: 5, w: 6, h: 4, d: 5 } },
        { bone: 'rightLeg', w: 3, h: 3, d: 1, offset: [0, 0.5, 0.5], uv: { u: 0, v: 14, w: 3, h: 3, d: 1 } },
        { bone: 'rightLeg', w: 1, h: 2, d: 1, offset: [0, 0, -1], uv: { u: 0, v: 18, w: 1, h: 2, d: 1 } },
      ],
    },
  },
  {
    type: 'polar_bear',
    name: 'Polar Bear',
    category: 'Neutral',
    heightBlocks: 1.4,
    widthBlocks: 1.4,
    maxHealth: 30,
    textureKey: 'polar_bear',
    texW: 128,
    texH: 64,
    variantLabel: 'Arctic Giant',
    defaultAccentColor: '#F1F5F9',
    blueprint: {
      pivots: {
        head: [0, 14, 15],
        body: [0, 13, 0],
        rightArm: [-5, 10, 9],
        leftArm: [5, 10, 9],
        rightLeg: [-5, 10, -9],
        leftLeg: [5, 10, -9],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 7, h: 7, d: 7, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 7, h: 7, d: 7 } },
        { bone: 'head', w: 5, h: 3, d: 3, offset: [0, -1.5, 6.5], uv: { u: 0, v: 44, w: 5, h: 3, d: 3 } },
        { bone: 'head', w: 2, h: 2, d: 1, offset: [-3.5, 4, 1], uv: { u: 26, v: 0, w: 2, h: 2, d: 1 } },
        { bone: 'head', w: 2, h: 2, d: 1, offset: [3.5, 4, 1], uv: { u: 26, v: 0, w: 2, h: 2, d: 1 } },
        { bone: 'body', w: 14, h: 14, d: 12, offset: [0, 2, 5], uv: { u: 0, v: 19, w: 14, h: 14, d: 12 }, rotationDeg: [90, 0, 0] },
        { bone: 'body', w: 12, h: 12, d: 10, offset: [0, 1, -7], uv: { u: 39, v: 0, w: 12, h: 12, d: 10 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 4, h: 10, d: 6, offset: [0, -5, 0], uv: { u: 50, v: 40, w: 4, h: 10, d: 6 } },
        { bone: 'leftArm', w: 4, h: 10, d: 6, offset: [0, -5, 0], uv: { u: 50, v: 40, w: 4, h: 10, d: 6 } },
        { bone: 'rightLeg', w: 4, h: 10, d: 8, offset: [0, -5, 0], uv: { u: 50, v: 22, w: 4, h: 10, d: 8 } },
        { bone: 'leftLeg', w: 4, h: 10, d: 8, offset: [0, -5, 0], uv: { u: 50, v: 22, w: 4, h: 10, d: 8 } },
      ],
    },
  },
  {
    type: 'panda',
    name: 'Panda',
    category: 'Neutral',
    heightBlocks: 1.25,
    widthBlocks: 1.3,
    maxHealth: 20,
    textureKey: 'panda',
    texW: 64,
    texH: 64,
    variantLabel: 'Bamboo Munch',
    defaultAccentColor: '#22C55E',
    blueprint: {
      pivots: {
        head: [0, 13, 12],
        body: [0, 12, 0],
        rightArm: [-5.5, 9, 7],
        leftArm: [5.5, 9, 7],
        rightLeg: [-5.5, 9, -7],
        leftLeg: [5.5, 9, -7],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 13, h: 10, d: 9, offset: [0, 0, 3], uv: { u: 0, v: 6, w: 13, h: 10, d: 9 } },
        { bone: 'head', w: 7, h: 5, d: 2, offset: [0, -2, 8.5], uv: { u: 45, v: 16, w: 7, h: 5, d: 2 } },
        { bone: 'head', w: 5, h: 4, d: 1, offset: [-6, 6, 3], uv: { u: 52, v: 25, w: 5, h: 4, d: 1 } },
        { bone: 'head', w: 5, h: 4, d: 1, offset: [6, 6, 3], uv: { u: 52, v: 25, w: 5, h: 4, d: 1 } },
        { bone: 'body', w: 14, h: 18, d: 13, offset: [0, 2, 0], uv: { u: 0, v: 25, w: 14, h: 18, d: 13 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 6, h: 9, d: 6, offset: [0, -4.5, 0], uv: { u: 40, v: 0, w: 6, h: 9, d: 6 } },
        { bone: 'leftArm', w: 6, h: 9, d: 6, offset: [0, -4.5, 0], uv: { u: 40, v: 0, w: 6, h: 9, d: 6 } },
        { bone: 'rightLeg', w: 6, h: 9, d: 6, offset: [0, -4.5, 0], uv: { u: 40, v: 0, w: 6, h: 9, d: 6 } },
        { bone: 'leftLeg', w: 6, h: 9, d: 6, offset: [0, -4.5, 0], uv: { u: 40, v: 0, w: 6, h: 9, d: 6 } },
      ],
    },
  },
  {
    type: 'goat',
    name: 'Goat',
    category: 'Neutral',
    heightBlocks: 1.3,
    widthBlocks: 0.9,
    maxHealth: 10,
    textureKey: 'goat',
    texW: 64,
    texH: 64,
    variantLabel: 'Mountain Ram',
    defaultAccentColor: '#F8FAFC',
    blueprint: {
      pivots: {
        head: [0, 17, 7],
        body: [0, 13, 0],
        rightArm: [-3, 10, 5],
        leftArm: [3, 10, 5],
        rightLeg: [-3, 10, -5],
        leftLeg: [3, 10, -5],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 5, h: 7, d: 10, offset: [0, 1, 2], uv: { u: 34, v: 46, w: 5, h: 7, d: 10 }, rotationDeg: [28, 0, 0] },
        { bone: 'head', w: 2, h: 7, d: 2, offset: [-2, 6, -1], uv: { u: 12, v: 55, w: 2, h: 7, d: 2 }, rotationDeg: [-15, 0, -6], hideInBaby: true },
        { bone: 'head', w: 2, h: 7, d: 2, offset: [2, 6, -1], uv: { u: 12, v: 55, w: 2, h: 7, d: 2 }, rotationDeg: [-15, 0, 6], hideInBaby: true },
        { bone: 'body', w: 9, h: 11, d: 16, offset: [0, 1, 0], uv: { u: 1, v: 1, w: 9, h: 11, d: 16 } },
        { bone: 'rightArm', w: 3, h: 10, d: 3, offset: [0, -5, 0], uv: { u: 35, v: 2, w: 3, h: 10, d: 3 } },
        { bone: 'leftArm', w: 3, h: 10, d: 3, offset: [0, -5, 0], uv: { u: 49, v: 2, w: 3, h: 10, d: 3 } },
        { bone: 'rightLeg', w: 3, h: 10, d: 3, offset: [0, -5, 0], uv: { u: 36, v: 29, w: 3, h: 10, d: 3 } },
        { bone: 'leftLeg', w: 3, h: 10, d: 3, offset: [0, -5, 0], uv: { u: 49, v: 29, w: 3, h: 10, d: 3 } },
      ],
    },
  },
  {
    type: 'llama',
    name: 'Llama',
    category: 'Neutral',
    heightBlocks: 1.87,
    widthBlocks: 0.9,
    maxHealth: 22,
    textureKey: 'llama',
    texW: 128,
    texH: 64,
    variantLabel: 'Trader Caravan',
    defaultAccentColor: '#FDE68A',
    blueprint: {
      pivots: {
        head: [0, 22, 8],
        body: [0, 18, 0],
        rightArm: [-3.5, 14, 6],
        leftArm: [3.5, 14, 6],
        rightLeg: [-3.5, 14, -6],
        leftLeg: [3.5, 14, -6],
      },
      modelScale: 0.98,
      parts: [
        { bone: 'head', w: 8, h: 18, d: 6, offset: [0, 5, 0], uv: { u: 0, v: 14, w: 8, h: 18, d: 6 } },
        { bone: 'head', w: 4, h: 4, d: 9, offset: [0, 11, 5.5], uv: { u: 0, v: 0, w: 4, h: 4, d: 9 } },
        { bone: 'head', w: 3, h: 3, d: 2, offset: [-3, 15.5, 0], uv: { u: 17, v: 0, w: 3, h: 3, d: 2 } },
        { bone: 'head', w: 3, h: 3, d: 2, offset: [3, 15.5, 0], uv: { u: 17, v: 0, w: 3, h: 3, d: 2 } },
        { bone: 'body', w: 12, h: 18, d: 10, offset: [0, 0, 0], uv: { u: 29, v: 0, w: 12, h: 18, d: 10 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
        { bone: 'leftArm', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
      ],
    },
  },
  {
    type: 'dolphin',
    name: 'Dolphin',
    category: 'Neutral',
    heightBlocks: 0.6,
    widthBlocks: 0.9,
    maxHealth: 10,
    textureKey: 'dolphin',
    texW: 64,
    texH: 64,
    variantLabel: 'Ocean Leap',
    defaultAccentColor: '#38BDF8',
    blueprint: {
      pivots: {
        head: [0, 6, 7],
        body: [0, 6, 0],
        rightArm: [-4, 4, 2],
        leftArm: [4, 4, 2],
        rightLeg: [0, 5, -7],
        leftLeg: [0, 5, -7],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 8, h: 7, d: 6, offset: [0, 0, 3], uv: { u: 0, v: 0, w: 8, h: 7, d: 6 } },
        { bone: 'head', w: 2, h: 2, d: 4, offset: [0, -2, 8], uv: { u: 0, v: 13, w: 2, h: 2, d: 4 } },
        { bone: 'body', w: 8, h: 7, d: 13, offset: [0, 0, 0], uv: { u: 22, v: 0, w: 8, h: 7, d: 13 } },
        { bone: 'body', w: 1, h: 4, d: 5, offset: [0, 5, 0], uv: { u: 51, v: 0, w: 1, h: 4, d: 5 }, rotationDeg: [-28, 0, 0] },
        { bone: 'rightArm', w: 1, h: 4, d: 7, offset: [-2, 0, 0], uv: { u: 48, v: 20, w: 1, h: 4, d: 7 }, rotationDeg: [0, 0, -55] },
        { bone: 'leftArm', w: 1, h: 4, d: 7, offset: [2, 0, 0], uv: { u: 48, v: 20, w: 1, h: 4, d: 7 }, rotationDeg: [0, 0, 55] },
        { bone: 'rightLeg', w: 4, h: 5, d: 11, offset: [0, 0, -5], uv: { u: 0, v: 19, w: 4, h: 5, d: 11 } },
        { bone: 'rightLeg', w: 10, h: 1, d: 6, offset: [0, 0, -12], uv: { u: 19, v: 20, w: 10, h: 1, d: 6 } },
      ],
    },
  },
  {
    type: 'pufferfish',
    name: 'Pufferfish',
    category: 'Neutral',
    heightBlocks: 0.7,
    widthBlocks: 0.7,
    maxHealth: 3,
    textureKey: 'pufferfish',
    texW: 32,
    texH: 32,
    variantLabel: 'Spiky Puff',
    defaultAccentColor: '#FACC15',
    blueprint: {
      pivots: {
        head: [0, 5, 0],
        body: [0, 5, 0],
        rightArm: [-4, 5, 0],
        leftArm: [4, 5, 0],
        rightLeg: [0, 5, -4],
        leftLeg: [0, 5, -4],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'body', w: 8, h: 8, d: 8, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 8, h: 8, d: 8 } },
        { bone: 'rightArm', w: 2, h: 1, d: 2, offset: [-1, 0, 1], uv: { u: 24, v: 0, w: 2, h: 1, d: 2 } },
        { bone: 'leftArm', w: 2, h: 1, d: 2, offset: [1, 0, 1], uv: { u: 24, v: 3, w: 2, h: 1, d: 2 } },
        { bone: 'body', w: 8, h: 1, d: 1, offset: [0, 4.5, 3], uv: { u: 14, v: 17, w: 8, h: 1, d: 0 } },
        { bone: 'body', w: 8, h: 1, d: 1, offset: [0, 4.5, -3], uv: { u: 14, v: 17, w: 8, h: 1, d: 0 } },
      ],
    },
  },
  {
    type: 'strider',
    name: 'Strider',
    category: 'Passive',
    heightBlocks: 1.7,
    widthBlocks: 0.9,
    maxHealth: 20,
    textureKey: 'strider',
    texW: 64,
    texH: 128,
    variantLabel: 'Lava Walker',
    defaultAccentColor: '#EC4899',
    blueprint: {
      pivots: {
        head: [0, 21, 0],
        body: [0, 21, 0],
        rightArm: [-8, 22, 0],
        leftArm: [8, 22, 0],
        rightLeg: [-4, 15, 0],
        leftLeg: [4, 15, 0],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 16, h: 14, d: 16, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 16, h: 14, d: 16 } },
        { bone: 'rightArm', w: 12, h: 0.6, d: 16, offset: [-5, 3, 0], uv: { u: 4, v: 33, w: 12, h: 1, d: 16 }, rotationDeg: [0, 0, 38] },
        { bone: 'leftArm', w: 12, h: 0.6, d: 16, offset: [5, 3, 0], uv: { u: 4, v: 33, w: 12, h: 1, d: 16 }, rotationDeg: [0, 0, -38] },
        { bone: 'rightLeg', w: 4, h: 16, d: 4, offset: [0, -7, 0], uv: { u: 0, v: 32, w: 4, h: 16, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 16, d: 4, offset: [0, -7, 0], uv: { u: 0, v: 55, w: 4, h: 16, d: 4 } },
      ],
    },
  },
  {
    type: 'cat',
    name: 'Cat',
    category: 'Passive',
    heightBlocks: 0.7,
    widthBlocks: 0.6,
    maxHealth: 10,
    textureKey: 'cat',
    texW: 64,
    texH: 32,
    variantLabel: 'Tabby Purr',
    defaultAccentColor: '#D97706',
    blueprint: {
      pivots: {
        head: [0, 9, 8],
        body: [0, 8, 0],
        rightArm: [-1.5, 6, 5],
        leftArm: [1.5, 6, 5],
        rightLeg: [-1.5, 6, -5],
        leftLeg: [1.5, 6, -5],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 5, h: 4, d: 5, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 5, h: 4, d: 5 } },
        { bone: 'head', w: 3, h: 2, d: 2, offset: [0, -1, 5], uv: { u: 0, v: 24, w: 3, h: 2, d: 2 } },
        { bone: 'head', w: 1, h: 1, d: 2, offset: [-2, 2.5, 1.5], uv: { u: 0, v: 10, w: 1, h: 1, d: 2 } },
        { bone: 'head', w: 1, h: 1, d: 2, offset: [2, 2.5, 1.5], uv: { u: 6, v: 10, w: 1, h: 1, d: 2 } },
        { bone: 'body', w: 4, h: 16, d: 6, offset: [0, 0, 0], uv: { u: 20, v: 0, w: 4, h: 16, d: 6 }, rotationDeg: [90, 0, 0] },
        { bone: 'body', w: 1, h: 8, d: 1, offset: [0, 1, -10.5], uv: { u: 0, v: 15, w: 1, h: 8, d: 1 }, rotationDeg: [-55, 0, 0] },
        { bone: 'rightArm', w: 2, h: 10, d: 2, offset: [0, -3, 0], uv: { u: 40, v: 0, w: 2, h: 10, d: 2 } },
        { bone: 'leftArm', w: 2, h: 10, d: 2, offset: [0, -3, 0], uv: { u: 40, v: 0, w: 2, h: 10, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 8, v: 13, w: 2, h: 6, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 8, v: 13, w: 2, h: 6, d: 2 } },
      ],
    },
  },
  {
    type: 'horse',
    name: 'Horse',
    category: 'Passive',
    heightBlocks: 1.6,
    widthBlocks: 1.4,
    maxHealth: 22,
    textureKey: 'horse',
    texW: 64,
    texH: 64,
    variantLabel: 'Gallop Stride',
    defaultAccentColor: '#92400E',
    blueprint: {
      pivots: {
        head: [0, 21, 9],
        body: [0, 16, 0],
        rightArm: [-4, 13, 8],
        leftArm: [4, 13, 8],
        rightLeg: [-4, 13, -9],
        leftLeg: [4, 13, -9],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 4, h: 12, d: 7, offset: [0, 4, 1], uv: { u: 0, v: 35, w: 4, h: 12, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 6, h: 5, d: 7, offset: [0, 10, 3], uv: { u: 0, v: 13, w: 6, h: 5, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 4, h: 5, d: 5, offset: [0, 9, 8.5], uv: { u: 0, v: 25, w: 4, h: 5, d: 5 }, rotationDeg: [22, 0, 0] },
        { bone: 'body', w: 10, h: 10, d: 22, offset: [0, 0, 0], uv: { u: 0, v: 32, w: 10, h: 10, d: 22 } },
        { bone: 'body', w: 3, h: 14, d: 4, offset: [0, -2, -12.5], uv: { u: 42, v: 36, w: 3, h: 14, d: 4 }, rotationDeg: [-24, 0, 0] },
        { bone: 'rightArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
      ],
    },
  },
  {
    type: 'sniffer',
    name: 'Sniffer',
    category: 'Passive',
    heightBlocks: 1.75,
    widthBlocks: 1.9,
    maxHealth: 14,
    textureKey: 'sniffer',
    texW: 192,
    texH: 192,
    variantLabel: 'Ancient Seed Sniff',
    defaultAccentColor: '#16A34A',
    blueprint: {
      pivots: {
        head: [0, 14, 19],
        body: [0, 15, 0],
        rightArm: [-9, 10, 12],
        leftArm: [9, 10, 12],
        rightLeg: [-9, 10, -12],
        leftLeg: [9, 10, -12],
      },
      modelScale: 0.84,
      parts: [
        { bone: 'head', w: 13, h: 14, d: 11, offset: [0, 0, 5], uv: { u: 8, v: 15, w: 13, h: 14, d: 11 } },
        { bone: 'head', w: 13, h: 6, d: 9, offset: [0, -2, 14], uv: { u: 10, v: 45, w: 13, h: 6, d: 9 } },
        { bone: 'head', w: 1, h: 19, d: 7, offset: [-7.5, -2, 4], uv: { u: 48, v: 0, w: 1, h: 19, d: 7 } },
        { bone: 'head', w: 1, h: 19, d: 7, offset: [7.5, -2, 4], uv: { u: 2, v: 0, w: 1, h: 19, d: 7 } },
        { bone: 'body', w: 25, h: 20, d: 40, offset: [0, 4, 0], uv: { u: 62, v: 68, w: 25, h: 20, d: 40 } },
        { bone: 'rightArm', w: 7, h: 10, d: 8, offset: [0, -5, 0], uv: { u: 32, v: 87, w: 7, h: 10, d: 8 } },
        { bone: 'leftArm', w: 7, h: 10, d: 8, offset: [0, -5, 0], uv: { u: 0, v: 87, w: 7, h: 10, d: 8 } },
        { bone: 'rightLeg', w: 7, h: 10, d: 8, offset: [0, -5, 0], uv: { u: 32, v: 123, w: 7, h: 10, d: 8 } },
        { bone: 'leftLeg', w: 7, h: 10, d: 8, offset: [0, -5, 0], uv: { u: 0, v: 123, w: 7, h: 10, d: 8 } },
      ],
    },
  },
  {
    type: 'camel',
    name: 'Camel',
    category: 'Passive',
    heightBlocks: 2.38,
    widthBlocks: 1.7,
    maxHealth: 32,
    textureKey: 'camel',
    texW: 128,
    texH: 128,
    variantLabel: 'Desert Dash',
    defaultAccentColor: '#D97706',
    blueprint: {
      pivots: {
        head: [0, 25, 11],
        body: [0, 22, 0],
        rightArm: [-5, 20, 9],
        leftArm: [5, 20, 9],
        rightLeg: [-5, 20, -9],
        leftLeg: [5, 20, -9],
      },
      modelScale: 0.94,
      parts: [
        { bone: 'head', w: 7, h: 14, d: 7, offset: [0, 5, 4], uv: { u: 21, v: 0, w: 7, h: 14, d: 7 } },
        { bone: 'head', w: 5, h: 5, d: 6, offset: [0, 9, 10], uv: { u: 50, v: 0, w: 5, h: 5, d: 6 } },
        { bone: 'body', w: 15, h: 12, d: 27, offset: [0, 2, 0], uv: { u: 0, v: 25, w: 15, h: 12, d: 27 } },
        { bone: 'body', w: 9, h: 5, d: 11, offset: [0, 10.5, 0], uv: { u: 74, v: 0, w: 9, h: 5, d: 11 } },
        { bone: 'rightArm', w: 5, h: 21, d: 5, offset: [0, -9.5, 0], uv: { u: 0, v: 26, w: 5, h: 21, d: 5 } },
        { bone: 'leftArm', w: 5, h: 21, d: 5, offset: [0, -9.5, 0], uv: { u: 0, v: 0, w: 5, h: 21, d: 5 } },
        { bone: 'rightLeg', w: 5, h: 21, d: 5, offset: [0, -9.5, 0], uv: { u: 94, v: 16, w: 5, h: 21, d: 5 } },
        { bone: 'leftLeg', w: 5, h: 21, d: 5, offset: [0, -9.5, 0], uv: { u: 58, v: 16, w: 5, h: 21, d: 5 } },
      ],
    },
  },
  {
    type: 'turtle',
    name: 'Turtle',
    category: 'Passive',
    heightBlocks: 0.4,
    widthBlocks: 1.2,
    maxHealth: 30,
    textureKey: 'turtle',
    texW: 128,
    texH: 64,
    variantLabel: 'Ocean Swim',
    defaultAccentColor: '#22C55E',
    blueprint: {
      pivots: {
        head: [0, 4, 11],
        body: [0, 4, 0],
        rightArm: [-9, 2, 6],
        leftArm: [9, 2, 6],
        rightLeg: [-5, 2, -10],
        leftLeg: [5, 2, -10],
      },
      modelScale: 0.9,
      parts: [
        { bone: 'head', w: 6, h: 5, d: 6, offset: [0, 0, 3], uv: { u: 3, v: 0, w: 6, h: 5, d: 6 } },
        { bone: 'body', w: 19, h: 20, d: 6, offset: [0, 1, 0], uv: { u: 7, v: 37, w: 19, h: 20, d: 6 }, rotationDeg: [90, 0, 0] },
        { bone: 'rightArm', w: 13, h: 1, d: 5, offset: [-5, 0, 0], uv: { u: 27, v: 30, w: 13, h: 1, d: 5 } },
        { bone: 'leftArm', w: 13, h: 1, d: 5, offset: [5, 0, 0], uv: { u: 27, v: 24, w: 13, h: 1, d: 5 } },
        { bone: 'rightLeg', w: 4, h: 1, d: 10, offset: [0, 0, -4], uv: { u: 1, v: 23, w: 4, h: 1, d: 10 } },
        { bone: 'leftLeg', w: 4, h: 1, d: 10, offset: [0, 0, -4], uv: { u: 1, v: 12, w: 4, h: 1, d: 10 } },
      ],
    },
  },
  {
    type: 'squid',
    name: 'Squid',
    category: 'Passive',
    heightBlocks: 0.8,
    widthBlocks: 0.8,
    maxHealth: 10,
    textureKey: 'squid',
    texW: 64,
    texH: 32,
    variantLabel: 'Ink Jet',
    defaultAccentColor: '#3B82F6',
    blueprint: {
      pivots: {
        head: [0, 20, 0],
        body: [0, 20, 0],
        rightArm: [-4, 12, 0],
        leftArm: [4, 12, 0],
        rightLeg: [0, 12, 4],
        leftLeg: [0, 12, -4],
      },
      modelScale: 0.65,
      parts: [
        { bone: 'head', w: 12, h: 16, d: 12, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 12, h: 16, d: 12 } },
        { bone: 'rightArm', w: 2, h: 18, d: 2, offset: [0, -7, 2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, 12] },
        { bone: 'rightArm', w: 2, h: 18, d: 2, offset: [0, -7, -2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, 12] },
        { bone: 'leftArm', w: 2, h: 18, d: 2, offset: [0, -7, 2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, -12] },
        { bone: 'leftArm', w: 2, h: 18, d: 2, offset: [0, -7, -2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, -12] },
        { bone: 'rightLeg', w: 2, h: 18, d: 2, offset: [-2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [-12, 0, 0] },
        { bone: 'rightLeg', w: 2, h: 18, d: 2, offset: [2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [-12, 0, 0] },
        { bone: 'leftLeg', w: 2, h: 18, d: 2, offset: [-2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [12, 0, 0] },
        { bone: 'leftLeg', w: 2, h: 18, d: 2, offset: [2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [12, 0, 0] },
      ],
    },
  },
  {
    type: 'glow_squid',
    name: 'Glow Squid',
    category: 'Passive',
    heightBlocks: 0.8,
    widthBlocks: 0.8,
    maxHealth: 10,
    textureKey: 'glow_squid',
    texW: 64,
    texH: 32,
    variantLabel: 'Bioluminescent Glow',
    defaultAccentColor: '#22D3EE',
    blueprint: {
      pivots: {
        head: [0, 20, 0],
        body: [0, 20, 0],
        rightArm: [-4, 12, 0],
        leftArm: [4, 12, 0],
        rightLeg: [0, 12, 4],
        leftLeg: [0, 12, -4],
      },
      modelScale: 0.65,
      parts: [
        { bone: 'head', w: 12, h: 16, d: 12, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 12, h: 16, d: 12 }, emissive: true },
        { bone: 'rightArm', w: 2, h: 18, d: 2, offset: [0, -7, 2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, 12], emissive: true },
        { bone: 'rightArm', w: 2, h: 18, d: 2, offset: [0, -7, -2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, 12], emissive: true },
        { bone: 'leftArm', w: 2, h: 18, d: 2, offset: [0, -7, 2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, -12], emissive: true },
        { bone: 'leftArm', w: 2, h: 18, d: 2, offset: [0, -7, -2], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [0, 0, -12], emissive: true },
        { bone: 'rightLeg', w: 2, h: 18, d: 2, offset: [-2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [-12, 0, 0], emissive: true },
        { bone: 'rightLeg', w: 2, h: 18, d: 2, offset: [2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [-12, 0, 0], emissive: true },
        { bone: 'leftLeg', w: 2, h: 18, d: 2, offset: [-2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [12, 0, 0], emissive: true },
        { bone: 'leftLeg', w: 2, h: 18, d: 2, offset: [2, -7, 0], uv: { u: 48, v: 0, w: 2, h: 18, d: 2 }, rotationDeg: [12, 0, 0], emissive: true },
      ],
    },
  },
  {
    type: 'bat',
    name: 'Bat',
    category: 'Passive',
    heightBlocks: 0.9,
    widthBlocks: 0.5,
    maxHealth: 6,
    textureKey: 'bat',
    texW: 32,
    texH: 32,
    variantLabel: 'Cave Flight',
    defaultAccentColor: '#64748B',
    blueprint: {
      pivots: {
        head: [0, 14, 0],
        body: [0, 10, 0],
        rightArm: [-3, 11, 0],
        leftArm: [3, 11, 0],
        rightLeg: [0, 7, 0],
        leftLeg: [0, 7, 0],
      },
      modelScale: 0.85,
      parts: [
        { bone: 'head', w: 4, h: 3, d: 4, offset: [0, 1.5, 0], uv: { u: 0, v: 7, w: 4, h: 3, d: 4 } },
        { bone: 'head', w: 2, h: 3, d: 1, offset: [-2.5, 3.5, 0], uv: { u: 1, v: 15, w: 2, h: 3, d: 1 } },
        { bone: 'head', w: 2, h: 3, d: 1, offset: [2.5, 3.5, 0], uv: { u: 8, v: 15, w: 2, h: 3, d: 1 } },
        { bone: 'body', w: 4, h: 5, d: 3, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 4, h: 5, d: 3 } },
        { bone: 'rightArm', w: 10, h: 8, d: 0.6, offset: [-5, 0, 0], uv: { u: 16, v: 0, w: 7, h: 7, d: 0 } },
        { bone: 'leftArm', w: 10, h: 8, d: 0.6, offset: [5, 0, 0], uv: { u: 16, v: 7, w: 7, h: 7, d: 0 } },
      ],
    },
  },
  {
    type: 'parrot',
    name: 'Parrot',
    category: 'Passive',
    heightBlocks: 0.9,
    widthBlocks: 0.5,
    maxHealth: 6,
    textureKey: 'parrot',
    texW: 32,
    texH: 32,
    variantLabel: 'Jungle Perch',
    defaultAccentColor: '#EF4444',
    blueprint: {
      pivots: {
        head: [0, 9.5, 0],
        body: [0, 6.5, 0],
        rightArm: [-2, 8, 0],
        leftArm: [2, 8, 0],
        rightLeg: [-1, 3, 0],
        leftLeg: [1, 3, 0],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 2, h: 3, d: 2, offset: [0, 1.5, 0], uv: { u: 2, v: 2, w: 2, h: 3, d: 2 } },
        { bone: 'head', w: 2, h: 2, d: 2, offset: [0, 1.2, 1.5], uv: { u: 11, v: 7, w: 2, h: 2, d: 2 } },
        { bone: 'head', w: 1, h: 2, d: 4, offset: [0, 3.8, -0.5], uv: { u: 2, v: 18, w: 1, h: 2, d: 4 } },
        { bone: 'body', w: 3, h: 6, d: 3, offset: [0, 0, 0], uv: { u: 2, v: 8, w: 3, h: 6, d: 3 } },
        { bone: 'body', w: 2, h: 4, d: 1, offset: [0, -3.5, -2], uv: { u: 22, v: 1, w: 2, h: 4, d: 1 }, rotationDeg: [28, 0, 0] },
        { bone: 'rightArm', w: 1, h: 5, d: 3, offset: [-0.2, -2, 0], uv: { u: 19, v: 8, w: 1, h: 5, d: 3 } },
        { bone: 'leftArm', w: 1, h: 5, d: 3, offset: [0.2, -2, 0], uv: { u: 19, v: 8, w: 1, h: 5, d: 3 } },
        { bone: 'rightLeg', w: 1, h: 3, d: 1, offset: [0, -1.5, 0], uv: { u: 14, v: 18, w: 1, h: 3, d: 1 } },
        { bone: 'leftLeg', w: 1, h: 3, d: 1, offset: [0, -1.5, 0], uv: { u: 14, v: 18, w: 1, h: 3, d: 1 } },
      ],
    },
  },
  {
    type: 'rabbit',
    name: 'Rabbit',
    category: 'Passive',
    heightBlocks: 0.5,
    widthBlocks: 0.4,
    maxHealth: 3,
    textureKey: 'rabbit',
    texW: 64,
    texH: 32,
    variantLabel: 'Meadow Hop',
    defaultAccentColor: '#A16207',
    blueprint: {
      pivots: {
        head: [0, 7.5, 4.5],
        body: [0, 5, 0],
        rightArm: [-2, 4, 3],
        leftArm: [2, 4, 3],
        rightLeg: [-2.5, 4, -3],
        leftLeg: [2.5, 4, -3],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 5, h: 4, d: 5, offset: [0, 0, 1.5], uv: { u: 32, v: 0, w: 5, h: 4, d: 5 } },
        { bone: 'head', w: 2, h: 5, d: 1, offset: [-1.5, 4, 0.5], uv: { u: 52, v: 0, w: 2, h: 5, d: 1 } },
        { bone: 'head', w: 2, h: 5, d: 1, offset: [1.5, 4, 0.5], uv: { u: 58, v: 0, w: 2, h: 5, d: 1 } },
        { bone: 'body', w: 6, h: 5, d: 10, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 6, h: 5, d: 10 }, rotationDeg: [-14, 0, 0] },
        { bone: 'body', w: 3, h: 3, d: 2, offset: [0, 0.5, -5.5], uv: { u: 52, v: 6, w: 3, h: 3, d: 2 } },
        { bone: 'rightArm', w: 2, h: 5, d: 2, offset: [0, -2, 0], uv: { u: 8, v: 15, w: 2, h: 5, d: 2 } },
        { bone: 'leftArm', w: 2, h: 5, d: 2, offset: [0, -2, 0], uv: { u: 0, v: 15, w: 2, h: 5, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 4, d: 5, offset: [0, -1.5, -0.5], uv: { u: 30, v: 15, w: 2, h: 4, d: 5 } },
        { bone: 'leftLeg', w: 2, h: 4, d: 5, offset: [0, -1.5, -0.5], uv: { u: 16, v: 15, w: 2, h: 4, d: 5 } },
        { bone: 'rightLeg', w: 2, h: 1, d: 7, offset: [0, -3.5, 1], uv: { u: 26, v: 24, w: 2, h: 1, d: 7 } },
        { bone: 'leftLeg', w: 2, h: 1, d: 7, offset: [0, -3.5, 1], uv: { u: 8, v: 24, w: 2, h: 1, d: 7 } },
      ],
    },
  },
  {
    type: 'ender_dragon',
    name: 'Ender Dragon',
    category: 'Boss',
    heightBlocks: 8.0,
    widthBlocks: 16.0,
    maxHealth: 200,
    textureKey: 'ender_dragon',
    overlayTextureKey: 'ender_dragon_eyes',
    texW: 256,
    texH: 256,
    variantLabel: 'End Boss Hover',
    defaultAccentColor: '#D946EF',
    blueprint: {
      pivots: {
        head: [0, 32, 34],
        body: [0, 26, 0],
        rightArm: [-12, 30, 6],
        leftArm: [12, 30, 6],
        rightLeg: [-10, 18, -14],
        leftLeg: [10, 18, -14],
      },
      modelScale: 0.72,
      parts: [
        // Dragon head + snout + horns + articulated lower jaw + glowing magenta eyes!
        { bone: 'head', w: 16, h: 16, d: 16, offset: [0, 2, 6], uv: { u: 112, v: 30, w: 16, h: 16, d: 16 } },
        { bone: 'head', w: 16, h: 16, d: 16, offset: [0, 2, 6], uv: { u: 112, v: 30, w: 16, h: 16, d: 16 }, inflate: 0.25, layer: 'overlay', emissive: true },
        { bone: 'head', w: 12, h: 5, d: 16, offset: [0, 0, 21], uv: { u: 176, v: 44, w: 12, h: 5, d: 16 } },
        { bone: 'head', w: 12, h: 4, d: 16, offset: [0, -5, 21], uv: { u: 176, v: 65, w: 12, h: 4, d: 16 }, isDragonJaw: true },
        { bone: 'head', w: 2, h: 4, d: 6, offset: [-5, 11, 2], uv: { u: 0, v: 0, w: 2, h: 4, d: 6 } },
        { bone: 'head', w: 2, h: 4, d: 6, offset: [5, 11, 2], uv: { u: 0, v: 0, w: 2, h: 4, d: 6 } },
        // Segmented Neck
        { bone: 'body', w: 10, h: 10, d: 10, offset: [0, 5, 24], uv: { u: 192, v: 104, w: 10, h: 10, d: 10 } },
        { bone: 'body', w: 10, h: 10, d: 10, offset: [0, 4, 15], uv: { u: 192, v: 104, w: 10, h: 10, d: 10 } },
        // Main Body + Spinal Ridge
        { bone: 'body', w: 24, h: 24, d: 44, offset: [0, 0, -10], uv: { u: 0, v: 0, w: 24, h: 24, d: 44 } },
        { bone: 'body', w: 2, h: 6, d: 12, offset: [0, 14, 0], uv: { u: 220, v: 53, w: 2, h: 6, d: 12 } },
        { bone: 'body', w: 2, h: 6, d: 12, offset: [0, 14, -14], uv: { u: 220, v: 53, w: 2, h: 6, d: 12 } },
        // Tail segments
        { bone: 'body', w: 10, h: 10, d: 12, offset: [0, -2, -36], uv: { u: 192, v: 104, w: 10, h: 10, d: 12 } },
        { bone: 'body', w: 8, h: 8, d: 12, offset: [0, -3, -48], uv: { u: 192, v: 104, w: 8, h: 8, d: 12 } },
        { bone: 'body', w: 6, h: 6, d: 12, offset: [0, -4, -60], uv: { u: 192, v: 104, w: 6, h: 6, d: 12 } },
        // Giant Spread Dragon Wings (Right + Left)
        { bone: 'rightArm', w: 46, h: 6, d: 6, offset: [-23, 2, 0], uv: { u: 112, v: 88, w: 46, h: 6, d: 6 } },
        { bone: 'rightArm', w: 46, h: 1, d: 34, offset: [-23, 0, -17], uv: { u: 0, v: 88, w: 46, h: 1, d: 34 } },
        { bone: 'leftArm', w: 46, h: 6, d: 6, offset: [23, 2, 0], uv: { u: 112, v: 88, w: 46, h: 6, d: 6 } },
        { bone: 'leftArm', w: 46, h: 1, d: 34, offset: [23, 0, -17], uv: { u: 0, v: 88, w: 46, h: 1, d: 34 } },
        // Hind Legs
        { bone: 'rightLeg', w: 12, h: 20, d: 12, offset: [0, -8, 0], uv: { u: 0, v: 0, w: 12, h: 20, d: 12 } },
        { bone: 'leftLeg', w: 12, h: 20, d: 12, offset: [0, -8, 0], uv: { u: 0, v: 0, w: 12, h: 20, d: 12 } },
      ],
    },
  },

  // ===================== 15 ADDITIONAL OFFICIAL MOJANG 1.21.4 MOBS (COMPLETE 82-MOB ROSTER) =====================
  {
    type: 'zombie_villager',
    name: 'Zombie Villager',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 20,
    textureKey: 'zombie_villager',
    texW: 64,
    texH: 64,
    variantLabel: 'Cured Outstretched Arms',
    defaultAccentColor: '#65A30D',
    blueprint: {
      pivots: {
        head: [0, 24, 0],
        body: [0, 12, 0],
        rightArm: [-6, 22, 0],
        leftArm: [6, 22, 0],
        rightLeg: [-2, 12, 0],
        leftLeg: [2, 12, 0],
      },
      modelScale: 0.975,
      previewBoneRotations: { rightArm: [-80, 0, 0], leftArm: [-80, 0, 0] },
      parts: [
        { bone: 'head', w: 8, h: 10, d: 8, offset: [0, 5, 0], uv: { u: 0, v: 0, w: 8, h: 10, d: 8 } },
        { bone: 'head', w: 2, h: 4, d: 2, offset: [0, 2, 5], uv: { u: 24, v: 0, w: 2, h: 4, d: 2 }, isNose: true },
        { bone: 'body', w: 8, h: 12, d: 6, offset: [0, 6, 0], uv: { u: 16, v: 20, w: 8, h: 12, d: 6 } },
        { bone: 'rightArm', w: 4, h: 12, d: 4, offset: [0, -4, 0], uv: { u: 44, v: 22, w: 4, h: 12, d: 4 } },
        { bone: 'leftArm', w: 4, h: 12, d: 4, offset: [0, -4, 0], uv: { u: 44, v: 22, w: 4, h: 12, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 22, w: 4, h: 12, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 12, d: 4, offset: [0, -6, 0], uv: { u: 0, v: 22, w: 4, h: 12, d: 4 } },
      ],
    },
  },
  {
    type: 'vex',
    name: 'Vex',
    category: 'Hostile',
    heightBlocks: 0.8,
    widthBlocks: 0.4,
    maxHealth: 14,
    textureKey: 'vex',
    overlayTextureKey: 'vex_charging',
    texW: 32,
    texH: 32,
    variantLabel: 'Charging Red Glow',
    defaultAccentColor: '#94A3B8',
    blueprint: {
      pivots: {
        head: [0, 11, 0],
        body: [0, 9, 0],
        rightArm: [-2, 10, 0],
        leftArm: [2, 10, 0],
        rightLeg: [-0.5, 10, -1.2],
        leftLeg: [0.5, 10, -1.2],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 5, h: 5, d: 5, offset: [0, 2.5, 0], uv: { u: 0, v: 0, w: 5, h: 5, d: 5 } },
        { bone: 'body', w: 3, h: 4, d: 2, offset: [0, 0, 0], uv: { u: 0, v: 10, w: 3, h: 4, d: 2 } },
        { bone: 'rightArm', w: 1, h: 4, d: 2, offset: [0, -1.5, 0], uv: { u: 23, v: 0, w: 1, h: 4, d: 2 } },
        { bone: 'leftArm', w: 1, h: 4, d: 2, offset: [0, -1.5, 0], uv: { u: 23, v: 6, w: 1, h: 4, d: 2 } },
        { bone: 'rightLeg', w: 0.5, h: 5, d: 8, offset: [-2.2, 0, -3.5], uv: { u: 16, v: 14, w: 0, h: 5, d: 8 }, rotationDeg: [0, -28, 0] },
        { bone: 'leftLeg', w: 0.5, h: 5, d: 8, offset: [2.2, 0, -3.5], uv: { u: 16, v: 14, w: 0, h: 5, d: 8 }, rotationDeg: [0, 28, 0] },
        { bone: 'head', w: 5, h: 5, d: 5, offset: [0, 2.5, 0], uv: { u: 0, v: 0, w: 5, h: 5, d: 5 }, inflate: 0.14, layer: 'overlay', emissive: true, onlyWhenVariant: true },
        { bone: 'body', w: 3, h: 4, d: 2, offset: [0, 0, 0], uv: { u: 0, v: 10, w: 3, h: 4, d: 2 }, inflate: 0.14, layer: 'overlay', emissive: true, onlyWhenVariant: true },
      ],
    },
  },
  {
    type: 'zoglin',
    name: 'Zoglin',
    category: 'Hostile',
    heightBlocks: 1.4,
    widthBlocks: 1.4,
    maxHealth: 40,
    textureKey: 'zoglin',
    texW: 128,
    texH: 64,
    variantLabel: 'Undead Rampage',
    defaultAccentColor: '#84CC16',
    blueprint: {
      pivots: {
        head: [0, 18, 9],
        body: [0, 14, 0],
        rightArm: [-5, 11, 7],
        leftArm: [5, 11, 7],
        rightLeg: [-5, 10, -8],
        leftLeg: [5, 10, -8],
      },
      modelScale: 0.94,
      parts: [
        { bone: 'head', w: 14, h: 6, d: 19, offset: [0, -2, 6], uv: { u: 61, v: 1, w: 14, h: 6, d: 19 }, rotationDeg: [32, 0, 0] },
        { bone: 'head', w: 2, h: 11, d: 2, offset: [-7.5, -1, 13], uv: { u: 1, v: 13, w: 2, h: 11, d: 2 }, rotationDeg: [18, 0, -14] },
        { bone: 'head', w: 2, h: 11, d: 2, offset: [7.5, -1, 13], uv: { u: 10, v: 13, w: 2, h: 11, d: 2 }, rotationDeg: [18, 0, 14] },
        { bone: 'body', w: 16, h: 14, d: 26, offset: [0, 2, 0], uv: { u: 1, v: 1, w: 16, h: 14, d: 26 } },
        { bone: 'rightArm', w: 6, h: 14, d: 6, offset: [0, -4, 0], uv: { u: 66, v: 42, w: 6, h: 14, d: 6 } },
        { bone: 'leftArm', w: 6, h: 14, d: 6, offset: [0, -4, 0], uv: { u: 41, v: 42, w: 6, h: 14, d: 6 } },
        { bone: 'rightLeg', w: 5, h: 11, d: 5, offset: [0, -4.5, 0], uv: { u: 21, v: 45, w: 5, h: 11, d: 5 } },
        { bone: 'leftLeg', w: 5, h: 11, d: 5, offset: [0, -4.5, 0], uv: { u: 0, v: 45, w: 5, h: 11, d: 5 } },
      ],
    },
  },
  {
    type: 'illusioner',
    name: 'Illusioner',
    category: 'Hostile',
    heightBlocks: 1.95,
    widthBlocks: 0.6,
    maxHealth: 32,
    textureKey: 'illusioner',
    texW: 64,
    texH: 64,
    variantLabel: 'Mirror Spellcast',
    defaultAccentColor: '#2563EB',
    blueprint: makeVillagerIllagerBlueprint({ foldedArms: false }),
  },
  {
    type: 'armadillo',
    name: 'Armadillo',
    category: 'Passive',
    heightBlocks: 0.65,
    widthBlocks: 0.7,
    maxHealth: 12,
    textureKey: 'armadillo',
    texW: 64,
    texH: 64,
    variantLabel: 'Scute Shell',
    defaultAccentColor: '#D97706',
    blueprint: {
      pivots: {
        head: [0, 5.5, 7],
        body: [0, 5.5, 0],
        rightArm: [-2.5, 3, 4],
        leftArm: [2.5, 3, 4],
        rightLeg: [-2.5, 3, -4],
        leftLeg: [2.5, 3, -4],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'body', w: 8, h: 8, d: 12, offset: [0, 1.5, 0], uv: { u: 0, v: 20, w: 8, h: 8, d: 12 } },
        { bone: 'body', w: 1, h: 6, d: 1, offset: [0, -1, -7.2], uv: { u: 44, v: 53, w: 1, h: 6, d: 1 }, rotationDeg: [32, 0, 0] },
        { bone: 'head', w: 3, h: 5, d: 2, offset: [0, -1, 1.5], uv: { u: 43, v: 15, w: 3, h: 5, d: 2 }, rotationDeg: [24, 0, 0] },
        { bone: 'head', w: 2, h: 4, d: 0.5, offset: [-2, 1.5, 0.5], uv: { u: 43, v: 10, w: 2, h: 4, d: 0 }, rotationDeg: [0, 0, 26] },
        { bone: 'head', w: 2, h: 4, d: 0.5, offset: [2, 1.5, 0.5], uv: { u: 47, v: 10, w: 2, h: 4, d: 0 }, rotationDeg: [0, 0, -26] },
        { bone: 'rightArm', w: 2, h: 3, d: 2, offset: [0, -1.5, 0], uv: { u: 42, v: 31, w: 2, h: 3, d: 2 } },
        { bone: 'leftArm', w: 2, h: 3, d: 2, offset: [0, -1.5, 0], uv: { u: 51, v: 31, w: 2, h: 3, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 3, d: 2, offset: [0, -1.5, 0], uv: { u: 42, v: 43, w: 2, h: 3, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 3, d: 2, offset: [0, -1.5, 0], uv: { u: 51, v: 43, w: 2, h: 3, d: 2 } },
      ],
    },
  },
  {
    type: 'ocelot',
    name: 'Ocelot',
    category: 'Passive',
    heightBlocks: 0.7,
    widthBlocks: 0.6,
    maxHealth: 10,
    textureKey: 'ocelot',
    texW: 64,
    texH: 32,
    variantLabel: 'Jungle Stalk',
    defaultAccentColor: '#F59E0B',
    blueprint: {
      pivots: {
        head: [0, 9, 8],
        body: [0, 8, 0],
        rightArm: [-1.5, 6, 5],
        leftArm: [1.5, 6, 5],
        rightLeg: [-1.5, 6, -5],
        leftLeg: [1.5, 6, -5],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 5, h: 4, d: 5, offset: [0, 0, 2], uv: { u: 0, v: 0, w: 5, h: 4, d: 5 } },
        { bone: 'head', w: 3, h: 2, d: 2, offset: [0, -1, 5], uv: { u: 0, v: 24, w: 3, h: 2, d: 2 } },
        { bone: 'head', w: 1, h: 1, d: 2, offset: [-2, 2.5, 1.5], uv: { u: 0, v: 10, w: 1, h: 1, d: 2 } },
        { bone: 'head', w: 1, h: 1, d: 2, offset: [2, 2.5, 1.5], uv: { u: 6, v: 10, w: 1, h: 1, d: 2 } },
        { bone: 'body', w: 4, h: 16, d: 6, offset: [0, 0, 0], uv: { u: 20, v: 0, w: 4, h: 16, d: 6 }, rotationDeg: [90, 0, 0] },
        { bone: 'body', w: 1, h: 8, d: 1, offset: [0, 1, -10.5], uv: { u: 0, v: 15, w: 1, h: 8, d: 1 }, rotationDeg: [-55, 0, 0] },
        { bone: 'rightArm', w: 2, h: 10, d: 2, offset: [0, -3, 0], uv: { u: 40, v: 0, w: 2, h: 10, d: 2 } },
        { bone: 'leftArm', w: 2, h: 10, d: 2, offset: [0, -3, 0], uv: { u: 40, v: 0, w: 2, h: 10, d: 2 } },
        { bone: 'rightLeg', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 8, v: 13, w: 2, h: 6, d: 2 } },
        { bone: 'leftLeg', w: 2, h: 6, d: 2, offset: [0, -3, 0], uv: { u: 8, v: 13, w: 2, h: 6, d: 2 } },
      ],
    },
  },
  {
    type: 'donkey',
    name: 'Donkey',
    category: 'Passive',
    heightBlocks: 1.5,
    widthBlocks: 1.4,
    maxHealth: 22,
    textureKey: 'donkey',
    texW: 64,
    texH: 64,
    variantLabel: 'Pack Ears',
    defaultAccentColor: '#78716C',
    blueprint: {
      pivots: {
        head: [0, 20, 9],
        body: [0, 15, 0],
        rightArm: [-4, 12.5, 8],
        leftArm: [4, 12.5, 8],
        rightLeg: [-4, 12.5, -9],
        leftLeg: [4, 12.5, -9],
      },
      modelScale: 0.9,
      parts: [
        { bone: 'head', w: 4, h: 12, d: 7, offset: [0, 4, 1], uv: { u: 0, v: 35, w: 4, h: 12, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 6, h: 5, d: 7, offset: [0, 10, 3], uv: { u: 0, v: 13, w: 6, h: 5, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 4, h: 5, d: 5, offset: [0, 9, 8.5], uv: { u: 0, v: 25, w: 4, h: 5, d: 5 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 2, h: 7, d: 1, offset: [-2.2, 15, 1.5], uv: { u: 0, v: 12, w: 2, h: 7, d: 1 }, rotationDeg: [10, 0, 14] },
        { bone: 'head', w: 2, h: 7, d: 1, offset: [2.2, 15, 1.5], uv: { u: 0, v: 12, w: 2, h: 7, d: 1 }, rotationDeg: [10, 0, -14] },
        { bone: 'body', w: 10, h: 10, d: 22, offset: [0, 0, 0], uv: { u: 0, v: 32, w: 10, h: 10, d: 22 } },
        { bone: 'body', w: 3, h: 14, d: 4, offset: [0, -2, -12.5], uv: { u: 42, v: 36, w: 3, h: 14, d: 4 }, rotationDeg: [-24, 0, 0] },
        { bone: 'rightArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
      ],
    },
  },
  {
    type: 'mule',
    name: 'Mule',
    category: 'Passive',
    heightBlocks: 1.6,
    widthBlocks: 1.4,
    maxHealth: 22,
    textureKey: 'mule',
    texW: 64,
    texH: 64,
    variantLabel: 'Caravan Mount',
    defaultAccentColor: '#7C2D12',
    blueprint: {
      pivots: {
        head: [0, 21, 9],
        body: [0, 16, 0],
        rightArm: [-4, 13, 8],
        leftArm: [4, 13, 8],
        rightLeg: [-4, 13, -9],
        leftLeg: [4, 13, -9],
      },
      modelScale: 0.94,
      parts: [
        { bone: 'head', w: 4, h: 12, d: 7, offset: [0, 4, 1], uv: { u: 0, v: 35, w: 4, h: 12, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 6, h: 5, d: 7, offset: [0, 10, 3], uv: { u: 0, v: 13, w: 6, h: 5, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 4, h: 5, d: 5, offset: [0, 9, 8.5], uv: { u: 0, v: 25, w: 4, h: 5, d: 5 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 2, h: 7, d: 1, offset: [-2.2, 15, 1.5], uv: { u: 0, v: 12, w: 2, h: 7, d: 1 }, rotationDeg: [10, 0, 14] },
        { bone: 'head', w: 2, h: 7, d: 1, offset: [2.2, 15, 1.5], uv: { u: 0, v: 12, w: 2, h: 7, d: 1 }, rotationDeg: [10, 0, -14] },
        { bone: 'body', w: 10, h: 10, d: 22, offset: [0, 0, 0], uv: { u: 0, v: 32, w: 10, h: 10, d: 22 } },
        { bone: 'body', w: 3, h: 14, d: 4, offset: [0, -2, -12.5], uv: { u: 42, v: 36, w: 3, h: 14, d: 4 }, rotationDeg: [-24, 0, 0] },
        { bone: 'rightArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
      ],
    },
  },
  {
    type: 'skeleton_horse',
    name: 'Skeleton Horse',
    category: 'Passive',
    heightBlocks: 1.6,
    widthBlocks: 1.4,
    maxHealth: 15,
    textureKey: 'skeleton_horse',
    texW: 64,
    texH: 64,
    variantLabel: 'Trap Steed',
    defaultAccentColor: '#E2E8F0',
    blueprint: {
      pivots: {
        head: [0, 21, 9],
        body: [0, 16, 0],
        rightArm: [-4, 13, 8],
        leftArm: [4, 13, 8],
        rightLeg: [-4, 13, -9],
        leftLeg: [4, 13, -9],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 4, h: 12, d: 7, offset: [0, 4, 1], uv: { u: 0, v: 35, w: 4, h: 12, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 6, h: 5, d: 7, offset: [0, 10, 3], uv: { u: 0, v: 13, w: 6, h: 5, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 4, h: 5, d: 5, offset: [0, 9, 8.5], uv: { u: 0, v: 25, w: 4, h: 5, d: 5 }, rotationDeg: [22, 0, 0] },
        { bone: 'body', w: 10, h: 10, d: 22, offset: [0, 0, 0], uv: { u: 0, v: 32, w: 10, h: 10, d: 22 } },
        { bone: 'rightArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
      ],
    },
  },
  {
    type: 'zombie_horse',
    name: 'Zombie Horse',
    category: 'Passive',
    heightBlocks: 1.6,
    widthBlocks: 1.4,
    maxHealth: 15,
    textureKey: 'zombie_horse',
    texW: 64,
    texH: 64,
    variantLabel: 'Undead Steed',
    defaultAccentColor: '#65A30D',
    blueprint: {
      pivots: {
        head: [0, 21, 9],
        body: [0, 16, 0],
        rightArm: [-4, 13, 8],
        leftArm: [4, 13, 8],
        rightLeg: [-4, 13, -9],
        leftLeg: [4, 13, -9],
      },
      modelScale: 0.96,
      parts: [
        { bone: 'head', w: 4, h: 12, d: 7, offset: [0, 4, 1], uv: { u: 0, v: 35, w: 4, h: 12, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 6, h: 5, d: 7, offset: [0, 10, 3], uv: { u: 0, v: 13, w: 6, h: 5, d: 7 }, rotationDeg: [22, 0, 0] },
        { bone: 'head', w: 4, h: 5, d: 5, offset: [0, 9, 8.5], uv: { u: 0, v: 25, w: 4, h: 5, d: 5 }, rotationDeg: [22, 0, 0] },
        { bone: 'body', w: 10, h: 10, d: 22, offset: [0, 0, 0], uv: { u: 0, v: 32, w: 10, h: 10, d: 22 } },
        { bone: 'body', w: 3, h: 14, d: 4, offset: [0, -2, -12.5], uv: { u: 42, v: 36, w: 3, h: 14, d: 4 }, rotationDeg: [-24, 0, 0] },
        { bone: 'rightArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftArm', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 13, d: 4, offset: [0, -6.5, 0], uv: { u: 48, v: 21, w: 4, h: 13, d: 4 } },
      ],
    },
  },
  {
    type: 'trader_llama',
    name: 'Trader Llama',
    category: 'Neutral',
    heightBlocks: 1.87,
    widthBlocks: 0.9,
    maxHealth: 22,
    textureKey: 'trader_llama',
    overlayTextureKey: 'trader_llama_decor',
    texW: 128,
    texH: 64,
    variantLabel: 'Royal Blue Carpet',
    defaultAccentColor: '#2563EB',
    blueprint: {
      pivots: {
        head: [0, 22, 8],
        body: [0, 18, 0],
        rightArm: [-3.5, 14, 6],
        leftArm: [3.5, 14, 6],
        rightLeg: [-3.5, 14, -6],
        leftLeg: [3.5, 14, -6],
      },
      modelScale: 0.98,
      parts: [
        { bone: 'head', w: 8, h: 18, d: 6, offset: [0, 5, 0], uv: { u: 0, v: 14, w: 8, h: 18, d: 6 } },
        { bone: 'head', w: 4, h: 4, d: 9, offset: [0, 11, 5.5], uv: { u: 0, v: 0, w: 4, h: 4, d: 9 } },
        { bone: 'head', w: 3, h: 3, d: 2, offset: [-3, 15.5, 0], uv: { u: 17, v: 0, w: 3, h: 3, d: 2 } },
        { bone: 'head', w: 3, h: 3, d: 2, offset: [3, 15.5, 0], uv: { u: 17, v: 0, w: 3, h: 3, d: 2 } },
        { bone: 'body', w: 12, h: 18, d: 10, offset: [0, 0, 0], uv: { u: 29, v: 0, w: 12, h: 18, d: 10 }, rotationDeg: [90, 0, 0] },
        { bone: 'head', w: 8, h: 18, d: 6, offset: [0, 5, 0], uv: { u: 0, v: 14, w: 8, h: 18, d: 6 }, inflate: 0.35, layer: 'overlay' },
        { bone: 'body', w: 12, h: 18, d: 10, offset: [0, 0, 0], uv: { u: 29, v: 0, w: 12, h: 18, d: 10 }, rotationDeg: [90, 0, 0], inflate: 0.35, layer: 'overlay' },
        { bone: 'rightArm', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
        { bone: 'leftArm', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
        { bone: 'rightLeg', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
        { bone: 'leftLeg', w: 4, h: 14, d: 4, offset: [0, -7, 0], uv: { u: 29, v: 29, w: 4, h: 14, d: 4 } },
      ],
    },
  },
  {
    type: 'cod',
    name: 'Cod',
    category: 'Passive',
    heightBlocks: 0.3,
    widthBlocks: 0.5,
    maxHealth: 3,
    textureKey: 'cod',
    texW: 32,
    texH: 32,
    variantLabel: 'Ocean Swim',
    defaultAccentColor: '#CA8A04',
    blueprint: {
      pivots: {
        head: [0, 4, 3.5],
        body: [0, 4, 0],
        rightArm: [-1, 3, 0],
        leftArm: [1, 3, 0],
        rightLeg: [0, 4, -3.5],
        leftLeg: [0, 4, -3.5],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'body', w: 2, h: 4, d: 7, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 2, h: 4, d: 7 } },
        { bone: 'head', w: 2, h: 4, d: 3, offset: [0, 0, 1.5], uv: { u: 11, v: 0, w: 2, h: 4, d: 3 } },
        { bone: 'body', w: 0.4, h: 1, d: 6, offset: [0, 2.5, 0], uv: { u: 20, v: 0, w: 0, h: 1, d: 6 } },
        { bone: 'rightArm', w: 2, h: 0.4, d: 2, offset: [-1, -0.5, 0], uv: { u: 24, v: 1, w: 2, h: 0, d: 2 }, rotationDeg: [0, 0, 35] },
        { bone: 'leftArm', w: 2, h: 0.4, d: 2, offset: [1, -0.5, 0], uv: { u: 24, v: 4, w: 2, h: 0, d: 2 }, rotationDeg: [0, 0, -35] },
        { bone: 'rightLeg', w: 0.4, h: 4, d: 4, offset: [0, 0, -2], uv: { u: 22, v: 3, w: 0, h: 4, d: 4 } },
      ],
    },
  },
  {
    type: 'salmon',
    name: 'Salmon',
    category: 'Passive',
    heightBlocks: 0.4,
    widthBlocks: 0.7,
    maxHealth: 3,
    textureKey: 'salmon',
    texW: 32,
    texH: 32,
    variantLabel: 'River Leap',
    defaultAccentColor: '#EF4444',
    blueprint: {
      pivots: {
        head: [0, 5, 5],
        body: [0, 5, 1],
        rightArm: [-1.5, 3.5, 1],
        leftArm: [1.5, 3.5, 1],
        rightLeg: [0, 5, -3],
        leftLeg: [0, 5, -3],
      },
      modelScale: 1.0,
      parts: [
        { bone: 'head', w: 2, h: 4, d: 3, offset: [0, 0, 1.5], uv: { u: 22, v: 0, w: 2, h: 4, d: 3 } },
        { bone: 'body', w: 3, h: 5, d: 8, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 3, h: 5, d: 8 } },
        { bone: 'rightLeg', w: 3, h: 5, d: 8, offset: [0, 0, -4], uv: { u: 0, v: 13, w: 3, h: 5, d: 8 } },
        { bone: 'rightLeg', w: 0.4, h: 5, d: 5, offset: [0, 0, -10], uv: { u: 20, v: 10, w: 0, h: 5, d: 5 } },
        { bone: 'rightArm', w: 2, h: 0.4, d: 2, offset: [-1, 0, 0], uv: { u: 0, v: 0, w: 2, h: 0, d: 2 }, rotationDeg: [0, 0, 35] },
        { bone: 'leftArm', w: 2, h: 0.4, d: 2, offset: [1, 0, 0], uv: { u: 0, v: 0, w: 2, h: 0, d: 2 }, rotationDeg: [0, 0, -35] },
      ],
    },
  },
  {
    type: 'tropical_fish',
    name: 'Tropical Fish',
    category: 'Passive',
    heightBlocks: 0.4,
    widthBlocks: 0.5,
    maxHealth: 3,
    textureKey: 'tropical_fish',
    texW: 32,
    texH: 32,
    variantLabel: 'Reef Dart',
    defaultAccentColor: '#FB923C',
    blueprint: {
      pivots: {
        head: [0, 4, 2],
        body: [0, 4, 0],
        rightArm: [-1, 3, 0],
        leftArm: [1, 3, 0],
        rightLeg: [0, 4, -3],
        leftLeg: [0, 4, -3],
      },
      modelScale: 1.15,
      parts: [
        { bone: 'body', w: 2, h: 3, d: 6, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 2, h: 3, d: 6 } },
        { bone: 'body', w: 0.4, h: 3, d: 6, offset: [0, 3, 0], uv: { u: 16, v: 0, w: 0, h: 3, d: 6 } },
        { bone: 'rightLeg', w: 0.4, h: 3, d: 4, offset: [0, 0, -2], uv: { u: 16, v: 1, w: 0, h: 3, d: 4 } },
        { bone: 'rightArm', w: 2, h: 2, d: 0.4, offset: [-1, 0, 0], uv: { u: 2, v: 6, w: 2, h: 2, d: 0 }, rotationDeg: [0, 35, 0] },
        { bone: 'leftArm', w: 2, h: 2, d: 0.4, offset: [1, 0, 0], uv: { u: 2, v: 6, w: 2, h: 2, d: 0 }, rotationDeg: [0, -35, 0] },
      ],
    },
  },
  {
    type: 'tadpole',
    name: 'Tadpole',
    category: 'Passive',
    heightBlocks: 0.3,
    widthBlocks: 0.4,
    maxHealth: 6,
    textureKey: 'tadpole',
    texW: 16,
    texH: 16,
    variantLabel: 'Pond Wiggle',
    defaultAccentColor: '#78350F',
    blueprint: {
      pivots: {
        head: [0, 3, 1.5],
        body: [0, 3, 0],
        rightArm: [0, 3, 0],
        leftArm: [0, 3, 0],
        rightLeg: [0, 3, -1.5],
        leftLeg: [0, 3, -1.5],
      },
      modelScale: 1.2,
      parts: [
        { bone: 'body', w: 3, h: 2, d: 3, offset: [0, 0, 0], uv: { u: 0, v: 0, w: 3, h: 2, d: 3 } },
        { bone: 'rightLeg', w: 0.4, h: 2, d: 7, offset: [0, 0, -3.5], uv: { u: 0, v: 0, w: 0, h: 2, d: 7 } },
      ],
    },
  },
  {
    type: 'giant',
    name: 'Giant',
    category: 'Boss',
    heightBlocks: 12.0,
    widthBlocks: 3.6,
    maxHealth: 100,
    textureKey: 'zombie',
    texW: 64,
    texH: 64,
    variantLabel: 'Colossal 12-Block Titan',
    defaultAccentColor: '#4D7C0F',
    blueprint: makeHumanoidBlueprint({
      is64x64: true,
      legacyMirrorLeftLimbs: true,
      zombieArmsForward: true,
      modelScale: 5.85,
    }),
  },
];

/**
 * All 39 Official Minecraft Java Edition 1.21.4 Mobs that have genuine Baby forms!
 * (Includes Java 1.21.2+ Baby Squid & Baby Glow Squid, Baby Armadillo, Baby Sniffer,
 * Baby Camel, Baby Turtle hatchling, Baby Zombie/Husk/Drowned/Villager, etc.)
 */
export const OFFICIAL_BABY_MOB_TYPES: ReadonlySet<MobType> = new Set<MobType>([
  // Hostile Babies
  'zombie',
  'husk',
  'drowned',
  'zombie_villager',
  'hoglin',
  'zoglin',
  // Neutral Babies
  'piglin',
  'zombified_piglin',
  'wolf',
  'bee',
  'polar_bear',
  'panda',
  'goat',
  'llama',
  'trader_llama',
  'dolphin',
  // Passive Babies
  'villager',
  'pig',
  'cow',
  'mooshroom',
  'sheep',
  'chicken',
  'fox',
  'cat',
  'ocelot',
  'horse',
  'donkey',
  'mule',
  'skeleton_horse',
  'zombie_horse',
  'sniffer',
  'camel',
  'turtle',
  'rabbit',
  'axolotl',
  'armadillo',
  'strider',
  'squid',
  'glow_squid',
]);

export interface OfficialBabyScaleProfile {
  /** Whether this mob officially spawns as a Baby in vanilla Minecraft Java 1.21.4 */
  canBeBaby: boolean;
  /** Whole-rig body scale multiplier in Baby form (official Mojang AgeableListModel = 0.5x) */
  bodyScale: number;
  /** Head scale relative to the scaled baby body (e.g. 1.5x -> world 0.75x big baby head!) */
  headRelativeScale: number;
  /** Official rendered baby height in blocks */
  babyHeightBlocks: number;
}

const HUMANOID_BABY_TYPES = new Set<MobType>([
  'zombie',
  'husk',
  'drowned',
  'zombie_villager',
  'piglin',
  'zombified_piglin',
  'villager',
  'wandering_trader',
  'pillager',
  'vindicator',
  'evoker',
  'illusioner',
  'witch',
  'skeleton',
  'stray',
  'bogged',
  'wither_skeleton',
  'piglin_brute',
]);

const COMPACT_BABY_TYPES = new Set<MobType>([
  'bee',
  'squid',
  'glow_squid',
  'dolphin',
  'strider',
  'slime',
  'magma_cube',
  'ghast',
  'guardian',
  'elder_guardian',
  'shulker',
  'pufferfish',
  'cod',
  'salmon',
  'tropical_fish',
  'tadpole',
]);

export function getOfficialBabyScaleProfile(mobType: MobType): OfficialBabyScaleProfile {
  const def = getMobCatalogDef(mobType);
  const canBeBaby = OFFICIAL_BABY_MOB_TYPES.has(mobType);
  if (mobType === 'turtle') {
    // Official Minecraft Baby Turtle hatchling is tiny (~0.12b tall!)
    return {
      canBeBaby: true,
      bodyScale: 0.34,
      headRelativeScale: 1.45,
      babyHeightBlocks: Number((def.heightBlocks * 0.34).toFixed(2)),
    };
  }
  if (HUMANOID_BABY_TYPES.has(mobType)) {
    // Official Mojang HumanoidModel baby proportions: 0.5x body, 0.75x world head (= 1.5x relative)
    return {
      canBeBaby,
      bodyScale: 0.5,
      headRelativeScale: 1.5,
      babyHeightBlocks: Number((def.heightBlocks * 0.5).toFixed(2)),
    };
  }
  if (COMPACT_BABY_TYPES.has(mobType)) {
    return {
      canBeBaby,
      bodyScale: 0.5,
      headRelativeScale: 1.08,
      babyHeightBlocks: Number((def.heightBlocks * 0.5).toFixed(2)),
    };
  }
  // Quadrupeds & animals (Pig, Cow, Sheep, Wolf, Fox, Horse, Camel, Sniffer, Armadillo, Panda, Hoglin, Goat, Llama, etc.)
  return {
    canBeBaby,
    bodyScale: 0.5,
    headRelativeScale: 1.6,
    babyHeightBlocks: Number((def.heightBlocks * 0.5).toFixed(2)),
  };
}

export function getMobCatalogDef(mobType: MobType): MobCatalogDef {
  return MOB_CATALOG.find((m) => m.type === mobType) ?? MOB_CATALOG[0];
}

export function getMobOfficialTextureUrl(textureKey: string): string {
  const rel = OFFICIAL_ENTITY_TEXTURE_FILES[textureKey];
  if (rel) return mojangTextureUrl(rel);
  return mojangTextureUrl('entity/creeper/creeper.png');
}

export function getMobPoseDefaults(
  mobType: MobType,
  preset: MobPosePresetId
): MobBoneRotations {
  const z: Vec3 = [0, 0, 0];
  const isZombieLike =
    mobType === 'zombie' ||
    mobType === 'husk' ||
    mobType === 'drowned' ||
    mobType === 'zombie_villager' ||
    mobType === 'zombified_piglin' ||
    mobType === 'giant';

  if (preset === 'attack') {
    if (mobType === 'iron_golem' || mobType === 'warden') {
      return {
        head: [8, 0, 0],
        body: [10, 0, 0],
        rightArm: [-112, 0, -10],
        leftArm: [-108, 0, 10],
        rightLeg: [-20, 0, 0],
        leftLeg: [20, 0, 0],
      };
    }
    return {
      head: [6, 0, 0],
      body: [8, 0, 0],
      rightArm: [-92, -8, 0],
      leftArm: [-88, 8, 0],
      rightLeg: [-22, 0, 0],
      leftLeg: [22, 0, 0],
    };
  }
  if (preset === 'walk') {
    return {
      head: [0, 6, 0],
      body: [4, 0, 0],
      rightArm: isZombieLike ? [-82, 0, 0] : [26, 0, 0],
      leftArm: isZombieLike ? [-88, 0, 0] : [-26, 0, 0],
      rightLeg: [-28, 0, 0],
      leftLeg: [28, 0, 0],
    };
  }
  if (preset === 'alert') {
    return {
      head: [-14, 18, 0],
      body: [-4, 0, 0],
      rightArm: isZombieLike ? [-78, 0, -8] : [-28, 0, -10],
      leftArm: isZombieLike ? [-78, 0, 8] : [-28, 0, 10],
      rightLeg: [-8, 0, 0],
      leftLeg: [8, 0, 0],
    };
  }
  if (preset === 'charge') {
    return {
      head: [-8, 0, 0],
      body: [16, 0, 0],
      rightArm: [-122, -12, -16],
      leftArm: [-122, 12, 16],
      rightLeg: [-40, 0, 0],
      leftLeg: [40, 0, 0],
    };
  }
  if (preset === 'special') {
    if (mobType === 'iron_golem') {
      // Iconic Iron Golem offering flower / protective stance
      return {
        head: [10, 0, 0],
        body: [4, 0, 0],
        rightArm: [-66, 8, 0],
        leftArm: [-12, 0, 6],
        rightLeg: [-8, 0, 0],
        leftLeg: [8, 0, 0],
      };
    }
    if (mobType === 'ender_dragon' || mobType === 'bat' || mobType === 'phantom' || mobType === 'parrot' || mobType === 'vex' || mobType === 'allay') {
      return {
        head: [-16, 0, 0],
        body: [-8, 0, 0],
        rightArm: [0, 0, 32],
        leftArm: [0, 0, -32],
        rightLeg: [24, 0, 0],
        leftLeg: [24, 0, 0],
      };
    }
    return {
      head: [-18, 0, 0],
      body: [-8, 0, 0],
      rightArm: [-145, -14, -18],
      leftArm: [-145, 14, 18],
      rightLeg: [-14, 0, 0],
      leftLeg: [14, 0, 0],
    };
  }
  if (preset === 'hurt') {
    return {
      head: [-24, 16, 14],
      body: [-14, -8, 6],
      rightArm: [-42, 0, -28],
      leftArm: [-28, 0, 26],
      rightLeg: [16, 0, -8],
      leftLeg: [-12, 0, 8],
    };
  }
  if (preset === 'sit') {
    return {
      head: [8, 10, 0],
      body: [-18, 0, 0],
      rightArm: [-24, 0, 0],
      leftArm: [-24, 0, 0],
      rightLeg: [-68, 0, 0],
      leftLeg: [-68, 0, 0],
    };
  }
  // Idle
  if (isZombieLike) {
    return {
      head: [4, 0, 0],
      body: z,
      rightArm: [-85, 0, -4],
      leftArm: [-85, 0, 4],
      rightLeg: z,
      leftLeg: z,
    };
  }
  return {
    head: z,
    body: z,
    rightArm: z,
    leftArm: z,
    rightLeg: z,
    leftLeg: z,
  };
}

// ---------------------------------------------------------------------------
// Polite Rate-Limited Official Mojang Entity Image & Texture Loader
// ---------------------------------------------------------------------------

const loadedImages = new Map<string, HTMLImageElement>();
const loadingImages = new Set<string>();
const threeTexCache = new Map<string, THREE.Texture>();
const mobListeners = new Set<() => void>();

const fetchQueue: Array<{ key: string; url: string }> = [];
let activeFetches = 0;
const MAX_CONCURRENT_MOB_FETCHES = 6;

export function onOfficialMobTextureLoaded(listener: () => void): () => void {
  mobListeners.add(listener);
  return () => mobListeners.delete(listener);
}

function notifyMobTextureLoaded() {
  mobListeners.forEach((fn) => fn());
}

function pumpMobFetchQueue() {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  while (activeFetches < MAX_CONCURRENT_MOB_FETCHES && fetchQueue.length > 0) {
    const next = fetchQueue.shift()!;
    if (loadedImages.has(next.key)) continue;
    activeFetches++;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      activeFetches = Math.max(0, activeFetches - 1);
      loadedImages.set(next.key, img);
      loadingImages.delete(next.key);
      // Dispose any temporary placeholder texture so WebGL2 allocates exact PNG dimensions cleanly (zero glTexSubImage2D overflow!)
      const prev = threeTexCache.get(next.key);
      if (prev) {
        prev.dispose();
        threeTexCache.delete(next.key);
      }
      // Invalidate any cached preview (adult & baby) that depends on this textureKey
      for (const mob of MOB_CATALOG) {
        if (mob.textureKey === next.key || mob.overlayTextureKey === next.key) {
          fullBodyPreviewCache.delete(`${mob.type}:adult`);
          fullBodyPreviewCache.delete(`${mob.type}:baby`);
        }
      }
      notifyMobTextureLoaded();
      pumpMobFetchQueue();
    };
    img.onerror = () => {
      activeFetches = Math.max(0, activeFetches - 1);
      loadingImages.delete(next.key);
      pumpMobFetchQueue();
    };
    img.src = next.url;
  }
}

function ensureMobImageLoaded(textureKey: string): HTMLImageElement | null {
  const existing = loadedImages.get(textureKey);
  if (existing && existing.naturalWidth > 0) return existing;
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!loadingImages.has(textureKey)) {
    loadingImages.add(textureKey);
    fetchQueue.push({ key: textureKey, url: getMobOfficialTextureUrl(textureKey) });
    pumpMobFetchQueue();
  }
  return null;
}

function getOfficialMobThreeTexture(textureKey: string): THREE.Texture {
  const readyImg = ensureMobImageLoaded(textureKey);
  const cached = threeTexCache.get(textureKey);
  if (cached && (!readyImg || cached.image === readyImg)) {
    return cached;
  }
  if (cached && readyImg && cached.image !== readyImg) {
    cached.dispose();
    threeTexCache.delete(textureKey);
  }

  let tex: THREE.Texture;
  if (readyImg) {
    tex = new THREE.Texture(readyImg);
    tex.needsUpdate = true;
  } else if (typeof document !== 'undefined') {
    // 1x1 fully transparent placeholder while official Mojang PNG loads asynchronously (never blocks overlays!)
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    tex = new THREE.CanvasTexture(canvas);
  } else {
    tex = new THREE.Texture();
  }
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;

  threeTexCache.set(textureKey, tex);
  return tex;
}

// ---------------------------------------------------------------------------
// Authentic 3D Isometric Full-Body Mob Preview Renderer (From Real Mojang PNGs!)
// ---------------------------------------------------------------------------

const fullBodyPreviewCache = new Map<string, string>();

interface Pt3 {
  x: number;
  y: number;
  z: number;
}
interface Pt2 {
  x: number;
  y: number;
}

function rotXYZ(p: Pt3, deg: Vec3): Pt3 {
  const rx = (deg[0] * Math.PI) / 180;
  const ry = (deg[1] * Math.PI) / 180;
  const rz = (deg[2] * Math.PI) / 180;
  let { x, y, z } = p;
  if (rx !== 0) {
    const c = Math.cos(rx), s = Math.sin(rx);
    const ny = y * c - z * s;
    const nz = y * s + z * c;
    y = ny; z = nz;
  }
  if (ry !== 0) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const nx = x * c + z * s;
    const nz = -x * s + z * c;
    x = nx; z = nz;
  }
  if (rz !== 0) {
    const c = Math.cos(rz), s = Math.sin(rz);
    const nx = x * c - y * s;
    const ny = x * s + y * c;
    x = nx; y = ny;
  }
  return { x, y, z };
}

interface ProjectedQuad {
  img: HTMLImageElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  p00: Pt2;
  p10: Pt2;
  p01: Pt2;
  depth: number;
  shade: number;
  alpha: number;
}

/**
 * Renders a crisp 3/4 Isometric FULL-BODY preview of any official Mojang mob directly from
 * its genuine Mojang entity PNG texture and official ModelPart box layout.
 * Never draws a head-only square or hand-painted placeholder!
 */
export function getMobFullBodyPreviewUrl(mobType: MobType, isBaby = false): string {
  const cacheKey = `${mobType}:${isBaby ? 'baby' : 'adult'}`;
  const cached = fullBodyPreviewCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const def = getMobCatalogDef(mobType);
  const babyProfile = isBaby ? getOfficialBabyScaleProfile(mobType) : null;
  const mainImg = ensureMobImageLoaded(def.textureKey);
  const overlayImg = def.overlayTextureKey
    ? ensureMobImageLoaded(def.overlayTextureKey)
    : null;

  if (!mainImg) {
    // Still loading official Mojang PNG; return empty so card shows clean subtle loader until onOfficialMobTextureLoaded fires
    return '';
  }

  const SIZE = 112;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Classic Minecraft Wiki 3/4 front-right isometric camera
  const yaw = (30 * Math.PI) / 180;
  const pitch = (16 * Math.PI) / 180;
  const camDir: Pt3 = {
    x: Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: Math.cos(yaw) * Math.cos(pitch),
  };
  const rightAxis: Pt3 = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const upAxis: Pt3 = {
    x: -Math.sin(yaw) * Math.sin(pitch),
    y: Math.cos(pitch),
    z: -Math.cos(yaw) * Math.sin(pitch),
  };

  const dot = (a: Pt3, b: Pt3) => a.x * b.x + a.y * b.y + a.z * b.z;
  const projRaw = (p: Pt3): Pt2 => ({ x: dot(p, rightAxis), y: -dot(p, upAxis) });

  const bp = def.blueprint;
  const previewRots = bp.previewBoneRotations ?? {};

  // Collect all visible textured quads in raw isometric space first so we can auto-fit perfectly
  const rawQuads: Array<{
    img: HTMLImageElement;
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    w00: Pt3;
    w10: Pt3;
    w01: Pt3;
    w11: Pt3;
    depth: number;
    shade: number;
    alpha: number;
  }> = [];

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  const texScaleX = mainImg.naturalWidth / def.texW;
  const texScaleY = mainImg.naturalHeight / def.texH;

  for (const part of bp.parts) {
    if (part.onlyWhenVariant) continue;
    if (isBaby && part.hideInBaby) continue;
    const isOverlay = part.layer === 'overlay';
    const img = isOverlay ? overlayImg : mainImg;
    if (!img) continue;

    const inf = part.inflate ?? 0;
    const hw = part.w / 2 + inf;
    const hh = part.h / 2 + inf;
    const hd = part.d / 2 + inf;

    const pivot = bp.pivots[part.bone];
    const boneRot = previewRots[part.bone] ?? ([0, 0, 0] as Vec3);
    const localRot = part.rotationDeg ?? ([0, 0, 0] as Vec3);
    const headScale = isBaby && part.bone === 'head' && babyProfile ? babyProfile.headRelativeScale : 1;

    const toWorld = (lp: Pt3): Pt3 => {
      const r1 = rotXYZ(lp, localRot);
      const translated: Pt3 = {
        x: (r1.x + part.offset[0]) * headScale,
        y: (r1.y + part.offset[1]) * headScale,
        z: (r1.z + part.offset[2]) * headScale,
      };
      const r2 = rotXYZ(translated, boneRot);
      return {
        x: r2.x + pivot[0],
        y: r2.y + pivot[1],
        z: r2.z + pivot[2],
      };
    };

    const toWorldNormal = (n: Pt3): Pt3 => rotXYZ(rotXYZ(n, localRot), boneRot);

    const { u, v, w: uw, h: uh, d: ud } = part.uv;
    const partTexW = isOverlay ? (def.overlayTexW ?? def.texW) : def.texW;
    const partTexH = isOverlay ? (def.overlayTexH ?? def.texH) : def.texH;
    const imgSX = isOverlay ? img.naturalWidth / partTexW : texScaleX;
    const imgSY = isOverlay ? img.naturalHeight / partTexH : texScaleY;

    // 6 faces matching exact Mojang BoxUV layout (minecraftSkinUV.ts)
    const faces: Array<{
      n: Pt3;
      c00: Pt3;
      c10: Pt3;
      c01: Pt3;
      c11: Pt3;
      rect: [number, number, number, number];
      shade: number;
    }> = [
      // +Z Front
      {
        n: { x: 0, y: 0, z: 1 },
        c00: { x: -hw, y: hh, z: hd },
        c10: { x: hw, y: hh, z: hd },
        c01: { x: -hw, y: -hh, z: hd },
        c11: { x: hw, y: -hh, z: hd },
        rect: [u + ud, v + ud, uw, uh],
        shade: 0.96,
      },
      // -Z Back
      {
        n: { x: 0, y: 0, z: -1 },
        c00: { x: hw, y: hh, z: -hd },
        c10: { x: -hw, y: hh, z: -hd },
        c01: { x: hw, y: -hh, z: -hd },
        c11: { x: -hw, y: -hh, z: -hd },
        rect: [u + ud + uw + ud, v + ud, uw, uh],
        shade: 0.72,
      },
      // +Y Top
      {
        n: { x: 0, y: 1, z: 0 },
        c00: { x: -hw, y: hh, z: -hd },
        c10: { x: hw, y: hh, z: -hd },
        c01: { x: -hw, y: hh, z: hd },
        c11: { x: hw, y: hh, z: hd },
        rect: [u + ud, v, uw, ud],
        shade: 1.0,
      },
      // -Y Bottom
      {
        n: { x: 0, y: -1, z: 0 },
        c00: { x: -hw, y: -hh, z: hd },
        c10: { x: hw, y: -hh, z: hd },
        c01: { x: -hw, y: -hh, z: -hd },
        c11: { x: hw, y: -hh, z: -hd },
        rect: [u + ud + uw, v, uw, ud],
        shade: 0.65,
      },
      // +X Viewer-Right side
      {
        n: { x: 1, y: 0, z: 0 },
        c00: { x: hw, y: hh, z: hd },
        c10: { x: hw, y: hh, z: -hd },
        c01: { x: hw, y: -hh, z: hd },
        c11: { x: hw, y: -hh, z: -hd },
        rect: [u, v + ud, ud, uh],
        shade: 0.8,
      },
      // -X Viewer-Left side
      {
        n: { x: -1, y: 0, z: 0 },
        c00: { x: -hw, y: hh, z: -hd },
        c10: { x: -hw, y: hh, z: hd },
        c01: { x: -hw, y: -hh, z: -hd },
        c11: { x: -hw, y: -hh, z: hd },
        rect: [u + ud + uw, v + ud, ud, uh],
        shade: 0.82,
      },
    ];

    for (const f of faces) {
      const wn = toWorldNormal(f.n);
      if (dot(wn, camDir) <= 0.01) continue;
      const w00 = toWorld(f.c00);
      const w10 = toWorld(f.c10);
      const w01 = toWorld(f.c01);
      const w11 = toWorld(f.c11);

      for (const wp of [w00, w10, w01, w11]) {
        const sp = projRaw(wp);
        if (sp.x < minX) minX = sp.x;
        if (sp.x > maxX) maxX = sp.x;
        if (sp.y < minY) minY = sp.y;
        if (sp.y > maxY) maxY = sp.y;
      }

      const center: Pt3 = {
        x: (w00.x + w10.x + w01.x + w11.x) * 0.25,
        y: (w00.y + w10.y + w01.y + w11.y) * 0.25,
        z: (w00.z + w10.z + w01.z + w11.z) * 0.25,
      };
      const [rx, ry, rw, rh] = f.rect;
      if (rw <= 0 || rh <= 0) continue;

      const sx = Math.max(0, Math.min(img.naturalWidth - 1, rx * imgSX));
      const sy = Math.max(0, Math.min(img.naturalHeight - 1, ry * imgSY));
      const sw = Math.max(1, Math.min(img.naturalWidth - sx, rw * imgSX));
      const sh = Math.max(1, Math.min(img.naturalHeight - sy, rh * imgSY));

      rawQuads.push({
        img,
        sx,
        sy,
        sw,
        sh,
        w00,
        w10,
        w01,
        w11,
        // Small bias so overlay/emissive layers always draw cleanly above base faces
        depth: dot(center, camDir) + (isOverlay ? 0.35 : 0) + (part.transparent ? 0.25 : 0),
        shade: part.emissive ? 1.0 : f.shade,
        alpha: part.transparent ? (part.opacity ?? 0.65) : 1.0,
      });
    }
  }

  if (rawQuads.length === 0 || !Number.isFinite(minX)) return '';

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const pad = 10;
  const scale = Math.min((SIZE - pad * 2) / spanX, (SIZE - pad * 2) / spanY);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  const toCanvas = (wp: Pt3): Pt2 => {
    const sp = projRaw(wp);
    return {
      x: SIZE * 0.5 + (sp.x - cx) * scale,
      y: SIZE * 0.5 + (sp.y - cy) * scale,
    };
  };

  // Subtle soft contact shadow under feet
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(SIZE * 0.5, SIZE - 9, Math.min(34, spanX * scale * 0.36), 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const quads: ProjectedQuad[] = rawQuads.map((q) => ({
    img: q.img,
    sx: q.sx,
    sy: q.sy,
    sw: q.sw,
    sh: q.sh,
    p00: toCanvas(q.w00),
    p10: toCanvas(q.w10),
    p01: toCanvas(q.w01),
    depth: q.depth,
    shade: q.shade,
    alpha: q.alpha,
  }));

  quads.sort((a, b) => a.depth - b.depth);

  for (const q of quads) {
    const a = (q.p10.x - q.p00.x) / q.sw;
    const b = (q.p10.y - q.p00.y) / q.sw;
    const c = (q.p01.x - q.p00.x) / q.sh;
    const d = (q.p01.y - q.p00.y) / q.sh;
    const e = q.p00.x;
    const f = q.p00.y;

    ctx.save();
    ctx.globalAlpha = q.alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(a, b, c, d, e, f);
    ctx.drawImage(q.img, q.sx, q.sy, q.sw, q.sh, 0, 0, q.sw, q.sh);

    // Subtle directional Minecraft face shading (only darkens slightly on side/bottom faces)
    if (q.shade < 0.99 && q.alpha > 0.9) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(0, 0, 0, ${(1 - q.shade).toFixed(2)})`;
      ctx.fillRect(0, 0, q.sw, q.sh);
    }
    ctx.restore();
  }

  const url = canvas.toDataURL('image/png');
  // Only permanently cache once overlay (if any) is also loaded
  if (!def.overlayTextureKey || overlayImg) {
    fullBodyPreviewCache.set(cacheKey, url);
  }
  return url;
}

/** Backwards-compatible alias that now returns the FULL-BODY official Mojang preview! */
export function getMobHeadIconDataUrl(mobType: MobType): string {
  return getMobFullBodyPreviewUrl(mobType);
}

// ---------------------------------------------------------------------------
// Authentic 3D Official Mojang Mob Builder (Three.js)
// ---------------------------------------------------------------------------

function deg(d: number): number {
  return (d * Math.PI) / 180;
}

function createOfficialMobBoxMesh(
  part: MobPartBox,
  texW: number,
  texH: number,
  material: THREE.Material
): THREE.Mesh {
  const inf = part.inflate ?? 0;
  const geo = new THREE.BoxGeometry(
    (part.w + inf * 2) * MC_PIXEL,
    (part.h + inf * 2) * MC_PIXEL,
    (part.d + inf * 2) * MC_PIXEL
  );
  const uvArr = computeMinecraftBoxUVArray(part.uv, texW, texH);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(
    part.offset[0] * MC_PIXEL,
    part.offset[1] * MC_PIXEL,
    part.offset[2] * MC_PIXEL
  );
  if (part.rotationDeg) {
    mesh.rotation.set(
      deg(part.rotationDeg[0]),
      deg(part.rotationDeg[1]),
      deg(part.rotationDeg[2])
    );
  }
  mesh.castShadow = !part.transparent && !part.emissive;
  mesh.receiveShadow = !part.emissive;
  return mesh;
}

// Official Mojang Item Image Loader for Mob Held Weapons, Potions & Projectiles
const loadedMobItemImages = new Map<string, HTMLImageElement>();
const loadingMobItemImages = new Set<string>();
const tintedPotionCanvasCache = new Map<string, HTMLCanvasElement>();

function ensureMobItemImageLoaded(itemKey: string): HTMLImageElement | null {
  const existing = loadedMobItemImages.get(itemKey);
  if (existing && existing.naturalWidth > 0) return existing;
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!loadingMobItemImages.has(itemKey)) {
    const rel = OFFICIAL_ITEM_TEXTURE_FILES[itemKey];
    if (!rel) return null;
    loadingMobItemImages.add(itemKey);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedMobItemImages.set(itemKey, img);
      loadingMobItemImages.delete(itemKey);
      notifyMobTextureLoaded();
    };
    img.onerror = () => {
      loadingMobItemImages.delete(itemKey);
    };
    img.src = mojangTextureUrl(rel);
  }
  return null;
}

/**
 * Composites official Mojang splash_potion.png + tinted potion_overlay.png into a crisp 16x16 canvas
 * so the Witch's Splash Potion displays authentic purple liquid inside the glass flask!
 */
function buildTintedPotionCanvas(
  baseImg: HTMLImageElement,
  overlayImg: HTMLImageElement | null,
  tintHex: string
): HTMLCanvasElement {
  const key = `${baseImg.src}|${overlayImg ? 'ov' : 'no'}|${tintHex}`;
  const cached = tintedPotionCanvasCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  if (overlayImg && overlayImg.naturalWidth > 0) {
    // Draw tinted liquid first (Mojang renders potion_overlay under the glass specular highlights)
    const tmp = document.createElement('canvas');
    tmp.width = 16;
    tmp.height = 16;
    const tctx = tmp.getContext('2d')!;
    tctx.imageSmoothingEnabled = false;
    tctx.drawImage(overlayImg, 0, 0, 16, 16);
    tctx.globalCompositeOperation = 'multiply';
    tctx.fillStyle = tintHex;
    tctx.fillRect(0, 0, 16, 16);
    tctx.globalCompositeOperation = 'destination-in';
    tctx.drawImage(overlayImg, 0, 0, 16, 16);
    ctx.drawImage(tmp, 0, 0);
  }
  ctx.drawImage(baseImg, 0, 0, 16, 16);
  tintedPotionCanvasCache.set(key, canvas);
  return canvas;
}

function buildOfficialMobSpriteObject(
  itemKey: string,
  tintHex: string | undefined,
  scale: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Object3D | null {
  if (typeof document === 'undefined') return null;
  const img = ensureMobItemImageLoaded(itemKey);
  if (!img) return null;

  if (itemKey === 'sonic_boom_7') {
    const tex = new THREE.Texture(img);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const group = new THREE.Group();
    // 3 cascading official Sonic Boom rings shooting forward!
    for (let i = 0; i < 3; i++) {
      const s = (0.72 + i * 0.22) * scale;
      const geo = new THREE.PlaneGeometry(s, s);
      const ring = new THREE.Mesh(geo, mat);
      ring.position.z = -i * 0.38;
      group.add(ring);
      disposables.push(geo);
    }
    disposables.push(tex, mat);
    return group;
  }

  let source: HTMLCanvasElement | HTMLImageElement = img;
  let hasOverlay = false;
  if (itemKey === 'splash_potion' && tintHex) {
    const overlayImg = ensureMobItemImageLoaded('potion_overlay');
    hasOverlay = Boolean(overlayImg);
    source = buildTintedPotionCanvas(img, overlayImg, tintHex);
  }
  const cacheId = `mob-sprite:${itemKey}:${tintHex ?? 'plain'}:${hasOverlay ? 'ov' : 'no'}:${scale.toFixed(2)}`;
  const mesh = buildExtrudedSpriteMesh(source, cacheId, {
    worldSize: 0.72 * scale,
    thickness: 0.05 * scale,
    plane: 'xy',
  });
  return mesh;
}

const particleThreeTexCache = new Map<string, THREE.Texture>();
const particleTextureLoader = new THREE.TextureLoader();

/**
 * Loads verified official Mojang 1.21.4 particle/*.png sprites cleanly as NearestFilter sRGB textures
 * for authentic camera-facing 2D Minecraft billboard particles (ZERO homemade 3D blocks!).
 * Always returns the THREE.Texture immediately so sprites mount on frame 1 and auto-upload on load.
 */
function getOfficialParticleThreeTexture(particleKey: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const cached = particleThreeTexCache.get(particleKey);
  if (cached) return cached;

  const rel = OFFICIAL_PARTICLE_TEXTURE_FILES[particleKey];
  if (!rel) return null;

  const tex = particleTextureLoader.load(
    mojangTextureUrl(rel),
    (loaded) => {
      loaded.magFilter = THREE.NearestFilter;
      loaded.minFilter = THREE.NearestFilter;
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.generateMipmaps = false;
      loaded.needsUpdate = true;
      notifyMobTextureLoaded();
    }
  );
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  particleThreeTexCache.set(particleKey, tex);
  return tex;
}

/**
 * Builds authentic Minecraft 2D camera-facing billboard particles (THREE.Sprite) using ONLY
 * verified official Mojang Java Edition 1.21.4 textures/particle/*.png assets!
 * Never spawns homemade 3D cubes.
 */
function buildMobOfficialBillboardParticles(
  style: MobParticleStyle | MobCombatEffect,
  count: number,
  heightBlocks: number,
  widthBlocks: number,
  progress: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group | null {
  if (style === 'none' || count <= 0) return null;
  const spec = getOfficialParticleSpriteSpec(style);
  if (!spec) return null;

  const group = new THREE.Group();
  group.name = `mob-particles-${style}`;
  group.userData.isHelper = true;

  const t = progress / 100;
  const sideR = Math.max(0.45, widthBlocks * 0.65);

  for (let i = 0; i < count; i++) {
    const texKey = spec.textureKeys[i % spec.textureKeys.length];
    const tex = getOfficialParticleThreeTexture(texKey);
    if (!tex) continue;

    const tintHex = spec.tintColors[i % spec.tintColors.length];
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: new THREE.Color(tintHex),
      transparent: true,
      opacity: spec.opacity,
      alphaTest: 0.05,
      depthWrite: false,
      blending: spec.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    disposables.push(mat);

    const sprite = new THREE.Sprite(mat);
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + t * 2.1;
    let px = 0;
    let py = heightBlocks * 0.55;
    let pz = 0;

    if (spec.layout === 'side_burst') {
      // Official Minecraft hit/damage effect flares neatly off to the sides and upper flank of the mob!
      const sideSign = i % 2 === 0 ? 1 : -1;
      const spread = 0.28 + ((i * 23) % 10) * 0.045;
      px = sideSign * (sideR * 0.85 + spread * 0.5);
      py = heightBlocks * (0.52 + ((i * 19) % 10) * 0.055);
      pz = Math.sin(angle) * 0.34 + 0.28;
    } else if (spec.layout === 'forward_plume') {
      const forwardBase = style === 'witch_splash' ? 0.95 + t * 0.42 : 0.85 + (i / Math.max(1, count)) * 1.1;
      const radius = 0.22 + ((i * 31) % 10) * 0.032;
      px = Math.cos(angle) * radius;
      py =
        style === 'witch_splash'
          ? 1.0 + ((i * 17) % 7) * 0.065
          : heightBlocks * 0.55 + Math.sin(angle * 1.3) * 0.25;
      pz = forwardBase + Math.sin(angle) * radius * 0.6;
    } else if (spec.layout === 'head_crown') {
      const spread = 0.28 + ((i * 19) % 7) * 0.055;
      px = Math.cos(angle) * spread;
      py = heightBlocks + 0.18 + ((i * 13) % 5) * 0.08;
      pz = Math.sin(angle) * spread * 0.7 + 0.12;
    } else if (spec.layout === 'smoke_rise') {
      const radius = sideR * 0.72 + ((i * 29) % 10) * 0.04;
      px = Math.cos(angle) * radius;
      py = heightBlocks * (0.35 + ((i * 23) % 10) * 0.085);
      pz = Math.sin(angle) * radius;
    } else {
      // ambient_halo (Enderman portal, Breeze wind gust)
      const radius = sideR + 0.18 + ((i * 29) % 10) * 0.045;
      px = Math.cos(angle) * radius;
      py = Math.max(0.25, ((i * 27) % 100) / 100 * Math.max(1.2, heightBlocks));
      pz = Math.sin(angle) * radius;
    }

    const sizeJitter = 0.82 + ((i * 17) % 5) * 0.11;
    const finalSize = spec.baseSize * sizeJitter;
    sprite.position.set(px, py, pz);
    sprite.scale.set(finalSize, finalSize, 1);
    sprite.raycast = () => {};
    sprite.userData.isHelper = true;
    sprite.userData.isMobParticle = true;
    sprite.userData.basePos = [px, py, pz];
    sprite.userData.phase = i * 0.83;
    group.add(sprite);
  }

  return group.children.length > 0 ? group : null;
}

/**
 * Computes the anatomical hand grip offset in Minecraft pixels for a mob's rightArm or leftArm
 * so any official Pickaxe, Sword, Axe, Shield, Torch, or Item fits naturally in its hand!
 */
function computeMobHandAnchorPx(bp: MobModelBlueprint, side: 'rightArm' | 'leftArm'): Vec3 {
  const armParts = bp.parts.filter((p) => p.bone === side && !p.isFoldedArm);
  if (armParts.length === 0) {
    // Villager/Witch/Illager uncrossed sleeve fallback (10-12px arm hanging down from shoulder)
    return [0, -8.5, 2.2];
  }
  let lowestY = -8;
  for (const p of armParts) {
    const bottom = p.offset[1] - p.h / 2;
    if (bottom < lowestY) lowestY = bottom;
  }
  return [0, lowestY + 2.2, 2.2];
}

export interface BuildMobRigOptions {
  selectedBone?: BoneName | null;
  glintTexture?: THREE.Texture | null;
}

export interface BuiltMobRig {
  root: THREE.Group;
  rigRoot: THREE.Group;
  bones: Record<MobBoneName, THREE.Group>;
  endermanSkullMeshes: THREE.Mesh[];
  whiteFlashMat: THREE.MeshBasicMaterial | null;
  particleGroup: THREE.Group | null;
  baseRigScale: number;
  baseRigOffset: Vec3;
  dispose: () => void;
}

export function buildMobRig(
  mob: MobEntity,
  officialLookup?: OfficialTextureLookup | null,
  options?: BuildMobRigOptions
): BuiltMobRig {
  const def = getMobCatalogDef(mob.mobType);
  const bp = def.blueprint;
  const disposables: Array<{ dispose: () => void }> = [];

  const stateProgress = mob.stateProgress ?? 0;
  const behavior = evaluateMobBehaviorState(mob.mobType, stateProgress, 0);
  const combatEffect: MobCombatEffect = mob.combatEffect ?? 'none';
  const hasEquippedHandItem = Boolean(mob.rightHandItem?.assetId || mob.leftHandItem?.assetId);
  const shouldUncrossArms = Boolean(behavior.uncrossArms || hasEquippedHandItem);

  const root = new THREE.Group();
  root.name = `mob-${mob.id}`;
  root.userData = { entityType: 'mob', pickType: 'mob', mobId: mob.id };

  const isBaby = Boolean(mob.isBaby);
  const babyProfile = isBaby ? getOfficialBabyScaleProfile(mob.mobType) : null;
  const effectiveBaseScale = bp.modelScale * (babyProfile ? babyProfile.bodyScale : 1);

  const rigRoot = new THREE.Group();
  rigRoot.scale.set(
    effectiveBaseScale * behavior.bodyScale[0],
    effectiveBaseScale * behavior.bodyScale[1],
    effectiveBaseScale * behavior.bodyScale[2]
  );
  rigRoot.position.set(
    behavior.rigOffset[0],
    behavior.rigOffset[1],
    behavior.rigOffset[2]
  );
  root.add(rigRoot);

  // Official Mojang primary entity texture (behavior state overrides take precedence, then wolf_tame)
  const effectiveMainKey =
    behavior.mainTextureOverride ??
    (mob.mobType === 'wolf' && mob.variantToggle ? 'wolf_tame' : def.textureKey);
  const mainTex = getOfficialMobThreeTexture(effectiveMainKey);

  // Official Minecraft LivingEntity crimson hurt flash when hit/damaged
  const effectiveHurtAlpha = Math.max(
    behavior.hurtTintAlpha,
    combatEffect === 'hurt' ? 0.48 : 0
  );
  const hurtColor =
    effectiveHurtAlpha > 0.01
      ? new THREE.Color('#ffffff').lerp(new THREE.Color('#ff3b3b'), effectiveHurtAlpha)
      : new THREE.Color('#ffffff');

  const mainMatOpaque = new THREE.MeshLambertMaterial({
    map: mainTex,
    color: hurtColor,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
  });

  const mainMatEmissive = new THREE.MeshBasicMaterial({
    map: mainTex,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
  });

  const mainMatTrans = new THREE.MeshLambertMaterial({
    map: mainTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(mainMatOpaque, mainMatEmissive, mainMatTrans);

  let overlayMatOpaque: THREE.Material | null = null;
  let overlayMatEmissive: THREE.Material | null = null;
  let overlayMatTrans: THREE.Material | null = null;

  if (def.overlayTextureKey) {
    const ovTex = getOfficialMobThreeTexture(def.overlayTextureKey);
    overlayMatOpaque = new THREE.MeshLambertMaterial({
      map: ovTex,
      color: 0xffffff,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
    });
    overlayMatEmissive = new THREE.MeshBasicMaterial({
      map: ovTex,
      transparent: true,
      alphaTest: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    overlayMatTrans = new THREE.MeshBasicMaterial({
      map: ovTex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(overlayMatOpaque, overlayMatEmissive, overlayMatTrans);
  }

  // Official Mojang state overlay material (e.g. iron_golem_crackiness_low/med/high, wither_armor, warden_heart, breeze_wind)
  let stateOverlayMat: THREE.Material | null = null;
  if (behavior.extraOverlayKey && behavior.extraOverlayOpacity > 0.01) {
    const stTex = getOfficialMobThreeTexture(behavior.extraOverlayKey);
    stateOverlayMat = behavior.extraOverlayAdditive
      ? new THREE.MeshBasicMaterial({
          map: stTex,
          transparent: true,
          opacity: behavior.extraOverlayOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshLambertMaterial({
          map: stTex,
          color: 0xffffff,
          transparent: true,
          opacity: behavior.extraOverlayOpacity,
          alphaTest: 0.05,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          side: THREE.DoubleSide,
        });
    disposables.push(stateOverlayMat);
  }

  // Creeper pre-explosion crisp white flash shell
  let whiteFlashMat: THREE.MeshBasicMaterial | null = null;
  if (mob.mobType === 'creeper' && (behavior.whiteFlashAlpha > 0.01 || mob.animateState)) {
    whiteFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: behavior.whiteFlashAlpha,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    disposables.push(whiteFlashMat);
  }

  // Create articulated bone pivots matching official Mojang ModelPart coordinates
  const bones: Record<MobBoneName, THREE.Group> = {
    head: new THREE.Group(),
    body: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightLeg: new THREE.Group(),
    leftLeg: new THREE.Group(),
  };

  // Flexible torso/spine bend propagation across body, head, and arms
  const flexForward = mob.bodyFlex?.forward ?? 0;
  const flexTwist = mob.bodyFlex?.twist ?? 0;
  const flexSide = mob.bodyFlex?.sideLean ?? 0;

  for (const bName of Object.keys(bones) as MobBoneName[]) {
    const pv = bp.pivots[bName];
    const posOff = mob.bonePositions?.[bName] ?? [0, 0, 0];
    bones[bName].position.set(
      (pv[0] + posOff[0]) * MC_PIXEL,
      (pv[1] + posOff[1]) * MC_PIXEL,
      (pv[2] + posOff[2]) * MC_PIXEL
    );

    const r = mob.boneRotations[bName] ?? [0, 0, 0];
    const off = behavior.boneRotationOffsets[bName] ?? [0, 0, 0];
    let fx = 0;
    let fy = 0;
    let fz = 0;
    if (bName === 'body') {
      fx = flexForward;
      fy = flexTwist;
      fz = flexSide;
    } else if (bName === 'head') {
      fx = flexForward * 0.45;
      fy = flexTwist * 0.65;
      fz = flexSide * 0.55;
    } else if (bName === 'rightArm' || bName === 'leftArm') {
      fx = flexForward * 0.75;
      fy = flexTwist * 0.4;
      fz = flexSide * 0.6;
    }

    bones[bName].rotation.set(
      deg(r[0] + off[0] + fx),
      deg(r[1] + off[1] + fy),
      deg(r[2] + off[2] + fz)
    );
    const sc = mob.boneScales?.[bName] ?? [1, 1, 1];
    const babyHeadMul = bName === 'head' && babyProfile ? babyProfile.headRelativeScale : 1;
    bones[bName].scale.set(sc[0] * babyHeadMul, sc[1] * babyHeadMul, sc[2] * babyHeadMul);
    bones[bName].name = `mobBone_${bName}`;
    bones[bName].userData = {
      entityType: 'mobBone',
      pickType: 'mobBone',
      mobId: mob.id,
      mobBone: bName,
    };
    rigRoot.add(bones[bName]);
  }

  // Shulker shell peek/open lift & spin (driven by both stateProgress and variantToggle!)
  if (mob.mobType === 'shulker') {
    const lift = behavior.shulkerLidLiftPx + (mob.variantToggle ? 4 : 0);
    const spin = behavior.shulkerLidSpinDeg + (mob.variantToggle ? 35 : 0);
    bones.rightArm.position.y += lift * MC_PIXEL;
    bones.rightArm.rotation.y += deg(spin);
  }

  // Magma Cube vertical accordion slice lift!
  if (mob.mobType === 'magma_cube' && behavior.magmaSliceLiftPx > 0.01) {
    bones.head.position.y += behavior.magmaSliceLiftPx * MC_PIXEL;
  }

  const endermanSkullMeshes: THREE.Mesh[] = [];

  // Build every official Mojang ModelPart cube
  for (const part of bp.parts) {
    if (part.onlyWhenVariant && !mob.variantToggle) continue;
    if (part.hideWhenVariant && mob.variantToggle) continue;
    if (isBaby && part.hideInBaby) continue;
    if (part.isFoldedArm && shouldUncrossArms) continue;

    const isOverlay = part.layer === 'overlay';
    let mat: THREE.Material;
    if (isOverlay && def.overlayTextureKey) {
      if (part.transparent && overlayMatTrans) {
        mat = overlayMatTrans;
      } else if (part.emissive && overlayMatEmissive) {
        mat = overlayMatEmissive;
      } else {
        mat = overlayMatOpaque ?? mainMatOpaque;
      }
    } else {
      if (part.transparent) {
        mat = mainMatTrans;
      } else if (part.emissive) {
        mat = mainMatEmissive;
      } else {
        mat = mainMatOpaque;
      }
    }

    const partTexW = isOverlay ? (def.overlayTexW ?? def.texW) : def.texW;
    const partTexH = isOverlay ? (def.overlayTexH ?? def.texH) : def.texH;
    const mesh = createOfficialMobBoxMesh(part, partTexW, partTexH, mat);

    // Enderman screaming upper skull lifts up by official 0..5.0px!
    if (part.isEndermanSkull) {
      mesh.userData.baseY = mesh.position.y;
      mesh.position.y += behavior.endermanJawLiftPx * MC_PIXEL;
      endermanSkullMeshes.push(mesh);
    }

    // Witch brewing/throwing tilts nose upward!
    if (part.isNose && Math.abs(behavior.witchNoseTiltDeg) > 0.1) {
      mesh.rotation.x += deg(behavior.witchNoseTiltDeg);
      mesh.position.y += Math.abs(behavior.witchNoseTiltDeg) * 0.03 * MC_PIXEL;
    }

    // Ender Dragon lower jaw opens cleanly!
    if (part.isDragonJaw && behavior.dragonJawOpenDeg > 0.1) {
      mesh.rotation.x += deg(behavior.dragonJawOpenDeg);
      mesh.position.y -= (behavior.dragonJawOpenDeg / 34) * 2.5 * MC_PIXEL;
    }

    disposables.push(mesh.geometry);
    bones[part.bone].add(mesh);

    // Drape official Mojang state overlay texture onto every primary part (Iron Golem cracks, Wither Armor, Warden Heart, Breeze Wind)
    if (!isOverlay && stateOverlayMat) {
      const ovPart: MobPartBox = {
        ...part,
        inflate: (part.inflate ?? 0) + (behavior.extraOverlayAdditive ? 0.45 : 0.08),
      };
      const ovMesh = createOfficialMobBoxMesh(ovPart, def.texW, def.texH, stateOverlayMat);
      if (part.isEndermanSkull) {
        ovMesh.userData.baseY = ovMesh.position.y;
        ovMesh.position.y += behavior.endermanJawLiftPx * MC_PIXEL;
        endermanSkullMeshes.push(ovMesh);
      }
      disposables.push(ovMesh.geometry);
      bones[part.bone].add(ovMesh);
    }

    // Creeper white pre-detonation flash overlay
    if (!isOverlay && whiteFlashMat) {
      const flPart: MobPartBox = {
        ...part,
        inflate: (part.inflate ?? 0) + 0.1,
      };
      const flMesh = createOfficialMobBoxMesh(flPart, def.texW, def.texH, whiteFlashMat);
      disposables.push(flMesh.geometry);
      bones[part.bone].add(flMesh);
    }
  }

  // When Witch / Vindicator / Evoker / Pillager / Villager uncrosses arms during action OR holds a weapon/tool, mount official articulated sleeves!
  if (shouldUncrossArms && bp.parts.some((p) => p.isFoldedArm)) {
    const isWitch = mob.mobType === 'witch';
    const isIllagerWithSleeves =
      mob.mobType === 'pillager' ||
      mob.mobType === 'vindicator' ||
      mob.mobType === 'evoker' ||
      mob.mobType === 'illusioner';
    const sleeveUV: BoxUVSpec = isIllagerWithSleeves
      ? { u: 40, v: 46, w: 4, h: 12, d: 4 }
      : { u: 44, v: 22, w: 4, h: 8, d: 4 };
    const armH = isIllagerWithSleeves ? 12 : isWitch ? 10 : 10;
    const rArmMesh = createOfficialMobBoxMesh(
      { bone: 'rightArm', w: 4, h: armH, d: 4, offset: [0, -4, 0], uv: sleeveUV },
      def.texW,
      def.texH,
      mainMatOpaque
    );
    const lArmMesh = createOfficialMobBoxMesh(
      { bone: 'leftArm', w: 4, h: armH, d: 4, offset: [0, -4, 0], uv: sleeveUV },
      def.texW,
      def.texH,
      mainMatOpaque
    );
    disposables.push(rArmMesh.geometry, lArmMesh.geometry);
    bones.rightArm.add(rArmMesh);
    bones.leftArm.add(lArmMesh);
  }

  // Enderman dark gaping mouth cavity when upper skull separates
  if (mob.mobType === 'enderman' && behavior.endermanJawLiftPx > 0.35) {
    const cavityH = Math.max(0.5, behavior.endermanJawLiftPx) * MC_PIXEL;
    const cavGeo = new THREE.BoxGeometry(6.8 * MC_PIXEL, cavityH, 6.8 * MC_PIXEL);
    const cavMat = new THREE.MeshBasicMaterial({ color: 0x05020a });
    const cavMesh = new THREE.Mesh(cavGeo, cavMat);
    cavMesh.position.set(0, (4 + behavior.endermanJawLiftPx * 0.45) * MC_PIXEL, 0);
    bones.head.add(cavMesh);
    disposables.push(cavGeo, cavMat);
  }

  // Official Mojang 3D Pixel-Extruded Held Item (Witch Splash Potion, Skeleton Bow, Pillager Crossbow, Vindicator Axe, Drowned Trident, Villager Emerald, etc.)
  if (behavior.heldOfficialItemKey) {
    const heldObj = buildOfficialMobSpriteObject(
      behavior.heldOfficialItemKey,
      behavior.heldItemTintHex,
      1.05,
      disposables
    );
    if (heldObj) {
      if (mob.mobType === 'villager' || mob.mobType === 'wandering_trader') {
        heldObj.position.set(0, 12 * MC_PIXEL, 9.5 * MC_PIXEL);
        heldObj.rotation.set(deg(-15), deg(18), 0);
        rigRoot.add(heldObj);
      } else {
        heldObj.position.set(0, -10.5 * MC_PIXEL, 4.5 * MC_PIXEL);
        heldObj.rotation.set(deg(-25), deg(90), deg(15));
        bones.rightArm.add(heldObj);
      }
    }
  }

  // Official Mojang Thrown / Launched Projectile (Witch Splash Potion arc, Ghast Fire Charge, Breeze Wind Charge, Warden Sonic Boom, Snow Golem Snowball)
  if (behavior.thrownOfficialItemKey && behavior.thrownItemOffsetPx) {
    const projObj = buildOfficialMobSpriteObject(
      behavior.thrownOfficialItemKey,
      behavior.heldItemTintHex,
      behavior.thrownItemScale ?? 1.0,
      disposables
    );
    if (projObj) {
      projObj.position.set(
        behavior.thrownItemOffsetPx[0] * MC_PIXEL,
        behavior.thrownItemOffsetPx[1] * MC_PIXEL,
        behavior.thrownItemOffsetPx[2] * MC_PIXEL
      );
      if (behavior.thrownOfficialItemKey === 'splash_potion') {
        projObj.rotation.set(deg(24), deg(15), deg(-28));
      }
      rigRoot.add(projObj);
    }
  }

  // Official Mojang 3D Pixel-Extruded Equipped Weapons / Tools / Items (Pickaxes, Swords, Axes, Shields, Torches, etc.)
  const mountEquippedMobItem = (
    item: MobEquippedItem | null | undefined,
    handBone: 'rightArm' | 'leftArm'
  ) => {
    if (!item?.assetId) return;
    const assetDef = getCatalogAssetById(item.assetId);
    if (!assetDef) return;

    const handAnchorPx = computeMobHandAnchorPx(bp, handBone);
    const itemGroup = new THREE.Group();
    itemGroup.name = `mob-equipped-${handBone}-${assetDef.id}`;
    itemGroup.position.set(
      handAnchorPx[0] * MC_PIXEL + (item.position?.[0] ?? 0),
      handAnchorPx[1] * MC_PIXEL + (item.position?.[1] ?? 0),
      handAnchorPx[2] * MC_PIXEL + (item.position?.[2] ?? 0)
    );
    itemGroup.rotation.set(
      deg(item.rotation?.[0] ?? 0),
      deg(item.rotation?.[1] ?? 0),
      deg(item.rotation?.[2] ?? 0)
    );
    const s = item.scale ?? 1.0;
    itemGroup.scale.set(s, s, s);

    const visual = buildCatalogAssetMesh(assetDef, undefined, null, officialLookup);
    itemGroup.add(visual);

    if (item.enchanted) {
      applyEnchantmentOverlayToGroup(
        visual,
        {
          enabled: true,
          intensity: 0.78,
          speed: 1.0,
          vanillaStyle: true,
          customColor: '#A855F7',
        },
        options?.glintTexture ?? null,
        'item'
      );
    }

    bones[handBone].add(itemGroup);
  };

  mountEquippedMobItem(mob.rightHandItem, 'rightArm');
  mountEquippedMobItem(mob.leftHandItem, 'leftArm');

  // Official Mojang 2D Billboard Action Particles + Combat Side Effects (ZERO 3D cubes!)
  const particleGroup = new THREE.Group();
  particleGroup.name = 'mob-official-billboard-particles';
  particleGroup.userData.isHelper = true;

  const actionParticles = buildMobOfficialBillboardParticles(
    behavior.particleStyle,
    behavior.particleCount,
    def.heightBlocks,
    def.widthBlocks,
    stateProgress,
    disposables
  );
  if (actionParticles) {
    actionParticles.children.slice().forEach((c) => particleGroup.add(c));
  }

  if (combatEffect !== 'none') {
    const fxCount =
      combatEffect === 'death_smoke'
        ? 10
        : combatEffect === 'hurt' || combatEffect === 'critical_hit'
          ? 7
          : 5;
    const combatParticles = buildMobOfficialBillboardParticles(
      combatEffect,
      fxCount,
      def.heightBlocks,
      def.widthBlocks,
      50,
      disposables
    );
    if (combatParticles) {
      combatParticles.children.slice().forEach((c) => particleGroup.add(c));
    }
  }

  if (particleGroup.children.length > 0) {
    root.add(particleGroup);
  }

  // Mob-specific official variants
  if (mob.mobType === 'wolf' && mob.variantToggle) {
    // Tamed Wolf colored collar around neck
    const collarGeo = new THREE.BoxGeometry(8.4 * MC_PIXEL, 6.4 * MC_PIXEL, 1.5 * MC_PIXEL);
    const collarMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color(mob.accentColor || '#EF4444'),
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.set(0, 0, 6.8 * MC_PIXEL);
    bones.body.add(collar);
    disposables.push(collarGeo, collarMat);
  }

  if (mob.mobType === 'enderman' && mob.variantToggle) {
    // Enderman holding official Minecraft Grass Block between outstretched arms
    const blockGeo = new THREE.BoxGeometry(0.56, 0.56, 0.56);
    const loader = new THREE.TextureLoader();
    const topTex = loader.load(mojangTextureUrl('block/grass_block_top.png'), () =>
      notifyMobTextureLoaded()
    );
    const sideTex = loader.load(mojangTextureUrl('block/grass_block_side.png'), () =>
      notifyMobTextureLoaded()
    );
    const dirtTex = loader.load(mojangTextureUrl('block/dirt.png'), () =>
      notifyMobTextureLoaded()
    );
    for (const t of [topTex, sideTex, dirtTex]) {
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.colorSpace = THREE.SRGBColorSpace;
    }
    const mats = [
      new THREE.MeshLambertMaterial({ map: sideTex, color: 0xffffff }),
      new THREE.MeshLambertMaterial({ map: sideTex, color: 0xffffff }),
      new THREE.MeshLambertMaterial({ map: topTex, color: '#7CBD6B' }),
      new THREE.MeshLambertMaterial({ map: dirtTex, color: 0xffffff }),
      new THREE.MeshLambertMaterial({ map: sideTex, color: 0xffffff }),
      new THREE.MeshLambertMaterial({ map: sideTex, color: 0xffffff }),
    ];
    const heldBlock = new THREE.Mesh(blockGeo, mats);
    heldBlock.position.set(0, 26 * MC_PIXEL, 10 * MC_PIXEL);
    rigRoot.add(heldBlock);
    bones.rightArm.rotation.x = deg(-36);
    bones.leftArm.rotation.x = deg(-36);
    disposables.push(blockGeo, topTex, sideTex, dirtTex, ...mats);
  }

  // Propagate raycast pick metadata onto each bone's child meshes so clicking ANY mob limb selects that exact bone!
  for (const bName of Object.keys(bones) as MobBoneName[]) {
    bones[bName].traverse((obj) => {
      if (obj.userData?.isHelper || obj.userData?.isGlintOverlayMesh) return;
      obj.userData.entityType = 'mobBone';
      obj.userData.pickType = 'mobBone';
      obj.userData.mobId = mob.id;
      obj.userData.mobBone = bName;
    });
  }

  // Subtle crisp wireframe highlight around the actively selected mob limb (just like Steve!)
  if (options?.selectedBone && bones[options.selectedBone]) {
    const selBoneGroup = bones[options.selectedBone];
    const selBox = new THREE.Box3().setFromObject(selBoneGroup);
    if (!selBox.isEmpty()) {
      selBoneGroup.updateMatrixWorld(true);
      const invMat = selBoneGroup.matrixWorld.clone().invert();
      selBox.applyMatrix4(invMat);
      const sz = selBox.getSize(new THREE.Vector3());
      const ctr = selBox.getCenter(new THREE.Vector3());
      const hlGeo = new THREE.EdgesGeometry(
        new THREE.BoxGeometry(sz.x + 0.03, sz.y + 0.03, sz.z + 0.03)
      );
      const hlMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
      });
      const hlLines = new THREE.LineSegments(hlGeo, hlMat);
      hlLines.position.copy(ctr);
      hlLines.userData.isHelper = true;
      hlLines.raycast = () => {};
      selBoneGroup.add(hlLines);
      disposables.push(hlGeo, hlMat);
    }
  }

  // Apply world transform
  root.position.set(mob.position[0], mob.position[1], mob.position[2]);
  root.rotation.set(deg(mob.rotation[0]), deg(mob.rotation[1]), deg(mob.rotation[2]));
  root.scale.set(mob.scale[0], mob.scale[1], mob.scale[2]);
  root.visible = mob.visible;

  return {
    root,
    rigRoot,
    bones,
    endermanSkullMeshes,
    whiteFlashMat,
    particleGroup: particleGroup.children.length > 0 ? particleGroup : null,
    baseRigScale: effectiveBaseScale,
    baseRigOffset: [...behavior.rigOffset] as Vec3,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Updates live continuous mob state animation (Enderman rapid trembling, Creeper swell/flash pulse,
 * Ender Dragon wing beat, Bee buzz, Blaze rod spin, floating particles) without rebuilding geometry!
 */
export function updateMobLiveAnimation(
  built: BuiltMobRig,
  mob: MobEntity,
  timeSec: number
): void {
  const progress = Math.max(mob.stateProgress ?? 0, 55);
  const live = evaluateMobBehaviorState(mob.mobType, progress, timeSec);

  built.rigRoot.scale.set(
    built.baseRigScale * live.bodyScale[0],
    built.baseRigScale * live.bodyScale[1],
    built.baseRigScale * live.bodyScale[2]
  );
  built.rigRoot.position.set(
    live.rigOffset[0],
    live.rigOffset[1],
    live.rigOffset[2]
  );

  if (built.whiteFlashMat) {
    built.whiteFlashMat.opacity = live.whiteFlashAlpha;
  }

  for (const m of built.endermanSkullMeshes) {
    const baseY = Number(m.userData.baseY ?? m.position.y);
    const jitterY = Math.sin(timeSec * 38) * 0.28;
    m.position.y = baseY + (live.endermanJawLiftPx + jitterY) * MC_PIXEL;
  }

  // Live wing / rod / limb articulation preserving user's bodyFlex!
  const flexForward = mob.bodyFlex?.forward ?? 0;
  const flexTwist = mob.bodyFlex?.twist ?? 0;
  const flexSide = mob.bodyFlex?.sideLean ?? 0;

  for (const bName of Object.keys(built.bones) as MobBoneName[]) {
    const r = mob.boneRotations[bName] ?? [0, 0, 0];
    const off = live.boneRotationOffsets[bName] ?? [0, 0, 0];
    let fx = 0;
    let fy = 0;
    let fz = 0;
    if (bName === 'body') {
      fx = flexForward;
      fy = flexTwist;
      fz = flexSide;
    } else if (bName === 'head') {
      fx = flexForward * 0.45;
      fy = flexTwist * 0.65;
      fz = flexSide * 0.55;
    } else if (bName === 'rightArm' || bName === 'leftArm') {
      fx = flexForward * 0.75;
      fy = flexTwist * 0.4;
      fz = flexSide * 0.6;
    }
    built.bones[bName].rotation.set(
      deg(r[0] + off[0] + fx),
      deg(r[1] + off[1] + fy),
      deg(r[2] + off[2] + fz)
    );
  }

  if (built.particleGroup) {
    built.particleGroup.children.forEach((child) => {
      const bp = child.userData.basePos as Vec3 | undefined;
      const ph = Number(child.userData.phase ?? 0);
      if (bp) {
        child.position.set(
          bp[0] + Math.cos(timeSec * 2.8 + ph) * 0.06,
          bp[1] + Math.sin(timeSec * 3.6 + ph) * 0.12,
          bp[2] + Math.sin(timeSec * 2.4 + ph) * 0.06
        );
      }
    });
  }
}

export function buildMinecraftMobRig(mob: MobEntity): THREE.Group {
  return buildMobRig(mob).root;
}
