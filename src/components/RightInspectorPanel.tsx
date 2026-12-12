import React, { useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Bed,
  Blocks,
  Copy,
  Eye,
  Flame,
  FlipHorizontal,
  Grid2x2,
  Hammer,
  Heart,
  Lock,
  Magnet,
  PackagePlus,
  Play,
  RotateCcw,
  Save,
  Shield,
  Skull,
  Sparkles,
  Square,
  Sword,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { computeCharacterGroupCentroid } from '../engine/cameraAndGroupUtils';
import { computeYawFacingTarget } from '../engine/cameraDirectorMath';
import { useStudioStore } from '../store/useStudioStore';
import { ASSET_CATALOG, getCatalogAssetById } from '../engine/assetCatalog';
import { getMobCatalogDef, getOfficialBabyScaleProfile } from '../engine/minecraftMobRig';
import {
  evaluateMobBehaviorState,
  getMobBehaviorConfig,
} from '../engine/mobBehaviorEngine';
import {
  ARMOR_TRIM_MATERIALS,
  ARMOR_TRIM_PATTERNS,
} from '../engine/minecraftArmorTexture';
import { BG_BLOCK_PALETTE, getBgBlockUid } from '../engine/backgroundBuilder';
import { importResourcePackArchive } from '../engine/resourcePackImporter';
import {
  BED_COLORS,
  destroyPercentToStage,
  destroyStageToPercent,
  getTntBlastPhase,
  isBedAssetId,
} from '../engine/destroyStageEngine';
import {
  BONE_LABELS,
  BONE_NAMES,
  type ArmorMaterial,
  type ArmorSlotName,
  type ArmorTrimMaterial,
  type ArmorTrimPattern,
  type AttachmentLocation,
  type BoneName,
  type MobCombatEffect,
  type MobPosePresetId,
  type Vec3,
} from '../types/studio';

const ARMOR_MATERIALS: Array<{ id: ArmorMaterial; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'leather', label: 'Leather' },
  { id: 'chainmail', label: 'Chainmail' },
  { id: 'iron', label: 'Iron' },
  { id: 'golden', label: 'Golden' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'netherite', label: 'Netherite' },
  { id: 'turtle', label: 'Turtle' },
];

const ATTACHMENT_LOCATIONS: Array<{ id: AttachmentLocation; label: string }> = [
  { id: 'rightHand', label: 'Right Hand' },
  { id: 'leftHand', label: 'Left Hand' },
  { id: 'back', label: 'Back' },
  { id: 'head', label: 'Head' },
  { id: 'body', label: 'Body / Torso' },
];

interface Vec3ControlProps {
  label: string;
  value: Vec3;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  onChange: (next: Vec3) => void;
}

