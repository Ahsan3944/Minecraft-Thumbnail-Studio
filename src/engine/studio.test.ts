import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOfficialTextureRegistry } from './resourcePackImporter';
import {
  analyzeSkinDimensions,
  computeMinecraftBoxFaceRects,
  computeMinecraftBoxUVArray,
  detectSkinVariantFromPixels,
  enforceOpaqueInnerSkinPixels,
  getAnatomicalMetrics,
  getPlayerUVSpecs,
  splitMinecraftLimbBoxUV,
} from './minecraftSkinUV';
import { buildExtrudedSpriteGeometryData } from './minecraftItemExtruder';
import { OFFICIAL_MC_PLAYER_WORLD_SCALE } from './minecraftCharacterRig';
import { gzipSync } from 'node:zlib';
import {
  applyBrushToBlocks,
  ATMOSPHERE_PRESETS,
  BG_BLOCK_CATEGORIES,
  BG_BLOCK_PALETTE,
  buildBackgroundWorldGroup,
  createDefaultAtmosphere,
  createDefaultBackdropImage,
  createDefaultSavedBackgroundSets,
  createEmptyBackgroundWorld,
  createStarterBackdropTemplate,
  ensureBgBlockUids,
  getBgBlockUid,
  getExportDimensionsForAspect,
  parseBackgroundWorld,
  serializeBackgroundWorld,
  SKY_PRESET_CONFIGS,
} from './backgroundBuilder';
import {
  decodeFullEtherealWorldBlocks,
  ETHEREAL_LOCATION_DEFS,
  ETHEREAL_POSE_SPOTS,
} from './etherealWorldSets';
import {
  groundSnapBackgroundBlocks,
  normalizeMinecraftBlockName,
  parseMinecraftBlockState,
  parseMinecraftSchematicBuffer,
  transformBackgroundBlocks,
} from './schematicImporter';
import { buildBatchedMinecraftBlocksGroup } from './minecraftBlockMesher';
import {
  buildBackgroundArmyCrowdGroup,
  buildMinecraftSkyWorld,
  computeArmyCrowdPlacement,
  resolveSoldierSocialGear,
  SKY_WORLD_PALETTES,
} from './minecraftSkyWorld';
import {
  computeAdditiveSceneOffset,
  computeCharacterGroupCentroid,
  computeTransformedCharacterGroup,
  generateRandomThumbnailCameraAngle,
  SMOKE_COLOR_SWATCHES,
  THUMBNAIL_CAMERA_ANGLES,
} from './cameraAndGroupUtils';
import {
  computeCharacterCameraPreset,
  computeInPlaceCameraLook,
  computePhysicalCameraMove,
  computePositionFromSpherical,
  computeSphericalFromPose,
  computeYawFacingTarget,
} from './cameraDirectorMath';
import {
  ARMOR_TRIM_MATERIALS,
  ARMOR_TRIM_PATTERNS,
  ARMOR_UV_SPECS,
  getArmorArmWidthPx,
  getOfficialArmorInflate,
  remapTrimMaskWithPalette,
  shouldUseDarkerTrimPalette,
} from './minecraftArmorTexture';
import {
  buildSmoothBentLimbGeometry,
  computeSmoothBentLimbEndFrame,
} from './minecraftBendGeometry';
import {
  getMobCatalogDef,
  getMobOfficialTextureUrl,
  getMobPoseDefaults,
  getOfficialBabyScaleProfile,
  MOB_CATALOG,
  OFFICIAL_BABY_MOB_TYPES,
} from './minecraftMobRig';
import {
  computeCreeperSwellMetrics,
  computeEndermanAggroMetrics,
  computeWitchPotionMetrics,
  evaluateMobBehaviorState,
  getIronGolemCrackStage,
  getMobBehaviorConfig,
  getOfficialParticleSpriteSpec,
  hasMobSpecialBehavior,
} from './mobBehaviorEngine';
import { OFFICIAL_PARTICLE_TEXTURE_FILES } from './officialMojangAssets';
import { GUN_CATALOG_SPECS, build3DVoxelGunMesh } from './minecraftGunModels';
import {
  BED_COLORS,
  computeVanillaTntScale,
  destroyPercentToStage,
  destroyStageToPercent,
  getBigSmokeSpriteFrame,
  getExplosionSpriteFrame,
  getFuseSmokeSpriteFrame,
  getOfficialBedTexturePath,
  getTntBlastPhase,
  isBedAssetId,
  scaleBoxCrackUVs,
} from './destroyStageEngine';
import {
  createOfficialMojangBasePack,
  OFFICIAL_MOJANG_BIG_SMOKE_URLS,
  OFFICIAL_MOJANG_EXPLOSION_URLS,
  OFFICIAL_MOJANG_GENERIC_SMOKE_URLS,
} from './officialMojangAssets';
import { computeVanillaGlintParams } from './enchantmentShader';
import * as THREE from 'three';
import {
  ASSET_CATALOG,
  buildCatalogAssetMesh,
  buildMojangModelBoxGeometry,
  buildOfficialTorchBoxGeometry,
  computePoseAwareHoldTransform,
  getCatalogAssetById,
  getOfficialItemHoldTransform,
} from './assetCatalog';
import {
  applyEasing,
  BUILT_IN_POSES,
  createDefaultPoseMap,
  evaluateAnimationClip,
  mirrorCharacterPose,
  MULTI_CHARACTER_POSES,
  POSE_VARIANT_OPTIONS,
  resolveScenePoseVariant,
  resolveSoloPoseVariant,
} from './animationEngine';
import { POPULAR_YOUTUBER_SKINS } from './proceduralSkins';
import {
  createDefaultEnchantment,
  createDefaultFaces,
  exportToBBModelJson,
  exportToJavaModelJson,
  parseBBModel,
  parseJavaModelJson,
  resolveJavaTextureRef,
} from './modelParsers';
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  parseAndValidateProject,
  serializeProject,
} from './projectSchema';
import type { AnimationClip, ModelCube, StudioProjectFile } from '../types/studio';

test('Minecraft UV specs distinguish Classic (4px) and Slim (3px) arms accurately', () => {
  const classic = getPlayerUVSpecs('classic');
  const slim = getPlayerUVSpecs('slim');

  assert.equal(classic.rightArm.inner.w, 4);
  assert.equal(classic.leftArm.outer.w, 4);
  assert.equal(slim.rightArm.inner.w, 3);
  assert.equal(slim.leftArm.outer.w, 3);

  // Head is always 8x8x8 at (0,0) inner and (32,0) outer
  assert.deepEqual(classic.head.inner, { u: 0, v: 0, w: 8, h: 8, d: 8 });
  assert.deepEqual(classic.head.outer, { u: 32, v: 0, w: 8, h: 8, d: 8 });

  // Box face rects for head front (+Z, index 4) must be at x=8, y=8, w=8, h=8
  const headRects = computeMinecraftBoxFaceRects(classic.head.inner);
  assert.deepEqual(headRects[4], { x: 8, y: 8, w: 8, h: 8 });

  // UV array always yields 48 normalized floats in [0, 1]
  const uvs = computeMinecraftBoxUVArray(classic.head.inner, 64, 64);
  assert.equal(uvs.length, 48);
  for (const val of uvs) {
    assert.ok(val >= 0 && val <= 1, `UV value ${val} out of bounds`);
  }
});

test('analyzeSkinDimensions validates 64x64, legacy 64x32, HD skins, and rejects invalid aspect ratios', () => {
  assert.deepEqual(analyzeSkinDimensions(64, 64), {
    valid: true,
    isLegacy64x32: false,
    scaleFactor: 1,
  });
  assert.deepEqual(analyzeSkinDimensions(64, 32), {
    valid: true,
    isLegacy64x32: true,
    scaleFactor: 1,
  });
  assert.deepEqual(analyzeSkinDimensions(256, 256), {
    valid: true,
    isLegacy64x32: false,
    scaleFactor: 4,
  });
  const bad = analyzeSkinDimensions(100, 75);
  assert.equal(bad.valid, false);
  assert.ok(bad.reason && bad.reason.includes('100x75'));
});

test('Anatomical metrics position player feet at y=0 and total height at 2.0 blocks', () => {
  const m = getAnatomicalMetrics('classic');
  assert.equal(m.hipPivotY, 0.75);
  assert.equal(m.waistPivotY + m.neckPivotRelBodyY, 1.5);
  assert.equal(m.waistPivotY + m.neckPivotRelBodyY + m.headSizePx[1] * m.pixel, 2.0);
});

test('Animation engine interpolates keyframes accurately across easing modes', () => {
  assert.equal(applyEasing(0.5, 'linear'), 0.5);
  assert.equal(applyEasing(0.5, 'step'), 0);
  assert.equal(applyEasing(1.0, 'step'), 1);
  assert.ok(applyEasing(0.5, 'easeIn') < 0.5);
  assert.ok(applyEasing(0.5, 'easeOut') > 0.5);
  assert.equal(applyEasing(0.5, 'easeInOut'), 0.5);

  const clip: AnimationClip = {
    id: 'clip-1',
    name: 'Swing',
    characterId: 'char-1',
    fps: 24,
    startFrame: 0,
    endFrame: 20,
    loop: true,
    keyframes: [
      {
        id: 'kf-0',
        frame: 0,
        interpolation: 'linear',
        bones: {
          rightArm: { rotation: [0, 0, 0] },
        },
      },
      {
        id: 'kf-20',
        frame: 20,
        interpolation: 'linear',
        bones: {
          rightArm: { rotation: [-100, 20, -40] },
        },
      },
    ],
  };

  const mid = evaluateAnimationClip(clip, 10);
  assert.ok(mid);
  assert.deepEqual(mid.bones.rightArm?.rotation, [-50, 10, -20]);
});

test('Pose mirroring swaps left/right limbs and negates Y/Z rotation', () => {
  const pose = createDefaultPoseMap();
  pose.head.rotation = [10, 25, -5];
  pose.rightArm.rotation = [-80, -15, -20];
  pose.leftArm.rotation = [10, 5, 12];

  const mirrored = mirrorCharacterPose(pose);
  assert.deepEqual(mirrored.head.rotation, [10, -25, 5]);
  assert.deepEqual(mirrored.leftArm.rotation, [-80, 15, 20]);
  assert.deepEqual(mirrored.rightArm.rotation, [10, -5, -12]);
  assert.ok(BUILT_IN_POSES.length >= 20);
});

test('Blockbench .bbmodel parser and exporter preserve hierarchy, cubes, pivots, and UVs', () => {
  const sampleCube: ModelCube = {
    id: 'cube-sword-blade',
    name: 'Blade',
    groupId: 'grp-weapon',
    from: [6, 0, 6],
    size: [4, 14, 4],
    rotation: [0, 15, 0],
    pivot: [8, 7, 8],
    visible: true,
    locked: false,
    color: '#38BDF8',
    faces: createDefaultFaces(16, 16),
    enchantment: createDefaultEnchantment(),
  };

  const exported = exportToBBModelJson('CustomBlade', [sampleCube], [
    {
      id: 'grp-weapon',
      name: 'WeaponRoot',
      parentId: null,
      pivot: [8, 0, 8],
      rotation: [0, 0, 0],
      visible: true,
    },
  ]);

  const parsed = parseBBModel(exported, 'CustomBlade.bbmodel');
  assert.equal(parsed.validation.valid, true);
  assert.equal(parsed.cubes.length, 1);
  assert.equal(parsed.groups.length, 1);
  assert.equal(parsed.cubes[0].name, 'Blade');
  assert.equal(parsed.cubes[0].groupId, 'grp-weapon');
  assert.deepEqual(parsed.cubes[0].size, [4, 14, 4]);
  assert.deepEqual(parsed.cubes[0].rotation, [0, 15, 0]);
});

test('Java Model JSON parser resolves #texture variables, reports missing parents honestly, and exports cleanly', () => {
  assert.equal(
    resolveJavaTextureRef('#side', { side: '#all', all: 'minecraft:block/oak_planks' }),
    'minecraft:block/oak_planks'
  );

  const missingParentJson = JSON.stringify({
    parent: 'minecraft:block/cube_all',
    textures: { all: 'minecraft:block/diamond_block' },
  });
  const missingResult = parseJavaModelJson(missingParentJson, 'diamond_block.json');
  assert.equal(missingResult.cubes.length, 0);
  assert.deepEqual(missingResult.validation.missingParents, ['minecraft:block/cube_all']);

  const directCube: ModelCube = {
    id: 'c1',
    name: 'Pedestal',
    groupId: null,
    from: [2, 0, 2],
    size: [12, 8, 12],
    rotation: [0, 22.5, 0],
    pivot: [8, 4, 8],
    visible: true,
    locked: false,
    color: '#94A3B8',
    faces: createDefaultFaces(16, 16),
    enchantment: createDefaultEnchantment(),
  };
  const javaOut = exportToJavaModelJson('Pedestal', [directCube]);
  const parsedBack = parseJavaModelJson(javaOut, 'pedestal.json');
  assert.equal(parsedBack.validation.valid, true);
  assert.equal(parsedBack.cubes.length, 1);
  assert.deepEqual(parsedBack.cubes[0].size, [12, 8, 12]);
  assert.deepEqual(parsedBack.cubes[0].rotation, [0, 22.5, 0]);
});

test('.uoproj serialization validates schema version and detects missing assets honestly', () => {
  const proj: StudioProjectFile = {
    format: 'uoproj',
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    appVersion: '1.0.0',
    name: 'Thumbnail Hero Rig',
    savedAt: new Date().toISOString(),
    characters: [],
    attachments: [],
    customCubes: [],
    customGroups: [],
    importedModels: [],
    skins: [],
    customPoses: [],
    animations: [],
    equipmentPresets: [],
    attachmentPresets: [],
    settings: {
      showGrid: true,
      showAxes: true,
      transparentBackground: false,
      cameraProjection: 'perspective',
    },
  };

  const json = serializeProject(proj);
  const res = parseAndValidateProject(json);
  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);
  assert.equal(res.project?.name, 'Thumbnail Hero Rig');

  const bad = parseAndValidateProject('{"format":"wrong"}');
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length > 0);
});

test('Skin variant auto-detector distinguishes Slim (3px) and Classic (4px) and opaque inner pass fixes gaps without harming overlays', () => {
  // Build a 64x64 RGBA buffer where all pixels are opaque (Classic 4px arm fills x=54..55, y=20..31)
  const classicRgba = new Uint8ClampedArray(64 * 64 * 4);
  for (let i = 0; i < classicRgba.length; i += 4) {
    classicRgba[i] = 200;
    classicRgba[i + 1] = 150;
    classicRgba[i + 2] = 100;
    classicRgba[i + 3] = 255;
  }
  assert.equal(detectSkinVariantFromPixels(classicRgba, 64, 64), 'classic');

  // Slim 3px skin leaves x=54..55, y=20..31 and x=50..51, y=16..19 transparent
  const slimRgba = new Uint8ClampedArray(classicRgba);
  const clearRect = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        slimRgba[(y * 64 + x) * 4 + 3] = 0;
      }
    }
  };
  clearRect(54, 20, 2, 12);
  clearRect(50, 16, 2, 4);
  assert.equal(detectSkinVariantFromPixels(slimRgba, 64, 64), 'slim');

  // Test Mojang opaque inner skin pass: punch a transparent hole in inner head face (x=10, y=10)
  // and a transparent pixel in outer hat layer (x=40, y=10). Inner hole must be healed to alpha=255; outer must remain 0.
  const holeRgba = new Uint8ClampedArray(64 * 64 * 4);
  holeRgba[(10 * 64 + 10) * 4 + 3] = 0; // inner head face hole
  holeRgba[(10 * 64 + 40) * 4 + 3] = 0; // outer hat overlay transparent
  enforceOpaqueInnerSkinPixels(holeRgba, 64, 64);
  assert.equal(holeRgba[(10 * 64 + 10) * 4 + 3], 255);
  assert.equal(holeRgba[(10 * 64 + 40) * 4 + 3], 0);
});

