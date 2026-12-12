import * as THREE from 'three';
import type {
  ArmorMaterial,
  ArmorPieceState,
  BoneName,
  CharacterEntity,
  ModelCube,
  PlayerVariant,
} from '../types/studio';
import {
  computeMinecraftBoxUVArray,
  getAnatomicalMetrics,
  getPlayerUVSpecs,
  MC_PIXEL,
  type BoxUVSpec,
} from './minecraftSkinUV';
import {
  buildSmoothBentLimbGeometry,
  computeSmoothBentLimbEndFrame,
} from './minecraftBendGeometry';
import { applyEnchantmentOverlayToGroup } from './enchantmentShader';
import {
  ARMOR_UV_SPECS,
  getOfficialArmorLayerTexture,
  makeOfficialArmorBox,
  makeOfficialSmoothBentArmorMesh,
} from './minecraftArmorTexture';

/**
 * Official Minecraft Java Edition `PlayerRenderer` render scale (`0.9375F` = 15/16).
 * Verified from Official Minecraft Wiki: renders the 32px player model at 1.875 blocks tall
 * so characters stand naturally inside a 2-block-high doorway without clipping the ceiling.
 */
export const OFFICIAL_MC_PLAYER_WORLD_SCALE = 0.9375;

export interface CharacterRigHandles {
  root: THREE.Group;
  bones: Record<BoneName, THREE.Group>;
  attachmentAnchors: {
    rightHand: THREE.Group;
    leftHand: THREE.Group;
    back: THREE.Group;
    head: THREE.Group;
    body: THREE.Group;
  };
  dispose: () => void;
}

