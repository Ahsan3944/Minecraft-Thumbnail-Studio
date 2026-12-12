export type Vec3 = [number, number, number];

export type BoneName =
  | 'head'
  | 'body'
  | 'rightArm'
  | 'leftArm'
  | 'rightLeg'
  | 'leftLeg';

export const BONE_NAMES: BoneName[] = [
  'head',
  'body',
  'rightArm',
  'leftArm',
  'rightLeg',
  'leftLeg',
];

export const BONE_LABELS: Record<BoneName, string> = {
  head: 'Head',
  body: 'Body / Torso',
  rightArm: 'Right Arm',
  leftArm: 'Left Arm',
  rightLeg: 'Right Leg',
  leftLeg: 'Left Leg',
};

export type PlayerVariant = 'classic' | 'slim';

export interface BoneTransform {
  position: Vec3;
  rotation: Vec3; // Degrees [X, Y, Z]
  scale: Vec3;
  pivotOffset: Vec3; // Pixels offset from anatomical pivot
  /** Mid-limb joint bend in degrees (0..135): forearm bends forward at elbow, shin bends backward at knee */
  bend?: number;
  locked: boolean;
  visible: boolean;
}

export type CharacterPoseMap = Record<BoneName, BoneTransform>;

export interface CharacterProportions {
  headSize: number;     // 0.5 - 2.0 (default 1)
  bodySize: number;     // 0.6 - 1.6 (default 1)
  bodyWidth: number;    // 0.6 - 1.6 (default 1)
  armLength: number;    // 0.6 - 1.6 (default 1)
  armWidth: number;     // 0.6 - 1.6 (default 1)
  legLength: number;    // 0.6 - 1.6 (default 1)
  overallScale: number; // 0.3 - 3.0 (default 1)
}

export interface SkinLayerVisibility {
  hat: boolean;
  jacket: boolean;
  leftSleeve: boolean;
  rightSleeve: boolean;
  leftPants: boolean;
  rightPants: boolean;
}

export type ArmorMaterial =
  | 'none'
  | 'leather'
  | 'chainmail'
  | 'iron'
  | 'golden'
  | 'diamond'
  | 'netherite'
  | 'turtle'
  | 'custom';

export type ArmorTrimPattern =
  | 'none'
  | 'bolt'
  | 'coast'
  | 'dune'
  | 'eye'
  | 'flow'
  | 'host'
  | 'raiser'
  | 'rib'
  | 'sentry'
  | 'shaper'
  | 'silence'
  | 'snout'
  | 'spire'
  | 'tide'
  | 'vex'
  | 'ward'
  | 'wayfinder'
  | 'wild';

export type ArmorTrimMaterial =
  | 'gold'
  | 'diamond'
  | 'emerald'
  | 'amethyst'
  | 'redstone'
  | 'quartz'
  | 'lapis'
  | 'netherite'
  | 'iron'
  | 'copper'
  | 'resin';

export type ArmorSlotName = 'helmet' | 'chestplate' | 'leggings' | 'boots';

export interface ArmorPieceState {
  material: ArmorMaterial;
  enchanted: boolean;
  glintIntensity: number;
  glintSpeed?: number;
  leatherColor: string;
  trimPattern?: ArmorTrimPattern;
  trimMaterial?: ArmorTrimMaterial;
  visible: boolean;
  scale: number;
  offset: Vec3;
  customTextureDataUrl?: string;
}

export interface CharacterEquipment {
  helmet: ArmorPieceState;
  chestplate: ArmorPieceState;
  leggings: ArmorPieceState;
  boots: ArmorPieceState;
  elytra: {
    equipped: boolean;
    enchanted: boolean;
    spread: number; // 0 to 1
    visible: boolean;
  };
  cape: {
    equipped: boolean;
    color: string;
    angle: number; // degrees
    visible: boolean;
  };
}

export interface EnchantmentSettings {
  enabled: boolean;
  intensity: number; // 0.1 - 2.0, vanilla ~0.75
  speed: number;     // 0.2 - 3.0, vanilla 1.0
  vanillaStyle: boolean;
  customColor: string; // Hex color when vanillaStyle is false
  customGlintDataUrl?: string;
}

export type AttachmentLocation =
  | 'rightHand'
  | 'leftHand'
  | 'back'
  | 'head'
  | 'body';