test('Mojang 16x16 3D item sprite extruder generates exact front, back, and exposed side wall quads', () => {
  // 2x2 grid with a single opaque pixel at (0,0) -> 1 front + 1 back + 4 side walls = 6 quads (12 tris, 36 indices)
  const singlePixel = new Uint8ClampedArray(2 * 2 * 4);
  singlePixel[0] = 51;
  singlePixel[1] = 225;
  singlePixel[2] = 212;
  singlePixel[3] = 255;

  const one = buildExtrudedSpriteGeometryData(singlePixel, 2, 2);
  assert.equal(one.opaquePixelCount, 1);
  assert.equal(one.sideFaceCount, 4);
  assert.equal(one.indices.length, 36);

  // Two adjacent opaque pixels at (0,0) and (1,0) share an interior edge -> 2 front + 2 back + 6 outer walls = 10 quads (60 indices)
  const twoAdj = new Uint8ClampedArray(singlePixel);
  twoAdj[4] = 51;
  twoAdj[5] = 225;
  twoAdj[6] = 212;
  twoAdj[7] = 255;
  const two = buildExtrudedSpriteGeometryData(twoAdj, 2, 2);
  assert.equal(two.opaquePixelCount, 2);
  assert.equal(two.sideFaceCount, 6);
  assert.equal(two.indices.length, 60);
});

test('Background World Builder handles 1x1/3x3 brushes, starter templates, and standalone .uobg.json round-trip', () => {
  let blocks = applyBrushToBlocks([], 0, -1, 0, 'grass_block', 3, 'place');
  assert.equal(blocks.length, 9);

  // Painting center 1x1 changes only (0,-1,0) to stone_bricks
  blocks = applyBrushToBlocks(blocks, 0, -1, 0, 'stone_bricks', 1, 'paint');
  assert.equal(blocks.length, 9);
  const center = blocks.find((b) => b.x === 0 && b.y === -1 && b.z === 0);
  assert.equal(center?.blockId, 'stone_bricks');

  // Erasing center leaves 8 blocks
  blocks = applyBrushToBlocks(blocks, 0, -1, 0, 'stone_bricks', 1, 'erase');
  assert.equal(blocks.length, 8);

  // Starter template produces non-empty meadow at y=-1 (flush under Steve's feet)
  const meadow = createStarterBackdropTemplate('grass_meadow');
  assert.ok(meadow.blocks.length >= 49);
  assert.equal(meadow.skyPreset, 'minecraft_day');

  // Standalone .uobg.json round-trip serialization
  const world = {
    ...createEmptyBackgroundWorld('My Meadow'),
    skyPreset: meadow.skyPreset,
    blocks: meadow.blocks,
  };
  const json = serializeBackgroundWorld(world);
  const parsed = parseBackgroundWorld(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data?.name, 'My Meadow');
  assert.equal(parsed.data?.blocks.length, meadow.blocks.length);

  const badBg = parseBackgroundWorld('{"format":"not_uobg","blocks":[]}');
  assert.equal(badBg.ok, false);
});

test('Official Minecraft Wiki player scale (0.9375), Backdrop/Smoke serialization, and 4K/8K export dimensions', () => {
  // Official Minecraft Wiki PlayerRenderer world scale = 15/16 = 0.9375 (1.875 blocks rendered height)
  assert.equal(OFFICIAL_MC_PLAYER_WORLD_SCALE, 0.9375);

  // 4K & 8K UHD export dimensions match exact aspect ratios
  const uhd4k = getExportDimensionsForAspect('16:9', '4k');
  assert.equal(uhd4k.width, 3840);
  assert.equal(uhd4k.height, 2160);
  const uhd8k = getExportDimensionsForAspect('16:9', '8k');
  assert.equal(uhd8k.width, 7680);
  assert.equal(uhd8k.height, 4320);
  const shorts4k = getExportDimensionsForAspect('9:16', '4k');
  assert.equal(shorts4k.width, 2160);
  assert.equal(shorts4k.height, 3840);

  // Backdrop Image + Smoke + Color Grading survive standalone .uobg.json round-trip
  assert.ok(ATMOSPHERE_PRESETS.length >= 6);
  const world = {
    ...createEmptyBackgroundWorld('Sunset Scene'),
    backdropImage: {
      ...createDefaultBackdropImage(),
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      name: 'sunset.png',
      blur: 14,
      offsetX: -12,
      scale: 1.25,
      parallax: 0.6,
    },
    atmosphere: {
      ...createDefaultAtmosphere(),
      tintColor: '#FF8C32',
      tintOpacity: 0.35,
      smokeDensity: 0.55,
      smokeColor: '#FFD6A5',
    },
  };
  const parsed = parseBackgroundWorld(serializeBackgroundWorld(world));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data?.backdropImage?.blur, 14);
  assert.equal(parsed.data?.backdropImage?.offsetX, -12);
  assert.equal(parsed.data?.atmosphere?.smokeDensity, 0.55);
  assert.equal(parsed.data?.atmosphere?.tintColor, '#FF8C32');
});

test('Official 64x32 Minecraft HumanoidArmorLayer UV specs and inflate metrics match Mojang standards', () => {
  assert.deepEqual(ARMOR_UV_SPECS.helmet, { u: 0, v: 0, w: 8, h: 8, d: 8 });
  assert.deepEqual(ARMOR_UV_SPECS.chestBody, { u: 16, v: 16, w: 8, h: 12, d: 4 });
  assert.deepEqual(ARMOR_UV_SPECS.chestArm, { u: 40, v: 16, w: 4, h: 12, d: 4 });
  assert.deepEqual(ARMOR_UV_SPECS.leggingsLeg, { u: 0, v: 16, w: 4, h: 12, d: 4 });

  // Outer armor layer (helmet/chestplate/boots) inflates further than inner leggings layer
  assert.ok(getOfficialArmorInflate('helmet') > getOfficialArmorInflate('leggings'));
  assert.ok(getOfficialArmorInflate('chestplate') > getOfficialArmorInflate('leggings'));
  assert.equal(getArmorArmWidthPx('classic'), 4);
  assert.equal(getArmorArmWidthPx('slim'), 3);
});

test('Official Mojang Minecraft Mobs catalog includes 44 authentic mobs with official heights, HP, and Mojang entity PNGs', () => {
  assert.ok(MOB_CATALOG.length >= 44, `Expected >=44 official mobs, got ${MOB_CATALOG.length}`);
  const creeper = getMobCatalogDef('creeper');
  assert.equal(creeper.name, 'Creeper');
  assert.equal(creeper.heightBlocks, 1.7);
  assert.equal(creeper.maxHealth, 20);
  assert.ok(getMobOfficialTextureUrl(creeper.textureKey).includes('entity%2Fcreeper%2Fcreeper.png'));

  const enderman = getMobCatalogDef('enderman');
  assert.equal(enderman.heightBlocks, 2.9);
  assert.equal(enderman.maxHealth, 40);

  const warden = getMobCatalogDef('warden');
  assert.equal(warden.heightBlocks, 2.9);
  assert.equal(warden.maxHealth, 500);

  const ironGolem = getMobCatalogDef('iron_golem');
  assert.equal(ironGolem.heightBlocks, 2.7);
  assert.equal(ironGolem.maxHealth, 100);

  const ghast = getMobCatalogDef('ghast');
  assert.equal(ghast.heightBlocks, 4.0);

  // Every mob must point to an official Mojang entity texture URL and have >= 1 ModelPart box
  for (const mob of MOB_CATALOG) {
    assert.ok(
      getMobOfficialTextureUrl(mob.textureKey).includes('/api/mojang/texture?path=entity%2F'),
      `Mob ${mob.type} missing official Mojang entity texture`
    );
    assert.ok(mob.blueprint.parts.length > 0, `Mob ${mob.type} has no ModelPart boxes`);
    assert.ok(mob.heightBlocks > 0 && mob.maxHealth > 0);
  }

  const idle = getMobPoseDefaults('zombie', 'idle');
  const attack = getMobPoseDefaults('zombie', 'attack');
  assert.notDeepEqual(idle.rightArm, attack.rightArm);
});

test('Articulated elbow & knee limb UV splitting preserves pixel continuity and animates/mirrors cleanly', () => {
  const classicSpecs = getPlayerUVSpecs('classic');
  const { upper, lower } = splitMinecraftLimbBoxUV(classicSpecs.rightArm.inner, 6, 64, 64);
  assert.equal(upper.length, 48);
  assert.equal(lower.length, 48);

  // Every UV float must stay strictly inside [0, 1]
  for (let i = 0; i < 48; i++) {
    assert.ok(upper[i] >= 0 && upper[i] <= 1, `Upper UV out of bounds at ${i}: ${upper[i]}`);
    assert.ok(lower[i] >= 0 && lower[i] <= 1, `Lower UV out of bounds at ${i}: ${lower[i]}`);
  }

  // Front face (+Z, face index 4 -> offset 32): upper bottom V meets lower top V continuously!
  const upperFrontBottomV = upper[32 + 5];
  const lowerFrontTopV = lower[32 + 1];
  assert.ok(
    Math.abs(upperFrontBottomV - lowerFrontTopV) < 0.002,
    `Mid-limb seam mismatch: upperBottomV=${upperFrontBottomV}, lowerTopV=${lowerFrontTopV}`
  );

  // Also test 64x32 armor limb UV splitting
  const armorSplit = splitMinecraftLimbBoxUV(ARMOR_UV_SPECS.chestArm, 6, 64, 32);
  assert.equal(armorSplit.upper.length, 48);
  assert.equal(armorSplit.lower.length, 48);
  for (let i = 0; i < 48; i++) {
    assert.ok(armorSplit.upper[i] >= 0 && armorSplit.upper[i] <= 1);
    assert.ok(armorSplit.lower[i] >= 0 && armorSplit.lower[i] <= 1);
  }

  // Verify elbow/knee bend swaps cleanly on mirrorCharacterPose and interpolates in evaluateAnimationClip
  const pose = createDefaultPoseMap();
  pose.rightArm.bend = 75;
  pose.leftArm.bend = 20;
  pose.rightLeg.bend = 60;
  pose.leftLeg.bend = 10;
  const mirrored = mirrorCharacterPose(pose);
  assert.equal(mirrored.rightArm.bend, 20);
  assert.equal(mirrored.leftArm.bend, 75);
  assert.equal(mirrored.rightLeg.bend, 10);
  assert.equal(mirrored.leftLeg.bend, 60);

  const runningPose = BUILT_IN_POSES.find((p) => p.id === 'pose-running');
  assert.ok(runningPose, 'Running pose exists');
  assert.ok((runningPose.bones.rightArm.bend ?? 0) > 0, 'Running pose bends right elbow');
  assert.ok((runningPose.bones.leftLeg.bend ?? 0) > 0, 'Running pose bends left knee');
});

test('Destroy Stage 0..9 math, 8 colored 3D Beds, Bedwars Island template, and complete weapon/tool catalog', () => {
  assert.equal(destroyPercentToStage(0), -1);
  assert.equal(destroyPercentToStage(10), 0);
  assert.equal(destroyPercentToStage(70), 6);
  assert.equal(destroyPercentToStage(100), 9);

  assert.equal(destroyStageToPercent(-1), 0);
  assert.equal(destroyStageToPercent(0), 10);
  assert.equal(destroyStageToPercent(9), 100);

  assert.equal(BED_COLORS.length, 16);
  assert.equal(isBedAssetId('red_bed'), true);
  assert.equal(isBedAssetId('pink_bed'), true);
  assert.equal(isBedAssetId('obsidian'), false);

  const bedwars = createStarterBackdropTemplate('bedwars_island');
  assert.ok(bedwars.blocks.some((b) => b.blockId === 'red_bed'));
  assert.ok(bedwars.blocks.some((b) => (b.destroyStage ?? -1) >= 0));

  const starterSets = createDefaultSavedBackgroundSets();
  assert.ok(starterSets.length >= 6);
  assert.ok(starterSets.some((s) => s.id === 'bgset-builtin-bedwars_island'));

  // Verify complete weapon & tool coverage (all 6 tiers of shovels, hoes, swords, pickaxes, axes + shields/bows/beds)
  const ids = new Set(ASSET_CATALOG.map((a) => a.id));
  for (const requiredId of [
    'wooden_sword',
    'netherite_sword',
    'diamond_shovel',
    'netherite_hoe',
    'mace',
    'trident',
    'shield',
    'bow',
    'crossbow',
    'arrow',
    'flint_and_steel',
    'shears',
    'water_bucket',
    'lava_bucket',
    'red_bed',
    'blue_bed',
    'end_stone',
    'white_wool',
  ]) {
    assert.ok(ids.has(requiredId), `Missing official catalog asset: ${requiredId}`);
  }
});

test('Official Mojang 1.21.4 Base Pack provides genuine item, block, armor, destroy stage, and glint URLs', () => {
  const pack = createOfficialMojangBasePack();
  assert.equal(pack.id, 'builtin-mojang-java-1-21-4');
  assert.equal(pack.enabled, true);
  assert.ok(pack.itemTextures?.diamond_sword?.includes('/api/mojang/texture'));
  assert.ok(pack.itemTextures?.netherite_axe?.includes('/api/mojang/texture'));
  assert.ok(pack.blockTextures?.grass_block_top?.includes('/api/mojang/texture'));
  assert.ok(pack.blockTextures?.nether_portal?.includes('/api/mojang/texture'));
  assert.ok(pack.blockTextures?.tnt_side?.includes('/api/mojang/texture'));
  assert.ok(pack.blockTextures?.destroy_stage_9?.includes('/api/mojang/texture'));
  assert.ok(pack.armorTextures?.diamond_layer_1?.includes('/api/mojang/texture'));
  assert.ok(pack.armorTextures?.netherite_layer_2?.includes('/api/mojang/texture'));
  assert.ok(pack.armorTextures?.turtle_layer_1?.includes('/api/mojang/texture'));
  assert.ok(pack.glintItemTextureUrl?.includes('enchanted_glint'));
  assert.ok(ARMOR_TRIM_PATTERNS.length >= 9);
  assert.ok(ARMOR_TRIM_MATERIALS.length >= 8);
});

test('Interactive TNT Blast phases, 80+ categorized blocks, popular SMP presets, and Nether Portal lighting work accurately', () => {
  assert.equal(getTntBlastPhase(0), 'intact');
  assert.equal(getTntBlastPhase(22), 'fuse');
  assert.equal(getTntBlastPhase(45), 'swell');
  assert.equal(getTntBlastPhase(64), 'fireball');
  assert.equal(getTntBlastPhase(90), 'smoke');

  // 80+ blocks organized cleanly across all 7 categories
  assert.ok(BG_BLOCK_PALETTE.length >= 80, `Expected >= 80 blocks, got ${BG_BLOCK_PALETTE.length}`);
  assert.equal(BG_BLOCK_CATEGORIES.length, 7);
  for (const cat of BG_BLOCK_CATEGORIES) {
    assert.ok(
      BG_BLOCK_PALETTE.some((b) => b.category === cat),
      `Category ${cat} has no blocks`
    );
  }

  // Popular Minecraft YouTube thumbnail presets
  const lifesteal = createStarterBackdropTemplate('lifesteal_crater');
  assert.ok(lifesteal.blocks.length >= 40);
  const bvg = createStarterBackdropTemplate('boys_vs_girls_smp');
  assert.ok(bvg.blocks.some((b) => b.blockId === 'pink_wool'));
  assert.ok(bvg.blocks.some((b) => b.blockId === 'blue_wool'));
  const portal = createStarterBackdropTemplate('nether_portal');
  assert.equal(portal.netherPortalLit, true);
  assert.ok(portal.blocks.some((b) => b.blockId === 'nether_portal'));

  // Nether portal lighting survives .uobg.json serialization
  const world = {
    ...createEmptyBackgroundWorld('Portal World'),
    netherPortalLit: false,
    netherPortalGlow: 1.6,
    blocks: portal.blocks,
  };
  const parsed = parseBackgroundWorld(serializeBackgroundWorld(world));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data?.netherPortalLit, false);
  assert.equal(parsed.data?.netherPortalGlow, 1.6);
});

