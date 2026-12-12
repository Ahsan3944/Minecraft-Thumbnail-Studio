import type { MobBoneRotations, MobCombatEffect, MobType, Vec3 } from '../types/studio';

/**
 * Pure, deterministic Official Minecraft Mob Behavior & State Engine.
 * Drives the scrubbable 0% -> 100% state bar in the Mob Inspector so every mob
 * locks cleanly at any authentic Minecraft stage (Iron Golem crackiness, Enderman
 * screaming jaw split + tremble, Creeper pre-explosion swell + white flash, Witch
 * splash potion throw, Warden sonic boom, Ghast fireball, Shulker shell peek, etc.)
 * using ONLY official Mojang Java Edition 1.21.4 textures and item sprites.
 */

export interface MobBehaviorConfig {
  label: string;
  shortHint: string;
  accentHex: string;
  /** Four milestone labels mapped to 0%, 35%, 70%, 100% quick buttons */
  stageLabels: [string, string, string, string];
  stagePercents: [number, number, number, number];
}

export type IronGolemCrackStage = 'none' | 'low' | 'medium' | 'high';

export interface CreeperSwellMetrics {
  xzScale: number;
  yScale: number;
  /** 0..0.92 white pre-detonation flash intensity */
  flashAlpha: number;
  isFlashing: boolean;
}

export interface EndermanAggroMetrics {
  /** Upper skull lift in Minecraft pixels (vanilla EndermanModel lifts upper head by 5.0px!) */
  jawLiftPx: number;
  /** Arm raise pitch in degrees */
  armLiftDeg: number;
  /** Rapid body trembling offset in world blocks [x, y, z] */
  shakeOffset: Vec3;
  /** Number of purple portal / rage particles around Enderman */
  particleCount: number;
  isScreaming: boolean;
}

export interface WitchPotionMetrics {
  /** Nose tilt upward in degrees while brewing/throwing */
  noseTiltDeg: number;
  /** Right arm pitch in degrees */
  armPitchDeg: number;
  /** True while holding splash potion in hand */
  potionInHand: boolean;
  /** 0..1 forward throw arc once released */
  thrownArcT: number;
  /** True near 85..100% when purple splash droplets burst */
  splashActive: boolean;
  /** Potion tint hex (purple instant harming / poison) */
  potionTintHex: string;
}

export type MobParticleStyle =
  | 'none'
  | 'enderman_portal'
  | 'witch_splash'
  | 'creeper_sparks'
  | 'warden_sonic'
  | 'blaze_fire'
  | 'breeze_wind'
  | 'wither_smoke'
  | 'dragon_breath'
  | 'iron_damage';

export interface OfficialParticleSpriteSpec {
  /** Verified Mojang 1.21.4 particle/*.png keys from OFFICIAL_PARTICLE_TEXTURE_FILES */
  textureKeys: string[];
  /** Official Minecraft vertex/sprite tint colors applied to grayscale/white Mojang sprites */
  tintColors: string[];
  /** World-space billboard sprite size in blocks */
  baseSize: number;
  /** Whether sprite uses additive glow or standard alpha blending */
  additive: boolean;
  /** Default opacity (0..1) */
  opacity: number;
  /** Spread layout mode around the mob */
  layout: 'ambient_halo' | 'side_burst' | 'forward_plume' | 'head_crown' | 'smoke_rise';
}

/**
 * Pure mapping from every MobParticleStyle and MobCombatEffect to authentic official Mojang
 * Java Edition 1.21.4 2D billboard sprites (rendered via THREE.Sprite — ZERO 3D cubes!).
 */