export type AssetCategory =
  | 'weapons'
  | 'tools'
  | 'items'
  | 'blocks'
  | 'guns'
  | 'customModels';

export interface BlockStateOptions {
  slabType?: 'bottom' | 'top' | 'double';
  stairFacing?: 'north' | 'south' | 'east' | 'west';
  stairShape?: 'straight' | 'outer_left' | 'outer_right';
  logAxis?: 'y' | 'x' | 'z';
  doorFacing?: 'north' | 'south' | 'east' | 'west';
  doorOpen?: boolean;
}

export interface AttachedObject {
  id: string;
  name: string;
  characterId: string;
  assetId: string;
  category: AssetCategory;
  location: AttachmentLocation;
  position: Vec3;
  rotation: Vec3; // Degrees
  scale: Vec3;
  visible: boolean;
  locked: boolean;
  enchantment: EnchantmentSettings;
  blockState?: BlockStateOptions;
  /** Toggle 3D muzzle flash & radial spark burst on 3D Guns */
  muzzleFlash?: boolean;
  customModelId?: string;
  textureOverrideDataUrl?: string;
}

export interface CharacterEntity {
  id: string;
  name: string;
  variant: PlayerVariant;
  skinId: string;
  position: Vec3;
  rotation: Vec3; // Degrees
  scale: Vec3;
  visible: boolean;
  locked: boolean;
  layers: SkinLayerVisibility;
  proportions: CharacterProportions;
  bones: CharacterPoseMap;
  equipment: CharacterEquipment;
}

export interface SkinAsset {
  id: string;
  name: string;
  variant: PlayerVariant;
  width: number;
  height: number;
  isLegacy64x32: boolean;
  dataUrl: string;
  builtIn?: boolean;
  createdAt: number;
}

export type CubeFaceName = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';

export interface FaceUV {
  uv: [number, number, number, number]; // [u1, v1, u2, v2] in texture pixels
  rotation: 0 | 90 | 180 | 270;
  visible: boolean;
  textureId?: string;
}

export interface ModelCube {
  id: string;
  name: string;
  groupId: string | null;
  from: Vec3; // Minecraft pixels (16px = 1 block)
  size: Vec3; // Width, Height, Depth in Minecraft pixels
  rotation: Vec3; // Degrees
  pivot: Vec3; // Pixels
  visible: boolean;
  locked: boolean;
  color: string;
  textureDataUrl?: string;
  faces: Record<CubeFaceName, FaceUV>;
  enchantment: EnchantmentSettings;
}

export interface ModelGroup {
  id: string;
  name: string;
  parentId: string | null;
  pivot: Vec3;
  rotation: Vec3;
  visible: boolean;
}

export interface ImportedMeshObject {
  id: string;
  name: string;
  format: 'bbmodel' | 'java-json' | 'glb' | 'gltf' | 'obj';
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  visible: boolean;
  locked: boolean;
  enchantment: EnchantmentSettings;
  /** For bbmodel/java-json we convert directly into editable cubes/groups */
  cubes?: ModelCube[];
  groups?: ModelGroup[];
  /** For glb/gltf/obj we store base64 data URL so project stays portable */
  sourceDataUrl?: string;
  mtlDataUrl?: string;
  textures: Record<string, string>; // key -> dataUrl
  validation: ImportValidationReport;
}

export interface ImportValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
}

export interface ImportValidationReport {
  format: string;
  formatVersion?: string;
  valid: boolean;
  elementCount: number;
  textureCount: number;
  missingTextures: string[];
  missingParents: string[];
  invalidUVs: number;
  unsupportedProperties: string[];
  issues: ImportValidationIssue[];
}

export interface ResourcePackAssetItem {
  id: string;
  name: string;
  namespace: string;
  path: string;
  kind: 'item' | 'block' | 'texture' | 'blockstate' | 'item_definition';
  packId: string;
  textureDataUrl?: string;
  modelJson?: Record<string, unknown>;
}

