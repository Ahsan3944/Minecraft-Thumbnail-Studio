import type {
  AnimationClip,
  AnimationKeyframe,
  ArmorMaterial,
  BoneName,
  BonePoseSnapshot,
  BoneTransform,
  CharacterPoseMap,
  InterpolationMode,
  MobPosePresetId,
  MobType,
  PlayerVariant,
  PosePreset,
  Vec3,
} from '../types/studio';
import { BONE_NAMES } from '../types/studio';

export function createDefaultBoneTransform(): BoneTransform {
  return {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    pivotOffset: [0, 0, 0],
    bend: 0,
    locked: false,
    visible: true,
  };
}

export function createDefaultPoseMap(): CharacterPoseMap {
  return {
    head: createDefaultBoneTransform(),
    body: createDefaultBoneTransform(),
    rightArm: createDefaultBoneTransform(),
    leftArm: createDefaultBoneTransform(),
    rightLeg: createDefaultBoneTransform(),
    leftLeg: createDefaultBoneTransform(),
  };
}

export function applyEasing(t: number, mode: InterpolationMode): number {
  const c = Math.max(0, Math.min(1, t));
  switch (mode) {
    case 'step':
      return c >= 1 ? 1 : 0;
    case 'easeIn':
      return c * c * c;
    case 'easeOut':
      return 1 - Math.pow(1 - c, 3);
    case 'easeInOut':
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    case 'linear':
    default:
      return c;
  }
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/**
 * Mirrors a character pose across the X-axis:
 * - Swaps Right/Left Arm and Right/Left Leg rotations & X-positions.
 * - Negates Y and Z rotations (yaw & roll) for head, body, and swapped limbs so the pose flips symmetrically.
 */
export function mirrorCharacterPose(bones: CharacterPoseMap): CharacterPoseMap {
  const mirrorRot = (r: Vec3): Vec3 => [r[0], -r[1], -r[2]];
  const mirrorPos = (p: Vec3): Vec3 => [-p[0], p[1], p[2]];

  return {
    head: {
      ...bones.head,
      rotation: mirrorRot(bones.head.rotation),
      position: mirrorPos(bones.head.position),
    },
    body: {
      ...bones.body,
      rotation: mirrorRot(bones.body.rotation),
      position: mirrorPos(bones.body.position),
    },
    rightArm: {
      ...bones.rightArm,
      rotation: mirrorRot(bones.leftArm.rotation),
      position: mirrorPos(bones.leftArm.position),
      scale: [...bones.leftArm.scale],
      bend: bones.leftArm.bend ?? 0,
    },
    leftArm: {
      ...bones.leftArm,
      rotation: mirrorRot(bones.rightArm.rotation),
      position: mirrorPos(bones.rightArm.position),
      scale: [...bones.rightArm.scale],
      bend: bones.rightArm.bend ?? 0,
    },
    rightLeg: {
      ...bones.rightLeg,
      rotation: mirrorRot(bones.leftLeg.rotation),
      position: mirrorPos(bones.leftLeg.position),
      scale: [...bones.leftLeg.scale],
      bend: bones.leftLeg.bend ?? 0,
    },
    leftLeg: {
      ...bones.leftLeg,
      rotation: mirrorRot(bones.rightLeg.rotation),
      position: mirrorPos(bones.rightLeg.position),
      scale: [...bones.rightLeg.scale],
      bend: bones.rightLeg.bend ?? 0,
    },
  };
}

export interface EvaluatedAnimationFrame {
  characterPosition?: Vec3;
  characterRotation?: Vec3;
  bones: Partial<Record<BoneName, BonePoseSnapshot>>;
  attachments: Record<string, { position: Vec3; rotation: Vec3; scale: Vec3 }>;
}

/**
 * Evaluates an AnimationClip at an arbitrary fractional or integer frame.
 */
export function evaluateAnimationClip(
  clip: AnimationClip,
  frame: number
): EvaluatedAnimationFrame | null {
  if (!clip.keyframes.length) return null;

  const sorted = [...clip.keyframes].sort((a, b) => a.frame - b.frame);
  const clampedFrame = Math.max(clip.startFrame, Math.min(clip.endFrame, frame));

  // Find surrounding keyframes
  let prev: AnimationKeyframe = sorted[0];
  let next: AnimationKeyframe = sorted[sorted.length - 1];

  if (clampedFrame <= sorted[0].frame) {
    prev = sorted[0];
    next = sorted[0];
  } else if (clampedFrame >= sorted[sorted.length - 1].frame) {
    prev = sorted[sorted.length - 1];
    next = sorted[sorted.length - 1];
  } else {
    for (let i = 0; i < sorted.length - 1; i++) {
      if (clampedFrame >= sorted[i].frame && clampedFrame <= sorted[i + 1].frame) {
        prev = sorted[i];
        next = sorted[i + 1];
        break;
      }
    }
  }

  const span = next.frame - prev.frame;
  const rawT = span > 0 ? (clampedFrame - prev.frame) / span : 0;
  const t = applyEasing(rawT, prev.interpolation);

  const result: EvaluatedAnimationFrame = {
    bones: {},
    attachments: {},
  };

  if (prev.characterPosition && next.characterPosition) {
    result.characterPosition = lerpVec3(prev.characterPosition, next.characterPosition, t);
  } else if (prev.characterPosition) {
    result.characterPosition = [...prev.characterPosition];
  }

  if (prev.characterRotation && next.characterRotation) {
    result.characterRotation = lerpVec3(prev.characterRotation, next.characterRotation, t);
  } else if (prev.characterRotation) {
    result.characterRotation = [...prev.characterRotation];
  }

  for (const bone of BONE_NAMES) {
    const a = prev.bones[bone];
    const b = next.bones[bone];
    if (a && b) {
      const bendA = a.bend ?? 0;
      const bendB = b.bend ?? 0;
      result.bones[bone] = {
        rotation: lerpVec3(a.rotation, b.rotation, t),
        position:
          a.position && b.position
            ? lerpVec3(a.position, b.position, t)
            : a.position
              ? [...a.position]
              : undefined,
        scale:
          a.scale && b.scale
            ? lerpVec3(a.scale, b.scale, t)
            : a.scale
              ? [...a.scale]
              : undefined,
        bend: bendA + (bendB - bendA) * t,
      };
    } else if (a) {
      result.bones[bone] = {
        rotation: [...a.rotation],
        position: a.position ? [...a.position] : undefined,
        scale: a.scale ? [...a.scale] : undefined,
        bend: a.bend ?? 0,
      };
    } else if (b) {
      result.bones[bone] = {
        rotation: [...b.rotation],
        position: b.position ? [...b.position] : undefined,
        scale: b.scale ? [...b.scale] : undefined,
        bend: b.bend ?? 0,
      };
    }
  }

  const attIds = new Set<string>([
    ...Object.keys(prev.attachments ?? {}),
    ...Object.keys(next.attachments ?? {}),
  ]);
  for (const attId of attIds) {
    const a = prev.attachments?.[attId];
    const b = next.attachments?.[attId];
    if (a && b) {
      result.attachments[attId] = {
        position: lerpVec3(a.position, b.position, t),
        rotation: lerpVec3(a.rotation, b.rotation, t),
        scale: lerpVec3(a.scale, b.scale, t),
      };
    } else if (a) {
      result.attachments[attId] = {
        position: [...a.position],
        rotation: [...a.rotation],
        scale: [...a.scale],
      };
    } else if (b) {
      result.attachments[attId] = {
        position: [...b.position],
        rotation: [...b.rotation],
        scale: [...b.scale],
      };
    }
  }

  return result;
}

function makePose(
  id: string,
  name: string,
  category: PosePreset['category'],
  rotations: Partial<Record<BoneName, Vec3>>,
  extra?: {
    bends?: Partial<Record<'rightArm' | 'leftArm' | 'rightLeg' | 'leftLeg', number>>;
    characterPositionOffset?: Vec3;
    characterRotationOffset?: Vec3;
  }
): PosePreset {
  const z: Vec3 = [0, 0, 0];
  const bends = extra?.bends ?? {};
  return {
    id,
    name,
    category,
    builtIn: true,
    bones: {
      head: { rotation: rotations.head ?? z, bend: 0 },
      body: { rotation: rotations.body ?? z, bend: 0 },
      rightArm: { rotation: rotations.rightArm ?? z, bend: bends.rightArm ?? 0 },
      leftArm: { rotation: rotations.leftArm ?? z, bend: bends.leftArm ?? 0 },
      rightLeg: { rotation: rotations.rightLeg ?? z, bend: bends.rightLeg ?? 0 },
      leftLeg: { rotation: rotations.leftLeg ?? z, bend: bends.leftLeg ?? 0 },
    },
    characterPositionOffset: extra?.characterPositionOffset,
    characterRotationOffset: extra?.characterRotationOffset,
  };
}

/**
 * 22 Built-in editable 3D Minecraft pose presets designed for thumbnails & cinematics.
 * Convention: Character faces +Z.
 * Negative X rotation swings limbs FORWARD (toward +Z); Positive X swings BACKWARD.
 */
export const BUILT_IN_POSES: PosePreset[] = [
  makePose('pose-standing', 'Standing', 'Basic', {
    head: [0, 0, 0],
    body: [0, 0, 0],
    rightArm: [0, 0, -3],
    leftArm: [0, 0, 3],
    rightLeg: [0, 0, 0],
    leftLeg: [0, 0, 0],
  }),
  makePose(
    'pose-walking',
    'Walking',
    'Action',
    {
      head: [4, -5, 0],
      body: [5, 4, 0],
      rightArm: [24, 0, -4],
      leftArm: [-28, 0, 4],
      rightLeg: [-28, 0, 0],
      leftLeg: [24, 0, 0],
    },
    { bends: { rightArm: 18, leftArm: 26, rightLeg: 14, leftLeg: 28 } }
  ),
  makePose(
    'pose-running',
    'Running',
    'Action',
    {
      head: [-8, 0, 0],
      body: [18, 0, 0],
      rightArm: [46, 0, -8],
      leftArm: [-52, 0, 8],
      rightLeg: [-54, 0, 0],
      leftLeg: [42, 0, 0],
    },
    { bends: { rightArm: 58, leftArm: 68, rightLeg: 32, leftLeg: 62 } }
  ),
  makePose(
    'pose-jumping',
    'Jumping',
    'Action',
    {
      head: [-10, 8, 0],
      body: [8, 0, 0],
      rightArm: [-125, -12, -18],
      leftArm: [-105, 14, 20],
      rightLeg: [-52, 0, -6],
      leftLeg: [24, 0, 6],
    },
    { bends: { rightArm: 28, leftArm: 36, rightLeg: 62, leftLeg: 48 } }
  ),
  makePose(
    'pose-falling',
    'Falling',
    'Action',
    {
      head: [22, 0, 6],
      body: [-12, 0, 0],
      rightArm: [-145, 0, -35],
      leftArm: [-135, 0, 38],
      rightLeg: [16, 0, -12],
      leftLeg: [-22, 0, 14],
    },
    { bends: { rightArm: 22, leftArm: 26, rightLeg: 30, leftLeg: 44 } }
  ),
  makePose(
    'pose-sitting',
    'Sitting',
    'Basic',
    {
      head: [5, -10, 0],
      body: [4, 0, 0],
      rightArm: [-20, 0, -6],
      leftArm: [-20, 0, 6],
      rightLeg: [-86, -8, -4],
      leftLeg: [-86, 8, 4],
    },
    { bends: { rightArm: 34, leftArm: 34, rightLeg: 82, leftLeg: 82 } }
  ),
  makePose(
    'pose-flying',
    'Flying (Elytra)',
    'Action',
    {
      head: [-45, 0, 0],
      body: [68, 0, 0],
      rightArm: [18, 0, -16],
      leftArm: [18, 0, 16],
      rightLeg: [14, 0, -4],
      leftLeg: [22, 0, 4],
    },
    { bends: { rightArm: 14, leftArm: 14, rightLeg: 18, leftLeg: 26 } }
  ),
  makePose('pose-looking-up', 'Looking Up', 'Basic', {
    head: [-38, 8, 4],
    body: [-6, 0, 0],
    rightArm: [-14, 0, -8],
    leftArm: [-14, 0, 8],
    rightLeg: [4, 0, 0],
    leftLeg: [-4, 0, 0],
  }),
  makePose('pose-looking-down', 'Looking Down', 'Basic', {
    head: [42, -6, 0],
    body: [12, 0, 0],
    rightArm: [-10, 0, -5],
    leftArm: [-10, 0, 5],
    rightLeg: [0, 0, 0],
    leftLeg: [0, 0, 0],
  }),
  makePose(
    'pose-pointing',
    'Pointing',
    'Action',
    {
      head: [-4, -14, 0],
      body: [4, -12, 0],
      rightArm: [-88, -10, -4],
      leftArm: [14, 0, 10],
      rightLeg: [-10, 0, 0],
      leftLeg: [12, 0, 0],
    },
    { bends: { leftArm: 22, rightLeg: 10, leftLeg: 12 } }
  ),
  makePose(
    'pose-waving',
    'Waving',
    'Basic',
    {
      head: [-4, 10, -8],
      body: [0, 6, 0],
      rightArm: [-138, 0, -28],
      leftArm: [8, 0, 8],
      rightLeg: [-6, 0, 0],
      leftLeg: [6, 0, 0],
    },
    { bends: { rightArm: 36, leftArm: 14 } }
  ),
  makePose(
    'pose-holding-sword',
    'Holding Sword',
    'Holding',
    {
      head: [-4, -12, 0],
      body: [4, -14, 0],
      rightArm: [-42, -14, -10],
      leftArm: [18, 12, 16],
      rightLeg: [-18, -8, -4],
      leftLeg: [18, 8, 4],
    },
    { bends: { rightArm: 38, leftArm: 24, rightLeg: 14, leftLeg: 16 } }
  ),
  makePose(
    'pose-holding-axe',
    'Holding Axe',
    'Holding',
    {
      head: [-6, -10, 0],
      body: [6, -18, 0],
      rightArm: [-108, -18, -22],
      leftArm: [-24, 22, 14],
      rightLeg: [-22, -10, -5],
      leftLeg: [22, 10, 5],
    },
    { bends: { rightArm: 32, leftArm: 36, rightLeg: 18, leftLeg: 20 } }
  ),
  makePose(
    'pose-holding-bow',
    'Holding Bow',
    'Combat',
    {
      head: [0, 28, 0],
      body: [2, 34, 0],
      rightArm: [-68, -18, 0],
      leftArm: [-88, 32, 0],
      rightLeg: [-12, 18, -4],
      leftLeg: [16, 18, 4],
    },
    { bends: { rightArm: 48, leftArm: 12, rightLeg: 14, leftLeg: 16 } }
  ),
  makePose(
    'pose-holding-shield',
    'Holding Shield',
    'Combat',
    {
      head: [4, 12, 0],
      body: [8, 18, 0],
      rightArm: [-28, -12, -14],
      leftArm: [-46, 36, 12],
      rightLeg: [18, 8, -4],
      leftLeg: [-20, 10, 4],
    },
    { bends: { rightArm: 34, leftArm: 42, rightLeg: 16, leftLeg: 18 } }
  ),
  makePose(
    'pose-fighting',
    'Fighting Stance',
    'Combat',
    {
      head: [6, -18, 0],
      body: [12, -22, 0],
      rightArm: [-52, -24, -18],
      leftArm: [-36, 26, 22],
      rightLeg: [-28, -12, -6],
      leftLeg: [28, 14, 6],
    },
    { bends: { rightArm: 46, leftArm: 52, rightLeg: 24, leftLeg: 28 } }
  ),
  makePose(
    'pose-attacking',
    'Sword Slash Attack',
    'Combat',
    {
      head: [-8, -22, -4],
      body: [20, -28, 4],
      rightArm: [-122, -26, -32],
      leftArm: [30, 12, 26],
      rightLeg: [-36, -12, -6],
      leftLeg: [36, 12, 6],
    },
    { bends: { rightArm: 38, leftArm: 42, rightLeg: 28, leftLeg: 36 } }
  ),
  makePose(
    'pose-defending',
    'Defending Block',
    'Combat',
    {
      head: [10, 16, 4],
      body: [14, 24, 0],
      rightArm: [-40, -32, -22],
      leftArm: [-54, 46, 14],
      rightLeg: [24, 12, -8],
      leftLeg: [-26, 12, 8],
    },
    { bends: { rightArm: 44, leftArm: 56, rightLeg: 22, leftLeg: 26 } }
  ),
  makePose('pose-holding-block', 'Holding a Block', 'Holding', {
    head: [6, 0, 0],
    body: [4, 0, 0],
    rightArm: [-56, 16, -6],
    leftArm: [-56, -16, 6],
    rightLeg: [-6, 0, 0],
    leftLeg: [6, 0, 0],
  }),
  makePose('pose-holding-item', 'Holding an Item', 'Holding', {
    head: [4, -10, 0],
    body: [0, -8, 0],
    rightArm: [-52, -8, -8],
    leftArm: [6, 0, 6],
    rightLeg: [-6, 0, 0],
    leftLeg: [6, 0, 0],
  }),
  makePose('pose-surprised', 'Surprised', 'Action', {
    head: [-14, 0, 6],
    body: [-10, 0, 0],
    rightArm: [-122, -24, -42],
    leftArm: [-122, 24, 42],
    rightLeg: [14, 0, -8],
    leftLeg: [-14, 0, 8],
  }),
  makePose('pose-victory', 'Victory Cheer', 'Action', {
    head: [-18, 0, 0],
    body: [-6, 0, 0],
    rightArm: [-162, 0, -26],
    leftArm: [-162, 0, 26],
    rightLeg: [-14, 0, -10],
    leftLeg: [10, 0, 10],
  }),
  // ── VIRAL SMP THUMBNAIL SOLO POSES (SenpaiSpider / PSD1 / Lifesteal / Unstable) ──
  makePose(
    'pose-smp-titan-point',
    'SMP Sword Point (SenpaiSpider)',
    'SMP Thumbnail',
    {
      head: [-8, -16, 4],
      body: [12, -26, 0],
      rightArm: [-92, -14, -8],
      leftArm: [24, 16, 22],
      rightLeg: [-28, -10, -5],
      leftLeg: [26, 10, 5],
    },
    { bends: { rightArm: 14, leftArm: 36, rightLeg: 22, leftLeg: 24 } }
  ),
  makePose(
    'pose-smp-mace-smash',
    'Mace Sky Dive (PSD1)',
    'SMP Thumbnail',
    {
      head: [18, -10, 0],
      body: [28, -24, 6],
      rightArm: [-152, -16, -24],
      leftArm: [-52, 24, 30],
      rightLeg: [-54, -8, -8],
      leftLeg: [28, 8, 10],
    },
    {
      bends: { rightArm: 26, leftArm: 42, rightLeg: 58, leftLeg: 36 },
      characterPositionOffset: [0, 0.35, 0],
    }
  ),
  makePose(
    'pose-smp-betrayed-shock',
    'Betrayed Shock Reaction',
    'SMP Thumbnail',
    {
      head: [-24, 6, 10],
      body: [-16, 4, 0],
      rightArm: [-112, -26, -42],
      leftArm: [-108, 28, 44],
      rightLeg: [-20, -8, -10],
      leftLeg: [18, 8, 10],
    },
    { bends: { rightArm: 52, leftArm: 56, rightLeg: 28, leftLeg: 24 } }
  ),
  makePose(
    'pose-smp-loot-flex',
    'Holding Rare Loot Flex',
    'SMP Thumbnail',
    {
      head: [-6, -12, -4],
      body: [-4, -18, 0],
      rightArm: [-68, -12, -14],
      leftArm: [-54, 22, 16],
      rightLeg: [-14, -8, -4],
      leftLeg: [16, 8, 4],
    },
    { bends: { rightArm: 32, leftArm: 46, rightLeg: 12, leftLeg: 14 } }
  ),
  makePose(
    'pose-smp-backstab-sneak',
    'Trap Ambush Crouch',
    'SMP Thumbnail',
    {
      head: [-14, -10, 0],
      body: [32, -16, 0],
      rightArm: [-58, -18, -16],
      leftArm: [-36, 22, 18],
      rightLeg: [-44, -8, -6],
      leftLeg: [34, 8, 6],
    },
    { bends: { rightArm: 44, leftArm: 52, rightLeg: 52, leftLeg: 46 } }
  ),
  makePose(
    'pose-smp-king-throne',
    'SMP King Power Stance',
    'SMP Thumbnail',
    {
      head: [-10, 8, 0],
      body: [-4, 10, 0],
      rightArm: [-34, -12, -12],
      leftArm: [-18, 18, 14],
      rightLeg: [-12, -6, -6],
      leftLeg: [10, 6, 6],
    },
    { bends: { rightArm: 22, leftArm: 34, rightLeg: 8, leftLeg: 10 } }
  ),
];

// =========================================================================
// Multi-Character Cinematic Scene Poses (Duet, Trio, Squad & Crowd/Army)
// =========================================================================

export type ScenePoseGroupCategory = 'Duet' | 'Trio' | 'Squad' | 'Crowd' | 'Vs Mobs';

export type ScenePoseBoneSpec =
  | Vec3
  | { rotation: Vec3; bend?: number; position?: Vec3 };

export interface ScenePoseMember {
  roleName: string;
  variant?: PlayerVariant;
  suggestedSkinId?: string;
  position: Vec3;
  rotation: Vec3;
  bones: Partial<Record<BoneName, ScenePoseBoneSpec>>;
  armorMaterial?: ArmorMaterial;
  armorEnchanted?: boolean;
  /** Override helmet material (e.g. 'golden' crown on top of diamond/netherite armor!) */
  helmetMaterial?: ArmorMaterial;
  /** Omit helmet so YouTuber face & hair stay fully visible */
  noHelmet?: boolean;
  /** Equip 3D Elytra wings on back */
  elytra?: boolean;
  elytraEnchanted?: boolean;
  rightHandAssetId?: string;
  rightHandEnchanted?: boolean;
  leftHandAssetId?: string;
  leftHandEnchanted?: boolean;
}

export interface ScenePoseMobMember {
  displayName?: string;
  mobType: MobType;
  isBaby?: boolean;
  position: Vec3;
  rotation: Vec3;
  scale?: Vec3;
  posePreset?: MobPosePresetId;
  variantToggle?: boolean;
  stateProgress?: number;
  rightHandAssetId?: string;
  rightHandEnchanted?: boolean;
  leftHandAssetId?: string;
  leftHandEnchanted?: boolean;
}

export interface MultiCharacterScenePose {
  id: string;
  name: string;
  subtitle: string;
  category: ScenePoseGroupCategory;
  members: ScenePoseMember[];
  /** Official 3D Minecraft Mobs participating in Player vs Mobs & Companion scenes */
  mobs?: ScenePoseMobMember[];
  /** Optional instanced background army rally soldiers (e.g. 50 or 88 for true 1v100 thumbnails!) */
  recommendedArmyCrowdCount?: number;
}

export const MULTI_CHARACTER_POSES: MultiCharacterScenePose[] = [
  // ── DUET (2 Characters) ───────────────────────────────────────────────
  {
    id: 'duet-sword-clash',
    name: 'PvP Sword Clash Duel',
    subtitle: '2 Fighters locking enchanted blades face-to-face',
    category: 'Duet',
    members: [
      {
        roleName: 'Hero Left',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-0.95, 0, 0],
        rotation: [0, 82, 0],
        bones: {
          head: [-6, -12, 0],
          body: [14, -22, 0],
          rightArm: [-96, -24, -18],
          leftArm: [-44, 34, 16],
          rightLeg: [-32, -8, -4],
          leftLeg: [28, 10, 6],
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Rival Right',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [0.95, 0, 0],
        rotation: [0, -82, 0],
        bones: {
          head: [-4, 14, 0],
          body: [16, 24, 0],
          rightArm: [-102, 18, -22],
          leftArm: [-42, 28, 14],
          rightLeg: [28, -10, -6],
          leftLeg: [-34, 8, 4],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'totem_of_undying',
      },
    ],
  },
  {
    id: 'duet-hero-chase',
    name: 'Hero Chase / Pursuit',
    subtitle: '1 Runner glancing back while Rival chases behind',
    category: 'Duet',
    members: [
      {
        roleName: 'Runner Ahead',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0.85, 0, 0.45],
        rotation: [0, 68, 0],
        bones: {
          head: [-6, -54, -4],
          body: [20, -10, 0],
          rightArm: [48, 0, -10],
          leftArm: [-54, 12, 10],
          rightLeg: [-52, 0, 0],
          leftLeg: [44, 0, 0],
        },
        rightHandAssetId: 'ender_pearl',
        leftHandAssetId: 'totem_of_undying',
      },
      {
        roleName: 'Pursuer Behind',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-clownpierce',
        position: [-0.85, 0, -0.35],
        rotation: [0, 62, 0],
        bones: {
          head: [-8, 4, 0],
          body: [24, -14, 0],
          rightArm: [-122, -16, -24],
          leftArm: [46, 0, 14],
          rightLeg: [46, 0, 0],
          leftLeg: [-54, 0, 0],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_axe',
        rightHandEnchanted: true,
      },
    ],
  },
  {
    id: 'duet-katappa-backstab',
    name: 'Katappa–Bahubali Backstab',
    subtitle: 'Iconic betrayal: traitor lunging blade from behind',
    category: 'Duet',
    members: [
      {
        roleName: 'Betrayed Hero',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [0.58, 0, 0.25],
        rotation: [0, 62, 0],
        bones: {
          head: [-28, -16, 8],
          body: [-18, -8, 0],
          rightArm: [-24, -18, -42],
          leftArm: [-20, 18, 44],
          rightLeg: [-18, -6, -4],
          leftLeg: [22, 6, 4],
        },
        armorMaterial: 'golden',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
      },
      {
        roleName: 'Traitor Behind',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-dream',
        position: [-0.52, 0, -0.25],
        rotation: [0, 58, 0],
        bones: {
          head: [12, 4, 0],
          body: [24, -18, 0],
          rightArm: [-92, -10, -4],
          leftArm: [28, 12, 18],
          rightLeg: [-36, -8, -4],
          leftLeg: [34, 8, 4],
        },
        armorMaterial: 'netherite',
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
      },
    ],
  },
  {
    id: 'duet-shield-clash',
    name: 'Shield Block vs Heavy Mace',
    subtitle: 'Defender bracing shield against leaping Mace strike',
    category: 'Duet',
    members: [
      {
        roleName: 'Shield Defender',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-gamerfleet',
        position: [-0.88, 0, 0.08],
        rotation: [0, 78, 0],
        bones: {
          head: [-16, 10, 0],
          body: [14, 24, 0],
          rightArm: [-36, -24, -18],
          leftArm: [-68, 42, 14],
          rightLeg: [22, 10, -6],
          leftLeg: [-28, 10, 6],
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'diamond_sword',
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Mace Striker',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-flamefrags',
        position: [0.92, 0.38, -0.05],
        rotation: [0, -84, 0],
        bones: {
          head: [18, -8, 0],
          body: [24, -22, 0],
          rightArm: [-144, -18, -20],
          leftArm: [-42, 22, 26],
          rightLeg: [-48, -6, -6],
          leftLeg: [26, 6, 8],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'mace',
        rightHandEnchanted: true,
        leftHandAssetId: 'wind_charge',
      },
    ],
  },
  {
    id: 'duet-senpai-trap-betrayal',
    name: 'SenpaiSpider Trap Betrayal',
    subtitle: 'Mastermind pointing enchanted blade down at trapped rival',
    category: 'Duet',
    members: [
      {
        roleName: 'Trap Mastermind',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-0.95, 0.35, -0.2],
        rotation: [0, 58, 0],
        bones: {
          head: [18, -10, 0],
          body: [12, -22, 0],
          rightArm: { rotation: [-78, -14, -10], bend: 18 },
          leftArm: { rotation: [18, 14, 18], bend: 32 },
          rightLeg: { rotation: [-24, -8, -4], bend: 20 },
          leftLeg: { rotation: [22, 8, 4], bend: 22 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'totem_of_undying',
      },
      {
        roleName: 'Trapped Victim',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0.85, 0, 0.35],
        rotation: [0, -64, 0],
        bones: {
          head: [-30, 8, 8],
          body: [-14, 10, 0],
          rightArm: { rotation: [-108, -22, -38], bend: 54 },
          leftArm: { rotation: [-102, 24, 38], bend: 54 },
          rightLeg: { rotation: [-22, -8, -8], bend: 30 },
          leftLeg: { rotation: [18, 8, 8], bend: 26 },
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'ender_pearl',
      },
    ],
  },
  {
    id: 'duet-psd1-mace-clutch',
    name: 'PSD1 Mace Sky Clutch',
    subtitle: 'Airborne Mace dive with Wind Charge over braced defender',
    category: 'Duet',
    members: [
      {
        roleName: 'Sky Diver (PSD1)',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [-0.72, 0.72, -0.15],
        rotation: [0, 74, 0],
        bones: {
          head: [22, -8, 0],
          body: [26, -24, 6],
          rightArm: { rotation: [-152, -18, -22], bend: 26 },
          leftArm: { rotation: [-48, 22, 28], bend: 40 },
          rightLeg: { rotation: [-54, -8, -8], bend: 56 },
          leftLeg: { rotation: [28, 8, 10], bend: 36 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'mace',
        rightHandEnchanted: true,
        leftHandAssetId: 'wind_charge',
      },
      {
        roleName: 'Ground Defender',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-flamefrags',
        position: [0.85, 0, 0.2],
        rotation: [0, -76, 0],
        bones: {
          head: [-34, 12, 0],
          body: [10, 22, 0],
          rightArm: { rotation: [-44, -18, -14], bend: 38 },
          leftArm: { rotation: [-88, 36, 16], bend: 42 },
          rightLeg: { rotation: [22, 10, -6], bend: 24 },
          leftLeg: { rotation: [-28, 10, 6], bend: 28 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
  },

  // ── TRIO (3 Characters) ───────────────────────────────────────────────
  {
    id: 'trio-smp-heroes',
    name: 'SMP Trio Hero Squad',
    subtitle: 'Center Leader + 2 Flanking Heroes thumbnail formation',
    category: 'Trio',
    members: [
      {
        roleName: 'Leader Center',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0, 0, 0.42],
        rotation: [0, 0, 0],
        bones: {
          head: [-4, -8, 0],
          body: [6, -12, 0],
          rightArm: [-52, -16, -12],
          leftArm: [-42, 34, 14],
          rightLeg: [-18, -6, -4],
          leftLeg: [18, 6, 4],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Left Flanker',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-1.32, 0, -0.25],
        rotation: [0, -24, 0],
        bones: {
          head: [-4, 18, 0],
          body: [10, 14, 0],
          rightArm: [-106, -16, -20],
          leftArm: [18, 12, 16],
          rightLeg: [-22, -8, -4],
          leftLeg: [22, 8, 4],
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'diamond_axe',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Right Flanker',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [1.32, 0, -0.25],
        rotation: [0, 24, 0],
        bones: {
          head: [-6, -18, 0],
          body: [8, -16, 0],
          rightArm: [-78, -14, -14],
          leftArm: [-36, 20, 18],
          rightLeg: [-20, -6, -4],
          leftLeg: [22, 6, 4],
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'trident',
        rightHandEnchanted: true,
        leftHandAssetId: 'totem_of_undying',
      },
    ],
  },
  {
    id: 'trio-ambush-2v1',
    name: '2v1 Ambush Fight',
    subtitle: 'Lone Defender surrounded by 2 attackers closing in',
    category: 'Trio',
    members: [
      {
        roleName: 'Lone Hero',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0, 0, 0.25],
        rotation: [0, 8, 0],
        bones: {
          head: [4, -16, 0],
          body: [10, -18, 0],
          rightArm: [-64, -22, -16],
          leftArm: [-52, 40, 14],
          rightLeg: [-24, -10, -5],
          leftLeg: [24, 10, 5],
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Left Attacker',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-clownpierce',
        position: [-1.45, 0, -0.1],
        rotation: [0, 74, 0],
        bones: {
          head: [-6, -10, 0],
          body: [18, -20, 0],
          rightArm: [-116, -22, -24],
          leftArm: [24, 12, 20],
          rightLeg: [-32, -8, -4],
          leftLeg: [30, 8, 4],
        },
        armorMaterial: 'netherite',
        rightHandAssetId: 'netherite_axe',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Right Attacker',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-wemmbu',
        position: [1.45, 0, -0.1],
        rotation: [0, -74, 0],
        bones: {
          head: [-4, 14, 0],
          body: [14, 18, 0],
          rightArm: [-84, -16, -10],
          leftArm: [-44, 24, 16],
          rightLeg: [-28, -8, -4],
          leftLeg: [28, 8, 4],
        },
        armorMaterial: 'iron',
        rightHandAssetId: 'netherite_sword',
      },
    ],
  },
  {
    id: 'trio-lifesteal-heart-exec',
    name: 'Lifesteal Heart Execution',
    subtitle: 'Center Executioner towering with axe between two SMP rivals',
    category: 'Trio',
    members: [
      {
        roleName: 'Executioner Center',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-clownpierce',
        position: [0, 0.15, 0.45],
        rotation: [0, 0, 0],
        bones: {
          head: [-8, -6, 0],
          body: [10, -18, 0],
          rightArm: { rotation: [-118, -18, -22], bend: 30 },
          leftArm: { rotation: [-46, 22, 16], bend: 38 },
          rightLeg: { rotation: [-24, -8, -4], bend: 20 },
          leftLeg: { rotation: [22, 8, 4], bend: 22 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'totem_of_undying',
      },
      {
        roleName: 'Left Challenger',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-1.45, 0, -0.25],
        rotation: [0, 38, 0],
        bones: {
          head: [-6, -16, 0],
          body: [14, -18, 0],
          rightArm: { rotation: [-76, -16, -12], bend: 34 },
          leftArm: { rotation: [-44, 34, 14], bend: 44 },
          rightLeg: { rotation: [-24, -8, -4], bend: 22 },
          leftLeg: { rotation: [24, 8, 4], bend: 24 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Right Challenger',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [1.45, 0, -0.25],
        rotation: [0, -38, 0],
        bones: {
          head: [-6, 16, 0],
          body: [14, 18, 0],
          rightArm: { rotation: [-88, -14, -14], bend: 28 },
          leftArm: { rotation: [-40, 24, 18], bend: 40 },
          rightLeg: { rotation: [-24, -8, -4], bend: 22 },
          leftLeg: { rotation: [24, 8, 4], bend: 24 },
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'mace',
        rightHandEnchanted: true,
        leftHandAssetId: 'ender_pearl',
      },
    ],
  },
  {
    id: 'trio-smp-king-guards',
    name: 'SMP King & Twin Guards',
    subtitle: 'Regal SMP Sovereign center with two armored royal guards',
    category: 'Trio',
    members: [
      {
        roleName: 'SMP Sovereign',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [0, 0.2, 0.35],
        rotation: [0, 0, 0],
        bones: {
          head: [-10, 6, 0],
          body: [-4, 8, 0],
          rightArm: { rotation: [-38, -12, -10], bend: 24 },
          leftArm: { rotation: [-16, 18, 14], bend: 32 },
          rightLeg: { rotation: [-12, -6, -4], bend: 10 },
          leftLeg: { rotation: [10, 6, 4], bend: 10 },
        },
        armorMaterial: 'golden',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Left Royal Guard',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [-1.35, 0, -0.35],
        rotation: [0, 18, 0],
        bones: {
          head: [0, -12, 0],
          body: [4, -10, 0],
          rightArm: { rotation: [-52, -10, -8], bend: 26 },
          leftArm: { rotation: [-48, 36, 12], bend: 40 },
          rightLeg: [-10, 0, -3],
          leftLeg: [10, 0, 3],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_axe',
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Right Royal Guard',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-wemmbu',
        position: [1.35, 0, -0.35],
        rotation: [0, -18, 0],
        bones: {
          head: [0, 12, 0],
          body: [4, 10, 0],
          rightArm: { rotation: [-52, -10, -8], bend: 26 },
          leftArm: { rotation: [-48, 36, 12], bend: 40 },
          rightLeg: [-10, 0, -3],
          leftLeg: [10, 0, 3],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'trident',
        leftHandAssetId: 'shield',
      },
    ],
  },

  // ── SQUAD (4 Characters) ──────────────────────────────────────────────
  {
    id: 'squad-2v2-showdown',
    name: '2v2 SMP Clan Showdown',
    subtitle: '4 Warriors squared off in a 2v2 battle standoff',
    category: 'Squad',
    members: [
      {
        roleName: 'Team A Lead',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-1.15, 0, 0.42],
        rotation: [0, 68, 0],
        bones: {
          head: [-4, -10, 0],
          body: [12, -18, 0],
          rightArm: [-78, -20, -14],
          leftArm: [-46, 36, 12],
          rightLeg: [-24, -8, -4],
          leftLeg: [24, 8, 4],
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Team A Support',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-1.95, 0, -0.45],
        rotation: [0, 64, 0],
        bones: {
          head: [0, 22, 0],
          body: [4, 26, 0],
          rightArm: [-68, -16, 0],
          leftArm: [-86, 30, 0],
          rightLeg: [-14, 12, -4],
          leftLeg: [16, 12, 4],
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'bow',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Team B Lead',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [1.15, 0, 0.42],
        rotation: [0, -68, 0],
        bones: {
          head: [-6, 12, 0],
          body: [14, 20, 0],
          rightArm: [-106, -18, -22],
          leftArm: [-42, 32, 14],
          rightLeg: [-26, -8, -4],
          leftLeg: [26, 8, 4],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Team B Support',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-yessmartypie',
        position: [1.95, 0, -0.45],
        rotation: [0, -64, 0],
        bones: {
          head: [-4, 16, 0],
          body: [10, 14, 0],
          rightArm: [-74, -14, -12],
          leftArm: [-24, 16, 18],
          rightLeg: [-20, -6, -4],
          leftLeg: [20, 6, 4],
        },
        armorMaterial: 'netherite',
        rightHandAssetId: 'trident',
        rightHandEnchanted: true,
      },
    ],
  },

  // ── CROWD / ARMY (5–8 Characters) ─────────────────────────────────────
  {
    id: 'crowd-king-guards',
    name: 'King & Royal Guards',
    subtitle: 'Center Sovereign flanked by 4 armored Royal Guards',
    category: 'Crowd',
    members: [
      {
        roleName: 'King Center',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [0, 0, 0.65],
        rotation: [0, 0, 0],
        bones: {
          head: [-6, 0, 0],
          body: [2, -8, 0],
          rightArm: [-52, -10, -10],
          leftArm: [12, 6, 10],
          rightLeg: [-10, -4, -3],
          leftLeg: [10, 4, 3],
        },
        armorMaterial: 'golden',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
      },
      ...([-1.35, 1.35, -2.4, 2.4] as const).map((x, idx): ScenePoseMember => ({
        roleName: `Royal Guard ${idx + 1}`,
        variant: 'classic',
        suggestedSkinId: idx % 2 === 0 ? 'builtin-skin-explorer' : 'builtin-skin-steve',
        position: [x, 0, idx < 2 ? -0.35 : -1.1],
        rotation: [0, x < 0 ? 12 : -12, 0],
        bones: {
          head: [0, x < 0 ? -8 : 8, 0],
          body: [4, x < 0 ? -6 : 6, 0],
          rightArm: [-44, -8, -8],
          leftArm: [-46, 36, 12],
          rightLeg: [-8, 0, -2],
          leftLeg: [8, 0, 2],
        },
        armorMaterial: 'iron',
        rightHandAssetId: 'iron_sword',
        leftHandAssetId: 'shield',
      })),
    ],
  },
  {
    id: 'crowd-heroes-army',
    name: 'Two Main Heroes & Soldier Army',
    subtitle: '2 Main Heroes Left & Right + 6 Armored Soldiers behind',
    category: 'Crowd',
    members: [
      // 2 Foreground Main Heroes (Left & Right)
      {
        roleName: 'Main Hero Left',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-1.45, 0, 1.15],
        rotation: [0, 18, 0],
        bones: {
          head: [-6, -12, 0],
          body: [8, -16, 0],
          rightArm: [-68, -18, -14],
          leftArm: [-46, 34, 14],
          rightLeg: [-22, -8, -4],
          leftLeg: [20, 8, 4],
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Main Hero Right',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [1.45, 0, 1.15],
        rotation: [0, -18, 0],
        bones: {
          head: [-6, 12, 0],
          body: [8, 16, 0],
          rightArm: [-104, -16, -20],
          leftArm: [-44, 34, 14],
          rightLeg: [-20, -8, -4],
          leftLeg: [22, 8, 4],
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'totem_of_undying',
      },
      // Front Army Rank (4 Armored Soldiers)
      ...([-2.25, -0.75, 0.75, 2.25] as const).map((x, idx): ScenePoseMember => ({
        roleName: `Army Soldier ${idx + 1}`,
        variant: 'classic',
        suggestedSkinId: idx % 2 === 0 ? 'builtin-skin-explorer' : 'builtin-skin-steve',
        position: [x, 0, -0.55],
        rotation: [0, x < 0 ? 6 : -6, 0],
        bones: {
          head: [-2, 0, 0],
          body: [8, -10, 0],
          rightArm: [-58 - (idx % 2) * 14, -12, -10],
          leftArm: [-46, 36, 12],
          rightLeg: [-16, -4, -3],
          leftLeg: [16, 4, 3],
        },
        armorMaterial: 'iron',
        rightHandAssetId: idx % 2 === 0 ? 'iron_sword' : 'iron_axe',
        leftHandAssetId: 'shield',
      })),
      // Back Army Rank (2 Armored Soldiers)
      ...([-1.5, 1.5] as const).map((x, idx): ScenePoseMember => ({
        roleName: `Army Soldier ${idx + 5}`,
        variant: 'classic',
        suggestedSkinId: 'builtin-skin-explorer',
        position: [x, 0, -1.65],
        rotation: [0, x < 0 ? 8 : -8, 0],
        bones: {
          head: [-4, 0, 0],
          body: [6, -12, 0],
          rightArm: [-112, -14, -16],
          leftArm: [-42, 34, 12],
          rightLeg: [-14, -4, -3],
          leftLeg: [14, 4, 3],
        },
        armorMaterial: 'chainmail',
        rightHandAssetId: 'iron_sword',
        leftHandAssetId: 'shield',
      })),
    ],
  },
  {
    id: 'crowd-unstable-1v4-bridge',
    name: 'Unstable SMP 1v4 Bridge Stand',
    subtitle: 'Lone Hero facing 4 charging SMP hunters on a war bridge',
    category: 'Crowd',
    members: [
      {
        roleName: 'Lone Bridge Hero',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-wemmbu',
        position: [0, 0, 1.35],
        rotation: [0, 180, 0],
        bones: {
          head: [-6, -12, 0],
          body: [12, -20, 0],
          rightArm: { rotation: [-76, -18, -14], bend: 32 },
          leftArm: { rotation: [-48, 34, 14], bend: 42 },
          rightLeg: { rotation: [-24, -8, -4], bend: 22 },
          leftLeg: { rotation: [24, 8, 4], bend: 22 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      ...(
        [
          [-1.35, -0.55, 'builtin-yt-flamefrags', 'netherite_sword'],
          [1.35, -0.55, 'builtin-yt-clownpierce', 'netherite_axe'],
          [-0.75, -1.55, 'builtin-yt-senpaispider', 'mace'],
          [0.75, -1.55, 'builtin-yt-psd1', 'trident'],
        ] as const
      ).map(([x, z, skin, weapon], idx): ScenePoseMember => ({
        roleName: `Bridge Hunter ${idx + 1}`,
        variant: 'classic',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, x < 0 ? 14 : -14, 0],
        bones: {
          head: [-6, 0, 0],
          body: [18, -12, 0],
          rightArm: { rotation: [-112 + (idx % 2) * 18, -16, -18], bend: 36 },
          leftArm: { rotation: [28, 10, 18], bend: 40 },
          rightLeg: { rotation: [-34, -4, -3], bend: 28 },
          leftLeg: { rotation: [30, 4, 3], bend: 32 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: idx < 2,
        rightHandAssetId: weapon,
        rightHandEnchanted: true,
      })),
    ],
  },

  // ── VIRAL YOUTUBE THUMBNAIL REFERENCE SCENES (Duet / Trio / Squad / Crowd) ──
  {
    id: 'duet-sky-elytra-dogfight',
    name: 'Sky Elytra Mace Dogfight',
    subtitle: 'Mid-air Elytra dive clash high in the clouds with Mace & Trident',
    category: 'Duet',
    members: [
      {
        roleName: 'Elytra Ace (Left)',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-1.05, 1.35, 0.25],
        rotation: [18, 56, -12],
        bones: {
          head: [-24, -14, 6],
          body: [26, -18, 0],
          rightArm: { rotation: [-146, -20, -18], bend: 24 },
          leftArm: { rotation: [-58, 28, 30], bend: 38 },
          rightLeg: { rotation: [34, -6, -6], bend: 40 },
          leftLeg: { rotation: [54, 6, 8], bend: 52 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        noHelmet: true,
        elytra: true,
        elytraEnchanted: true,
        rightHandAssetId: 'mace',
        rightHandEnchanted: true,
        leftHandAssetId: 'wind_charge',
      },
      {
        roleName: 'Sky Rival (Right)',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [1.15, 0.95, -0.15],
        rotation: [-12, -62, 10],
        bones: {
          head: [-18, 16, -6],
          body: [18, 22, 0],
          rightArm: { rotation: [-112, 18, -24], bend: 32 },
          leftArm: { rotation: [-72, 34, 18], bend: 40 },
          rightLeg: { rotation: [-32, -8, -4], bend: 36 },
          leftLeg: { rotation: [42, 8, 6], bend: 44 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        elytra: true,
        rightHandAssetId: 'trident',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
  },
  {
    id: 'trio-forest-disc-battle',
    name: 'Forest Disc & Action Trio',
    subtitle: 'Center hero lunging with glowing Discs flanked by 2 leaping rivals',
    category: 'Trio',
    members: [
      {
        roleName: 'Center Action Hero',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0, 0, 0.72],
        rotation: [0, -8, -6],
        bones: {
          head: [4, 10, 6],
          body: [14, -22, -4],
          rightArm: { rotation: [-84, 34, -28], bend: 44 },
          leftArm: { rotation: [-132, -16, 48], bend: 18 },
          rightLeg: { rotation: [-24, -10, -10], bend: 18 },
          leftLeg: { rotation: [28, 12, 12], bend: 24 },
        },
        rightHandAssetId: 'music_disc_pigstep',
        rightHandEnchanted: true,
        leftHandAssetId: 'music_disc_cat',
        leftHandEnchanted: true,
      },
      {
        roleName: 'Left Flank Rival',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-1.85, 0.12, -0.35],
        rotation: [0, 32, 8],
        bones: {
          head: [-6, -16, -4],
          body: [16, 20, 6],
          rightArm: { rotation: [-78, -22, -18], bend: 42 },
          leftArm: { rotation: [-46, 26, 24], bend: 36 },
          rightLeg: { rotation: [-30, -8, -6], bend: 28 },
          leftLeg: { rotation: [26, 8, 8], bend: 26 },
        },
        rightHandAssetId: 'music_disc_cat',
        rightHandEnchanted: true,
        leftHandAssetId: 'ender_pearl',
      },
      {
        roleName: 'Right Crowned Rival',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [1.82, 0.15, -0.32],
        rotation: [0, -34, -8],
        bones: {
          head: [-8, 16, 4],
          body: [18, -22, -6],
          rightArm: { rotation: [-88, -14, -22], bend: 40 },
          leftArm: { rotation: [-58, 30, 20], bend: 46 },
          rightLeg: { rotation: [24, -8, -6], bend: 24 },
          leftLeg: { rotation: [-32, 8, 8], bend: 30 },
        },
        helmetMaterial: 'golden',
        rightHandAssetId: 'music_disc_pigstep',
        rightHandEnchanted: true,
        leftHandAssetId: 'netherite_sword',
        leftHandEnchanted: true,
      },
    ],
  },
  {
    id: 'trio-nether-portal-heist',
    name: 'Nether Portal Relic Heist',
    subtitle: 'Runner escaping with God Apple while 2 Netherite hunters sprint behind',
    category: 'Trio',
    members: [
      {
        roleName: 'Relic Runner',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-dream',
        position: [0.15, 0, 1.15],
        rotation: [0, 14, 0],
        bones: {
          head: [-4, 38, 0],
          body: [20, 12, 0],
          rightArm: { rotation: [-92, -14, -18], bend: 38 },
          leftArm: { rotation: [42, 10, 16], bend: 48 },
          rightLeg: { rotation: [-46, -4, -3], bend: 34 },
          leftLeg: { rotation: [44, 4, 3], bend: 44 },
        },
        rightHandAssetId: 'enchanted_golden_apple',
        rightHandEnchanted: true,
        leftHandAssetId: 'ender_pearl',
      },
      {
        roleName: 'Netherite Hunter 1',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-clownpierce',
        position: [-1.15, 0, -0.65],
        rotation: [0, 22, 0],
        bones: {
          head: [6, -8, 0],
          body: [24, -18, 0],
          rightArm: { rotation: [-124, -16, -20], bend: 28 },
          leftArm: { rotation: [38, 12, 18], bend: 40 },
          rightLeg: { rotation: [-42, -4, -3], bend: 32 },
          leftLeg: { rotation: [38, 4, 3], bend: 36 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_axe',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Netherite Hunter 2',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-flamefrags',
        position: [1.18, 0, -0.85],
        rotation: [0, -18, 0],
        bones: {
          head: [4, 10, 0],
          body: [22, 16, 0],
          rightArm: { rotation: [-108, -14, -18], bend: 34 },
          leftArm: { rotation: [-42, 26, 16], bend: 38 },
          rightLeg: { rotation: [38, -4, -3], bend: 34 },
          leftLeg: { rotation: [-42, 4, 3], bend: 32 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
  },
  {
    id: 'squad-cliff-1v3-ambush',
    name: '1v3 High-Ground Cliff Ambush',
    subtitle: 'Foreground Elytra hero with Mace vs 3 crowned cliff kings with Spears',
    category: 'Squad',
    members: [
      {
        roleName: 'Lone Challenger (Low)',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-wemmbu',
        position: [-1.55, 0, 2.35],
        rotation: [0, 146, 0],
        bones: {
          head: [-22, -16, 0],
          body: [12, -18, 0],
          rightArm: { rotation: [-68, -24, -18], bend: 28 },
          leftArm: { rotation: [18, 12, 18], bend: 26 },
          rightLeg: { rotation: [-20, -6, -4], bend: 18 },
          leftLeg: { rotation: [18, 6, 4], bend: 20 },
        },
        elytra: true,
        rightHandAssetId: 'mace',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Cliff King Left',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-gamerfleet',
        position: [-0.35, 2.0, -0.55],
        rotation: [0, -18, 0],
        bones: {
          head: [18, 12, 0],
          body: [8, -12, 0],
          rightArm: { rotation: [-74, -16, -24], bend: 28 },
          leftArm: { rotation: [-46, 32, 16], bend: 36 },
          rightLeg: { rotation: [-14, -6, -4], bend: 14 },
          leftLeg: { rotation: [14, 6, 4], bend: 14 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        rightHandAssetId: 'golden_spear',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Cliff King Center',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [1.05, 2.0, -0.85],
        rotation: [0, -24, 0],
        bones: {
          head: [22, 8, 0],
          body: [6, 0, 0],
          rightArm: { rotation: [-58, -14, -16], bend: 24 },
          leftArm: { rotation: [-48, 36, 14], bend: 38 },
          rightLeg: { rotation: [-10, -4, -3], bend: 10 },
          leftLeg: { rotation: [12, 4, 3], bend: 10 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        rightHandAssetId: 'diamond_spear',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Cliff King Right',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [2.45, 2.0, -0.95],
        rotation: [0, -32, 0],
        bones: {
          head: [20, 14, 0],
          body: [10, 14, 0],
          rightArm: { rotation: [-72, -10, -18], bend: 26 },
          leftArm: { rotation: [-44, 28, 16], bend: 36 },
          rightLeg: { rotation: [-16, -6, -4], bend: 14 },
          leftLeg: { rotation: [16, 6, 4], bend: 14 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        noHelmet: true,
        rightHandAssetId: 'iron_spear',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
  },
  {
    id: 'squad-stronghold-spyglass',
    name: 'Stronghold Spyglass Ambush',
    subtitle: 'Explorer leaning over lava while 2 elevated scouts aim Spyglasses',
    category: 'Squad',
    members: [
      {
        roleName: 'Lava Edge Peeker',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-2.35, 0, 1.25],
        rotation: [0, 74, 0],
        bones: {
          head: [18, -14, 4],
          body: [34, 8, 0],
          rightArm: { rotation: [14, -6, -12], bend: 16 },
          leftArm: { rotation: [16, 6, 12], bend: 16 },
          rightLeg: { rotation: [-10, -2, -2], bend: 8 },
          leftLeg: { rotation: [8, 2, 2], bend: 8 },
        },
      },
      {
        roleName: 'Portal Spyglass Scout',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [-1.45, 2.0, -1.55],
        rotation: [0, 16, 0],
        bones: {
          head: [10, -6, 0],
          body: [4, -4, 0],
          rightArm: { rotation: [-88, 10, -4], bend: 24 },
          leftArm: { rotation: [6, 4, 8], bend: 10 },
          rightLeg: { rotation: [-4, 0, -2], bend: 6 },
          leftLeg: { rotation: [4, 0, 2], bend: 6 },
        },
        rightHandAssetId: 'spyglass',
      },
      {
        roleName: 'Diamond Pedestal Scout',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-yessmartypie',
        position: [1.45, 2.0, -0.45],
        rotation: [0, -14, 0],
        bones: {
          head: [8, 6, 0],
          body: [4, 6, 0],
          rightArm: { rotation: [-88, 10, -4], bend: 24 },
          leftArm: { rotation: [8, 4, 10], bend: 10 },
          rightLeg: { rotation: [-4, 0, -2], bend: 6 },
          leftLeg: { rotation: [4, 0, 2], bend: 6 },
        },
        rightHandAssetId: 'spyglass',
      },
      {
        roleName: 'Stair Guard King',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-gamerfleet',
        position: [2.75, 1.0, 1.12],
        rotation: [0, -24, 0],
        bones: {
          head: [-4, 12, 0],
          body: [2, 8, 0],
          rightArm: { rotation: [-14, -8, -14], bend: 12 },
          leftArm: { rotation: [-14, 8, 14], bend: 12 },
          rightLeg: { rotation: [-6, 0, -2], bend: 6 },
          leftLeg: { rotation: [6, 0, 2], bend: 6 },
        },
        helmetMaterial: 'golden',
      },
    ],
  },
  {
    id: 'squad-secret-vault-stealth',
    name: 'Secret Vault Stealth Raid',
    subtitle: '1 stealth player hiding on the chest ledge above 3 armed vault raiders',
    category: 'Squad',
    members: [
      {
        roleName: 'Hidden Ledge Spy',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-2.85, 2.25, 0.35],
        rotation: [78, 86, -8],
        bones: {
          head: [-68, -18, 8],
          body: [8, 0, 0],
          rightArm: { rotation: [-24, -10, -18], bend: 32 },
          leftArm: { rotation: [-20, 10, 18], bend: 32 },
          rightLeg: { rotation: [6, -4, -4], bend: 18 },
          leftLeg: { rotation: [12, 4, 4], bend: 22 },
        },
      },
      {
        roleName: 'Vault Raider 1',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-clownpierce',
        position: [-0.35, 0, -0.45],
        rotation: [0, 32, 0],
        bones: {
          head: [-8, -14, 0],
          body: [8, -8, 0],
          rightArm: { rotation: [-54, -14, -14], bend: 28 },
          leftArm: { rotation: [16, 8, 12], bend: 20 },
          rightLeg: { rotation: [-22, -4, -3], bend: 18 },
          leftLeg: { rotation: [22, 4, 3], bend: 18 },
        },
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Vault Raider 2',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [1.15, 0, 0.55],
        rotation: [0, 18, 0],
        bones: {
          head: [-12, -16, 0],
          body: [10, -10, 0],
          rightArm: { rotation: [-62, -16, -16], bend: 30 },
          leftArm: { rotation: [18, 10, 14], bend: 24 },
          rightLeg: { rotation: [20, -4, -3], bend: 16 },
          leftLeg: { rotation: [-24, 4, 3], bend: 18 },
        },
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Vault Raider 3',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-flamefrags',
        position: [2.45, 0, -0.35],
        rotation: [0, -24, 0],
        bones: {
          head: [-6, 18, 0],
          body: [8, 12, 0],
          rightArm: { rotation: [-58, -12, -14], bend: 26 },
          leftArm: { rotation: [14, 8, 12], bend: 18 },
          rightLeg: { rotation: [-18, -4, -3], bend: 16 },
          leftLeg: { rotation: [18, 4, 3], bend: 16 },
        },
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
      },
    ],
  },
  {
    id: 'squad-atlantis-trident-charge',
    name: 'Ocean King Trident Assault',
    subtitle: 'Crowned Ocean King surging forward with Enchanted Trident & 3 swimmers',
    category: 'Squad',
    members: [
      {
        roleName: 'Atlantis Ocean King',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [0, 0.88, 0.85],
        rotation: [16, -8, -4],
        bones: {
          head: [-14, 8, 4],
          body: [18, -16, 0],
          rightArm: { rotation: [-78, -22, -24], bend: 36 },
          leftArm: { rotation: [-46, 20, 26], bend: 34 },
          rightLeg: { rotation: [24, -6, -6], bend: 32 },
          leftLeg: { rotation: [42, 6, 6], bend: 46 },
        },
        helmetMaterial: 'golden',
        rightHandAssetId: 'trident',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Trident Diver Left-Top',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-2.15, 1.35, -0.55],
        rotation: [26, 46, -24],
        bones: {
          head: [-20, -18, 8],
          body: [28, -14, -8],
          rightArm: { rotation: [-138, -14, -22], bend: 24 },
          leftArm: { rotation: [-54, 24, 32], bend: 38 },
          rightLeg: { rotation: [38, -6, -6], bend: 40 },
          leftLeg: { rotation: [56, 6, 8], bend: 50 },
        },
        rightHandAssetId: 'trident',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Trident Diver Right-Top',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [2.15, 1.38, -0.45],
        rotation: [24, -48, 22],
        bones: {
          head: [-18, 18, -8],
          body: [26, 16, 8],
          rightArm: { rotation: [-134, 16, -24], bend: 26 },
          leftArm: { rotation: [-58, -18, 30], bend: 36 },
          rightLeg: { rotation: [52, -6, -8], bend: 48 },
          leftLeg: { rotation: [34, 6, 6], bend: 38 },
        },
        rightHandAssetId: 'trident',
        rightHandEnchanted: true,
      },
      {
        roleName: 'Trident Swimmer Low-Left',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-2.35, 0.05, 0.35],
        rotation: [12, 54, -14],
        bones: {
          head: [-14, -16, 4],
          body: [22, -18, 0],
          rightArm: { rotation: [-112, -14, -18], bend: 30 },
          leftArm: { rotation: [24, 14, 22], bend: 36 },
          rightLeg: { rotation: [-26, -6, -4], bend: 30 },
          leftLeg: { rotation: [36, 6, 6], bend: 40 },
        },
        rightHandAssetId: 'trident',
        rightHandEnchanted: true,
      },
    ],
  },
  {
    id: 'crowd-bedrock-bridge-chase',
    name: 'Bedrock Sky Bridge Chase',
    subtitle: 'Leader sprinting ahead with Glowing Spear while 4 SMP rivals chase in line',
    category: 'Crowd',
    members: [
      {
        roleName: 'Bridge Leader',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-dream',
        position: [-0.35, 0, 2.35],
        rotation: [0, 12, 0],
        bones: {
          head: [-4, -8, 0],
          body: [16, -12, 0],
          rightArm: { rotation: [-68, -22, -22], bend: 24 },
          leftArm: { rotation: [42, 10, 14], bend: 44 },
          rightLeg: { rotation: [-46, -4, -3], bend: 30 },
          leftLeg: { rotation: [44, 4, 3], bend: 42 },
        },
        helmetMaterial: 'golden',
        rightHandAssetId: 'diamond_spear',
        rightHandEnchanted: true,
      },
      ...(
        [
          [0.05, 0.55, 'builtin-yt-technoblade', 'golden'],
          [0.25, -1.05, 'builtin-yt-senpaispider', undefined],
          [0.4, -2.65, 'builtin-yt-psd1', undefined],
          [0.55, -4.25, 'builtin-yt-flamefrags', undefined],
        ] as const
      ).map(([x, z, skin, crown], idx): ScenePoseMember => ({
        roleName: `Bridge Chaser ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, 14, -4 + (idx % 2) * 8],
        bones: {
          head: [4, -6, 0],
          body: [22, -8, 0],
          rightArm: { rotation: idx % 2 === 0 ? [-62, -12, -16] : [48, -8, -14], bend: 38 },
          leftArm: { rotation: idx % 2 === 0 ? [48, 8, 14] : [-62, 12, 16], bend: 38 },
          rightLeg: { rotation: idx % 2 === 0 ? [-46, 0, -2] : [44, 0, -2], bend: 34 },
          leftLeg: { rotation: idx % 2 === 0 ? [44, 0, 2] : [-46, 0, 2], bend: 34 },
        },
        ...(crown ? { helmetMaterial: crown } : {}),
      })),
    ],
  },
  {
    id: 'crowd-imposter-mystery-circle',
    name: "Who's The Imposter? Circle",
    subtitle: '5 tense suspects surrounding 1 fallen king on the grass (1 armed Imposter)',
    category: 'Crowd',
    members: [
      // Fallen King lying flat on back in center foreground
      {
        roleName: 'Fallen King',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [0, 0.24, 1.35],
        rotation: [-90, 86, 0],
        bones: {
          head: [0, 8, 10],
          body: [0, 0, 0],
          rightArm: { rotation: [-10, 0, -48], bend: 14 },
          leftArm: { rotation: [8, 0, 52], bend: 16 },
          rightLeg: { rotation: [0, 0, -14], bend: 10 },
          leftLeg: { rotation: [0, 0, 18], bend: 12 },
        },
        helmetMaterial: 'golden',
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
      },
      // 5 Semicircle Suspects looking down suspiciously
      ...(
        [
          [-2.35, 1.05, 58, 'builtin-yt-flamefrags', false, undefined],
          [-1.35, -0.45, 28, 'builtin-yt-clownpierce', false, 'golden'],
          [0, -0.85, 0, 'builtin-yt-gamerfleet', true, undefined],
          [1.35, -0.45, -28, 'builtin-yt-psd1', false, undefined],
          [2.35, 1.05, -58, 'builtin-yt-senpaispider', false, undefined],
        ] as const
      ).map(([x, z, rotY, skin, isImposter, crown], idx): ScenePoseMember => ({
        roleName: isImposter ? 'Suspect (Imposter)' : `Suspect ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, rotY, 0],
        bones: {
          head: [26, rotY > 15 ? -10 : rotY < -15 ? 10 : 0, 0],
          body: [8, 0, 0],
          rightArm: isImposter
            ? { rotation: [-66, 22, -16], bend: 24 }
            : { rotation: [-12, -4, -10], bend: 14 },
          leftArm: { rotation: [-10, 4, 10], bend: 14 },
          rightLeg: { rotation: [-6, -4, -3], bend: 6 },
          leftLeg: { rotation: [6, 4, 3], bend: 6 },
        },
        ...(crown ? { helmetMaterial: crown } : {}),
        ...(isImposter ? { rightHandAssetId: 'netherite_sword', rightHandEnchanted: true } : {}),
      })),
    ],
  },
  {
    id: 'crowd-two-armies-god-apple',
    name: 'Two Armies & Forbidden God Apple',
    subtitle: 'Center mastermind reaching for Enchanted God Apple between Iron & Diamond armies',
    category: 'Crowd',
    members: [
      // Center Mastermind leaning forward dramatically toward the altar & God Apple
      {
        roleName: 'Center Mastermind',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [0, 0, 0.72],
        rotation: [0, 0, 0],
        bones: {
          head: [-16, 0, 0],
          body: [36, 0, 0],
          rightArm: { rotation: [-92, 18, -22], bend: 22 },
          leftArm: { rotation: [-92, -18, 22], bend: 22 },
          rightLeg: { rotation: [-18, -6, -6], bend: 20 },
          leftLeg: { rotation: [-14, 6, 6], bend: 20 },
        },
        rightHandAssetId: 'enchanted_golden_apple',
        rightHandEnchanted: true,
      },
      // Left Army Rank (3 Iron-Armored Shield Soldiers facing inward)
      ...(
        [
          [-2.05, 0.95],
          [-2.35, -0.35],
          [-2.65, -1.65],
        ] as const
      ).map(([x, z], idx): ScenePoseMember => ({
        roleName: `Iron Army Soldier ${idx + 1}`,
        variant: 'classic',
        suggestedSkinId: idx % 2 === 0 ? 'builtin-skin-steve' : 'builtin-skin-explorer',
        position: [x, 0, z],
        rotation: [0, 56, 0],
        bones: {
          head: [4, -18, 0],
          body: [8, -10, 0],
          rightArm: { rotation: [-68, -10, -10], bend: 26 },
          leftArm: { rotation: [-42, -16, 10], bend: 24 },
          rightLeg: { rotation: [-14, -4, -3], bend: 12 },
          leftLeg: { rotation: [14, 4, 3], bend: 12 },
        },
        armorMaterial: 'iron',
        rightHandAssetId: 'iron_sword',
        leftHandAssetId: 'shield',
      })),
      // Right Army Rank (3 Diamond-Armored Shield Soldiers facing inward)
      ...(
        [
          [2.05, 0.95],
          [2.35, -0.35],
          [2.65, -1.65],
        ] as const
      ).map(([x, z], idx): ScenePoseMember => ({
        roleName: `Diamond Army Soldier ${idx + 1}`,
        variant: 'classic',
        suggestedSkinId: idx % 2 === 0 ? 'builtin-yt-flamefrags' : 'builtin-yt-psd1',
        position: [x, 0, z],
        rotation: [0, -56, 0],
        bones: {
          head: [4, 18, 0],
          body: [8, 10, 0],
          rightArm: { rotation: [-68, 10, -10], bend: 26 },
          leftArm: { rotation: [-42, -16, 10], bend: 24 },
          rightLeg: { rotation: [-14, -4, -3], bend: 12 },
          leftLeg: { rotation: [14, 4, 3], bend: 12 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: idx === 0,
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: idx === 0,
        leftHandAssetId: 'shield',
      })),
    ],
  },

  // ── 1v2 / 2v1 / 1v4 / 1v6 / 1v8 / 1v10 / ARMY RALLY / 1v100 ──────────────
  {
    id: 'trio-1v2-boss-duel',
    name: '1v2 Crowned Boss Duel',
    subtitle: '1 Crowned Champion facing 2 rushing attackers with Axe & Sword',
    category: 'Trio',
    members: [
      {
        roleName: 'Crowned Boss (1)',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [-0.95, 0, 1.35],
        rotation: [0, 144, 0],
        bones: {
          head: [-4, 18, 0],
          body: [10, -12, 0],
          rightArm: { rotation: [-72, -10, -14], bend: 22 },
          leftArm: { rotation: [-48, -12, 12], bend: 26 },
          rightLeg: { rotation: [-20, -6, -4], bend: 18 },
          leftLeg: { rotation: [22, 6, 4], bend: 16 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Attacker Left',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-0.85, 0, -1.05],
        rotation: [0, 18, 0],
        bones: {
          head: [-4, -10, 0],
          body: [16, -12, 0],
          rightArm: { rotation: [-88, -10, -14], bend: 20 },
          leftArm: { rotation: [-42, 10, 14], bend: 24 },
          rightLeg: { rotation: [-30, -4, -3], bend: 22 },
          leftLeg: { rotation: [28, 4, 3], bend: 22 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'totem_of_undying',
      },
      {
        roleName: 'Attacker Right',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [1.35, 0, -0.75],
        rotation: [0, -34, 0],
        bones: {
          head: [-4, 10, 0],
          body: [14, 12, 0],
          rightArm: { rotation: [-78, -8, -12], bend: 22 },
          leftArm: { rotation: [-46, -12, 12], bend: 26 },
          rightLeg: { rotation: [26, -4, -3], bend: 20 },
          leftLeg: { rotation: [-30, 4, 3], bend: 22 },
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
  },
  {
    id: 'trio-2v1-flank-clash',
    name: '2v1 Flanking Ambush',
    subtitle: '2 SMP Hunters sandwiching 1 Defender with raised Shield & Axe',
    category: 'Trio',
    members: [
      {
        roleName: 'Flanked Defender',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0, 0, 0.25],
        rotation: [0, 10, 0],
        bones: {
          head: [-4, -16, 0],
          body: [10, -12, 0],
          rightArm: { rotation: [-76, -10, -14], bend: 20 },
          leftArm: { rotation: [-48, -12, 12], bend: 24 },
          rightLeg: { rotation: [-22, -6, -4], bend: 18 },
          leftLeg: { rotation: [22, 6, 4], bend: 18 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Hunter Left',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-clownpierce',
        position: [-1.65, 0, 0.05],
        rotation: [0, 74, 0],
        bones: {
          head: [-4, -8, 0],
          body: [16, -12, 0],
          rightArm: { rotation: [-86, -10, -14], bend: 22 },
          leftArm: { rotation: [-52, 8, 12], bend: 26 },
          rightLeg: { rotation: [-30, -6, -4], bend: 22 },
          leftLeg: { rotation: [28, 6, 4], bend: 20 },
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'diamond_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'golden_apple',
      },
      {
        roleName: 'Hunter Right',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [1.65, 0, -0.05],
        rotation: [0, -76, 0],
        bones: {
          head: [-4, 10, 0],
          body: [16, 12, 0],
          rightArm: { rotation: [-78, -6, -12], bend: 18 },
          leftArm: { rotation: [-50, -8, 12], bend: 24 },
          rightLeg: { rotation: [26, -6, -4], bend: 20 },
          leftLeg: { rotation: [-30, 6, 4], bend: 22 },
        },
        armorMaterial: 'diamond',
        rightHandAssetId: 'diamond_spear',
        rightHandEnchanted: true,
        leftHandAssetId: 'ender_pearl',
      },
    ],
  },
  {
    id: 'crowd-1v4-hero-surround',
    name: '1v4 Bounty Hunter Surround',
    subtitle: '1 Lone Hero surrounded in the center by 4 armed bounty hunters',
    category: 'Squad',
    members: [
      {
        roleName: 'Bounty Target (1)',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0, 0, 0.45],
        rotation: [0, 0, 0],
        bones: {
          head: [-4, -14, 0],
          body: [8, -12, 0],
          rightArm: { rotation: [-72, -10, -14], bend: 20 },
          leftArm: { rotation: [-48, -12, 12], bend: 24 },
          rightLeg: { rotation: [-20, -6, -4], bend: 16 },
          leftLeg: { rotation: [20, 6, 4], bend: 16 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      ...(
        [
          [-1.95, 0.25, 64, 'builtin-yt-senpaispider', 'diamond_axe', 'shield'],
          [-1.15, -1.45, 26, 'builtin-yt-psd1', 'diamond_sword', 'totem_of_undying'],
          [1.15, -1.45, -26, 'builtin-yt-flamefrags', 'mace', 'wind_charge'],
          [1.95, 0.25, -64, 'builtin-yt-clownpierce', 'diamond_spear', 'golden_apple'],
        ] as const
      ).map(([x, z, rotY, skin, rItem, lItem], idx): ScenePoseMember => ({
        roleName: `Hunter ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, rotY, 0],
        bones: {
          head: [-4, rotY > 0 ? -8 : 8, 0],
          body: [12, rotY > 0 ? -10 : 10, 0],
          rightArm: { rotation: [-78, -8, -12], bend: 20 },
          leftArm: { rotation: [-46, -12, 12], bend: 24 },
          rightLeg: { rotation: [-22, -4, -3], bend: 18 },
          leftLeg: { rotation: [22, 4, 3], bend: 18 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: idx < 2,
        rightHandAssetId: rItem,
        rightHandEnchanted: true,
        leftHandAssetId: lItem,
      })),
    ],
  },
  {
    id: 'crowd-1v6-royal-siege',
    name: '1v6 Royal Guard Siege',
    subtitle: '1 Lone Hero facing 6 armored Royal Guards in an advancing V-wedge',
    category: 'Crowd',
    members: [
      {
        roleName: 'Lone Challenger (1)',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-0.85, 0, 2.15],
        rotation: [0, 146, 0],
        bones: {
          head: [-4, 18, 0],
          body: [10, -12, 0],
          rightArm: { rotation: [-72, -10, -14], bend: 20 },
          leftArm: { rotation: [-50, -12, 12], bend: 24 },
          rightLeg: { rotation: [-22, -6, -4], bend: 18 },
          leftLeg: { rotation: [22, 6, 4], bend: 18 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'totem_of_undying',
      },
      ...(
        [
          [-0.85, -0.35, 10, 'builtin-yt-senpaispider', 'diamond', 'diamond_sword', 'shield'],
          [0.85, -0.35, -10, 'builtin-yt-psd1', 'diamond', 'diamond_axe', 'shield'],
          [-1.95, -1.25, 18, 'builtin-yt-clownpierce', 'iron', 'iron_sword', 'shield'],
          [0, -1.35, 0, 'builtin-yt-technoblade', 'golden', 'mace', 'golden_apple'],
          [1.95, -1.25, -18, 'builtin-yt-flamefrags', 'iron', 'diamond_spear', 'shield'],
          [0, -2.45, 0, 'builtin-yt-gamerfleet', 'diamond', 'trident', 'shield'],
        ] as const
      ).map(([x, z, rotY, skin, armor, rItem, lItem], idx): ScenePoseMember => ({
        roleName: `Royal Guard ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, rotY, 0],
        bones: {
          head: [-4, 0, 0],
          body: [10, 0, 0],
          rightArm: { rotation: [-74 - (idx % 3) * 8, -8, -12], bend: 20 },
          leftArm: { rotation: [-46, -12, 12], bend: 24 },
          rightLeg: { rotation: idx % 2 === 0 ? [-20, -4, -3] : [20, -4, -3], bend: 16 },
          leftLeg: { rotation: idx % 2 === 0 ? [20, 4, 3] : [-20, 4, 3], bend: 16 },
        },
        armorMaterial: armor,
        armorEnchanted: idx < 2 || idx === 3,
        rightHandAssetId: rItem,
        rightHandEnchanted: idx < 4,
        leftHandAssetId: lItem,
      })),
    ],
  },
  {
    id: 'crowd-1v8-hunter-swarm',
    name: '1v8 Manhunt Hunter Swarm',
    subtitle: '1 Speedrunner holding Ender Pearl fleeing a swarm of 8 hunters',
    category: 'Crowd',
    members: [
      {
        roleName: 'Speedrunner (1)',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-dream',
        position: [0, 0, 2.25],
        rotation: [0, 14, 0],
        bones: {
          head: [-6, -42, 0],
          body: [18, -8, 0],
          rightArm: { rotation: [-66, -10, -12], bend: 24 },
          leftArm: { rotation: [-64, 10, 12], bend: 22 },
          rightLeg: { rotation: [-42, -4, -3], bend: 26 },
          leftLeg: { rotation: [38, 4, 3], bend: 28 },
        },
        armorMaterial: 'diamond',
        noHelmet: true,
        rightHandAssetId: 'diamond_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'ender_pearl',
      },
      ...(
        [
          [-1.25, 0.35, 16, 'builtin-yt-senpaispider', 'diamond_sword'],
          [1.25, 0.25, -16, 'builtin-yt-psd1', 'diamond_axe'],
          [-2.35, -0.75, 22, 'builtin-yt-clownpierce', 'netherite_sword'],
          [-0.65, -0.95, 6, 'builtin-yt-flamefrags', 'diamond_spear'],
          [0.75, -1.05, -8, 'builtin-yt-gamerfleet', 'iron_axe'],
          [2.35, -0.75, -22, 'builtin-yt-yessmartypie', 'diamond_sword'],
          [-1.55, -2.25, 14, 'builtin-skin-steve', 'iron_sword'],
          [1.55, -2.25, -14, 'builtin-skin-alex', 'bow'],
        ] as const
      ).map(([x, z, rotY, skin, weapon], idx): ScenePoseMember => ({
        roleName: `Manhunt Hunter ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, rotY, 0],
        bones: {
          head: [-4, 0, 0],
          body: [16, 0, 0],
          rightArm: { rotation: [-74 - (idx % 3) * 10, -8, -14], bend: 22 },
          leftArm: { rotation: idx % 2 === 0 ? [-46, -12, 12] : [28, 8, 12], bend: 24 },
          rightLeg: { rotation: idx % 2 === 0 ? [-34, -4, -3] : [30, -4, -3], bend: 24 },
          leftLeg: { rotation: idx % 2 === 0 ? [30, 4, 3] : [-34, 4, 3], bend: 24 },
        },
        armorMaterial: idx < 4 ? 'diamond' : 'iron',
        rightHandAssetId: weapon,
        rightHandEnchanted: idx < 3,
        ...(idx % 2 === 0 ? { leftHandAssetId: 'shield' } : {}),
      })),
    ],
  },
  {
    id: 'crowd-1v10-clan-frontline',
    name: '1v10 Clan War Frontline',
    subtitle: '1 Lone Champion standing down 10 armored clan soldiers in 2 battle rows',
    category: 'Crowd',
    members: [
      {
        roleName: 'Lone Champion (1)',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-0.95, 0, 2.45],
        rotation: [0, 146, 0],
        bones: {
          head: [-4, 20, 0],
          body: [10, -12, 0],
          rightArm: { rotation: [-72, -10, -14], bend: 20 },
          leftArm: { rotation: [-48, -12, 12], bend: 24 },
          rightLeg: { rotation: [-20, -6, -4], bend: 16 },
          leftLeg: { rotation: [20, 6, 4], bend: 16 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      ...(
        [
          [-2.4, -0.35, 16, 'builtin-yt-senpaispider', 'diamond', 'diamond_sword'],
          [-1.2, -0.55, 8, 'builtin-yt-psd1', 'diamond', 'diamond_axe'],
          [0, -0.65, 0, 'builtin-yt-clownpierce', 'netherite', 'mace'],
          [1.2, -0.55, -8, 'builtin-yt-flamefrags', 'diamond', 'diamond_axe'],
          [2.4, -0.35, -16, 'builtin-yt-gamerfleet', 'diamond', 'diamond_sword'],
          [-2.8, -1.95, 14, 'builtin-skin-steve', 'iron', 'iron_sword'],
          [-1.4, -2.05, 6, 'builtin-skin-alex', 'iron', 'diamond_spear'],
          [0, -2.15, 0, 'builtin-yt-technoblade', 'golden', 'trident'],
          [1.4, -2.05, -6, 'builtin-skin-explorer', 'iron', 'diamond_spear'],
          [2.8, -1.95, -14, 'builtin-skin-royalty', 'iron', 'iron_axe'],
        ] as const
      ).map(([x, z, rotY, skin, armor, weapon], idx): ScenePoseMember => ({
        roleName: `Clan Soldier ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, rotY, 0],
        bones: {
          head: [-4, 0, 0],
          body: [10, 0, 0],
          rightArm: { rotation: [idx < 5 ? -74 : -136, -8, -12], bend: 18 },
          leftArm: { rotation: [-46, -12, 12], bend: 24 },
          rightLeg: { rotation: idx % 2 === 0 ? [-18, -4, -3] : [18, -4, -3], bend: 14 },
          leftLeg: { rotation: idx % 2 === 0 ? [18, 4, 3] : [-18, 4, 3], bend: 14 },
        },
        armorMaterial: armor,
        armorEnchanted: idx < 3,
        rightHandAssetId: weapon,
        rightHandEnchanted: idx < 5,
        leftHandAssetId: 'shield',
      })),
    ],
  },
  {
    id: 'crowd-army-rally-march',
    name: 'Army Rally Victory March',
    subtitle: 'Commander raising Enchanted Blade leading 60+ rallying soldiers behind',
    category: 'Crowd',
    recommendedArmyCrowdCount: 50,
    members: [
      {
        roleName: 'Army Commander',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0, 0, 1.85],
        rotation: [0, 0, 0],
        bones: {
          head: [-10, -8, 0],
          body: [8, -10, 0],
          rightArm: { rotation: [-142, -10, -16], bend: 14 },
          leftArm: { rotation: [-46, -12, 12], bend: 24 },
          rightLeg: { rotation: [-24, -4, -4], bend: 16 },
          leftLeg: { rotation: [24, 4, 4], bend: 16 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      ...(
        [
          [-1.35, 0.55, 'builtin-yt-senpaispider', 'diamond', 'diamond_sword'],
          [1.35, 0.55, 'builtin-yt-psd1', 'diamond', 'diamond_axe'],
          [-2.65, -0.35, 'builtin-yt-flamefrags', 'diamond', 'diamond_spear'],
          [-0.95, -0.55, 'builtin-yt-clownpierce', 'netherite', 'mace'],
          [0.95, -0.55, 'builtin-yt-gamerfleet', 'diamond', 'diamond_sword'],
          [2.65, -0.35, 'builtin-yt-technoblade', 'golden', 'diamond_axe'],
          [-3.2, -1.75, 'builtin-skin-steve', 'iron', 'iron_sword'],
          [-1.6, -1.85, 'builtin-skin-alex', 'iron', 'iron_axe'],
          [0, -1.95, 'builtin-yt-yessmartypie', 'diamond', 'trident'],
          [1.6, -1.85, 'builtin-skin-explorer', 'iron', 'iron_axe'],
          [3.2, -1.75, 'builtin-skin-royalty', 'iron', 'iron_sword'],
        ] as const
      ).map(([x, z, skin, armor, weapon], idx): ScenePoseMember => ({
        roleName: `Rally Captain ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, x < 0 ? 6 : x > 0 ? -6 : 0, 0],
        bones: {
          head: [-6, 0, 0],
          body: [10, 0, 0],
          rightArm: { rotation: [idx % 2 === 0 ? -138 : -74, -8, -12], bend: 16 },
          leftArm: { rotation: [-46, -12, 12], bend: 24 },
          rightLeg: { rotation: idx % 2 === 0 ? [-26, -4, -3] : [24, -4, -3], bend: 18 },
          leftLeg: { rotation: idx % 2 === 0 ? [24, 4, 3] : [-26, 4, 3], bend: 18 },
        },
        armorMaterial: armor,
        armorEnchanted: idx < 4,
        rightHandAssetId: weapon,
        rightHandEnchanted: idx < 6,
        leftHandAssetId: 'shield',
      })),
    ],
  },
  {
    id: 'crowd-1v100-civilization-war',
    name: '1v100 Civilization Army War',
    subtitle: '1 Hero in foreground vs 11 Frontline Captains + 88 Army Rally Soldiers = 1 vs 100!',
    category: 'Crowd',
    recommendedArmyCrowdCount: 88,
    members: [
      {
        roleName: 'Lone Hero (1 vs 100)',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-0.9, 0, 2.55],
        rotation: [0, 146, 0],
        bones: {
          head: [-4, 22, 0],
          body: [10, -14, 0],
          rightArm: { rotation: [-70, -10, -14], bend: 20 },
          leftArm: { rotation: [-48, -12, 12], bend: 24 },
          rightLeg: { rotation: [-22, -6, -4], bend: 18 },
          leftLeg: { rotation: [22, 6, 4], bend: 18 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      ...(
        [
          [-2.6, -0.35, 16, 'builtin-yt-senpaispider', 'diamond', 'diamond_sword'],
          [-1.3, -0.55, 8, 'builtin-yt-psd1', 'diamond', 'diamond_axe'],
          [0, -0.65, 0, 'builtin-yt-clownpierce', 'netherite', 'mace'],
          [1.3, -0.55, -8, 'builtin-yt-flamefrags', 'diamond', 'diamond_axe'],
          [2.6, -0.35, -16, 'builtin-yt-gamerfleet', 'diamond', 'diamond_sword'],
          [-3.4, -1.85, 16, 'builtin-yt-technoblade', 'golden', 'diamond_spear'],
          [-2.05, -1.95, 10, 'builtin-skin-steve', 'iron', 'iron_sword'],
          [-0.7, -2.05, 4, 'builtin-skin-alex', 'diamond', 'diamond_axe'],
          [0.7, -2.05, -4, 'builtin-yt-yessmartypie', 'diamond', 'diamond_sword'],
          [2.05, -1.95, -10, 'builtin-skin-explorer', 'iron', 'iron_axe'],
          [3.4, -1.85, -16, 'builtin-skin-royalty', 'iron', 'diamond_spear'],
        ] as const
      ).map(([x, z, rotY, skin, armor, weapon], idx): ScenePoseMember => ({
        roleName: `Army Captain ${idx + 1}`,
        variant: idx % 2 === 0 ? 'classic' : 'slim',
        suggestedSkinId: skin,
        position: [x, 0, z],
        rotation: [0, rotY, 0],
        bones: {
          head: [-4, 0, 0],
          body: [10, 0, 0],
          rightArm: { rotation: [idx < 5 ? -74 : -138, -8, -12], bend: 18 },
          leftArm: { rotation: [-46, -12, 12], bend: 24 },
          rightLeg: { rotation: idx % 2 === 0 ? [-20, -4, -3] : [20, -4, -3], bend: 16 },
          leftLeg: { rotation: idx % 2 === 0 ? [20, 4, 3] : [-20, 4, 3], bend: 16 },
        },
        armorMaterial: armor,
        armorEnchanted: idx < 5,
        rightHandAssetId: weapon,
        rightHandEnchanted: idx < 6,
        leftHandAssetId: 'shield',
      })),
    ],
  },

  // ── PLAYER VS MOBS & COMPANION SCENES (Official 3D Mobs + Posed Heroes!) ──
  {
    id: 'mob-hero-vs-warden',
    name: 'Hero vs Warden (Deep Dark)',
    subtitle: 'Netherite Hero bracing Shield & Enchanted Sword against the towering Warden',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'Deep Dark Hero',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-1.45, 0, 0.85],
        rotation: [0, 62, 0],
        bones: {
          head: [-16, -12, 0],
          body: [14, -14, 0],
          rightArm: { rotation: [-74, -10, -14], bend: 22 },
          leftArm: { rotation: [-52, -12, 12], bend: 26 },
          rightLeg: { rotation: [-24, -6, -4], bend: 22 },
          leftLeg: { rotation: [24, 6, 4], bend: 20 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
    mobs: [
      {
        displayName: 'Deep Dark Warden',
        mobType: 'warden',
        position: [1.35, 0, -0.45],
        rotation: [0, -56, 0],
        posePreset: 'attack',
        stateProgress: 75,
      },
    ],
  },
  {
    id: 'mob-creeper-ambush',
    name: 'Creeper Ambush Panic!',
    subtitle: 'Shocked player glancing back as 3 sizzling Creepers sneak up behind',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'Surprised Player',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-dream',
        position: [0.35, 0, 1.15],
        rotation: [0, -14, 0],
        bones: {
          head: [-6, -54, 6],
          body: [12, -24, 0],
          rightArm: { rotation: [-56, -12, -18], bend: 28 },
          leftArm: { rotation: [-68, 12, 16], bend: 24 },
          rightLeg: { rotation: [-26, -6, -4], bend: 20 },
          leftLeg: { rotation: [22, 6, 4], bend: 20 },
        },
        armorMaterial: 'diamond',
        noHelmet: true,
        rightHandAssetId: 'diamond_pickaxe',
        leftHandAssetId: 'torch',
      },
    ],
    mobs: [
      {
        displayName: 'Charged Creeper',
        mobType: 'creeper',
        position: [-0.85, 0, -0.45],
        rotation: [0, 32, 0],
        posePreset: 'alert',
        variantToggle: true,
        stateProgress: 65,
      },
      {
        displayName: 'Sneaky Creeper 2',
        mobType: 'creeper',
        position: [-1.85, 0, -1.15],
        rotation: [0, 42, 0],
        posePreset: 'walk',
        stateProgress: 35,
      },
      {
        displayName: 'Sneaky Creeper 3',
        mobType: 'creeper',
        position: [1.55, 0, -0.85],
        rotation: [0, -28, 0],
        posePreset: 'walk',
        stateProgress: 25,
      },
    ],
  },
  {
    id: 'mob-village-defender',
    name: 'Hero + Iron Golem vs Zombie Horde',
    subtitle: 'Hero & Iron Golem holding the line against Zombies, Husks, Skeleton & Baby Zombie',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'Village Champion',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-senpaispider',
        position: [-1.25, 0, 1.05],
        rotation: [0, 38, 0],
        bones: {
          head: [-4, -8, 0],
          body: [12, -12, 0],
          rightArm: { rotation: [-76, -10, -14], bend: 20 },
          leftArm: { rotation: [-48, -12, 12], bend: 24 },
          rightLeg: { rotation: [-22, -6, -4], bend: 18 },
          leftLeg: { rotation: [22, 6, 4], bend: 18 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'diamond_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
    mobs: [
      {
        displayName: 'Guardian Iron Golem',
        mobType: 'iron_golem',
        position: [-2.45, 0, -0.15],
        rotation: [0, 48, 0],
        posePreset: 'attack',
      },
      {
        displayName: 'Frontline Zombie',
        mobType: 'zombie',
        position: [1.25, 0, 0.35],
        rotation: [0, -64, 0],
        posePreset: 'attack',
        rightHandAssetId: 'iron_sword',
      },
      {
        displayName: 'Speedy Baby Zombie',
        mobType: 'zombie',
        isBaby: true,
        position: [0.35, 0, -0.25],
        rotation: [0, -48, 0],
        posePreset: 'charge',
      },
      {
        displayName: 'Desert Husk',
        mobType: 'husk',
        position: [2.35, 0, -0.55],
        rotation: [0, -58, 0],
        posePreset: 'attack',
      },
      {
        displayName: 'Archer Skeleton',
        mobType: 'skeleton',
        position: [1.85, 0, -1.65],
        rotation: [0, -36, 0],
        posePreset: 'attack',
        rightHandAssetId: 'bow',
      },
    ],
  },
  {
    id: 'mob-enderman-clash',
    name: 'End Dimension Dragon & Enderman Clash',
    subtitle: 'Hero leaping with Enchanted Blade against angry Endermen & Shulker',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'End Slayer',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [-1.15, 0.25, 1.15],
        rotation: [0, 42, 0],
        bones: {
          head: [-14, -10, 0],
          body: [14, -14, 0],
          rightArm: { rotation: [-88, -10, -14], bend: 20 },
          leftArm: { rotation: [-58, 10, 14], bend: 24 },
          rightLeg: { rotation: [-28, -6, -4], bend: 24 },
          leftLeg: { rotation: [30, 6, 4], bend: 26 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        elytra: true,
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'ender_pearl',
      },
    ],
    mobs: [
      {
        displayName: 'Angry Enderman 1',
        mobType: 'enderman',
        position: [1.25, 0, 0.25],
        rotation: [0, -58, 0],
        posePreset: 'attack',
        stateProgress: 90,
      },
      {
        displayName: 'Enderman Scout 2',
        mobType: 'enderman',
        position: [2.25, 0, -1.15],
        rotation: [0, -40, 0],
        posePreset: 'alert',
        variantToggle: true,
        stateProgress: 60,
      },
      {
        displayName: 'End City Shulker',
        mobType: 'shulker',
        position: [-0.35, 0, -1.45],
        rotation: [0, 12, 0],
        posePreset: 'alert',
        stateProgress: 70,
      },
    ],
  },
  {
    id: 'mob-wither-boss-raid',
    name: 'Wither Boss Squad Raid',
    subtitle: '2 Armored Heroes (Mace & Bow) fighting the flying Wither & Wither Skeletons',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'Mace Striker',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-clownpierce',
        position: [-1.45, 0, 1.35],
        rotation: [0, 34, 0],
        bones: {
          head: [-18, -8, 0],
          body: [12, -12, 0],
          rightArm: { rotation: [-136, -10, -16], bend: 16 },
          leftArm: { rotation: [-48, -12, 12], bend: 24 },
          rightLeg: { rotation: [-24, -6, -4], bend: 20 },
          leftLeg: { rotation: [24, 6, 4], bend: 20 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        rightHandAssetId: 'mace',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
      {
        roleName: 'Sniper Archer',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-psd1',
        position: [1.45, 0, 1.25],
        rotation: [0, -34, 0],
        bones: {
          head: [-18, 12, 0],
          body: [6, 14, 0],
          rightArm: { rotation: [-88, -8, -6], bend: 18 },
          leftArm: { rotation: [-82, 22, 10], bend: 36 },
          rightLeg: { rotation: [-18, -4, -3], bend: 16 },
          leftLeg: { rotation: [18, 4, 3], bend: 16 },
        },
        armorMaterial: 'diamond',
        armorEnchanted: true,
        rightHandAssetId: 'bow_drawn',
        rightHandEnchanted: true,
      },
    ],
    mobs: [
      {
        displayName: 'Wither Boss',
        mobType: 'wither',
        position: [0, 1.35, -1.65],
        rotation: [0, 0, 0],
        posePreset: 'attack',
      },
      {
        displayName: 'Wither Guard Left',
        mobType: 'wither_skeleton',
        position: [-1.85, 0, -1.25],
        rotation: [0, 22, 0],
        posePreset: 'attack',
        rightHandAssetId: 'stone_sword',
      },
      {
        displayName: 'Wither Guard Right',
        mobType: 'wither_skeleton',
        position: [1.85, 0, -1.25],
        rotation: [0, -22, 0],
        posePreset: 'attack',
        rightHandAssetId: 'stone_sword',
      },
    ],
  },
  {
    id: 'mob-nether-piglin-raid',
    name: 'Nether Bastion Brute Raid',
    subtitle: 'Crowned Hero charging against Piglin Brute, Blaze & Hoglin in the Nether',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'Bastion Raider',
        variant: 'classic',
        suggestedSkinId: 'builtin-yt-technoblade',
        position: [-1.35, 0, 1.05],
        rotation: [0, 48, 0],
        bones: {
          head: [-6, -10, 0],
          body: [14, -12, 0],
          rightArm: { rotation: [-80, -10, -14], bend: 20 },
          leftArm: { rotation: [-52, 8, 12], bend: 24 },
          rightLeg: { rotation: [-26, -6, -4], bend: 20 },
          leftLeg: { rotation: [26, 6, 4], bend: 20 },
        },
        armorMaterial: 'netherite',
        helmetMaterial: 'golden',
        armorEnchanted: true,
        rightHandAssetId: 'netherite_axe',
        rightHandEnchanted: true,
        leftHandAssetId: 'enchanted_golden_apple',
        leftHandEnchanted: true,
      },
    ],
    mobs: [
      {
        displayName: 'Piglin Brute',
        mobType: 'piglin_brute',
        position: [1.15, 0, 0.45],
        rotation: [0, -58, 0],
        posePreset: 'attack',
        rightHandAssetId: 'golden_axe',
      },
      {
        displayName: 'Nether Blaze',
        mobType: 'blaze',
        position: [2.15, 0.65, -0.85],
        rotation: [0, -42, 0],
        posePreset: 'attack',
      },
      {
        displayName: 'Charging Hoglin',
        mobType: 'hoglin',
        position: [0.35, 0, -1.35],
        rotation: [0, -18, 0],
        posePreset: 'charge',
      },
    ],
  },
  {
    id: 'mob-companion-squad',
    name: 'Hero & Pet Companion Squad',
    subtitle: 'Friendly Hero standing with Wolf, Baby Wolf, Cat, Allay & Iron Golem allies',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'Tamer Hero',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-gamerfleet',
        position: [0, 0, 0.65],
        rotation: [0, 0, 0],
        bones: {
          head: [4, -10, 4],
          body: [6, -6, 0],
          rightArm: { rotation: [-46, -8, -12], bend: 20 },
          leftArm: { rotation: [-54, 12, 14], bend: 24 },
          rightLeg: { rotation: [-10, -4, -3], bend: 10 },
          leftLeg: { rotation: [10, 4, 3], bend: 10 },
        },
        armorMaterial: 'diamond',
        noHelmet: true,
        rightHandAssetId: 'diamond_sword',
        leftHandAssetId: 'golden_apple',
      },
    ],
    mobs: [
      {
        displayName: 'Loyal Wolf',
        mobType: 'wolf',
        position: [-1.15, 0, 0.85],
        rotation: [0, 24, 0],
        posePreset: 'idle',
      },
      {
        displayName: 'Baby Wolf Pup',
        mobType: 'wolf',
        isBaby: true,
        position: [-0.75, 0, 1.45],
        rotation: [0, 18, 0],
        posePreset: 'idle',
      },
      {
        displayName: 'Tabby Cat',
        mobType: 'cat',
        position: [1.15, 0, 0.95],
        rotation: [0, -24, 0],
        posePreset: 'idle',
      },
      {
        displayName: 'Floating Allay',
        mobType: 'allay',
        position: [1.25, 1.15, 0.15],
        rotation: [0, -20, 0],
        posePreset: 'idle',
      },
      {
        displayName: 'Iron Golem Protector',
        mobType: 'iron_golem',
        position: [-1.85, 0, -0.75],
        rotation: [0, 22, 0],
        posePreset: 'idle',
      },
    ],
  },
  {
    id: 'mob-apocalypse-1v100',
    name: '1v100 Mob Apocalypse Survival',
    subtitle: '1 Lone Survivor surrounded by Ravager, Evoker, Creeper, Zombies, Baby Zombie & Skeletons',
    category: 'Vs Mobs',
    members: [
      {
        roleName: 'Apocalypse Survivor',
        variant: 'slim',
        suggestedSkinId: 'builtin-yt-ultraop',
        position: [0, 0, 1.45],
        rotation: [0, 18, 0],
        bones: {
          head: [-6, -24, 0],
          body: [12, -12, 0],
          rightArm: { rotation: [-78, -10, -14], bend: 20 },
          leftArm: { rotation: [-48, -12, 12], bend: 26 },
          rightLeg: { rotation: [-24, -6, -4], bend: 18 },
          leftLeg: { rotation: [24, 6, 4], bend: 18 },
        },
        armorMaterial: 'netherite',
        armorEnchanted: true,
        helmetMaterial: 'golden',
        rightHandAssetId: 'netherite_sword',
        rightHandEnchanted: true,
        leftHandAssetId: 'shield',
      },
    ],
    mobs: [
      {
        displayName: 'Siege Ravager',
        mobType: 'ravager',
        position: [-2.15, 0, -0.85],
        rotation: [0, 34, 0],
        posePreset: 'charge',
      },
      {
        displayName: 'Dark Evoker',
        mobType: 'evoker',
        position: [0, 0, -1.65],
        rotation: [0, 0, 0],
        posePreset: 'attack',
      },
      {
        displayName: 'Front Creeper',
        mobType: 'creeper',
        position: [1.55, 0, 0.35],
        rotation: [0, -52, 0],
        posePreset: 'alert',
        stateProgress: 55,
      },
      {
        displayName: 'Zombie Raider',
        mobType: 'zombie',
        position: [-1.45, 0, 0.55],
        rotation: [0, 56, 0],
        posePreset: 'attack',
      },
      {
        displayName: 'Baby Zombie Runner',
        mobType: 'zombie',
        isBaby: true,
        position: [0.85, 0, -0.35],
        rotation: [0, -24, 0],
        posePreset: 'charge',
      },
      {
        displayName: 'Skeleton Marksman',
        mobType: 'skeleton',
        position: [2.45, 0, -0.85],
        rotation: [0, -34, 0],
        posePreset: 'attack',
        rightHandAssetId: 'bow',
      },
      {
        displayName: 'Night Phantom',
        mobType: 'phantom',
        position: [1.15, 2.35, -1.25],
        rotation: [12, -24, -10],
        posePreset: 'attack',
      },
    ],
  },
];

// =========================================================================
// Pose Style Variations (Multiple Distinct Choices Inside Every Single Pose!)
// =========================================================================

export interface PoseVariantOption {
  index: number;
  id: 'classic' | 'charge' | 'mirror' | 'dramatic';
  label: string;
  description: string;
}

export const POSE_VARIANT_OPTIONS: PoseVariantOption[] = [
  { index: 0, id: 'classic', label: 'Style 1', description: 'Classic balanced stance' },
  { index: 1, id: 'charge', label: 'Style 2', description: 'Aggressive forward attack / power stance' },
  { index: 2, id: 'mirror', label: 'Style 3', description: 'Mirrored opposite angle for left/right layouts' },
  { index: 3, id: 'dramatic', label: 'Style 4', description: 'Dramatic high-action victory / epic guard' },
];

function normalizeBoneSpec(spec?: ScenePoseBoneSpec): { rotation: Vec3; bend: number; position?: Vec3 } {
  if (!spec) return { rotation: [0, 0, 0], bend: 0 };
  if (Array.isArray(spec)) return { rotation: [...spec] as Vec3, bend: 0 };
  return {
    rotation: [...spec.rotation] as Vec3,
    bend: spec.bend ?? 0,
    position: spec.position ? ([...spec.position] as Vec3) : undefined,
  };
}

/**
 * Generates a distinct, natural-looking variation (0..3) of any Solo PosePreset
 * so users always have multiple style choices for every single pose.
 */
export function resolveSoloPoseVariant(pose: PosePreset, variantIndex: number): PosePreset {
  const idx = ((Math.round(variantIndex) % 4) + 4) % 4;
  if (idx === 0) return pose;

  if (idx === 2) {
    // Clean horizontal mirror (swap left/right limbs & negate Y/Z)
    const mirroredBones = mirrorCharacterPose(
      Object.fromEntries(
        BONE_NAMES.map((b) => [
          b,
          {
            position: [...(pose.bones[b]?.position ?? [0, 0, 0])] as Vec3,
            rotation: [...(pose.bones[b]?.rotation ?? [0, 0, 0])] as Vec3,
            scale: [...(pose.bones[b]?.scale ?? [1, 1, 1])] as Vec3,
            pivotOffset: [0, 0, 0] as Vec3,
            bend: pose.bones[b]?.bend ?? 0,
            locked: false,
            visible: true,
          },
        ])
      ) as CharacterPoseMap
    );
    const nextBones = {} as PosePreset['bones'];
    for (const b of BONE_NAMES) {
      nextBones[b] = {
        position: [...mirroredBones[b].position] as Vec3,
        rotation: [...mirroredBones[b].rotation] as Vec3,
        scale: [...mirroredBones[b].scale] as Vec3,
        bend: mirroredBones[b].bend,
      };
    }
    return { ...pose, bones: nextBones };
  }

  const nextBones = {} as PosePreset['bones'];
  for (const b of BONE_NAMES) {
    const src = pose.bones[b];
    const rot: Vec3 = [...(src?.rotation ?? [0, 0, 0])] as Vec3;
    let bend = src?.bend ?? 0;

    if (idx === 1) {
      // Style 2: Aggressive Charge / deeper athletic stance
      if (b === 'body') {
        rot[0] = Math.min(34, rot[0] + 10);
        rot[1] = rot[1] - 8;
      } else if (b === 'head') {
        rot[0] = Math.max(-28, rot[0] - 8);
        rot[1] = rot[1] + 8;
      } else if (b === 'rightArm') {
        rot[0] = Math.max(-145, rot[0] - 20);
        rot[2] = Math.min(-6, rot[2] - 6);
        bend = Math.min(55, bend + 8);
      } else if (b === 'leftArm') {
        rot[0] = Math.max(-110, rot[0] - 12);
        bend = Math.min(55, bend + 10);
      } else if (b === 'rightLeg') {
        rot[0] = rot[0] <= 0 ? Math.max(-48, rot[0] - 12) : Math.min(48, rot[0] + 10);
        bend = Math.min(48, bend + 10);
      } else if (b === 'leftLeg') {
        rot[0] = rot[0] >= 0 ? Math.min(48, rot[0] + 12) : Math.max(-48, rot[0] - 10);
        bend = Math.min(48, bend + 10);
      }
    } else if (idx === 3) {
      // Style 4: Dramatic High Action / heroic raised weapon & proud chest
      if (b === 'body') {
        rot[0] = Math.max(-12, rot[0] - 6);
        rot[1] = rot[1] + 12;
      } else if (b === 'head') {
        rot[0] = Math.max(-24, rot[0] - 6);
        rot[1] = rot[1] - 10;
      } else if (b === 'rightArm') {
        rot[0] = -136;
        rot[1] = -8;
        rot[2] = -16;
        bend = 16;
      } else if (b === 'leftArm') {
        rot[0] = -50;
        rot[1] = -12;
        rot[2] = 12;
        bend = 24;
      } else if (b === 'rightLeg') {
        rot[0] = -24;
        rot[2] = -6;
        bend = 18;
      } else if (b === 'leftLeg') {
        rot[0] = 24;
        rot[2] = 6;
        bend = 18;
      }
    }

    nextBones[b] = {
      position: [...(src?.position ?? [0, 0, 0])] as Vec3,
      rotation: rot,
      scale: [...(src?.scale ?? [1, 1, 1])] as Vec3,
      bend,
    };
  }
  return { ...pose, bones: nextBones };
}

/**
 * Generates a distinct, camera-ready variation (0..3) of any MultiCharacterScenePose
 * (including Duet, Trio, Squad, Crowd, and Vs Mobs scenes).
 */
export function resolveScenePoseVariant(
  pose: MultiCharacterScenePose,
  variantIndex: number
): MultiCharacterScenePose {
  const idx = ((Math.round(variantIndex) % 4) + 4) % 4;
  if (idx === 0) return pose;

  const transformMember = (member: ScenePoseMember, mIdx: number): ScenePoseMember => {
    const pos: Vec3 = [...member.position] as Vec3;
    const rot: Vec3 = [...member.rotation] as Vec3;
    const bones: Partial<Record<BoneName, ScenePoseBoneSpec>> = {};

    const getB = (b: BoneName) => normalizeBoneSpec(member.bones[b]);

    if (idx === 2) {
      // Style 3: Clean horizontal mirror of entire scene layout & stances
      pos[0] = Math.round(-pos[0] * 100) / 100;
      rot[1] = -rot[1];
      rot[2] = -rot[2];
      const head = getB('head');
      const body = getB('body');
      const rArm = getB('rightArm');
      const lArm = getB('leftArm');
      const rLeg = getB('rightLeg');
      const lLeg = getB('leftLeg');
      bones.head = { rotation: [head.rotation[0], -head.rotation[1], -head.rotation[2]], bend: 0 };
      bones.body = { rotation: [body.rotation[0], -body.rotation[1], -body.rotation[2]], bend: 0 };
      bones.rightArm = { rotation: [rArm.rotation[0], -rArm.rotation[1], Math.min(-6, rArm.rotation[2])], bend: rArm.bend };
      bones.leftArm = { rotation: [lArm.rotation[0], -lArm.rotation[1], Math.max(6, lArm.rotation[2])], bend: lArm.bend };
      bones.rightLeg = { rotation: [lLeg.rotation[0], -lLeg.rotation[1], -lLeg.rotation[2]], bend: lLeg.bend };
      bones.leftLeg = { rotation: [rLeg.rotation[0], -rLeg.rotation[1], -rLeg.rotation[2]], bend: rLeg.bend };
      return { ...member, position: pos, rotation: rot, bones };
    }

    for (const b of BONE_NAMES) {
      const nb = getB(b);
      if (idx === 1) {
        // Style 2: Aggressive Forward Charge & tighter combat spacing
        if (b === 'body') {
          nb.rotation[0] = Math.min(28, nb.rotation[0] + 8);
        } else if (b === 'rightArm') {
          nb.rotation[0] = mIdx === 0 ? -84 : Math.max(-138, nb.rotation[0] - 18);
          nb.bend = Math.min(34, nb.bend + 6);
        } else if (b === 'leftArm') {
          nb.rotation[0] = Math.max(-62, nb.rotation[0] - 8);
          nb.bend = Math.min(36, nb.bend + 6);
        } else if (b === 'rightLeg') {
          nb.rotation[0] = nb.rotation[0] <= 0 ? nb.rotation[0] - 12 : nb.rotation[0] + 10;
          nb.bend = Math.min(36, nb.bend + 8);
        } else if (b === 'leftLeg') {
          nb.rotation[0] = nb.rotation[0] >= 0 ? nb.rotation[0] + 12 : nb.rotation[0] - 10;
          nb.bend = Math.min(36, nb.bend + 8);
        }
      } else if (idx === 3) {
        // Style 4: Dramatic Epic Guard / High Weapon Raise & wider cinematic spacing
        if (b === 'body') {
          nb.rotation[0] = Math.max(0, nb.rotation[0] - 4);
          nb.rotation[1] = nb.rotation[1] + (mIdx % 2 === 0 ? 10 : -10);
        } else if (b === 'head') {
          nb.rotation[0] = Math.max(-20, nb.rotation[0] - 6);
        } else if (b === 'rightArm') {
          nb.rotation[0] = mIdx % 2 === 0 ? -140 : -72;
          nb.bend = mIdx % 2 === 0 ? 14 : 22;
        } else if (b === 'leftArm') {
          nb.rotation[0] = -48;
          nb.rotation[1] = -12;
          nb.rotation[2] = 12;
          nb.bend = 24;
        }
      }
      bones[b] = nb;
    }

    if (idx === 1) {
      // Tighter clash spacing
      pos[0] = Math.round(pos[0] * 0.9 * 100) / 100;
      pos[2] = Math.round(pos[2] * 0.92 * 100) / 100;
    } else if (idx === 3) {
      // Wider dramatic thumbnail spacing
      pos[0] = Math.round(pos[0] * 1.12 * 100) / 100;
    }

    return { ...member, position: pos, rotation: rot, bones };
  };

  const nextMobs = pose.mobs?.map((mob) => {
    const pos: Vec3 = [...mob.position] as Vec3;
    const rot: Vec3 = [...mob.rotation] as Vec3;
    let posePreset = mob.posePreset;
    if (idx === 2) {
      pos[0] = Math.round(-pos[0] * 100) / 100;
      rot[1] = -rot[1];
    } else if (idx === 1) {
      pos[0] = Math.round(pos[0] * 0.88 * 100) / 100;
      posePreset = 'charge';
    } else if (idx === 3) {
      pos[0] = Math.round(pos[0] * 1.12 * 100) / 100;
      posePreset = 'special';
    }
    return { ...mob, position: pos, rotation: rot, posePreset };
  });

  return {
    ...pose,
    members: pose.members.map(transformMember),
    ...(nextMobs ? { mobs: nextMobs } : {}),
  };
}