export function getOfficialParticleSpriteSpec(
  style: MobParticleStyle | MobCombatEffect
): OfficialParticleSpriteSpec | null {
  switch (style) {
    case 'enderman_portal':
      return {
        textureKeys: ['generic_0', 'generic_1', 'generic_2', 'generic_3', 'generic_4'],
        tintColors: ['#C040FF', '#A855F7', '#9333EA', '#E879F9'],
        baseSize: 0.24,
        additive: false,
        opacity: 0.92,
        layout: 'ambient_halo',
      };
    case 'witch_splash':
      return {
        textureKeys: ['effect_0', 'effect_2', 'effect_4', 'spell_3', 'spell_5'],
        tintColors: ['#A855F7', '#C084FC', '#9333EA', '#4ADE80'],
        baseSize: 0.26,
        additive: false,
        opacity: 0.92,
        layout: 'forward_plume',
      };
    case 'creeper_sparks':
      return {
        textureKeys: ['big_smoke_2', 'big_smoke_5', 'big_smoke_8', 'generic_4', 'generic_6'],
        tintColors: ['#E2E8F0', '#CBD5E1', '#F8FAFC', '#94A3B8'],
        baseSize: 0.34,
        additive: false,
        opacity: 0.85,
        layout: 'smoke_rise',
      };
    case 'warden_sonic':
      return {
        textureKeys: ['sculk_soul_0', 'sculk_charge_pop_0', 'sonic_boom_3', 'sonic_boom_7'],
        tintColors: ['#FFFFFF', '#67E8F9', '#22D3EE'],
        baseSize: 0.42,
        additive: true,
        opacity: 0.95,
        layout: 'forward_plume',
      };
    case 'blaze_fire':
      return {
        textureKeys: ['flame', 'big_smoke_2', 'big_smoke_5', 'flame'],
        tintColors: ['#FFFFFF', '#94A3B8', '#64748B', '#FFFFFF'],
        baseSize: 0.3,
        additive: false,
        opacity: 0.92,
        layout: 'smoke_rise',
      };
    case 'breeze_wind':
      return {
        textureKeys: ['gust_0', 'gust_4', 'gust_7'],
        tintColors: ['#FFFFFF', '#E0F2FE', '#BAE6FD'],
        baseSize: 0.46,
        additive: false,
        opacity: 0.88,
        layout: 'ambient_halo',
      };
    case 'wither_smoke':
      return {
        textureKeys: ['big_smoke_2', 'big_smoke_5', 'big_smoke_8', 'generic_5'],
        tintColors: ['#475569', '#334155', '#64748B'],
        baseSize: 0.38,
        additive: false,
        opacity: 0.86,
        layout: 'smoke_rise',
      };
    case 'dragon_breath':
      return {
        textureKeys: ['effect_2', 'effect_4', 'effect_6', 'spell_3'],
        tintColors: ['#D946EF', '#C026D3', '#E879F9'],
        baseSize: 0.36,
        additive: false,
        opacity: 0.9,
        layout: 'forward_plume',
      };
    case 'iron_damage':
      return {
        textureKeys: ['generic_2', 'generic_4', 'damage'],
        tintColors: ['#CBD5E1', '#94A3B8', '#FFFFFF'],
        baseSize: 0.24,
        additive: false,
        opacity: 0.9,
        layout: 'side_burst',
      };
    case 'hurt':
      return {
        textureKeys: ['damage', 'damage', 'generic_3', 'generic_5'],
        tintColors: ['#FFFFFF', '#FFFFFF', '#E2E8F0', '#CBD5E1'],
        baseSize: 0.28,
        additive: false,
        opacity: 0.95,
        layout: 'side_burst',
      };
    case 'critical_hit':
      return {
        textureKeys: ['critical_hit', 'critical_hit', 'sweep_3', 'critical_hit'],
        tintColors: ['#FFFFFF', '#FEF08A', '#FFFFFF', '#FDE047'],
        baseSize: 0.32,
        additive: false,
        opacity: 0.96,
        layout: 'side_burst',
      };
    case 'death_smoke':
      return {
        textureKeys: ['explosion_2', 'explosion_6', 'explosion_10', 'generic_2', 'generic_5'],
        tintColors: ['#FFFFFF', '#F1F5F9', '#E2E8F0'],
        baseSize: 0.48,
        additive: false,
        opacity: 0.9,
        layout: 'smoke_rise',
      };
    case 'angry':
      return {
        textureKeys: ['angry'],
        tintColors: ['#FFFFFF'],
        baseSize: 0.32,
        additive: false,
        opacity: 0.96,
        layout: 'head_crown',
      };
    case 'heart':
      return {
        textureKeys: ['heart'],
        tintColors: ['#FFFFFF'],
        baseSize: 0.3,
        additive: false,
        opacity: 0.96,
        layout: 'head_crown',
      };
    default:
      return null;
  }
}

export interface MobBehaviorEvaluation {
  progress: number;
  stageLabel: string;
  /** Optional official Mojang entity texture key that replaces the mob's base texture */
  mainTextureOverride?: string;
  /** Optional official Mojang entity overlay texture key draped over the mob's exact model boxes */
  extraOverlayKey?: string;
  /** 0..1 opacity for extraOverlayKey */
  extraOverlayOpacity: number;
  /** Whether extraOverlayKey uses additive emissive glow (e.g. Wither armor, Warden heart) */
  extraOverlayAdditive?: boolean;
  /** 0..1 crisp white pre-explosion flash overlay (Creeper swell!) */
  whiteFlashAlpha: number;
  /** Subtle red hurt tint strength (0..0.45) */
  hurtTintAlpha: number;
  /** Non-uniform body scale multiplier [x, y, z] (Creeper swell, Pufferfish puff, Slime squash) */
  bodyScale: Vec3;
  /** Rig local shake/bob offset in world blocks [x, y, z] */
  rigOffset: Vec3;
  /** Enderman upper skull separation in Minecraft pixels (0..5.2px) */
  endermanJawLiftPx: number;
  /** Witch nose upward tilt in degrees */
  witchNoseTiltDeg: number;
  /** Shulker upper shell vertical lift in Minecraft pixels (0..8px) */
  shulkerLidLiftPx: number;
  /** Shulker upper shell spin in degrees (0..180°) */
  shulkerLidSpinDeg: number;
  /** Magma Cube vertical accordion slice separation in Minecraft pixels */
  magmaSliceLiftPx: number;
  /** Ender Dragon lower jaw open angle in degrees */
  dragonJawOpenDeg: number;
  /** Additive per-bone Euler rotation offsets in degrees */
  boneRotationOffsets: Partial<MobBoneRotations>;
  /** Official Mojang item key held in mob's right hand (extruded 3D pixel sprite!) */
  heldOfficialItemKey?: string;
  /** Optional tint hex applied to held/thrown item (e.g. purple Splash Potion) */
  heldItemTintHex?: string;
  /** Official Mojang item/particle key launched forward in front of mob */
  thrownOfficialItemKey?: string;
  /** Local position offset in Minecraft pixels for launched projectile/effect */
  thrownItemOffsetPx?: Vec3;
  /** Scale multiplier for launched projectile/effect */
  thrownItemScale?: number;
  /** Ambient/action particle style */
  particleStyle: MobParticleStyle;
  /** Number of action particles (0..16) */
  particleCount: number;
  /** Hide folded villager arms when Witch/Vindicator/Evoker/Pillager raises active arms */
  uncrossArms?: boolean;
}