test('Official Mojang TNT particle sprites, swell curve, and GL_SRC_COLOR/GL_ONE glint config match Java Edition', () => {
  assert.equal(OFFICIAL_MOJANG_EXPLOSION_URLS.length, 16);
  assert.equal(OFFICIAL_MOJANG_BIG_SMOKE_URLS.length, 12);
  assert.equal(OFFICIAL_MOJANG_GENERIC_SMOKE_URLS.length, 8);
  assert.ok(OFFICIAL_MOJANG_EXPLOSION_URLS[0].includes('explosion_0.png'));
  assert.ok(OFFICIAL_MOJANG_EXPLOSION_URLS[15].includes('explosion_15.png'));
  assert.ok(OFFICIAL_MOJANG_BIG_SMOKE_URLS[11].includes('big_smoke_11.png'));
  assert.ok(OFFICIAL_MOJANG_GENERIC_SMOKE_URLS[7].includes('generic_7.png'));

  // Exact Mojang PrimedTntRenderer swell curve
  assert.deepEqual(computeVanillaTntScale(0), { xz: 1, y: 1 });
  assert.deepEqual(computeVanillaTntScale(30), { xz: 1, y: 1 });
  const peakSwell = computeVanillaTntScale(50);
  assert.ok(peakSwell.xz > 1.3 && peakSwell.xz < 1.35);
  assert.ok(peakSwell.y > 1.1 && peakSwell.y < 1.2);

  // Explosion sprite frames (0..15)
  assert.equal(getExplosionSpriteFrame(40, 0), -1);
  assert.equal(getExplosionSpriteFrame(50, 0), 0);
  assert.ok(getExplosionSpriteFrame(62, 0) >= 6 && getExplosionSpriteFrame(62, 0) <= 8);
  assert.equal(getExplosionSpriteFrame(90, 0), -1);

  // Smooth big_smoke (0..11) and fuse generic smoke (7 -> 0)
  assert.equal(getBigSmokeSpriteFrame(0, 0), 0);
  assert.ok(getBigSmokeSpriteFrame(0.99, 0.2) === 11);
  assert.equal(getFuseSmokeSpriteFrame(0), 7);
  assert.equal(getFuseSmokeSpriteFrame(0.99), 0);

  // Mojang GL_SRC_COLOR, GL_ONE single-sweep (non-honeycomb) glint config
  const entityGlint = computeVanillaGlintParams('entity');
  assert.ok(entityGlint.textureUrl.includes('enchanted_glint_entity.png'));
  assert.equal(entityGlint.blendSrc, THREE.SrcColorFactor);
  assert.equal(entityGlint.blendDst, THREE.OneFactor);
  assert.equal(entityGlint.sweepMode, 'single_sweep');
  assert.equal(entityGlint.crossingPasses, 1);
  assert.ok(entityGlint.coordScale <= 0.3, `Expected broad Mojang glint scale <= 0.3, got ${entityGlint.coordScale}`);

  // Verify expanded official Minecraft 1.21.4 item & block coverage
  const catalogIds = new Set(ASSET_CATALOG.map((a) => a.id));
  assert.ok(ASSET_CATALOG.length >= 210, `Expected >= 210 catalog assets, got ${ASSET_CATALOG.length}`);
  assert.ok(BG_BLOCK_PALETTE.length >= 180, `Expected >= 180 background palette blocks, got ${BG_BLOCK_PALETTE.length}`);
  for (const id of [
    'elytra',
    'recovery_compass',
    'trial_key',
    'music_disc_pigstep',
    'enchanting_table',
    'anvil',
    'trial_spawner',
    'vault',
    'observer',
    'sticky_piston',
    'command_block',
    'ochre_froglight',
    'copper_bulb',
    'heavy_core',
  ]) {
    assert.ok(catalogIds.has(id), `Missing newly added official asset: ${id}`);
  }
});

test('Smooth flexible limb bend geometry produces watertight continuous curved meshes and exact wrist frames', () => {
  const specs = getPlayerUVSpecs('classic');
  // Straight arm (0 deg) vs bent elbow (90 deg) vs bent knee (75 deg)
  const straightArm = buildSmoothBentLimbGeometry({
    widthPx: 4,
    heightPx: 12,
    depthPx: 4,
    inflatePx: 0,
    topOffsetPx: 2,
    bendDeg: 0,
    bendDirection: -1,
    uvSpec: specs.rightArm.inner,
    texWidth: 64,
    texHeight: 64,
  });
  const bentArm = buildSmoothBentLimbGeometry({
    widthPx: 4,
    heightPx: 12,
    depthPx: 4,
    inflatePx: 0,
    topOffsetPx: 2,
    bendDeg: 90,
    bendDirection: -1,
    uvSpec: specs.rightArm.inner,
    texWidth: 64,
    texHeight: 64,
  });
  const bentKneeArmor = buildSmoothBentLimbGeometry({
    widthPx: 4,
    heightPx: 12,
    depthPx: 4,
    inflatePx: 0.98,
    topOffsetPx: 0,
    bendDeg: 75,
    bendDirection: 1,
    uvSpec: ARMOR_UV_SPECS.bootsLeg,
    texWidth: 64,
    texHeight: 32,
    mirrorX: true,
  });

  // Bent limb must subdivide across multiple vertical bend rings (more vertices than straight box)
  assert.ok(
    bentArm.attributes.position.count > straightArm.attributes.position.count,
    'Bent limb should have multi-ring subdivision across the flexible bend zone'
  );
  assert.ok(bentKneeArmor.attributes.position.count > 40);

  // Zero NaN coordinates or normals on bent skin and bent armor
  for (const geo of [straightArm, bentArm, bentKneeArmor]) {
    const pos = geo.attributes.position.array;
    const norm = geo.attributes.normal.array;
    for (let i = 0; i < pos.length; i++) {
      assert.ok(Number.isFinite(pos[i]), 'Position contains NaN/Infinity');
      assert.ok(Number.isFinite(norm[i]), 'Normal contains NaN/Infinity');
    }
  }

  // Wrist endpoint frame: at 0 deg it's at (y=-10px, z=0, rotX=0); at 90 deg elbow it curves forward (+Z) with rotX=-PI/2
  const wrist0 = computeSmoothBentLimbEndFrame(12, 2, 0, -1);
  assert.ok(Math.abs(wrist0.endY - -10 / 16) < 1e-4);
  assert.ok(Math.abs(wrist0.endZ) < 1e-4);
  assert.equal(wrist0.rotX, 0);

  const wrist90 = computeSmoothBentLimbEndFrame(12, 2, 90, -1);
  assert.ok(wrist90.endZ > 0.25, `Expected 90 deg bent forearm to reach forward (+Z), got ${wrist90.endZ}`);
  assert.ok(Math.abs(wrist90.rotX + Math.PI / 2) < 1e-4);

  // Knee endpoint frame: bends backward (-Z) with positive rotX
  const ankle75 = computeSmoothBentLimbEndFrame(12, 0, 75, 1);
  assert.ok(ankle75.endZ < -0.2, `Expected 75 deg bent shin to reach backward (-Z), got ${ankle75.endZ}`);
  assert.ok(ankle75.rotX > 1.2);

  straightArm.dispose();
  bentArm.dispose();
  bentKneeArmor.dispose();
});

test('Official Mojang 1.21.4 armor trims register all 18 patterns, 11 materials, and exact palette remapping', () => {
  // 18 official patterns + 'none' = 19 entries; 11 official trim materials
  assert.equal(ARMOR_TRIM_PATTERNS.length, 19);
  assert.equal(ARMOR_TRIM_MATERIALS.length, 11);

  for (const pat of ARMOR_TRIM_PATTERNS) {
    if (pat.id !== 'none') {
      assert.ok(pat.iconUrl?.includes('_armor_trim_smithing_template.png'), `Missing icon for ${pat.id}`);
    }
  }
  for (const mat of ARMOR_TRIM_MATERIALS) {
    assert.ok(mat.iconUrl.includes('/api/mojang/texture'), `Missing material icon for ${mat.id}`);
  }

  // Darker palette rule matches official Minecraft Java Edition
  assert.equal(shouldUseDarkerTrimPalette('diamond', 'diamond'), true);
  assert.equal(shouldUseDarkerTrimPalette('golden', 'gold'), true);
  assert.equal(shouldUseDarkerTrimPalette('diamond', 'gold'), false);

  // Palette remapper maps exact grayscale stops to target material colors and preserves transparency
  const refPal = new Uint8ClampedArray([
    255, 255, 255, 255, // stop 0 (lightest)
    128, 128, 128, 255, // stop 1 (mid)
    32, 32, 32, 255,    // stop 2 (dark)
  ]);
  const targetPal = new Uint8ClampedArray([
    252, 227, 107, 255, // gold light
    222, 177, 45, 255,  // gold main
    156, 109, 17, 255,  // gold dark
  ]);
  const mask = new Uint8ClampedArray([
    0, 0, 0, 0,         // transparent pixel -> must remain transparent
    255, 255, 255, 255, // stop 0 -> gold light
    128, 128, 128, 255, // stop 1 -> gold main
    32, 32, 32, 255,    // stop 2 -> gold dark
  ]);

  const out = remapTrimMaskWithPalette(mask, refPal, targetPal);
  assert.equal(out[3], 0);
  assert.deepEqual(Array.from(out.slice(4, 8)), [252, 227, 107, 255]);
  assert.deepEqual(Array.from(out.slice(8, 12)), [222, 177, 45, 255]);
  assert.deepEqual(Array.from(out.slice(12, 16)), [156, 109, 17, 255]);
});

test('Official Mob Behavior Engine drives Iron Golem cracks, Enderman jaw split + shake, Creeper swell + flash, Witch splash potion, and 67 official Mojang mobs', () => {
  // 1. Iron Golem exact official Minecraft crackiness thresholds (100% -> 75% -> 50% -> 25% HP)
  assert.equal(getIronGolemCrackStage(0), 'none');
  assert.equal(getIronGolemCrackStage(24), 'none');
  assert.equal(getIronGolemCrackStage(25), 'low');
  assert.equal(getIronGolemCrackStage(50), 'medium');
  assert.equal(getIronGolemCrackStage(85), 'high');

  const igHigh = evaluateMobBehaviorState('iron_golem', 85);
  assert.equal(igHigh.extraOverlayKey, 'iron_golem_crackiness_high');
  assert.equal(igHigh.extraOverlayOpacity, 1);

  // 2. Enderman screaming jaw split (up to 5.0px) + tremble offset + purple portal particles
  const emCalm = computeEndermanAggroMetrics(0);
  assert.equal(emCalm.jawLiftPx, 0);
  assert.equal(emCalm.isScreaming, false);

  const emRage = computeEndermanAggroMetrics(95, 1.25);
  assert.ok(emRage.jawLiftPx >= 4.5, `Expected Enderman jaw lift >= 4.5px, got ${emRage.jawLiftPx}`);
  assert.equal(emRage.isScreaming, true);
  assert.ok(emRage.particleCount >= 10);
  assert.ok(
    Math.abs(emRage.shakeOffset[0]) + Math.abs(emRage.shakeOffset[2]) > 0.001,
    'Expected non-zero trembling shake offset'
  );

  // 3. Creeper official pre-explosion swell + white detonation flash
  const crCalm = computeCreeperSwellMetrics(0);
  assert.equal(crCalm.xzScale, 1);
  assert.equal(crCalm.flashAlpha, 0);

  const crPeak = computeCreeperSwellMetrics(95, 0);
  assert.ok(crPeak.xzScale > 1.32, `Expected swollen Creeper xzScale > 1.32, got ${crPeak.xzScale}`);
  assert.ok(crPeak.flashAlpha > 0.5, `Expected bright white flash > 0.5, got ${crPeak.flashAlpha}`);
  assert.equal(crPeak.isFlashing, true);

  // 4. Witch potion brewing -> throwing official Splash Potion forward
  const wBrew = computeWitchPotionMetrics(35);
  assert.equal(wBrew.potionInHand, true);
  assert.equal(wBrew.thrownArcT, 0);
  assert.ok(wBrew.noseTiltDeg < -10);

  const wThrow = evaluateMobBehaviorState('witch', 92);
  assert.equal(wThrow.uncrossArms, true);
  assert.equal(wThrow.thrownOfficialItemKey, 'splash_potion');
  assert.ok(wThrow.thrownItemOffsetPx && wThrow.thrownItemOffsetPx[2] > 20);
  assert.equal(wThrow.particleStyle, 'witch_splash');

  // 5. All 67 official Mojang 1.21.4 mobs registered with valid textures, behavior configs, and 8 poses
  assert.ok(MOB_CATALOG.length >= 67, `Expected >= 67 official mobs, got ${MOB_CATALOG.length}`);
  for (const requiredMob of ['ender_dragon', 'creaking', 'ravager', 'hoglin', 'strider', 'panda', 'polar_bear', 'sniffer', 'camel', 'goat', 'pufferfish'] as const) {
    const def = getMobCatalogDef(requiredMob);
    assert.equal(def.type, requiredMob);
    assert.ok(getMobOfficialTextureUrl(def.textureKey).includes('/api/mojang/texture'));
  }

  // Selective behavior config: ordinary mobs must NOT show an unnecessary state progress bar
  for (const ordinaryMob of ['cow', 'pig', 'sheep', 'zombie', 'skeleton', 'horse', 'cat', 'villager'] as const) {
    assert.equal(getMobBehaviorConfig(ordinaryMob), null, `Ordinary mob ${ordinaryMob} should not have a special state bar`);
    assert.equal(hasMobSpecialBehavior(ordinaryMob), false);
    const ev = evaluateMobBehaviorState(ordinaryMob, 75);
    assert.equal(ev.particleStyle, 'none');
    assert.equal(ev.particleCount, 0);
  }

  // Special mobs with authentic Minecraft transformations/actions MUST have a valid 4-stage config
  for (const specialMob of ['iron_golem', 'enderman', 'creeper', 'witch', 'warden', 'wither', 'ender_dragon', 'ghast', 'shulker', 'creaking', 'breeze', 'blaze'] as const) {
    const cfg = getMobBehaviorConfig(specialMob);
    assert.ok(cfg !== null, `Special mob ${specialMob} should have a special behavior config`);
    assert.equal(cfg.stageLabels.length, 4);
    assert.equal(hasMobSpecialBehavior(specialMob), true);
  }

  for (const mob of MOB_CATALOG) {
    const cfg = getMobBehaviorConfig(mob.type);
    if (cfg) {
      assert.equal(cfg.stageLabels.length, 4);
    }
    const ev = evaluateMobBehaviorState(mob.type, 75);
    assert.equal(ev.progress, 75);
    assert.ok(ev.stageLabel.length > 0);
  }

  // Every official particle style & combat FX must map strictly to verified Mojang 1.21.4 particle PNG sprites
  for (const style of [
    'enderman_portal',
    'creeper_sparks',
    'witch_splash',
    'warden_sonic',
    'blaze_fire',
    'breeze_wind',
    'wither_smoke',
    'dragon_breath',
    'iron_damage',
    'hurt',
    'critical_hit',
    'death_smoke',
    'angry',
    'heart',
  ] as const) {
    const spec = getOfficialParticleSpriteSpec(style);
    assert.ok(spec !== null, `Missing official sprite spec for ${style}`);
    assert.ok(spec.textureKeys.length > 0);
    for (const key of spec.textureKeys) {
      assert.ok(
        key in OFFICIAL_PARTICLE_TEXTURE_FILES,
        `Particle sprite key "${key}" for style "${style}" is not registered in OFFICIAL_PARTICLE_TEXTURE_FILES`
      );
    }
  }

  // Verify new official pose presets (special, hurt, sit) differ cleanly from idle
  const igSpecial = getMobPoseDefaults('iron_golem', 'special');
  const igHurt = getMobPoseDefaults('iron_golem', 'hurt');
  const igSit = getMobPoseDefaults('iron_golem', 'sit');
  assert.notDeepEqual(igSpecial.rightArm, [0, 0, 0]);
  assert.notDeepEqual(igHurt.head, [0, 0, 0]);
  assert.notDeepEqual(igSit.rightLeg, [0, 0, 0]);
});

