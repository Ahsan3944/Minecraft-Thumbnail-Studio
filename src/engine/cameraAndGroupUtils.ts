import type { CharacterEntity, Vec3 } from '../types/studio';

export interface ThumbnailCameraAnglePreset {
  id: string;
  label: string;
  yawDeg: number;
  pitchDeg: number;
  distance: number;
  fov: number;
  rollDeg: number;
}

/**
 * Curated YouTube Minecraft thumbnail camera angles inspired by pro SMP creators
 * (low heroic Dutch angles, over-shoulder 1v3 standoffs, wide army panoramas, tight portraits).
 */
export const THUMBNAIL_CAMERA_ANGLES: ThumbnailCameraAnglePreset[] = [
  { id: 'hero_left_low', label: 'Low Hero Left', yawDeg: -26, pitchDeg: -4, distance: 3.4, fov: 44, rollDeg: -5 },
  { id: 'hero_right_low', label: 'Low Hero Right', yawDeg: 28, pitchDeg: -5, distance: 3.45, fov: 44, rollDeg: 5 },
  { id: 'dutch_clash_l', label: 'Dutch Clash Left', yawDeg: -38, pitchDeg: 6, distance: 3.8, fov: 48, rollDeg: -8 },
  { id: 'dutch_clash_r', label: 'Dutch Clash Right', yawDeg: 38, pitchDeg: 5, distance: 3.8, fov: 48, rollDeg: 8 },
  { id: 'closeup_power', label: 'Power Close-Up', yawDeg: 14, pitchDeg: -2, distance: 2.55, fov: 38, rollDeg: 3 },
  { id: 'epic_wide_front', label: 'Epic Army Wide', yawDeg: 0, pitchDeg: 10, distance: 5.4, fov: 50, rollDeg: 0 },
  { id: 'highground_dramatic', label: 'High-Ground Look Up', yawDeg: -18, pitchDeg: -9, distance: 3.9, fov: 46, rollDeg: -6 },
  { id: 'overhead_reveal', label: 'Tactical High Angle', yawDeg: 22, pitchDeg: 28, distance: 4.5, fov: 44, rollDeg: 4 },
  { id: 'side_duel_l', label: 'Left Flank Duel', yawDeg: -54, pitchDeg: 8, distance: 4.1, fov: 45, rollDeg: -4 },
  { id: 'side_duel_r', label: 'Right Flank Duel', yawDeg: 54, pitchDeg: 8, distance: 4.1, fov: 45, rollDeg: 4 },
  { id: 'cinematic_telephoto', label: 'Telephoto Portrait', yawDeg: -12, pitchDeg: 4, distance: 4.2, fov: 30, rollDeg: -2 },
  { id: 'ultrawide_action', label: 'Ultra-Wide Action', yawDeg: 18, pitchDeg: -6, distance: 2.95, fov: 58, rollDeg: 7 },
];

export interface RandomCameraAngleResult {
  presetIndex: number;
  label: string;
  yawDeg: number;
  pitchDeg: number;
  distance: number;
  fov: number;
  rollDeg: number;
}

/**
 * Generates a dynamic, well-framed YouTube thumbnail camera angle scaled automatically
 * to the active scene character count so 1v100 / crowd formations never get cropped.
 */
export function generateRandomThumbnailCameraAngle(options: {
  characterCount: number;
  previousIndex?: number;
  randomValue?: number;
  jitterValue?: number;
}): RandomCameraAngleResult {
  const count = Math.max(1, options.characterCount);
  const total = THUMBNAIL_CAMERA_ANGLES.length;
  const r = options.randomValue !== undefined ? Math.abs(options.randomValue) % 1 : Math.random();
  let idx = Math.floor(r * total) % total;
  if (options.previousIndex !== undefined && idx === options.previousIndex) {
    idx = (idx + 1 + Math.floor(((r * 7.3) % 1) * (total - 1))) % total;
  }
  const base = THUMBNAIL_CAMERA_ANGLES[idx];
  const j = options.jitterValue !== undefined ? (options.jitterValue - 0.5) * 2 : (Math.random() - 0.5) * 2;

  // Automatically widen distance smoothly for multi-character squads & armies
  const crowdScale =
    count <= 1 ? 1.0 : count <= 3 ? 1.28 : count <= 6 ? 1.58 : count <= 10 ? 1.85 : 2.12;

  const yawDeg = Math.round(base.yawDeg + j * 8);
  const pitchDeg = Math.max(-14, Math.min(36, Math.round(base.pitchDeg + j * 4)));
  const distance = Number(Math.max(2.1, Math.min(13.5, base.distance * crowdScale + j * 0.25)).toFixed(2));
  const fov = Math.max(28, Math.min(64, Math.round(base.fov + j * 3)));
  const rollDeg = Math.max(-12, Math.min(12, Math.round(base.rollDeg + j * 2)));

  return {
    presetIndex: idx,
    label: base.label,
    yawDeg,
    pitchDeg,
    distance,
    fov,
    rollDeg,
  };
}

