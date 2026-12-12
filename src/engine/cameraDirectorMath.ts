import type { Vec3 } from '../types/studio';

export type CameraDirectorPresetId =
  | 'hero_right'
  | 'hero_left'
  | 'low_hero'
  | 'portrait'
  | 'over_shoulder'
  | 'wide_city'
  | 'dutch_action'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'top'
  | 'perspective';

export interface CameraPoseResult {
  position: Vec3;
  target: Vec3;
  fov: number;
  roll: number;
}

export interface SphericalCameraCoords {
  yaw: number;
  pitch: number;
  distance: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function clampCameraPitch(pitchDeg: number): number {
  return Math.max(-85, Math.min(85, pitchDeg));
}

export function clampCameraDistance(dist: number): number {
  return Math.max(0.6, Math.min(115, dist));
}

export function normalizeYawDeg(yawDeg: number): number {
  let y = ((yawDeg + 180) % 360 + 360) % 360 - 180;
  if (Object.is(y, -0)) y = 0;
  return Math.round(y * 10) / 10;
}

/**
 * Computes spherical orbit coordinates (yaw, pitch, distance) from camera position and look-at target.
 * Yaw 0° = camera on +Z looking toward -Z (standard front view).
 */
export function computeSphericalFromPose(position: Vec3, target: Vec3): SphericalCameraCoords {
  const dx = position[0] - target[0];
  const dy = position[1] - target[1];
  const dz = position[2] - target[2];
  const distance = Math.max(0.1, Math.hypot(dx, dy, dz));
  const yaw = Math.atan2(dx, dz) * RAD2DEG;
  const pitch = Math.asin(Math.max(-1, Math.min(1, dy / distance))) * RAD2DEG;
  return {
    yaw: normalizeYawDeg(yaw),
    pitch: Math.round(pitch * 10) / 10,
    distance: Math.round(distance * 100) / 100,
  };
}

/**
 * Computes exact 3D camera position from orbit target + spherical yaw/pitch/distance.
 */
export function computePositionFromSpherical(
  target: Vec3,
  yawDeg: number,
  pitchDeg: number,
  distance: number
): Vec3 {
  const clampedPitch = clampCameraPitch(pitchDeg);
  const clampedDist = clampCameraDistance(distance);
  const yawRad = yawDeg * DEG2RAD;
  const pitchRad = clampedPitch * DEG2RAD;
  const horiz = clampedDist * Math.cos(pitchRad);

  return [
    round3(target[0] + horiz * Math.sin(yawRad)),
    round3(target[1] + clampedDist * Math.sin(pitchRad)),
    round3(target[2] + horiz * Math.cos(yawRad)),
  ];
}

/**
 * Physical camera movement (WASD / QE / Move D-Pad):
 * Moves BOTH camera position and look-at target together along camera-local horizontal Forward,
 * camera-local Right, and world Up so moving forward/left/right/up/down feels natural like
 * Minecraft Spectator / Blender Fly Mode.
 */
export function computePhysicalCameraMove(
  position: Vec3,
  target: Vec3,
  deltaRight: number,
  deltaUp: number,
  deltaForward: number
): { position: Vec3; target: Vec3 } {
  // Forward vector from camera to target projected onto XZ plane (or full 3D if looking straight down/up)
  let fx = target[0] - position[0];
  let fy = target[1] - position[1];
  let fz = target[2] - position[2];
  const flatLen = Math.hypot(fx, fz);

  let fwdX = 0;
  let fwdZ = -1;
  if (flatLen > 1e-4) {
    fwdX = fx / flatLen;
    fwdZ = fz / flatLen;
  } else {
    const fullLen = Math.max(1e-4, Math.hypot(fx, fy, fz));
    fwdX = fx / fullLen;
    fwdZ = fz / fullLen;
  }

  // Right = Forward x WorldUp(0,1,0) = (-fwdZ, 0, fwdX) -> wait:
  // cross((fwdX, 0, fwdZ), (0, 1, 0)) = (0*0 - fwdZ*1, fwdZ*0 - fwdX*0, fwdX*1 - 0*0) = (-fwdZ, 0, fwdX)
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const moveX = rightX * deltaRight + fwdX * deltaForward;
  const moveY = deltaUp;
  const moveZ = rightZ * deltaRight + fwdZ * deltaForward;

  return {
    position: [round3(position[0] + moveX), round3(position[1] + moveY), round3(position[2] + moveZ)],
    target: [round3(target[0] + moveX), round3(target[1] + moveY), round3(target[2] + moveZ)],
  };
}

/**
 * Rotational camera movement in place (First-Person / Free-Look Pan & Tilt):
 * Keeps the camera's physical eye position FIXED and rotates the look-at target
 * smoothly left/right (`deltaYawDeg`) and up/down (`deltaPitchDeg`), preserving look distance.
 */
export function computeInPlaceCameraLook(
  position: Vec3,
  target: Vec3,
  deltaYawDeg: number,
  deltaPitchDeg: number
): { target: Vec3 } {
  const vx = target[0] - position[0];
  const vy = target[1] - position[1];
  const vz = target[2] - position[2];
  const dist = Math.max(0.5, Math.hypot(vx, vy, vz));

  // Look direction angles: lookYaw = atan2(vx, vz), lookPitch = asin(vy / dist)
  const currYaw = Math.atan2(vx, vz) * RAD2DEG;
  const currPitch = Math.asin(Math.max(-1, Math.min(1, vy / dist))) * RAD2DEG;

  // Positive deltaYawDeg turns camera to the right (clockwise from top -> decreases atan2(x,z))
  const nextYawRad = (currYaw - deltaYawDeg) * DEG2RAD;
  const nextPitchRad = clampCameraPitch(currPitch + deltaPitchDeg) * DEG2RAD;

  const horiz = dist * Math.cos(nextPitchRad);
  return {
    target: [
      round3(position[0] + horiz * Math.sin(nextYawRad)),
      round3(position[1] + dist * Math.sin(nextPitchRad)),
      round3(position[2] + horiz * Math.cos(nextYawRad)),
    ],
  };
}

/**
 * Subject-centered cinema camera presets!
 * Computes crisp camera position, target, FOV, and Dutch roll anchored around the active
 * character's actual world position (and optional facing yaw) so presets ALWAYS frame the
 * character accurately anywhere inside large worlds like The Ethereal!
 */
export function computeCharacterCameraPreset(
  heroPos: Vec3,
  heroYawDeg: number,
  preset: CameraDirectorPresetId
): CameraPoseResult {
  const [hx, hy, hz] = heroPos;
  const chestY = hy + 1.05;
  const headY = hy + 1.52;
  const yawRad = heroYawDeg * DEG2RAD;

  // Helper to place camera offset in character-facing local space (local +Z = in front of character)
  const offsetFromHero = (localRight: number, offsetY: number, localFront: number): Vec3 => {
    const sinY = Math.sin(yawRad);
    const cosY = Math.cos(yawRad);
    const wx = hx + localRight * cosY + localFront * sinY;
    const wz = hz - localRight * sinY + localFront * cosY;
    return [round3(wx), round3(hy + offsetY), round3(wz)];
  };

  switch (preset) {
    case 'hero_right':
      return {
        position: offsetFromHero(2.35, 1.65, 3.35),
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 44,
        roll: 0,
      };
    case 'hero_left':
      return {
        position: offsetFromHero(-2.35, 1.65, 3.35),
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 44,
        roll: 0,
      };
    case 'low_hero':
      return {
        position: offsetFromHero(1.75, 0.55, 2.9),
        target: [round3(hx), round3(hy + 1.35), round3(hz)],
        fov: 50,
        roll: 0,
      };
    case 'portrait':
      return {
        position: offsetFromHero(0.65, 1.56, 1.95),
        target: [round3(hx), round3(headY), round3(hz)],
        fov: 36,
        roll: 0,
      };
    case 'over_shoulder':
      return {
        position: offsetFromHero(1.05, 1.68, -1.95),
        target: offsetFromHero(-0.35, 1.35, 4.0),
        fov: 48,
        roll: 0,
      };
    case 'wide_city':
      return {
        position: offsetFromHero(-2.8, 2.4, 8.8),
        target: [round3(hx), round3(hy + 2.4), round3(hz - 1.5)],
        fov: 52,
        roll: 0,
      };
    case 'dutch_action':
      return {
        position: offsetFromHero(2.05, 0.85, 2.85),
        target: [round3(hx), round3(hy + 1.15), round3(hz)],
        fov: 52,
        roll: -11,
      };
    case 'front':
      return {
        position: offsetFromHero(0, 1.12, 4.0),
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 42,
        roll: 0,
      };
    case 'back':
      return {
        position: offsetFromHero(0, 1.15, -4.0),
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 42,
        roll: 0,
      };
    case 'left':
      return {
        position: offsetFromHero(4.0, 1.12, 0),
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 42,
        roll: 0,
      };
    case 'right':
      return {
        position: offsetFromHero(-4.0, 1.12, 0),
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 42,
        roll: 0,
      };
    case 'top':
      return {
        position: [round3(hx), round3(hy + 6.4), round3(hz + 0.05)],
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 46,
        roll: 0,
      };
    case 'perspective':
    default:
      return {
        position: offsetFromHero(2.35, 1.85, 3.65),
        target: [round3(hx), round3(chestY), round3(hz)],
        fov: 46,
        roll: 0,
      };
  }
}

/**
 * Computes the exact Y rotation (degrees) so an entity standing at `fromPos`
 * (whose front faces local +Z at yaw 0°) turns directly toward `toPos` (e.g., the camera).
 */
export function computeYawFacingTarget(fromPos: Vec3, toPos: Vec3): number {
  const dx = toPos[0] - fromPos[0];
  const dz = toPos[2] - fromPos[2];
  if (Math.hypot(dx, dz) < 1e-4) return 0;
  return normalizeYawDeg(Math.atan2(dx, dz) * RAD2DEG);
}