test('Official Minecraft Java Edition item hold transforms (Main Hand & Offhand) and official Torch UV geometry', () => {
  // 1. Official Shield sits flush along outer forearm facing outward on both hands
  const shield = getCatalogAssetById('shield')!;
  assert.equal(shield.defaultLocation, 'leftHand');
  const shieldLeft = getOfficialItemHoldTransform(shield, 'leftHand');
  const shieldRight = getOfficialItemHoldTransform(shield, 'rightHand');
  const shieldBack = getOfficialItemHoldTransform(shield, 'back');
  assert.ok(shieldLeft.position[0] > 0 && shieldLeft.rotation[1] === 90);
  assert.ok(shieldRight.position[0] < 0 && shieldRight.rotation[1] === -90);
  assert.equal(shieldBack.rotation[1], 180);

  // 2. Official Torch & Soul Torch hold upright forward + exact 2x10x2 Mojang template_torch.json UVs
  const torch = getCatalogAssetById('torch')!;
  const torchHold = getOfficialItemHoldTransform(torch, 'leftHand');
  assert.ok(torchHold.rotation[0] > 0 && torchHold.rotation[0] < 45);
  assert.equal(torchHold.rotation[1], 0);

  const torchGeo = buildOfficialTorchBoxGeometry();
  const uvAttr = torchGeo.getAttribute('uv');
  assert.equal(uvAttr.count, 24);
  for (let i = 0; i < uvAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    assert.ok(Number.isFinite(u) && Number.isFinite(v), `Non-finite torch UV at ${i}`);
    assert.ok(u >= 7 / 16 - 0.002 && u <= 9 / 16 + 0.002, `Torch U out of [7/16,9/16]: ${u}`);
    assert.ok(v >= -0.002 && v <= 10 / 16 + 0.002, `Torch V out of [0,10/16]: ${v}`);
  }
  torchGeo.dispose();

  // 3. Official Bow, Crossbow, Sword, Trident aim forward (+Z) cleanly
  const sword = getCatalogAssetById('diamond_sword')!;
  const swordHold = getOfficialItemHoldTransform(sword, 'rightHand');
  assert.ok(swordHold.rotation[0] > 0 && swordHold.rotation[0] <= 30);

  const bow = getCatalogAssetById('bow')!;
  const bowHold = getOfficialItemHoldTransform(bow, 'rightHand');
  assert.ok(bowHold.rotation[0] >= 125 && bowHold.rotation[0] <= 155);

  const crossbow = getCatalogAssetById('crossbow')!;
  const crossbowHold = getOfficialItemHoldTransform(crossbow, 'rightHand');
  assert.ok(crossbowHold.rotation[0] >= 125 && crossbowHold.rotation[0] <= 155);

  const trident = getCatalogAssetById('trident')!;
  const tridentHold = getOfficialItemHoldTransform(trident, 'rightHand');
  assert.ok(tridentHold.rotation[0] > 15 && tridentHold.rotation[0] <= 40);

  // 4. Official Generated flat items (Totem of Undying, Ender Pearl) face forward cleanly
  const totem = getCatalogAssetById('totem_of_undying')!;
  assert.equal(totem.defaultLocation, 'leftHand');
  const totemHold = getOfficialItemHoldTransform(totem, 'leftHand');
  assert.equal(totemHold.rotation[1], 0);
  assert.equal(totemHold.rotation[2], 0);
  assert.ok(totemHold.scale[0] >= 0.5 && totemHold.scale[0] <= 0.65);

  const pearl = getCatalogAssetById('ender_pearl')!;
  const pearlHold = getOfficialItemHoldTransform(pearl, 'rightHand');
  assert.equal(pearlHold.rotation[1], 0);
  assert.equal(pearlHold.rotation[2], 0);

  // 5. Official held block uses authentic 0.375 Minecraft scale
  const grass = getCatalogAssetById('grass_block')!;
  const grassHold = getOfficialItemHoldTransform(grass, 'rightHand');
  assert.equal(grassHold.scale[0], 0.375);

  // 6. Every catalog item's defaults match getOfficialItemHoldTransform(item, item.defaultLocation)
  for (const item of ASSET_CATALOG) {
    const expected = getOfficialItemHoldTransform(item, item.defaultLocation);
    assert.deepEqual(item.defaultPosition, expected.position, `Position mismatch on ${item.id}`);
    assert.deepEqual(item.defaultRotation, expected.rotation, `Rotation mismatch on ${item.id}`);
    assert.deepEqual(item.defaultScale, expected.scale, `Scale mismatch on ${item.id}`);
  }
});

test('Official Mojang 3D models (Heavy Core, Beacon, End Crystal, Beds, Blocks) & hand holds match Java Edition', () => {
  // 1. Official shapeTypes registered for special Mojang models
  assert.equal(getCatalogAssetById('heavy_core')?.shapeType, 'block_heavy_core');
  assert.equal(getCatalogAssetById('beacon')?.shapeType, 'block_beacon');
  assert.equal(getCatalogAssetById('end_crystal')?.shapeType, 'end_crystal');
  assert.equal(getCatalogAssetById('enchanting_table')?.shapeType, 'block_enchanting_table');
  assert.equal(getCatalogAssetById('anvil')?.shapeType, 'block_anvil');
  assert.equal(getCatalogAssetById('dragon_egg')?.shapeType, 'block_dragon_egg');

  // 2. Heavy Core exact 8x8x8 Mojang model UV geometry stays strictly inside [0,1]
  const hcGeo = buildMojangModelBoxGeometry(
    [4, 0, 4],
    [12, 8, 12],
    {
      east: [0, 8, 8, 16],
      west: [0, 8, 8, 16],
      up: [0, 0, 8, 8],
      down: [8, 0, 16, 8],
      south: [0, 8, 8, 16],
      north: [0, 8, 8, 16],
    },
    16,
    16
  );
  const hcUv = hcGeo.getAttribute('uv');
  assert.equal(hcUv.count, 24);
  for (let i = 0; i < hcUv.count; i++) {
    const u = hcUv.getX(i);
    const v = hcUv.getY(i);
    assert.ok(u >= -1e-4 && u <= 1 + 1e-4, `Heavy Core U out of range: ${u}`);
    assert.ok(v >= -1e-4 && v <= 1 + 1e-4, `Heavy Core V out of range: ${v}`);
  }
  hcGeo.dispose();

  // 3. Official Bed texture paths map directly to Mojang entity/bed/{color}.png
  for (const bed of BED_COLORS) {
    assert.equal(getOfficialBedTexturePath(bed.id), `entity/bed/${bed.id.replace('_bed', '')}.png`);
  }

  // 4. Official hand holds for Blaze Rod, Breeze Rod, Nether Star, End Crystal, Heavy Core, Lantern, Beds
  const blazeHold = getOfficialItemHoldTransform(getCatalogAssetById('blaze_rod')!, 'rightHand');
  assert.equal(blazeHold.scale[0], 0.85);
  const breezeHold = getOfficialItemHoldTransform(getCatalogAssetById('breeze_rod')!, 'rightHand');
  assert.equal(breezeHold.scale[0], 0.85);

  const netherStarHold = getOfficialItemHoldTransform(getCatalogAssetById('nether_star')!, 'leftHand');
  assert.equal(netherStarHold.scale[0], 0.55);
  assert.equal(netherStarHold.rotation[1], 0);

  const crystalHold = getOfficialItemHoldTransform(getCatalogAssetById('end_crystal')!, 'rightHand');
  assert.equal(crystalHold.scale[0], 0.46);

  const heavyCoreHold = getOfficialItemHoldTransform(getCatalogAssetById('heavy_core')!, 'rightHand');
  assert.equal(heavyCoreHold.scale[0], 0.5);
  assert.equal(heavyCoreHold.rotation[1], 45);

  const redBedHold = getOfficialItemHoldTransform(getCatalogAssetById('red_bed')!, 'rightHand');
  assert.equal(redBedHold.scale[0], 0.3);
});

test('Popular YouTuber Skins catalog & Multi-Character Duet/Trio/Squad/Crowd Scene Poses are complete and valid', () => {
  // 1. Popular YouTubers include UltraOP, SenpaiSpider, PSD1, Technoblade, etc.
  assert.ok(POPULAR_YOUTUBER_SKINS.length >= 15);
  const ytNames = new Set(POPULAR_YOUTUBER_SKINS.map((y) => y.username));
  for (const name of ['UltraOP', 'SenpaiSpider', 'PSD1', 'GamerFleet', 'Technoblade', 'ClownPierce']) {
    assert.ok(ytNames.has(name), `Missing popular YouTuber skin: ${name}`);
  }

  // 2. All 9 Multi-Character Scene Poses cover Duet, Trio, Squad, and Crowd formations
  assert.ok(MULTI_CHARACTER_POSES.length >= 9);
  const duet = MULTI_CHARACTER_POSES.filter((p) => p.category === 'Duet');
  const trio = MULTI_CHARACTER_POSES.filter((p) => p.category === 'Trio');
  const crowd = MULTI_CHARACTER_POSES.filter((p) => p.category === 'Squad' || p.category === 'Crowd');
  assert.ok(duet.length >= 4);
  assert.ok(trio.length >= 2);
  assert.ok(crowd.length >= 3);

  // Iconic Katappa-Bahubali Backstab (2 chars) & Two Main Heroes + Soldier Army (8 chars)
  const katappa = MULTI_CHARACTER_POSES.find((p) => p.id === 'duet-katappa-backstab');
  assert.ok(katappa && katappa.members.length === 2);

  const army = MULTI_CHARACTER_POSES.find((p) => p.id === 'crowd-heroes-army');
  assert.ok(army && army.members.length === 8);

  // Every pose member's weapons & skins must reference valid catalog IDs
  const validYtIds = new Set(POPULAR_YOUTUBER_SKINS.map((y) => `builtin-yt-${y.username.toLowerCase()}`));
  const validBuiltinSkinIds = new Set([
    ...validYtIds,
    'builtin-skin-steve',
    'builtin-skin-alex',
    'builtin-skin-royalty',
    'builtin-skin-end-scout',
    'builtin-skin-explorer',
  ]);
  for (const pose of MULTI_CHARACTER_POSES) {
    for (const member of pose.members) {
      if (member.suggestedSkinId) {
        assert.ok(
          validBuiltinSkinIds.has(member.suggestedSkinId),
          `Invalid skin ID "${member.suggestedSkinId}" in pose "${pose.id}"`
        );
      }
      if (member.rightHandAssetId) {
        assert.ok(
          getCatalogAssetById(member.rightHandAssetId),
          `Invalid rightHandAssetId "${member.rightHandAssetId}" in pose "${pose.id}"`
        );
      }
      if (member.leftHandAssetId) {
        assert.ok(
          getCatalogAssetById(member.leftHandAssetId),
          `Invalid leftHandAssetId "${member.leftHandAssetId}" in pose "${pose.id}"`
        );
      }
    }
  }
});

test('Complete 82-mob official 1.21.4 roster fixes Zombie/Husk left limbs and enforces strict UV bounds across all 684 boxes', () => {
  assert.ok(MOB_CATALOG.length >= 82, `Expected >=82 official mobs, got ${MOB_CATALOG.length}`);

  // Zombie and Husk 64x64 Mojang textures leave v=32..63 transparent; leftLeg/leftArm MUST reuse (0,16) & (40,16)!
  for (const mobId of ['zombie', 'husk'] as const) {
    const def = getMobCatalogDef(mobId);
    const leftLeg = def.blueprint.parts.find((p) => p.bone === 'leftLeg');
    const leftArm = def.blueprint.parts.find((p) => p.bone === 'leftArm');
    assert.ok(leftLeg, `${mobId} must define leftLeg`);
    assert.ok(leftArm, `${mobId} must define leftArm`);
    assert.equal(leftLeg.uv.u, 0, `${mobId} leftLeg must use u=0`);
    assert.equal(leftLeg.uv.v, 16, `${mobId} leftLeg must use v=16 (opaque Mojang region, never empty v=48)`);
    assert.equal(leftArm.uv.u, 40, `${mobId} leftArm must use u=40`);
    assert.equal(leftArm.uv.v, 16, `${mobId} leftArm must use v=16 (opaque Mojang region, never empty v=48)`);
  }

  // All 15 newly added official Mojang 1.21.4 mobs must exist in MOB_CATALOG
  const types = new Set(MOB_CATALOG.map((m) => m.type));
  for (const requiredMob of [
    'zombie_villager',
    'vex',
    'zoglin',
    'illusioner',
    'armadillo',
    'ocelot',
    'donkey',
    'mule',
    'skeleton_horse',
    'zombie_horse',
    'trader_llama',
    'cod',
    'salmon',
    'tropical_fish',
    'tadpole',
  ] as const) {
    assert.ok(types.has(requiredMob), `Missing official 1.21.4 mob: ${requiredMob}`);
  }

  // Every ModelPart UV box across all 82 mobs must fit strictly within its texture bounds
  for (const mob of MOB_CATALOG) {
    for (let i = 0; i < mob.blueprint.parts.length; i++) {
      const part = mob.blueprint.parts[i];
      const isOv = part.layer === 'overlay';
      const tw = isOv ? (mob.overlayTexW ?? mob.texW) : mob.texW;
      const th = isOv ? (mob.overlayTexH ?? mob.texH) : mob.texH;
      const { u, v, w, h, d } = part.uv;
      assert.ok(
        u >= 0 && v >= 0 && u + 2 * (w + d) <= tw && v + d + h <= th,
        `OOB UV on ${mob.type} part#${i} (${part.bone}): (${u},${v},${w},${h},${d}) exceeds ${tw}x${th}`
      );
    }
  }
});

test('Official 83-mob roster includes Giant (12b) and all 39 Minecraft 1.21.4 Baby Mobs with authentic Mojang proportions', () => {
  assert.ok(MOB_CATALOG.length >= 83, `Expected >=83 official adult mobs, got ${MOB_CATALOG.length}`);

  // Giant mob (official Java Edition 12-block tall zombie boss)
  const giant = getMobCatalogDef('giant');
  assert.equal(giant.name, 'Giant');
  assert.equal(giant.category, 'Boss');
  assert.equal(giant.heightBlocks, 12.0);
  assert.equal(giant.maxHealth, 100);
  const giantLeftLeg = giant.blueprint.parts.find((p) => p.bone === 'leftLeg');
  const giantLeftArm = giant.blueprint.parts.find((p) => p.bone === 'leftArm');
  assert.equal(giantLeftLeg?.uv.u, 0);
  assert.equal(giantLeftLeg?.uv.v, 16);
  assert.equal(giantLeftArm?.uv.u, 40);
  assert.equal(giantLeftArm?.uv.v, 16);

  // All 39 official Minecraft Java Edition 1.21.4 Baby Mobs registered
  assert.equal(OFFICIAL_BABY_MOB_TYPES.size, 39);
  for (const babyType of [
    'zombie',
    'husk',
    'drowned',
    'zombie_villager',
    'villager',
    'pig',
    'cow',
    'mooshroom',
    'sheep',
    'chicken',
    'wolf',
    'fox',
    'cat',
    'horse',
    'camel',
    'sniffer',
    'turtle',
    'armadillo',
    'goat',
    'hoglin',
    'panda',
    'squid',
    'glow_squid',
  ] as const) {
    assert.ok(OFFICIAL_BABY_MOB_TYPES.has(babyType), `Missing official Baby Mob: ${babyType}`);
  }

  // Authentic Mojang AgeableListModel proportions: 0.5x body + enlarged head
  const babyZombie = getOfficialBabyScaleProfile('zombie');
  assert.equal(babyZombie.canBeBaby, true);
  assert.equal(babyZombie.bodyScale, 0.5);
  assert.equal(babyZombie.headRelativeScale, 1.5);
  assert.ok(babyZombie.babyHeightBlocks < 1.1);

  const babyCow = getOfficialBabyScaleProfile('cow');
  assert.equal(babyCow.canBeBaby, true);
  assert.equal(babyCow.bodyScale, 0.5);
  assert.equal(babyCow.headRelativeScale, 1.6);

  const babyTurtle = getOfficialBabyScaleProfile('turtle');
  assert.equal(babyTurtle.canBeBaby, true);
  assert.ok(babyTurtle.bodyScale < 0.4, `Expected tiny turtle hatchling bodyScale < 0.4, got ${babyTurtle.bodyScale}`);

  // Baby Goat hides adult horns (hideInBaby: true)
  const goat = getMobCatalogDef('goat');
  const hiddenHornParts = goat.blueprint.parts.filter((p) => p.hideInBaby);
  assert.equal(hiddenHornParts.length, 2, 'Expected Goat to hide its 2 adult horns in Baby form');
});