function makeUVMappedBox(
  wPx: number,
  hPx: number,
  dPx: number,
  uvSpec: BoxUVSpec,
  inflatePx: number,
  material: THREE.Material
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(
    (wPx + inflatePx * 2) * MC_PIXEL,
    (hPx + inflatePx * 2) * MC_PIXEL,
    (dPx + inflatePx * 2) * MC_PIXEL
  );
  const uvArr = computeMinecraftBoxUVArray(uvSpec, 64, 64);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeSmoothBentSkinMesh(options: {
  wPx: number;
  hPx: number;
  dPx: number;
  uvSpec: BoxUVSpec;
  inflatePx: number;
  topOffsetPx: number;
  bendDeg: number;
  bendDirection: -1 | 1;
  material: THREE.Material;
}): THREE.Mesh {
  const geo = buildSmoothBentLimbGeometry({
    widthPx: options.wPx,
    heightPx: options.hPx,
    depthPx: options.dPx,
    inflatePx: options.inflatePx,
    topOffsetPx: options.topOffsetPx,
    bendDeg: options.bendDeg,
    bendDirection: options.bendDirection,
    uvSpec: options.uvSpec,
    texWidth: 64,
    texHeight: 64,
  });
  const mesh = new THREE.Mesh(geo, options.material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createOfficialArmorMaterial(
  piece: ArmorPieceState,
  layer: 1 | 2,
  customTexMap?: THREE.Texture | null,
  officialArmorImg?: HTMLImageElement | null
): THREE.MeshLambertMaterial {
  let tex: THREE.Texture;
  if (customTexMap) {
    tex = customTexMap;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
  } else {
    tex = getOfficialArmorLayerTexture(piece.material, layer, piece.leatherColor, {
      officialImg: officialArmorImg,
      trimPattern: piece.trimPattern,
      trimMaterial: piece.trimMaterial,
    });
  }

  return new THREE.MeshLambertMaterial({
    map: tex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

function buildArmorSlotGroup(
  slot:
    | 'helmet'
    | 'chestplate_torso'
    | 'chestplate_arm'
    | 'leggings_waist'
    | 'leggings_leg'
    | 'boots',
  piece: ArmorPieceState,
  variant: PlayerVariant,
  glintTex?: THREE.Texture | null,
  customTex?: THREE.Texture | null,
  getOfficialArmorImg?: (material: ArmorMaterial, layer: 1 | 2) => HTMLImageElement | null,
  limbOptions?: {
    bendDeg: number;
    mirrorX: boolean;
  }
): THREE.Group | null {
  if (piece.material === 'none' || !piece.visible) return null;

  const group = new THREE.Group();
  group.name = `armor_${slot}`;
  const isLayer2 = slot === 'leggings_waist' || slot === 'leggings_leg';
  const layerNum: 1 | 2 = isLayer2 ? 2 : 1;
  const officialImg = getOfficialArmorImg ? getOfficialArmorImg(piece.material, layerNum) : null;
  const mat = createOfficialArmorMaterial(piece, layerNum, customTex, officialImg);
  const armW = variant === 'slim' ? 3 : 4;
  const bendDeg = limbOptions?.bendDeg ?? 0;
  const mirrorX = limbOptions?.mirrorX ?? false;

  // Exact official Mojang HumanoidArmorLayer boxes & continuous smooth-bending limb sleeves:
  // Layer 1 (Helmet, Chestplate, Boots): +1.0px deformation; Layer 2 (Leggings): +0.5px deformation.
  if (slot === 'helmet') {
    group.add(makeOfficialArmorBox(8, 8, 8, ARMOR_UV_SPECS.helmet, 1.0, mat));
  } else if (slot === 'chestplate_torso') {
    group.add(makeOfficialArmorBox(8, 12, 4, ARMOR_UV_SPECS.chestBody, 0.98, mat));
  } else if (slot === 'chestplate_arm') {
    group.add(
      makeOfficialSmoothBentArmorMesh({
        widthPx: armW,
        heightPx: 12,
        depthPx: 4,
        uvSpec: ARMOR_UV_SPECS.chestArm,
        inflatePx: 0.96,
        topOffsetPx: 2,
        bendDeg,
        bendDirection: -1,
        mirrorX,
        material: mat,
      })
    );
  } else if (slot === 'leggings_waist') {
    group.add(makeOfficialArmorBox(8, 12, 4, ARMOR_UV_SPECS.leggingsWaist, 0.5, mat));
  } else if (slot === 'leggings_leg') {
    group.add(
      makeOfficialSmoothBentArmorMesh({
        widthPx: 4,
        heightPx: 12,
        depthPx: 4,
        uvSpec: ARMOR_UV_SPECS.leggingsLeg,
        inflatePx: 0.5,
        topOffsetPx: 0,
        bendDeg,
        bendDirection: 1,
        mirrorX,
        material: mat,
      })
    );
  } else if (slot === 'boots') {
    // Full official 12px boots box (transparent upper, official boot lower) bends seamlessly with knee!
    group.add(
      makeOfficialSmoothBentArmorMesh({
        widthPx: 4,
        heightPx: 12,
        depthPx: 4,
        uvSpec: ARMOR_UV_SPECS.bootsLeg,
        inflatePx: 0.98,
        topOffsetPx: 0,
        bendDeg,
        bendDirection: 1,
        mirrorX,
        material: mat,
      })
    );
  }

  group.scale.setScalar(piece.scale || 1);
  group.position.set(
    piece.offset[0] * MC_PIXEL,
    piece.offset[1] * MC_PIXEL,
    piece.offset[2] * MC_PIXEL
  );

  if (piece.enchanted) {
    applyEnchantmentOverlayToGroup(
      group,
      {
        enabled: true,
        intensity: piece.glintIntensity || 0.78,
        speed: piece.glintSpeed ?? 1.0,
        vanillaStyle: true,
        customColor: '#A855F7',
      },
      glintTex
    );
  }

  return group;
}

/**
 * Constructs a fully hierarchical, UV-accurate Three.js Minecraft Character Rig
 * with inner & outer skin layers, independent anatomical pivots, proportions,
 * official UV-mapped Armor, Elytra, Cape, and parent-child attachment anchors.
 */
export function buildCharacterRig(
  character: CharacterEntity,
  skinTexture: THREE.Texture,
  options?: {
    glintTexture?: THREE.Texture | null;
    customArmorTextures?: Partial<Record<'helmet' | 'chestplate' | 'leggings' | 'boots', THREE.Texture>>;
    getOfficialArmorImage?: (material: ArmorMaterial, layer: 1 | 2) => HTMLImageElement | null;
    selectedBone?: BoneName | null;
    isCharacterSelected?: boolean;
  }
): CharacterRigHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const variant = character.variant;
  const specs = getPlayerUVSpecs(variant);
  const metrics = getAnatomicalMetrics(variant);
  const p = character.proportions;

  skinTexture.magFilter = THREE.NearestFilter;
  skinTexture.minFilter = THREE.NearestFilter;
  skinTexture.colorSpace = THREE.SRGBColorSpace;

  // Official Minecraft Java Edition: inner base body is 100% opaque MeshLambertMaterial
  // (no alphaTest holes, no plastic specular washout, exact vibrant PNG pixel colors!)
  const innerMat = new THREE.MeshLambertMaterial({
    map: skinTexture,
    color: 0xffffff,
    transparent: false,
    side: THREE.FrontSide,
  });
  const outerMat = new THREE.MeshLambertMaterial({
    map: skinTexture,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  disposables.push(innerMat, outerMat);

  const root = new THREE.Group();
  root.name = character.name;
  root.userData = { entityType: 'character', characterId: character.id };
  root.visible = character.visible;
  root.position.set(...character.position);
  root.rotation.set(
    THREE.MathUtils.degToRad(character.rotation[0]),
    THREE.MathUtils.degToRad(character.rotation[1]),
    THREE.MathUtils.degToRad(character.rotation[2])
  );
  root.scale.set(
    character.scale[0] * p.overallScale,
    character.scale[1] * p.overallScale,
    character.scale[2] * p.overallScale
  );

  // Inner official Mojang 0.9375 player render-scale group (keeps root gizmo scale clean at 1.0)
  const modelScaleGroup = new THREE.Group();
  modelScaleGroup.name = 'official_player_scale';
  modelScaleGroup.scale.setScalar(OFFICIAL_MC_PLAYER_WORLD_SCALE);
  root.add(modelScaleGroup);

  // Helper to tag bone meshes for raycast picking
  const tagBone = (obj: THREE.Object3D, bone: BoneName) => {
    obj.traverse((child) => {
      child.userData.entityType = 'bone';
      child.userData.characterId = character.id;
      child.userData.boneName = bone;
    });
  };

  // --- BODY (Torso) anchored at Waist/Hip Pivot (y = 12px * legLength) ---
  const hipY = metrics.hipPivotY * p.legLength;
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body';
  const bodyBone = character.bones.body;
  bodyGroup.position.set(
    bodyBone.position[0] * MC_PIXEL + bodyBone.pivotOffset[0] * MC_PIXEL,
    hipY + bodyBone.position[1] * MC_PIXEL + bodyBone.pivotOffset[1] * MC_PIXEL,
    bodyBone.position[2] * MC_PIXEL + bodyBone.pivotOffset[2] * MC_PIXEL
  );
  bodyGroup.rotation.set(
    THREE.MathUtils.degToRad(bodyBone.rotation[0]),
    THREE.MathUtils.degToRad(bodyBone.rotation[1]),
    THREE.MathUtils.degToRad(bodyBone.rotation[2])
  );
  bodyGroup.scale.set(...bodyBone.scale);
  bodyGroup.visible = bodyBone.visible;
  modelScaleGroup.add(bodyGroup);

  const bodyVisual = new THREE.Group();
  bodyVisual.position.set(
    -bodyBone.pivotOffset[0] * MC_PIXEL,
    metrics.bodyCenterOffsetY * p.bodySize - bodyBone.pivotOffset[1] * MC_PIXEL,
    -bodyBone.pivotOffset[2] * MC_PIXEL
  );
  bodyVisual.scale.set(p.bodyWidth, p.bodySize, p.bodyWidth);
  bodyGroup.add(bodyVisual);

  const bodyInner = makeUVMappedBox(8, 12, 4, specs.body.inner, 0, innerMat);
  bodyVisual.add(bodyInner);
  disposables.push(bodyInner.geometry);

  if (character.layers.jacket) {
    // Official Minecraft CubeDeformation(0.25) for torso jacket layer
    const bodyOuter = makeUVMappedBox(8, 12, 4, specs.body.outer, 0.25, outerMat);
    bodyVisual.add(bodyOuter);
    disposables.push(bodyOuter.geometry);
  }

  // Chestplate Torso & Leggings Waist
  const chestTorsoArmor = buildArmorSlotGroup(
    'chestplate_torso',
    character.equipment.chestplate,
    variant,
    options?.glintTexture,
    options?.customArmorTextures?.chestplate,
    options?.getOfficialArmorImage
  );
  if (chestTorsoArmor) bodyVisual.add(chestTorsoArmor);

  const legsWaistArmor = buildArmorSlotGroup(
    'leggings_waist',
    character.equipment.leggings,
    variant,
    options?.glintTexture,
    options?.customArmorTextures?.leggings,
    options?.getOfficialArmorImage
  );
  if (legsWaistArmor) bodyVisual.add(legsWaistArmor);

  // Back Attachment Anchor & Cape & Elytra
  const backAnchor = new THREE.Group();
  backAnchor.name = 'anchor_back';
  backAnchor.position.set(0, metrics.bodyCenterOffsetY * p.bodySize, -2.5 * MC_PIXEL * p.bodyWidth);
  bodyGroup.add(backAnchor);

  const bodyAnchor = new THREE.Group();
  bodyAnchor.name = 'anchor_body';
  bodyAnchor.position.set(0, metrics.bodyCenterOffsetY * p.bodySize, 2.5 * MC_PIXEL * p.bodyWidth);
  bodyGroup.add(bodyAnchor);

  if (character.equipment.cape.equipped && character.equipment.cape.visible) {
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 11.5 * MC_PIXEL * p.bodySize, -2.2 * MC_PIXEL * p.bodyWidth);
    capePivot.rotation.x = THREE.MathUtils.degToRad(character.equipment.cape.angle || 12);
    const capeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10 * MC_PIXEL, 16 * MC_PIXEL, 0.8 * MC_PIXEL),
      new THREE.MeshLambertMaterial({
        color: new THREE.Color(character.equipment.cape.color || '#B91C1C'),
      })
    );
    capeMesh.position.set(0, -8 * MC_PIXEL, -0.5 * MC_PIXEL);
    capeMesh.castShadow = true;
    capePivot.add(capeMesh);
    bodyGroup.add(capePivot);
    disposables.push(capeMesh.geometry, capeMesh.material);
  }

  if (character.equipment.elytra.equipped && character.equipment.elytra.visible) {
    const elytraGroup = new THREE.Group();
    elytraGroup.position.set(0, 11.2 * MC_PIXEL * p.bodySize, -2.5 * MC_PIXEL * p.bodyWidth);
    const spread = character.equipment.elytra.spread ?? 0.25;
    const wingMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#7C8594'),
    });
    disposables.push(wingMat);

    [-1, 1].forEach((side) => {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 2.5 * MC_PIXEL, 0, 0);
      wingPivot.rotation.set(
        THREE.MathUtils.degToRad(14 + spread * 18),
        THREE.MathUtils.degToRad(-side * (8 + spread * 14)),
        THREE.MathUtils.degToRad(side * (12 + spread * 46))
      );
      const wingMain = new THREE.Mesh(
        new THREE.BoxGeometry(9.5 * MC_PIXEL, 18.5 * MC_PIXEL, 1.0 * MC_PIXEL),
        wingMat
      );
      wingMain.position.set(side * 4.2 * MC_PIXEL, -9.2 * MC_PIXEL, -0.6 * MC_PIXEL);
      wingMain.castShadow = true;
      wingPivot.add(wingMain);
      disposables.push(wingMain.geometry);
      elytraGroup.add(wingPivot);
    });

    if (character.equipment.elytra.enchanted) {
      applyEnchantmentOverlayToGroup(
        elytraGroup,
        {
          enabled: true,
          intensity: 0.8,
          speed: 1.0,
          vanillaStyle: true,
          customColor: '#A855F7',
        },
        options?.glintTexture
      );
    }
    bodyGroup.add(elytraGroup);
  }

  tagBone(bodyVisual, 'body');

  // --- HEAD attached to Top of Body (Neck Pivot) ---
  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  const headBone = character.bones.head;
  headGroup.position.set(
    headBone.position[0] * MC_PIXEL + headBone.pivotOffset[0] * MC_PIXEL,
    metrics.neckPivotRelBodyY * p.bodySize +
      headBone.position[1] * MC_PIXEL +
      headBone.pivotOffset[1] * MC_PIXEL,
    headBone.position[2] * MC_PIXEL + headBone.pivotOffset[2] * MC_PIXEL
  );
  headGroup.rotation.set(
    THREE.MathUtils.degToRad(headBone.rotation[0]),
    THREE.MathUtils.degToRad(headBone.rotation[1]),
    THREE.MathUtils.degToRad(headBone.rotation[2])
  );
  headGroup.scale.set(...headBone.scale);
  headGroup.visible = headBone.visible;
  bodyGroup.add(headGroup);

  const headVisual = new THREE.Group();
  headVisual.position.set(
    -headBone.pivotOffset[0] * MC_PIXEL,
    metrics.headCenterOffsetY * p.headSize - headBone.pivotOffset[1] * MC_PIXEL,
    -headBone.pivotOffset[2] * MC_PIXEL
  );
  headVisual.scale.setScalar(p.headSize);
  headGroup.add(headVisual);

  const headInner = makeUVMappedBox(8, 8, 8, specs.head.inner, 0, innerMat);
  headVisual.add(headInner);
  disposables.push(headInner.geometry);

  if (character.layers.hat) {
    // Official Minecraft CubeDeformation(0.5) for head hat layer (9x9x9px)
    const headOuter = makeUVMappedBox(8, 8, 8, specs.head.outer, 0.5, outerMat);
    headVisual.add(headOuter);
    disposables.push(headOuter.geometry);
  }

  const helmetArmor = buildArmorSlotGroup(
    'helmet',
    character.equipment.helmet,
    variant,
    options?.glintTexture,
    options?.customArmorTextures?.helmet,
    options?.getOfficialArmorImage
  );
  if (helmetArmor) headVisual.add(helmetArmor);

  const headAnchor = new THREE.Group();
  headAnchor.name = 'anchor_head';
  headAnchor.position.set(0, 8 * MC_PIXEL * p.headSize, 0);
  headGroup.add(headAnchor);

  tagBone(headVisual, 'head');

  // --- ARMS attached to Body Shoulders ---
  const armW = variant === 'slim' ? 3 : 4;
  const shoulderX = (4 * p.bodyWidth + (armW * p.armWidth) / 2) * MC_PIXEL;
  const shoulderY = metrics.shoulderPivotRelBodyY * p.bodySize;

  const buildArm = (side: 'rightArm' | 'leftArm') => {
    const isRight = side === 'rightArm';
    const sign = isRight ? -1 : 1;
    const bone = character.bones[side];
    const elbowBendDeg = Math.max(0, Math.min(130, bone.bend ?? 0));
    const armGroup = new THREE.Group();
    armGroup.name = side;
    armGroup.position.set(
      sign * shoulderX + bone.position[0] * MC_PIXEL + bone.pivotOffset[0] * MC_PIXEL,
      shoulderY + bone.position[1] * MC_PIXEL + bone.pivotOffset[1] * MC_PIXEL,
      bone.position[2] * MC_PIXEL + bone.pivotOffset[2] * MC_PIXEL
    );
    armGroup.rotation.set(
      THREE.MathUtils.degToRad(bone.rotation[0]),
      THREE.MathUtils.degToRad(bone.rotation[1]),
      THREE.MathUtils.degToRad(bone.rotation[2])
    );
    armGroup.scale.set(...bone.scale);
    armGroup.visible = bone.visible;
    bodyGroup.add(armGroup);

    // Shoulder-local visual root (origin = shoulder pivot; arm spans +2px down to -10px, smooth elbow at -4px!)
    const armVisual = new THREE.Group();
    armVisual.position.set(
      -bone.pivotOffset[0] * MC_PIXEL,
      -bone.pivotOffset[1] * MC_PIXEL,
      -bone.pivotOffset[2] * MC_PIXEL
    );
    armVisual.scale.set(p.armWidth, p.armLength, p.armWidth);
    armGroup.add(armVisual);

    const armSpec = isRight ? specs.rightArm : specs.leftArm;
    const showSleeve = isRight ? character.layers.rightSleeve : character.layers.leftSleeve;

    // 1. Single continuous smoothly-bending inner arm (ZERO cut at the elbow — soft organic fold!)
    const armInner = makeSmoothBentSkinMesh({
      wPx: armW,
      hPx: 12,
      dPx: 4,
      uvSpec: armSpec.inner,
      inflatePx: 0,
      topOffsetPx: 2,
      bendDeg: elbowBendDeg,
      bendDirection: -1,
      material: innerMat,
    });
    armVisual.add(armInner);
    disposables.push(armInner.geometry);

    if (showSleeve) {
      const armOuter = makeSmoothBentSkinMesh({
        wPx: armW,
        hPx: 12,
        dPx: 4,
        uvSpec: armSpec.outer,
        inflatePx: 0.25,
        topOffsetPx: 2,
        bendDeg: elbowBendDeg,
        bendDirection: -1,
        material: outerMat,
      });
      armVisual.add(armOuter);
      disposables.push(armOuter.geometry);
    }

    // 2. Single continuous smoothly-bending Chestplate arm sleeve (concentric with skin!)
    const armArmor = buildArmorSlotGroup(
      'chestplate_arm',
      character.equipment.chestplate,
      variant,
      options?.glintTexture,
      options?.customArmorTextures?.chestplate,
      options?.getOfficialArmorImage,
      { bendDeg: elbowBendDeg, mirrorX: !isRight }
    );
    if (armArmor) armVisual.add(armArmor);

    // 3. Exact analytical Wrist Frame matching the smooth bent forearm endpoint!
    const endFrame = computeSmoothBentLimbEndFrame(12, 2, elbowBendDeg, -1);
    const wristFrame = new THREE.Group();
    wristFrame.name = `${side}_wrist`;
    wristFrame.position.set(0, endFrame.endY, endFrame.endZ);
    wristFrame.rotation.x = endFrame.rotX;
    armVisual.add(wristFrame);

    // Genuine parent-child Hand Attachment Anchor locked to the smoothly bent wrist!
    const handAnchor = new THREE.Group();
    handAnchor.name = isRight ? 'anchor_rightHand' : 'anchor_leftHand';
    handAnchor.position.set(0, 0, metrics.handAnchorOffsetZ);
    handAnchor.scale.set(
      1 / Math.max(0.1, p.armWidth),
      1 / Math.max(0.1, p.armLength),
      1 / Math.max(0.1, p.armWidth)
    );
    wristFrame.add(handAnchor);

    tagBone(armVisual, side);
    return { armGroup, handAnchor };
  };

  const { armGroup: rightArmGroup, handAnchor: rightHandAnchor } = buildArm('rightArm');
  const { armGroup: leftArmGroup, handAnchor: leftHandAnchor } = buildArm('leftArm');

  // --- LEGS attached to Character Root at Hip Pivots ---
  const buildLeg = (side: 'rightLeg' | 'leftLeg') => {
    const isRight = side === 'rightLeg';
    const sign = isRight ? -1 : 1;
    const bone = character.bones[side];
    const kneeBendDeg = Math.max(0, Math.min(130, bone.bend ?? 0));
    const legGroup = new THREE.Group();
    legGroup.name = side;
    legGroup.position.set(
      sign * metrics.hipOffsetX * p.bodyWidth +
        bone.position[0] * MC_PIXEL +
        bone.pivotOffset[0] * MC_PIXEL,
      hipY + bone.position[1] * MC_PIXEL + bone.pivotOffset[1] * MC_PIXEL,
      bone.position[2] * MC_PIXEL + bone.pivotOffset[2] * MC_PIXEL
    );
    legGroup.rotation.set(
      THREE.MathUtils.degToRad(bone.rotation[0]),
      THREE.MathUtils.degToRad(bone.rotation[1]),
      THREE.MathUtils.degToRad(bone.rotation[2])
    );
    legGroup.scale.set(...bone.scale);
    legGroup.visible = bone.visible;
    modelScaleGroup.add(legGroup);

    // Hip-local visual root (origin = hip pivot; leg spans 0 down to -12px, smooth knee at -6px!)
    const legVisual = new THREE.Group();
    legVisual.position.set(
      -bone.pivotOffset[0] * MC_PIXEL,
      -bone.pivotOffset[1] * MC_PIXEL,
      -bone.pivotOffset[2] * MC_PIXEL
    );
    legVisual.scale.set(p.bodyWidth, p.legLength, p.bodyWidth);
    legGroup.add(legVisual);

    const legSpec = isRight ? specs.rightLeg : specs.leftLeg;
    const showPants = isRight ? character.layers.rightPants : character.layers.leftPants;

    // 1. Single continuous smoothly-bending inner leg (ZERO cut at the knee — natural soft fold!)
    const legInner = makeSmoothBentSkinMesh({
      wPx: 4,
      hPx: 12,
      dPx: 4,
      uvSpec: legSpec.inner,
      inflatePx: 0,
      topOffsetPx: 0,
      bendDeg: kneeBendDeg,
      bendDirection: 1,
      material: innerMat,
    });
    legVisual.add(legInner);
    disposables.push(legInner.geometry);

    if (showPants) {
      const legOuter = makeSmoothBentSkinMesh({
        wPx: 4,
        hPx: 12,
        dPx: 4,
        uvSpec: legSpec.outer,
        inflatePx: 0.25,
        topOffsetPx: 0,
        bendDeg: kneeBendDeg,
        bendDirection: 1,
        material: outerMat,
      });
      legVisual.add(legOuter);
      disposables.push(legOuter.geometry);
    }

    // 2. Single continuous smoothly-bending Leggings (+0.5px) & Boots (+0.98px) sharing exact arc!
    const legArmor = buildArmorSlotGroup(
      'leggings_leg',
      character.equipment.leggings,
      variant,
      options?.glintTexture,
      options?.customArmorTextures?.leggings,
      options?.getOfficialArmorImage,
      { bendDeg: kneeBendDeg, mirrorX: !isRight }
    );
    if (legArmor) legVisual.add(legArmor);

    const bootArmor = buildArmorSlotGroup(
      'boots',
      character.equipment.boots,
      variant,
      options?.glintTexture,
      options?.customArmorTextures?.boots,
      options?.getOfficialArmorImage,
      { bendDeg: kneeBendDeg, mirrorX: !isRight }
    );
    if (bootArmor) legVisual.add(bootArmor);

    tagBone(legVisual, side);
    return legGroup;
  };

  const rightLegGroup = buildLeg('rightLeg');
  const leftLegGroup = buildLeg('leftLeg');

  const bones: Record<BoneName, THREE.Group> = {
    head: headGroup,
    body: bodyGroup,
    rightArm: rightArmGroup,
    leftArm: leftArmGroup,
    rightLeg: rightLegGroup,
    leftLeg: leftLegGroup,
  };

  // Highlight wireframe outline on selected bone
  if (options?.selectedBone) {
    const targetBone = bones[options.selectedBone];
    const box = new THREE.BoxHelper(targetBone, 0x38bdf8);
    box.userData.skipGlint = true;
    box.userData.isHelper = true;
    box.raycast = () => {};
    root.add(box);
    disposables.push(box.geometry, box.material as THREE.Material);
  }

  return {
    root,
    bones,
    attachmentAnchors: {
      rightHand: rightHandAnchor,
      leftHand: leftHandAnchor,
      back: backAnchor,
      head: headAnchor,
      body: bodyAnchor,
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Builds a Three.js Mesh for an editable ModelCube (Minecraft Model Editor / .bbmodel / Java JSON)
 * with exact per-face UV coordinates, face rotation, and face visibility!
 */
export function buildEditableModelCubeMesh(
  cube: ModelCube,
  texture?: THREE.Texture | null,
  glintTexture?: THREE.Texture | null,
  isSelected = false
): THREE.Group {
  const pivotGroup = new THREE.Group();
  pivotGroup.name = cube.name;
  pivotGroup.visible = cube.visible;
  pivotGroup.position.set(
    cube.pivot[0] * MC_PIXEL,
    cube.pivot[1] * MC_PIXEL,
    cube.pivot[2] * MC_PIXEL
  );
  pivotGroup.rotation.set(
    THREE.MathUtils.degToRad(cube.rotation[0]),
    THREE.MathUtils.degToRad(cube.rotation[1]),
    THREE.MathUtils.degToRad(cube.rotation[2])
  );

  const geo = new THREE.BoxGeometry(
    Math.max(0.05, cube.size[0]) * MC_PIXEL,
    Math.max(0.05, cube.size[1]) * MC_PIXEL,
    Math.max(0.05, cube.size[2]) * MC_PIXEL
  );

  // Map Three.js face order [+X (east), -X (west), +Y (up), -Y (down), +Z (south), -Z (north)]
  const faceOrder: Array<keyof ModelCube['faces']> = ['east', 'west', 'up', 'down', 'south', 'north'];
  const uvArr = new Float32Array(48);
  const materials: THREE.Material[] = [];

  if (texture) {
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
  }

  faceOrder.forEach((faceName, idx) => {
    const f = cube.faces[faceName];
    const [u1, v1, u2, v2] = f.uv;
    const nu1 = u1 / 16;
    const nu2 = u2 / 16;
    const nv1 = 1 - v1 / 16;
    const nv2 = 1 - v2 / 16;

    let corners: Array<[number, number]> = [
      [nu1, nv1],
      [nu2, nv1],
      [nu1, nv2],
      [nu2, nv2],
    ];
    const rotSteps = (f.rotation / 90) % 4;
    for (let s = 0; s < rotSteps; s++) {
      // Rotate quad UVs clockwise: TL<-BL, TR<-TL, BL<-BR, BR<-TR
      corners = [corners[2], corners[0], corners[3], corners[1]];
    }
    uvArr.set(
      [
        corners[0][0], corners[0][1],
        corners[1][0], corners[1][1],
        corners[2][0], corners[2][1],
        corners[3][0], corners[3][1],
      ],
      idx * 8
    );

    const mat = new THREE.MeshStandardMaterial({
      map: texture ?? null,
      color: texture ? 0xffffff : new THREE.Color(cube.color || '#64748B'),
      roughness: 0.72,
      metalness: 0.08,
      visible: f.visible,
      transparent: Boolean(texture),
      alphaTest: texture ? 0.1 : 0,
    });
    materials.push(mat);
  });

  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const mesh = new THREE.Mesh(geo, materials);
  const cx = cube.from[0] + cube.size[0] / 2 - cube.pivot[0];
  const cy = cube.from[1] + cube.size[1] / 2 - cube.pivot[1];
  const cz = cube.from[2] + cube.size[2] / 2 - cube.pivot[2];
  mesh.position.set(cx * MC_PIXEL, cy * MC_PIXEL, cz * MC_PIXEL);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { entityType: 'cube', cubeId: cube.id };
  pivotGroup.add(mesh);

  if (cube.enchantment.enabled) {
    applyEnchantmentOverlayToGroup(pivotGroup, cube.enchantment, glintTexture);
  }

  if (isSelected) {
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x38bdf8 })
    );
    edges.position.copy(mesh.position);
    edges.userData.skipGlint = true;
    edges.userData.isHelper = true;
    edges.raycast = () => {};
    pivotGroup.add(edges);
  }

  pivotGroup.userData = { entityType: 'cube', cubeId: cube.id };
  return pivotGroup;
}