export interface ResourcePackRecord {
  id: string;
  name: string;
  sourceType: 'jar' | 'zip' | 'folder';
  minecraftVersion: string;
  packFormat: number;
  enabled: boolean;
  priority: number; // Higher overrides lower
  importedAt: number;
  assetCount: number;
  assets: ResourcePackAssetItem[];
  glintItemTextureUrl?: string;
  glintEntityTextureUrl?: string;
  /** Official texture registries keyed by Minecraft texture name (e.g. "diamond_sword", "grass_block_top") */
  blockTextures?: Record<string, string>;
  itemTextures?: Record<string, string>;
  armorTextures?: Record<string, string>;
  entityTextures?: Record<string, string>;
}

export type BackgroundSkyPreset =
  | 'studio_dark'
  | 'studio_white'
  | 'minecraft_day'
  | 'minecraft_forest'
  | 'minecraft_sunset'
  | 'minecraft_night'
  | 'minecraft_storm'
  | 'minecraft_ocean'
  | 'nether'
  | 'end'
  | 'transparent';

export type ArmyFormationStyle = 'rows' | 'surround_random' | 'scatter_world';
export type ArmyArmorStyle =
  | 'random'
  | 'rich_vs_poor'
  | 'enchanted_god'
  | 'none'
  | 'diamond'
  | 'iron'
  | 'netherite'
  | 'gold'
  | 'leather';
export type ArmyWeaponStyle =
  | 'sword_shield'
  | 'smp_variety'
  | 'sword'
  | 'mace'
  | 'axe_shield'
  | 'random'
  | 'none';
export type ArmySkinStyle = 'random_players' | 'smp_creators' | 'steve_alex';

export type BackgroundToolMode = 'select' | 'place' | 'erase' | 'paint';
export type BackgroundBrushSize = 1 | 3 | 5;

export type BlockShapeCode =
  | 'cube'
  | 'slab_b'
  | 'slab_t'
  | 'stair_n'
  | 'stair_s'
  | 'stair_e'
  | 'stair_w'
  | 'stair_nt'
  | 'stair_st'
  | 'stair_et'
  | 'stair_wt'
  | 'wall'
  | 'fence'
  | 'pane'
  | 'trapdoor_b'
  | 'trapdoor_t'
  | 'trapdoor_n'
  | 'trapdoor_s'
  | 'trapdoor_e'
  | 'trapdoor_w'
  | 'door_n'
  | 'door_s'
  | 'door_e'
  | 'door_w'
  | 'lantern'
  | 'lantern_hang'
  | 'chain'
  | 'rod'
  | 'carpet'
  | 'sign'
  | 'cross';

export interface BackgroundBlock {
  /** Stable unique block ID for selecting, moving, rotating & scaling individual blocks */
  uid?: string;
  x: number;
  y: number;
  z: number;
  blockId: string;
  /** Optional authentic Minecraft voxel shape (stairs, slabs, glass panes, walls, fences, lanterns, etc.) */
  shape?: BlockShapeCode;
  /** Optional local rotation in degrees [rx, ry, rz] */
  rotation?: Vec3;
  /** Optional local scale [sx, sy, sz] */
  scale?: Vec3;
  /** Optional official Minecraft block destroy stage (0..9); undefined = intact */
  destroyStage?: number;
}

export interface BackdropImageSettings {
  dataUrl: string | null;
  name: string;
  offsetX: number;    // -100 to 100 (%)
  offsetY: number;    // -100 to 100 (%)
  scale: number;      // 0.5 to 3.0
  blur: number;       // 0 to 40 (px)
  opacity: number;    // 0 to 1
  brightness: number; // 0.3 to 1.8
  contrast: number;   // 0.4 to 1.8
  saturation: number; // 0 to 2.0
  parallax: number;   // 0 to 1 (follows camera orbit yaw/pitch)
}

export type AtmosphereBlendMode = 'screen' | 'overlay' | 'soft-light' | 'multiply';

export interface BackgroundAtmosphereSettings {
  tintColor: string;
  tintOpacity: number; // 0 to 0.85
  tintBlendMode: AtmosphereBlendMode;
  smokeDensity: number; // 0 to 1
  smokeColor: string;
  smokeHeight: number;  // 0.15 to 1.0 (fraction of frame height from bottom)
  vignette: number;     // 0 to 0.85
}

export type CameraFrameAspect = '16:9' | '9:16' | '1:1' | '4:3' | '21:9';
export type CameraGridStyle = 'thirds' | 'quads' | 'golden' | 'crosshair' | 'diagonals' | 'none';
export type ExportQualityTier = '1080p' | '2k' | '4k' | '8k';