test('Official 1.21.11 Spears, Copper Tools, 3D Guns with Sparks FX, Wearable Heads, and snug Fire/Wind Charge grips', () => {
  const basePack = createOfficialMojangBasePack();
  const itemTex = basePack.itemTextures ?? {};

  // 1. All 7 official 1.21.11 Spears + in-hand textures
  const tiers = ['wooden', 'stone', 'copper', 'iron', 'golden', 'diamond', 'netherite'] as const;
  for (const tier of tiers) {
    const spear = getCatalogAssetById(`${tier}_spear`);
    assert.ok(spear, `Missing ${tier}_spear in ASSET_CATALOG`);
    assert.equal(spear.shapeType, 'spear');
    assert.equal(spear.inHandItemTextureKey, `${tier}_spear_in_hand`);
    assert.ok(itemTex[`${tier}_spear`], `Missing official item texture for ${tier}_spear`);
    assert.ok(
      itemTex[`${tier}_spear_in_hand`],
      `Missing official in-hand texture for ${tier}_spear_in_hand`
    );
  }

  // 2. All 5 official Copper Weapons & Tools
  for (const id of ['copper_sword', 'copper_axe', 'copper_pickaxe', 'copper_shovel', 'copper_hoe']) {
    const def = getCatalogAssetById(id);
    assert.ok(def, `Missing official Copper asset: ${id}`);
    assert.ok(itemTex[id], `Missing official Copper texture: ${id}`);
  }

  // 3. Dedicated Guns tab with 16 sculpted pro tactical 3D firearms + Muzzle Flash & Sparks FX
  const guns = ASSET_CATALOG.filter((a) => a.category === 'guns');
  assert.equal(guns.length, 16);
  assert.equal(GUN_CATALOG_SPECS.length, 16);
  const pulseBlaster = getCatalogAssetById('gun_pulse_spark');
  assert.ok(pulseBlaster);
  assert.equal(pulseBlaster.defaultMuzzleFlash, true);
  const pulseMesh = build3DVoxelGunMesh('gun_pulse_spark', { muzzleFlash: true });
  assert.ok(
    pulseMesh.children.length >= 10,
    `Expected multi-part 3D gun + sparks group, got ${pulseMesh.children.length}`
  );
  const fxGroup = pulseMesh.children.find((c) => c.name === 'gun_muzzle_fx');
  assert.ok(fxGroup && fxGroup.children.length >= 10, 'Expected radial spark bursts in muzzle FX group');

  // 4. Wearable Mob Heads + Carved Pumpkin + Any Block centered cleanly over Steve's head (y = -0.25)
  for (const headId of [
    'dragon_head',
    'creeper_head',
    'skeleton_skull',
    'wither_skeleton_skull',
    'zombie_head',
    'piglin_head',
    'carved_pumpkin',
    'jack_o_lantern',
  ]) {
    const def = getCatalogAssetById(headId);
    assert.ok(def, `Missing wearable head asset: ${headId}`);
    assert.equal(def.defaultLocation, 'head');
    const hold = getOfficialItemHoldTransform(def, 'head');
    assert.equal(hold.position[1], -0.25, `${headId} must center at y=-0.25 relative to headAnchor`);
  }
  const glassBlock = getCatalogAssetById('glass')!;
  const glassOnHead = getOfficialItemHoldTransform(glassBlock, 'head');
  assert.equal(glassOnHead.position[1], -0.25);
  assert.equal(glassOnHead.scale[0], 0.62);

  // 5. Fire Charge & Wind Charge sit snugly IN Steve's fist (not floating below the wrist)
  for (const orbId of ['fire_charge', 'wind_charge', 'snowball']) {
    const orb = getCatalogAssetById(orbId)!;
    const holdR = getOfficialItemHoldTransform(orb, 'rightHand');
    const holdL = getOfficialItemHoldTransform(orb, 'leftHand');
    assert.ok(holdR.position[1] >= 0.03, `${orbId} should sit up in fist, got y=${holdR.position[1]}`);
    assert.ok(holdR.position[2] <= 0.1, `${orbId} should stay close to fist, got z=${holdR.position[2]}`);
    assert.equal(holdR.rotation[1], -holdL.rotation[1], `${orbId} should mirror yaw cleanly between hands`);
  }
});

test('Fixed Spear grip in both hands, extra combat weapons, 16 pro firearms, categorized blocks/flowers/16 wools, and 1:1 Bed crack UVs', () => {
  // 1. Spear grip sits snugly inside Steve's fist with forward-upward thrust and mirrored Left/Right hand offsets
  const diamondSpear = getCatalogAssetById('diamond_spear')!;
  const spearR = getOfficialItemHoldTransform(diamondSpear, 'rightHand');
  const spearL = getOfficialItemHoldTransform(diamondSpear, 'leftHand');
  assert.equal(spearR.rotation[0], 20);
  assert.equal(spearL.rotation[0], 20);
  assert.ok(spearR.position[1] >= 0.04, `Spear must sit inside palm, got y=${spearR.position[1]}`);
  assert.equal(spearR.position[0], -spearL.position[0], 'Spear X offset must mirror cleanly for left vs right hand');
  assert.equal(spearR.rotation[1], -spearL.rotation[1], 'Spear Y angle must mirror cleanly for left vs right hand');

  // 2. New official combat weapons (Drawn Bow, Loaded Crossbow, Firework Crossbow)
  for (const wId of ['bow_drawn', 'crossbow_loaded', 'crossbow_firework']) {
    const def = getCatalogAssetById(wId);
    assert.ok(def, `Missing combat weapon ${wId}`);
    assert.equal(def.category, 'weapons');
  }

  // 3. Pro sculpted firearms span all 6 categories (Pistols, SMGs, Rifles, Shotguns, Snipers, Heavy)
  for (const cat of ['Pistols', 'SMGs', 'Rifles', 'Shotguns', 'Snipers', 'Heavy']) {
    assert.ok(
      GUN_CATALOG_SPECS.some((g) => g.subCategory === cat),
      `Missing firearm category: ${cat}`
    );
  }
  for (const gunId of ['gun_deagle', 'gun_mp40', 'gun_ak47', 'gun_m4a1', 'gun_scar', 'gun_kar98k', 'gun_sniper', 'gun_m249', 'gun_rpg']) {
    const mesh = build3DVoxelGunMesh(gunId, { muzzleFlash: false });
    assert.ok(mesh.children.length >= 10, `Expected detailed multi-part firearm for ${gunId}, got ${mesh.children.length}`);
  }

  // 4. Categorized Blocks tab includes Wood, Ores, all 16 Wools, Flowers (block_cross), and 12+ Beds
  const blockCategories = [
    'Wood',
    'Ores',
    'Wool',
    'Flowers',
    'Stone & Nature',
    'Utility & Redstone',
    'Nether & End',
    'Lighting & Glass',
    'Mob Heads',
    'Beds',
  ];
  for (const cat of blockCategories) {
    assert.ok(
      ASSET_CATALOG.some((a) => a.category === 'blocks' && a.subCategory === cat),
      `Missing block category in ASSET_CATALOG: ${cat}`
    );
  }
  const woolColors = [
    'white_wool', 'orange_wool', 'magenta_wool', 'light_blue_wool',
    'yellow_wool', 'lime_wool', 'pink_wool', 'gray_wool',
    'light_gray_wool', 'cyan_wool', 'purple_wool', 'blue_wool',
    'brown_wool', 'green_wool', 'red_wool', 'black_wool',
  ];
  for (const w of woolColors) {
    const def = getCatalogAssetById(w);
    assert.ok(def && def.subCategory === 'Wool', `Missing wool color ${w}`);
  }
  for (const flowerId of ['poppy', 'dandelion', 'blue_orchid', 'torchflower', 'wither_rose']) {
    const f = getCatalogAssetById(flowerId);
    assert.ok(f && f.shapeType === 'block_cross' && f.subCategory === 'Flowers', `Invalid flower ${flowerId}`);
  }

  // 5. Pixel-accurate 1:1 square destroy-stage UV scaling on 1 x 0.375 x 2 Bed geometry
  const bedCrackGeo = scaleBoxCrackUVs(new THREE.BoxGeometry(1, 0.375, 2), 1, 6 / 16, 2);
  const uv = bedCrackGeo.getAttribute('uv');
  // Face 0 (+X side): U in [0..2], V in [0..0.375]
  let sideMaxU = 0;
  let sideMaxV = 0;
  for (let i = 0; i < 4; i++) {
    sideMaxU = Math.max(sideMaxU, uv.getX(i));
    sideMaxV = Math.max(sideMaxV, uv.getY(i));
  }
  assert.ok(Math.abs(sideMaxU - 2) < 1e-6, `Expected Bed side U max = 2, got ${sideMaxU}`);
  assert.ok(Math.abs(sideMaxV - 0.375) < 1e-6, `Expected Bed side V max = 0.375, got ${sideMaxV}`);
  // Face 2 (+Y top): U in [0..1], V in [0..2]
  let topMaxU = 0;
  let topMaxV = 0;
  for (let i = 8; i < 12; i++) {
    topMaxU = Math.max(topMaxU, uv.getX(i));
    topMaxV = Math.max(topMaxV, uv.getY(i));
  }
  assert.ok(Math.abs(topMaxU - 1) < 1e-6, `Expected Bed top U max = 1, got ${topMaxU}`);
  assert.ok(Math.abs(topMaxV - 2) < 1e-6, `Expected Bed top V max = 2, got ${topMaxV}`);
  bedCrackGeo.dispose();
});

test('Camera 21:9 aspect, free-mouse background block transforms/UIDs, Viral SMP background presets, and SMP Thumbnail poses/scenes', () => {
  // 1. 21:9 ultra-wide cinematic aspect dimensions
  const w21_1080 = getExportDimensionsForAspect('21:9', '1080p');
  const w21_4k = getExportDimensionsForAspect('21:9', '4k');
  assert.equal(w21_1080.width, 2560);
  assert.equal(w21_1080.height, 1080);
  assert.equal(w21_4k.width, 5120);
  assert.equal(w21_4k.height, 2160);

  // 2. Free-mouse 'select' tool mode must not mutate blocks, and individual blocks keep UIDs + rotation + scale across JSON round-trip
  const initialBlocks = ensureBgBlockUids([
    { x: 1.5, y: 0, z: -2.25, blockId: 'obsidian', rotation: [0, 35, 10], scale: [1.2, 1.5, 1.2] },
    { x: -1, y: 0, z: 0, blockId: 'red_bed', rotation: [0, 90, 0], scale: [1, 1, 1] },
  ]);
  assert.equal(initialBlocks.length, 2);
  assert.ok(initialBlocks[0].uid && initialBlocks[1].uid && initialBlocks[0].uid !== initialBlocks[1].uid);

  const unchanged = applyBrushToBlocks(initialBlocks, 0, 0, 0, 'stone', 1, 'select');
  assert.equal(unchanged, initialBlocks);

  const world = {
    ...createEmptyBackgroundWorld('Rotated Blocks Test'),
    blocks: initialBlocks,
  };
  const parsed = parseBackgroundWorld(serializeBackgroundWorld(world));
  assert.equal(parsed.ok, true);
  assert.ok(parsed.data);
  assert.equal(parsed.data.blocks[0].x, 1.5);
  assert.equal(parsed.data.blocks[0].z, -2.25);
  assert.deepEqual(parsed.data.blocks[0].rotation, [0, 35, 10]);
  assert.deepEqual(parsed.data.blocks[0].scale, [1.2, 1.5, 1.2]);
  assert.equal(parsed.data.blocks[0].uid, initialBlocks[0].uid);

  // 3. Stable UID resolution works for both explicit uid and coordinate fallback
  assert.equal(getBgBlockUid(initialBlocks[0], 0), initialBlocks[0].uid);
  assert.equal(getBgBlockUid({ x: 2, y: 1, z: -3, blockId: 'stone' }, 5), 'bgblk_2_1_-3_5');

  // 4. All 6 new Viral SMP Thumbnail Background Presets + grouped default sets
  for (const tplId of [
    'senpai_obsidian_trap',
    'psd1_mace_vault',
    'unstable_bridge_war',
    'king_obsidian_throne',
    'crystal_pvp_hole',
    'prison_pandora_cell',
  ] as const) {
    const tpl = createStarterBackdropTemplate(tplId);
    assert.ok(tpl.blocks.length >= 20, `Expected rich 3D blocks for ${tplId}, got ${tpl.blocks.length}`);
  }
  const defaultSets = createDefaultSavedBackgroundSets();
  assert.ok(defaultSets.length >= 18, `Expected >= 18 grouped default background sets, got ${defaultSets.length}`);
  assert.ok(defaultSets.some((s) => s.group === 'Viral SMP'));
  assert.ok(defaultSets.some((s) => s.group === 'PvP & Traps'));
  assert.ok(defaultSets.some((s) => s.group === 'Cinematic'));

  // 5. Viral SMP Thumbnail Solo Poses + Multi-Character SMP Scenes
  const smpSoloPoses = BUILT_IN_POSES.filter((p) => p.category === 'SMP Thumbnail');
  assert.ok(smpSoloPoses.length >= 6, `Expected >= 6 SMP Thumbnail solo poses, got ${smpSoloPoses.length}`);
  for (const sceneId of [
    'duet-senpai-trap-betrayal',
    'duet-psd1-mace-clutch',
    'trio-lifesteal-heart-exec',
    'trio-smp-king-guards',
    'crowd-unstable-1v4-bridge',
  ]) {
    const found = MULTI_CHARACTER_POSES.find((m) => m.id === sceneId);
    assert.ok(found && found.members.length >= 2, `Missing Viral SMP multi-character scene: ${sceneId}`);
  }
});

