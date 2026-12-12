import { create } from 'zustand';
import type {
  ActiveModal,
  AnimationClip,
  AnimationKeyframe,
  ArmorMaterial,
  ArmorPieceState,
  ArmorSlotName,
  ArmorTrimMaterial,
  ArmorTrimPattern,
  ArmyArmorStyle,
  ArmyFormationStyle,
  ArmySkinStyle,
  ArmyWeaponStyle,
  AttachedObject,
  AttachmentLocation,
  AttachmentPreset,
  BackdropImageSettings,
  BackgroundAtmosphereSettings,
  BackgroundBlock,
  BackgroundBrushSize,
  BackgroundSkyPreset,
  BackgroundToolMode,
  BackgroundWorldData,
  BlockStateOptions,
  BoneName,
  BoneTransform,
  BreakablePropEntity,
  BreakablePropKind,
  CameraBookmark,
  CameraFrameSettings,
  CameraProjection,
  CameraRigState,
  CameraViewPreset,
  CapturedPhoto,
  CharacterEntity,
  CharacterEquipment,
  CharacterPoseMap,
  CharacterProportions,
  CubeFaceName,
  EnchantmentSettings,
  EquipmentPreset,
  FaceUV,
  ImportedMeshObject,
  InterpolationMode,
  MobEntity,
  MobEquippedItem,
  MobPosePresetId,
  MobType,
  ModelCube,
  ModelGroup,
  PhotoCaptureLayer,
  PlayerVariant,
  PosePreset,
  ResourcePackRecord,
  SavedBackgroundSet,
  SelectionTarget,
  SkinAsset,
  SkinLayerVisibility,
  StudioProjectFile,
  TransformMode,
  TransformSpace,
  Vec3,
  WorkspaceMode,
} from '../types/studio';
import { BONE_NAMES } from '../types/studio';
import {
  BUILT_IN_POSES,
  MULTI_CHARACTER_POSES,
  createDefaultBoneTransform,
  createDefaultPoseMap,
  evaluateAnimationClip,
  mirrorCharacterPose,
  resolveScenePoseVariant,
  resolveSoloPoseVariant,
} from '../engine/animationEngine';
import {
  getBuiltInSkins,
  normalizeUploadedMinecraftSkin,
} from '../engine/proceduralSkins';
import {
  computePoseAwareHoldTransform,
  getCatalogAssetById,
  getOfficialItemHoldTransform,
} from '../engine/assetCatalog';
import {
  computeAdditiveSceneOffset,
  computeCharacterGroupCentroid,
  computeTransformedCharacterGroup,
  generateRandomThumbnailCameraAngle,
} from '../engine/cameraAndGroupUtils';
import { createDefaultEnchantment, createDefaultFaces } from '../engine/modelParsers';
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  parseAndValidateProject,
  serializeProject,
  STUDIO_APP_VERSION,
} from '../engine/projectSchema';
import {
  applyBrushToBlocks,
  ATMOSPHERE_PRESETS,
  createDefaultAtmosphere,
  createDefaultBackdropImage,
  createDefaultSavedBackgroundSets,
  createEmptyBackgroundWorld,
  createStarterBackdropTemplate,
  ensureBgBlockUids,
  getBgBlockUid,
  parseBackgroundWorld,
  serializeBackgroundWorld,
  type StarterBackdropTemplateId,
} from '../engine/backgroundBuilder';
import { getMobCatalogDef, getMobPoseDefaults } from '../engine/minecraftMobRig';
import { getBedColorDef } from '../engine/destroyStageEngine';
import { createOfficialMojangBasePack } from '../engine/officialMojangAssets';
import {
  groundSnapBackgroundBlocks,
  parseMinecraftSchematicBuffer,
  transformBackgroundBlocks,
} from '../engine/schematicImporter';
import {
  ETHEREAL_POSE_SPOTS,
  getEtherealPoseSpotById,
} from '../engine/etherealWorldSets';

const AUTOSAVE_KEY = 'ultraop_mc_studio_autosave_v1';
const RECENT_PROJECTS_KEY = 'ultraop_mc_studio_recent_v1';
const BG_SETS_STORAGE_KEY = 'ultraop_mc_studio_bgsets_v1';
const SAVED_SKINS_STORAGE_KEY = 'ultraop_mc_studio_saved_skins_v1';

function loadSavedCustomSkins(): SkinAsset[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_SKINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SkinAsset[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (sk) => sk && typeof sk.id === 'string' && typeof sk.dataUrl === 'string' && !sk.builtIn
    );
  } catch {
    return [];
  }
}