export interface CameraFrameSettings {
  enabled: boolean;
  aspect: CameraFrameAspect;
  showRuleOfThirds: boolean;
  gridStyle: CameraGridStyle;
  showSafeArea: boolean;
  targetQuality: ExportQualityTier;
}

export interface BackgroundWorldData {
  format: 'uobg';
  schemaVersion: number;
  name: string;
  skyPreset: BackgroundSkyPreset;
  visible: boolean;
  blocks: BackgroundBlock[];
  backdropImage?: BackdropImageSettings;
  atmosphere?: BackgroundAtmosphereSettings;
  /** Toggle for lighting up Nether Portal frames (swirling purple portal + purple PointLight + sparks) */
  netherPortalLit?: boolean;
  /** Intensity of Nether Portal purple lighting (0..2, default 1.2) */
  netherPortalGlow?: number;
  /** Render 3D blocky Minecraft clouds in outdoor skies (default true) */
  showClouds?: boolean;
  /** Render distant 3D Minecraft world horizon (mountains, trees, castle, ocean monument, nether cliffs, end towers) */
  showWorldHorizon?: boolean;
  /** Render soft diagonal sunbeams / underwater caustic rays (default true) */
  showSunRays?: boolean;
  /** Optional 3D Minecraft background army rally crowd (0..100 real-skin players behind or around the stage) */
  armyCrowdCount?: number;
  /** Formation layout: disciplined battle rows, organic 360° circle surround, or scattered SMP world */
  armyFormation?: ArmyFormationStyle;
  /** Armor / wealth tier style for background army players (default: random) */
  armyArmorStyle?: ArmyArmorStyle;
  /** Weapon/tool/shield loadout for background army players (default: sword_shield) */
  armyWeaponStyle?: ArmyWeaponStyle;
  /** Skin pool for background army players (default: random_players) */
  armySkinStyle?: ArmySkinStyle;
  /** Deterministic randomization seed for shuffling positions, poses, gear & skins */
  armySeed?: number;
}

export type BackgroundSetGroup =
  | 'The Ethereal'
  | 'Viral SMP'
  | 'PvP & Traps'
  | 'Cinematic'
  | 'Basic Sets'
  | 'Saved';

export interface SavedBackgroundSet {
  id: string;
  name: string;
  builtIn?: boolean;
  group?: BackgroundSetGroup;
  templateId?: string;
  updatedAt: number;
  data: BackgroundWorldData;
}

export type WorkspaceMode = 'model' | 'background';

export type MobType =
  | 'creeper'
  | 'zombie'
  | 'husk'
  | 'drowned'
  | 'skeleton'
  | 'stray'
  | 'bogged'
  | 'wither_skeleton'
  | 'spider'
  | 'cave_spider'
  | 'blaze'
  | 'breeze'
  | 'ghast'
  | 'slime'
  | 'magma_cube'
  | 'phantom'
  | 'guardian'
  | 'shulker'
  | 'pillager'
  | 'vindicator'
  | 'evoker'
  | 'witch'
  | 'piglin_brute'
  | 'creaking'
  | 'ravager'
  | 'hoglin'
  | 'silverfish'
  | 'endermite'
  | 'enderman'
  | 'piglin'
  | 'zombified_piglin'
  | 'iron_golem'
  | 'wolf'
  | 'bee'
  | 'polar_bear'
  | 'panda'
  | 'goat'
  | 'llama'
  | 'dolphin'
  | 'pufferfish'
  | 'villager'
  | 'wandering_trader'
  | 'snow_golem'
  | 'strider'
  | 'pig'
  | 'cow'
  | 'mooshroom'
  | 'sheep'
  | 'chicken'
  | 'fox'
  | 'cat'
  | 'horse'
  | 'sniffer'
  | 'camel'
  | 'turtle'
  | 'squid'
  | 'glow_squid'
  | 'bat'
  | 'parrot'
  | 'rabbit'
  | 'allay'
  | 'axolotl'
  | 'frog'
  | 'warden'
  | 'wither'
  | 'elder_guardian'
  | 'ender_dragon'
  | 'zombie_villager'
  | 'vex'
  | 'zoglin'
  | 'illusioner'
  | 'armadillo'
  | 'ocelot'
  | 'donkey'
  | 'mule'
  | 'skeleton_horse'
  | 'zombie_horse'
  | 'trader_llama'
  | 'cod'
  | 'salmon'
  | 'tropical_fish'
  | 'tadpole'
  | 'giant';