test('3D Minecraft Sky Worlds, 8 Reference-Inspired Thumbnail Bases, and 10 Multi-Character Thumbnail Scene Presets', () => {
  // 1. All 10 Sky World presets exist in both SKY_PRESET_CONFIGS and SKY_WORLD_PALETTES
  const expectedSkies = [
    'minecraft_day',
    'minecraft_forest',
    'minecraft_sunset',
    'minecraft_night',
    'minecraft_storm',
    'minecraft_ocean',
    'nether',
    'end',
    'studio_dark',
    'transparent',
  ] as const;
  for (const skyId of expectedSkies) {
    assert.ok(SKY_PRESET_CONFIGS[skyId], `Missing SKY_PRESET_CONFIGS entry: ${skyId}`);
    assert.ok(SKY_WORLD_PALETTES[skyId], `Missing SKY_WORLD_PALETTES entry: ${skyId}`);
  }

  // 2. Procedural 3D Minecraft Sky & World Horizon builder creates non-empty groups + fog for all 8 world skies and disposes cleanly
  for (const worldSky of [
    'minecraft_day',
    'minecraft_forest',
    'minecraft_sunset',
    'minecraft_night',
    'minecraft_storm',
    'minecraft_ocean',
    'nether',
    'end',
  ] as const) {
    const built = buildMinecraftSkyWorld(worldSky, {
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
    });
    assert.ok(built.group.children.length >= 2, `Expected sky dome + horizon meshes for ${worldSky}`);
    assert.ok(built.fog !== null, `Expected horizon-matched fog for ${worldSky}`);
    built.dispose();
  }
  const cleanStudio = buildMinecraftSkyWorld('studio_dark');
  assert.equal(cleanStudio.group.children.length, 0);
  assert.equal(cleanStudio.fog, null);

  // 3. All 8 new Reference-Inspired Thumbnail Background Bases build rich editable blocks & matched skies
  const refBases = [
    ['bedrock_sky_bridge', 'minecraft_day'],
    ['imposter_grass_clearing', 'minecraft_night'],
    ['highground_cliff_edge', 'minecraft_day'],
    ['stronghold_portal_room', 'studio_dark'],
    ['sunlit_forest_clearing', 'minecraft_forest'],
    ['castle_siege_courtyard', 'minecraft_storm'],
    ['secret_crimson_vault', 'studio_dark'],
    ['atlantis_ocean_ruins', 'minecraft_ocean'],
  ] as const;
  for (const [tplId, expectedSky] of refBases) {
    const tpl = createStarterBackdropTemplate(tplId);
    assert.equal(tpl.skyPreset, expectedSky, `Sky mismatch for ${tplId}`);
    assert.ok(tpl.blocks.length >= 40, `Expected rich 3D blocks for ${tplId}, got ${tpl.blocks.length}`);
    const uids = new Set(tpl.blocks.map((b) => b.uid));
    assert.equal(uids.size, tpl.blocks.length, `Duplicate UIDs in ${tplId}`);
  }

  // 4. .uobg.json round-trips sky environment flags cleanly
  const skyWorldJson = serializeBackgroundWorld({
    ...createEmptyBackgroundWorld('Atlantis Test'),
    skyPreset: 'minecraft_ocean',
    showClouds: false,
    showWorldHorizon: true,
    showSunRays: true,
  });
  const parsedSky = parseBackgroundWorld(skyWorldJson);
  assert.equal(parsedSky.ok, true);
  assert.equal(parsedSky.data?.skyPreset, 'minecraft_ocean');
  assert.equal(parsedSky.data?.showClouds, false);
  assert.equal(parsedSky.data?.showWorldHorizon, true);
  assert.equal(parsedSky.data?.showSunRays, true);

  // 5. All 10 new Multi-Character Thumbnail Scene Presets exist with valid weapons & member counts
  const refScenes: Array<[string, number]> = [
    ['duet-sky-elytra-dogfight', 2],
    ['trio-forest-disc-battle', 3],
    ['trio-nether-portal-heist', 3],
    ['squad-cliff-1v3-ambush', 4],
    ['squad-stronghold-spyglass', 4],
    ['squad-secret-vault-stealth', 4],
    ['squad-atlantis-trident-charge', 4],
    ['crowd-bedrock-bridge-chase', 5],
    ['crowd-imposter-mystery-circle', 6],
    ['crowd-two-armies-god-apple', 7],
  ];
  for (const [sceneId, minMembers] of refScenes) {
    const found = MULTI_CHARACTER_POSES.find((m) => m.id === sceneId);
    assert.ok(found, `Missing thumbnail multi-character scene: ${sceneId}`);
    assert.equal(found.members.length, minMembers, `Member count mismatch for ${sceneId}`);
    for (const member of found.members) {
      if (member.rightHandAssetId) {
        assert.ok(
          getCatalogAssetById(member.rightHandAssetId),
          `Invalid rightHandAssetId "${member.rightHandAssetId}" in ${sceneId}`
        );
      }
      if (member.leftHandAssetId) {
        assert.ok(
          getCatalogAssetById(member.leftHandAssetId),
          `Invalid leftHandAssetId "${member.leftHandAssetId}" in ${sceneId}`
        );
      }
    }
  }
});

test('Pose-aware holds, forward Axe/Hoe blades, 1v100 Army Crowd, Move All group math, Random Camera, and unobstructed stages', () => {
  // 1. Axe & Hoe catalog items register proper shapeTypes and preserve crisp handheld grip transforms
  for (const toolId of ['diamond_axe', 'netherite_axe', 'diamond_hoe', 'iron_hoe'] as const) {
    const def = getCatalogAssetById(toolId)!;
    assert.ok(def, `Missing catalog item ${toolId}`);
    assert.ok(def.shapeType === 'axe' || def.shapeType === 'hoe');
    const hold = computePoseAwareHoldTransform(def, 'rightHand', { rotation: [-60, 0, 0], bend: 20 });
    assert.equal(hold.rotation[1], 0);
    assert.ok(hold.scale[0] >= 0.8);
  }

  // 2. End Portal Frame exists in ASSET_CATALOG as an official block asset
  const epfDef = getCatalogAssetById('end_portal_frame')!;
  assert.ok(epfDef, 'end_portal_frame must exist in ASSET_CATALOG');
  assert.equal(epfDef.id, 'end_portal_frame');
  assert.equal(epfDef.category, 'blocks');

  // 3. computePoseAwareHoldTransform keeps raised-arm Shields upright & facing forward and Golden Apples upright!
  const shieldDef = getCatalogAssetById('shield')!;
  const shieldIdle = computePoseAwareHoldTransform(shieldDef, 'leftHand', {
    rotation: [0, 0, 0],
    bend: 0,
  });
  const shieldRaised = computePoseAwareHoldTransform(shieldDef, 'leftHand', {
    rotation: [-70, -15, 10],
    bend: 24,
  });
  assert.equal(shieldIdle.rotation[1], 90);
  assert.ok(shieldRaised.rotation[0] >= 70, `Raised shield must counter-pitch upright, got ${shieldRaised.rotation[0]}`);
  assert.ok(Math.abs(shieldRaised.rotation[1]) <= 40, `Raised shield must face forward toward enemy, got yaw ${shieldRaised.rotation[1]}`);

  const gappleDef = getCatalogAssetById('golden_apple')!;
  const gappleRaised = computePoseAwareHoldTransform(gappleDef, 'rightHand', {
    rotation: [-100, 0, 0],
    bend: 20,
  });
  assert.ok(gappleRaised.rotation[0] >= 90, `Raised Golden Apple must counter-pitch upright, got ${gappleRaised.rotation[0]}`);

  // 4. Move All Characters group centroid & rigid transformation math
  const centroid = computeCharacterGroupCentroid([
    { position: [-2, 0, 0], visible: true },
    { position: [2, 0, 4], visible: true },
  ]);
  assert.deepEqual(centroid, [0, 0, 2]);

  const transformed = computeTransformedCharacterGroup(
    [
      { id: 'c1', position: [-1, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      { id: 'c2', position: [1, 0, 0], rotation: [0, 180, 0], scale: [1, 1, 1] },
    ],
    [0, 0, 0],
    [3, 1.5, -2],
    90,
    1
  );
  // After +90deg Y rotation around (0,0,0): (-1,0,0) -> (0,0,1); then +(3,1.5,-2) -> (3, 1.5, -1)
  assert.ok(Math.abs(transformed[0].position[0] - 3) < 1e-3);
  assert.ok(Math.abs(transformed[0].position[1] - 1.5) < 1e-3);
  assert.ok(Math.abs(transformed[0].position[2] - -1) < 1e-3);
  assert.equal(transformed[0].rotation[1], 90);
  assert.equal(transformed[1].rotation[1], 270);

  // 5. Random Thumbnail Camera Angle scales cleanly for 1v100 crowds and avoids repeating previous index
  assert.ok(THUMBNAIL_CAMERA_ANGLES.length >= 12);
  assert.ok(SMOKE_COLOR_SWATCHES.length >= 8);
  const camSolo = generateRandomThumbnailCameraAngle({
    characterCount: 1,
    previousIndex: 0,
    randomValue: 0.01,
    jitterValue: 0.5,
  });
  assert.notEqual(camSolo.presetIndex, 0, 'Random camera angle should avoid repeating previous preset');
  const camArmy = generateRandomThumbnailCameraAngle({
    characterCount: 12,
    previousIndex: -1,
    randomValue: 0.25,
    jitterValue: 0.5,
  });
  const camOne = generateRandomThumbnailCameraAngle({
    characterCount: 1,
    previousIndex: -1,
    randomValue: 0.25,
    jitterValue: 0.5,
  });
  assert.ok(camArmy.distance > camOne.distance * 1.6, 'Army camera distance must auto-widen for large groups');

  // 6. Real UV-mapped 88-player Army Rally Crowd builds 88 distinct Minecraft Player rigs
  const army = buildBackgroundArmyCrowdGroup(88);
  assert.equal(army.soldierCount, 88);
  assert.equal(army.group.children.length, 88);
  army.dispose();

  // 7. All 8 new duel/squad/1v100 multi-character poses exist and are valid
  const newArmyPoses: Array<[string, number, number]> = [
    ['trio-1v2-boss-duel', 3, 0],
    ['trio-2v1-flank-clash', 3, 0],
    ['crowd-1v4-hero-surround', 5, 0],
    ['crowd-1v6-royal-siege', 7, 0],
    ['crowd-1v8-hunter-swarm', 9, 0],
    ['crowd-1v10-clan-frontline', 11, 0],
    ['crowd-army-rally-march', 12, 50],
    ['crowd-1v100-civilization-war', 12, 88],
  ];
  for (const [poseId, expectedChars, expectedArmy] of newArmyPoses) {
    const p = MULTI_CHARACTER_POSES.find((x) => x.id === poseId);
    assert.ok(p, `Missing new multi-character pose: ${poseId}`);
    assert.equal(p.members.length, expectedChars, `Wrong member count for ${poseId}`);
    assert.equal(p.recommendedArmyCrowdCount ?? 0, expectedArmy, `Wrong army crowd count for ${poseId}`);
  }

  // 8. Official Minecraft World Structure templates + unobstructed (0,0,0) spawn stage across ALL 29 sets!
  const allSets = createDefaultSavedBackgroundSets();
  assert.ok(allSets.length >= 29, `Expected >=29 default background sets, got ${allSets.length}`);
  for (const reqTpl of ['plains_village_square', 'desert_pyramid_temple', 'nether_fortress_bridge']) {
    assert.ok(
      allSets.some((s) => s.templateId === reqTpl),
      `Missing official Minecraft structure preset: ${reqTpl}`
    );
  }
  for (const bgSet of allSets) {
    const blockingOrigin = bgSet.data.blocks.find(
      (b) => b.x === 0 && b.z === 0 && (b.y === 0 || b.y === 1)
    );
    assert.equal(
      blockingOrigin,
      undefined,
      `Background set "${bgSet.name}" places a solid block (${blockingOrigin?.blockId} at y=${blockingOrigin?.y}) at (0,y,0) which buries spawned characters!`
    );
  }

  // 9. armyCrowdCount round-trips through .uobg.json serialize/parse
  const armyBgJson = serializeBackgroundWorld({
    ...createEmptyBackgroundWorld('1v100 Warfield'),
    armyCrowdCount: 88,
  });
  const parsedArmyBg = parseBackgroundWorld(armyBgJson);
  assert.equal(parsedArmyBg.ok, true);
  assert.equal(parsedArmyBg.data?.armyCrowdCount, 88);
});

test('Quaternion wrist leveling, pose style variations, Player vs Mobs poses, and additive scene offset', () => {
  const composeFinalCharQuat = (
    armRot: [number, number, number],
    armBend: number,
    localRot: [number, number, number]
  ) => {
    const qArm = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(armRot[0]),
        THREE.MathUtils.degToRad(armRot[1]),
        THREE.MathUtils.degToRad(armRot[2]),
        'XYZ'
      )
    );
    const qBend = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(THREE.MathUtils.degToRad(-armBend), 0, 0, 'XYZ')
    );
    const qLocal = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(localRot[0]),
        THREE.MathUtils.degToRad(localRot[1]),
        THREE.MathUtils.degToRad(localRot[2]),
        'XYZ'
      )
    );
    return qArm.multiply(qBend).multiply(qLocal);
  };

  // 1. Raised Shield stays 100% plumb vertical with iron-rimmed front plate facing forward (+Z)
  const shieldDef = getCatalogAssetById('shield')!;
  const shieldArm: [number, number, number] = [-62, -14, 14];
  const shieldHold = computePoseAwareHoldTransform(shieldDef, 'leftHand', {
    rotation: shieldArm,
    bend: 22,
  });
  const qShield = composeFinalCharQuat(shieldArm, 22, shieldHold.rotation);
  const shieldUp = new THREE.Vector3(0, 1, 0).applyQuaternion(qShield);
  const shieldFront = new THREE.Vector3(0, 0, 1).applyQuaternion(qShield);
  assert.ok(shieldUp.y > 0.995, `Raised shield must be strictly vertical, got up.y=${shieldUp.y}`);
  assert.ok(Math.abs(shieldUp.x) < 0.05 && Math.abs(shieldUp.z) < 0.05, 'Raised shield must have zero lean');
  assert.ok(shieldFront.z > 0.85, `Raised shield front must face forward (+Z), got z=${shieldFront.z}`);

  // 2. Raised Melee Swords & Axes thrust forward (+Z) instead of pointing backwards over the head
  for (const weaponId of ['diamond_sword', 'netherite_axe', 'diamond_spear'] as const) {
    const weaponDef = getCatalogAssetById(weaponId)!;
    const armRot: [number, number, number] = [-86, -10, 8];
    const hold = computePoseAwareHoldTransform(weaponDef, 'rightHand', {
      rotation: armRot,
      bend: 20,
    });
    const qWeapon = composeFinalCharQuat(armRot, 20, hold.rotation);
    // Sprite blade diagonal lies along (0, +1/sqrt2, +1/sqrt2)
    const bladeDir = new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2).applyQuaternion(qWeapon);
    assert.ok(
      bladeDir.z > 0.65 && bladeDir.y > 0.25,
      `${weaponId} on raised arm must point forward-up toward enemies, got (${bladeDir.x.toFixed(2)}, ${bladeDir.y.toFixed(2)}, ${bladeDir.z.toFixed(2)})`
    );
  }

  // 3. Raised 3D Firearm barrel aims level forward (+Z) instead of shooting into the sky
  const gunDef = getCatalogAssetById('gun_ak47')!;
  const gunArm: [number, number, number] = [-84, 6, -4];
  const gunHold = computePoseAwareHoldTransform(gunDef, 'rightHand', {
    rotation: gunArm,
    bend: 12,
  });
  const qGun = composeFinalCharQuat(gunArm, 12, gunHold.rotation);
  const barrelDir = new THREE.Vector3(0, 0, 1).applyQuaternion(qGun);
  assert.ok(barrelDir.z > 0.9, `Raised gun must aim forward, got z=${barrelDir.z}`);
  assert.ok(Math.abs(barrelDir.y) < 0.12, `Raised gun barrel must stay level, got y=${barrelDir.y}`);

  // 4. Raised Golden Apple stays upright with zero sideways tilt
  const appleDef = getCatalogAssetById('golden_apple')!;
  const appleArm: [number, number, number] = [-95, 10, -12];
  const appleHold = computePoseAwareHoldTransform(appleDef, 'rightHand', {
    rotation: appleArm,
    bend: 18,
  });
  const qApple = composeFinalCharQuat(appleArm, 18, appleHold.rotation);
  const appleUp = new THREE.Vector3(0, 1, 0).applyQuaternion(qApple);
  assert.ok(appleUp.y > 0.95, `Raised Golden Apple must stay upright, got up.y=${appleUp.y}`);

  // 5. All 4 style variations resolve cleanly for both Solo and Multi-Character poses
  assert.equal(POSE_VARIANT_OPTIONS.length, 4);
  const soloSample = BUILT_IN_POSES.find((p) => p.id !== 'idle') ?? BUILT_IN_POSES[0];
  const soloVariants = POSE_VARIANT_OPTIONS.map((_, idx) => resolveSoloPoseVariant(soloSample, idx));
  assert.notDeepEqual(soloVariants[0].bones.rightArm.rotation, soloVariants[1].bones.rightArm.rotation);
  assert.notDeepEqual(soloVariants[0].bones.rightArm.rotation, soloVariants[2].bones.rightArm.rotation);
  assert.notDeepEqual(soloVariants[1].bones.body.rotation, soloVariants[3].bones.body.rotation);

  const sceneSample = MULTI_CHARACTER_POSES.find((p) => p.id === 'trio-1v2-boss-duel')!;
  const sceneV0 = resolveScenePoseVariant(sceneSample, 0);
  const sceneV2 = resolveScenePoseVariant(sceneSample, 2);
  // Mirror variant flips member X positions cleanly
  assert.ok(Math.abs(sceneV0.members[1].position[0] + sceneV2.members[1].position[0]) < 1e-3);

  // 6. All 8 Player vs Mobs poses exist with valid MobTypes, valid weapons, and non-empty mobs
  const vsMobPoses = MULTI_CHARACTER_POSES.filter((p) => p.category === 'Vs Mobs');
  assert.ok(vsMobPoses.length >= 8, `Expected at least 8 Vs Mobs poses, got ${vsMobPoses.length}`);
  const validMobTypes = new Set(MOB_CATALOG.map((m) => m.type));
  for (const pose of vsMobPoses) {
    assert.ok(pose.mobs && pose.mobs.length >= 1, `Vs Mobs pose ${pose.id} must include mobs`);
    for (const mob of pose.mobs!) {
      assert.ok(validMobTypes.has(mob.mobType), `Invalid mobType "${mob.mobType}" in ${pose.id}`);
      if (mob.rightHandAssetId) {
        assert.ok(getCatalogAssetById(mob.rightHandAssetId), `Invalid mob rightHandAssetId "${mob.rightHandAssetId}" in ${pose.id}`);
      }
      if (mob.leftHandAssetId) {
        assert.ok(getCatalogAssetById(mob.leftHandAssetId), `Invalid mob leftHandAssetId "${mob.leftHandAssetId}" in ${pose.id}`);
      }
    }
    for (const member of pose.members) {
      if (member.rightHandAssetId) {
        assert.ok(getCatalogAssetById(member.rightHandAssetId), `Invalid member rightHandAssetId "${member.rightHandAssetId}" in ${pose.id}`);
      }
      if (member.leftHandAssetId) {
        assert.ok(getCatalogAssetById(member.leftHandAssetId), `Invalid member leftHandAssetId "${member.leftHandAssetId}" in ${pose.id}`);
      }
    }
  }

  // 7. Additive scene offset places incoming poses cleanly beside existing entities with zero overlap
  const emptyOffset = computeAdditiveSceneOffset([], [[0, 0, 0]]);
  assert.deepEqual(emptyOffset, [0, 0, 0]);
  const sideOffset = computeAdditiveSceneOffset(
    [[-1, 0, 0], [1.5, 0, 0]],
    [[-0.8, 0, 0], [0.8, 0, 0]],
    2.0
  );
  // maxExistingX = 1.5, minIncomingX = -0.8 -> shiftX = 1.5 - (-0.8) + 2.0 = 4.3
  assert.ok(Math.abs(sideOffset[0] - 4.3) < 1e-3, `Expected shiftX=4.3, got ${sideOffset[0]}`);
  assert.equal(sideOffset[1], 0);
});