export function clampMobProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.max(0, Math.min(100, progress));
}

/**
 * Exact official Minecraft Java Edition Iron Golem crackiness thresholds:
 * - 100%..76% HP (0..24% damage): none
 * - 75%..51% HP (25..49% damage): low (iron_golem_crackiness_low.png)
 * - 50%..26% HP (50..74% damage): medium (iron_golem_crackiness_medium.png)
 * - 25%..0%  HP (75..100% damage): high (iron_golem_crackiness_high.png)
 */
export function getIronGolemCrackStage(progress: number): IronGolemCrackStage {
  const p = clampMobProgress(progress);
  if (p < 25) return 'none';
  if (p < 50) return 'low';
  if (p < 75) return 'medium';
  return 'high';
}

/**
 * Exact official Mojang CreeperRenderer.scale() pre-explosion swell + white flash math!
 */
export function computeCreeperSwellMetrics(
  progress: number,
  timeSec = 0
): CreeperSwellMetrics {
  const p = clampMobProgress(progress);
  const s = p / 100;
  if (s <= 0.001) {
    return { xzScale: 1, yScale: 1, flashAlpha: 0, isFlashing: false };
  }
  const pulse = 1 + Math.sin(s * 100 + timeSec * 14) * s * 0.012;
  const g = Math.min(1, s);
  const g2 = g * g;
  const xzScale = (1 + g2 * 0.42) * pulse;
  const yScale = (1 + g2 * 0.12) / pulse;

  // Classic Minecraft alternating bright white detonation flash that intensifies near 100%
  const flashWave =
    timeSec > 0
      ? Math.sin(timeSec * (10 + s * 22)) > -0.15
        ? 1
        : 0.25
      : s >= 0.85
        ? 1
        : Math.floor(p / 9) % 2 === 0
          ? 0.9
          : 0.35;
  const flashAlpha = s < 0.18 ? 0 : Math.min(0.68, ((s - 0.18) / 0.82) * 0.68 * flashWave);

  return {
    xzScale: Number(xzScale.toFixed(4)),
    yScale: Number(yScale.toFixed(4)),
    flashAlpha: Number(flashAlpha.toFixed(4)),
    isFlashing: flashAlpha > 0.12,
  };
}

/**
 * Exact official Minecraft Enderman screaming / aggro state:
 * - Upper head lifts up by up to 5.0 Minecraft pixels exposing the open mouth (EndermanModel.java)
 * - Arms lift into menacing claw reach
 * - Rapid high-frequency trembling/shaking jitter
 * - Purple portal/rage particles intensify
 */
export function computeEndermanAggroMetrics(
  progress: number,
  timeSec = 0
): EndermanAggroMetrics {
  const p = clampMobProgress(progress);
  const t = p / 100;
  if (t <= 0.02) {
    return {
      jawLiftPx: 0,
      armLiftDeg: 0,
      shakeOffset: [0, 0, 0],
      particleCount: 0,
      isScreaming: false,
    };
  }
  // Jaw opens rapidly once aggro passes 20%, reaching full 5.0px split at 75..100%
  const jawT = Math.max(0, Math.min(1, (t - 0.15) / 0.65));
  const jawLiftPx = Number((jawT * 5.0).toFixed(3));
  const armLiftDeg = Number((-t * 42).toFixed(2));

  // Trembling amplitude grows with aggro; deterministic micro-offset even when paused/scrubbed,
  // and rapid 35Hz buzz when timeSec animates!
  const amp = t < 0.25 ? 0 : ((t - 0.25) / 0.75) * 0.048;
  const phase = timeSec > 0 ? timeSec * 42 : p * 1.37;
  const shakeOffset: Vec3 = [
    Number((Math.sin(phase) * amp).toFixed(4)),
    Number((Math.cos(phase * 1.4) * amp * 0.35).toFixed(4)),
    Number((Math.sin(phase * 1.9 + 1.2) * amp * 0.75).toFixed(4)),
  ];

  const particleCount = Math.round(t * 14);
  return {
    jawLiftPx,
    armLiftDeg,
    shakeOffset,
    particleCount,
    isScreaming: t >= 0.35,
  };
}

/**
 * Exact official Minecraft Witch brewing & Splash Potion throw timeline:
 * - 0..14%: Idle folded arms
 * - 15..55%: Uncrosses right arm, tilts nose upward, holds official Splash Potion
 * - 56..69%: Winds arm back to aim throw
 * - 70..100%: Releases official Splash Potion arcing forward + purple splash burst at 86..100%
 */