export type MobPosePresetId =
  | 'idle'
  | 'attack'
  | 'walk'
  | 'alert'
  | 'charge'
  | 'special'
  | 'hurt'
  | 'sit';

export interface MobBoneRotations {
  head: Vec3;
  body: Vec3;
  rightArm: Vec3;
  leftArm: Vec3;
  rightLeg: Vec3;
  leftLeg: Vec3;
}

export type MobCombatEffect =
  | 'none'
  | 'hurt'
  | 'critical_hit'
  | 'death_smoke'
  | 'angry'
  | 'heart';

export interface MobBodyFlex {
  /** Forward/backward torso & spine flex in degrees (-45..55) */
  forward: number;
  /** Torso yaw twist in degrees (-45..45) */
  twist: number;
  /** Sideways body tilt in degrees (-35..35) */
  sideLean: number;
}

export interface MobEquippedItem {
  assetId: string;
  enchanted: boolean;
  /** Local hand offset in blocks [x, y, z] */
  position: Vec3;
  /** Local rotation adjustment in degrees [x, y, z] */
  rotation: Vec3;
  /** Uniform scale multiplier (0.4..2.0, default 1.0) */
  scale: number;
}

export interface MobEntity {
  id: string;
  name: string;
  mobType: MobType;
  position: Vec3;
  rotation: Vec3; // Degrees
  scale: Vec3;
  visible: boolean;
  locked: boolean;
  posePreset: MobPosePresetId;
  boneRotations: MobBoneRotations;
  /** Optional per-bone local position offsets in Minecraft pixels */
  bonePositions?: Partial<Record<BoneName, Vec3>>;
  /** Optional per-bone scale multipliers [x, y, z] */
  boneScales?: Partial<Record<BoneName, Vec3>>;
  /** Flexible torso/spine lean, twist, and side-bend */
  bodyFlex?: MobBodyFlex;
  /** Official weapon, tool (pickaxe/sword/axe), or item held in Right Hand */
  rightHandItem?: MobEquippedItem | null;
  /** Official weapon, tool, shield, or item held in Left Hand */
  leftHandItem?: MobEquippedItem | null;
  /** Official Minecraft combat / status side effect (2D billboard sprites + hurt flash) */
  combatEffect?: MobCombatEffect;
  /** Mob-specific visual toggles: Charged Creeper, Enderman Held Grass Block, Sitting Wolf, etc. */
  variantToggle: boolean;
  /** Optional accent color (e.g., Wolf collar color) */
  accentColor: string;
  /** Authentic official Minecraft Baby Mob form (big baby head + 0.5x body proportions) */
  isBaby?: boolean;
  /** Official mob-specific behavior / state progress (0..100, scrubbable & stays locked at any point) */
  stateProgress?: number;
  /** Optional live motion/tremble animation loop for the active mob behavior state */
  animateState?: boolean;
}

export type BreakablePropKind = 'bed' | 'block' | 'tnt';

export interface BreakablePropEntity {
  id: string;
  name: string;
  kind: BreakablePropKind;
  /** e.g. 'red_bed', 'blue_bed', 'obsidian', 'diamond_block', 'white_wool', 'tnt' */
  assetId: string;
  position: Vec3;
  rotation: Vec3; // Degrees
  scale: Vec3;
  visible: boolean;
  locked: boolean;
  /** -1 = intact (0%), 0..9 = official Minecraft destroy_stage_0..9, 10 = fully shattered with smoke cloud! */
  destroyStage: number;
  /** Continuous 0..100 destroy progress (0 = intact, 1..94 = crack stages 0..9, 95..100 = shattered + smoke!) */
  destroyProgress?: number;
  /** Plays continuous 0..100 breaking & shatter smoke loop with hit shake */
  animateBreaking: boolean;
  /** Breaking speed multiplier (0.25..3.0) */
  breakSpeed: number;
  /** Renders flying voxel debris chips & destroy smoke puffs */
  showParticles: boolean;
  /** For kind === 'tnt': 0 = intact, 1..35 = primed fuse + sparks, 36..50 = swell, 51..75 = fireball, 76..100 = smoke cloud */
  tntBlastProgress?: number;
  /** For kind === 'tnt': plays continuous fuse -> explosion -> smoke loop */
  tntAnimateBlast?: boolean;
}