test('Real Minecraft Player Army Crowd customization, Pure White Studio sky, and 1x1x1 Mojang voxel sky worlds', () => {
  // 1. Pure White Studio sky preset exists with #FFFFFF and zero fog
  assert.equal(SKY_PRESET_CONFIGS.studio_white.colorHex, '#FFFFFF');
  assert.equal(SKY_WORLD_PALETTES.studio_white.zenith, '#FFFFFF');
  const whiteWorld = buildMinecraftSkyWorld('studio_white');
  assert.equal(whiteWorld.fog, null);
  assert.equal(whiteWorld.group.children.length, 0);
  whiteWorld.dispose();

  // 2. All official Mojang voxel sky worlds build cleanly with 1x1x1 InstancedMesh blocks
  for (const preset of [
    'minecraft_day',
    'minecraft_sunset',
    'minecraft_storm',
    'nether',
    'end',
    'minecraft_ocean',
  ] as const) {
    const built = buildMinecraftSkyWorld(preset, {
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
    });
    assert.ok(built.fog !== null, `${preset} must configure atmospheric fog`);
    let instancedCount = 0;
    built.group.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) instancedCount++;
    });
    assert.ok(instancedCount >= 2, `${preset} should emit 1x1x1 voxel InstancedMesh layers, got ${instancedCount}`);
    built.dispose();
  }

  // 3. Real Minecraft Player Army Crowd supports No Armor vs Diamond Armor, Weapons, and Skin pools
  const countMeshes = (root: THREE.Object3D): number => {
    let n = 0;
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) n++;
    });
    return n;
  };
  const unarmoredMaceArmy = buildBackgroundArmyCrowdGroup(12, {
    armorStyle: 'none',
    weaponStyle: 'mace',
    skinStyle: 'random_players',
  });
  const diamondSwordArmy = buildBackgroundArmyCrowdGroup(12, {
    armorStyle: 'diamond',
    weaponStyle: 'sword_shield',
    skinStyle: 'smp_creators',
  });
  assert.equal(unarmoredMaceArmy.soldierCount, 12);
  assert.equal(unarmoredMaceArmy.group.children.length, 12);
  assert.equal(unarmoredMaceArmy.armorStyle, 'none');
  assert.equal(unarmoredMaceArmy.weaponStyle, 'mace');
  assert.equal(diamondSwordArmy.armorStyle, 'diamond');
  assert.equal(diamondSwordArmy.skinStyle, 'smp_creators');
  // Armored soldiers include helmet/chest/arms/leggings/boots overlay meshes on top of skin body
  assert.ok(
    countMeshes(diamondSwordArmy.group) > countMeshes(unarmoredMaceArmy.group),
    'Diamond-armored soldiers should contain armor overlay meshes on top of real player skins'
  );
  unarmoredMaceArmy.dispose();
  diamondSwordArmy.dispose();

  // 4. .uobg.json round-trips army customization & studio_white skyPreset
  const serialized = serializeBackgroundWorld({
    ...createEmptyBackgroundWorld('White Studio Army'),
    skyPreset: 'studio_white',
    armyCrowdCount: 25,
    armyArmorStyle: 'none',
    armyWeaponStyle: 'mace',
    armySkinStyle: 'smp_creators',
  });
  const parsed = parseBackgroundWorld(serialized);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data?.skyPreset, 'studio_white');
  assert.equal(parsed.data?.armyCrowdCount, 25);
  assert.equal(parsed.data?.armyArmorStyle, 'none');
  assert.equal(parsed.data?.armyWeaponStyle, 'mace');
  assert.equal(parsed.data?.armySkinStyle, 'smp_creators');
});

test('360° random surround & world scatter formations, Rich vs Poor SMP social tiers, enchanted gods, and SMP tool variety', () => {
  // 1. 360° Random Surround places players in ALL 4 quadrants around the world with clear hero center stage
  const surround = computeArmyCrowdPlacement(40, 'surround_random', 7);
  assert.equal(surround.length, 40);
  let qPP = 0, qPN = 0, qNP = 0, qNN = 0;
  for (const p of surround) {
    const r = Math.hypot(p.x, p.z);
    assert.ok(r >= 2.8, `Surround player must not block hero stage center (r=${r.toFixed(2)})`);
    if (p.x >= 0 && p.z >= 0) qPP++;
    else if (p.x >= 0 && p.z < 0) qPN++;
    else if (p.x < 0 && p.z >= 0) qNP++;
    else qNN++;
  }
  assert.ok(qPP >= 3 && qPN >= 3 && qNP >= 3 && qNN >= 3, `Expected 360° surround across all 4 quadrants, got ${qPP}/${qPN}/${qNP}/${qNN}`);

  // Different seed produces distinct random coordinates
  const surroundSeed2 = computeArmyCrowdPlacement(40, 'surround_random', 8);
  assert.notEqual(surround[0].x, surroundSeed2[0].x, 'Shuffling armySeed must generate fresh random placements');

  // World scatter produces multiple stances including sneak_crouch & walking_wander
  const scatter = computeArmyCrowdPlacement(36, 'scatter_world', 3);
  assert.equal(scatter.length, 36);
  const stanceSet = new Set(scatter.map((p) => p.stance));
  assert.ok(stanceSet.size >= 4, `Expected varied organic stances in scatter mode, got ${stanceSet.size}`);

  // 2. Rich vs Poor + SMP Variety yields all 4 wealth tiers (poor, middle, rich, enchanted_god) AND swords, axes, pickaxes, shields!
  let seed = 999111;
  const detRand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const wealthCounts = { poor: 0, middle: 0, rich: 0, enchanted_god: 0 };
  let hasPickaxe = false;
  let hasAxe = false;
  let hasSword = false;
  let hasShieldOnly = false;
  let hasEnchanted = false;
  let hasUnarmoredOrLeather = false;

  for (let i = 0; i < 60; i++) {
    const g = resolveSoldierSocialGear('rich_vs_poor', 'smp_variety', i, detRand);
    wealthCounts[g.wealthTier]++;
    if (g.enchantedArmor && g.rightEnchanted) hasEnchanted = true;
    if (!g.chestTier || g.chestTier === 'leather') hasUnarmoredOrLeather = true;
    if (g.rightAssetId?.includes('pickaxe')) hasPickaxe = true;
    if (g.rightAssetId?.includes('_axe')) hasAxe = true;
    if (g.rightAssetId?.includes('_sword')) hasSword = true;
    if (!g.rightAssetId && g.leftShield) hasShieldOnly = true;
    if (g.rightAssetId) {
      assert.ok(getCatalogAssetById(g.rightAssetId), `Invalid catalog rightAssetId "${g.rightAssetId}"`);
    }
    if (g.leftAssetId) {
      assert.ok(getCatalogAssetById(g.leftAssetId), `Invalid catalog leftAssetId "${g.leftAssetId}"`);
    }
  }
  assert.ok(wealthCounts.poor >= 8, `Expected poor players, got ${wealthCounts.poor}`);
  assert.ok(wealthCounts.middle >= 8, `Expected middle players, got ${wealthCounts.middle}`);
  assert.ok(wealthCounts.rich >= 5, `Expected rich players, got ${wealthCounts.rich}`);
  assert.ok(wealthCounts.enchanted_god >= 5, `Expected full enchanted gods, got ${wealthCounts.enchanted_god}`);
  assert.ok(hasPickaxe && hasAxe && hasSword && hasShieldOnly && hasEnchanted && hasUnarmoredOrLeather);

  // 3. buildBackgroundArmyCrowdGroup sets hasEnchanted & formation accurately and .uobg.json round-trips armyFormation/armySeed
  const builtSmp = buildBackgroundArmyCrowdGroup(30, {
    formation: 'surround_random',
    armorStyle: 'rich_vs_poor',
    weaponStyle: 'smp_variety',
    seed: 5,
  });
  assert.equal(builtSmp.formation, 'surround_random');
  assert.equal(builtSmp.soldierCount, 30);
  assert.equal(builtSmp.hasEnchanted, true);
  builtSmp.dispose();

  const json = serializeBackgroundWorld({
    ...createEmptyBackgroundWorld('SMP 360 Civilization'),
    armyCrowdCount: 35,
    armyFormation: 'surround_random',
    armyArmorStyle: 'rich_vs_poor',
    armyWeaponStyle: 'smp_variety',
    armySeed: 12,
  });
  const parsed = parseBackgroundWorld(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data?.armyFormation, 'surround_random');
  assert.equal(parsed.data?.armyArmorStyle, 'rich_vs_poor');
  assert.equal(parsed.data?.armyWeaponStyle, 'smp_variety');
  assert.equal(parsed.data?.armySeed, 12);
});

test('Full Original Ethereal city (33,070 shaped blocks), 8 curated pose spots, face-culled shape mesher, and shape-preserving schematic importer', async () => {
  // 1. Full un-chopped Ethereal city sits FIRST in default sets with all 8 pose spots, and Basic Sets at the back!
  assert.equal(ETHEREAL_LOCATION_DEFS.length, 1);
  assert.equal(ETHEREAL_POSE_SPOTS.length, 8);
  const allSets = createDefaultSavedBackgroundSets();
  assert.ok(allSets.length >= 30, `Expected >=30 default sets including Full Ethereal, got ${allSets.length}`);
  assert.equal(allSets[0].group, 'The Ethereal');
  assert.equal(allSets[0].templateId, 'ethereal_full_world');
  assert.ok(
    allSets[0].data.blocks.length >= 30000,
    `Expected full un-chopped Ethereal city (>=30000 visible blocks), got ${allSets[0].data.blocks.length}`
  );

  // Verify real architectural Minecraft shapes exist inside The Ethereal (stairs, slabs, panes, lanterns, fences/walls)
  const fullBlocks = decodeFullEtherealWorldBlocks();
  const shapeSet = new Set(fullBlocks.map((b) => b.shape ?? 'cube'));
  assert.ok(shapeSet.size >= 15, `Expected >=15 real Minecraft block shapes in Ethereal, got ${shapeSet.size}`);
  assert.ok(shapeSet.has('stair_n') || shapeSet.has('stair_s'), 'Expected real stairs in Ethereal');
  assert.ok(shapeSet.has('slab_b') && shapeSet.has('slab_t'), 'Expected top & bottom slabs in Ethereal');
  assert.ok(shapeSet.has('pane'), 'Expected glass panes / iron bars in Ethereal');
  assert.ok(shapeSet.has('lantern') || shapeSet.has('lantern_hang'), 'Expected lanterns in Ethereal');

  // Verify hero spawn floor support at (0, -1, 0) & clear hero stage at (0, 0..1, 0)
  const floorHit = fullBlocks.find((b) => b.x === 0 && b.y === -1 && b.z === 0);
  assert.ok(floorHit, 'Missing floor block under default hero (0,-1,0) in Full Ethereal');
  const heroBlocked = fullBlocks.find((b) => b.x === 0 && b.z === 0 && (b.y === 0 || b.y === 1));
  assert.equal(heroBlocked, undefined, 'Hero buried at default spawn in Full Ethereal');

  // Verify all 8 pose spots have valid camera & hero coordinates
  for (const sp of ETHEREAL_POSE_SPOTS) {
    assert.equal(sp.heroPos.length, 3);
    assert.equal(sp.cameraPos.length, 3);
    assert.equal(sp.cameraTarget.length, 3);
    assert.ok(sp.cameraFov >= 30 && sp.cameraFov <= 70);
  }

  const firstBasicIdx = allSets.findIndex((s) => s.group === 'Basic Sets');
  const lastViralIdx = allSets.map((s) => s.group).lastIndexOf('Viral SMP');
  assert.ok(
    firstBasicIdx > lastViralIdx && firstBasicIdx > 15,
    `Expected Basic Sets tucked at the back after Viral SMP/Cinematic (firstBasic=${firstBasicIdx}, lastViral=${lastViralIdx})`
  );

  // 2. True Minecraft face-culled shape mesher renders the full 33,070-block Ethereal city into batched BufferGeometry meshes
  const stubTex = new THREE.Texture();
  const meshed = buildBatchedMinecraftBlocksGroup(fullBlocks, {
    getBlockTexture: () => stubTex,
  });
  assert.ok(meshed.stats.drawCalls >= 10 && meshed.stats.drawCalls < 350, `Expected batched draw calls, got ${meshed.stats.drawCalls}`);
  assert.ok(meshed.stats.totalTriangles > 50000, `Expected rich shaped triangle geometry, got ${meshed.stats.totalTriangles}`);
  assert.ok(meshed.stats.shapedBlocks > 5000, `Expected >5k non-cube architectural shaped blocks, got ${meshed.stats.shapedBlocks}`);

  const worldGroup = buildBackgroundWorldGroup(fullBlocks, {
    getBlockTexture: () => stubTex,
  });
  let batchedVoxelMeshCount = 0;
  worldGroup.traverse((obj) => {
    if (obj.userData?.isBatchedVoxelMesh) batchedVoxelMeshCount++;
  });
  assert.ok(
    batchedVoxelMeshCount >= 10,
    `Expected buildBackgroundWorldGroup to route Ethereal through batched shape mesher (got ${batchedVoxelMeshCount})`
  );

  // 3. Block state parser preserves exact Minecraft shapes & orientations!
  assert.equal(normalizeMinecraftBlockName('minecraft:spruce_stairs[facing=north]'), 'spruce_planks');
  assert.equal(normalizeMinecraftBlockName('minecraft:waxed_oxidized_cut_copper'), 'oxidized_cut_copper');
  assert.equal(normalizeMinecraftBlockName('minecraft:white_stained_glass_pane[north=true]'), 'white_stained_glass');
  assert.equal(normalizeMinecraftBlockName('minecraft:air'), null);

  assert.deepEqual(parseMinecraftBlockState('minecraft:spruce_stairs[facing=north,half=bottom]'), {
    blockId: 'spruce_planks',
    shape: 'stair_n',
  });
  assert.deepEqual(parseMinecraftBlockState('minecraft:deepslate_brick_slab[type=top]'), {
    blockId: 'deepslate_bricks',
    shape: 'slab_t',
  });
  assert.deepEqual(parseMinecraftBlockState('minecraft:lantern[hanging=true]'), {
    blockId: 'lantern',
    shape: 'lantern_hang',
  });

  // Placement transform & ground-snap helpers rotate directional shapes cleanly
  const moved = transformBackgroundBlocks(
    [{ x: 2, y: 3, z: 0, blockId: 'spruce_planks', shape: 'stair_n' }],
    { dx: 1, dy: -2, dz: 4, rotateQuarterTurns: 1 }
  );
  assert.equal(moved[0].shape, 'stair_e');
  assert.equal(moved[0].y, 1);
  const snapped = groundSnapBackgroundBlocks([
    { x: 0, y: 5, z: 0, blockId: 'stone' },
    { x: 0, y: 7, z: 0, blockId: 'lantern', shape: 'lantern' },
  ]);
  assert.equal(snapped[0].y, -1);
  assert.equal(snapped[1].y, 1);

  // 4. Construct a genuine gzipped Sponge .schem NBT binary with shaped blocks (stairs + hanging lantern) and verify!
  const chunks: Buffer[] = [];
  const writeByte = (v: number) => chunks.push(Buffer.from([v & 0xff]));
  const writeShort = (v: number) => {
    const b = Buffer.alloc(2);
    b.writeInt16BE(v, 0);
    chunks.push(b);
  };
  const writeInt = (v: number) => {
    const b = Buffer.alloc(4);
    b.writeInt32BE(v, 0);
    chunks.push(b);
  };
  const writeStr = (s: string) => {
    const sb = Buffer.from(s, 'utf8');
    writeShort(sb.length);
    chunks.push(sb);
  };
  writeByte(10);
  writeStr('Schematic');
  writeByte(2); writeStr('Width'); writeShort(3);
  writeByte(2); writeStr('Height'); writeShort(3);
  writeByte(2); writeStr('Length'); writeShort(3);
  writeByte(10); writeStr('Palette');
  writeByte(3); writeStr('minecraft:air'); writeInt(0);
  writeByte(3); writeStr('minecraft:deepslate_tiles'); writeInt(1);
  writeByte(3); writeStr('minecraft:lantern[hanging=true]'); writeInt(2);
  writeByte(3); writeStr('minecraft:oak_stairs[facing=north,half=bottom]'); writeInt(3);
  writeByte(0);
  const blockData = new Uint8Array(27).fill(1);
  blockData[2 * 9 + 1 * 3 + 1] = 2; // top center hanging lantern
  blockData[2 * 9 + 0 * 3 + 1] = 3; // top front oak stair
  writeByte(7); writeStr('BlockData'); writeInt(blockData.length);
  chunks.push(Buffer.from(blockData));
  writeByte(0);

  const gzippedSchem = gzipSync(Buffer.concat(chunks));
  const imp = await parseMinecraftSchematicBuffer(gzippedSchem, 'My_Eternal_Tower.schem');
  assert.equal(imp.ok, true, imp.error);
  assert.equal(imp.format, 'schem');
  assert.equal(imp.name, 'My Eternal Tower');
  assert.ok((imp.visibleBlocks ?? 0) > 0 && (imp.visibleBlocks ?? 0) <= 27);
  assert.ok(imp.worldData?.blocks.some((b) => b.blockId === 'deepslate_tiles'));
  assert.ok(imp.worldData?.blocks.some((b) => b.shape === 'lantern_hang'), 'Expected hanging lantern shape preserved');
  assert.ok(imp.worldData?.blocks.some((b) => b.shape === 'stair_n'), 'Expected stair_n shape preserved');
});