export function computeWitchPotionMetrics(progress: number): WitchPotionMetrics {
  const p = clampMobProgress(progress);
  const t = p / 100;
  const noseTiltDeg = Number((-Math.min(1, t * 1.6) * 26).toFixed(2));

  let armPitchDeg = 0;
  if (p >= 12 && p < 55) {
    const u = (p - 12) / 43;
    armPitchDeg = -35 - u * 65; // raises potion up
  } else if (p >= 55 && p < 70) {
    const u = (p - 55) / 15;
    armPitchDeg = -100 - u * 35; // cock back to throw
  } else if (p >= 70) {
    const u = (p - 70) / 30;
    armPitchDeg = -135 + u * 85; // follow-through forward toss
  }

  const potionInHand = p >= 12 && p < 70;
  const thrownArcT = p >= 70 ? Number(((p - 70) / 30).toFixed(4)) : 0;
  const splashActive = p >= 86;

  return {
    noseTiltDeg,
    armPitchDeg: Number(armPitchDeg.toFixed(2)),
    potionInHand,
    thrownArcT,
    splashActive,
    potionTintHex: '#A855F7',
  };
}

/**
 * Returns the official Minecraft behavior/state scrubber config ONLY for mobs that genuinely have
 * an iconic special Minecraft state, transformation, or ranged/overlay action.
 * Ordinary mobs without a special transformation bar (Cow, Pig, Sheep, Zombie, Skeleton, Horse, etc.)
 * return null so their inspector stays clean and focused on flexible limb posing & hand equipment.
 */
export function getMobBehaviorConfig(mobType: MobType): MobBehaviorConfig | null {
  switch (mobType) {
    case 'iron_golem':
      return {
        label: 'Crackiness & Damage',
        shortHint: 'Official Mojang Iron Golem crack overlays (100% → 25% HP)',
        accentHex: '#EF4444',
        stageLabels: ['Intact', 'Low Cracks', 'Med Cracks', 'High Cracks'],
        stagePercents: [0, 35, 62, 90],
      };
    case 'enderman':
      return {
        label: 'Aggro Jaw Split & Tremble',
        shortHint: 'Official screaming jaw separation, shaking stance & portal particles',
        accentHex: '#C026D3',
        stageLabels: ['Calm', 'Stared At', 'Screaming', 'Full Rage'],
        stagePercents: [0, 30, 68, 100],
      };
    case 'creeper':
      return {
        label: 'Pre-Explosion Swell & Flash',
        shortHint: 'Official Creeper swell expansion & bright detonation flash',
        accentHex: '#22C55E',
        stageLabels: ['Calm', 'Fuse Lit', 'Swelling', 'Flash Boom'],
        stagePercents: [0, 32, 68, 96],
      };
    case 'witch':
      return {
        label: 'Potion Brew & Splash Throw',
        shortHint: 'Official Splash Potion wind-up, nose tilt & forward throw arc',
        accentHex: '#A855F7',
        stageLabels: ['Idle', 'Brewing', 'Aiming', 'Throw!'],
        stagePercents: [0, 35, 65, 92],
      };
    case 'warden':
      return {
        label: 'Sonic Boom & Heartbeat',
        shortHint: 'Official Warden glowing heart, pulsating spots & sonic boom beam',
        accentHex: '#22D3EE',
        stageLabels: ['Dormant', 'Sniffing', 'Charging', 'Sonic Boom'],
        stagePercents: [0, 35, 68, 100],
      };
    case 'wither':
      return {
        label: 'Wither Armor & Invulnerable',
        shortHint: 'Official Wither Armor shield layer & invulnerable blue skin',
        accentHex: '#60A5FA',
        stageLabels: ['Normal', 'Charging', 'Armor Shield', 'Invulnerable'],
        stagePercents: [0, 35, 68, 100],
      };
    case 'ender_dragon':
      return {
        label: 'Dragon Breath & Wing Flap',
        shortHint: 'Wide wing downstroke, roaring jaw open & Ender Dragon breath',
        accentHex: '#D946EF',
        stageLabels: ['Glide', 'Wing Beat', 'Jaw Roar', 'Dragon Breath'],
        stagePercents: [0, 35, 68, 100],
      };
    case 'ghast':
      return {
        label: 'Fireball Charge & Shoot',
        shortHint: 'Official red-eyed ghast_shooting texture & Fire Charge launch',
        accentHex: '#F97316',
        stageLabels: ['Floating', 'Inhaling', 'Red Eyes', 'Fireball!'],
        stagePercents: [0, 30, 62, 95],
      };
    case 'shulker':
      return {
        label: 'Shell Peek & Open Spin',
        shortHint: 'Official Shulker lid lift & 180° twist reveal',
        accentHex: '#A855F7',
        stageLabels: ['Closed', 'Peeking', 'Half Open', 'Full Open'],
        stagePercents: [0, 30, 65, 100],
      };
    case 'bee':
      return {
        label: 'Nectar to Angry Sting',
        shortHint: 'Official bee_nectar & red-eyed bee_angry lunge',
        accentHex: '#FACC15',
        stageLabels: ['Peaceful', 'Nectar', 'Angry Eyes', 'Sting Lunge'],
        stagePercents: [0, 34, 68, 100],
      };
    case 'wolf':
      return {
        label: 'Wild to Angry Attack',
        shortHint: 'Official wolf_angry red-eye texture & pounce stance',
        accentHex: '#EF4444',
        stageLabels: ['Calm', 'Alert', 'Angry Eyes', 'Bite Lunge'],
        stagePercents: [0, 35, 70, 100],
      };
    case 'fox':
      return {
        label: 'Awake to Curled Sleep',
        shortHint: 'Official fox_sleep closed-eye texture & cozy curl',
        accentHex: '#F97316',
        stageLabels: ['Awake', 'Drowsy', 'Curling', 'Sleeping'],
        stagePercents: [0, 35, 70, 100],
      };
    case 'strider':
      return {
        label: 'Lava Warm to Cold Shiver',
        shortHint: 'Official strider_cold purple shivering out-of-lava state',
        accentHex: '#818CF8',
        stageLabels: ['Warm Lava', 'Cooling', 'Cold Purple', 'Shivering'],
        stagePercents: [0, 35, 70, 100],
      };
    case 'creaking':
      return {
        label: 'Pale Eyes & Stalker Lunge',
        shortHint: 'Official glowing creaking_eyes layer & creeping ambush stance',
        accentHex: '#F97316',
        stageLabels: ['Frozen', 'Awakening', 'Glowing Eyes', 'Stalking'],
        stagePercents: [0, 35, 70, 100],
      };
    case 'breeze':
      return {
        label: 'Wind Charge Swirl',
        shortHint: 'Official breeze_wind vortex layer & Wind Charge throw',
        accentHex: '#38BDF8',
        stageLabels: ['Hover', 'Swirling', 'Charging', 'Wind Charge'],
        stagePercents: [0, 35, 68, 100],
      };
    case 'blaze':
      return {
        label: 'Fire Rod Flare & Blast',
        shortHint: 'Blazing rods flare outward & Fire Charge volley',
        accentHex: '#F59E0B',
        stageLabels: ['Hover', 'Igniting', 'Rods Flare', 'Fire Volley'],
        stagePercents: [0, 35, 68, 100],
      };
    case 'magma_cube':
    case 'slime':
      return {
        label: mobType === 'magma_cube' ? 'Accordion Jump Split' : 'Slime Jump Squash',
        shortHint:
          mobType === 'magma_cube'
            ? 'Magma Cube vertical slice separation mid-leap'
            : 'Authentic Slime jump squash-and-stretch',
        accentHex: mobType === 'magma_cube' ? '#EA580C' : '#4ADE80',
        stageLabels: ['Grounded', 'Squash', 'Mid-Air', 'Peak Leap'],
        stagePercents: [0, 32, 68, 100],
      };
    case 'pufferfish':
      return {
        label: 'Defense Puff-Up',
        shortHint: 'Inflates from deflated fish into full spiked puffer state',
        accentHex: '#FACC15',
        stageLabels: ['Deflated', 'Alert', 'Half Puff', 'Full Puff'],
        stagePercents: [0, 35, 68, 100],
      };
    case 'evoker':
      return {
        label: 'Fangs & Vex Spellcast',
        shortHint: 'Uncrosses arms high into official Evoker summoning pose',
        accentHex: '#FACC15',
        stageLabels: ['Folded', 'Chanting', 'Arms Up', 'Summon!'],
        stagePercents: [0, 35, 70, 100],
      };
    case 'polar_bear':
      return {
        label: 'Standing Rear Attack',
        shortHint: 'Rears up tall on hind legs like angry Minecraft Polar Bear',
        accentHex: '#E2E8F0',
        stageLabels: ['Four Legs', 'Growl', 'Rearing Up', 'Full Rear'],
        stagePercents: [0, 35, 70, 100],
      };
    case 'snow_golem':
      return {
        label: 'Snowball Toss',
        shortHint: 'Launches official Mojang Snowball forward',
        accentHex: '#7DD3FC',
        stageLabels: ['Idle', 'Scoop', 'Aim', 'Throw!'],
        stagePercents: [0, 35, 68, 100],
      };
    default:
      // Mobs without an iconic special state transformation do NOT show an unnecessary progress bar
      return null;
  }
}