/**
 * Computes the average world-space centroid of visible characters (or all characters if none visible).
 */
export function computeCharacterGroupCentroid(
  characters: Pick<CharacterEntity, 'position' | 'visible'>[]
): Vec3 {
  if (characters.length === 0) return [0, 0, 0];
  const visible = characters.filter((c) => c.visible);
  const list = visible.length > 0 ? visible : characters;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const c of list) {
    sx += c.position[0];
    sy += c.position[1];
    sz += c.position[2];
  }
  const n = list.length;
  return [
    Number((sx / n).toFixed(4)),
    Number((sy / n).toFixed(4)),
    Number((sz / n).toFixed(4)),
  ];
}

export interface CharacterTransformSnapshot {
  id: string;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

/**
 * Pure group-transform math: translates, rotates around a shared Y pivot, and uniformly scales
 * a set of character snapshots so every character moves together as a single rigid formation.
 */
export function computeTransformedCharacterGroup(
  snapshots: CharacterTransformSnapshot[],
  pivot: Vec3,
  deltaPos: Vec3,
  deltaRotYDeg: number,
  scaleFactor = 1
): CharacterTransformSnapshot[] {
  const rad = (deltaRotYDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const sf = Math.max(0.2, Math.min(4.0, scaleFactor));

  return snapshots.map((snap) => {
    const relX = (snap.position[0] - pivot[0]) * sf;
    const relY = (snap.position[1] - pivot[1]) * sf;
    const relZ = (snap.position[2] - pivot[2]) * sf;

    // Right-handed Y-axis rotation: x' = x*cos + z*sin, z' = -x*sin + z*cos
    const rotX = relX * cos + relZ * sin;
    const rotZ = -relX * sin + relZ * cos;

    return {
      id: snap.id,
      position: [
        Number((pivot[0] + rotX + deltaPos[0]).toFixed(4)),
        Number((pivot[1] + relY + deltaPos[1]).toFixed(4)),
        Number((pivot[2] + rotZ + deltaPos[2]).toFixed(4)),
      ],
      rotation: [
        snap.rotation[0],
        Number((snap.rotation[1] + deltaRotYDeg).toFixed(2)),
        snap.rotation[2],
      ],
      scale: [
        Number((snap.scale[0] * sf).toFixed(4)),
        Number((snap.scale[1] * sf).toFixed(4)),
        Number((snap.scale[2] * sf).toFixed(4)),
      ],
    };
  });
}

/**
 * Quick smoke color presets for thumbnail atmosphere controls.
 */
export const SMOKE_COLOR_SWATCHES: Array<{ id: string; label: string; color: string }> = [
  { id: 'white_mist', label: 'White Mist', color: '#E2E8F0' },
  { id: 'golden_haze', label: 'Golden Sun', color: '#F59E0B' },
  { id: 'cyan_magic', label: 'Cyan Magic', color: '#38BDF8' },
  { id: 'ender_purple', label: 'Ender Void', color: '#A855F7' },
  { id: 'lava_red', label: 'Nether Flame', color: '#EF4444' },
  { id: 'emerald_glow', label: 'Emerald Fog', color: '#10B981' },
  { id: 'frost_blue', label: 'Frost Ice', color: '#93C5FD' },
  { id: 'dark_smoke', label: 'Shadow Smoke', color: '#1E293B' },
];

/**
 * Computes a clean non-overlapping X offset when adding a new Solo, Multi-Character,
 * or Player-vs-Mobs pose into an existing scene without resetting current entities.
 */
export function computeAdditiveSceneOffset(
  existingPositions: Vec3[],
  incomingPositions: Vec3[],
  gapBlocks = 1.85
): Vec3 {
  if (existingPositions.length === 0) return [0, 0, 0];
  let existingMaxX = -Infinity;
  for (const p of existingPositions) {
    if (p[0] > existingMaxX) existingMaxX = p[0];
  }
  let incomingMinX = Infinity;
  for (const p of incomingPositions) {
    if (p[0] < incomingMinX) incomingMinX = p[0];
  }
  if (!Number.isFinite(existingMaxX)) return [0, 0, 0];
  if (!Number.isFinite(incomingMinX)) incomingMinX = 0;

  const shiftX = existingMaxX - incomingMinX + Math.max(1.0, gapBlocks);
  return [Number(shiftX.toFixed(2)), 0, 0];
}