test('Live Camera Director math (physical move, in-place rotation, subject-centered framing) & authentic official Mojang block skins', () => {
  // 1. Spherical <-> Cartesian round-trip supports full Ethereal city distance up to 115 blocks
  const tgt: [number, number, number] = [-23.5, 1.1, 18.5];
  const pos = computePositionFromSpherical(tgt, 38, 16, 48);
  const back = computeSphericalFromPose(pos, tgt);
  assert.ok(Math.abs(back.yaw - 38) < 0.25, `Expected yaw ~38, got ${back.yaw}`);
  assert.ok(Math.abs(back.pitch - 16) < 0.25, `Expected pitch ~16, got ${back.pitch}`);
  assert.ok(Math.abs(back.distance - 48) < 0.1, `Expected distance ~48, got ${back.distance}`);

  // 2. Physical camera movement translates BOTH camera & look-target along local axes preserving look distance
  const moved = computePhysicalCameraMove([0, 2, 10], [0, 2, 0], 2.5, 1.5, 3.0);
  assert.ok(Math.abs(moved.position[0] - 2.5) < 1e-4, `Expected right move X=2.5, got ${moved.position[0]}`);
  assert.ok(Math.abs(moved.position[1] - 3.5) < 1e-4, `Expected up move Y=3.5, got ${moved.position[1]}`);
  assert.ok(Math.abs(moved.position[2] - 7.0) < 1e-4, `Expected forward move Z=7.0, got ${moved.position[2]}`);
  assert.ok(Math.abs(moved.target[0] - 2.5) < 1e-4);
  assert.ok(Math.abs(moved.target[1] - 3.5) < 1e-4);
  assert.ok(Math.abs(moved.target[2] - -3.0) < 1e-4);

  // 3. In-place camera rotation swings target around fixed camera eye and clamps pitch to [-85, 85]
  const eye: [number, number, number] = [4, 5, 6];
  const lookBefore: [number, number, number] = [4, 5, -4]; // looking straight along -Z, dist=10
  const { target: lookRight } = computeInPlaceCameraLook(eye, lookBefore, 90, 0);
  assert.ok(Math.abs(lookRight[0] - 14) < 0.05, `Expected 90deg right turn X=14, got ${lookRight[0]}`);
  assert.ok(Math.abs(lookRight[2] - 6) < 0.05, `Expected 90deg right turn Z=6, got ${lookRight[2]}`);
  const { target: lookUpClamped } = computeInPlaceCameraLook(eye, lookBefore, 0, 120);
  const clampedDist = Math.hypot(
    lookUpClamped[0] - eye[0],
    lookUpClamped[1] - eye[1],
    lookUpClamped[2] - eye[2]
  );
  assert.ok(Math.abs(clampedDist - 10) < 0.05, `Expected preserved look distance 10, got ${clampedDist}`);
  assert.ok(lookUpClamped[1] > eye[1] + 9.9, `Expected pitch clamped near +85deg`);

  // 4. Subject-centered camera presets frame characters standing far from world origin (e.g. Meddon's Magic Alley)
  const meddonChar: [number, number, number] = [-23.5, 0, 18.5];
  const heroPreset = computeCharacterCameraPreset(meddonChar, 0, 'hero_right');
  assert.ok(
    Math.hypot(heroPreset.target[0] - meddonChar[0], heroPreset.target[2] - meddonChar[2]) < 0.5,
    'Subject-centered preset must target active character, never hardcoded (0,1,0)'
  );
  const camDistFromChar = Math.hypot(
    heroPreset.position[0] - meddonChar[0],
    heroPreset.position[2] - meddonChar[2]
  );
  assert.ok(camDistFromChar >= 2.0 && camDistFromChar <= 6.5, `Unexpected hero_right distance ${camDistFromChar}`);

  // 5. All requested official Mojang block skins resolve cleanly and glowing blocks use emissiveMap (not flat washout)
  const basePack = createOfficialMojangBasePack();
  const blkTex = basePack.blockTextures ?? {};
  for (const key of [
    'lava_block',
    'moss_block',
    'moss_carpet',
    'raw_gold_block',
    'shroomlight',
    'crying_obsidian',
    'lantern',
    'soul_lantern',
    'torch',
    'soul_torch',
    'sea_lantern',
    'glowstone',
    'magma_block',
    'ochre_froglight',
    'verdant_froglight',
    'pearlescent_froglight',
    'grass_block_side',
    'grass_block_side_overlay',
  ]) {
    assert.ok(blkTex[key], `Missing official Mojang block texture key: ${key}`);
  }

  // 6. Batched mesher keeps lava_block opaque and preserves official pixel colors on glowing blocks via emissiveMap
  const stubTex = new THREE.Texture();
  const lavaMeshed = buildBatchedMinecraftBlocksGroup(
    [{ x: 0, y: 0, z: 0, blockId: 'lava_block' }],
    { getBlockTexture: () => stubTex }
  );
  let checkedLava = false;
  lavaMeshed.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshLambertMaterial) {
      checkedLava = true;
      assert.equal(obj.material.transparent, false, 'lava_block must be opaque, not semi-transparent');
      assert.equal(obj.material.emissiveMap, stubTex, 'lava_block must use emissiveMap to preserve pixel detail');
      assert.equal(obj.material.emissive.getHex(), 0xffffff, 'lava_block emissive tint must be white so pixels stay true-color');
    }
  });
  assert.equal(checkedLava, true, 'Expected lava_block mesh in batched group');

  const shroomMeshed = buildBatchedMinecraftBlocksGroup(
    [{ x: 0, y: 0, z: 0, blockId: 'shroomlight' }],
    { getBlockTexture: () => stubTex }
  );
  let checkedShroom = false;
  shroomMeshed.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshLambertMaterial) {
      checkedShroom = true;
      assert.equal(obj.material.emissiveMap, stubTex, 'shroomlight must use emissiveMap to preserve pixel detail');
      assert.equal(obj.material.emissive.getHex(), 0xffffff, 'shroomlight emissive tint must be white');
    }
  });
  assert.equal(checkedShroom, true, 'Expected shroomlight mesh in batched group');
});

test('Resource pack priority protects Official Mojang 1.21.4 from Wiki auto-sync and all 30 world sets + Ethereal blocks resolve cleanly', () => {
  // 1. Official Mojang 1.21.4 (priority 0) MUST override Wiki auto-sync fallback (priority -1),
  //    while explicit user-applied / imported packs (priority >= 1) cleanly override Mojang vanilla!
  const mojangPack = createOfficialMojangBasePack();
  assert.equal(mojangPack.priority, 0);

  const wikiFallbackPack = {
    ...mojangPack,
    id: 'official-minecraft-wiki',
    name: 'Official Minecraft Wiki (Fallback Pack)',
    priority: -1,
    blockTextures: {
      grass_block_side: '/api/wiki/image?url=old_wiki_grass',
      wiki_only_custom_block: '/api/wiki/image?url=wiki_extra',
    },
    itemTextures: {
      diamond_sword: '/api/wiki/image?url=old_wiki_sword',
    },
  };
  const userPack = {
    ...mojangPack,
    id: 'user-custom-pack',
    name: 'User Pack',
    priority: 1,
    blockTextures: {
      diamond_block: 'data:image/png;base64,USER_CUSTOM',
    },
    itemTextures: {},
  };

  const merged = buildOfficialTextureRegistry([wikiFallbackPack, mojangPack, userPack]);
  const mojangBlocks = mojangPack.blockTextures ?? {};
  const mojangItems = mojangPack.itemTextures ?? {};
  assert.equal(
    merged.blockTextures.grass_block_side,
    mojangBlocks.grass_block_side,
    'Mojang 1.21.4 vanilla texture must beat Wiki fallback auto-sync'
  );
  assert.equal(
    merged.itemTextures.diamond_sword,
    mojangItems.diamond_sword,
    'Mojang 1.21.4 item texture must beat Wiki fallback auto-sync'
  );
  assert.equal(
    merged.blockTextures.wiki_only_custom_block,
    '/api/wiki/image?url=wiki_extra',
    'Wiki fallback still fills in extra blocks not in Mojang base pack'
  );
  assert.equal(
    merged.blockTextures.diamond_block,
    'data:image/png;base64,USER_CUSTOM',
    'User pack (priority >= 1) must override Mojang 1.21.4 vanilla pack'
  );

  // 2. Every single block across all 30 built-in sets + full Ethereal Litematic world
  //    has either an official Mojang texture key, dedicated multi-face chest/special block, or bed model
  const officialBlocks = new Set(Object.keys(mojangBlocks));
  const specialHandledBlocks = new Set([
    'chest',
    'red_bed',
    'blue_bed',
    'grass_block',
    'tnt',
    'crafting_table',
    'furnace',
    'bookshelf',
    'oak_log',
    'sandstone',
    'spruce_log',
    'birch_log',
    'jungle_log',
    'acacia_log',
    'cherry_log',
    'dark_oak_log',
    'mangrove_log',
    'bamboo_block',
    'crimson_stem',
    'warped_stem',
    'cactus',
    'stripped_oak_log',
    'stripped_spruce_log',
    'stripped_birch_log',
    'stripped_cherry_log',
    'stripped_dark_oak_log',
    'stripped_acacia_log',
    'dirt_path',
    'polished_basalt',
    'podzol',
    'mycelium',
    'deepslate',
    'ancient_debris',
    'blackstone',
    'basalt',
    'crimson_nylium',
    'warped_nylium',
    'purpur_pillar',
    'sculk_catalyst',
    'carved_pumpkin',
    'jack_o_lantern',
    'pumpkin',
    'melon',
    'hay_block',
    'honey_block',
    'barrel',
    'respawn_anchor',
    'furnace_on',
    'blast_furnace',
    'smoker',
    'smithing_table',
    'cartography_table',
    'fletching_table',
    'loom',
    'enchanting_table',
    'anvil',
    'trial_spawner',
    'vault',
    'jukebox',
    'observer',
    'piston',
    'sticky_piston',
    'dispenser',
    'dropper',
    'target',
    'command_block',
    'lodestone',
    'end_portal_frame',
    'bone_block',
    'dried_kelp_block',
    'beehive',
    'bee_nest',
    'ochre_froglight',
    'verdant_froglight',
    'pearlescent_froglight',
    'quartz_block',
    'stone_slab',
    'oak_stairs',
    'oak_door',
    'snow_block',
    'redstone_lamp',
    'copper_bulb',
    'magma_block',
    'water_block',
    'lava_block',
    'lantern',
    'soul_lantern',
    'moss_carpet',
  ]);
  const allWorldBlocks = new Set<string>();
  for (const s of createDefaultSavedBackgroundSets()) {
    for (const b of s.data.blocks) allWorldBlocks.add(b.blockId);
  }
  for (const b of decodeFullEtherealWorldBlocks()) {
    allWorldBlocks.add(b.blockId);
  }
  const unmapped = [...allWorldBlocks].filter(
    (id) => !officialBlocks.has(id) && !specialHandledBlocks.has(id)
  );
  assert.deepEqual(unmapped, [], `Found unmapped world block IDs: ${unmapped.join(', ')}`);
});

test('computeYawFacingTarget turns character (+Z front) accurately toward any 3D camera position', () => {
  // Cardinal directions from origin
  assert.equal(computeYawFacingTarget([0, 0, 0], [0, 2, 5]), 0);
  assert.equal(computeYawFacingTarget([0, 0, 0], [5, 1, 0]), 90);
  assert.equal(computeYawFacingTarget([0, 0, 0], [-5, 1, 0]), -90);
  assert.equal(Math.abs(computeYawFacingTarget([0, 0, 0], [0, 1, -5])), 180);

  // Coincident X/Z coordinates safely return 0 (no NaN)
  assert.equal(computeYawFacingTarget([4, 0, -3], [4, 12, -3]), 0);

  // Non-origin Ethereal spot facing diagonal camera (+X, +Z) -> +45 deg; (-X, +Z) -> -45 deg
  assert.equal(computeYawFacingTarget([10, 2, -6], [14, 5, -2]), 45);
  assert.equal(computeYawFacingTarget([10, 2, -6], [6, 5, -2]), -45);
});