export interface CameraRigState {
  position: Vec3;
  target: Vec3;
  fov: number;
  roll: number; // Degrees
  projection: CameraProjection;
  yaw: number;
  pitch: number;
  distance: number;
}

export interface CameraBookmark {
  id: string;
  name: string;
  projection: CameraProjection;
  position: Vec3;
  target: Vec3;
  fov: number;
  roll: number;
}

export type PhotoCaptureLayer = 'full' | 'character_cutout' | 'background_only';

export interface CapturedPhoto {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  layer: PhotoCaptureLayer;
  transparent?: boolean;
  createdAt: number;
}

export type InterpolationMode =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'step';

export interface BonePoseSnapshot {
  rotation: Vec3;
  position?: Vec3;
  scale?: Vec3;
  bend?: number;
}

export interface PosePreset {
  id: string;
  name: string;
  category: 'Basic' | 'Action' | 'Combat' | 'Holding' | 'SMP Thumbnail' | 'Custom';
  builtIn?: boolean;
  bones: Record<BoneName, BonePoseSnapshot>;
  characterPositionOffset?: Vec3;
  characterRotationOffset?: Vec3;
}

export interface AnimationKeyframe {
  id: string;
  frame: number;
  interpolation: InterpolationMode;
  characterPosition?: Vec3;
  characterRotation?: Vec3;
  bones: Partial<Record<BoneName, BonePoseSnapshot>>;
  attachments?: Record<string, { position: Vec3; rotation: Vec3; scale: Vec3 }>;
}

export interface AnimationClip {
  id: string;
  name: string;
  characterId: string;
  fps: number;
  startFrame: number;
  endFrame: number;
  loop: boolean;
  keyframes: AnimationKeyframe[];
}

export type SelectionTarget =
  | { type: 'character'; characterId: string }
  | { type: 'characterGroup' }
  | { type: 'bone'; characterId: string; bone: BoneName }
  | { type: 'attachment'; attachmentId: string }
  | { type: 'cube'; cubeId: string }
  | { type: 'imported'; importedId: string }
  | { type: 'mob'; mobId: string }
  | { type: 'mobBone'; mobId: string; bone: BoneName }
  | { type: 'breakable'; propId: string }
  | { type: 'bgBlock'; blockUid: string }
  | null;

export type TransformMode = 'translate' | 'rotate' | 'scale';
export type TransformSpace = 'local' | 'world';
export type CameraProjection = 'perspective' | 'orthographic';
export type CameraViewPreset =
  | 'perspective'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'hero_left'
  | 'hero_right'
  | 'low_hero'
  | 'portrait';

export type ActiveModal =
  | null
  | 'skin-studio'
  | 'importer'
  | 'uv-editor'
  | 'export'
  | 'camera-photo'
  | 'wiki-browser'
  | 'help';

export interface EquipmentPreset {
  id: string;
  name: string;
  equipment: CharacterEquipment;
}

export interface AttachmentPreset {
  id: string;
  name: string;
  location: AttachmentLocation;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

export interface StudioProjectFile {
  format: 'uoproj';
  schemaVersion: number;
  appVersion: string;
  name: string;
  savedAt: string;
  characters: CharacterEntity[];
  attachments: AttachedObject[];
  customCubes: ModelCube[];
  customGroups: ModelGroup[];
  importedModels: ImportedMeshObject[];
  mobs?: MobEntity[];
  breakableProps?: BreakablePropEntity[];
  skins: SkinAsset[];
  customPoses: PosePreset[];
  animations: AnimationClip[];
  equipmentPresets: EquipmentPreset[];
  attachmentPresets: AttachmentPreset[];
  backgroundWorld?: BackgroundWorldData;
  cameraBookmarks?: CameraBookmark[];
  settings: {
    showGrid: boolean;
    showAxes: boolean;
    transparentBackground: boolean;
    cameraProjection: CameraProjection;
  };
}