const Vec3Input: React.FC<Vec3ControlProps> = ({
  label,
  value,
  step = 0.05,
  unit = '',
  onChange,
}) => {
  const axes: Array<{ idx: 0 | 1 | 2; tag: string; color: string }> = [
    { idx: 0, tag: 'X', color: 'text-rose-400' },
    { idx: 1, tag: 'Y', color: 'text-emerald-400' },
    { idx: 2, tag: 'Z', color: 'text-sky-400' },
  ];
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-[#9AA4B5]">{label}</span>
        {unit && <span className="text-[10px] text-[#646E80]">{unit}</span>}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {axes.map(({ idx, tag, color }) => (
          <label
            key={tag}
            className="flex items-center bg-[#111318] border border-[#272D3A] focus-within:border-emerald-500 rounded px-1.5 py-1"
          >
            <span className={`text-[10px] font-semibold mr-1 ${color}`}>{tag}</span>
            <input
              type="number"
              step={step}
              value={Number(value[idx].toFixed(2))}
              onChange={(e) => {
                const n = parseFloat(e.target.value);
                if (Number.isNaN(n)) return;
                const copy: Vec3 = [...value];
                copy[idx] = n;
                onChange(copy);
              }}
              aria-label={`${label} ${tag}`}
              className="w-full bg-transparent text-[11px] font-mono-num text-[#E8ECF2] outline-none"
            />
          </label>
        ))}
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[#9AA4B5]">{label}</span>
      <span className="font-mono-num text-[#D8DEE9]">
        {Number(value.toFixed(2))}
        {suffix}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      aria-label={label}
      className="w-full studio-slider"
    />
  </div>
);

export const RightInspectorPanel: React.FC = () => {
  const [charTab, setCharTab] = useState<'rig' | 'armor' | 'proportions'>('rig');
  const [poseSaveName, setPoseSaveName] = useState('');
  const [gripPresetName, setGripPresetName] = useState('');
  const [importingArmorPack, setImportingArmorPack] = useState(false);
  const armorPackFileRef = useRef<HTMLInputElement | null>(null);
  const customArmorPngRef = useRef<HTMLInputElement | null>(null);
  const [customArmorUploadSlot, setCustomArmorUploadSlot] = useState<ArmorSlotName>('helmet');

  const selection = useStudioStore((s) => s.selection);
  const characters = useStudioStore((s) => s.characters);
  const attachments = useStudioStore((s) => s.attachments);
  const mobs = useStudioStore((s) => s.mobs);
  const breakableProps = useStudioStore((s) => s.breakableProps);
  const backgroundWorld = useStudioStore((s) => s.backgroundWorld);
  const customCubes = useStudioStore((s) => s.customCubes);
  const customGroups = useStudioStore((s) => s.customGroups);
  const importedModels = useStudioStore((s) => s.importedModels);
  const skins = useStudioStore((s) => s.skins);
  const resourcePacks = useStudioStore((s) => s.resourcePacks);
  const copiedRotation = useStudioStore((s) => s.copiedRotation);
  const copiedPose = useStudioStore((s) => s.copiedPose);
  const attachmentPresets = useStudioStore((s) => s.attachmentPresets);

  const updateCharacter = useStudioStore((s) => s.updateCharacter);
  const duplicateCharacter = useStudioStore((s) => s.duplicateCharacter);
  const viewportBridge = useStudioStore((s) => s.viewportBridge);
  const updateCharacterLayers = useStudioStore((s) => s.updateCharacterLayers);
  const updateCharacterProportions = useStudioStore((s) => s.updateCharacterProportions);
  const resetCharacterProportions = useStudioStore((s) => s.resetCharacterProportions);
  const applySkinToCharacter = useStudioStore((s) => s.applySkinToCharacter);
  const updateBone = useStudioStore((s) => s.updateBone);
  const resetBone = useStudioStore((s) => s.resetBone);
  const resetAllBones = useStudioStore((s) => s.resetAllBones);
  const mirrorPose = useStudioStore((s) => s.mirrorPose);
  const copyBoneRotation = useStudioStore((s) => s.copyBoneRotation);
  const pasteBoneRotation = useStudioStore((s) => s.pasteBoneRotation);
  const copyFullPose = useStudioStore((s) => s.copyFullPose);
  const pasteFullPose = useStudioStore((s) => s.pasteFullPose);
  const saveCustomPose = useStudioStore((s) => s.saveCustomPose);
  const updateArmorSlot = useStudioStore((s) => s.updateArmorSlot);
  const equipFullArmorSet = useStudioStore((s) => s.equipFullArmorSet);
  const enchantAllArmor = useStudioStore((s) => s.enchantAllArmor);
  const setArmorTrimAll = useStudioStore((s) => s.setArmorTrimAll);
  const setArmorGlintSpeedAll = useStudioStore((s) => s.setArmorGlintSpeedAll);
  const addResourcePack = useStudioStore((s) => s.addResourcePack);
  const notify = useStudioStore((s) => s.notify);
  const updateElytra = useStudioStore((s) => s.updateElytra);
  const updateCape = useStudioStore((s) => s.updateCape);
  const equipHeadwear = useStudioStore((s) => s.equipHeadwear);
  const updateAttachment = useStudioStore((s) => s.updateAttachment);
  const updateAttachmentEnchantment = useStudioStore((s) => s.updateAttachmentEnchantment);
  const updateAttachmentBlockState = useStudioStore((s) => s.updateAttachmentBlockState);
  const resetAttachmentTransform = useStudioStore((s) => s.resetAttachmentTransform);
  const mirrorAttachmentLocation = useStudioStore((s) => s.mirrorAttachmentLocation);
  const detachObject = useStudioStore((s) => s.detachObject);
  const saveAttachmentPreset = useStudioStore((s) => s.saveAttachmentPreset);
  const applyAttachmentPreset = useStudioStore((s) => s.applyAttachmentPreset);
  const updateCube = useStudioStore((s) => s.updateCube);
  const duplicateCube = useStudioStore((s) => s.duplicateCube);
  const deleteCube = useStudioStore((s) => s.deleteCube);
  const updateImportedModel = useStudioStore((s) => s.updateImportedModel);
  const updateMob = useStudioStore((s) => s.updateMob);
  const duplicateMob = useStudioStore((s) => s.duplicateMob);
  const removeMob = useStudioStore((s) => s.removeMob);
  const applyMobPosePreset = useStudioStore((s) => s.applyMobPosePreset);
  const updateMobBone = useStudioStore((s) => s.updateMobBone);
  const resetMobBone = useStudioStore((s) => s.resetMobBone);
  const resetAllMobBones = useStudioStore((s) => s.resetAllMobBones);
  const mirrorMobPose = useStudioStore((s) => s.mirrorMobPose);
  const equipMobItem = useStudioStore((s) => s.equipMobItem);
  const updateMobEquippedItem = useStudioStore((s) => s.updateMobEquippedItem);
  const updateBreakableProp = useStudioStore((s) => s.updateBreakableProp);
  const removeBreakableProp = useStudioStore((s) => s.removeBreakableProp);
  const updateBgBlock = useStudioStore((s) => s.updateBgBlock);
  const duplicateBgBlock = useStudioStore((s) => s.duplicateBgBlock);
  const deleteBgBlock = useStudioStore((s) => s.deleteBgBlock);
  const setActiveModal = useStudioStore((s) => s.setActiveModal);
  const setSelection = useStudioStore((s) => s.setSelection);
  const selectCharacterGroup = useStudioStore((s) => s.selectCharacterGroup);
  const translateAllCharacters = useStudioStore((s) => s.translateAllCharacters);
  const rotateAllCharactersY = useStudioStore((s) => s.rotateAllCharactersY);
  const groundAllCharacters = useStudioStore((s) => s.groundAllCharacters);
  const [groupMoveStep, setGroupMoveStep] = useState<number>(0.5);

  const handleImportArmorPackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingArmorPack(true);
    try {
      const nextPriority =
        resourcePacks.reduce((max, p) => Math.max(max, p.priority), 0) + 1;
      const pack = await importResourcePackArchive(file, nextPriority);
      addResourcePack(pack);
      const armorCount = Object.keys(pack.armorTextures ?? {}).length;
      notify(
        `Loaded pack "${pack.name}" (${armorCount} armor layers, ${pack.assetCount} textures)`,
        'success'
      );
    } catch (err) {
      notify(
        `Failed to load resource pack: ${err instanceof Error ? err.message : 'invalid archive'}`,
        'error'
      );
    } finally {
      setImportingArmorPack(false);
      e.target.value = '';
    }
  };

  const handleCustomArmorPngUpload = (
    charId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateArmorSlot(charId, customArmorUploadSlot, {
        customTextureDataUrl: String(reader.result),
        material:
          characters.find((c) => c.id === charId)?.equipment[customArmorUploadSlot]
            .material === 'none'
            ? 'iron'
            : characters.find((c) => c.id === charId)?.equipment[customArmorUploadSlot]
                .material ?? 'iron',
      });
      notify(`Applied custom PNG texture to ${customArmorUploadSlot}`, 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const selectedChar =
    selection?.type === 'character'
      ? characters.find((c) => c.id === selection.characterId)
      : selection?.type === 'bone'
        ? characters.find((c) => c.id === selection.characterId)
        : null;

  const selectedBoneName = selection?.type === 'bone' ? selection.bone : null;
  const selectedAttachment =
    selection?.type === 'attachment'
      ? attachments.find((a) => a.id === selection.attachmentId)
      : null;
  const selectedCube =
    selection?.type === 'cube'
      ? customCubes.find((c) => c.id === selection.cubeId)
      : null;
  const selectedImported =
    selection?.type === 'imported'
      ? importedModels.find((m) => m.id === selection.importedId)
      : null;
  const selectedMob =
    selection?.type === 'mob' || selection?.type === 'mobBone'
      ? mobs.find((m) => m.id === selection.mobId)
      : null;
  const selectedMobBoneName: BoneName | null =
    selection?.type === 'mobBone' ? selection.bone : null;
  const selectedBreakable =
    selection?.type === 'breakable'
      ? breakableProps.find((p) => p.id === selection.propId)
      : null;
  const selectedBgBlock =
    selection?.type === 'bgBlock'
      ? backgroundWorld.blocks.find(
          (b, idx) => getBgBlockUid(b, idx) === selection.blockUid
        ) ?? null
      : null;

  return (
    <aside
      aria-label="Properties Inspector"
      className="w-64 xl:w-72 shrink-0 h-full flex flex-col bg-[#161920] border-l border-[#272D3A] select-none overflow-hidden"
    >
      <div className="px-3 py-2 border-b border-[#272D3A] flex items-center justify-between">
        <h2 className="text-xs font-semibold text-[#D8DEE9]">Properties Inspector</h2>
        {selection && (
          <span className="text-[11px] text-emerald-400 font-medium capitalize">
            {selection.type}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {!selection && (
          <div className="space-y-3" data-testid="inspector-empty-state">
            <p className="text-xs text-[#7D8798] leading-relaxed">
              Nothing selected. Click any character, limb, mob, weapon, or prop in the viewport to edit it, or click empty space / press Esc to deselect.
            </p>
            {characters.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[#9AA4B5]">Quick Select</span>
                {characters.length > 1 && (
                  <button
                    type="button"
                    onClick={() => selectCharacterGroup()}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 rounded text-emerald-200"
                  >
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      All Characters Together
                    </span>
                    <span className="text-[10px] font-mono-num">{characters.length}</span>
                  </button>
                )}
                <div className="flex flex-col gap-1">
                  {characters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelection({ type: 'character', characterId: ch.id })}
                      className="flex items-center justify-between px-2.5 py-1.5 text-xs bg-[#1B1F29] hover:bg-[#242B3A] border border-[#272D3A] rounded text-[#D8DEE9]"
                    >
                      <span className="truncate">{ch.name}</span>
                      <span className="text-[10px] text-emerald-400 capitalize">{ch.variant}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= ALL CHARACTERS GROUP INSPECTOR ================= */}
        {selection?.type === 'characterGroup' && (() => {
          const centroid = computeCharacterGroupCentroid(characters);
          return (
            <div className="space-y-4" data-testid="character-group-inspector">
              <div className="p-2.5 rounded bg-emerald-950/35 border border-emerald-500/45 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    All Characters ({characters.length})
                  </span>
                  <span className="text-[10px] font-mono-num text-emerald-300">
                    Group Gizmo Active
                  </span>
                </div>
                <p className="text-[11px] text-[#A8B4C6] leading-snug">
                  Drag the 3D gizmo in the viewport or use the directional controls below to move or rotate every character together.
                </p>
                <div className="text-[10px] font-mono-num text-[#8D97A8] pt-0.5">
                  Center: X {centroid[0].toFixed(2)} · Y {centroid[1].toFixed(2)} · Z {centroid[2].toFixed(2)}
                </div>
              </div>

              {/* Step Distance Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#C8D0DE]">Move Step (Blocks)</span>
                  <div className="flex items-center gap-1">
                    {[0.25, 0.5, 1, 2].map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setGroupMoveStep(step)}
                        className={`px-1.5 py-0.5 text-[10px] font-mono-num rounded border ${
                          groupMoveStep === step
                            ? 'bg-emerald-600 border-emerald-500 text-white font-semibold'
                            : 'bg-[#1B1F29] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                        }`}
                      >
                        {step}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Directional Movement Pad */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="group-move-left-btn"
                    onClick={() => translateAllCharacters([-groupMoveStep, 0, 0])}
                    className="py-1.5 text-xs bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2A3140] text-[#E8ECF2] rounded"
                  >
                    ← Left (-X)
                  </button>
                  <button
                    type="button"
                    data-testid="group-move-right-btn"
                    onClick={() => translateAllCharacters([groupMoveStep, 0, 0])}
                    className="py-1.5 text-xs bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2A3140] text-[#E8ECF2] rounded"
                  >
                    Right (+X) →
                  </button>
                  <button
                    type="button"
                    data-testid="group-move-up-btn"
                    onClick={() => translateAllCharacters([0, groupMoveStep, 0])}
                    className="py-1.5 text-xs bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2A3140] text-emerald-300 rounded"
                  >
                    ↑ Up (+Y)
                  </button>
                  <button
                    type="button"
                    data-testid="group-move-down-btn"
                    onClick={() => translateAllCharacters([0, -groupMoveStep, 0])}
                    className="py-1.5 text-xs bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2A3140] text-emerald-300 rounded"
                  >
                    ↓ Down (-Y)
                  </button>
                  <button
                    type="button"
                    data-testid="group-move-forward-btn"
                    onClick={() => translateAllCharacters([0, 0, groupMoveStep])}
                    className="py-1.5 text-xs bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2A3140] text-sky-300 rounded"
                  >
                    Forward (+Z)
                  </button>
                  <button
                    type="button"
                    data-testid="group-move-back-btn"
                    onClick={() => translateAllCharacters([0, 0, -groupMoveStep])}
                    className="py-1.5 text-xs bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2A3140] text-sky-300 rounded"
                  >
                    Back (-Z)
                  </button>
                </div>
              </div>

              {/* Rotate Entire Formation */}
              <div className="space-y-1.5 pt-2 border-t border-[#242A36]">
                <span className="text-[11px] font-medium text-[#C8D0DE]">
                  Rotate Formation (Y Axis)
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {[-45, -15, 15, 45].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      data-testid={`group-rotate-${deg}`}
                      onClick={() => rotateAllCharactersY(deg)}
                      className="py-1.5 text-[11px] font-mono-num bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2A3140] text-[#E8ECF2] rounded"
                    >
                      {deg > 0 ? `+${deg}°` : `${deg}°`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ground All */}
              <div className="pt-2 border-t border-[#242A36] space-y-1.5">
                <button
                  type="button"
                  data-testid="group-ground-all-btn"
                  onClick={() => groundAllCharacters()}
                  className="w-full py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ground All Characters (Y = 0)
                </button>
              </div>

              {/* Individual Members */}
              <div className="space-y-1 pt-2 border-t border-[#242A36]">
                <span className="text-[11px] font-medium text-[#9AA4B5]">
                  Characters in Group ({characters.length})
                </span>
                <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                  {characters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelection({ type: 'character', characterId: ch.id })}
                      className="w-full flex items-center justify-between px-2 py-1 text-[11px] bg-[#1B1F29] hover:bg-[#252C3A] border border-[#272D3A] rounded text-[#D8DEE9]"
                    >
                      <span className="truncate">{ch.name}</span>
                      <span className="text-[10px] font-mono-num text-[#7D8798]">
                        {ch.position[0].toFixed(1)}, {ch.position[1].toFixed(1)}, {ch.position[2].toFixed(1)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ================= CHARACTER INSPECTOR ================= */}
        {selection?.type === 'character' && selectedChar && (
          <>
            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-[11px] text-[#9AA4B5]">Character Name</span>
                <input
                  type="text"
                  value={selectedChar.name}
                  onChange={(e) =>
                    updateCharacter(selectedChar.id, { name: e.target.value })
                  }
                  className="w-full bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none"
                />
              </label>

              {/* Classic vs Slim Player Variant */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    updateCharacter(selectedChar.id, { variant: 'classic' })
                  }
                  className={`py-1.5 text-xs rounded border transition-colors ${
                    selectedChar.variant === 'classic'
                      ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 font-medium'
                      : 'bg-[#1B1F29] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                  }`}
                >
                  Classic (4px)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateCharacter(selectedChar.id, { variant: 'slim' })
                  }
                  className={`py-1.5 text-xs rounded border transition-colors ${
                    selectedChar.variant === 'slim'
                      ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 font-medium'
                      : 'bg-[#1B1F29] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                  }`}
                >
                  Slim (3px)
                </button>
              </div>
            </div>

            {/* Sub-tabs: Rig & Skin | Armor & Gear | Proportions */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#111318] rounded border border-[#242A36]">
              {(
                [
                  { id: 'rig', label: 'Skin & Pose' },
                  { id: 'armor', label: 'Armor' },
                  { id: 'proportions', label: 'Proportions' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCharTab(tab.id)}
                  className={`py-1 text-[11px] rounded transition-colors ${
                    charTab === tab.id
                      ? 'bg-[#232A38] text-white font-medium'
                      : 'text-[#8D97A8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {charTab === 'rig' && (
              <div className="space-y-4">
                {/* Skin Quick Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#C8D0DE]">Active Skin</span>
                    <button
                      type="button"
                      onClick={() => setActiveModal('skin-studio')}
                      className="text-[11px] text-sky-400 hover:underline"
                    >
                      Open Skin Studio
                    </button>
                  </div>
                  <select
                    aria-label="Select Character Skin"
                    value={selectedChar.skinId}
                    onChange={(e) =>
                      applySkinToCharacter(selectedChar.id, e.target.value)
                    }
                    className="w-full bg-[#111318] border border-[#272D3A] rounded px-2 py-1.5 text-xs text-[#E8ECF2] outline-none"
                  >
                    {skins.map((sk) => (
                      <option key={sk.id} value={sk.id}>
                        {sk.name} ({sk.variant})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Outer Skin Layer Toggles */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[#C8D0DE]">
                    Outer Skin Layers
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['hat', 'Head Hat'],
                        ['jacket', 'Body Jacket'],
                        ['rightSleeve', 'Right Sleeve'],
                        ['leftSleeve', 'Left Sleeve'],
                        ['rightPants', 'Right Pants'],
                        ['leftPants', 'Left Pants'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 px-2 py-1 bg-[#1B1F29] border border-[#262C38] rounded text-[11px] text-[#C8D0DE] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedChar.layers[key]}
                          onChange={(e) =>
                            updateCharacterLayers(selectedChar.id, {
                              [key]: e.target.checked,
                            })
                          }
                          className="accent-emerald-500"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Character Transform & Quick Creator Actions */}
                <div className="space-y-2.5 pt-2 border-t border-[#242A36]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#C8D0DE]">
                      World Transform
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-2 gap-1"
                    data-testid="char-quick-actions"
                  >
                    <button
                      type="button"
                      data-testid="char-face-camera-btn"
                      onClick={() => {
                        const cam = viewportBridge?.getCameraSnapshot();
                        if (!cam) return;
                        const yaw = computeYawFacingTarget(selectedChar.position, cam.position);
                        updateCharacter(selectedChar.id, {
                          rotation: [selectedChar.rotation[0], yaw, selectedChar.rotation[2]],
                        });
                        notify(`Turned ${selectedChar.name} to face camera (${yaw.toFixed(0)}°)`, 'success');
                      }}
                      title="Rotate character to face the current 3D camera"
                      className="flex items-center justify-center gap-1 py-1 text-[11px] bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/45 text-sky-200 rounded"
                    >
                      <Eye className="w-3 h-3" />
                      Face Cam
                    </button>
                    <button
                      type="button"
                      data-testid="char-ground-btn"
                      onClick={() => {
                        updateCharacter(selectedChar.id, {
                          position: [selectedChar.position[0], 0, selectedChar.position[2]],
                        });
                        notify(`Snapped ${selectedChar.name} to ground (Y = 0)`, 'info');
                      }}
                      title="Snap character feet to ground (Y = 0)"
                      className="flex items-center justify-center gap-1 py-1 text-[11px] bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2B313E] text-emerald-300 rounded"
                    >
                      <ArrowDownToLine className="w-3 h-3" />
                      Ground
                    </button>
                    <button
                      type="button"
                      data-testid="char-duplicate-btn"
                      onClick={() => duplicateCharacter(selectedChar.id)}
                      title="Duplicate character with skin, pose & armor (Ctrl+D)"
                      className="flex items-center justify-center gap-1 py-1 text-[11px] bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2B313E] text-[#D8DEE9] rounded"
                    >
                      <Copy className="w-3 h-3" />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      data-testid="char-reset-transform-btn"
                      onClick={() => {
                        updateCharacter(selectedChar.id, {
                          position: [0, 0, 0],
                          rotation: [0, 0, 0],
                          scale: [1, 1, 1],
                        });
                        notify(`Reset ${selectedChar.name} position & rotation`, 'info');
                      }}
                      title="Reset position, rotation, and scale"
                      className="flex items-center justify-center gap-1 py-1 text-[11px] bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2B313E] text-[#9AA4B5] hover:text-white rounded"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset Pos
                    </button>
                  </div>
                  <Vec3Input
                    label="Position"
                    value={selectedChar.position}
                    step={0.1}
                    unit="blocks"
                    onChange={(v) =>
                      updateCharacter(selectedChar.id, { position: v })
                    }
                  />
                  <Vec3Input
                    label="Rotation"
                    value={selectedChar.rotation}
                    step={5}
                    unit="deg"
                    onChange={(v) =>
                      updateCharacter(selectedChar.id, { rotation: v })
                    }
                  />
                  <Vec3Input
                    label="Scale"
                    value={selectedChar.scale}
                    step={0.05}
                    onChange={(v) =>
                      updateCharacter(selectedChar.id, { scale: v })
                    }
                  />
                </div>

                {/* Articulated Elbow & Knee Joint Bending */}
                <div
                  className="space-y-2 pt-2 border-t border-[#242A36]"
                  data-testid="limb-bend-controls"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-emerald-300">
                      Elbow &amp; Knee Bend
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        updateBone(selectedChar.id, 'rightArm', { bend: 0 });
                        updateBone(selectedChar.id, 'leftArm', { bend: 0 });
                        updateBone(selectedChar.id, 'rightLeg', { bend: 0 });
                        updateBone(selectedChar.id, 'leftLeg', { bend: 0 });
                      }}
                      className="text-[10px] text-[#8D97A8] hover:text-white"
                    >
                      Straighten
                    </button>
                  </div>
                  <div className="space-y-2 p-2 bg-[#1B1F29] border border-[#262C38] rounded">
                    <SliderRow
                      label="Right Elbow"
                      value={selectedChar.bones.rightArm.bend ?? 0}
                      min={0}
                      max={130}
                      step={1}
                      suffix="°"
                      onChange={(v) =>
                        updateBone(selectedChar.id, 'rightArm', { bend: v })
                      }
                    />
                    <SliderRow
                      label="Left Elbow"
                      value={selectedChar.bones.leftArm.bend ?? 0}
                      min={0}
                      max={130}
                      step={1}
                      suffix="°"
                      onChange={(v) =>
                        updateBone(selectedChar.id, 'leftArm', { bend: v })
                      }
                    />
                    <SliderRow
                      label="Right Knee"
                      value={selectedChar.bones.rightLeg.bend ?? 0}
                      min={0}
                      max={130}
                      step={1}
                      suffix="°"
                      onChange={(v) =>
                        updateBone(selectedChar.id, 'rightLeg', { bend: v })
                      }
                    />
                    <SliderRow
                      label="Left Knee"
                      value={selectedChar.bones.leftLeg.bend ?? 0}
                      min={0}
                      max={130}
                      step={1}
                      suffix="°"
                      onChange={(v) =>
                        updateBone(selectedChar.id, 'leftLeg', { bend: v })
                      }
                    />
                  </div>
                </div>

                {/* Pose Utilities */}
                <div className="space-y-2 pt-2 border-t border-[#242A36]">
                  <span className="text-[11px] font-medium text-[#C8D0DE]">
                    Pose Controls
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => mirrorPose(selectedChar.id)}
                      className="flex items-center justify-center gap-1 py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9]"
                    >
                      <FlipHorizontal className="w-3.5 h-3.5" />
                      Mirror Pose
                    </button>
                    <button
                      type="button"
                      onClick={() => resetAllBones(selectedChar.id)}
                      className="flex items-center justify-center gap-1 py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset Pose
                    </button>
                    <button
                      type="button"
                      onClick={() => copyFullPose(selectedChar.id)}
                      className="py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#C8D0DE]"
                    >
                      Copy Pose
                    </button>
                    <button
                      type="button"
                      disabled={!copiedPose}
                      onClick={() => pasteFullPose(selectedChar.id)}
                      className="py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] disabled:opacity-40 border border-[#2B313E] rounded text-[#C8D0DE]"
                    >
                      Paste Pose
                    </button>
                  </div>

                  {/* Save Custom Pose */}
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      value={poseSaveName}
                      onChange={(e) => setPoseSaveName(e.target.value)}
                      placeholder="New pose preset name..."
                      aria-label="Custom Pose Name"
                      className="flex-1 bg-[#111318] border border-[#272D3A] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!poseSaveName.trim()) return;
                        saveCustomPose(selectedChar.id, poseSaveName);
                        setPoseSaveName('');
                      }}
                      className="px-2.5 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white rounded flex items-center gap-1"
                    >
                      <Save className="w-3 h-3" />
                      Save
                    </button>
                  </div>
                </div>
              </div>
            )}

            {charTab === 'armor' && (
              <div className="space-y-3">
                {/* Quick Full Armor Set */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[#C8D0DE]">
                    Quick Equip Full Set
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {ARMOR_MATERIALS.map((mat) => (
                      <button
                        key={mat.id}
                        type="button"
                        data-testid={`equip-armor-${mat.id}`}
                        onClick={() => equipFullArmorSet(selectedChar.id, mat.id)}
                        className="px-2 py-1 text-[11px] bg-[#1B1F29] hover:bg-[#252C3A] border border-[#272D3A] rounded text-[#D8DEE9] whitespace-nowrap"
                      >
                        {mat.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      data-testid="enchant-all-armor-btn"
                      onClick={() => enchantAllArmor(selectedChar.id, true)}
                      className="flex items-center justify-center gap-1 py-1 text-[11px] font-medium bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/60 text-purple-200 rounded"
                    >
                      <Sparkles className="w-3 h-3" />
                      Enchant All
                    </button>
                    <button
                      type="button"
                      data-testid="disenchant-all-armor-btn"
                      onClick={() => enchantAllArmor(selectedChar.id, false)}
                      className="flex items-center justify-center gap-1 py-1 text-[11px] bg-[#1B1F29] hover:bg-[#252C3A] border border-[#2B313E] text-[#A0A8B8] hover:text-white rounded"
                    >
                      Disenchant All
                    </button>
                  </div>
                  <SliderRow
                    label="Armor Glint Speed"
                    value={selectedChar.equipment.chestplate.glintSpeed ?? 1.0}
                    min={0.2}
                    max={3.0}
                    step={0.1}
                    suffix="x"
                    onChange={(v) => setArmorGlintSpeedAll(selectedChar.id, v)}
                  />
                </div>

                {/* Official Minecraft 1.21.4 Armor Trims (Smithing Table Patterns + Colors) */}
                <div
                  className="p-2 bg-[#1B1F29] border border-[#262C38] rounded space-y-2"
                  data-testid="official-armor-trims-panel"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-amber-300">
                      Official Armor Trims
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setArmorTrimAll(
                          selectedChar.id,
                          'none',
                          selectedChar.equipment.chestplate.trimMaterial ?? 'gold'
                        )
                      }
                      className="text-[10px] text-[#8D97A8] hover:text-white"
                    >
                      Clear All
                    </button>
                  </div>

                  {/* Step 1: Trim Pattern (All 18 Official Mojang Smithing Templates) */}
                  <div className="space-y-1">
                    <span className="text-[10px] text-[#8D97A8]">1. Trim Pattern (Full Set)</span>
                    <select
                      aria-label="Armor Trim Pattern"
                      data-testid="armor-trim-pattern-select"
                      value={selectedChar.equipment.chestplate.trimPattern ?? 'none'}
                      onChange={(e) =>
                        setArmorTrimAll(
                          selectedChar.id,
                          e.target.value as ArmorTrimPattern,
                          selectedChar.equipment.chestplate.trimMaterial ?? 'gold'
                        )
                      }
                      className="w-full bg-[#111318] border border-[#272D3A] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none"
                    >
                      {ARMOR_TRIM_PATTERNS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>

                    <div className="grid grid-cols-3 gap-1 max-h-36 overflow-y-auto pr-0.5 pt-0.5">
                      {ARMOR_TRIM_PATTERNS.filter((p) => p.id !== 'none').map((pat) => {
                        const activePat =
                          (selectedChar.equipment.chestplate.trimPattern ?? 'none') === pat.id;
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            data-testid={`armor-trim-pat-${pat.id}`}
                            onClick={() =>
                              setArmorTrimAll(
                                selectedChar.id,
                                pat.id,
                                selectedChar.equipment.chestplate.trimMaterial ?? 'gold'
                              )
                            }
                            className={`flex items-center gap-1 px-1.5 py-1 text-[10px] rounded border transition-colors ${
                              activePat
                                ? 'bg-amber-600/25 border-amber-500 text-amber-200 font-medium'
                                : 'bg-[#111318] border-[#272D3A] text-[#C8D0DE] hover:text-white'
                            }`}
                          >
                            {pat.iconUrl && (
                              <img
                                src={pat.iconUrl}
                                alt=""
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            )}
                            <span className="truncate">{pat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Trim Material Color (All 11 Official Mojang Color Palettes) */}
                  <div className="space-y-1 pt-0.5">
                    <span className="text-[10px] text-[#8D97A8]">2. Trim Color (Material)</span>
                    <div className="grid grid-cols-2 gap-1">
                      {ARMOR_TRIM_MATERIALS.map((tm) => {
                        const activeMat =
                          (selectedChar.equipment.chestplate.trimMaterial ?? 'gold') === tm.id;
                        const currentPat =
                          selectedChar.equipment.chestplate.trimPattern &&
                          selectedChar.equipment.chestplate.trimPattern !== 'none'
                            ? selectedChar.equipment.chestplate.trimPattern
                            : 'silence';
                        return (
                          <button
                            key={tm.id}
                            type="button"
                            data-testid={`armor-trim-mat-${tm.id}`}
                            onClick={() =>
                              setArmorTrimAll(selectedChar.id, currentPat, tm.id as ArmorTrimMaterial)
                            }
                            className={`flex items-center gap-1.5 px-1.5 py-1 text-[11px] rounded border transition-colors ${
                              activeMat
                                ? 'bg-amber-600/20 border-amber-500 text-amber-200 font-medium'
                                : 'bg-[#111318] border-[#272D3A] text-[#C8D0DE] hover:text-white'
                            }`}
                          >
                            <img
                              src={tm.iconUrl}
                              alt=""
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ imageRendering: 'pixelated' }}
                            />
                            <span
                              className="w-2 h-2 rounded-full shrink-0 border border-black/40"
                              style={{ backgroundColor: tm.main }}
                            />
                            <span className="truncate">{tm.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Custom Armor & Resource Pack Importer (Add Extra Armor / Packs) */}
                <div className="p-2 bg-[#161B26] border border-sky-500/35 rounded space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-sky-300 flex items-center gap-1">
                      <PackagePlus className="w-3.5 h-3.5" />
                      Custom Armor &amp; Packs
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveModal('importer')}
                      className="text-[10px] text-sky-400 hover:underline"
                    >
                      Manage ({resourcePacks.length})
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="armor-add-resource-pack-btn"
                    disabled={importingArmorPack}
                    onClick={() => armorPackFileRef.current?.click()}
                    className="w-full py-1.5 px-2 text-[11px] font-medium bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/50 text-sky-200 rounded flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3 h-3" />
                    {importingArmorPack
                      ? 'Loading Resource Pack...'
                      : '+ Add Resource Pack (.zip / .jar)'}
                  </button>
                  <input
                    ref={armorPackFileRef}
                    type="file"
                    accept=".zip,.jar"
                    onChange={handleImportArmorPackFile}
                    className="hidden"
                  />
                  <input
                    ref={customArmorPngRef}
                    type="file"
                    accept="image/png"
                    onChange={(e) => handleCustomArmorPngUpload(selectedChar.id, e)}
                    className="hidden"
                  />
                </div>

                {/* Wearable Mob Heads & Blocks on Head */}
                <div
                  data-testid="character-headwear-picker"
                  className="p-2 bg-[#1B1F29] border border-[#262C38] rounded space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#E2E8F0] flex items-center gap-1.5">
                      <Skull className="w-3.5 h-3.5 text-purple-400" />
                      Headwear / Block on Head
                    </span>
                    {(() => {
                      const activeHead = attachments.find(
                        (a) => a.characterId === selectedChar.id && a.location === 'head'
                      );
                      return activeHead ? (
                        <button
                          type="button"
                          onClick={() => equipHeadwear(selectedChar.id, null)}
                          className="text-[10px] text-rose-400 hover:text-rose-300"
                        >
                          Remove
                        </button>
                      ) : null;
                    })()}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        ['dragon_head', 'Dragon Head'],
                        ['carved_pumpkin', 'Carved Pumpkin'],
                        ['jack_o_lantern', "Jack o'Lantern"],
                        ['creeper_head', 'Creeper Head'],
                        ['skeleton_skull', 'Skeleton Skull'],
                        ['wither_skeleton_skull', 'Wither Skull'],
                        ['zombie_head', 'Zombie Head'],
                        ['piglin_head', 'Piglin Head'],
                        ['glass', 'Glass Block'],
                        ['tnt', 'TNT Block'],
                      ] as const
                    ).map(([headId, label]) => {
                      const isActive = attachments.some(
                        (a) =>
                          a.characterId === selectedChar.id &&
                          a.location === 'head' &&
                          a.assetId === headId
                      );
                      return (
                        <button
                          key={headId}
                          type="button"
                          data-testid={`equip-headwear-${headId}`}
                          onClick={() =>
                            equipHeadwear(selectedChar.id, isActive ? null : headId)
                          }
                          className={`px-1.5 py-1 text-[10px] rounded border text-left truncate transition-colors ${
                            isActive
                              ? 'bg-purple-600/30 border-purple-500 text-purple-200 font-medium'
                              : 'bg-[#12151C] border-[#262C38] text-[#9AA4B5] hover:text-white hover:bg-[#232A38]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Individual Armor Slots */}
                {(
                  [
                    ['helmet', 'Helmet'],
                    ['chestplate', 'Chestplate'],
                    ['leggings', 'Leggings'],
                    ['boots', 'Boots'],
                  ] as Array<[ArmorSlotName, string]>
                ).map(([slot, label]) => {
                  const piece = selectedChar.equipment[slot];
                  return (
                    <div
                      key={slot}
                      className="p-2 bg-[#1B1F29] border border-[#262C38] rounded space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#E2E8F0] flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-sky-400" />
                          {label}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCustomArmorUploadSlot(slot);
                              customArmorPngRef.current?.click();
                            }}
                            title={`Upload custom 64×32 PNG texture for ${label}`}
                            className="px-1.5 py-0.5 text-[10px] bg-[#131720] hover:bg-[#232A38] border border-[#2A313F] text-sky-300 rounded"
                          >
                            PNG
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateArmorSlot(selectedChar.id, slot, {
                                enchanted: !piece.enchanted,
                              })
                            }
                            disabled={piece.material === 'none'}
                            aria-label={
                              piece.enchanted ? `Disenchant ${label}` : `Enchant ${label}`
                            }
                            className={`flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border transition-colors disabled:opacity-35 ${
                              piece.enchanted
                                ? 'bg-purple-600/30 border-purple-500 text-purple-200 font-medium'
                                : 'bg-[#131720] border-[#2A313F] text-[#9AA4B5] hover:text-white'
                            }`}
                          >
                            <Sparkles className="w-3 h-3" />
                            {piece.enchanted ? 'Disenchant' : 'Enchant'}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`${label} Material`}
                          value={piece.material}
                          onChange={(e) =>
                            updateArmorSlot(selectedChar.id, slot, {
                              material: e.target.value as ArmorMaterial,
                            })
                          }
                          className="flex-1 bg-[#111318] border border-[#272D3A] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none"
                        >
                          {ARMOR_MATERIALS.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                        {piece.material === 'leather' && (
                          <input
                            type="color"
                            value={piece.leatherColor}
                            onChange={(e) =>
                              updateArmorSlot(selectedChar.id, slot, {
                                leatherColor: e.target.value,
                              })
                            }
                            aria-label={`${label} Leather Color`}
                            className="w-7 h-7 bg-transparent border border-[#272D3A] rounded cursor-pointer"
                          />
                        )}
                      </div>

                      {/* Per-Piece Custom Official Trim Pattern & Trim Color */}
                      {piece.material !== 'none' && (
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <select
                            aria-label={`${label} Trim Pattern`}
                            data-testid={`${slot}-trim-pattern`}
                            value={piece.trimPattern ?? 'none'}
                            onChange={(e) =>
                              updateArmorSlot(selectedChar.id, slot, {
                                trimPattern: e.target.value as ArmorTrimPattern,
                                trimMaterial: piece.trimMaterial ?? 'gold',
                              })
                            }
                            className="bg-[#111318] border border-[#272D3A] rounded px-1.5 py-1 text-[11px] text-[#D8DEE9] outline-none"
                          >
                            {ARMOR_TRIM_PATTERNS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.id === 'none' ? 'Trim: None' : `Trim: ${p.label}`}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`${label} Trim Color`}
                            data-testid={`${slot}-trim-color`}
                            disabled={(piece.trimPattern ?? 'none') === 'none'}
                            value={piece.trimMaterial ?? 'gold'}
                            onChange={(e) =>
                              updateArmorSlot(selectedChar.id, slot, {
                                trimMaterial: e.target.value as ArmorTrimMaterial,
                              })
                            }
                            className="bg-[#111318] border border-[#272D3A] disabled:opacity-40 rounded px-1.5 py-1 text-[11px] text-[#D8DEE9] outline-none"
                          >
                            {ARMOR_TRIM_MATERIALS.map((tm) => (
                              <option key={tm.id} value={tm.id}>
                                Color: {tm.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {piece.customTextureDataUrl && (
                        <div className="flex items-center justify-between text-[10px] text-emerald-300">
                          <span>Custom PNG Active</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateArmorSlot(selectedChar.id, slot, {
                                customTextureDataUrl: undefined,
                              })
                            }
                            className="text-rose-300 hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Elytra & Cape */}
                <div className="p-2 bg-[#1B1F29] border border-[#262C38] rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs text-[#E2E8F0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedChar.equipment.elytra.equipped}
                        onChange={(e) =>
                          updateElytra(selectedChar.id, {
                            equipped: e.target.checked,
                          })
                        }
                        className="accent-emerald-500"
                      />
                      Equip Elytra Wings
                    </label>
                    {selectedChar.equipment.elytra.equipped && (
                      <button
                        type="button"
                        onClick={() =>
                          updateElytra(selectedChar.id, {
                            enchanted: !selectedChar.equipment.elytra.enchanted,
                          })
                        }
                        className={`px-2 py-0.5 text-[11px] rounded border ${
                          selectedChar.equipment.elytra.enchanted
                            ? 'bg-purple-600/30 border-purple-500 text-purple-200'
                            : 'bg-[#131720] border-[#2A313F] text-[#9AA4B5]'
                        }`}
                      >
                        Glint
                      </button>
                    )}
                  </div>
                  {selectedChar.equipment.elytra.equipped && (
                    <SliderRow
                      label="Wing Spread"
                      value={selectedChar.equipment.elytra.spread}
                      min={0}
                      max={1}
                      step={0.05}
                      onChange={(v) => updateElytra(selectedChar.id, { spread: v })}
                    />
                  )}
                </div>

                <div className="p-2 bg-[#1B1F29] border border-[#262C38] rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs text-[#E2E8F0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedChar.equipment.cape.equipped}
                        onChange={(e) =>
                          updateCape(selectedChar.id, {
                            equipped: e.target.checked,
                          })
                        }
                        className="accent-emerald-500"
                      />
                      Equip Cape
                    </label>
                    {selectedChar.equipment.cape.equipped && (
                      <input
                        type="color"
                        value={selectedChar.equipment.cape.color}
                        onChange={(e) =>
                          updateCape(selectedChar.id, { color: e.target.value })
                        }
                        aria-label="Cape Color"
                        className="w-6 h-6 bg-transparent border border-[#272D3A] rounded cursor-pointer"
                      />
                    )}
                  </div>
                  {selectedChar.equipment.cape.equipped && (
                    <SliderRow
                      label="Cape Flow Angle"
                      value={selectedChar.equipment.cape.angle}
                      min={0}
                      max={75}
                      step={1}
                      suffix="°"
                      onChange={(v) => updateCape(selectedChar.id, { angle: v })}
                    />
                  )}
                </div>
              </div>
            )}

            {charTab === 'proportions' && (
              <div className="space-y-3">
                <SliderRow
                  label="Head Size"
                  value={selectedChar.proportions.headSize}
                  min={0.6}
                  max={1.8}
                  step={0.05}
                  suffix="x"
                  onChange={(v) =>
                    updateCharacterProportions(selectedChar.id, { headSize: v })
                  }
                />
                <SliderRow
                  label="Body Height"
                  value={selectedChar.proportions.bodySize}
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  suffix="x"
                  onChange={(v) =>
                    updateCharacterProportions(selectedChar.id, { bodySize: v })
                  }
                />
                <SliderRow
                  label="Body Width"
                  value={selectedChar.proportions.bodyWidth}
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  suffix="x"
                  onChange={(v) =>
                    updateCharacterProportions(selectedChar.id, { bodyWidth: v })
                  }
                />
                <SliderRow
                  label="Arm Length"
                  value={selectedChar.proportions.armLength}
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  suffix="x"
                  onChange={(v) =>
                    updateCharacterProportions(selectedChar.id, { armLength: v })
                  }
                />
                <SliderRow
                  label="Arm Width"
                  value={selectedChar.proportions.armWidth}
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  suffix="x"
                  onChange={(v) =>
                    updateCharacterProportions(selectedChar.id, { armWidth: v })
                  }
                />
                <SliderRow
                  label="Leg Length"
                  value={selectedChar.proportions.legLength}
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  suffix="x"
                  onChange={(v) =>
                    updateCharacterProportions(selectedChar.id, { legLength: v })
                  }
                />
                <SliderRow
                  label="Overall Character Scale"
                  value={selectedChar.proportions.overallScale}
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  suffix="x"
                  onChange={(v) =>
                    updateCharacterProportions(selectedChar.id, {
                      overallScale: v,
                    })
                  }
                />
                <button
                  type="button"
                  onClick={() => resetCharacterProportions(selectedChar.id)}
                  className="w-full py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9] flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Original Proportions
                </button>
              </div>
            )}
          </>
        )}

        {/* ================= BONE INSPECTOR ================= */}
        {selection?.type === 'bone' && selectedChar && selectedBoneName && (() => {
          const bone = selectedChar.bones[selectedBoneName];
          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-[#F1F5F9]">
                    {BONE_LABELS[selectedBoneName]}
                  </div>
                  <div className="text-[11px] text-[#7D8798]">
                    Parent: {selectedChar.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateBone(selectedChar.id, selectedBoneName, {
                      locked: !bone.locked,
                    })
                  }
                  aria-label="Toggle Bone Lock"
                  className={`p-1.5 rounded border ${
                    bone.locked
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                      : 'bg-[#1B1F29] border-[#272D3A] text-[#9AA4B5]'
                  }`}
                >
                  {bone.locked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Quick Interactive Sliders for Bone Rotation */}
              <div className="space-y-2.5 p-2.5 bg-[#1B1F29] border border-[#262C38] rounded">
                <SliderRow
                  label="Pitch (Rotate X)"
                  value={bone.rotation[0]}
                  min={-180}
                  max={180}
                  step={1}
                  suffix="°"
                  onChange={(v) =>
                    updateBone(selectedChar.id, selectedBoneName, {
                      rotation: [v, bone.rotation[1], bone.rotation[2]],
                    })
                  }
                />
                <SliderRow
                  label="Yaw (Rotate Y)"
                  value={bone.rotation[1]}
                  min={-180}
                  max={180}
                  step={1}
                  suffix="°"
                  onChange={(v) =>
                    updateBone(selectedChar.id, selectedBoneName, {
                      rotation: [bone.rotation[0], v, bone.rotation[2]],
                    })
                  }
                />
                <SliderRow
                  label="Roll (Rotate Z)"
                  value={bone.rotation[2]}
                  min={-180}
                  max={180}
                  step={1}
                  suffix="°"
                  onChange={(v) =>
                    updateBone(selectedChar.id, selectedBoneName, {
                      rotation: [bone.rotation[0], bone.rotation[1], v],
                    })
                  }
                />
                {(selectedBoneName === 'rightArm' ||
                  selectedBoneName === 'leftArm' ||
                  selectedBoneName === 'rightLeg' ||
                  selectedBoneName === 'leftLeg') && (
                  <div className="pt-2 mt-1 border-t border-[#2A3142]">
                    <SliderRow
                      label={
                        selectedBoneName === 'rightArm' || selectedBoneName === 'leftArm'
                          ? 'Elbow Bend (Middle Joint)'
                          : 'Knee Bend (Middle Joint)'
                      }
                      value={bone.bend ?? 0}
                      min={0}
                      max={130}
                      step={1}
                      suffix="°"
                      onChange={(v) =>
                        updateBone(selectedChar.id, selectedBoneName, { bend: v })
                      }
                    />
                  </div>
                )}
              </div>

              <Vec3Input
                label="Rotation"
                value={bone.rotation}
                step={1}
                unit="deg"
                onChange={(v) =>
                  updateBone(selectedChar.id, selectedBoneName, { rotation: v })
                }
              />
              <Vec3Input
                label="Position Offset"
                value={bone.position}
                step={0.25}
                unit="px"
                onChange={(v) =>
                  updateBone(selectedChar.id, selectedBoneName, { position: v })
                }
              />
              <Vec3Input
                label="Pivot Offset"
                value={bone.pivotOffset}
                step={0.25}
                unit="px"
                onChange={(v) =>
                  updateBone(selectedChar.id, selectedBoneName, {
                    pivotOffset: v,
                  })
                }
              />
              <Vec3Input
                label="Scale"
                value={bone.scale}
                step={0.05}
                onChange={(v) =>
                  updateBone(selectedChar.id, selectedBoneName, { scale: v })
                }
              />

              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#242A36]">
                <button
                  type="button"
                  onClick={() => copyBoneRotation(selectedChar.id, selectedBoneName)}
                  className="py-1.5 text-[11px] bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9]"
                >
                  Copy Rot
                </button>
                <button
                  type="button"
                  disabled={!copiedRotation}
                  onClick={() => pasteBoneRotation(selectedChar.id, selectedBoneName)}
                  className="py-1.5 text-[11px] bg-[#1D222D] hover:bg-[#262D3B] disabled:opacity-40 border border-[#2B313E] rounded text-[#D8DEE9]"
                >
                  Paste Rot
                </button>
                <button
                  type="button"
                  onClick={() => resetBone(selectedChar.id, selectedBoneName)}
                  className="py-1.5 text-[11px] bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9]"
                >
                  Reset
                </button>
              </div>
            </div>
          );
        })()}

        {/* ================= ATTACHMENT INSPECTOR ================= */}
        {selection?.type === 'attachment' && selectedAttachment && (() => {
          const def = getCatalogAssetById(selectedAttachment.assetId);
          return (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9AA4B5]">Attached Object</span>
                  <input
                    type="text"
                    value={selectedAttachment.name}
                    onChange={(e) =>
                      updateAttachment(selectedAttachment.id, {
                        name: e.target.value,
                      })
                    }
                    className="w-full bg-[#111318] border border-[#272D3A] rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none"
                  />
                </label>

                {/* Quick Model / Weapon Switcher */}
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9AA4B5]">Switch Item / Block</span>
                  <select
                    aria-label="Switch Attached Item"
                    value={selectedAttachment.assetId}
                    onChange={(e) => {
                      const nextDef = getCatalogAssetById(e.target.value);
                      if (!nextDef) return;
                      updateAttachment(
                        selectedAttachment.id,
                        {
                          assetId: nextDef.id,
                          name: nextDef.name,
                          category: nextDef.category,
                        },
                        true
                      );
                    }}
                    className="w-full bg-[#111318] border border-[#272D3A] rounded px-2 py-1.5 text-xs text-[#E8ECF2] outline-none"
                  >
                    {ASSET_CATALOG.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.subCategory})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#9AA4B5]">Attachment Bone</span>
                    {(selectedAttachment.location === 'rightHand' ||
                      selectedAttachment.location === 'leftHand') && (
                      <button
                        type="button"
                        data-testid="attachment-swap-hand-btn"
                        onClick={() => mirrorAttachmentLocation(selectedAttachment.id)}
                        title="Swap between Left Hand and Right Hand"
                        className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/45 text-sky-200 rounded"
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5" />
                        Swap L ↔ R
                      </button>
                    )}
                  </div>
                  <select
                    aria-label="Attachment Location"
                    value={selectedAttachment.location}
                    onChange={(e) =>
                      updateAttachment(
                        selectedAttachment.id,
                        { location: e.target.value as AttachmentLocation },
                        true
                      )
                    }
                    className="w-full bg-[#111318] border border-[#272D3A] rounded px-2 py-1.5 text-xs text-[#E8ECF2] outline-none"
                  >
                    {ATTACHMENT_LOCATIONS.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 3D GUN MUZZLE FLASH & SPARKS FX */}
              {(selectedAttachment.category === 'guns' ||
                getCatalogAssetById(selectedAttachment.assetId)?.shapeType === 'gun_3d') && (
                <div className="p-2.5 bg-[#1B1F29] border border-amber-500/35 rounded space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#E8ECF2] flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      Muzzle Flash &amp; Sparks FX
                    </span>
                    <button
                      type="button"
                      data-testid="toggle-gun-muzzle-flash-btn"
                      onClick={() =>
                        updateAttachment(
                          selectedAttachment.id,
                          { muzzleFlash: !selectedAttachment.muzzleFlash },
                          true
                        )
                      }
                      className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                        selectedAttachment.muzzleFlash
                          ? 'bg-amber-600 hover:bg-amber-500 text-white'
                          : 'bg-[#12151C] hover:bg-[#232936] text-[#9AA4B5] border border-[#2B313E]'
                      }`}
                    >
                      {selectedAttachment.muzzleFlash ? 'FX On' : 'FX Off'}
                    </button>
                  </div>
                  <p className="text-[10px] text-[#8D97A8] leading-snug">
                    Toggle 3D voxel muzzle flash and radial flying spark bursts around the barrel.
                  </p>
                </div>
              )}

              {/* ONE-CLICK ENCHANTMENT GLINT PANEL */}
              <div className="p-2.5 bg-[#1B1F29] border border-[#2C243D] rounded space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#E8ECF2] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    Minecraft Enchantment
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateAttachmentEnchantment(selectedAttachment.id, {
                        enabled: !selectedAttachment.enchantment.enabled,
                      })
                    }
                    aria-label="Toggle Enchantment Glint"
                    data-testid="toggle-attachment-enchant-btn"
                    className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                      selectedAttachment.enchantment.enabled
                        ? 'bg-purple-600 hover:bg-purple-500 text-white'
                        : 'bg-[#12151C] hover:bg-[#232936] text-[#9AA4B5] border border-[#2B313E]'
                    }`}
                  >
                    {selectedAttachment.enchantment.enabled ? 'Disenchant' : 'Enchant'}
                  </button>
                </div>

                {selectedAttachment.enchantment.enabled && (
                  <div className="space-y-2 pt-1 border-t border-[#282D3B]">
                    <SliderRow
                      label="Glint Intensity"
                      value={selectedAttachment.enchantment.intensity}
                      min={0.15}
                      max={1.8}
                      step={0.05}
                      onChange={(v) =>
                        updateAttachmentEnchantment(selectedAttachment.id, {
                          intensity: v,
                        })
                      }
                    />
                    <SliderRow
                      label="Scroll Speed"
                      value={selectedAttachment.enchantment.speed}
                      min={0.2}
                      max={2.5}
                      step={0.1}
                      suffix="x"
                      onChange={(v) =>
                        updateAttachmentEnchantment(selectedAttachment.id, {
                          speed: v,
                        })
                      }
                    />
                    <div className="flex items-center justify-between pt-0.5">
                      <label className="flex items-center gap-1.5 text-[11px] text-[#C8D0DE] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedAttachment.enchantment.vanillaStyle}
                          onChange={(e) =>
                            updateAttachmentEnchantment(selectedAttachment.id, {
                              vanillaStyle: e.target.checked,
                            })
                          }
                          className="accent-purple-500"
                        />
                        Vanilla Glint Appearance
                      </label>
                      {!selectedAttachment.enchantment.vanillaStyle && (
                        <input
                          type="color"
                          value={selectedAttachment.enchantment.customColor}
                          onChange={(e) =>
                            updateAttachmentEnchantment(selectedAttachment.id, {
                              customColor: e.target.value,
                            })
                          }
                          aria-label="Custom Glint Color"
                          className="w-6 h-6 bg-transparent border border-[#2B313E] rounded cursor-pointer"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* BLOCK STATE CONTROLS (Slab, Stairs, Log, Door) */}
              {def?.supportsBlockState && (
                <div className="p-2.5 bg-[#1B1F29] border border-[#262C38] rounded space-y-2">
                  <span className="text-xs font-semibold text-sky-300">
                    Block State Geometry
                  </span>

                  {def.supportsBlockState === 'slab' && (
                    <div className="grid grid-cols-3 gap-1">
                      {(['bottom', 'top', 'double'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() =>
                            updateAttachmentBlockState(selectedAttachment.id, {
                              slabType: t,
                            })
                          }
                          className={`py-1 text-[11px] rounded capitalize ${
                            (selectedAttachment.blockState?.slabType ?? 'bottom') === t
                              ? 'bg-sky-600 text-white font-medium'
                              : 'bg-[#12151C] text-[#9AA4B5] hover:text-white'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  )}

                  {def.supportsBlockState === 'log' && (
                    <div className="grid grid-cols-3 gap-1">
                      {(['y', 'x', 'z'] as const).map((axis) => (
                        <button
                          key={axis}
                          type="button"
                          onClick={() =>
                            updateAttachmentBlockState(selectedAttachment.id, {
                              logAxis: axis,
                            })
                          }
                          className={`py-1 text-[11px] rounded uppercase ${
                            (selectedAttachment.blockState?.logAxis ?? 'y') === axis
                              ? 'bg-sky-600 text-white font-medium'
                              : 'bg-[#12151C] text-[#9AA4B5] hover:text-white'
                          }`}
                        >
                          Axis {axis}
                        </button>
                      ))}
                    </div>
                  )}

                  {def.supportsBlockState === 'stairs' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-4 gap-1">
                        {(['north', 'south', 'east', 'west'] as const).map((dir) => (
                          <button
                            key={dir}
                            type="button"
                            onClick={() =>
                              updateAttachmentBlockState(selectedAttachment.id, {
                                stairFacing: dir,
                              })
                            }
                            className={`py-1 text-[10px] rounded capitalize ${
                              (selectedAttachment.blockState?.stairFacing ?? 'north') === dir
                                ? 'bg-sky-600 text-white font-medium'
                                : 'bg-[#12151C] text-[#9AA4B5]'
                            }`}
                          >
                            {dir}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['straight', 'outer_left', 'outer_right'] as const).map((sh) => (
                          <button
                            key={sh}
                            type="button"
                            onClick={() =>
                              updateAttachmentBlockState(selectedAttachment.id, {
                                stairShape: sh,
                              })
                            }
                            className={`py-1 text-[10px] rounded ${
                              (selectedAttachment.blockState?.stairShape ?? 'straight') === sh
                                ? 'bg-sky-600 text-white font-medium'
                                : 'bg-[#12151C] text-[#9AA4B5]'
                            }`}
                          >
                            {sh.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {def.supportsBlockState === 'door' && (
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-xs text-[#E2E8F0] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedAttachment.blockState?.doorOpen)}
                          onChange={(e) =>
                            updateAttachmentBlockState(selectedAttachment.id, {
                              doorOpen: e.target.checked,
                            })
                          }
                          className="accent-sky-500"
                        />
                        Door Open State
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Attachment Transform */}
              <div className="space-y-2.5">
                <Vec3Input
                  label="Grip Position"
                  value={selectedAttachment.position}
                  step={0.02}
                  onChange={(v) =>
                    updateAttachment(selectedAttachment.id, { position: v })
                  }
                />
                <Vec3Input
                  label="Grip Rotation"
                  value={selectedAttachment.rotation}
                  step={5}
                  unit="deg"
                  onChange={(v) =>
                    updateAttachment(selectedAttachment.id, { rotation: v })
                  }
                />
                <Vec3Input
                  label="Scale"
                  value={selectedAttachment.scale}
                  step={0.05}
                  onChange={(v) =>
                    updateAttachment(selectedAttachment.id, { scale: v })
                  }
                />
              </div>

              {/* Grip Actions & Presets */}
              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#242A36]">
                <button
                  type="button"
                  onClick={() => mirrorAttachmentLocation(selectedAttachment.id)}
                  className="py-1.5 text-[11px] bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9]"
                >
                  Mirror Hand
                </button>
                <button
                  type="button"
                  onClick={() => resetAttachmentTransform(selectedAttachment.id)}
                  className="py-1.5 text-[11px] bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9]"
                >
                  Reset Grip
                </button>
                <button
                  type="button"
                  onClick={() => detachObject(selectedAttachment.id)}
                  className="py-1.5 text-[11px] bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 rounded text-rose-200"
                >
                  Detach
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={gripPresetName}
                    onChange={(e) => setGripPresetName(e.target.value)}
                    placeholder="Save grip preset..."
                    aria-label="Grip Preset Name"
                    className="flex-1 bg-[#111318] border border-[#272D3A] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!gripPresetName.trim()) return;
                      saveAttachmentPreset(selectedAttachment.id, gripPresetName);
                      setGripPresetName('');
                    }}
                    className="px-2.5 py-1 text-xs bg-[#232A38] hover:bg-[#2D3648] text-white rounded"
                  >
                    Save
                  </button>
                </div>
                {attachmentPresets.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {attachmentPresets.map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() =>
                          applyAttachmentPreset(selectedAttachment.id, pr.id)
                        }
                        className="px-2 py-0.5 text-[11px] bg-[#1B1F29] hover:bg-[#252C3A] border border-[#272D3A] rounded text-[#C8D0DE]"
                      >
                        {pr.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ================= CUSTOM CUBE INSPECTOR ================= */}
        {selection?.type === 'cube' && selectedCube && (
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#9AA4B5]">Cube Name</span>
              <input
                type="text"
                value={selectedCube.name}
                onChange={(e) =>
                  updateCube(selectedCube.id, { name: e.target.value })
                }
                className="w-full bg-[#111318] border border-[#272D3A] rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none"
              />
            </label>

            {customGroups.length > 0 && (
              <label className="block space-y-1">
                <span className="text-[11px] text-[#9AA4B5]">Parent Group</span>
                <select
                  aria-label="Cube Parent Group"
                  value={selectedCube.groupId ?? ''}
                  onChange={(e) =>
                    updateCube(selectedCube.id, {
                      groupId: e.target.value || null,
                    })
                  }
                  className="w-full bg-[#111318] border border-[#272D3A] rounded px-2 py-1.5 text-xs text-[#E8ECF2] outline-none"
                >
                  <option value="">Scene Root</option>
                  {customGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <Vec3Input
              label="Origin (From)"
              value={selectedCube.from}
              step={1}
              unit="px"
              onChange={(v) => updateCube(selectedCube.id, { from: v })}
            />
            <Vec3Input
              label="Dimensions (W / H / D)"
              value={selectedCube.size}
              step={1}
              unit="px"
              onChange={(v) =>
                updateCube(selectedCube.id, {
                  size: [Math.max(0.5, v[0]), Math.max(0.5, v[1]), Math.max(0.5, v[2])],
                })
              }
            />
            <Vec3Input
              label="Rotation"
              value={selectedCube.rotation}
              step={5}
              unit="deg"
              onChange={(v) => updateCube(selectedCube.id, { rotation: v })}
            />
            <Vec3Input
              label="Pivot Point"
              value={selectedCube.pivot}
              step={1}
              unit="px"
              onChange={(v) => updateCube(selectedCube.id, { pivot: v })}
            />

            <div className="flex items-center justify-between pt-2 border-t border-[#242A36]">
              <span className="text-xs text-[#C8D0DE]">Material Color</span>
              <input
                type="color"
                value={selectedCube.color}
                onChange={(e) =>
                  updateCube(selectedCube.id, { color: e.target.value })
                }
                aria-label="Cube Material Color"
                className="w-7 h-7 bg-transparent border border-[#272D3A] rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-[#C8D0DE] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Enchantment Glint
              </span>
              <button
                type="button"
                onClick={() =>
                  updateCube(selectedCube.id, {
                    enchantment: {
                      ...selectedCube.enchantment,
                      enabled: !selectedCube.enchantment.enabled,
                    },
                  })
                }
                className={`px-2.5 py-1 text-[11px] font-medium rounded border ${
                  selectedCube.enchantment.enabled
                    ? 'bg-purple-600 border-purple-500 text-white'
                    : 'bg-[#12151C] border-[#2B313E] text-[#9AA4B5]'
                }`}
              >
                {selectedCube.enchantment.enabled ? 'Disenchant' : 'Enchant'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal('uv-editor')}
              className="w-full py-1.5 text-xs font-medium bg-indigo-600/25 hover:bg-indigo-600/35 border border-indigo-500/50 text-indigo-200 rounded flex items-center justify-center gap-1.5"
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              Open 2D Texture & UV Editor
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => duplicateCube(selectedCube.id)}
                className="py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9] flex items-center justify-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => deleteCube(selectedCube.id)}
                className="py-1.5 text-xs bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 rounded text-rose-200 flex items-center justify-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          </div>
        )}

        {/* ================= IMPORTED 3D MESH INSPECTOR ================= */}
        {selection?.type === 'imported' && selectedImported && (
          <div className="space-y-4">
            <div className="text-sm font-semibold text-[#F1F5F9]">
              {selectedImported.name}
            </div>
            <Vec3Input
              label="Position"
              value={selectedImported.position}
              step={0.1}
              onChange={(v) =>
                updateImportedModel(selectedImported.id, { position: v })
              }
            />
            <Vec3Input
              label="Rotation"
              value={selectedImported.rotation}
              step={5}
              unit="deg"
              onChange={(v) =>
                updateImportedModel(selectedImported.id, { rotation: v })
              }
            />
            <Vec3Input
              label="Scale"
              value={selectedImported.scale}
              step={0.1}
              onChange={(v) =>
                updateImportedModel(selectedImported.id, { scale: v })
              }
            />
          </div>
        )}

        {/* ================= MOB / SIDE CHARACTER INSPECTOR ================= */}
        {(selection?.type === 'mob' || selection?.type === 'mobBone') && selectedMob && (() => {
          const mobDef = getMobCatalogDef(selectedMob.mobType);
          const behaviorCfg = getMobBehaviorConfig(selectedMob.mobType);
          const curProgress = Math.round(selectedMob.stateProgress ?? 0);
          const behaviorEval = evaluateMobBehaviorState(selectedMob.mobType, curProgress, 0);
          const curCombatEffect: MobCombatEffect = selectedMob.combatEffect ?? 'none';
          const curFlex = selectedMob.bodyFlex ?? { forward: 0, twist: 0, sideLean: 0 };
          const equippableAssets = ASSET_CATALOG.filter(
            (a) => a.category === 'weapons' || a.category === 'tools' || a.category === 'items'
          );
          const quickEquipItems = [
            { id: 'diamond_pickaxe', label: 'Pickaxe' },
            { id: 'diamond_sword', label: 'Sword' },
            { id: 'iron_axe', label: 'Axe' },
            { id: 'bow', label: 'Bow' },
            { id: 'torch', label: 'Torch' },
          ];
          const combatEffectButtons: Array<{ id: MobCombatEffect; label: string }> = [
            { id: 'none', label: 'None' },
            { id: 'hurt', label: 'Hurt' },
            { id: 'critical_hit', label: 'Crit Hit' },
            { id: 'death_smoke', label: 'Poof' },
            { id: 'angry', label: 'Angry' },
            { id: 'heart', label: 'Hearts' },
          ];
          const boneShortLabels: Record<BoneName, string> = {
            head: 'Head',
            body: 'Body',
            rightArm: 'R Arm',
            leftArm: 'L Arm',
            rightLeg: 'R Leg',
            leftLeg: 'L Leg',
          };
          const poses: Array<{ id: MobPosePresetId; label: string }> = [
            { id: 'idle', label: 'Idle' },
            { id: 'walk', label: 'Walk' },
            { id: 'attack', label: 'Attack' },
            { id: 'alert', label: 'Alert' },
            { id: 'charge', label: 'Charge' },
            { id: 'special', label: 'Special' },
            { id: 'hurt', label: 'Hurt' },
            { id: 'sit', label: 'Sit' },
          ];
          const activeBoneRot: Vec3 = selectedMobBoneName
            ? selectedMob.boneRotations[selectedMobBoneName] ?? [0, 0, 0]
            : [0, 0, 0];
          const activeBonePos: Vec3 = selectedMobBoneName
            ? selectedMob.bonePositions?.[selectedMobBoneName] ?? [0, 0, 0]
            : [0, 0, 0];
          const activeBoneScale: Vec3 = selectedMobBoneName
            ? selectedMob.boneScales?.[selectedMobBoneName] ?? [1, 1, 1]
            : [1, 1, 1];

          const babyProfile = getOfficialBabyScaleProfile(selectedMob.mobType);
          const effectiveHeight = selectedMob.isBaby
            ? babyProfile.babyHeightBlocks
            : mobDef.heightBlocks;
          const currentUniformScale = Number(selectedMob.scale[0].toFixed(2));
          const sizePresets: Array<{ id: string; label: string; scale: number }> = [
            { id: 'small', label: 'Small', scale: 0.6 },
            { id: 'normal', label: 'Normal', scale: 1.0 },
            { id: 'big', label: 'Big', scale: 1.6 },
            { id: 'giant', label: 'Giant', scale: 2.5 },
          ];

          return (
            <div className="space-y-4" data-testid="mob-inspector-panel">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-lime-300 flex items-center gap-1.5">
                    <Skull className="w-3.5 h-3.5" />
                    {selectedMob.isBaby ? `Baby ${mobDef.name}` : mobDef.name}
                    {selectedMobBoneName && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-200">
                        {BONE_LABELS[selectedMobBoneName]}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-[#8D97A8]">
                    {mobDef.category} · {effectiveHeight}b · {mobDef.maxHealth} HP
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 text-[10px] text-[#9AA4B5] bg-[#12151C] border border-[#232936] rounded px-2 py-1">
                  <div>
                    <span className="text-[#6B7487]">Height: </span>
                    <span className="font-mono-num text-[#E2E8F0]">{effectiveHeight}b</span>
                  </div>
                  <div>
                    <span className="text-[#6B7487]">Width: </span>
                    <span className="font-mono-num text-[#E2E8F0]">
                      {selectedMob.isBaby
                        ? Number((mobDef.widthBlocks * babyProfile.bodyScale).toFixed(2))
                        : mobDef.widthBlocks}
                      b
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B7487]">HP: </span>
                    <span className="font-mono-num text-emerald-300">{mobDef.maxHealth}</span>
                  </div>
                </div>
                <input
                  type="text"
                  value={selectedMob.name}
                  onChange={(e) => updateMob(selectedMob.id, { name: e.target.value })}
                  aria-label="Mob Name"
                  className="w-full bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none"
                />

                {/* Age (Adult / Baby) & Size Presets (Small / Normal / Big / Giant) */}
                <div
                  className="p-2 bg-[#141821] border border-[#262C39] rounded space-y-2"
                  data-testid="mob-age-size-controls"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-medium text-[#9AA4B5] uppercase tracking-wider">
                      Age Variant
                    </span>
                    <span className="text-[9px] text-[#7D8798]">
                      {babyProfile.canBeBaby ? 'Official Baby Proportions' : 'Custom Mini Scale'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-testid="mob-age-adult"
                      onClick={() => {
                        const nextName = selectedMob.name.startsWith('Baby ')
                          ? selectedMob.name.slice(5)
                          : selectedMob.name;
                        updateMob(selectedMob.id, { isBaby: false, name: nextName }, true);
                      }}
                      className={`py-1 text-[11px] rounded border transition-colors ${
                        !selectedMob.isBaby
                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200 font-medium'
                          : 'bg-[#10131A] border-[#262C39] text-[#8D97A8] hover:text-white'
                      }`}
                    >
                      Adult ({mobDef.heightBlocks}b)
                    </button>
                    <button
                      type="button"
                      data-testid="mob-age-baby"
                      onClick={() => {
                        const nextName =
                          selectedMob.name === mobDef.name ||
                          selectedMob.name.startsWith(`${mobDef.name} `)
                            ? `Baby ${selectedMob.name}`
                            : selectedMob.name;
                        updateMob(selectedMob.id, { isBaby: true, name: nextName }, true);
                      }}
                      className={`py-1 text-[11px] rounded border transition-colors ${
                        selectedMob.isBaby
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-medium'
                          : 'bg-[#10131A] border-[#262C39] text-[#8D97A8] hover:text-white'
                      }`}
                    >
                      Baby ({babyProfile.babyHeightBlocks}b)
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[10px] font-medium text-[#9AA4B5] uppercase tracking-wider">
                      Size Preset
                    </span>
                    <span className="text-[9px] font-mono-num text-[#7D8798]">
                      {currentUniformScale}×
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {sizePresets.map((preset) => {
                      const active = Math.abs(currentUniformScale - preset.scale) < 0.06;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`mob-size-${preset.id}`}
                          onClick={() =>
                            updateMob(
                              selectedMob.id,
                              { scale: [preset.scale, preset.scale, preset.scale] },
                              true
                            )
                          }
                          className={`py-1 text-[10px] rounded border transition-colors ${
                            active
                              ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-medium'
                              : 'bg-[#10131A] border-[#262C39] text-[#8D97A8] hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Official Mob-Specific Behavior & State Scrubber — ONLY for mobs with a genuine Minecraft transformation/action */}
              {behaviorCfg && (
                <div
                  className="p-2.5 bg-[#191E28] border border-[#2B3344] rounded space-y-2"
                  data-testid="mob-behavior-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" style={{ color: behaviorCfg.accentHex }} />
                      {behaviorCfg.label}
                    </span>
                    <span
                      className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#11151E] border border-[#272F40] text-[#E2E8F0]"
                      data-testid="mob-state-stage-badge"
                    >
                      {behaviorEval.stageLabel} ({curProgress}%)
                    </span>
                  </div>
                  <p className="text-[10px] text-[#8D97A8] leading-snug">
                    {behaviorCfg.shortHint}
                  </p>

                  <div className="space-y-1">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={curProgress}
                      data-testid="mob-state-progress-slider"
                      aria-label={`${mobDef.name} ${behaviorCfg.label}`}
                      onChange={(e) =>
                        updateMob(selectedMob.id, {
                          stateProgress: Number(e.target.value),
                        })
                      }
                      className="w-full h-1.5 bg-[#10141C] rounded-lg appearance-none cursor-pointer accent-emerald-500"
                    />
                    <div className="flex justify-between text-[9px] font-mono-num text-[#6B7487]">
                      <span>0%</span>
                      <span>35%</span>
                      <span>70%</span>
                      <span>100%</span>
                    </div>
                  </div>

                  {/* 4 Quick Official Stage Buttons */}
                  <div className="grid grid-cols-2 gap-1">
                    {behaviorCfg.stageLabels.map((lbl, idx) => {
                      const targetPct = behaviorCfg.stagePercents[idx];
                      const isNear = Math.abs(curProgress - targetPct) <= 12;
                      return (
                        <button
                          key={lbl}
                          type="button"
                          data-testid={`mob-state-stage-${idx}`}
                          onClick={() =>
                            updateMob(selectedMob.id, { stateProgress: targetPct }, true)
                          }
                          className={`py-1 px-1.5 text-[10px] rounded border transition-colors truncate ${
                            isNear
                              ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200 font-medium'
                              : 'bg-[#121620] border-[#262D3B] text-[#9AA4B5] hover:text-white'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Motion / Tremble / Pulse Toggle */}
                  <button
                    type="button"
                    data-testid="mob-animate-state-btn"
                    onClick={() =>
                      updateMob(
                        selectedMob.id,
                        {
                          animateState: !selectedMob.animateState,
                          stateProgress:
                            !selectedMob.animateState && curProgress < 40 ? 80 : curProgress,
                        },
                        true
                      )
                    }
                    className={`w-full py-1.5 text-[11px] font-medium rounded border flex items-center justify-center gap-1.5 transition-colors ${
                      selectedMob.animateState
                        ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                        : 'bg-[#121620] border-[#272F40] text-[#CBD5E1] hover:bg-[#1E2432]'
                    }`}
                  >
                    {selectedMob.animateState ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        Stop Live Motion
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        Play Live Motion
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Official Minecraft Hit, Hurt & Status 2D Sprite Effects */}
              <div
                className="p-2.5 bg-[#191E28] border border-[#2B3344] rounded space-y-2"
                data-testid="mob-combat-effect-strip"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-rose-400" />
                    Official Hit & Status FX
                  </span>
                  <span className="text-[9px] text-[#7F8B9F]">2D Mojang Sprites</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {combatEffectButtons.map((fx) => {
                    const active = curCombatEffect === fx.id;
                    return (
                      <button
                        key={fx.id}
                        type="button"
                        data-testid={`mob-combat-fx-${fx.id}`}
                        onClick={() =>
                          updateMob(selectedMob.id, { combatEffect: fx.id }, true)
                        }
                        className={`py-1 px-1.5 text-[10px] rounded border transition-colors ${
                          active
                            ? fx.id === 'hurt'
                              ? 'bg-rose-600/30 border-rose-500 text-rose-200 font-medium'
                              : 'bg-emerald-600/25 border-emerald-500 text-emerald-200 font-medium'
                            : 'bg-[#121620] border-[#262D3B] text-[#9AA4B5] hover:text-white'
                        }`}
                      >
                        {fx.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Flexible Limb, Joint & Body Posing (Click any part in 3D or select below) */}
              <div
                className="p-2.5 bg-[#1B1F29] border border-[#262C38] rounded space-y-2.5"
                data-testid="mob-flexible-pose-card"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#E2E8F0]">
                    Flexible Part & Body Pose
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Mirror Left/Right Mob Pose"
                      data-testid="mob-mirror-pose-btn"
                      onClick={() => mirrorMobPose(selectedMob.id)}
                      className="px-1.5 py-0.5 text-[10px] rounded bg-[#121620] hover:bg-[#232A38] border border-[#2B3344] text-[#CBD5E1] flex items-center gap-1"
                    >
                      <FlipHorizontal className="w-3 h-3" />
                      Mirror
                    </button>
                    <button
                      type="button"
                      title="Reset All Mob Parts"
                      data-testid="mob-reset-all-bones-btn"
                      onClick={() => resetAllMobBones(selectedMob.id)}
                      className="px-1.5 py-0.5 text-[10px] rounded bg-[#121620] hover:bg-[#232A38] border border-[#2B3344] text-[#CBD5E1] flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                </div>

                {/* Part Selector Grid — switches 3D TransformControls gizmo directly onto any bone */}
                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    data-testid="mob-part-whole"
                    onClick={() => setSelection({ type: 'mob', mobId: selectedMob.id })}
                    className={`py-1 px-1 text-[10px] rounded border transition-colors col-span-2 ${
                      !selectedMobBoneName
                        ? 'bg-emerald-600 border-emerald-500 text-white font-medium'
                        : 'bg-[#121620] border-[#262D3B] text-[#9AA4B5] hover:text-white'
                    }`}
                  >
                    Whole Mob
                  </button>
                  {BONE_NAMES.map((bName) => {
                    const isSelectedBone = selectedMobBoneName === bName;
                    return (
                      <button
                        key={bName}
                        type="button"
                        data-testid={`mob-part-${bName}`}
                        onClick={() =>
                          setSelection({
                            type: 'mobBone',
                            mobId: selectedMob.id,
                            bone: bName,
                          })
                        }
                        className={`py-1 px-1 text-[10px] rounded border transition-colors ${
                          isSelectedBone
                            ? 'bg-cyan-600 border-cyan-400 text-white font-medium'
                            : 'bg-[#121620] border-[#262D3B] text-[#9AA4B5] hover:text-white'
                        }`}
                      >
                        {boneShortLabels[bName]}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Part Full 3D Controls (Rotation / Position Offset / Scale) */}
                {selectedMobBoneName ? (
                  <div
                    className="space-y-2 pt-2 border-t border-[#262D3B]"
                    data-testid="mob-selected-bone-controls"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-cyan-300">
                        {BONE_LABELS[selectedMobBoneName]} Gizmo Active
                      </span>
                      <button
                        type="button"
                        data-testid="mob-reset-bone-btn"
                        onClick={() => resetMobBone(selectedMob.id, selectedMobBoneName)}
                        className="text-[10px] text-[#9AA4B5] hover:text-white underline"
                      >
                        Reset Part
                      </button>
                    </div>
                    <SliderRow
                      label="Rotate X (Pitch)"
                      value={activeBoneRot[0]}
                      min={-180}
                      max={180}
                      suffix="°"
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, selectedMobBoneName, {
                          rotation: [v, activeBoneRot[1], activeBoneRot[2]],
                        })
                      }
                    />
                    <SliderRow
                      label="Rotate Y (Yaw)"
                      value={activeBoneRot[1]}
                      min={-180}
                      max={180}
                      suffix="°"
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, selectedMobBoneName, {
                          rotation: [activeBoneRot[0], v, activeBoneRot[2]],
                        })
                      }
                    />
                    <SliderRow
                      label="Rotate Z (Roll)"
                      value={activeBoneRot[2]}
                      min={-180}
                      max={180}
                      suffix="°"
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, selectedMobBoneName, {
                          rotation: [activeBoneRot[0], activeBoneRot[1], v],
                        })
                      }
                    />
                    <Vec3Input
                      label="Part Offset"
                      value={activeBonePos}
                      step={0.5}
                      unit="px"
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, selectedMobBoneName, { position: v })
                      }
                    />
                    <Vec3Input
                      label="Part Scale"
                      value={activeBoneScale}
                      step={0.05}
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, selectedMobBoneName, { scale: v })
                      }
                    />
                  </div>
                ) : (
                  <div className="space-y-2 pt-1.5 border-t border-[#262D3B]">
                    <p className="text-[10px] text-[#8D97A8] leading-snug">
                      Click any limb directly in the 3D scene or pick a part above to drag with Move/Rotate/Scale gizmo.
                    </p>
                    <SliderRow
                      label="Head Yaw"
                      value={selectedMob.boneRotations.head[1]}
                      min={-90}
                      max={90}
                      suffix="°"
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, 'head', {
                          rotation: [
                            selectedMob.boneRotations.head[0],
                            v,
                            selectedMob.boneRotations.head[2],
                          ],
                        })
                      }
                    />
                    <SliderRow
                      label="Right Arm Swing"
                      value={selectedMob.boneRotations.rightArm[0]}
                      min={-160}
                      max={140}
                      suffix="°"
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, 'rightArm', {
                          rotation: [
                            v,
                            selectedMob.boneRotations.rightArm[1],
                            selectedMob.boneRotations.rightArm[2],
                          ],
                        })
                      }
                    />
                    <SliderRow
                      label="Left Arm Swing"
                      value={selectedMob.boneRotations.leftArm[0]}
                      min={-160}
                      max={140}
                      suffix="°"
                      onChange={(v) =>
                        updateMobBone(selectedMob.id, 'leftArm', {
                          rotation: [
                            v,
                            selectedMob.boneRotations.leftArm[1],
                            selectedMob.boneRotations.leftArm[2],
                          ],
                        })
                      }
                    />
                    <SliderRow
                      label="Leg Stride"
                      value={selectedMob.boneRotations.rightLeg[0]}
                      min={-80}
                      max={80}
                      suffix="°"
                      onChange={(v) =>
                        updateMob(selectedMob.id, {
                          boneRotations: {
                            ...selectedMob.boneRotations,
                            rightLeg: [v, 0, 0],
                            leftLeg: [-v, 0, 0],
                          },
                        })
                      }
                    />
                  </div>
                )}

                {/* Body Flex Controls (Forward Lean, Torso Twist, Side Lean) */}
                <div className="space-y-1.5 pt-2 border-t border-[#262D3B]">
                  <span className="text-[10px] font-semibold text-[#C8D0DE]">
                    Body Flex (Spine / Lean)
                  </span>
                  <SliderRow
                    label="Forward Lean"
                    value={curFlex.forward}
                    min={-55}
                    max={65}
                    suffix="°"
                    onChange={(v) =>
                      updateMob(selectedMob.id, {
                        bodyFlex: { ...curFlex, forward: v },
                      })
                    }
                  />
                  <SliderRow
                    label="Torso Twist"
                    value={curFlex.twist}
                    min={-60}
                    max={60}
                    suffix="°"
                    onChange={(v) =>
                      updateMob(selectedMob.id, {
                        bodyFlex: { ...curFlex, twist: v },
                      })
                    }
                  />
                  <SliderRow
                    label="Side Lean"
                    value={curFlex.sideLean}
                    min={-45}
                    max={45}
                    suffix="°"
                    onChange={(v) =>
                      updateMob(selectedMob.id, {
                        bodyFlex: { ...curFlex, sideLean: v },
                      })
                    }
                  />
                </div>
              </div>

              {/* Official Mob Hand Equipment (Right & Left Hand Weapons, Tools, Pickaxes, Items) */}
              <div
                className="p-2.5 bg-[#1B1F29] border border-[#262C38] rounded space-y-2.5"
                data-testid="mob-equipment-card"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#E2E8F0] flex items-center gap-1.5">
                    <Sword className="w-3.5 h-3.5 text-amber-400" />
                    Hand Equipment
                  </span>
                  <span className="text-[9px] text-[#7F8B9F]">Tools & Weapons</span>
                </div>

                {/* Quick 1-click chips into active hand (Left if leftArm selected, else Right) */}
                <div className="flex flex-wrap gap-1">
                  {quickEquipItems.map((q) => {
                    const targetHand: 'right' | 'left' =
                      selectedMobBoneName === 'leftArm' ? 'left' : 'right';
                    const currentItem =
                      targetHand === 'left'
                        ? selectedMob.leftHandItem
                        : selectedMob.rightHandItem;
                    const active = currentItem?.assetId === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        data-testid={`mob-quick-equip-${q.id}`}
                        onClick={() => equipMobItem(selectedMob.id, targetHand, q.id, false)}
                        className={`px-1.5 py-0.5 text-[10px] rounded border transition-colors ${
                          active
                            ? 'bg-amber-600/30 border-amber-400 text-amber-200 font-medium'
                            : 'bg-[#121620] border-[#262D3B] text-[#9AA4B5] hover:text-white'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>

                {(['right', 'left'] as const).map((hand) => {
                  const equipped =
                    hand === 'right'
                      ? selectedMob.rightHandItem
                      : selectedMob.leftHandItem;
                  return (
                    <div
                      key={hand}
                      className="p-2 bg-[#121620] border border-[#242B3A] rounded space-y-1.5"
                      data-testid={`mob-hand-${hand}`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10px] font-semibold text-[#CBD5E1] capitalize">
                          {hand} Hand
                        </span>
                        <div className="flex items-center gap-1">
                          {equipped && (
                            <>
                              <button
                                type="button"
                                data-testid={`mob-hand-${hand}-enchant`}
                                onClick={() =>
                                  updateMobEquippedItem(selectedMob.id, hand, {
                                    enchanted: !equipped.enchanted,
                                  })
                                }
                                className={`px-1.5 py-0.5 text-[9px] rounded border flex items-center gap-0.5 ${
                                  equipped.enchanted
                                    ? 'bg-purple-600/35 border-purple-400 text-purple-200'
                                    : 'bg-[#181D29] border-[#2A3242] text-[#9AA4B5] hover:text-white'
                                }`}
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                                Glint
                              </button>
                              <button
                                type="button"
                                data-testid={`mob-hand-${hand}-clear`}
                                onClick={() => equipMobItem(selectedMob.id, hand, null)}
                                className="px-1.5 py-0.5 text-[9px] rounded bg-rose-950/60 border border-rose-700/50 text-rose-200 hover:bg-rose-900/70"
                              >
                                Clear
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <select
                        value={equipped?.assetId ?? ''}
                        aria-label={`${hand} hand item`}
                        data-testid={`mob-hand-${hand}-select`}
                        onChange={(e) =>
                          equipMobItem(
                            selectedMob.id,
                            hand,
                            e.target.value ? e.target.value : null,
                            equipped?.enchanted ?? false
                          )
                        }
                        className="w-full bg-[#0F1219] border border-[#272F40] focus:border-emerald-500 rounded px-2 py-1 text-[11px] text-[#E2E8F0] outline-none"
                      >
                        <option value="">— Empty Hand —</option>
                        {equippableAssets.map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {asset.name}
                          </option>
                        ))}
                      </select>
                      {equipped && (
                        <div className="space-y-1.5 pt-1">
                          <SliderRow
                            label="Item Scale"
                            value={equipped.scale}
                            min={0.4}
                            max={2.2}
                            step={0.05}
                            suffix="x"
                            onChange={(v) =>
                              updateMobEquippedItem(selectedMob.id, hand, { scale: v })
                            }
                          />
                          <Vec3Input
                            label="Grip Offset"
                            value={equipped.position}
                            step={0.05}
                            unit="b"
                            onChange={(v) =>
                              updateMobEquippedItem(selectedMob.id, hand, { position: v })
                            }
                          />
                          <Vec3Input
                            label="Grip Angle"
                            value={equipped.rotation}
                            step={5}
                            unit="deg"
                            onChange={(v) =>
                              updateMobEquippedItem(selectedMob.id, hand, { rotation: v })
                            }
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Quick Mob Pose Presets (8 Official Poses) */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[#C8D0DE]">Official Mob Poses</span>
                <div className="grid grid-cols-4 gap-1">
                  {poses.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`mob-pose-${p.id}`}
                      onClick={() => applyMobPosePreset(selectedMob.id, p.id)}
                      className={`py-1 text-[10px] rounded border transition-colors ${
                        selectedMob.posePreset === p.id
                          ? 'bg-emerald-600 border-emerald-500 text-white font-medium'
                          : 'bg-[#1B1F29] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Special Mob Variant Toggle */}
              <div className="p-2.5 bg-[#1B1F29] border border-[#262C38] rounded space-y-2">
                <label className="flex items-center justify-between text-xs text-[#E2E8F0] cursor-pointer">
                  <span>{mobDef.variantLabel}</span>
                  <input
                    type="checkbox"
                    checked={selectedMob.variantToggle}
                    onChange={(e) =>
                      updateMob(selectedMob.id, { variantToggle: e.target.checked }, true)
                    }
                    className="accent-emerald-500"
                  />
                </label>
                {selectedMob.mobType === 'wolf' && (
                  <div className="flex items-center justify-between pt-1 border-t border-[#262C38]">
                    <span className="text-[11px] text-[#9AA4B5]">Collar Color</span>
                    <input
                      type="color"
                      value={selectedMob.accentColor}
                      onChange={(e) =>
                        updateMob(selectedMob.id, { accentColor: e.target.value })
                      }
                      aria-label="Wolf Collar Color"
                      className="w-6 h-6 bg-transparent border border-[#272D3A] rounded cursor-pointer"
                    />
                  </div>
                )}
              </div>

              {/* Mob World Transform */}
              <div className="space-y-2 pt-2 border-t border-[#242A36]">
                <Vec3Input
                  label="Position"
                  value={selectedMob.position}
                  step={0.1}
                  unit="blocks"
                  onChange={(v) => updateMob(selectedMob.id, { position: v })}
                />
                <Vec3Input
                  label="Rotation"
                  value={selectedMob.rotation}
                  step={5}
                  unit="deg"
                  onChange={(v) => updateMob(selectedMob.id, { rotation: v })}
                />
                <Vec3Input
                  label="Scale"
                  value={selectedMob.scale}
                  step={0.05}
                  onChange={(v) => updateMob(selectedMob.id, { scale: v })}
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => duplicateMob(selectedMob.id)}
                  className="py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9] flex items-center justify-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => removeMob(selectedMob.id)}
                  className="py-1.5 text-xs bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 rounded text-rose-200 flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          );
        })()}

        {/* ================= BREAKABLE BLOCK, 3D BED & INTERACTIVE TNT BLAST INSPECTOR ================= */}
        {selection?.type === 'breakable' && selectedBreakable && (() => {
          const isTnt = selectedBreakable.kind === 'tnt';
          const pct = Math.round(
            selectedBreakable.destroyProgress ??
              destroyStageToPercent(selectedBreakable.destroyStage)
          );
          const tntProgress = Math.round(selectedBreakable.tntBlastProgress ?? 0);
          const tntPhase = getTntBlastPhase(tntProgress);
          const tntPhaseLabel =
            tntPhase === 'intact'
              ? 'Intact TNT'
              : tntPhase === 'fuse'
                ? 'Primed Fuse'
                : tntPhase === 'swell'
                  ? 'Pre-Blast Swell'
                  : tntPhase === 'fireball'
                    ? 'TNT Explosion'
                    : 'Smoke Cloud';
          const uniformScale = Number(
            (
              (selectedBreakable.scale[0] +
                selectedBreakable.scale[1] +
                selectedBreakable.scale[2]) /
              3
            ).toFixed(2)
          );
          const breakableBlockOptions = BG_BLOCK_PALETTE.filter(
            (b) => !isBedAssetId(b.id)
          );
          return (
            <div className="space-y-4" data-testid="breakable-inspector-panel">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                    {isTnt ? (
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                    ) : selectedBreakable.kind === 'bed' ? (
                      <Bed className="w-3.5 h-3.5" />
                    ) : (
                      <Hammer className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    {isTnt
                      ? 'Interactive TNT Blast'
                      : selectedBreakable.kind === 'bed'
                        ? 'Breakable 3D Bed'
                        : 'Breakable Block'}
                  </span>
                  <span className="text-[10px] font-mono-num text-amber-300">
                    {isTnt
                      ? tntPhaseLabel
                      : pct >= 95
                        ? 'SHATTERED'
                        : selectedBreakable.destroyStage < 0
                          ? 'Intact'
                          : `Stage ${selectedBreakable.destroyStage}/9`}
                  </span>
                </div>
                <input
                  type="text"
                  value={selectedBreakable.name}
                  onChange={(e) =>
                    updateBreakableProp(selectedBreakable.id, { name: e.target.value })
                  }
                  aria-label="Breakable Prop Name"
                  className="w-full bg-[#111318] border border-[#272D3A] rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none"
                />
              </div>

              {/* Switch Bed Color or ANY Official Minecraft Block */}
              {!isTnt && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9AA4B5]">
                    {selectedBreakable.kind === 'bed'
                      ? 'Bed Color'
                      : `Block Type (${breakableBlockOptions.length} Official Blocks)`}
                  </span>
                  <select
                    aria-label="Breakable Asset Type"
                    value={selectedBreakable.assetId}
                    onChange={(e) =>
                      updateBreakableProp(
                        selectedBreakable.id,
                        { assetId: e.target.value },
                        true
                      )
                    }
                    className="w-full bg-[#111318] border border-[#272D3A] rounded px-2 py-1.5 text-xs text-[#E8ECF2] outline-none"
                  >
                    {selectedBreakable.kind === 'bed'
                      ? BED_COLORS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))
                      : breakableBlockOptions.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                  </select>
                </label>
              )}

              {/* Quick Uniform Size Resizer (0.25x – 4.0x) */}
              <div className="p-2 bg-[#1B1F29] border border-[#262C38] rounded space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#C8D0DE] font-medium">Uniform Size</span>
                  <span className="font-mono-num text-emerald-300">{uniformScale}×</span>
                </div>
                <input
                  type="range"
                  data-testid="breakable-size-slider"
                  min={0.25}
                  max={4.0}
                  step={0.05}
                  value={uniformScale}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    updateBreakableProp(selectedBreakable.id, { scale: [v, v, v] });
                  }}
                  aria-label="Uniform Block Size"
                  className="w-full studio-slider"
                />
              </div>

              {/* INTERACTIVE TNT BLAST CONTROLLER */}
              {isTnt ? (
                <div
                  className="p-2.5 bg-[#1B1F29] border border-orange-500/45 rounded space-y-2.5"
                  data-testid="tnt-blast-controller"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-orange-300 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      TNT Blast Timeline
                    </span>
                    <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-orange-950/70 text-orange-200 border border-orange-600/40">
                      {tntProgress}%
                    </span>
                  </div>

                  <input
                    type="range"
                    data-testid="tnt-blast-slider"
                    min={0}
                    max={100}
                    step={1}
                    value={tntProgress}
                    onChange={(e) =>
                      updateBreakableProp(selectedBreakable.id, {
                        tntBlastProgress: Number(e.target.value),
                      })
                    }
                    aria-label="TNT Blast Stage"
                    className="w-full studio-slider"
                  />

                  <div className="grid grid-cols-5 gap-1">
                    {(
                      [
                        [0, 'Intact'],
                        [25, 'Fuse'],
                        [46, 'Swell'],
                        [64, 'Boom!'],
                        [88, 'Smoke'],
                      ] as const
                    ).map(([mark, lbl]) => (
                      <button
                        key={mark}
                        type="button"
                        data-testid={mark === 64 ? 'tnt-blast-boom-btn' : undefined}
                        onClick={() =>
                          updateBreakableProp(selectedBreakable.id, {
                            tntBlastProgress: mark,
                            tntAnimateBlast: false,
                          })
                        }
                        className={`py-1 text-[10px] rounded border transition-colors ${
                          Math.abs(tntProgress - mark) <= 5
                            ? 'bg-orange-600 border-orange-400 text-white font-semibold'
                            : 'bg-[#111318] border-[#272D3A] text-[#A0A8B8] hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="pt-1.5 border-t border-[#2A2E3A] space-y-2">
                    <button
                      type="button"
                      data-testid="toggle-tnt-blast-anim-btn"
                      onClick={() =>
                        updateBreakableProp(selectedBreakable.id, {
                          tntAnimateBlast: !selectedBreakable.tntAnimateBlast,
                        })
                      }
                      className={`w-full py-1.5 text-xs font-medium rounded flex items-center justify-center gap-1.5 transition-colors ${
                        selectedBreakable.tntAnimateBlast
                          ? 'bg-orange-600 hover:bg-orange-500 text-white'
                          : 'bg-[#12151C] hover:bg-[#232936] border border-[#2B313E] text-[#E2E8F0]'
                      }`}
                    >
                      {selectedBreakable.tntAnimateBlast ? (
                        <>
                          <Square className="w-3 h-3" />
                          Freeze Blast Frame
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          Play Fuse &amp; Blast Loop
                        </>
                      )}
                    </button>

                    {selectedBreakable.tntAnimateBlast && (
                      <SliderRow
                        label="Blast Speed"
                        value={selectedBreakable.breakSpeed}
                        min={0.3}
                        max={2.5}
                        step={0.1}
                        suffix="x"
                        onChange={(v) =>
                          updateBreakableProp(selectedBreakable.id, { breakSpeed: v })
                        }
                      />
                    )}
                  </div>
                </div>
              ) : (
                /* OFFICIAL MINECRAFT DESTROY STAGE (0% INTACT → 94% CRACKS → 100% SHATTER + SMOKE) */
                <div className="p-2.5 bg-[#1B1F29] border border-[#3B252C] rounded space-y-2.5">
                  <SliderRow
                    label="Destroy & Shatter Progress"
                    value={pct}
                    min={0}
                    max={100}
                    step={1}
                    suffix="%"
                    onChange={(val) =>
                      updateBreakableProp(selectedBreakable.id, {
                        destroyProgress: val,
                        destroyStage: destroyPercentToStage(val),
                      })
                    }
                  />

                  <div className="grid grid-cols-5 gap-1">
                    {[0, 35, 65, 85, 100].map((mark) => (
                      <button
                        key={mark}
                        type="button"
                        data-testid={mark === 100 ? 'breakable-shatter-100-btn' : undefined}
                        onClick={() =>
                          updateBreakableProp(selectedBreakable.id, {
                            destroyProgress: mark,
                            destroyStage: destroyPercentToStage(mark),
                          })
                        }
                        className={`py-1 text-[10px] font-mono-num rounded border ${
                          pct === mark
                            ? 'bg-rose-600 border-rose-500 text-white font-semibold'
                            : 'bg-[#111318] border-[#272D3A] text-[#A0A8B8] hover:text-white'
                        }`}
                      >
                        {mark === 100 ? 'Shatter' : `${mark}%`}
                      </button>
                    ))}
                  </div>

                  {pct >= 95 && (
                    <div className="text-[10px] text-amber-300 bg-amber-950/40 border border-amber-600/40 rounded px-2 py-1">
                      Block shattered into voxel debris + rising Minecraft smoke cloud!
                    </div>
                  )}

                  <div className="pt-1.5 border-t border-[#2A2E3A] space-y-2">
                    <button
                      type="button"
                      data-testid="toggle-breaking-anim-btn"
                      onClick={() =>
                        updateBreakableProp(selectedBreakable.id, {
                          animateBreaking: !selectedBreakable.animateBreaking,
                        })
                      }
                      className={`w-full py-1.5 text-xs font-medium rounded flex items-center justify-center gap-1.5 transition-colors ${
                        selectedBreakable.animateBreaking
                          ? 'bg-rose-600 hover:bg-rose-500 text-white'
                          : 'bg-[#12151C] hover:bg-[#232936] border border-[#2B313E] text-[#E2E8F0]'
                      }`}
                    >
                      {selectedBreakable.animateBreaking ? (
                        <>
                          <Square className="w-3 h-3" />
                          Stop Breaking Animation
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          Play Live Breaking Loop
                        </>
                      )}
                    </button>

                    {selectedBreakable.animateBreaking && (
                      <SliderRow
                        label="Break Speed"
                        value={selectedBreakable.breakSpeed}
                        min={0.3}
                        max={2.5}
                        step={0.1}
                        suffix="x"
                        onChange={(v) =>
                          updateBreakableProp(selectedBreakable.id, { breakSpeed: v })
                        }
                      />
                    )}

                    <label className="flex items-center justify-between text-[11px] text-[#C8D0DE] cursor-pointer">
                      <span>Voxel Debris &amp; Smoke Cloud</span>
                      <input
                        type="checkbox"
                        checked={selectedBreakable.showParticles}
                        onChange={(e) =>
                          updateBreakableProp(selectedBreakable.id, {
                            showParticles: e.target.checked,
                          })
                        }
                        className="accent-rose-500"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Transform */}
              <div className="space-y-2 pt-2 border-t border-[#242A36]">
                <Vec3Input
                  label="Position"
                  value={selectedBreakable.position}
                  step={0.1}
                  unit="blocks"
                  onChange={(v) =>
                    updateBreakableProp(selectedBreakable.id, { position: v })
                  }
                />
                <Vec3Input
                  label="Rotation"
                  value={selectedBreakable.rotation}
                  step={15}
                  unit="deg"
                  onChange={(v) =>
                    updateBreakableProp(selectedBreakable.id, { rotation: v })
                  }
                />
                <Vec3Input
                  label="Scale"
                  value={selectedBreakable.scale}
                  step={0.1}
                  onChange={(v) =>
                    updateBreakableProp(selectedBreakable.id, { scale: v })
                  }
                />
              </div>

              <button
                type="button"
                onClick={() => removeBreakableProp(selectedBreakable.id)}
                className="w-full py-1.5 text-xs bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 rounded text-rose-200 flex items-center justify-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete {isTnt ? 'TNT Prop' : 'Breakable Prop'}
              </button>
            </div>
          );
        })()}

        {/* ================= BACKGROUND BLOCK INSPECTOR (SELECT / MOVE / ROTATE / SCALE) ================= */}
        {selection?.type === 'bgBlock' && selectedBgBlock && (() => {
          const blkUid = selection.blockUid;
          const blkDef = BG_BLOCK_PALETTE.find((b) => b.id === selectedBgBlock.blockId);
          const pos: Vec3 = [selectedBgBlock.x, selectedBgBlock.y, selectedBgBlock.z];
          const rot: Vec3 = selectedBgBlock.rotation ?? [0, 0, 0];
          const scl: Vec3 = selectedBgBlock.scale ?? [1, 1, 1];
          const stage = selectedBgBlock.destroyStage ?? -1;

          return (
            <div className="space-y-3" data-testid="bg-block-inspector">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#242A36]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Blocks className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-semibold text-[#F1F5F9] truncate">
                    {blkDef?.name ?? selectedBgBlock.blockId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelection(null)}
                  className="text-[10px] text-[#8D97A8] hover:text-white shrink-0"
                >
                  Deselect
                </button>
              </div>

              {/* Block Type Selector */}
              <div className="space-y-1">
                <span className="text-[11px] text-[#9AA4B5]">Block Type</span>
                <select
                  aria-label="Background Block Type"
                  value={selectedBgBlock.blockId}
                  onChange={(e) => updateBgBlock(blkUid, { blockId: e.target.value })}
                  className="w-full bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded px-2 py-1.5 text-xs text-[#E8ECF2] outline-none"
                >
                  {BG_BLOCK_PALETTE.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Position, Rotation & Scale Controls */}
              <div className="space-y-2.5 pt-1 border-t border-[#242A36]">
                <Vec3Input
                  label="Position"
                  value={pos}
                  step={0.25}
                  unit="blocks"
                  onChange={(v) =>
                    updateBgBlock(blkUid, { x: v[0], y: v[1], z: v[2] })
                  }
                />
                <Vec3Input
                  label="Rotation"
                  value={rot}
                  step={5}
                  unit="deg"
                  onChange={(v) => updateBgBlock(blkUid, { rotation: v })}
                />
                <div className="grid grid-cols-4 gap-1">
                  {[0, 30, 45, 90].map((ang) => (
                    <button
                      key={ang}
                      type="button"
                      data-testid={`bg-block-rot-y-${ang}`}
                      onClick={() =>
                        updateBgBlock(blkUid, { rotation: [rot[0], ang, rot[2]] })
                      }
                      className={`py-1 text-[10px] font-mono-num rounded border ${
                        Math.round(rot[1]) === ang
                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200 font-semibold'
                          : 'bg-[#111318] border-[#272D3A] text-[#A0A8B8] hover:text-white'
                      }`}
                    >
                      Y {ang}°
                    </button>
                  ))}
                </div>
                <Vec3Input
                  label="Scale"
                  value={scl}
                  step={0.1}
                  onChange={(v) =>
                    updateBgBlock(blkUid, {
                      scale: [
                        Math.max(0.1, v[0]),
                        Math.max(0.1, v[1]),
                        Math.max(0.1, v[2]),
                      ],
                    })
                  }
                />
              </div>

              {/* Quick Align & Reset Actions */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#242A36]">
                <button
                  type="button"
                  onClick={() =>
                    updateBgBlock(blkUid, {
                      x: Math.round(pos[0]),
                      y: Math.round(pos[1]),
                      z: Math.round(pos[2]),
                    })
                  }
                  className="flex items-center justify-center gap-1 py-1.5 text-[11px] bg-[#1B1F29] hover:bg-[#242B3A] border border-[#272D3A] rounded text-[#D8DEE9]"
                >
                  <Magnet className="w-3 h-3 text-sky-400" />
                  Snap Grid
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateBgBlock(blkUid, {
                      rotation: [0, 0, 0],
                      scale: [1, 1, 1],
                    })
                  }
                  className="flex items-center justify-center gap-1 py-1.5 text-[11px] bg-[#1B1F29] hover:bg-[#242B3A] border border-[#272D3A] rounded text-[#D8DEE9]"
                >
                  <RotateCcw className="w-3 h-3 text-amber-400" />
                  Reset Rot/Scale
                </button>
              </div>

              {/* Optional Block Crack Stage */}
              <div className="space-y-1.5 pt-1 border-t border-[#242A36]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#9AA4B5]">Crack Stage</span>
                  <span className="font-mono-num text-[#D8DEE9]">
                    {stage < 0 ? 'Intact' : `Stage ${stage}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={9}
                  step={1}
                  value={stage}
                  aria-label="Background Block Crack Stage"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateBgBlock(blkUid, {
                      destroyStage: val < 0 ? undefined : val,
                    });
                  }}
                  className="w-full studio-slider"
                />
              </div>

              {/* Duplicate & Delete */}
              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#242A36]">
                <button
                  type="button"
                  data-testid="bg-block-duplicate-btn"
                  onClick={() => duplicateBgBlock(blkUid)}
                  className="py-1.5 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] rounded text-[#D8DEE9] flex items-center justify-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-400" />
                  Duplicate
                </button>
                <button
                  type="button"
                  data-testid="bg-block-delete-btn"
                  onClick={() => deleteBgBlock(blkUid)}
                  className="py-1.5 text-xs bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 rounded text-rose-200 flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </aside>
  );
};