function persistSavedCustomSkins(skins: SkinAsset[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    const customOnly = skins.filter((sk) => !sk.builtIn).slice(0, 40);
    localStorage.setItem(SAVED_SKINS_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // ignore localStorage quota errors
  }
}

function getMergedSkinsWithSaved(extraSkins: SkinAsset[] = []): SkinAsset[] {
  const saved = loadSavedCustomSkins();
  const builtIn = getBuiltInSkins();
  const seen = new Set<string>();
  const merged: SkinAsset[] = [];
  for (const sk of [...extraSkins, ...saved, ...builtIn]) {
    if (!sk || seen.has(sk.id)) continue;
    seen.add(sk.id);
    merged.push(sk);
  }
  return merged;
}

function loadInitialSavedBackgroundSets(): SavedBackgroundSet[] {
  const defaults = createDefaultSavedBackgroundSets();
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(BG_SETS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as SavedBackgroundSet[];
    if (!Array.isArray(parsed)) return defaults;
    const customSets = parsed.filter((s) => s && !s.builtIn && s.data);
    return [...customSets, ...defaults];
  } catch {
    return defaults;
  }
}

function cloneBackgroundWorldFast(data: BackgroundWorldData): BackgroundWorldData {
  return {
    ...data,
    blocks: data.blocks.map((b) => ({
      ...b,
      ...(b.rotation ? { rotation: [...b.rotation] as Vec3 } : {}),
      ...(b.scale ? { scale: [...b.scale] as Vec3 } : {}),
    })),
    backdropImage: data.backdropImage ? { ...data.backdropImage } : undefined,
    atmosphere: data.atmosphere ? { ...data.atmosphere } : undefined,
  };
}

const INITIAL_SAVED_BG_SETS = loadInitialSavedBackgroundSets();
const INITIAL_DEFAULT_BG_SET =
  INITIAL_SAVED_BG_SETS.find((s) => s.templateId === 'ethereal_full_world') ??
  INITIAL_SAVED_BG_SETS.find((s) => s.group === 'The Ethereal') ??
  null;

function persistCustomBackgroundSets(sets: SavedBackgroundSet[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    const customOnly = sets.filter((s) => !s.builtIn);
    localStorage.setItem(BG_SETS_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // ignore quota errors
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultArmorPiece(): ArmorPieceState {
  return {
    material: 'none',
    enchanted: false,
    glintIntensity: 0.78,
    glintSpeed: 1.0,
    leatherColor: '#8E5835',
    trimPattern: 'none',
    trimMaterial: 'gold',
    visible: true,
    scale: 1,
    offset: [0, 0, 0],
  };
}

export function createDefaultEquipment(): CharacterEquipment {
  return {
    helmet: createDefaultArmorPiece(),
    chestplate: createDefaultArmorPiece(),
    leggings: createDefaultArmorPiece(),
    boots: createDefaultArmorPiece(),
    elytra: {
      equipped: false,
      enchanted: false,
      spread: 0.25,
      visible: true,
    },
    cape: {
      equipped: false,
      color: '#B91C1C',
      angle: 14,
      visible: true,
    },
  };
}

export function createDefaultProportions(): CharacterProportions {
  return {
    headSize: 1,
    bodySize: 1,
    bodyWidth: 1,
    armLength: 1,
    armWidth: 1,
    legLength: 1,
    overallScale: 1,
  };
}

export function createDefaultLayers(): SkinLayerVisibility {
  return {
    hat: true,
    jacket: true,
    leftSleeve: true,
    rightSleeve: true,
    leftPants: true,
    rightPants: true,
  };
}

export function createCharacterEntity(
  name: string,
  variant: PlayerVariant,
  skinId: string,
  posX = 0
): CharacterEntity {
  return {
    id: uid('char'),
    name,
    variant,
    skinId,
    position: [posX, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    visible: true,
    locked: false,
    layers: createDefaultLayers(),
    proportions: createDefaultProportions(),
    bones: createDefaultPoseMap(),
    equipment: createDefaultEquipment(),
  };
}

function createInitialSampleState() {
  const mergedSkins = getMergedSkinsWithSaved();
  const steve = createCharacterEntity('Steve', 'classic', 'builtin-skin-steve', 0.5);
  steve.position = [0.5, 0, 0.5];

  // Start Steve in an expressive "Holding Sword" pose so the 3D scene immediately shines
  const swordPose = BUILT_IN_POSES.find((p) => p.id === 'pose-holding-sword');
  if (swordPose) {
    for (const bone of BONE_NAMES) {
      steve.bones[bone].rotation = [...swordPose.bones[bone].rotation];
    }
  }

  const swordDef = getCatalogAssetById('diamond_sword')!;
  const initialSword: AttachedObject = {
    id: 'att-initial-sword',
    name: 'Diamond Sword',
    characterId: steve.id,
    assetId: swordDef.id,
    category: swordDef.category,
    location: 'rightHand',
    position: [...swordDef.defaultPosition],
    rotation: [...swordDef.defaultRotation],
    scale: [...swordDef.defaultScale],
    visible: true,
    locked: false,
    enchantment: {
      enabled: true,
      intensity: 0.78,
      speed: 1.0,
      vanillaStyle: true,
      customColor: '#A855F7',
    },
  };

  const defaultClip: AnimationClip = {
    id: 'clip-default',
    name: 'Sword Ready Idle',
    characterId: steve.id,
    fps: 24,
    startFrame: 0,
    endFrame: 48,
    loop: true,
    keyframes: [
      {
        id: 'kf-init-0',
        frame: 0,
        interpolation: 'easeInOut',
        bones: {
          head: { rotation: [-4, -12, 0] },
          body: { rotation: [4, -14, 0] },
          rightArm: { rotation: [-68, -14, -10] },
          leftArm: { rotation: [18, 12, 16] },
          rightLeg: { rotation: [-18, -8, -4] },
          leftLeg: { rotation: [20, 8, 4] },
        },
      },
      {
        id: 'kf-init-24',
        frame: 24,
        interpolation: 'easeInOut',
        bones: {
          head: { rotation: [-1, -8, 2] },
          body: { rotation: [6, -12, 0] },
          rightArm: { rotation: [-82, -16, -14] },
          leftArm: { rotation: [12, 14, 20] },
          rightLeg: { rotation: [-18, -8, -4] },
          leftLeg: { rotation: [20, 8, 4] },
        },
      },
      {
        id: 'kf-init-48',
        frame: 48,
        interpolation: 'easeInOut',
        bones: {
          head: { rotation: [-4, -12, 0] },
          body: { rotation: [4, -14, 0] },
          rightArm: { rotation: [-68, -14, -10] },
          leftArm: { rotation: [18, 12, 16] },
          rightLeg: { rotation: [-18, -8, -4] },
          leftLeg: { rotation: [20, 8, 4] },
        },
      },
    ],
  };

  return {
    projectName: 'Hero Pose Sample',
    characters: [steve],
    attachments: [initialSword],
    customCubes: [] as ModelCube[],
    customGroups: [] as ModelGroup[],
    importedModels: [] as ImportedMeshObject[],
    skins: mergedSkins,
    recentSkinIds: ['builtin-skin-steve', 'builtin-skin-alex'],
    customPoses: [] as PosePreset[],
    animations: [defaultClip],
    activeClipId: defaultClip.id,
    equipmentPresets: [] as EquipmentPreset[],
    attachmentPresets: [] as AttachmentPreset[],
    selection: { type: 'character', characterId: steve.id } as SelectionTarget,
  };
}

interface HistorySnapshot {
  characters: CharacterEntity[];
  attachments: AttachedObject[];
  customCubes: ModelCube[];
  customGroups: ModelGroup[];
  mobs: MobEntity[];
  breakableProps: BreakablePropEntity[];
}

function cloneSnapshot(s: HistorySnapshot): HistorySnapshot {
  return JSON.parse(JSON.stringify(s));
}

export interface StudioToast {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
}

export interface ViewportBridge {
  exportTransparentPng: (options: {
    width: number;
    height: number;
    transparent: boolean;
    layer?: PhotoCaptureLayer;
  }) => Promise<string | null>;
  exportGLB: (binary: boolean) => Promise<Blob | null>;
  exportOBJ: () => string | null;
  exportBackgroundGLB: (binary: boolean) => Promise<Blob | null>;
  exportBackgroundOBJ: () => string | null;
  getCameraSnapshot: () => CameraRigState | null;
  setCameraSpherical: (
    yawDeg: number,
    pitchDeg: number,
    distance: number,
    fov?: number,
    roll?: number
  ) => void;
  setCameraPose: (position: Vec3, target: Vec3, fov?: number, roll?: number) => void;
  moveCameraPhysical: (deltaRight: number, deltaUp: number, deltaForward: number) => void;
  rotateCameraInPlace: (deltaYawDeg: number, deltaPitchDeg: number) => void;
  orbitCameraBy: (deltaYawDeg: number, deltaPitchDeg: number, deltaDist?: number) => void;
  applyCharacterCameraPreset: (preset: import('../engine/cameraDirectorMath').CameraDirectorPresetId) => void;
  subscribeCameraChange?: (listener: (snap: CameraRigState) => void) => () => void;
}

export interface StudioState {
  // Project data
  projectName: string;
  characters: CharacterEntity[];
  attachments: AttachedObject[];
  customCubes: ModelCube[];
  customGroups: ModelGroup[];
  importedModels: ImportedMeshObject[];
  mobs: MobEntity[];
  breakableProps: BreakablePropEntity[];
  skins: SkinAsset[];
  recentSkinIds: string[];
  resourcePacks: ResourcePackRecord[];
  customPoses: PosePreset[];
  animations: AnimationClip[];
  activeClipId: string | null;
  equipmentPresets: EquipmentPreset[];
  attachmentPresets: AttachmentPreset[];
  favoriteAssetIds: string[];
  recentAssetIds: string[];

  // Selection & Clipboard
  selection: SelectionTarget;
  multiSelectionIds: string[];
  copiedRotation: Vec3 | null;
  copiedPose: CharacterPoseMap | null;

  // Viewport controls
  workspaceMode: WorkspaceMode;
  hideCharactersInBgMode: boolean;
  transformMode: TransformMode;
  transformSpace: TransformSpace;
  cameraProjection: CameraProjection;
  cameraFov: number;
  cameraRoll: number;
  cameraDirectorOpen: boolean;
  cameraLocked: boolean;
  cameraMoveMode: 'orbit' | 'freefly';
  cameraMoveSpeed: number;
  cameraViewRequest: { preset: CameraViewPreset | 'focus' | 'reset' | 'scene'; nonce: number } | null;
  cameraBookmarkRequest: {
    position: Vec3;
    target: Vec3;
    fov: number;
    roll: number;
    projection: CameraProjection;
    nonce: number;
  } | null;
  cameraBookmarks: CameraBookmark[];
  capturedPhotos: CapturedPhoto[];
  lastRandomCameraIndex: number;
  showGrid: boolean;
  showAxes: boolean;
  transparentBackground: boolean;

  // Block-by-Block Background Builder + Saved Sets + Backdrop Image & Atmosphere
  backgroundWorld: BackgroundWorldData;
  savedBackgroundSets: SavedBackgroundSet[];
  activeBackgroundSetId: string | null;
  bgBuilderActive: boolean;
  bgToolMode: BackgroundToolMode;
  bgSelectedBlockId: string;
  bgBrushSize: BackgroundBrushSize;
  cameraFrame: CameraFrameSettings;
  wikiSynced: boolean;
  wikiSyncing: boolean;
  wikiResolvedCount: number;

  // Timeline playback
  currentFrame: number;
  isPlaying: boolean;
  playbackSpeed: number;
  selectedInterpolation: InterpolationMode;

  // Panel & modal visibility + Clean Minimizable / Dockable / Zen Focus Workspace
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  timelineOpen: boolean;
  bgDrawerMinimized: boolean;
  bgDrawerDock: 'bottom' | 'right';
  bgDrawerSize: 'compact' | 'medium' | 'tall';
  zenMode: boolean;
  activeEtherealSpotId: string | null;
  activeModal: ActiveModal;
  toast: StudioToast | null;
  selectionScope: 'bone' | 'whole';

  // Undo / Redo
  historyPast: HistorySnapshot[];
  historyFuture: HistorySnapshot[];

  // Imperative 3D bridge
  viewportBridge: ViewportBridge | null;
  setViewportBridge: (bridge: ViewportBridge | null) => void;

  // Actions
  notify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  clearToast: () => void;
  setProjectName: (name: string) => void;
  newProject: (blank?: boolean) => void;
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Selection & Viewport actions
  setSelection: (target: SelectionTarget, additive?: boolean) => void;
  setSelectionScope: (scope: 'bone' | 'whole') => void;
  setTransformMode: (mode: TransformMode) => void;
  setTransformSpace: (space: TransformSpace) => void;
  setCameraProjection: (proj: CameraProjection) => void;
  requestCameraView: (preset: CameraViewPreset | 'focus' | 'reset' | 'scene') => void;
  toggleGrid: () => void;
  toggleAxes: () => void;
  toggleTransparentBackground: () => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  toggleTimeline: () => void;
  setBgDrawerMinimized: (minimized: boolean) => void;
  setBgDrawerDock: (dock: 'bottom' | 'right') => void;
  setBgDrawerSize: (size: 'compact' | 'medium' | 'tall') => void;
  toggleZenMode: () => void;
  setZenMode: (zen: boolean) => void;
  setActiveModal: (modal: ActiveModal) => void;

  // Character actions
  addCharacter: (variant: PlayerVariant, name?: string, skinId?: string) => void;
  duplicateCharacter: (characterId: string) => void;
  removeCharacter: (characterId: string) => void;
  updateCharacter: (characterId: string, patch: Partial<CharacterEntity>) => void;
  selectCharacterGroup: () => void;
  translateAllCharacters: (delta: Vec3, recordHistory?: boolean) => void;
  rotateAllCharactersY: (deltaDeg: number, recordHistory?: boolean) => void;
  groundAllCharacters: () => void;
  applyCharacterGroupSnapshots: (
    snapshots: Array<{ id: string; position: Vec3; rotation: Vec3; scale: Vec3 }>,
    recordHistory?: boolean
  ) => void;
  updateCharacterLayers: (characterId: string, patch: Partial<SkinLayerVisibility>) => void;
  updateCharacterProportions: (characterId: string, patch: Partial<CharacterProportions>) => void;
  resetCharacterProportions: (characterId: string) => void;
  updateBone: (
    characterId: string,
    bone: BoneName,
    patch: Partial<BoneTransform>,
    recordHistory?: boolean
  ) => void;
  resetBone: (characterId: string, bone: BoneName) => void;
  resetAllBones: (characterId: string) => void;
  mirrorPose: (characterId: string) => void;
  copyBoneRotation: (characterId: string, bone: BoneName) => void;
  pasteBoneRotation: (characterId: string, bone: BoneName) => void;
  copyFullPose: (characterId: string) => void;
  pasteFullPose: (characterId: string) => void;

  // Skin actions
  applySkinToCharacter: (characterId: string, skinId: string) => void;
  addSkin: (skin: SkinAsset) => void;
  duplicateSkin: (skinId: string) => void;
  deleteSkin: (skinId: string) => void;
  importMojangPlayerSkin: (
    username: string,
    targetCharacterId?: string
  ) => Promise<{ ok: boolean; message: string }>;

  // Armor & Equipment actions
  updateArmorSlot: (
    characterId: string,
    slot: ArmorSlotName,
    patch: Partial<ArmorPieceState>
  ) => void;
  equipFullArmorSet: (characterId: string, material: ArmorMaterial) => void;
  enchantAllArmor: (characterId: string, enchanted: boolean) => void;
  setArmorTrimAll: (
    characterId: string,
    trimPattern: ArmorTrimPattern,
    trimMaterial: ArmorTrimMaterial
  ) => void;
  setArmorGlintSpeedAll: (characterId: string, speed: number) => void;
  updateElytra: (
    characterId: string,
    patch: Partial<CharacterEquipment['elytra']>
  ) => void;
  updateCape: (
    characterId: string,
    patch: Partial<CharacterEquipment['cape']>
  ) => void;
  saveEquipmentPreset: (characterId: string, name: string) => void;
  applyEquipmentPreset: (characterId: string, presetId: string) => void;

  // Attachments (Weapons, Tools, Items, Blocks)
  attachCatalogAsset: (
    assetId: string,
    characterId?: string,
    locationOverride?: AttachmentLocation
  ) => void;
  equipHeadwear: (characterId: string, assetId: string | null) => void;
  updateAttachment: (
    attachmentId: string,
    patch: Partial<AttachedObject>,
    recordHistory?: boolean
  ) => void;
  updateAttachmentEnchantment: (
    attachmentId: string,
    patch: Partial<EnchantmentSettings>
  ) => void;
  toggleAttachmentEnchantment: (attachmentId: string) => void;
  updateAttachmentBlockState: (
    attachmentId: string,
    patch: Partial<BlockStateOptions>
  ) => void;
  resetAttachmentTransform: (attachmentId: string) => void;
  mirrorAttachmentLocation: (attachmentId: string) => void;
  detachObject: (attachmentId: string) => void;
  saveAttachmentPreset: (attachmentId: string, name: string) => void;
  applyAttachmentPreset: (attachmentId: string, presetId: string) => void;
  toggleFavoriteAsset: (assetId: string) => void;

  // Pose Library actions
  applyPosePreset: (
    characterId: string,
    poseId: string,
    options?: { variantIndex?: number; addNewCharacter?: boolean }
  ) => void;
  applyMultiCharacterScenePose: (
    scenePoseId: string,
    options?: { mode?: 'replace' | 'add'; variantIndex?: number }
  ) => void;
  saveCustomPose: (characterId: string, name: string) => void;
  duplicateCustomPose: (poseId: string) => void;
  deleteCustomPose: (poseId: string) => void;

  // Animation & Timeline actions
  setCurrentFrame: (frame: number, applyToScene?: boolean) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setSelectedInterpolation: (mode: InterpolationMode) => void;
  updateActiveClip: (patch: Partial<AnimationClip>) => void;
  addOrUpdateKeyframe: (characterId: string, frame?: number) => void;
  deleteKeyframe: (keyframeId: string) => void;
  duplicateKeyframe: (keyframeId: string, targetFrame: number) => void;
  moveKeyframe: (keyframeId: string, newFrame: number) => void;
  createNewClip: (characterId: string, name: string) => void;
  setActiveClip: (clipId: string) => void;

  // Custom Model Editor & UV Editor
  addCube: (groupId?: string | null) => void;
  duplicateCube: (cubeId: string) => void;
  deleteCube: (cubeId: string) => void;
  updateCube: (cubeId: string, patch: Partial<ModelCube>, recordHistory?: boolean) => void;
  updateCubeFaceUV: (cubeId: string, face: CubeFaceName, patch: Partial<FaceUV>) => void;
  resetCubeUVs: (cubeId: string) => void;
  addGroup: (name?: string) => void;
  deleteGroup: (groupId: string) => void;
  renameGroup: (groupId: string, name: string) => void;

  // Imported Models & Resource Packs
  addImportedModel: (model: ImportedMeshObject) => void;
  updateImportedModel: (id: string, patch: Partial<ImportedMeshObject>) => void;
  deleteImportedModel: (id: string) => void;
  addResourcePack: (pack: ResourcePackRecord) => void;
  toggleResourcePack: (packId: string) => void;
  moveResourcePackPriority: (packId: string, direction: 'up' | 'down') => void;
  removeResourcePack: (packId: string) => void;

  // Mobs (Side Characters & Creatures)
  addMob: (mobType: MobType, opts?: { isBaby?: boolean }) => void;
  updateMob: (mobId: string, patch: Partial<MobEntity>, recordHistory?: boolean) => void;
  duplicateMob: (mobId: string) => void;
  removeMob: (mobId: string) => void;
  applyMobPosePreset: (mobId: string, preset: MobPosePresetId) => void;
  updateMobBone: (
    mobId: string,
    bone: BoneName,
    patch: { rotation?: Vec3; position?: Vec3; scale?: Vec3 },
    recordHistory?: boolean
  ) => void;
  resetMobBone: (mobId: string, bone: BoneName) => void;
  resetAllMobBones: (mobId: string) => void;
  mirrorMobPose: (mobId: string) => void;
  equipMobItem: (
    mobId: string,
    hand: 'right' | 'left',
    assetId: string | null,
    enchanted?: boolean
  ) => void;
  updateMobEquippedItem: (
    mobId: string,
    hand: 'right' | 'left',
    patch: Partial<MobEquippedItem>
  ) => void;

  // Breakable Blocks, 3D Beds & Interactive TNT Blast
  addBreakableProp: (kind: BreakablePropKind, assetId: string, initialStage?: number) => void;
  addInteractiveTntProp: () => void;
  updateBreakableProp: (
    propId: string,
    patch: Partial<BreakablePropEntity>,
    recordHistory?: boolean
  ) => void;
  removeBreakableProp: (propId: string) => void;

  // Dedicated Background Studio Workspace & Saved Sets
  setWorkspaceMode: (mode: WorkspaceMode) => void;
  toggleHideCharactersInBgMode: () => void;
  saveCurrentAsBackgroundSet: (name?: string) => void;
  loadBackgroundSet: (setId: string) => void;
  applyEtherealPoseSpot: (spotId: string) => void;
  loadRandomEtherealSet: () => void;
  importSchematicFile: (
    buffer: ArrayBuffer,
    filename: string
  ) => Promise<{ ok: boolean; message: string }>;
  transformBackgroundWorld: (opts: {
    dx?: number;
    dy?: number;
    dz?: number;
    rotateQuarterTurns?: number;
    groundSnap?: boolean;
  }) => void;
  moveCharactersToBackgroundFront: () => void;
  duplicateBackgroundSet: (setId: string) => void;
  deleteBackgroundSet: (setId: string) => void;
  createNewBlankBackgroundSet: () => void;

  // Background World Builder (Block-by-Block + Standalone Import/Export)
  toggleBgBuilder: (force?: boolean) => void;
  setBgToolMode: (mode: BackgroundToolMode) => void;
  setBgSelectedBlockId: (blockId: string) => void;
  setBgBrushSize: (size: BackgroundBrushSize) => void;
  setBgSkyPreset: (preset: BackgroundSkyPreset) => void;
  updateBgSkyOptions: (patch: {
    showClouds?: boolean;
    showWorldHorizon?: boolean;
    showSunRays?: boolean;
  }) => void;
  setBackgroundArmyCrowdCount: (count: number) => void;
  updateBackgroundArmyOptions: (patch: {
    armyCrowdCount?: number;
    armyFormation?: ArmyFormationStyle;
    armyArmorStyle?: ArmyArmorStyle;
    armyWeaponStyle?: ArmyWeaponStyle;
    armySkinStyle?: ArmySkinStyle;
    armySeed?: number;
  }) => void;
  toggleBgVisible: () => void;
  setBgVisible: (visible: boolean) => void;
  setNetherPortalLit: (lit: boolean) => void;
  setNetherPortalGlow: (glow: number) => void;
  setBgName: (name: string) => void;
  placeOrEditBgBlock: (
    x: number,
    y: number,
    z: number,
    modeOverride?: BackgroundToolMode
  ) => void;
  updateBgBlock: (blockUid: string, patch: Partial<BackgroundBlock>) => void;
  duplicateBgBlock: (blockUid: string) => void;
  deleteBgBlock: (blockUid: string) => void;
  applyStarterBackdrop: (templateId: StarterBackdropTemplateId) => void;
  clearBgBlocks: () => void;
  importBackgroundJson: (rawJson: string) => { ok: boolean; message: string };
  exportBackgroundJson: () => string;
  updateBackdropImage: (patch: Partial<BackdropImageSettings>) => void;
  clearBackdropImage: () => void;
  updateAtmosphere: (patch: Partial<BackgroundAtmosphereSettings>) => void;
  applyAtmospherePreset: (presetId: string) => void;
  updateCameraFrame: (patch: Partial<CameraFrameSettings>) => void;
  syncOfficialMinecraftWiki: (silent?: boolean) => Promise<void>;
  applyWikiTextureToStudio: (
    kind: 'item' | 'block',
    key: string,
    label: string,
    proxyUrl: string
  ) => void;

  // Camera Angle & Photo Studio
  setCameraFov: (fov: number) => void;
  setCameraRoll: (roll: number) => void;
  setCameraDirectorOpen: (open: boolean) => void;
  toggleCameraDirector: () => void;
  setCameraLocked: (locked: boolean) => void;
  toggleCameraLocked: () => void;
  setCameraMoveMode: (mode: 'orbit' | 'freefly') => void;
  setCameraMoveSpeed: (speed: number) => void;
  applyRandomCameraAngle: () => void;
  saveCameraBookmark: (name: string) => void;
  applyCameraBookmark: (bookmarkId: string) => void;
  deleteCameraBookmark: (bookmarkId: string) => void;
  addCapturedPhoto: (photo: Omit<CapturedPhoto, 'id' | 'createdAt'>) => void;
  deleteCapturedPhoto: (photoId: string) => void;
  clearCapturedPhotos: () => void;

  // Project Serialization (.uoproj) & Autosave
  buildProjectFile: () => StudioProjectFile;
  loadProjectFromJson: (rawText: string) => { ok: boolean; message: string; warnings: string[] };
  saveAutosave: () => void;
  hasAutosave: () => boolean;
  restoreAutosave: () => boolean;
}

const initial = createInitialSampleState();

export const useStudioStore = create<StudioState>((set, get) => ({
  projectName: initial.projectName,
  characters: initial.characters,
  attachments: initial.attachments,
  customCubes: initial.customCubes,
  customGroups: initial.customGroups,
  importedModels: initial.importedModels,
  mobs: [],
  breakableProps: [],
  skins: initial.skins,
  recentSkinIds: initial.recentSkinIds,
  resourcePacks: [createOfficialMojangBasePack()],
  customPoses: initial.customPoses,
  animations: initial.animations,
  activeClipId: initial.activeClipId,
  equipmentPresets: initial.equipmentPresets,
  attachmentPresets: initial.attachmentPresets,
  favoriteAssetIds: ['diamond_sword', 'shield', 'grass_block', 'netherite_axe'],
  recentAssetIds: ['diamond_sword'],

  selection: initial.selection,
  multiSelectionIds: [],
  selectionScope: 'bone',
  copiedRotation: null,
  copiedPose: null,

  workspaceMode: 'model',
  hideCharactersInBgMode: false,
  transformMode: 'rotate',
  transformSpace: 'local',
  cameraProjection: 'perspective',
  cameraFov: 48,
  cameraRoll: 0,
  cameraDirectorOpen: false,
  cameraLocked: false,
  cameraMoveMode: 'orbit',
  cameraMoveSpeed: 1,
  cameraViewRequest: null,
  cameraBookmarkRequest: null,
  cameraBookmarks: [],
  capturedPhotos: [],
  lastRandomCameraIndex: -1,
  showGrid: true,
  showAxes: true,
  transparentBackground: false,

  backgroundWorld: INITIAL_DEFAULT_BG_SET
    ? cloneBackgroundWorldFast(INITIAL_DEFAULT_BG_SET.data)
    : createEmptyBackgroundWorld('Minecraft Backdrop'),
  savedBackgroundSets: INITIAL_SAVED_BG_SETS,
  activeBackgroundSetId: INITIAL_DEFAULT_BG_SET?.id ?? null,
  activeEtherealSpotId: INITIAL_DEFAULT_BG_SET?.templateId === 'ethereal_full_world' ? 'bank_of_virtue' : null,
  bgBuilderActive: false,
  bgToolMode: 'select',
  bgSelectedBlockId: 'grass_block',
  bgBrushSize: 1,
  cameraFrame: {
    enabled: false,
    aspect: '16:9',
    showRuleOfThirds: true,
    gridStyle: 'thirds',
    showSafeArea: true,
    targetQuality: '4k',
  },
  wikiSynced: false,
  wikiSyncing: false,
  wikiResolvedCount: 0,

  currentFrame: 0,
  isPlaying: false,
  playbackSpeed: 1,
  selectedInterpolation: 'easeInOut',

  leftPanelOpen: true,
  rightPanelOpen: true,
  timelineOpen: false,
  bgDrawerMinimized: false,
  bgDrawerDock: 'bottom',
  bgDrawerSize: 'compact',
  zenMode: false,
  activeModal: null,
  toast: null,

  historyPast: [],
  historyFuture: [],

  viewportBridge: null,
  setViewportBridge: (bridge) => set({ viewportBridge: bridge }),

  notify: (message, kind = 'info') =>
    set({ toast: { id: Date.now(), kind, message } }),
  clearToast: () => set({ toast: null }),

  setProjectName: (name) => set({ projectName: name }),

  newProject: (blank = false) => {
    const mergedSkins = getMergedSkinsWithSaved();
    if (blank) {
      const freshSteve = createCharacterEntity('Steve', 'classic', 'builtin-skin-steve', 0);
      set({
        projectName: 'Untitled Character Project',
        characters: [freshSteve],
        attachments: [],
        customCubes: [],
        customGroups: [],
        importedModels: [],
        mobs: [],
        breakableProps: [],
        skins: mergedSkins,
        selection: { type: 'character', characterId: freshSteve.id },
        historyPast: [],
        historyFuture: [],
        currentFrame: 0,
        isPlaying: false,
        cameraLocked: false,
      });
      get().notify('Created new blank project with Steve', 'success');
    } else {
      const sample = createInitialSampleState();
      set({
        projectName: sample.projectName,
        characters: sample.characters,
        attachments: sample.attachments,
        customCubes: [],
        customGroups: [],
        importedModels: [],
        mobs: [],
        breakableProps: [],
        skins: sample.skins,
        animations: sample.animations,
        activeClipId: sample.activeClipId,
        selection: sample.selection,
        historyPast: [],
        historyFuture: [],
        currentFrame: 0,
        isPlaying: false,
        cameraLocked: false,
      });
      get().notify('Loaded sample Hero Pose project', 'info');
    }
  },

  pushHistory: () => {
    const s = get();
    const snap = cloneSnapshot({
      characters: s.characters,
      attachments: s.attachments,
      customCubes: s.customCubes,
      customGroups: s.customGroups,
      mobs: s.mobs,
      breakableProps: s.breakableProps,
    });
    const nextPast = [...s.historyPast.slice(-29), snap];
    set({ historyPast: nextPast, historyFuture: [] });
  },

  undo: () => {
    const s = get();
    if (s.historyPast.length === 0) return;
    const prev = s.historyPast[s.historyPast.length - 1];
    const current = cloneSnapshot({
      characters: s.characters,
      attachments: s.attachments,
      customCubes: s.customCubes,
      customGroups: s.customGroups,
      mobs: s.mobs,
      breakableProps: s.breakableProps,
    });
    set({
      characters: prev.characters,
      attachments: prev.attachments,
      customCubes: prev.customCubes,
      customGroups: prev.customGroups,
      mobs: prev.mobs,
      breakableProps: prev.breakableProps,
      historyPast: s.historyPast.slice(0, -1),
      historyFuture: [current, ...s.historyFuture.slice(0, 29)],
    });
    get().notify('Undo applied', 'info');
  },

  redo: () => {
    const s = get();
    if (s.historyFuture.length === 0) return;
    const next = s.historyFuture[0];
    const current = cloneSnapshot({
      characters: s.characters,
      attachments: s.attachments,
      customCubes: s.customCubes,
      customGroups: s.customGroups,
      mobs: s.mobs,
      breakableProps: s.breakableProps,
    });
    set({
      characters: next.characters,
      attachments: next.attachments,
      customCubes: next.customCubes,
      customGroups: next.customGroups,
      mobs: next.mobs,
      breakableProps: next.breakableProps,
      historyPast: [...s.historyPast.slice(-29), current],
      historyFuture: s.historyFuture.slice(1),
    });
    get().notify('Redo applied', 'info');
  },

  setSelection: (target, additive = false) =>
    set((s) => {
      if (!target) return { selection: null, multiSelectionIds: [] };
      const id =
        target.type === 'character'
          ? target.characterId
          : target.type === 'bone'
            ? `${target.characterId}:${target.bone}`
            : target.type === 'attachment'
              ? target.attachmentId
              : target.type === 'cube'
                ? target.cubeId
                : target.type === 'mob'
                  ? target.mobId
                  : target.type === 'mobBone'
                    ? `${target.mobId}:${target.bone}`
                    : target.type === 'breakable'
                      ? target.propId
                      : target.type === 'bgBlock'
                        ? target.blockUid
                        : target.type === 'characterGroup'
                          ? 'character-group-all'
                          : target.importedId;
      if (additive) {
        const exists = s.multiSelectionIds.includes(id);
        return {
          selection: target,
          multiSelectionIds: exists
            ? s.multiSelectionIds.filter((x) => x !== id)
            : [...s.multiSelectionIds, id],
        };
      }
      return { selection: target, multiSelectionIds: [id] };
    }),

  setSelectionScope: (scope) =>
    set((s) => {
      if (scope === 'whole') {
        if (s.selection?.type === 'bone') {
          return {
            selectionScope: scope,
            selection: { type: 'character', characterId: s.selection.characterId },
            multiSelectionIds: [s.selection.characterId],
            transformMode: s.transformMode === 'scale' ? 'scale' : 'translate',
          };
        }
        if (s.selection?.type === 'mobBone') {
          return {
            selectionScope: scope,
            selection: { type: 'mob', mobId: s.selection.mobId },
            multiSelectionIds: [s.selection.mobId],
            transformMode: s.transformMode === 'scale' ? 'scale' : 'translate',
          };
        }
      }
      return { selectionScope: scope };
    }),

  setTransformMode: (mode) => set({ transformMode: mode }),
  setTransformSpace: (space) => set({ transformSpace: space }),
  setCameraProjection: (proj) => set({ cameraProjection: proj }),
  requestCameraView: (preset) =>
    set({ cameraViewRequest: { preset, nonce: Date.now() + Math.random() } }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleAxes: () => set((s) => ({ showAxes: !s.showAxes })),
  toggleTransparentBackground: () =>
    set((s) => ({ transparentBackground: !s.transparentBackground })),
  toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen, zenMode: false })),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen, zenMode: false })),
  toggleTimeline: () => set((s) => ({ timelineOpen: !s.timelineOpen, zenMode: false })),
  setBgDrawerMinimized: (minimized) => set({ bgDrawerMinimized: minimized }),
  setBgDrawerDock: (dock) => set({ bgDrawerDock: dock, bgDrawerMinimized: false }),
  setBgDrawerSize: (size) => set({ bgDrawerSize: size, bgDrawerMinimized: false }),
  toggleZenMode: () => set((s) => ({ zenMode: !s.zenMode })),
  setZenMode: (zen) => set({ zenMode: zen }),
  setActiveModal: (modal) => set({ activeModal: modal }),

  addCharacter: (variant, name, skinId) => {
    get().pushHistory();
    const existingCount = get().characters.length;
    const defaultName =
      name ||
      (variant === 'slim'
        ? existingCount === 0
          ? 'Alex'
          : `Alex ${existingCount + 1}`
        : existingCount === 0
          ? 'Steve'
          : `Player ${existingCount + 1}`);
    const defaultSkin =
      skinId || (variant === 'slim' ? 'builtin-skin-alex' : 'builtin-skin-steve');
    const offsetX = existingCount === 0 ? 0 : (existingCount % 2 === 1 ? 1 : -1) * Math.ceil(existingCount / 2) * 1.35;
    const newChar = createCharacterEntity(defaultName, variant, defaultSkin, offsetX);
    set((s) => ({
      characters: [...s.characters, newChar],
      selection: { type: 'character', characterId: newChar.id },
    }));
    get().notify(`Added ${defaultName} (${variant})`, 'success');
  },

  duplicateCharacter: (characterId) => {
    const src = get().characters.find((c) => c.id === characterId);
    if (!src) return;
    get().pushHistory();
    const copy: CharacterEntity = JSON.parse(JSON.stringify(src));
    copy.id = uid('char');
    copy.name = `${src.name} Copy`;
    copy.position = [src.position[0] + 1.25, src.position[1], src.position[2]];

    const copiedAttachments = get()
      .attachments.filter((a) => a.characterId === characterId)
      .map((a) => ({
        ...JSON.parse(JSON.stringify(a)),
        id: uid('att'),
        characterId: copy.id,
      }));

    set((s) => ({
      characters: [...s.characters, copy],
      attachments: [...s.attachments, ...copiedAttachments],
      selection: { type: 'character', characterId: copy.id },
    }));
    get().notify(`Duplicated ${src.name}`, 'success');
  },

  removeCharacter: (characterId) => {
    const s = get();
    if (s.characters.length <= 1) {
      s.notify('Keep at least one character in the scene', 'error');
      return;
    }
    s.pushHistory();
    const remaining = s.characters.filter((c) => c.id !== characterId);
    set({
      characters: remaining,
      attachments: s.attachments.filter((a) => a.characterId !== characterId),
      selection: remaining[0]
        ? { type: 'character', characterId: remaining[0].id }
        : null,
    });
    s.notify('Character removed', 'info');
  },

  updateCharacter: (characterId, patch) =>
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId ? { ...c, ...patch } : c
      ),
    })),

  selectCharacterGroup: () => {
    const chars = get().characters;
    if (chars.length === 0) return;
    set({
      selection: { type: 'characterGroup' },
      transformMode: 'translate',
    });
    get().notify(
      `Selected ALL ${chars.length} character${chars.length === 1 ? '' : 's'} — drag gizmo or use inspector to move together`,
      'info'
    );
  },

  translateAllCharacters: (delta, recordHistory = true) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) => ({
        ...c,
        position: [
          Number((c.position[0] + delta[0]).toFixed(4)),
          Number((c.position[1] + delta[1]).toFixed(4)),
          Number((c.position[2] + delta[2]).toFixed(4)),
        ],
      })),
    }));
  },

  rotateAllCharactersY: (deltaDeg, recordHistory = true) => {
    if (recordHistory) get().pushHistory();
    const chars = get().characters;
    const pivot = computeCharacterGroupCentroid(chars);
    const transformed = computeTransformedCharacterGroup(
      chars.map((c) => ({
        id: c.id,
        position: [...c.position] as Vec3,
        rotation: [...c.rotation] as Vec3,
        scale: [...c.scale] as Vec3,
      })),
      pivot,
      [0, 0, 0],
      deltaDeg,
      1
    );
    const byId = new Map(transformed.map((t) => [t.id, t]));
    set((s) => ({
      characters: s.characters.map((c) => {
        const next = byId.get(c.id);
        return next
          ? { ...c, position: next.position, rotation: next.rotation, scale: next.scale }
          : c;
      }),
    }));
  },

  groundAllCharacters: () => {
    const chars = get().characters;
    if (chars.length === 0) return;
    const minY = Math.min(...chars.map((c) => c.position[1]));
    if (Math.abs(minY) < 0.0005) return;
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) => ({
        ...c,
        position: [c.position[0], Number((c.position[1] - minY).toFixed(4)), c.position[2]],
      })),
    }));
    get().notify('Snapped all characters cleanly to ground (Y = 0)', 'success');
  },

  applyCharacterGroupSnapshots: (snapshots, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    const byId = new Map(snapshots.map((snap) => [snap.id, snap]));
    set((s) => ({
      characters: s.characters.map((c) => {
        const snap = byId.get(c.id);
        return snap
          ? {
              ...c,
              position: [...snap.position] as Vec3,
              rotation: [...snap.rotation] as Vec3,
              scale: [...snap.scale] as Vec3,
            }
          : c;
      }),
    }));
  },

  updateCharacterLayers: (characterId, patch) =>
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId ? { ...c, layers: { ...c.layers, ...patch } } : c
      ),
    })),

  updateCharacterProportions: (characterId, patch) =>
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? { ...c, proportions: { ...c.proportions, ...patch } }
          : c
      ),
    })),

  resetCharacterProportions: (characterId) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? { ...c, proportions: createDefaultProportions() }
          : c
      ),
    }));
    get().notify('Restored original Minecraft proportions', 'info');
  },

  updateBone: (characterId, bone, patch, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? {
              ...c,
              bones: {
                ...c.bones,
                [bone]: { ...c.bones[bone], ...patch },
              },
            }
          : c
      ),
    }));
  },

  resetBone: (characterId, bone) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? {
              ...c,
              bones: {
                ...c.bones,
                [bone]: createDefaultBoneTransform(),
              },
            }
          : c
      ),
    }));
  },

  resetAllBones: (characterId) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId ? { ...c, bones: createDefaultPoseMap() } : c
      ),
    }));
    get().notify('Reset character pose to default', 'info');
  },

  mirrorPose: (characterId) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId ? { ...c, bones: mirrorCharacterPose(c.bones) } : c
      ),
    }));
    get().notify('Mirrored character pose', 'info');
  },

  copyBoneRotation: (characterId, bone) => {
    const ch = get().characters.find((c) => c.id === characterId);
    if (!ch) return;
    set({ copiedRotation: [...ch.bones[bone].rotation] });
    get().notify('Copied bone rotation', 'info');
  },

  pasteBoneRotation: (characterId, bone) => {
    const rot = get().copiedRotation;
    if (!rot) return;
    get().pushHistory();
    get().updateBone(characterId, bone, { rotation: [...rot] });
    get().notify('Pasted bone rotation', 'success');
  },

  copyFullPose: (characterId) => {
    const ch = get().characters.find((c) => c.id === characterId);
    if (!ch) return;
    set({ copiedPose: JSON.parse(JSON.stringify(ch.bones)) });
    get().notify('Copied full character pose', 'info');
  },

  pasteFullPose: (characterId) => {
    const pose = get().copiedPose;
    if (!pose) return;
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId ? { ...c, bones: JSON.parse(JSON.stringify(pose)) } : c
      ),
    }));
    get().notify('Pasted full pose', 'success');
  },

  applySkinToCharacter: (characterId, skinId) => {
    const skin = get().skins.find((sk) => sk.id === skinId);
    if (!skin) return;
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId ? { ...c, skinId } : c
      ),
      recentSkinIds: [skinId, ...s.recentSkinIds.filter((id) => id !== skinId)].slice(0, 8),
    }));
    get().notify(`Applied skin "${skin.name}"`, 'success');
  },

  addSkin: (skin) =>
    set((s) => {
      const nextSkins = [skin, ...s.skins.filter((sk) => sk.id !== skin.id)];
      persistSavedCustomSkins(nextSkins);
      return {
        skins: nextSkins,
        recentSkinIds: [skin.id, ...s.recentSkinIds.filter((id) => id !== skin.id)].slice(0, 8),
      };
    }),

  duplicateSkin: (skinId) => {
    const src = get().skins.find((sk) => sk.id === skinId);
    if (!src) return;
    const copy: SkinAsset = {
      ...src,
      id: uid('skin'),
      name: `${src.name} Copy`,
      builtIn: false,
      createdAt: Date.now(),
    };
    set((s) => {
      const nextSkins = [copy, ...s.skins];
      persistSavedCustomSkins(nextSkins);
      return { skins: nextSkins };
    });
    get().notify(`Duplicated & saved skin "${src.name}"`, 'success');
  },

  deleteSkin: (skinId) =>
    set((s) => {
      const nextSkins = s.skins.filter((sk) => sk.id !== skinId || sk.builtIn);
      persistSavedCustomSkins(nextSkins);
      return { skins: nextSkins };
    }),

  importMojangPlayerSkin: async (username, targetCharacterId) => {
    const clean = username.trim();
    if (!clean) return { ok: false, message: 'Enter a Minecraft Java username' };
    try {
      const resp = await fetch(`/api/mojang/player-skin?username=${encodeURIComponent(clean)}`);
      const data = await resp.json();
      if (!resp.ok || !data?.dataUrl) {
        const msg = data?.error || `Player "${clean}" not found`;
        get().notify(msg, 'error');
        return { ok: false, message: msg };
      }
      const resolvedName: string = data.username || clean;
      let variant: PlayerVariant = data.variant === 'slim' ? 'slim' : 'classic';
      let normalizedDataUrl: string = data.dataUrl;
      let width = 64;
      let height = 64;
      let isLegacy64x32 = false;

      if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
        try {
          const loadedImg = await new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Image decode failed'));
            img.src = data.dataUrl;
          });
          const norm = normalizeUploadedMinecraftSkin(loadedImg);
          normalizedDataUrl = norm.dataUrl;
          width = norm.width;
          height = norm.height;
          isLegacy64x32 = norm.isLegacy64x32;
          if (!data.variant) {
            variant = norm.variant;
          }
        } catch {
          // Fallback to raw dataUrl if Image decode fails
        }
      }

      const skinId = `saved-mojang-${resolvedName.toLowerCase()}`;
      const skin: SkinAsset = {
        id: skinId,
        name: resolvedName,
        variant,
        width,
        height,
        isLegacy64x32,
        builtIn: false,
        createdAt: Date.now(),
        dataUrl: normalizedDataUrl,
      };
      get().addSkin(skin);
      const s = get();
      const charId =
        targetCharacterId ??
        (s.selection?.type === 'character' || s.selection?.type === 'bone'
          ? s.selection.characterId
          : s.characters[0]?.id);
      if (charId) {
        set((state) => ({
          characters: state.characters.map((c) =>
            c.id === charId ? { ...c, skinId: skin.id, variant } : c
          ),
        }));
      }
      get().notify(`Saved & applied "${resolvedName}" official Mojang skin!`, 'success');
      return { ok: true, message: `Loaded ${resolvedName}` };
    } catch {
      const msg = 'Unable to reach Mojang skin server';
      get().notify(msg, 'error');
      return { ok: false, message: msg };
    }
  },

  updateArmorSlot: (characterId, slot, patch) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? {
              ...c,
              equipment: {
                ...c.equipment,
                [slot]: { ...c.equipment[slot], ...patch },
              },
            }
          : c
      ),
    }));
  },

  equipFullArmorSet: (characterId, material) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) => {
        if (c.id !== characterId) return c;
        const eq = c.equipment;
        return {
          ...c,
          equipment: {
            ...eq,
            helmet: { ...eq.helmet, material, visible: true },
            chestplate: { ...eq.chestplate, material, visible: true },
            leggings: { ...eq.leggings, material, visible: true },
            boots: { ...eq.boots, material, visible: true },
          },
        };
      }),
    }));
    get().notify(
      material === 'none' ? 'Unequipped all armor' : `Equipped full ${material} armor set`,
      'success'
    );
  },

  enchantAllArmor: (characterId, enchanted) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) => {
        if (c.id !== characterId) return c;
        const eq = c.equipment;
        return {
          ...c,
          equipment: {
            ...eq,
            helmet: { ...eq.helmet, enchanted },
            chestplate: { ...eq.chestplate, enchanted },
            leggings: { ...eq.leggings, enchanted },
            boots: { ...eq.boots, enchanted },
          },
        };
      }),
    }));
    get().notify(enchanted ? 'Enchanted all equipped armor' : 'Disenchanted all armor', 'success');
  },

  setArmorTrimAll: (characterId, trimPattern, trimMaterial) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) => {
        if (c.id !== characterId) return c;
        const eq = c.equipment;
        return {
          ...c,
          equipment: {
            ...eq,
            helmet: { ...eq.helmet, trimPattern, trimMaterial },
            chestplate: { ...eq.chestplate, trimPattern, trimMaterial },
            leggings: { ...eq.leggings, trimPattern, trimMaterial },
            boots: { ...eq.boots, trimPattern, trimMaterial },
          },
        };
      }),
    }));
    get().notify(
      trimPattern === 'none'
        ? 'Removed armor trims'
        : `Applied ${trimPattern} (${trimMaterial}) trim to armor`,
      'success'
    );
  },

  setArmorGlintSpeedAll: (characterId, speed) => {
    const clamped = Math.max(0.2, Math.min(3.0, speed));
    set((s) => ({
      characters: s.characters.map((c) => {
        if (c.id !== characterId) return c;
        const eq = c.equipment;
        return {
          ...c,
          equipment: {
            ...eq,
            helmet: { ...eq.helmet, glintSpeed: clamped },
            chestplate: { ...eq.chestplate, glintSpeed: clamped },
            leggings: { ...eq.leggings, glintSpeed: clamped },
            boots: { ...eq.boots, glintSpeed: clamped },
          },
        };
      }),
    }));
  },

  updateElytra: (characterId, patch) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? {
              ...c,
              equipment: {
                ...c.equipment,
                elytra: { ...c.equipment.elytra, ...patch },
              },
            }
          : c
      ),
    }));
  },

  updateCape: (characterId, patch) => {
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? {
              ...c,
              equipment: {
                ...c.equipment,
                cape: { ...c.equipment.cape, ...patch },
              },
            }
          : c
      ),
    }));
  },

  saveEquipmentPreset: (characterId, name) => {
    const ch = get().characters.find((c) => c.id === characterId);
    if (!ch || !name.trim()) return;
    const preset: EquipmentPreset = {
      id: uid('eqp'),
      name: name.trim(),
      equipment: JSON.parse(JSON.stringify(ch.equipment)),
    };
    set((s) => ({ equipmentPresets: [preset, ...s.equipmentPresets] }));
    get().notify(`Saved equipment preset "${preset.name}"`, 'success');
  },

  applyEquipmentPreset: (characterId, presetId) => {
    const preset = get().equipmentPresets.find((p) => p.id === presetId);
    if (!preset) return;
    get().pushHistory();
    set((s) => ({
      characters: s.characters.map((c) =>
        c.id === characterId
          ? { ...c, equipment: JSON.parse(JSON.stringify(preset.equipment)) }
          : c
      ),
    }));
    get().notify(`Equipped preset "${preset.name}"`, 'success');
  },

  attachCatalogAsset: (assetId, characterId, locationOverride) => {
    const s = get();
    const def = getCatalogAssetById(assetId);
    if (!def) return;

    const sel = s.selection;
    const targetCharId =
      characterId ??
      (sel?.type === 'character' || sel?.type === 'bone'
        ? sel.characterId
        : sel?.type === 'attachment'
          ? (s.attachments.find((a) => a.id === sel.attachmentId)?.characterId ??
            s.characters[0]?.id)
          : s.characters[0]?.id);
    if (!targetCharId) return;

    s.pushHistory();

    // Smart Auto-Hand Routing:
    // 1) Right Hand empty -> Right Hand
    // 2) Right Hand occupied & Left Hand empty -> Left Hand (Auto Offhand!)
    // 3) Both hands occupied -> cleanly swap the currently selected hand (or Right Hand) so items never pile up!
    let loc: AttachmentLocation = locationOverride ?? def.defaultLocation;
    let autoRoutedOffhand = false;
    let replaceSameHandSlot = false;
    if (!locationOverride) {
      const charAtts = s.attachments.filter((a) => a.characterId === targetCharId && a.visible);
      const hasRight = charAtts.some((a) => a.location === 'rightHand');
      const hasLeft = charAtts.some((a) => a.location === 'leftHand');
      const selectedAtt =
        sel?.type === 'attachment' ? s.attachments.find((a) => a.id === sel.attachmentId) : null;
      if (def.defaultLocation === 'rightHand') {
        if (!hasRight) {
          loc = 'rightHand';
        } else if (!hasLeft) {
          loc = 'leftHand';
          autoRoutedOffhand = true;
        } else {
          loc = selectedAtt?.location === 'leftHand' ? 'leftHand' : 'rightHand';
          replaceSameHandSlot = true;
        }
      } else if (def.defaultLocation === 'leftHand') {
        if (!hasLeft) {
          loc = 'leftHand';
        } else if (!hasRight) {
          loc = 'rightHand';
        } else {
          loc = selectedAtt?.location === 'rightHand' ? 'rightHand' : 'leftHand';
          replaceSameHandSlot = true;
        }
      }
    }

    const targetChar = s.characters.find((c) => c.id === targetCharId);
    const targetArmBone =
      loc === 'rightHand'
        ? targetChar?.bones.rightArm
        : loc === 'leftHand'
          ? targetChar?.bones.leftArm
          : null;
    const officialHold = computePoseAwareHoldTransform(def, loc, targetArmBone);
    const newAtt: AttachedObject = {
      id: uid('att'),
      name: def.name,
      characterId: targetCharId,
      assetId: def.id,
      category: def.category,
      location: loc,
      position: officialHold.position,
      rotation: officialHold.rotation,
      scale: officialHold.scale,
      visible: true,
      locked: false,
      muzzleFlash: def.defaultMuzzleFlash,
      enchantment: {
        enabled: Boolean(def.defaultEnchanted),
        intensity: 0.78,
        speed: 1.0,
        vanillaStyle: true,
        customColor: '#A855F7',
      },
      blockState:
        def.supportsBlockState === 'slab'
          ? { slabType: 'bottom' }
          : def.supportsBlockState === 'stairs'
            ? { stairFacing: 'north', stairShape: 'straight' }
            : def.supportsBlockState === 'log'
              ? { logAxis: 'y' }
              : def.supportsBlockState === 'door'
                ? { doorFacing: 'north', doorOpen: false }
                : undefined,
    };

    const shouldReplaceSlot = loc === 'head' || replaceSameHandSlot;
    set((state) => ({
      // Replace previous headwear or occupied hand slot cleanly so items never clip inside each other
      attachments: shouldReplaceSlot
        ? [
            ...state.attachments.filter(
              (a) => !(a.characterId === targetCharId && a.location === loc)
            ),
            newAtt,
          ]
        : [...state.attachments, newAtt],
      selection: { type: 'attachment', attachmentId: newAtt.id },
      recentAssetIds: [assetId, ...state.recentAssetIds.filter((id) => id !== assetId)].slice(
        0,
        12
      ),
    }));

    const handLabel =
      loc === 'leftHand'
        ? autoRoutedOffhand
          ? 'Left Hand (Auto Offhand)'
          : 'Left Hand (Offhand)'
        : loc === 'rightHand'
          ? 'Right Hand'
          : loc === 'head'
            ? 'Head'
            : loc;
    s.notify(`Equipped ${def.name} on ${handLabel}`, 'success');
  },

  equipHeadwear: (characterId, assetId) => {
    const s = get();
    if (!assetId) {
      const hasHead = s.attachments.some(
        (a) => a.characterId === characterId && a.location === 'head'
      );
      if (!hasHead) return;
      s.pushHistory();
      set((state) => {
        const curSel = state.selection;
        const selectedWasHead =
          curSel?.type === 'attachment' &&
          state.attachments.find((a) => a.id === curSel.attachmentId)?.location === 'head';
        return {
          attachments: state.attachments.filter(
            (a) => !(a.characterId === characterId && a.location === 'head')
          ),
          selection: selectedWasHead ? { type: 'character', characterId } : state.selection,
        };
      });
      s.notify('Removed headwear', 'info');
      return;
    }
    s.attachCatalogAsset(assetId, characterId, 'head');
  },

  updateAttachment: (attachmentId, patch, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      attachments: s.attachments.map((a) => {
        if (a.id !== attachmentId) return a;
        if (
          patch.location &&
          patch.location !== a.location &&
          patch.position === undefined &&
          patch.rotation === undefined
        ) {
          const def = getCatalogAssetById(a.assetId);
          if (def) {
            const officialHold = getOfficialItemHoldTransform(def, patch.location);
            return {
              ...a,
              ...patch,
              position: officialHold.position,
              rotation: officialHold.rotation,
              scale: patch.scale ?? officialHold.scale,
            };
          }
        }
        return { ...a, ...patch };
      }),
    }));
  },

  updateAttachmentEnchantment: (attachmentId, patch) =>
    set((s) => ({
      attachments: s.attachments.map((a) =>
        a.id === attachmentId
          ? { ...a, enchantment: { ...a.enchantment, ...patch } }
          : a
      ),
    })),

  toggleAttachmentEnchantment: (attachmentId) => {
    const att = get().attachments.find((a) => a.id === attachmentId);
    if (!att) return;
    const nextEnabled = !att.enchantment.enabled;
    get().pushHistory();
    set((s) => ({
      attachments: s.attachments.map((a) =>
        a.id === attachmentId
          ? { ...a, enchantment: { ...a.enchantment, enabled: nextEnabled } }
          : a
      ),
    }));
    get().notify(
      nextEnabled ? `Enchanted "${att.name}"` : `Disenchanted "${att.name}"`,
      'success'
    );
  },

  updateAttachmentBlockState: (attachmentId, patch) =>
    set((s) => ({
      attachments: s.attachments.map((a) =>
        a.id === attachmentId
          ? { ...a, blockState: { ...a.blockState, ...patch } }
          : a
      ),
    })),

  resetAttachmentTransform: (attachmentId) => {
    const att = get().attachments.find((a) => a.id === attachmentId);
    if (!att) return;
    const def = getCatalogAssetById(att.assetId);
    get().pushHistory();
    if (def) {
      const targetChar = get().characters.find((c) => c.id === att.characterId);
      const targetArmBone =
        att.location === 'rightHand'
          ? targetChar?.bones.rightArm
          : att.location === 'leftHand'
            ? targetChar?.bones.leftArm
            : null;
      const officialHold = computePoseAwareHoldTransform(def, att.location, targetArmBone);
      get().updateAttachment(attachmentId, {
        position: officialHold.position,
        rotation: officialHold.rotation,
        scale: officialHold.scale,
      });
    } else {
      get().updateAttachment(attachmentId, {
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
      });
    }
  },

  mirrorAttachmentLocation: (attachmentId) => {
    const att = get().attachments.find((a) => a.id === attachmentId);
    if (!att) return;
    get().pushHistory();
    const nextLoc: AttachmentLocation =
      att.location === 'rightHand'
        ? 'leftHand'
        : att.location === 'leftHand'
          ? 'rightHand'
          : att.location;
    const def = getCatalogAssetById(att.assetId);
    if (def) {
      const officialHold = getOfficialItemHoldTransform(def, nextLoc);
      get().updateAttachment(attachmentId, {
        location: nextLoc,
        position: officialHold.position,
        rotation: officialHold.rotation,
        scale: officialHold.scale,
      });
    } else {
      get().updateAttachment(attachmentId, {
        location: nextLoc,
        position: [-att.position[0], att.position[1], att.position[2]],
        rotation: [att.rotation[0], -att.rotation[1], -att.rotation[2]],
      });
    }
    get().notify(`Mirrored "${att.name}" to ${nextLoc}`, 'info');
  },

  detachObject: (attachmentId) => {
    get().pushHistory();
    set((s) => {
      const target = s.attachments.find((a) => a.id === attachmentId);
      return {
        attachments: s.attachments.filter((a) => a.id !== attachmentId),
        selection: target
          ? { type: 'character', characterId: target.characterId }
          : null,
      };
    });
    get().notify('Detached object', 'info');
  },

  saveAttachmentPreset: (attachmentId, name) => {
    const att = get().attachments.find((a) => a.id === attachmentId);
    if (!att || !name.trim()) return;
    const preset: AttachmentPreset = {
      id: uid('attp'),
      name: name.trim(),
      location: att.location,
      position: [...att.position],
      rotation: [...att.rotation],
      scale: [...att.scale],
    };
    set((s) => ({ attachmentPresets: [preset, ...s.attachmentPresets] }));
    get().notify(`Saved grip preset "${preset.name}"`, 'success');
  },

  applyAttachmentPreset: (attachmentId, presetId) => {
    const preset = get().attachmentPresets.find((p) => p.id === presetId);
    if (!preset) return;
    get().pushHistory();
    get().updateAttachment(attachmentId, {
      location: preset.location,
      position: [...preset.position],
      rotation: [...preset.rotation],
      scale: [...preset.scale],
    });
  },

  toggleFavoriteAsset: (assetId) =>
    set((s) => ({
      favoriteAssetIds: s.favoriteAssetIds.includes(assetId)
        ? s.favoriteAssetIds.filter((id) => id !== assetId)
        : [...s.favoriteAssetIds, assetId],
    })),

  applyPosePreset: (characterId, poseId, options) => {
    const allPoses = [...BUILT_IN_POSES, ...get().customPoses];
    const basePreset = allPoses.find((p) => p.id === poseId);
    if (!basePreset) return;
    const variantIdx = options?.variantIndex ?? 0;
    const preset = resolveSoloPoseVariant(basePreset, variantIdx);
    const s = get();
    s.pushHistory();

    const buildBonesFromPreset = (baseBones: CharacterPoseMap): CharacterPoseMap => {
      const nextBones = { ...baseBones };
      for (const bone of BONE_NAMES) {
        const snap = preset.bones[bone];
        if (snap) {
          nextBones[bone] = {
            ...nextBones[bone],
            rotation: [...snap.rotation],
            position: snap.position ? [...snap.position] : [0, 0, 0],
            scale: snap.scale ? [...snap.scale] : [1, 1, 1],
            bend: snap.bend ?? 0,
          };
        }
      }
      return nextBones;
    };

    if (options?.addNewCharacter) {
      const existingPositions: Vec3[] = [
        ...s.characters.map((c) => c.position),
        ...s.mobs.map((m) => m.position),
      ];
      const offset = computeAdditiveSceneOffset(existingPositions, [[0, 0, 0]], 1.65);
      const newCharId = uid('char');
      const newBones = buildBonesFromPreset(createDefaultPoseMap());
      const newChar: CharacterEntity = {
        id: newCharId,
        name: `${preset.name} Hero`,
        variant: 'classic',
        skinId: s.skins[0]?.id ?? 'builtin-skin-steve',
        position: [offset[0], 0, offset[2]],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        visible: true,
        locked: false,
        layers: createDefaultLayers(),
        proportions: createDefaultProportions(),
        bones: newBones,
        equipment: createDefaultEquipment(),
      };
      set((state) => ({
        characters: [...state.characters, newChar],
        selection: { type: 'character', characterId: newCharId },
      }));
      get().notify(
        `Added new character with pose "${preset.name}"${variantIdx > 0 ? ` (Style ${variantIdx + 1})` : ''}`,
        'success'
      );
      return;
    }

    set((state) => {
      let updatedBones: CharacterPoseMap | null = null;
      const nextCharacters = state.characters.map((c) => {
        if (c.id !== characterId) return c;
        updatedBones = buildBonesFromPreset(c.bones);
        return { ...c, bones: updatedBones };
      });
      // Automatically re-level hand-held weapons, shields & items to match the newly applied arm pose!
      const nextAttachments = updatedBones
        ? state.attachments.map((att) => {
            if (
              att.characterId !== characterId ||
              (att.location !== 'rightHand' && att.location !== 'leftHand')
            ) {
              return att;
            }
            const def = getCatalogAssetById(att.assetId);
            if (!def) return att;
            const armBone =
              att.location === 'rightHand' ? updatedBones!.rightArm : updatedBones!.leftArm;
            const hold = computePoseAwareHoldTransform(def, att.location, armBone);
            return {
              ...att,
              position: hold.position,
              rotation: hold.rotation,
            };
          })
        : state.attachments;

      return {
        characters: nextCharacters,
        attachments: nextAttachments,
      };
    });
    get().notify(
      `Applied pose "${preset.name}"${variantIdx > 0 ? ` (Style ${variantIdx + 1})` : ''}`,
      'success'
    );
  },

  applyMultiCharacterScenePose: (scenePoseId, options) => {
    const baseScenePose = MULTI_CHARACTER_POSES.find((p) => p.id === scenePoseId);
    if (!baseScenePose) return;

    const mode = options?.mode ?? 'replace';
    const variantIdx = options?.variantIndex ?? 0;
    const scenePose = resolveScenePoseVariant(baseScenePose, variantIdx);

    const s = get();
    s.pushHistory();

    const availableSkinIds = new Set(s.skins.map((sk) => sk.id));
    const existingChars = s.characters;
    const isAdd = mode === 'add';

    const incomingPositions: Vec3[] = [
      ...scenePose.members.map((m) => m.position),
      ...(scenePose.mobs ?? []).map((m) => m.position),
    ];
    const additiveOffset: Vec3 = isAdd
      ? computeAdditiveSceneOffset(
          [...s.characters.map((c) => c.position), ...s.mobs.map((m) => m.position)],
          incomingPositions,
          1.9
        )
      : [0, 0, 0];

    const spawnedCharacters: CharacterEntity[] = [];
    const spawnedAttachments: AttachedObject[] = [];
    const spawnedMobs: MobEntity[] = [];

    scenePose.members.forEach((member, idx) => {
      // Preserve user-uploaded custom skins in replace mode, while allowing built-in presets to apply their curated skins!
      const existing = !isAdd ? existingChars[idx] : undefined;
      const hasCustomSkinOnExisting = Boolean(
        existing && existing.skinId && !existing.skinId.startsWith('builtin-')
      );
      const fallbackSkinId =
        member.suggestedSkinId && availableSkinIds.has(member.suggestedSkinId)
          ? member.suggestedSkinId
          : member.variant === 'slim'
            ? 'builtin-skin-alex'
            : 'builtin-skin-steve';
      const chosenSkinId = hasCustomSkinOnExisting ? existing!.skinId : fallbackSkinId;
      const chosenSkinObj = s.skins.find((sk) => sk.id === chosenSkinId);
      const variant: PlayerVariant =
        chosenSkinObj?.variant ?? member.variant ?? 'classic';

      const charId = existing ? existing.id : uid('char');
      const bones = createDefaultPoseMap();
      for (const bone of BONE_NAMES) {
        const snap = member.bones[bone];
        if (snap) {
          if (Array.isArray(snap)) {
            // Apply subtle natural elbow/knee flex when limbs are swung dramatically
            const autoBend =
              (bone === 'rightArm' || bone === 'leftArm') && Math.abs(snap[0]) > 40
                ? Math.min(32, Math.round(Math.abs(snap[0]) * 0.22))
                : (bone === 'rightLeg' || bone === 'leftLeg') && Math.abs(snap[0]) > 25
                  ? Math.min(28, Math.round(Math.abs(snap[0]) * 0.35))
                  : 0;
            bones[bone] = {
              ...bones[bone],
              rotation: [snap[0], snap[1], snap[2]],
              position: [0, 0, 0],
              bend: autoBend,
            };
          } else {
            bones[bone] = {
              ...bones[bone],
              rotation: [...snap.rotation],
              position: snap.position ? [...snap.position] : [0, 0, 0],
              bend: snap.bend ?? 0,
            };
          }
        }
      }

      const eq = createDefaultEquipment();
      if (member.armorMaterial && member.armorMaterial !== 'none') {
        const mat = member.armorMaterial;
        const ench = Boolean(member.armorEnchanted);
        if (!member.noHelmet) {
          eq.helmet = {
            ...eq.helmet,
            material: member.helmetMaterial ?? mat,
            enchanted: ench,
            visible: true,
          };
        }
        eq.chestplate = { ...eq.chestplate, material: mat, enchanted: ench, visible: true };
        eq.leggings = { ...eq.leggings, material: mat, enchanted: ench, visible: true };
        eq.boots = { ...eq.boots, material: mat, enchanted: ench, visible: true };
      } else if (member.helmetMaterial && member.helmetMaterial !== 'none') {
        eq.helmet = {
          ...eq.helmet,
          material: member.helmetMaterial,
          enchanted: Boolean(member.armorEnchanted),
          visible: true,
        };
      }
      if (member.elytra) {
        eq.elytra = {
          ...eq.elytra,
          equipped: true,
          enchanted: Boolean(member.elytraEnchanted),
          spread: 42,
        };
      }

      spawnedCharacters.push({
        id: charId,
        name: member.roleName,
        variant,
        skinId: chosenSkinId,
        position: [
          Number((member.position[0] + additiveOffset[0]).toFixed(3)),
          Number((member.position[1] + additiveOffset[1]).toFixed(3)),
          Number((member.position[2] + additiveOffset[2]).toFixed(3)),
        ],
        rotation: [...member.rotation],
        scale: [1, 1, 1],
        visible: true,
        locked: false,
        layers: createDefaultLayers(),
        proportions: createDefaultProportions(),
        bones,
        equipment: eq,
      });

      const attachHand = (
        assetId: string | undefined,
        location: AttachmentLocation,
        enchanted?: boolean
      ) => {
        if (!assetId) return;
        const def = getCatalogAssetById(assetId);
        if (!def) return;
        const armBone =
          location === 'rightHand'
            ? bones.rightArm
            : location === 'leftHand'
              ? bones.leftArm
              : null;
        const officialHold = computePoseAwareHoldTransform(def, location, armBone);
        spawnedAttachments.push({
          id: uid('att'),
          name: def.name,
          characterId: charId,
          assetId: def.id,
          category: def.category,
          location,
          position: officialHold.position,
          rotation: officialHold.rotation,
          scale: officialHold.scale,
          visible: true,
          locked: false,
          enchantment: {
            enabled: Boolean(enchanted ?? def.defaultEnchanted),
            intensity: 0.78,
            speed: 1.0,
            vanillaStyle: true,
            customColor: '#A855F7',
          },
        });
      };

      attachHand(member.rightHandAssetId, 'rightHand', member.rightHandEnchanted);
      attachHand(member.leftHandAssetId, 'leftHand', member.leftHandEnchanted);
    });

    // Spawn any official 3D Minecraft Mobs included in Vs Mobs / Companion scenes!
    (scenePose.mobs ?? []).forEach((mobSpec) => {
      const def = getMobCatalogDef(mobSpec.mobType);
      const isBaby = Boolean(mobSpec.isBaby);
      const posePreset = mobSpec.posePreset ?? 'idle';
      const displayName =
        mobSpec.displayName ?? (isBaby ? `Baby ${def.name}` : def.name);
      spawnedMobs.push({
        id: uid('mob'),
        name: displayName,
        mobType: mobSpec.mobType,
        isBaby,
        position: [
          Number((mobSpec.position[0] + additiveOffset[0]).toFixed(3)),
          Number((mobSpec.position[1] + additiveOffset[1]).toFixed(3)),
          Number((mobSpec.position[2] + additiveOffset[2]).toFixed(3)),
        ],
        rotation: [...mobSpec.rotation],
        scale: mobSpec.scale ? [...mobSpec.scale] : [1, 1, 1],
        visible: true,
        locked: false,
        posePreset,
        boneRotations: getMobPoseDefaults(mobSpec.mobType, posePreset),
        variantToggle: Boolean(mobSpec.variantToggle),
        accentColor: def.defaultAccentColor,
        stateProgress: mobSpec.stateProgress ?? 0,
        animateState: false,
        combatEffect: 'none',
        bonePositions: {},
        boneScales: {},
        bodyFlex: { forward: 0, twist: 0, sideLean: 0 },
        rightHandItem: mobSpec.rightHandAssetId
          ? {
              assetId: mobSpec.rightHandAssetId,
              enchanted: Boolean(mobSpec.rightHandEnchanted),
              position: [0, 0, 0],
              rotation: [0, 0, 0],
              scale: 1,
            }
          : null,
        leftHandItem: mobSpec.leftHandAssetId
          ? {
              assetId: mobSpec.leftHandAssetId,
              enchanted: Boolean(mobSpec.leftHandEnchanted),
              position: [0, 0, 0],
              rotation: [0, 0, 0],
              scale: 1,
            }
          : null,
      });
    });

    set((state) => ({
      characters: isAdd ? [...state.characters, ...spawnedCharacters] : spawnedCharacters,
      attachments: isAdd ? [...state.attachments, ...spawnedAttachments] : spawnedAttachments,
      mobs: isAdd ? [...state.mobs, ...spawnedMobs] : spawnedMobs,
      selection:
        isAdd && spawnedCharacters[0]
          ? { type: 'character', characterId: spawnedCharacters[0].id }
          : null,
      backgroundWorld: {
        ...state.backgroundWorld,
        armyCrowdCount: isAdd
          ? Math.max(
              state.backgroundWorld.armyCrowdCount ?? 0,
              scenePose.recommendedArmyCrowdCount ?? 0
            )
          : (scenePose.recommendedArmyCrowdCount ?? 0),
      },
    }));
    get().requestCameraView('scene');
    const mobNote = spawnedMobs.length > 0 ? ` + ${spawnedMobs.length} mobs` : '';
    const armyNote =
      scenePose.recommendedArmyCrowdCount && scenePose.recommendedArmyCrowdCount > 0
        ? ` + ${scenePose.recommendedArmyCrowdCount} army`
        : '';
    const styleNote = variantIdx > 0 ? ` [Style ${variantIdx + 1}]` : '';
    get().notify(
      `${isAdd ? 'Added' : 'Loaded'} "${scenePose.name}"${styleNote} (${spawnedCharacters.length} chars${mobNote}${armyNote})`,
      'success'
    );
  },

  saveCustomPose: (characterId, name) => {
    const ch = get().characters.find((c) => c.id === characterId);
    if (!ch || !name.trim()) return;
    const bones = {} as PosePreset['bones'];
    for (const b of BONE_NAMES) {
      bones[b] = {
        rotation: [...ch.bones[b].rotation],
        position: [...ch.bones[b].position],
        scale: [...ch.bones[b].scale],
        bend: ch.bones[b].bend ?? 0,
      };
    }
    const preset: PosePreset = {
      id: uid('pose'),
      name: name.trim(),
      category: 'Custom',
      builtIn: false,
      bones,
    };
    set((s) => ({ customPoses: [preset, ...s.customPoses] }));
    get().notify(`Saved custom pose "${preset.name}"`, 'success');
  },

  duplicateCustomPose: (poseId) => {
    const all = [...BUILT_IN_POSES, ...get().customPoses];
    const src = all.find((p) => p.id === poseId);
    if (!src) return;
    const copy: PosePreset = {
      ...JSON.parse(JSON.stringify(src)),
      id: uid('pose'),
      name: `${src.name} Copy`,
      category: 'Custom',
      builtIn: false,
    };
    set((s) => ({ customPoses: [copy, ...s.customPoses] }));
  },

  deleteCustomPose: (poseId) =>
    set((s) => ({
      customPoses: s.customPoses.filter((p) => p.id !== poseId),
    })),

  setCurrentFrame: (frame, applyToScene = true) => {
    const s = get();
    const clip = s.animations.find((c) => c.id === s.activeClipId);
    const clamped = clip
      ? Math.max(clip.startFrame, Math.min(clip.endFrame, frame))
      : Math.max(0, frame);

    if (!applyToScene || !clip || clip.keyframes.length === 0) {
      set({ currentFrame: clamped });
      return;
    }

    const evaluated = evaluateAnimationClip(clip, clamped);
    if (!evaluated) {
      set({ currentFrame: clamped });
      return;
    }

    set((state) => ({
      currentFrame: clamped,
      characters: state.characters.map((c) => {
        if (c.id !== clip.characterId) return c;
        const nextBones = { ...c.bones };
        for (const b of BONE_NAMES) {
          const ev = evaluated.bones[b];
          if (ev) {
            nextBones[b] = {
              ...nextBones[b],
              rotation: [...ev.rotation],
              position: ev.position ? [...ev.position] : nextBones[b].position,
              scale: ev.scale ? [...ev.scale] : nextBones[b].scale,
              bend: ev.bend ?? nextBones[b].bend ?? 0,
            };
          }
        }
        return {
          ...c,
          position: evaluated.characterPosition ?? c.position,
          rotation: evaluated.characterRotation ?? c.rotation,
          bones: nextBones,
        };
      }),
      attachments: state.attachments.map((att) => {
        const evAtt = evaluated.attachments[att.id];
        if (!evAtt) return att;
        return {
          ...att,
          position: [...evAtt.position],
          rotation: [...evAtt.rotation],
          scale: [...evAtt.scale],
        };
      }),
    }));
  },

  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),
  setSelectedInterpolation: (mode) => set({ selectedInterpolation: mode }),

  updateActiveClip: (patch) =>
    set((s) => ({
      animations: s.animations.map((clip) =>
        clip.id === s.activeClipId ? { ...clip, ...patch } : clip
      ),
    })),

  addOrUpdateKeyframe: (characterId, frameOverride) => {
    const s = get();
    const ch = s.characters.find((c) => c.id === characterId);
    const clip = s.animations.find((c) => c.id === s.activeClipId);
    if (!ch || !clip) return;

    const frame = Math.round(frameOverride ?? s.currentFrame);
    const bones: AnimationKeyframe['bones'] = {};
    for (const b of BONE_NAMES) {
      bones[b] = {
        rotation: [...ch.bones[b].rotation],
        position: [...ch.bones[b].position],
        scale: [...ch.bones[b].scale],
        bend: ch.bones[b].bend ?? 0,
      };
    }

    const attMap: NonNullable<AnimationKeyframe['attachments']> = {};
    s.attachments
      .filter((a) => a.characterId === characterId)
      .forEach((a) => {
        attMap[a.id] = {
          position: [...a.position],
          rotation: [...a.rotation],
          scale: [...a.scale],
        };
      });

    const existing = clip.keyframes.find((k) => k.frame === frame);
    const kf: AnimationKeyframe = {
      id: existing?.id ?? uid('kf'),
      frame,
      interpolation: s.selectedInterpolation,
      characterPosition: [...ch.position],
      characterRotation: [...ch.rotation],
      bones,
      attachments: attMap,
    };

    set((state) => ({
      animations: state.animations.map((c) =>
        c.id === clip.id
          ? {
              ...c,
              characterId,
              keyframes: [
                ...c.keyframes.filter((k) => k.frame !== frame),
                kf,
              ].sort((a, b) => a.frame - b.frame),
            }
          : c
      ),
    }));
    s.notify(`Keyframed pose at frame ${frame}`, 'success');
  },

  deleteKeyframe: (keyframeId) =>
    set((s) => ({
      animations: s.animations.map((c) =>
        c.id === s.activeClipId
          ? { ...c, keyframes: c.keyframes.filter((k) => k.id !== keyframeId) }
          : c
      ),
    })),

  duplicateKeyframe: (keyframeId, targetFrame) => {
    const s = get();
    const clip = s.animations.find((c) => c.id === s.activeClipId);
    const src = clip?.keyframes.find((k) => k.id === keyframeId);
    if (!clip || !src) return;
    const copy: AnimationKeyframe = {
      ...JSON.parse(JSON.stringify(src)),
      id: uid('kf'),
      frame: Math.max(clip.startFrame, Math.min(clip.endFrame, targetFrame)),
    };
    set((state) => ({
      animations: state.animations.map((c) =>
        c.id === clip.id
          ? {
              ...c,
              keyframes: [...c.keyframes.filter((k) => k.frame !== copy.frame), copy].sort(
                (a, b) => a.frame - b.frame
              ),
            }
          : c
      ),
    }));
  },

  moveKeyframe: (keyframeId, newFrame) =>
    set((s) => ({
      animations: s.animations.map((c) => {
        if (c.id !== s.activeClipId) return c;
        const clamped = Math.max(c.startFrame, Math.min(c.endFrame, Math.round(newFrame)));
        return {
          ...c,
          keyframes: c.keyframes
            .map((k) => (k.id === keyframeId ? { ...k, frame: clamped } : k))
            .sort((a, b) => a.frame - b.frame),
        };
      }),
    })),

  createNewClip: (characterId, name) => {
    const clip: AnimationClip = {
      id: uid('clip'),
      name: name.trim() || 'New Animation',
      characterId,
      fps: 24,
      startFrame: 0,
      endFrame: 48,
      loop: true,
      keyframes: [],
    };
    set((s) => ({
      animations: [...s.animations, clip],
      activeClipId: clip.id,
      currentFrame: 0,
      isPlaying: false,
    }));
    get().addOrUpdateKeyframe(characterId, 0);
  },

  setActiveClip: (clipId) => set({ activeClipId: clipId, isPlaying: false }),

  // --- Custom Model Editor ---
  addCube: (groupId = null) => {
    get().pushHistory();
    const count = get().customCubes.length;
    const cube: ModelCube = {
      id: uid('cube'),
      name: `Cube ${count + 1}`,
      groupId,
      from: [-4 + count * 2, 0, -4],
      size: [8, 8, 8],
      rotation: [0, 0, 0],
      pivot: [0 + count * 2, 4, 0],
      visible: true,
      locked: false,
      color: '#475569',
      faces: createDefaultFaces(16, 16),
      enchantment: createDefaultEnchantment(),
    };
    set((s) => ({
      customCubes: [...s.customCubes, cube],
      selection: { type: 'cube', cubeId: cube.id },
    }));
    get().notify(`Created ${cube.name}`, 'success');
  },

  duplicateCube: (cubeId) => {
    const src = get().customCubes.find((c) => c.id === cubeId);
    if (!src) return;
    get().pushHistory();
    const copy: ModelCube = JSON.parse(JSON.stringify(src));
    copy.id = uid('cube');
    copy.name = `${src.name} Copy`;
    copy.from = [src.from[0] + 4, src.from[1], src.from[2]];
    copy.pivot = [src.pivot[0] + 4, src.pivot[1], src.pivot[2]];
    set((s) => ({
      customCubes: [...s.customCubes, copy],
      selection: { type: 'cube', cubeId: copy.id },
    }));
  },

  deleteCube: (cubeId) => {
    get().pushHistory();
    set((s) => ({
      customCubes: s.customCubes.filter((c) => c.id !== cubeId),
      selection:
        s.selection?.type === 'cube' && s.selection.cubeId === cubeId
          ? null
          : s.selection,
    }));
  },

  updateCube: (cubeId, patch, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      customCubes: s.customCubes.map((c) =>
        c.id === cubeId ? { ...c, ...patch } : c
      ),
    }));
  },

  updateCubeFaceUV: (cubeId, face, patch) =>
    set((s) => ({
      customCubes: s.customCubes.map((c) =>
        c.id === cubeId
          ? {
              ...c,
              faces: {
                ...c.faces,
                [face]: { ...c.faces[face], ...patch },
              },
            }
          : c
      ),
    })),

  resetCubeUVs: (cubeId) =>
    set((s) => ({
      customCubes: s.customCubes.map((c) =>
        c.id === cubeId ? { ...c, faces: createDefaultFaces(16, 16) } : c
      ),
    })),

  addGroup: (name) => {
    get().pushHistory();
    const grp: ModelGroup = {
      id: uid('grp'),
      name: name || `Group ${get().customGroups.length + 1}`,
      parentId: null,
      pivot: [0, 0, 0],
      rotation: [0, 0, 0],
      visible: true,
    };
    set((s) => ({ customGroups: [...s.customGroups, grp] }));
  },

  deleteGroup: (groupId) => {
    get().pushHistory();
    set((s) => ({
      customGroups: s.customGroups.filter((g) => g.id !== groupId),
      customCubes: s.customCubes.map((c) =>
        c.groupId === groupId ? { ...c, groupId: null } : c
      ),
    }));
  },

  renameGroup: (groupId, name) =>
    set((s) => ({
      customGroups: s.customGroups.map((g) =>
        g.id === groupId ? { ...g, name } : g
      ),
    })),

  addImportedModel: (model) => {
    get().pushHistory();
    // If the model consists of editable cubes (from .bbmodel or Java JSON), also add them to customCubes
    if (model.cubes && model.cubes.length > 0) {
      set((s) => ({
        customGroups: [...s.customGroups, ...(model.groups ?? [])],
        customCubes: [...s.customCubes, ...model.cubes!],
        importedModels: [...s.importedModels, model],
        selection: { type: 'cube', cubeId: model.cubes![0].id },
      }));
    } else {
      set((s) => ({
        importedModels: [...s.importedModels, model],
        selection: { type: 'imported', importedId: model.id },
      }));
    }
  },

  updateImportedModel: (id, patch) =>
    set((s) => ({
      importedModels: s.importedModels.map((m) =>
        m.id === id ? { ...m, ...patch } : m
      ),
    })),

  deleteImportedModel: (id) =>
    set((s) => ({
      importedModels: s.importedModels.filter((m) => m.id !== id),
      selection:
        s.selection?.type === 'imported' && s.selection.importedId === id
          ? null
          : s.selection,
    })),

  addResourcePack: (pack) =>
    set((s) => ({
      resourcePacks: [pack, ...s.resourcePacks],
    })),

  toggleResourcePack: (packId) =>
    set((s) => ({
      resourcePacks: s.resourcePacks.map((p) =>
        p.id === packId ? { ...p, enabled: !p.enabled } : p
      ),
    })),

  moveResourcePackPriority: (packId, direction) =>
    set((s) => {
      const idx = s.resourcePacks.findIndex((p) => p.id === packId);
      if (idx === -1) return {};
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= s.resourcePacks.length) return {};
      const copy = [...s.resourcePacks];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return {
        resourcePacks: copy.map((p, i) => ({
          ...p,
          priority: copy.length - i,
        })),
      };
    }),

  removeResourcePack: (packId) =>
    set((s) => ({
      resourcePacks: s.resourcePacks.filter(
        (p) => p.id !== packId || p.id === 'builtin-mojang-java-1-21-4'
      ),
    })),

  addMob: (mobType, opts) => {
    const def = getMobCatalogDef(mobType);
    const isBaby = Boolean(opts?.isBaby);
    const displayName = isBaby ? `Baby ${def.name}` : def.name;
    const existingCount = get().mobs.length;
    get().pushHistory();
    const xPos = (existingCount % 2 === 0 ? 1 : -1) * (1.35 + Math.floor(existingCount / 2) * 1.1);
    const mob: MobEntity = {
      id: uid('mob'),
      name: `${displayName}${existingCount > 0 ? ` ${existingCount + 1}` : ''}`,
      mobType,
      isBaby,
      position: [xPos, 0, -0.35],
      rotation: [0, xPos > 0 ? -18 : 18, 0],
      scale: [1, 1, 1],
      visible: true,
      locked: false,
      posePreset: 'idle',
      boneRotations: getMobPoseDefaults(mobType, 'idle'),
      variantToggle: false,
      accentColor: def.defaultAccentColor,
      stateProgress: 0,
      animateState: false,
      combatEffect: 'none',
      bonePositions: {},
      boneScales: {},
      bodyFlex: { forward: 0, twist: 0, sideLean: 0 },
      rightHandItem: null,
      leftHandItem: null,
    };
    set((s) => ({
      mobs: [...s.mobs, mob],
      selection: { type: 'mob', mobId: mob.id },
    }));
    get().notify(`Spawned ${displayName} into scene`, 'success');
  },

  updateMob: (mobId, patch, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      mobs: s.mobs.map((m) => (m.id === mobId ? { ...m, ...patch } : m)),
    }));
  },

  duplicateMob: (mobId) => {
    const src = get().mobs.find((m) => m.id === mobId);
    if (!src) return;
    get().pushHistory();
    const copy: MobEntity = JSON.parse(JSON.stringify(src));
    copy.id = uid('mob');
    copy.name = `${src.name} Copy`;
    copy.position = [src.position[0] + 1.2, src.position[1], src.position[2]];
    set((s) => ({
      mobs: [...s.mobs, copy],
      selection: { type: 'mob', mobId: copy.id },
    }));
    get().notify(`Duplicated ${src.name}`, 'success');
  },

  removeMob: (mobId) => {
    get().pushHistory();
    set((s) => ({
      mobs: s.mobs.filter((m) => m.id !== mobId),
      selection:
        (s.selection?.type === 'mob' || s.selection?.type === 'mobBone') &&
        s.selection.mobId === mobId
          ? null
          : s.selection,
    }));
    get().notify('Removed mob from scene', 'info');
  },

  applyMobPosePreset: (mobId, preset) => {
    const mob = get().mobs.find((m) => m.id === mobId);
    if (!mob) return;
    get().pushHistory();
    set((s) => ({
      mobs: s.mobs.map((m) =>
        m.id === mobId
          ? {
              ...m,
              posePreset: preset,
              boneRotations: getMobPoseDefaults(m.mobType, preset),
              bonePositions: {},
              bodyFlex: { forward: 0, twist: 0, sideLean: 0 },
            }
          : m
      ),
    }));
  },

  updateMobBone: (mobId, bone, patch, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      mobs: s.mobs.map((m) => {
        if (m.id !== mobId) return m;
        return {
          ...m,
          boneRotations: patch.rotation
            ? { ...m.boneRotations, [bone]: patch.rotation }
            : m.boneRotations,
          bonePositions: patch.position
            ? { ...(m.bonePositions ?? {}), [bone]: patch.position }
            : m.bonePositions,
          boneScales: patch.scale
            ? { ...(m.boneScales ?? {}), [bone]: patch.scale }
            : m.boneScales,
        };
      }),
    }));
  },

  resetMobBone: (mobId, bone) => {
    const mob = get().mobs.find((m) => m.id === mobId);
    if (!mob) return;
    const defaults = getMobPoseDefaults(mob.mobType, 'idle');
    get().pushHistory();
    set((s) => ({
      mobs: s.mobs.map((m) => {
        if (m.id !== mobId) return m;
        const nextPos = { ...(m.bonePositions ?? {}) };
        delete nextPos[bone];
        const nextScale = { ...(m.boneScales ?? {}) };
        delete nextScale[bone];
        return {
          ...m,
          boneRotations: { ...m.boneRotations, [bone]: [...defaults[bone]] as Vec3 },
          bonePositions: nextPos,
          boneScales: nextScale,
        };
      }),
    }));
  },

  resetAllMobBones: (mobId) => {
    const mob = get().mobs.find((m) => m.id === mobId);
    if (!mob) return;
    get().pushHistory();
    set((s) => ({
      mobs: s.mobs.map((m) =>
        m.id === mobId
          ? {
              ...m,
              posePreset: 'idle',
              boneRotations: getMobPoseDefaults(m.mobType, 'idle'),
              bonePositions: {},
              boneScales: {},
              bodyFlex: { forward: 0, twist: 0, sideLean: 0 },
            }
          : m
      ),
    }));
    get().notify(`Reset ${mob.name} pose`, 'info');
  },

  mirrorMobPose: (mobId) => {
    const mob = get().mobs.find((m) => m.id === mobId);
    if (!mob) return;
    get().pushHistory();
    const flip = (v: Vec3): Vec3 => [v[0], -v[1], -v[2]];
    const r = mob.boneRotations;
    const flex = mob.bodyFlex ?? { forward: 0, twist: 0, sideLean: 0 };
    set((s) => ({
      mobs: s.mobs.map((m) =>
        m.id === mobId
          ? {
              ...m,
              boneRotations: {
                head: flip(r.head),
                body: flip(r.body),
                rightArm: flip(r.leftArm),
                leftArm: flip(r.rightArm),
                rightLeg: flip(r.leftLeg),
                leftLeg: flip(r.rightLeg),
              },
              bodyFlex: {
                forward: flex.forward,
                twist: -flex.twist,
                sideLean: -flex.sideLean,
              },
            }
          : m
      ),
    }));
    get().notify(`Mirrored ${mob.name} pose`, 'info');
  },

  equipMobItem: (mobId, hand, assetId, enchanted = false) => {
    const mob = get().mobs.find((m) => m.id === mobId);
    if (!mob) return;
    get().pushHistory();
    const field = hand === 'right' ? 'rightHandItem' : 'leftHandItem';
    const def = assetId ? getCatalogAssetById(assetId) : null;
    const holdLoc: AttachmentLocation = hand === 'left' ? 'leftHand' : 'rightHand';
    const officialHold = def ? getOfficialItemHoldTransform(def, holdLoc) : null;
    const nextItem: MobEquippedItem | null = assetId
      ? {
          assetId,
          enchanted,
          position: officialHold ? officialHold.position : [0, 0, 0],
          rotation: officialHold ? officialHold.rotation : [0, 0, 0],
          scale: officialHold ? officialHold.scale[0] : 1.0,
        }
      : null;

    set((s) => ({
      mobs: s.mobs.map((m) => {
        if (m.id !== mobId) return m;
        // Slightly raise holding arm from straight down so the weapon/pickaxe reads clearly!
        const armKey = hand === 'right' ? 'rightArm' : 'leftArm';
        const curArm = m.boneRotations[armKey];
        const nextBoneRots =
          assetId && Math.abs(curArm[0]) < 8
            ? {
                ...m.boneRotations,
                [armKey]: [-32, curArm[1], curArm[2]] as Vec3,
              }
            : m.boneRotations;
        return {
          ...m,
          [field]: nextItem,
          boneRotations: nextBoneRots,
        };
      }),
    }));
    if (def) {
      get().notify(
        `Equipped ${def.name} into ${mob.name}'s ${hand === 'right' ? 'Right' : 'Left'} Hand`,
        'success'
      );
    } else {
      get().notify(`Cleared ${mob.name}'s ${hand === 'right' ? 'Right' : 'Left'} Hand`, 'info');
    }
  },

  updateMobEquippedItem: (mobId, hand, patch) => {
    const field = hand === 'right' ? 'rightHandItem' : 'leftHandItem';
    set((s) => ({
      mobs: s.mobs.map((m) => {
        if (m.id !== mobId) return m;
        const cur = m[field];
        if (!cur) return m;
        return {
          ...m,
          [field]: { ...cur, ...patch },
        };
      }),
    }));
  },

  addBreakableProp: (kind, assetId, initialStage = 5) => {
    get().pushHistory();
    const count = get().breakableProps.length;
    const isTnt = kind === 'tnt';
    const label = isTnt
      ? 'Interactive TNT'
      : kind === 'bed'
        ? getBedColorDef(assetId).name
        : getCatalogAssetById(assetId)?.name ??
          assetId
            .split('_')
            .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
            .join(' ');
    const initialProgress = isTnt
      ? 0
      : initialStage < 0
        ? 0
        : Math.min(90, Math.max(10, (initialStage + 1) * 9));
    const prop: BreakablePropEntity = {
      id: uid('brk'),
      name: `${label}${count > 0 ? ` ${count + 1}` : ''}`,
      kind,
      assetId: isTnt ? 'tnt' : assetId,
      position: [count === 0 ? -1.25 : -1.25 - count * 1.15, 0, 0.35],
      rotation: [0, 20, 0],
      scale: [1, 1, 1],
      visible: true,
      locked: false,
      destroyStage: isTnt ? -1 : initialStage,
      destroyProgress: initialProgress,
      animateBreaking: false,
      breakSpeed: 1,
      showParticles: true,
      tntBlastProgress: 0,
      tntAnimateBlast: false,
    };
    set((s) => ({
      breakableProps: [...s.breakableProps, prop],
      selection: { type: 'breakable', propId: prop.id },
    }));
    get().notify(
      isTnt
        ? `Added Interactive TNT — scrub Blast Stage (0–100%) in Inspector!`
        : `Added breakable ${label} (Destroy ${initialProgress}%)`,
      'success'
    );
  },

  addInteractiveTntProp: () => {
    get().addBreakableProp('tnt', 'tnt', -1);
  },

  updateBreakableProp: (propId, patch, recordHistory = false) => {
    if (recordHistory) get().pushHistory();
    set((s) => ({
      breakableProps: s.breakableProps.map((p) =>
        p.id === propId ? { ...p, ...patch } : p
      ),
    }));
  },

  removeBreakableProp: (propId) => {
    get().pushHistory();
    set((s) => ({
      breakableProps: s.breakableProps.filter((p) => p.id !== propId),
      selection:
        s.selection?.type === 'breakable' && s.selection.propId === propId ? null : s.selection,
    }));
    get().notify('Removed breakable prop', 'info');
  },

  setWorkspaceMode: (mode) =>
    set({
      workspaceMode: mode,
      bgBuilderActive: mode === 'background',
      zenMode: false,
      ...(mode === 'background' ? { bgDrawerMinimized: false } : {}),
    }),

  toggleHideCharactersInBgMode: () =>
    set((s) => ({ hideCharactersInBgMode: !s.hideCharactersInBgMode })),

  saveCurrentAsBackgroundSet: (nameOverride) => {
    const s = get();
    const bgName = (nameOverride ?? s.backgroundWorld.name).trim() || `Background Set ${s.savedBackgroundSets.length + 1}`;
    const clonedData = cloneBackgroundWorldFast({
      ...s.backgroundWorld,
      name: bgName,
      blocks: ensureBgBlockUids(s.backgroundWorld.blocks),
    });
    const newSet: SavedBackgroundSet = {
      id: uid('bgset'),
      name: bgName,
      builtIn: false,
      group: 'Saved',
      updatedAt: Date.now(),
      data: clonedData,
    };
    const nextSets = [newSet, ...s.savedBackgroundSets];
    persistCustomBackgroundSets(nextSets);
    set({
      savedBackgroundSets: nextSets,
      activeBackgroundSetId: newSet.id,
      backgroundWorld: { ...s.backgroundWorld, name: bgName },
    });
    get().notify(`Saved background set "${bgName}"`, 'success');
  },

  loadBackgroundSet: (setId) => {
    const found = get().savedBackgroundSets.find((x) => x.id === setId);
    if (!found) return;
    const cloned = cloneBackgroundWorldFast(found.data);
    cloned.blocks = ensureBgBlockUids(cloned.blocks);
    const isEtherealFull = found.templateId === 'ethereal_full_world';
    set((s) => ({
      backgroundWorld: {
        ...cloned,
        visible: true,
        armyCrowdCount:
          cloned.armyCrowdCount !== undefined && cloned.armyCrowdCount > 0
            ? cloned.armyCrowdCount
            : (s.backgroundWorld.armyCrowdCount ?? 0),
      },
      activeBackgroundSetId: found.id,
      activeEtherealSpotId: isEtherealFull ? (s.activeEtherealSpotId ?? 'bank_of_virtue') : null,
      transparentBackground: cloned.skyPreset === 'transparent',
      selection: s.selection?.type === 'bgBlock' ? null : s.selection,
    }));
    get().notify(`Loaded "${found.name}" (${cloned.blocks.length.toLocaleString()} blocks)`, 'success');
  },

  applyEtherealPoseSpot: (spotId) => {
    const spot = getEtherealPoseSpotById(spotId);
    if (!spot) return;
    const s = get();
    const etherealSet = s.savedBackgroundSets.find((x) => x.templateId === 'ethereal_full_world');
    let nextBg = s.backgroundWorld;
    let nextActiveSetId = s.activeBackgroundSetId;

    if (etherealSet && s.activeBackgroundSetId !== etherealSet.id) {
      nextBg = cloneBackgroundWorldFast(etherealSet.data);
      nextBg.blocks = ensureBgBlockUids(nextBg.blocks);
      nextActiveSetId = etherealSet.id;
    }

    const updatedBg: BackgroundWorldData = {
      ...nextBg,
      visible: true,
      skyPreset: spot.skyPreset,
      atmosphere: {
        ...createDefaultAtmosphere(),
        ...(nextBg.atmosphere ?? {}),
        ...spot.atmosphere,
      },
    };

    // Move hero (and translate any side characters by the same offset) squarely onto the spot!
    const primary = s.characters[0];
    const nextChars = primary
      ? s.characters.map((c, idx) => {
          const dx = spot.heroPos[0] - primary.position[0];
          const dy = spot.heroPos[1] - primary.position[1];
          const dz = spot.heroPos[2] - primary.position[2];
          return {
            ...c,
            position:
              idx === 0
                ? ([...spot.heroPos] as Vec3)
                : ([
                    Number((c.position[0] + dx).toFixed(3)),
                    Number((c.position[1] + dy).toFixed(3)),
                    Number((c.position[2] + dz).toFixed(3)),
                  ] as Vec3),
            rotation:
              idx === 0
                ? ([c.rotation[0], spot.heroYaw, c.rotation[2]] as Vec3)
                : c.rotation,
          };
        })
      : s.characters;

    set({
      backgroundWorld: updatedBg,
      activeBackgroundSetId: nextActiveSetId,
      activeEtherealSpotId: spot.id,
      characters: nextChars,
      transparentBackground: false,
      cameraProjection: 'perspective',
      cameraFov: spot.cameraFov,
      cameraRoll: 0,
      cameraBookmarkRequest: {
        position: [...spot.cameraPos] as Vec3,
        target: [...spot.cameraTarget] as Vec3,
        fov: spot.cameraFov,
        roll: 0,
        projection: 'perspective',
        nonce: Date.now() + Math.random(),
      },
    });
    get().notify(`Moved to The Ethereal — ${spot.name}`, 'success');
  },

  loadRandomEtherealSet: () => {
    const s = get();
    const candidates = ETHEREAL_POSE_SPOTS.filter((sp) => sp.id !== s.activeEtherealSpotId);
    const pool = candidates.length > 0 ? candidates : ETHEREAL_POSE_SPOTS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) {
      get().applyEtherealPoseSpot(picked.id);
    }
  },

  importSchematicFile: async (buffer, filename) => {
    const parsed = await parseMinecraftSchematicBuffer(buffer, filename);
    if (!parsed.ok || !parsed.worldData) {
      return {
        ok: false,
        message: parsed.error ?? 'Failed to import Minecraft schematic file.',
      };
    }
    const worldData: BackgroundWorldData = {
      ...parsed.worldData,
      blocks: ensureBgBlockUids(parsed.worldData.blocks),
    };
    const newSet: SavedBackgroundSet = {
      id: uid('bgset'),
      name: worldData.name,
      builtIn: false,
      group: 'Saved',
      updatedAt: Date.now(),
      data: cloneBackgroundWorldFast(worldData),
    };
    const nextSets = [newSet, ...get().savedBackgroundSets];
    persistCustomBackgroundSets(nextSets);
    set((s) => ({
      backgroundWorld: {
        ...worldData,
        armyCrowdCount: s.backgroundWorld.armyCrowdCount ?? 0,
      },
      savedBackgroundSets: nextSets,
      activeBackgroundSetId: newSet.id,
      activeEtherealSpotId: null,
      transparentBackground: false,
      selection: s.selection?.type === 'bgBlock' ? null : s.selection,
    }));
    return {
      ok: true,
      message: `Imported ${parsed.format?.toUpperCase() ?? 'Schematic'} "${worldData.name}" (${worldData.blocks.length.toLocaleString()} blocks with exact Minecraft shapes)`,
    };
  },

  transformBackgroundWorld: (opts) => {
    const s = get();
    if (s.backgroundWorld.blocks.length === 0) return;
    let nextBlocks = s.backgroundWorld.blocks;
    if (opts.groundSnap) {
      nextBlocks = groundSnapBackgroundBlocks(nextBlocks);
    }
    if (
      (opts.dx ?? 0) !== 0 ||
      (opts.dy ?? 0) !== 0 ||
      (opts.dz ?? 0) !== 0 ||
      (opts.rotateQuarterTurns ?? 0) !== 0
    ) {
      nextBlocks = transformBackgroundBlocks(nextBlocks, opts);
    }
    set({
      backgroundWorld: {
        ...s.backgroundWorld,
        blocks: ensureBgBlockUids(nextBlocks),
      },
    });
    if (opts.groundSnap) {
      get().notify('Snapped background build cleanly to ground level (Y = 0)', 'success');
    } else if (opts.rotateQuarterTurns) {
      get().notify('Rotated background build 90°', 'info');
    }
  },

  moveCharactersToBackgroundFront: () => {
    const s = get();
    const activeSet = s.savedBackgroundSets.find((x) => x.id === s.activeBackgroundSetId);
    if (activeSet?.templateId === 'ethereal_full_world') {
      get().applyEtherealPoseSpot(s.activeEtherealSpotId ?? 'bank_of_virtue');
      return;
    }
    const blocks = s.backgroundWorld.blocks;
    let targetX = 0.5;
    let targetY = 0;
    let targetZ = 0.5;
    if (blocks.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let maxZ = -Infinity;
      for (const b of blocks) {
        if (b.x < minX) minX = b.x;
        if (b.x > maxX) maxX = b.x;
        if (b.z > maxZ) maxZ = b.z;
      }
      const midX = Math.round((minX + maxX) / 2);
      const frontZ = Math.min(maxZ + 2, 14);
      targetX = midX + 0.5;
      targetY = 0;
      targetZ = frontZ + 0.5;
    }
    const primary = s.characters[0];
    const nextChars = primary
      ? s.characters.map((c, idx) => {
          const dx = targetX - primary.position[0];
          const dy = targetY - primary.position[1];
          const dz = targetZ - primary.position[2];
          return {
            ...c,
            position:
              idx === 0
                ? ([targetX, targetY, targetZ] as Vec3)
                : ([
                    Number((c.position[0] + dx).toFixed(3)),
                    Number((c.position[1] + dy).toFixed(3)),
                    Number((c.position[2] + dz).toFixed(3)),
                  ] as Vec3),
          };
        })
      : s.characters;

    set({
      characters: nextChars,
      cameraBookmarkRequest: {
        position: [targetX + 1.2, targetY + 2.1, targetZ + 5.8],
        target: [targetX, targetY + 1.15, targetZ],
        fov: 42,
        roll: 0,
        projection: 'perspective',
        nonce: Date.now() + Math.random(),
      },
    });
    get().notify('Placed hero cleanly in front of the background build', 'success');
  },

  duplicateBackgroundSet: (setId) => {
    const found = get().savedBackgroundSets.find((x) => x.id === setId);
    if (!found) return;
    const copy: SavedBackgroundSet = {
      id: uid('bgset'),
      name: `${found.name} Copy`,
      builtIn: false,
      updatedAt: Date.now(),
      data: JSON.parse(JSON.stringify({ ...found.data, name: `${found.name} Copy` })),
    };
    const nextSets = [copy, ...get().savedBackgroundSets];
    persistCustomBackgroundSets(nextSets);
    set({ savedBackgroundSets: nextSets, activeBackgroundSetId: copy.id });
    get().notify(`Duplicated set "${copy.name}"`, 'success');
  },

  deleteBackgroundSet: (setId) => {
    const found = get().savedBackgroundSets.find((x) => x.id === setId);
    if (!found || found.builtIn) return;
    const nextSets = get().savedBackgroundSets.filter((x) => x.id !== setId);
    persistCustomBackgroundSets(nextSets);
    set((s) => ({
      savedBackgroundSets: nextSets,
      activeBackgroundSetId: s.activeBackgroundSetId === setId ? null : s.activeBackgroundSetId,
    }));
    get().notify(`Deleted background set "${found.name}"`, 'info');
  },

  createNewBlankBackgroundSet: () => {
    const fresh = createEmptyBackgroundWorld(`Custom Set ${get().savedBackgroundSets.length + 1}`);
    set({
      backgroundWorld: fresh,
      activeBackgroundSetId: null,
      transparentBackground: false,
    });
    get().notify('Created blank background canvas', 'info');
  },

  toggleBgBuilder: (force) =>
    set((s) => {
      const nextActive = typeof force === 'boolean' ? force : !s.bgBuilderActive;
      return {
        bgBuilderActive: nextActive,
        workspaceMode: nextActive ? 'background' : 'model',
      };
    }),

  setBgToolMode: (mode) => set({ bgToolMode: mode }),
  setBgSelectedBlockId: (blockId) => set({ bgSelectedBlockId: blockId }),
  setBgBrushSize: (size) => set({ bgBrushSize: size }),
  setBgSkyPreset: (preset) =>
    set((s) => ({
      backgroundWorld: { ...s.backgroundWorld, skyPreset: preset },
      transparentBackground: preset === 'transparent',
    })),
  updateBgSkyOptions: (patch) =>
    set((s) => ({
      backgroundWorld: { ...s.backgroundWorld, ...patch },
    })),
  setBackgroundArmyCrowdCount: (count) => {
    const clamped = Math.max(0, Math.min(100, Math.round(count)));
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        visible: clamped > 0 ? true : s.backgroundWorld.visible,
        armyCrowdCount: clamped,
      },
    }));
    get().notify(
      clamped > 0
        ? `Added ${clamped} real-skin background army players`
        : 'Cleared background army crowd',
      'info'
    );
  },
  updateBackgroundArmyOptions: (patch) =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        ...(patch.armyCrowdCount !== undefined
          ? {
              armyCrowdCount: Math.max(0, Math.min(100, Math.round(patch.armyCrowdCount))),
              visible: patch.armyCrowdCount > 0 ? true : s.backgroundWorld.visible,
            }
          : {}),
        ...(patch.armyFormation !== undefined ? { armyFormation: patch.armyFormation } : {}),
        ...(patch.armyArmorStyle !== undefined ? { armyArmorStyle: patch.armyArmorStyle } : {}),
        ...(patch.armyWeaponStyle !== undefined ? { armyWeaponStyle: patch.armyWeaponStyle } : {}),
        ...(patch.armySkinStyle !== undefined ? { armySkinStyle: patch.armySkinStyle } : {}),
        ...(patch.armySeed !== undefined ? { armySeed: Math.round(patch.armySeed) } : {}),
      },
    })),
  toggleBgVisible: () =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        visible: !s.backgroundWorld.visible,
      },
    })),
  setBgVisible: (visible) =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        visible,
      },
    })),
  setNetherPortalLit: (lit) =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        netherPortalLit: lit,
      },
    })),
  setNetherPortalGlow: (glow) =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        netherPortalGlow: Math.max(0.2, Math.min(2.5, glow)),
      },
    })),
  setBgName: (name) =>
    set((s) => ({
      backgroundWorld: { ...s.backgroundWorld, name },
    })),

  placeOrEditBgBlock: (x, y, z, modeOverride) => {
    const s = get();
    const mode = modeOverride ?? s.bgToolMode;
    if (mode === 'select') return;
    const nextBlocks = ensureBgBlockUids(
      applyBrushToBlocks(
        s.backgroundWorld.blocks,
        x,
        y,
        z,
        s.bgSelectedBlockId,
        s.bgBrushSize,
        mode
      )
    );
    set({
      backgroundWorld: {
        ...s.backgroundWorld,
        visible: true,
        blocks: nextBlocks,
      },
    });
  },

  updateBgBlock: (blockUid, patch) => {
    set((s) => {
      let changed = false;
      const nextBlocks = s.backgroundWorld.blocks.map((blk, idx) => {
        const curUid = getBgBlockUid(blk, idx);
        if (curUid !== blockUid) return blk;
        changed = true;
        return {
          ...blk,
          ...patch,
          uid: curUid,
        };
      });
      if (!changed) return {};
      return {
        backgroundWorld: {
          ...s.backgroundWorld,
          blocks: nextBlocks,
        },
      };
    });
  },

  duplicateBgBlock: (blockUid) => {
    const s = get();
    const blocks = ensureBgBlockUids(s.backgroundWorld.blocks);
    const source = blocks.find((b, i) => getBgBlockUid(b, i) === blockUid);
    if (!source) return;
    const newUid = uid('bgb');
    const clone: BackgroundBlock = {
      ...source,
      uid: newUid,
      x: Number((source.x + 1).toFixed(3)),
      rotation: source.rotation ? ([...source.rotation] as Vec3) : undefined,
      scale: source.scale ? ([...source.scale] as Vec3) : undefined,
    };
    set({
      backgroundWorld: {
        ...s.backgroundWorld,
        visible: true,
        blocks: [...blocks, clone],
      },
      selection: { type: 'bgBlock', blockUid: newUid },
    });
    get().notify('Duplicated background block', 'success');
  },

  deleteBgBlock: (blockUid) => {
    set((s) => {
      const nextBlocks = s.backgroundWorld.blocks.filter(
        (b, i) => getBgBlockUid(b, i) !== blockUid
      );
      return {
        backgroundWorld: {
          ...s.backgroundWorld,
          blocks: nextBlocks,
        },
        selection:
          s.selection?.type === 'bgBlock' && s.selection.blockUid === blockUid
            ? null
            : s.selection,
      };
    });
    get().notify('Removed background block', 'info');
  },

  applyStarterBackdrop: (templateId) => {
    const tpl = createStarterBackdropTemplate(templateId);
    const blocksWithUids = ensureBgBlockUids(tpl.blocks);
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        name: tpl.name,
        skyPreset: tpl.skyPreset,
        visible: true,
        blocks: blocksWithUids,
        atmosphere: tpl.atmosphere ? { ...tpl.atmosphere } : s.backgroundWorld.atmosphere,
        netherPortalLit: tpl.netherPortalLit ?? s.backgroundWorld.netherPortalLit ?? true,
        showClouds: tpl.showClouds !== false,
        showWorldHorizon: tpl.showWorldHorizon !== false,
        showSunRays: tpl.showSunRays !== false,
      },
      transparentBackground: tpl.skyPreset === 'transparent',
      selection: s.selection?.type === 'bgBlock' ? null : s.selection,
    }));
    get().notify(`Loaded "${tpl.name}" (${tpl.blocks.length} blocks)`, 'success');
  },

  clearBgBlocks: () => {
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        blocks: [],
      },
      selection: s.selection?.type === 'bgBlock' ? null : s.selection,
    }));
    get().notify('Cleared all background blocks', 'info');
  },

  importBackgroundJson: (rawJson) => {
    const res = parseBackgroundWorld(rawJson);
    if (!res.ok || !res.data) {
      return { ok: false, message: res.error || 'Invalid background file' };
    }
    const normalizedData: BackgroundWorldData = {
      ...res.data,
      blocks: ensureBgBlockUids(res.data.blocks),
    };
    set((s) => ({
      backgroundWorld: normalizedData,
      transparentBackground: normalizedData.skyPreset === 'transparent',
      selection: s.selection?.type === 'bgBlock' ? null : s.selection,
    }));
    return {
      ok: true,
      message: `Imported background "${normalizedData.name}" (${normalizedData.blocks.length} blocks)`,
    };
  },

  exportBackgroundJson: () => serializeBackgroundWorld(get().backgroundWorld),

  updateBackdropImage: (patch) =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        backdropImage: {
          ...createDefaultBackdropImage(),
          ...(s.backgroundWorld.backdropImage ?? {}),
          ...patch,
        },
      },
    })),

  clearBackdropImage: () =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        backdropImage: createDefaultBackdropImage(),
      },
    })),

  updateAtmosphere: (patch) =>
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        atmosphere: {
          ...createDefaultAtmosphere(),
          ...(s.backgroundWorld.atmosphere ?? {}),
          ...patch,
        },
      },
    })),

  applyAtmospherePreset: (presetId) => {
    const found = ATMOSPHERE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    set((s) => ({
      backgroundWorld: {
        ...s.backgroundWorld,
        atmosphere: { ...found.settings },
      },
    }));
    get().notify(`Applied "${found.label}" coloring & smoke atmosphere`, 'success');
  },

  updateCameraFrame: (patch) =>
    set((s) => {
      const next = { ...s.cameraFrame, ...patch };
      if (patch.gridStyle !== undefined) {
        next.showRuleOfThirds = patch.gridStyle !== 'none';
      } else if (patch.showRuleOfThirds !== undefined) {
        next.gridStyle = patch.showRuleOfThirds
          ? s.cameraFrame.gridStyle === 'none'
            ? 'thirds'
            : s.cameraFrame.gridStyle
          : 'none';
      }
      return { cameraFrame: next };
    }),

  syncOfficialMinecraftWiki: async (silent = false) => {
    if (get().wikiSyncing) return;
    set({ wikiSyncing: true });
    try {
      const resp = await fetch('/api/wiki/sync-core');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        ok: boolean;
        resolvedCount: number;
        itemTextures: Record<string, string>;
        blockTextures: Record<string, string>;
      };
      if (!data.ok) throw new Error('Wiki sync failed');

      set((s) => {
        const existingIdx = s.resourcePacks.findIndex((p) => p.id === 'official-minecraft-wiki');
        const existingPack = existingIdx >= 0 ? s.resourcePacks[existingIdx] : null;
        const mergedItems = {
          ...(existingPack?.itemTextures ?? {}),
          ...data.itemTextures,
        };
        const mergedBlocks = {
          ...(existingPack?.blockTextures ?? {}),
          ...data.blockTextures,
        };
        const wikiPack: ResourcePackRecord = {
          id: 'official-minecraft-wiki',
          name: 'Official Minecraft Wiki (Fallback Pack)',
          sourceType: 'folder',
          minecraftVersion: 'Java Edition (Live Wiki)',
          packFormat: 46,
          enabled: true,
          // Keep priority -1 so Official Mojang Java 1.21.4 (priority 0) and user-imported packs (>0) remain authoritative!
          priority: existingPack ? Math.min(existingPack.priority, -1) : -1,
          importedAt: Date.now(),
          assetCount: Object.keys(mergedItems).length + Object.keys(mergedBlocks).length,
          assets: [],
          itemTextures: mergedItems,
          blockTextures: mergedBlocks,
        };
        const nextPacks =
          existingIdx >= 0
            ? s.resourcePacks.map((p, i) => (i === existingIdx ? wikiPack : p))
            : [...s.resourcePacks, wikiPack];
        return {
          resourcePacks: nextPacks,
          wikiSynced: true,
          wikiSyncing: false,
          wikiResolvedCount: wikiPack.assetCount,
        };
      });

      if (!silent) {
        get().notify(
          `Synced ${data.resolvedCount} official Minecraft Wiki textures (minecraft.wiki)`,
          'success'
        );
      }
    } catch (err) {
      set({ wikiSyncing: false });
      if (!silent) {
        get().notify(
          `Could not reach Minecraft Wiki (${err instanceof Error ? err.message : 'offline'})`,
          'error'
        );
      }
    }
  },

  applyWikiTextureToStudio: (kind, key, label, proxyUrl) => {
    const s = get();
    const cleanKey = key.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_|_$/g, '') || 'wiki_asset';

    if (kind === 'block') {
      set((state) => {
        const userWikiPackId = 'user-wiki-applied';
        const existingIdx = state.resourcePacks.findIndex((p) => p.id === userWikiPackId);
        const existingPack = existingIdx >= 0 ? state.resourcePacks[existingIdx] : null;
        const maxPriority = state.resourcePacks.reduce(
          (acc, p) => Math.max(acc, p.priority),
          0
        );
        const nextBlockTextures = {
          ...(existingPack?.blockTextures ?? {}),
          [cleanKey]: proxyUrl,
        };
        const nextPack: ResourcePackRecord = existingPack
          ? {
              ...existingPack,
              enabled: true,
              blockTextures: nextBlockTextures,
              assetCount:
                Object.keys(existingPack.itemTextures ?? {}).length +
                Object.keys(nextBlockTextures).length,
            }
          : {
              id: userWikiPackId,
              name: 'Custom Wiki Blocks (User Applied)',
              sourceType: 'folder',
              minecraftVersion: 'Java Edition (Wiki Pick)',
              packFormat: 46,
              enabled: true,
              priority: Math.max(1, maxPriority + 1),
              importedAt: Date.now(),
              assetCount: 1,
              assets: [],
              blockTextures: nextBlockTextures,
              itemTextures: {},
            };
        const nextPacks =
          existingIdx >= 0
            ? state.resourcePacks.map((p, i) => (i === existingIdx ? nextPack : p))
            : [...state.resourcePacks, nextPack];
        return {
          resourcePacks: nextPacks,
          bgSelectedBlockId: cleanKey,
          bgBuilderActive: true,
          wikiSynced: true,
          wikiResolvedCount: Math.max(state.wikiResolvedCount, nextPack.assetCount),
        };
      });
      get().notify(`Selected official Wiki block "${label}" in Background Builder`, 'success');
      return;
    }

    // kind === 'item' — attach as a genuine 3D voxel-extruded held item using the exact Wiki PNG!
    const targetCharId =
      s.selection?.type === 'character' || s.selection?.type === 'bone'
        ? s.selection.characterId
        : s.characters[0]?.id;
    if (!targetCharId) return;

    s.pushHistory();
    const baseDef = getCatalogAssetById(cleanKey) ?? getCatalogAssetById('diamond_sword')!;
    const wikiHold = getOfficialItemHoldTransform(baseDef, baseDef.defaultLocation);
    const newAtt: AttachedObject = {
      id: uid('att'),
      name: label,
      characterId: targetCharId,
      assetId: baseDef.id,
      category: baseDef.category,
      location: baseDef.defaultLocation,
      position: wikiHold.position,
      rotation: wikiHold.rotation,
      scale: wikiHold.scale,
      visible: true,
      locked: false,
      enchantment: {
        enabled: false,
        intensity: 0.78,
        speed: 1.0,
        vanillaStyle: true,
        customColor: '#A855F7',
      },
      textureOverrideDataUrl: proxyUrl,
    };

    set((state) => ({
      attachments: [...state.attachments, newAtt],
      selection: { type: 'attachment', attachmentId: newAtt.id },
    }));
    get().notify(`Equipped official Minecraft Wiki item "${label}"`, 'success');
  },

  setCameraFov: (fov) =>
    set({ cameraFov: Math.max(18, Math.min(95, Math.round(fov))) }),

  setCameraRoll: (roll) =>
    set({ cameraRoll: Math.max(-45, Math.min(45, Math.round(roll))) }),

  setCameraDirectorOpen: (open) => set({ cameraDirectorOpen: open }),
  toggleCameraDirector: () => set((s) => ({ cameraDirectorOpen: !s.cameraDirectorOpen })),
  setCameraLocked: (locked) => set({ cameraLocked: locked }),
  toggleCameraLocked: () =>
    set((s) => {
      const next = !s.cameraLocked;
      return { cameraLocked: next };
    }),
  setCameraMoveMode: (mode) => set({ cameraMoveMode: mode }),
  setCameraMoveSpeed: (speed) => set({ cameraMoveSpeed: Math.max(0.2, Math.min(5, speed)) }),

  applyRandomCameraAngle: () => {
    const s = get();
    const angle = generateRandomThumbnailCameraAngle({
      characterCount: s.characters.length,
      previousIndex: s.lastRandomCameraIndex >= 0 ? s.lastRandomCameraIndex : undefined,
    });
    const centroid = computeCharacterGroupCentroid(s.characters);
    const targetY = Number((centroid[1] + 0.95).toFixed(3));
    const yawRad = (angle.yawDeg * Math.PI) / 180;
    const pitchRad = (angle.pitchDeg * Math.PI) / 180;
    const horiz = Math.cos(pitchRad) * angle.distance;
    const camPos: Vec3 = [
      Number((centroid[0] + Math.sin(yawRad) * horiz).toFixed(3)),
      Number((targetY + Math.sin(pitchRad) * angle.distance).toFixed(3)),
      Number((centroid[2] + Math.cos(yawRad) * horiz).toFixed(3)),
    ];
    set({
      cameraProjection: 'perspective',
      cameraFov: angle.fov,
      cameraRoll: angle.rollDeg,
      lastRandomCameraIndex: angle.presetIndex,
      cameraBookmarkRequest: {
        position: camPos,
        target: [centroid[0], targetY, centroid[2]],
        fov: angle.fov,
        roll: angle.rollDeg,
        projection: 'perspective',
        nonce: Date.now() + Math.random(),
      },
    });
    s.notify(`Random Angle: ${angle.label} (FOV ${angle.fov}°, Roll ${angle.rollDeg}°)`, 'info');
  },

  saveCameraBookmark: (name) => {
    const snap = get().viewportBridge?.getCameraSnapshot();
    if (!snap) {
      get().notify('Viewport camera is not ready yet', 'error');
      return;
    }
    const cleanName = name.trim() || `Camera Angle ${get().cameraBookmarks.length + 1}`;
    const bm: CameraBookmark = {
      id: uid('cam'),
      name: cleanName,
      projection: get().cameraProjection,
      position: snap.position,
      target: snap.target,
      fov: snap.fov,
      roll: snap.roll,
    };
    set((s) => ({ cameraBookmarks: [bm, ...s.cameraBookmarks] }));
    get().notify(`Saved camera angle "${cleanName}"`, 'success');
  },

  applyCameraBookmark: (bookmarkId) => {
    const bm = get().cameraBookmarks.find((b) => b.id === bookmarkId);
    if (!bm) return;
    set({
      cameraProjection: bm.projection,
      cameraFov: bm.fov,
      cameraRoll: bm.roll,
      cameraBookmarkRequest: {
        position: bm.position,
        target: bm.target,
        fov: bm.fov,
        roll: bm.roll,
        projection: bm.projection,
        nonce: Date.now(),
      },
    });
  },

  deleteCameraBookmark: (bookmarkId) =>
    set((s) => ({
      cameraBookmarks: s.cameraBookmarks.filter((b) => b.id !== bookmarkId),
    })),

  addCapturedPhoto: (photo) =>
    set((s) => ({
      capturedPhotos: [
        {
          ...photo,
          id: uid('photo'),
          createdAt: Date.now(),
        },
        ...s.capturedPhotos,
      ].slice(0, 16),
    })),

  deleteCapturedPhoto: (photoId) =>
    set((s) => ({
      capturedPhotos: s.capturedPhotos.filter((p) => p.id !== photoId),
    })),

  clearCapturedPhotos: () => set({ capturedPhotos: [] }),

  buildProjectFile: () => {
    const s = get();
    return {
      format: 'uoproj',
      schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
      appVersion: STUDIO_APP_VERSION,
      name: s.projectName,
      savedAt: new Date().toISOString(),
      characters: s.characters,
      attachments: s.attachments,
      customCubes: s.customCubes,
      customGroups: s.customGroups,
      importedModels: s.importedModels,
      mobs: s.mobs,
      breakableProps: s.breakableProps,
      skins: s.skins,
      customPoses: s.customPoses,
      animations: s.animations,
      equipmentPresets: s.equipmentPresets,
      attachmentPresets: s.attachmentPresets,
      backgroundWorld: s.backgroundWorld,
      cameraBookmarks: s.cameraBookmarks,
      settings: {
        showGrid: s.showGrid,
        showAxes: s.showAxes,
        transparentBackground: s.transparentBackground,
        cameraProjection: s.cameraProjection,
      },
    };
  },

  loadProjectFromJson: (rawText) => {
    const result = parseAndValidateProject(rawText);
    if (!result.valid || !result.project) {
      return {
        ok: false,
        message: result.errors.join(' '),
        warnings: result.warnings,
      };
    }
    const p = result.project;
    const mergedSkins = getMergedSkinsWithSaved(p.skins);

    set({
      projectName: p.name,
      characters: p.characters,
      attachments: p.attachments,
      customCubes: p.customCubes,
      customGroups: p.customGroups,
      importedModels: p.importedModels,
      mobs: p.mobs ?? [],
      breakableProps: p.breakableProps ?? [],
      skins: mergedSkins,
      customPoses: p.customPoses,
      animations: p.animations,
      activeClipId: p.animations[0]?.id ?? null,
      equipmentPresets: p.equipmentPresets,
      attachmentPresets: p.attachmentPresets,
      backgroundWorld: p.backgroundWorld ?? createEmptyBackgroundWorld('Minecraft Backdrop'),
      cameraBookmarks: p.cameraBookmarks ?? [],
      showGrid: p.settings.showGrid,
      showAxes: p.settings.showAxes,
      transparentBackground: p.settings.transparentBackground,
      cameraProjection: p.settings.cameraProjection,
      selection: p.characters[0]
        ? { type: 'character', characterId: p.characters[0].id }
        : null,
      historyPast: [],
      historyFuture: [],
      currentFrame: 0,
      isPlaying: false,
    });

    try {
      const recent = JSON.parse(localStorage.getItem(RECENT_PROJECTS_KEY) || '[]');
      const nextRecent = [
        { name: p.name, savedAt: p.savedAt },
        ...recent.filter((r: { name: string }) => r.name !== p.name),
      ].slice(0, 6);
      localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(nextRecent));
    } catch {
      // ignore storage quota errors
    }

    return {
      ok: true,
      message: `Opened project "${p.name}"`,
      warnings: result.warnings,
    };
  },

  saveAutosave: () => {
    try {
      const proj = get().buildProjectFile();
      // Keep periodic localStorage autosave fast & within browser quota when large 33k-block cities are active
      const slimProj =
        proj.backgroundWorld && proj.backgroundWorld.blocks.length > 4000
          ? {
              ...proj,
              backgroundWorld: { ...proj.backgroundWorld, blocks: [] },
            }
          : proj;
      const json = serializeProject(slimProj);
      localStorage.setItem(AUTOSAVE_KEY, json);
    } catch {
      // ignore localStorage limits on huge imported GLBs
    }
  },

  hasAutosave: () => {
    try {
      return Boolean(localStorage.getItem(AUTOSAVE_KEY));
    } catch {
      return false;
    }
  },

  restoreAutosave: () => {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return false;
      const res = get().loadProjectFromJson(raw);
      return res.ok;
    } catch {
      return false;
    }
  },
}));