export function hasMobSpecialBehavior(mobType: MobType): boolean {
  return getMobBehaviorConfig(mobType) !== null;
}

function pickStageLabel(cfg: MobBehaviorConfig | null, p: number): string {
  if (!cfg) return 'Idle';
  if (p < 20) return cfg.stageLabels[0];
  if (p < 52) return cfg.stageLabels[1];
  if (p < 82) return cfg.stageLabels[2];
  return cfg.stageLabels[3];
}

/**
 * Evaluates all official textures, overlays, scale swells, jaw/lid/slice offsets,
 * held/thrown official Mojang sprites, and bone offsets for any mob at 0..100%.
 */
export function evaluateMobBehaviorState(
  mobType: MobType,
  rawProgress: number,
  timeSec = 0
): MobBehaviorEvaluation {
  const p = clampMobProgress(rawProgress);
  const t = p / 100;
  const cfg = getMobBehaviorConfig(mobType);
  const stageLabel = pickStageLabel(cfg, p);

  const base: MobBehaviorEvaluation = {
    progress: p,
    stageLabel,
    extraOverlayOpacity: 0,
    whiteFlashAlpha: 0,
    hurtTintAlpha: 0,
    bodyScale: [1, 1, 1],
    rigOffset: [0, 0, 0],
    endermanJawLiftPx: 0,
    witchNoseTiltDeg: 0,
    shulkerLidLiftPx: 0,
    shulkerLidSpinDeg: 0,
    magmaSliceLiftPx: 0,
    dragonJawOpenDeg: 0,
    boneRotationOffsets: {},
    particleStyle: 'none',
    particleCount: 0,
  };

  if (!cfg || (p <= 0.01 && timeSec === 0)) {
    return base;
  }

  switch (mobType) {
    case 'iron_golem': {
      const stage = getIronGolemCrackStage(p);
      if (stage !== 'none') {
        base.extraOverlayKey = `iron_golem_crackiness_${stage}`;
        base.extraOverlayOpacity = 1;
        base.hurtTintAlpha = stage === 'high' ? 0.16 : stage === 'medium' ? 0.08 : 0;
        base.particleStyle = 'iron_damage';
        base.particleCount = stage === 'high' ? 8 : stage === 'medium' ? 4 : 2;
      }
      if (t > 0.25) {
        // Slightly hunched battle-worn posture as damage rises
        const hunch = (t - 0.25) / 0.75;
        base.boneRotationOffsets = {
          head: [hunch * 10, 0, 0],
          body: [hunch * 7, 0, 0],
          rightArm: [-hunch * 28, 0, -hunch * 6],
          leftArm: [-hunch * 16, 0, hunch * 6],
        };
      }
      return base;
    }

    case 'enderman': {
      const em = computeEndermanAggroMetrics(p, timeSec);
      base.endermanJawLiftPx = em.jawLiftPx;
      base.rigOffset = em.shakeOffset;
      base.particleStyle = em.particleCount > 0 ? 'enderman_portal' : 'none';
      base.particleCount = em.particleCount;
      base.boneRotationOffsets = {
        head: [-t * 10, 0, 0],
        rightArm: [em.armLiftDeg, 0, -t * 10],
        leftArm: [em.armLiftDeg, 0, t * 10],
      };
      return base;
    }

    case 'creeper': {
      const cm = computeCreeperSwellMetrics(p, timeSec);
      base.bodyScale = [cm.xzScale, cm.yScale, cm.xzScale];
      base.whiteFlashAlpha = cm.flashAlpha;
      base.particleStyle = p >= 25 ? 'creeper_sparks' : 'none';
      base.particleCount = p >= 25 ? Math.round(t * 10) : 0;
      if (timeSec > 0 && p >= 40) {
        const j = ((p - 40) / 60) * 0.025;
        base.rigOffset = [Math.sin(timeSec * 45) * j, 0, Math.cos(timeSec * 38) * j];
      }
      return base;
    }

    case 'witch': {
      const wm = computeWitchPotionMetrics(p);
      base.witchNoseTiltDeg = wm.noseTiltDeg;
      base.uncrossArms = p >= 12;
      base.heldItemTintHex = wm.potionTintHex;
      if (wm.potionInHand) {
        base.heldOfficialItemKey = 'splash_potion';
      }
      if (wm.thrownArcT > 0) {
        base.thrownOfficialItemKey = 'splash_potion';
        const arc = wm.thrownArcT;
        // Parabolic throw forward in +Z Minecraft pixels right in front of her throwing hand
        base.thrownItemOffsetPx = [
          -4.5 * (1 - arc),
          20 + Math.sin(arc * Math.PI) * 5 - arc * 3.5,
          10 + arc * 14,
        ];
        base.thrownItemScale = 0.95;
      }
      if (wm.splashActive || p >= 25) {
        base.particleStyle = 'witch_splash';
        base.particleCount = wm.splashActive ? 14 : 5;
      }
      base.boneRotationOffsets = {
        head: [-t * 10, 0, 0],
        rightArm: [wm.armPitchDeg, -8 * t, -6 * t],
        leftArm: [-18 * t, 6 * t, 6 * t],
      };
      return base;
    }

    case 'warden': {
      if (p >= 20) {
        base.extraOverlayKey = p >= 55 ? 'warden_heart' : 'warden_pulsating_spots';
        const pulse = timeSec > 0 ? 0.65 + 0.35 * Math.sin(timeSec * 8) : 1;
        base.extraOverlayOpacity = Math.min(1, ((p - 20) / 50) * pulse);
        base.extraOverlayAdditive = true;
      }
      base.boneRotationOffsets = {
        head: [-t * 18, 0, 0],
        body: [-t * 18, 0, 0],
        rightArm: [-t * 48, 0, -t * 24],
        leftArm: [-t * 48, 0, t * 24],
      };
      if (p >= 72) {
        const beamT = (p - 72) / 28;
        base.thrownOfficialItemKey = 'sonic_boom_7';
        base.thrownItemOffsetPx = [0, 24, 14 + beamT * 26];
        base.thrownItemScale = 1.6 + beamT * 0.9;
        base.particleStyle = 'warden_sonic';
        base.particleCount = 12;
      }
      return base;
    }

    case 'wither': {
      if (p >= 70) {
        base.mainTextureOverride = 'wither_invulnerable';
      }
      if (p >= 38) {
        base.extraOverlayKey = 'wither_armor';
        base.extraOverlayOpacity = Math.min(0.85, ((p - 38) / 40) * 0.8);
        base.extraOverlayAdditive = true;
      }
      base.particleStyle = p >= 25 ? 'wither_smoke' : 'none';
      base.particleCount = p >= 25 ? Math.round(t * 10) : 0;
      base.rigOffset = [0, t * 0.25 + (timeSec > 0 ? Math.sin(timeSec * 3.5) * 0.08 : 0), 0];
      return base;
    }

    case 'ender_dragon': {
      const flap = timeSec > 0 ? Math.sin(timeSec * 4.5) * 28 : (t - 0.35) * 48;
      base.dragonJawOpenDeg = t * 34;
      base.boneRotationOffsets = {
        head: [-t * 12, 0, 0],
        rightArm: [0, 0, flap],
        leftArm: [0, 0, -flap],
      };
      if (p >= 65) {
        base.particleStyle = 'dragon_breath';
        base.particleCount = 14;
      }
      return base;
    }

    case 'ghast': {
      if (p >= 45) {
        base.mainTextureOverride = 'ghast_shooting';
      }
      base.bodyScale = [1 + t * 0.08, 1 - t * 0.05, 1 + t * 0.08];
      if (p >= 60) {
        const arc = (p - 60) / 40;
        base.thrownOfficialItemKey = 'fire_charge';
        base.thrownItemOffsetPx = [0, 14, 12 + arc * 26];
        base.thrownItemScale = 1.05;
        base.particleStyle = 'blaze_fire';
        base.particleCount = 10;
      }
      return base;
    }

    case 'shulker': {
      base.shulkerLidLiftPx = Number((t * 7.5).toFixed(3));
      base.shulkerLidSpinDeg = Number((t * 180).toFixed(2));
      return base;
    }

    case 'bee': {
      if (p >= 55) {
        base.mainTextureOverride = 'bee_angry';
      } else if (p >= 22) {
        base.mainTextureOverride = 'bee_nectar';
      }
      const flap = timeSec > 0 ? Math.sin(timeSec * 28) * 35 : t * 28;
      base.boneRotationOffsets = {
        body: [p >= 55 ? 24 * t : 0, 0, 0],
        rightArm: [0, 0, flap],
        leftArm: [0, 0, -flap],
      };
      return base;
    }

    case 'wolf': {
      if (p >= 50) {
        base.mainTextureOverride = 'wolf_angry';
      }
      base.boneRotationOffsets = {
        head: [-12 * t, 0, 0],
        body: [10 * t, 0, 0],
        rightArm: [-24 * t, 0, 0],
        leftArm: [18 * t, 0, 0],
      };
      return base;
    }

    case 'fox': {
      if (p >= 55) {
        base.mainTextureOverride = 'fox_sleep';
      }
      base.rigOffset = [0, -t * 0.22, 0];
      base.boneRotationOffsets = {
        head: [18 * t, 42 * t, 0],
        body: [0, -18 * t, 0],
        rightArm: [65 * t, 0, 0],
        leftArm: [65 * t, 0, 0],
        rightLeg: [-65 * t, 0, 0],
        leftLeg: [-65 * t, 0, 0],
      };
      return base;
    }

    case 'strider': {
      if (p >= 45) {
        base.mainTextureOverride = 'strider_cold';
      }
      if (p >= 50) {
        const amp = ((p - 50) / 50) * 0.04;
        const ph = timeSec > 0 ? timeSec * 40 : p * 1.3;
        base.rigOffset = [Math.sin(ph) * amp, 0, Math.cos(ph * 1.4) * amp * 0.6];
      }
      return base;
    }

    case 'creaking': {
      if (p >= 25) {
        base.extraOverlayKey = 'creaking_eyes';
        base.extraOverlayOpacity = Math.min(1, (p - 25) / 40);
        base.extraOverlayAdditive = true;
      }
      base.boneRotationOffsets = {
        head: [8 * t, -14 * t, 12 * t],
        body: [12 * t, 0, -6 * t],
        rightArm: [-65 * t, 0, -10 * t],
        leftArm: [-40 * t, 0, 10 * t],
      };
      return base;
    }

    case 'breeze': {
      if (p >= 20) {
        base.extraOverlayKey = 'breeze_wind';
        base.extraOverlayOpacity = Math.min(0.85, t * 0.85);
        base.extraOverlayAdditive = true;
        base.particleStyle = 'breeze_wind';
        base.particleCount = Math.round(t * 10);
      }
      if (p >= 65) {
        const arc = (p - 65) / 35;
        base.thrownOfficialItemKey = 'wind_charge';
        base.thrownItemOffsetPx = [0, 16, 10 + arc * 22];
        base.thrownItemScale = 0.9;
      }
      base.rigOffset = [0, t * 0.25 + (timeSec > 0 ? Math.sin(timeSec * 5) * 0.08 : 0), 0];
      return base;
    }

    case 'blaze': {
      base.particleStyle = p >= 20 ? 'blaze_fire' : 'none';
      base.particleCount = p >= 20 ? Math.round(t * 12) : 0;
      base.boneRotationOffsets = {
        rightArm: [0, t * 90 + (timeSec > 0 ? timeSec * 120 : 0), -t * 18],
        leftArm: [0, -t * 90 - (timeSec > 0 ? timeSec * 120 : 0), t * 18],
      };
      if (p >= 65) {
        const arc = (p - 65) / 35;
        base.thrownOfficialItemKey = 'fire_charge';
        base.thrownItemOffsetPx = [0, 18, 10 + arc * 24];
        base.thrownItemScale = 0.85;
      }
      return base;
    }

    case 'magma_cube': {
      base.magmaSliceLiftPx = Number((t * 3.8).toFixed(3));
      base.rigOffset = [0, t * 0.42, 0];
      base.bodyScale = [1 - t * 0.08, 1 + t * 0.14, 1 - t * 0.08];
      return base;
    }

    case 'slime': {
      // 0..45% squash down, 45..100% stretch upward into jump
      if (p < 45) {
        const u = p / 45;
        base.bodyScale = [1 + u * 0.28, 1 - u * 0.3, 1 + u * 0.28];
      } else {
        const u = (p - 45) / 55;
        base.bodyScale = [1 - u * 0.18, 1 + u * 0.28, 1 - u * 0.18];
        base.rigOffset = [0, u * 0.55, 0];
      }
      return base;
    }

    case 'pufferfish': {
      const puff = 1 + t * 0.72;
      base.bodyScale = [puff, puff * 0.96, puff];
      return base;
    }

    case 'skeleton':
    case 'stray':
    case 'bogged': {
      if (p >= 15) {
        base.heldOfficialItemKey = p >= 58 ? 'bow_pulling_2' : 'bow';
      }
      base.boneRotationOffsets = {
        rightArm: [-90 * t, -8 * t, 0],
        leftArm: [-88 * t, 28 * t, 0],
      };
      return base;
    }

    case 'pillager': {
      base.uncrossArms = p >= 15;
      if (p >= 15) {
        base.heldOfficialItemKey = p >= 55 ? 'crossbow_arrow' : 'crossbow';
      }
      base.boneRotationOffsets = {
        rightArm: [-86 * t, -14 * t, 0],
        leftArm: [-82 * t, 22 * t, 0],
      };
      return base;
    }

    case 'vindicator': {
      base.uncrossArms = p >= 15;
      if (p >= 15) {
        base.heldOfficialItemKey = 'iron_axe';
      }
      base.boneRotationOffsets = {
        rightArm: [-135 * t, 0, -10 * t],
        leftArm: [-20 * t, 0, 12 * t],
      };
      return base;
    }

    case 'evoker': {
      base.uncrossArms = p >= 18;
      base.boneRotationOffsets = {
        rightArm: [-150 * t, 0, -24 * t],
        leftArm: [-150 * t, 0, 24 * t],
      };
      base.particleStyle = p >= 55 ? 'enderman_portal' : 'none';
      base.particleCount = p >= 55 ? 8 : 0;
      return base;
    }

    case 'drowned': {
      if (p >= 15) {
        base.heldOfficialItemKey = 'trident';
      }
      base.boneRotationOffsets = {
        rightArm: [-155 * t, 0, -14 * t],
        leftArm: [-35 * t, 0, 10 * t],
      };
      return base;
    }

    case 'piglin':
    case 'piglin_brute':
    case 'wither_skeleton': {
      if (p >= 15) {
        base.heldOfficialItemKey =
          mobType === 'piglin_brute'
            ? 'golden_axe'
            : mobType === 'piglin'
              ? 'golden_sword'
              : 'stone_sword';
      }
      base.boneRotationOffsets = {
        rightArm: [-115 * t, -8 * t, -8 * t],
        leftArm: [-24 * t, 8 * t, 8 * t],
      };
      return base;
    }

    case 'villager':
    case 'wandering_trader': {
      if (p >= 30) {
        base.heldOfficialItemKey = 'emerald';
      }
      base.boneRotationOffsets = {
        head: [6 * t, -8 * t, 0],
      };
      return base;
    }

    case 'snow_golem': {
      base.boneRotationOffsets = {
        rightArm: [-95 * t, 0, -15 * t],
        leftArm: [-40 * t, 0, 15 * t],
      };
      if (p >= 55) {
        const arc = (p - 55) / 45;
        base.thrownOfficialItemKey = 'snowball';
        base.thrownItemOffsetPx = [0, 18, 9 + arc * 22];
        base.thrownItemScale = 0.72;
      }
      return base;
    }

    case 'polar_bear': {
      base.boneRotationOffsets = {
        body: [-42 * t, 0, 0],
        head: [22 * t, 0, 0],
        rightArm: [-55 * t, 0, -12 * t],
        leftArm: [-55 * t, 0, 12 * t],
      };
      base.rigOffset = [0, t * 0.25, 0];
      return base;
    }

    case 'ravager':
    case 'hoglin':
    case 'goat': {
      base.boneRotationOffsets = {
        head: [34 * t, 0, 0],
        body: [8 * t, 0, 0],
        rightArm: [-30 * t, 0, 0],
        leftArm: [28 * t, 0, 0],
        rightLeg: [28 * t, 0, 0],
        leftLeg: [-30 * t, 0, 0],
      };
      return base;
    }

    case 'sheep': {
      base.boneRotationOffsets = {
        head: [42 * t, 0, 0],
      };
      return base;
    }

    case 'bat':
    case 'parrot':
    case 'phantom':
    case 'allay':
    case 'chicken': {
      const flap = timeSec > 0 ? Math.sin(timeSec * 12) * 38 : (t * 2 - 0.5) * 44;
      base.boneRotationOffsets = {
        rightArm: [0, 0, flap],
        leftArm: [0, 0, -flap],
      };
      if (mobType === 'bat' || mobType === 'phantom' || mobType === 'allay') {
        base.rigOffset = [0, t * 0.3, 0];
      }
      return base;
    }

    default: {
      base.boneRotationOffsets = {
        head: [-10 * t, 14 * t, 0],
        body: [8 * t, 0, 0],
        rightArm: [-55 * t, 0, -6 * t],
        leftArm: [-30 * t, 0, 6 * t],
        rightLeg: [-18 * t, 0, 0],
        leftLeg: [18 * t, 0, 0],
      };
      return base;
    }
  }
}
