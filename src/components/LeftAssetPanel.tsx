import React, { useEffect, useMemo, useState } from 'react';
import {
  Bed,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  Folder,
  FolderPlus,
  Hammer,
  Loader2,
  Lock,
  Plus,
  Search,
  Skull,
  Sparkles,
  Star,
  Sword,
  Trash2,
  Unlock,
  User,
  Users,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  ASSET_CATALOG,
  getAssetPreviewDataUrl,
  onAssetPreviewLoaded,
} from '../engine/assetCatalog';
import {
  BUILT_IN_POSES,
  MULTI_CHARACTER_POSES,
  POSE_VARIANT_OPTIONS,
} from '../engine/animationEngine';
import {
  POPULAR_YOUTUBER_SKINS,
  getSkinHeadPreviewDataUrl,
  onSkinAvatarLoaded,
} from '../engine/proceduralSkins';
import { buildOfficialTextureRegistry } from '../engine/resourcePackImporter';
import {
  MOB_CATALOG,
  OFFICIAL_BABY_MOB_TYPES,
  getMobFullBodyPreviewUrl,
  getOfficialBabyScaleProfile,
  onOfficialMobTextureLoaded,
  type MobCatalogDef,
  type MobCategory,
} from '../engine/minecraftMobRig';
import { destroyStageToPercent } from '../engine/destroyStageEngine';
import { BONE_LABELS, BONE_NAMES, type AttachmentLocation } from '../types/studio';

type LibraryTab = 'weapons' | 'guns' | 'tools' | 'items' | 'blocks' | 'mobs' | 'skins' | 'poses' | 'packs';

export const LeftAssetPanel: React.FC = () => {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<LibraryTab>('weapons');
  const [blockCategoryFilter, setBlockCategoryFilter] = useState<string>('All');
  const [gunCategoryFilter, setGunCategoryFilter] = useState<string>('All');
  const [mobCategoryFilter, setMobCategoryFilter] = useState<'All' | 'Baby' | MobCategory>('All');
  const [mobPreviewVersion, setMobPreviewVersion] = useState(0);
  const [assetPreviewVersion, setAssetPreviewVersion] = useState(0);
  const [skinAvatarVersion, setSkinAvatarVersion] = useState(0);
  const [mojangUsernameInput, setMojangUsernameInput] = useState('');
  const [fetchingSkin, setFetchingSkin] = useState(false);
  const [poseGroupFilter, setPoseGroupFilter] = useState<
    'Solo' | 'Duet' | 'Trio' | 'Crowd' | 'Vs Mobs'
  >('Solo');
  const [poseApplyMode, setPoseApplyMode] = useState<'replace' | 'add'>('replace');
  const [activePoseVariant, setActivePoseVariant] = useState<number>(0);
  const [activeSoloPoseId, setActiveSoloPoseId] = useState<string | null>(null);
  const [activeScenePoseId, setActiveScenePoseId] = useState<string | null>(null);
  const [soloPoseCategory, setSoloPoseCategory] = useState<
    'All' | 'SMP Thumbnail' | 'Combat' | 'Action' | 'Holding' | 'Basic'
  >('All');
  const [expandedChars, setExpandedChars] = useState<Record<string, boolean>>({});
  const [expandedMobs, setExpandedMobs] = useState<Record<string, boolean>>({});
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [targetAttachHand, setTargetAttachHand] = useState<'auto' | AttachmentLocation>('auto');

  useEffect(() => {
    const unsubMob = onOfficialMobTextureLoaded(() => {
      setMobPreviewVersion((v) => v + 1);
    });
    const unsubAsset = onAssetPreviewLoaded(() => {
      setAssetPreviewVersion((v) => v + 1);
    });
    const unsubSkin = onSkinAvatarLoaded(() => {
      setSkinAvatarVersion((v) => v + 1);
    });
    return () => {
      unsubMob();
      unsubAsset();
      unsubSkin();
    };
  }, []);

  const characters = useStudioStore((s) => s.characters);
  const attachments = useStudioStore((s) => s.attachments);
  const mobs = useStudioStore((s) => s.mobs);
  const breakableProps = useStudioStore((s) => s.breakableProps);
  const customCubes = useStudioStore((s) => s.customCubes);
  const customGroups = useStudioStore((s) => s.customGroups);
  const importedModels = useStudioStore((s) => s.importedModels);
  const skins = useStudioStore((s) => s.skins);
  const customPoses = useStudioStore((s) => s.customPoses);
  const resourcePacks = useStudioStore((s) => s.resourcePacks);
  const selection = useStudioStore((s) => s.selection);
  const favoriteAssetIds = useStudioStore((s) => s.favoriteAssetIds);

  const setSelection = useStudioStore((s) => s.setSelection);
  const selectCharacterGroup = useStudioStore((s) => s.selectCharacterGroup);
  const addCharacter = useStudioStore((s) => s.addCharacter);
  const duplicateCharacter = useStudioStore((s) => s.duplicateCharacter);
  const removeCharacter = useStudioStore((s) => s.removeCharacter);
  const updateCharacter = useStudioStore((s) => s.updateCharacter);
  const updateBone = useStudioStore((s) => s.updateBone);
  const attachCatalogAsset = useStudioStore((s) => s.attachCatalogAsset);
  const equipHeadwear = useStudioStore((s) => s.equipHeadwear);
  const toggleAttachmentEnchantment = useStudioStore((s) => s.toggleAttachmentEnchantment);
  const toggleFavoriteAsset = useStudioStore((s) => s.toggleFavoriteAsset);
  const applySkinToCharacter = useStudioStore((s) => s.applySkinToCharacter);
  const deleteSkin = useStudioStore((s) => s.deleteSkin);
  const importMojangPlayerSkin = useStudioStore((s) => s.importMojangPlayerSkin);
  const applyPosePreset = useStudioStore((s) => s.applyPosePreset);
  const applyMultiCharacterScenePose = useStudioStore((s) => s.applyMultiCharacterScenePose);
  const addCube = useStudioStore((s) => s.addCube);
  const addGroup = useStudioStore((s) => s.addGroup);
  const updateCube = useStudioStore((s) => s.updateCube);
  const deleteCube = useStudioStore((s) => s.deleteCube);
  const deleteGroup = useStudioStore((s) => s.deleteGroup);
  const detachObject = useStudioStore((s) => s.detachObject);
  const deleteImportedModel = useStudioStore((s) => s.deleteImportedModel);
  const addMob = useStudioStore((s) => s.addMob);
  const updateMob = useStudioStore((s) => s.updateMob);
  const duplicateMob = useStudioStore((s) => s.duplicateMob);
  const removeMob = useStudioStore((s) => s.removeMob);
  const equipMobItem = useStudioStore((s) => s.equipMobItem);
  const updateMobEquippedItem = useStudioStore((s) => s.updateMobEquippedItem);
  const addBreakableProp = useStudioStore((s) => s.addBreakableProp);
  const addInteractiveTntProp = useStudioStore((s) => s.addInteractiveTntProp);
  const updateBreakableProp = useStudioStore((s) => s.updateBreakableProp);
  const removeBreakableProp = useStudioStore((s) => s.removeBreakableProp);
  const setActiveModal = useStudioStore((s) => s.setActiveModal);

  const officialTextureReg = useMemo(
    () => buildOfficialTextureRegistry(resourcePacks),
    [resourcePacks]
  );

  const activeCharId = useMemo(() => {
    if (selection?.type === 'character' || selection?.type === 'bone') {
      return selection.characterId;
    }
    if (selection?.type === 'attachment') {
      return (
        attachments.find((a) => a.id === selection.attachmentId)?.characterId ??
        characters[0]?.id
      );
    }
    return characters[0]?.id;
  }, [selection, attachments, characters]);

  const query = search.trim().toLowerCase();

  const filteredCatalog = useMemo(() => {
    return ASSET_CATALOG.filter((item) => {
      if (item.category !== activeTab) return false;
      if (
        activeTab === 'blocks' &&
        blockCategoryFilter !== 'All' &&
        item.subCategory !== blockCategoryFilter
      ) {
        return false;
      }
      if (
        activeTab === 'guns' &&
        gunCategoryFilter !== 'All' &&
        item.subCategory !== gunCategoryFilter
      ) {
        return false;
      }
      if (showFavoritesOnly && !favoriteAssetIds.includes(item.id)) return false;
      if (query && !item.name.toLowerCase().includes(query) && !item.subCategory.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [activeTab, blockCategoryFilter, gunCategoryFilter, query, showFavoritesOnly, favoriteAssetIds]);

  const allPoses = useMemo(() => {
    const list = [...customPoses, ...BUILT_IN_POSES];
    return list.filter((p) => {
      if (soloPoseCategory !== 'All' && p.category !== soloPoseCategory) return false;
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });
  }, [customPoses, query, soloPoseCategory]);

  const filteredScenePoses = useMemo(() => {
    return MULTI_CHARACTER_POSES.filter((pose) => {
      if (poseGroupFilter === 'Duet' && pose.category !== 'Duet') return false;
      if (poseGroupFilter === 'Trio' && pose.category !== 'Trio') return false;
      if (
        poseGroupFilter === 'Crowd' &&
        pose.category !== 'Squad' &&
        pose.category !== 'Crowd'
      ) {
        return false;
      }
      if (poseGroupFilter === 'Vs Mobs' && pose.category !== 'Vs Mobs') {
        return false;
      }
      if (query) {
        const hay = `${pose.name} ${pose.subtitle} ${pose.category} ${pose.members
          .map((m) => m.roleName)
          .join(' ')} ${(pose.mobs ?? []).map((m) => `${m.displayName ?? ''} ${m.mobType}`).join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [poseGroupFilter, query]);

  const youtuberTagMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const yt of POPULAR_YOUTUBER_SKINS) {
      map.set(`builtin-yt-${yt.username.toLowerCase()}`, yt.tag);
    }
    return map;
  }, []);

  const filteredSkins = useMemo(() => {
    if (!query) return skins;
    return skins.filter((sk) => {
      const tag = youtuberTagMap.get(sk.id) ?? '';
      return (
        sk.name.toLowerCase().includes(query) ||
        tag.toLowerCase().includes(query)
      );
    });
  }, [skins, query, youtuberTagMap]);

  const filteredMobs = useMemo(() => {
    type MobLibraryEntry = {
      mob: MobCatalogDef;
      isBaby: boolean;
      displayName: string;
      displayHeight: number;
    };

    const matchesQuery = (displayName: string, mob: MobCatalogDef, isBaby: boolean) => {
      if (!query) return true;
      const hay = `${displayName} ${mob.name} ${mob.category} ${isBaby ? 'baby mini small' : 'adult'}`.toLowerCase();
      return hay.includes(query);
    };

    if (mobCategoryFilter === 'Baby') {
      const babies: MobLibraryEntry[] = [];
      for (const mob of MOB_CATALOG) {
        if (!OFFICIAL_BABY_MOB_TYPES.has(mob.type)) continue;
        const displayName = `Baby ${mob.name}`;
        if (!matchesQuery(displayName, mob, true)) continue;
        const babyProfile = getOfficialBabyScaleProfile(mob.type);
        babies.push({
          mob,
          isBaby: true,
          displayName,
          displayHeight: babyProfile.babyHeightBlocks,
        });
      }
      return babies;
    }

    const entries: MobLibraryEntry[] = [];
    for (const mob of MOB_CATALOG) {
      if (mobCategoryFilter !== 'All' && mob.category !== mobCategoryFilter) {
        continue;
      }
      if (matchesQuery(mob.name, mob, false)) {
        entries.push({
          mob,
          isBaby: false,
          displayName: mob.name,
          displayHeight: mob.heightBlocks,
        });
      }
      // If user searches "baby" while on All/Hostile/Passive/Neutral, also surface matching official Baby Mobs!
      if (query.includes('baby') && OFFICIAL_BABY_MOB_TYPES.has(mob.type)) {
        const displayName = `Baby ${mob.name}`;
        if (matchesQuery(displayName, mob, true)) {
          const babyProfile = getOfficialBabyScaleProfile(mob.type);
          entries.push({
            mob,
            isBaby: true,
            displayName,
            displayHeight: babyProfile.babyHeightBlocks,
          });
        }
      }
    }
    return entries;
  }, [query, mobCategoryFilter]);

  // Cross-category live search counts so typing "creeper", "dream", or "katappa" from ANY tab shows instant 1-click jump tabs!
  const crossTabMatches = useMemo(() => {
    if (!query) return [] as Array<{ tab: LibraryTab; label: string; count: number }>;
    const counts: Record<LibraryTab, number> = {
      weapons: 0,
      guns: 0,
      tools: 0,
      items: 0,
      blocks: 0,
      mobs: 0,
      skins: 0,
      poses: 0,
      packs: 0,
    };
    for (const item of ASSET_CATALOG) {
      if (
        item.name.toLowerCase().includes(query) ||
        item.subCategory.toLowerCase().includes(query)
      ) {
        counts[item.category as LibraryTab] = (counts[item.category as LibraryTab] ?? 0) + 1;
      }
    }
    for (const mob of MOB_CATALOG) {
      const hay = `${mob.name} ${mob.category} ${OFFICIAL_BABY_MOB_TYPES.has(mob.type) ? 'baby' : ''}`.toLowerCase();
      if (hay.includes(query)) counts.mobs += 1;
    }
    for (const sk of skins) {
      const tag = youtuberTagMap.get(sk.id) ?? '';
      if (sk.name.toLowerCase().includes(query) || tag.toLowerCase().includes(query)) {
        counts.skins += 1;
      }
    }
    for (const p of [...customPoses, ...BUILT_IN_POSES]) {
      if (p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query)) {
        counts.poses += 1;
      }
    }
    for (const mp of MULTI_CHARACTER_POSES) {
      if (
        `${mp.name} ${mp.subtitle} ${mp.category}`.toLowerCase().includes(query)
      ) {
        counts.poses += 1;
      }
    }
    const labels: Record<LibraryTab, string> = {
      weapons: 'Weapons',
      guns: 'Guns',
      tools: 'Tools',
      items: 'Items',
      blocks: 'Blocks',
      mobs: 'Mobs',
      skins: 'Skins',
      poses: 'Poses',
      packs: 'Packs',
    };
    return (Object.keys(counts) as LibraryTab[])
      .filter((t) => t !== activeTab && counts[t] > 0)
      .map((tab) => ({ tab, label: labels[tab], count: counts[tab] }));
  }, [query, activeTab, skins, youtuberTagMap, customPoses]);

  const toggleCharExpand = (id: string) =>
    setExpandedChars((prev) => ({ ...prev, [id]: prev[id] === false ? true : false }));

  const toggleMobExpand = (id: string) =>
    setExpandedMobs((prev) => ({ ...prev, [id]: prev[id] === true ? false : true }));

  const activeMobId =
    selection?.type === 'mob' || selection?.type === 'mobBone' ? selection.mobId : null;
  const activeMobObj = activeMobId ? mobs.find((m) => m.id === activeMobId) ?? null : null;
  // Smart Auto-Hand for Mobs too: if Right Hand is occupied and Left Hand is free, auto-equip to Left Hand!
  const activeMobTargetHand: 'right' | 'left' =
    selection?.type === 'mobBone' && selection.bone === 'leftArm'
      ? 'left'
      : selection?.type === 'mobBone' && selection.bone === 'rightArm'
        ? 'right'
        : activeMobObj?.rightHandItem && !activeMobObj?.leftHandItem
          ? 'left'
          : 'right';

  const tabs: Array<{ id: LibraryTab; label: string }> = [
    { id: 'weapons', label: 'Weapons' },
    { id: 'guns', label: 'Guns' },
    { id: 'tools', label: 'Tools' },
    { id: 'items', label: 'Items' },
    { id: 'blocks', label: 'Blocks' },
    { id: 'mobs', label: 'Mobs' },
    { id: 'skins', label: 'Skins' },
    { id: 'poses', label: 'Poses' },
    { id: 'packs', label: 'Packs' },
  ];

  return (
    <aside
      aria-label="Scene Hierarchy and Asset Library"
      className="w-56 xl:w-64 shrink-0 h-full flex flex-col bg-[#161920] border-r border-[#272D3A] select-none overflow-hidden"
    >
      {/* TOP HALF: Scene Hierarchy / Outliner */}
      <div className="flex flex-col border-b border-[#272D3A] max-h-[40%] min-h-[152px]">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#222834]">
          <h2 className="text-xs font-semibold text-[#D8DEE9]">Scene Hierarchy</h2>
          <div className="flex items-center gap-1">
            {characters.length > 0 && (
              <button
                type="button"
                data-testid="hierarchy-move-all-btn"
                onClick={() => selectCharacterGroup()}
                title="Select and move all characters together as one group"
                aria-label="Move All Characters Together"
                className={`flex items-center gap-1 px-1.5 py-0.5 text-[10px] rounded border transition-colors ${
                  selection?.type === 'characterGroup'
                    ? 'bg-emerald-600 border-emerald-500 text-white font-semibold'
                    : 'bg-[#1D222D] border-[#2B3242] text-[#C8D0DE] hover:text-white hover:bg-[#252C3B]'
                }`}
              >
                <Users className="w-3 h-3" />
                All ({characters.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => addCharacter('classic')}
              title="Add Steve (Classic)"
              aria-label="Add Steve Character"
              className="p-1 text-[#9AA4B5] hover:text-white hover:bg-[#232936] rounded"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => addCube(null)}
              title="Add Model Cube"
              aria-label="Create Model Cube"
              className="p-1 text-[#9AA4B5] hover:text-white hover:bg-[#232936] rounded"
            >
              <Box className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => addGroup()}
              title="Create Model Group"
              aria-label="Create Model Group"
              className="p-1 text-[#9AA4B5] hover:text-white hover:bg-[#232936] rounded"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-1.5 py-1.5 space-y-1 text-xs">
          {characters.map((ch) => {
            const isExpanded = expandedChars[ch.id] !== false;
            const isSelected =
              selection?.type === 'character' && selection.characterId === ch.id;
            const charAtts = attachments.filter((a) => a.characterId === ch.id);

            return (
              <div key={ch.id} className="space-y-0.5">
                <div
                  className={`flex items-center gap-1 px-1.5 py-1 rounded transition-colors ${
                    isSelected
                      ? 'bg-emerald-600/20 text-emerald-300'
                      : 'text-[#D8DEE9] hover:bg-[#202633]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCharExpand(ch.id)}
                    aria-label={`Toggle ${ch.name} hierarchy`}
                    className="p-0.5 text-[#8D97A8] hover:text-white"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelection({ type: 'character', characterId: ch.id })
                    }
                    className="flex-1 flex items-center gap-1.5 text-left truncate font-medium"
                  >
                    <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{ch.name}</span>
                    <span className="text-[10px] text-[#7D8798] shrink-0">
                      {ch.variant === 'slim' ? 'Slim' : 'Classic'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateCharacter(ch.id)}
                    title={`Duplicate ${ch.name}`}
                    aria-label={`Duplicate ${ch.name}`}
                    className="p-0.5 text-[#7D8798] hover:text-white"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCharacter(ch.id, { visible: !ch.visible })
                    }
                    title={`Toggle ${ch.name} visibility`}
                    aria-label={`Toggle ${ch.name} visibility`}
                    className="p-0.5 text-[#7D8798] hover:text-white"
                  >
                    {ch.visible ? (
                      <Eye className="w-3 h-3" />
                    ) : (
                      <EyeOff className="w-3 h-3 text-amber-400" />
                    )}
                  </button>
                  {characters.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCharacter(ch.id)}
                      title={`Delete ${ch.name}`}
                      aria-label={`Delete ${ch.name}`}
                      className="p-0.5 text-[#7D8798] hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="pl-5 space-y-0.5">
                    {BONE_NAMES.map((bone) => {
                      const bState = ch.bones[bone];
                      const bSel =
                        selection?.type === 'bone' &&
                        selection.characterId === ch.id &&
                        selection.bone === bone;
                      return (
                        <div
                          key={bone}
                          className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${
                            bSel
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'text-[#A0A8B8] hover:bg-[#1E2430]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelection({
                                type: 'bone',
                                characterId: ch.id,
                                bone,
                              })
                            }
                            className="flex-1 text-left truncate text-[11px]"
                          >
                            {BONE_LABELS[bone]}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateBone(ch.id, bone, { locked: !bState.locked })
                            }
                            aria-label={`Lock ${BONE_LABELS[bone]}`}
                            className="p-0.5 text-[#6D7687] hover:text-white"
                          >
                            {bState.locked ? (
                              <Lock className="w-2.5 h-2.5 text-amber-400" />
                            ) : (
                              <Unlock className="w-2.5 h-2.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateBone(ch.id, bone, { visible: !bState.visible })
                            }
                            aria-label={`Hide ${BONE_LABELS[bone]}`}
                            className="p-0.5 text-[#6D7687] hover:text-white"
                          >
                            {bState.visible ? (
                              <Eye className="w-2.5 h-2.5" />
                            ) : (
                              <EyeOff className="w-2.5 h-2.5 text-amber-400" />
                            )}
                          </button>
                        </div>
                      );
                    })}

                    {/* Attached Weapons / Items / Blocks */}
                    {charAtts.map((att) => {
                      const aSel =
                        selection?.type === 'attachment' &&
                        selection.attachmentId === att.id;
                      return (
                        <div
                          key={att.id}
                          className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${
                            aSel
                              ? 'bg-purple-500/20 text-purple-200'
                              : 'text-[#C8D0DE] hover:bg-[#1E2430]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelection({
                                type: 'attachment',
                                attachmentId: att.id,
                              })
                            }
                            className="flex-1 flex items-center gap-1.5 text-left truncate text-[11px]"
                          >
                            <Sword className="w-3 h-3 text-sky-400 shrink-0" />
                            <span className="truncate">{att.name}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAttachmentEnchantment(att.id)}
                            title={
                              att.enchantment.enabled
                                ? `Disenchant ${att.name}`
                                : `Enchant ${att.name}`
                            }
                            aria-label={
                              att.enchantment.enabled
                                ? `Disenchant ${att.name}`
                                : `Enchant ${att.name}`
                            }
                            className={`p-0.5 rounded transition-colors ${
                              att.enchantment.enabled
                                ? 'text-purple-300 bg-purple-600/30 hover:bg-purple-600/50'
                                : 'text-[#6D7687] hover:text-purple-300'
                            }`}
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => detachObject(att.id)}
                            aria-label={`Detach ${att.name}`}
                            className="p-0.5 text-[#6D7687] hover:text-rose-400"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Mobs (Side Characters & Creatures) */}
          {mobs.length > 0 && (
            <div className="pt-1.5 mt-1 border-t border-[#222834] space-y-0.5">
              <div className="px-1.5 text-[11px] font-medium text-[#7D8798]">
                Mobs &amp; Side Characters
              </div>
              {mobs.map((mob) => {
                const mSel = selection?.type === 'mob' && selection.mobId === mob.id;
                const mAnySel =
                  (selection?.type === 'mob' || selection?.type === 'mobBone') &&
                  selection.mobId === mob.id;
                const isMobExpanded = expandedMobs[mob.id] ?? mAnySel;
                const rDef = mob.rightHandItem
                  ? ASSET_CATALOG.find((a) => a.id === mob.rightHandItem?.assetId)
                  : null;
                const lDef = mob.leftHandItem
                  ? ASSET_CATALOG.find((a) => a.id === mob.leftHandItem?.assetId)
                  : null;
                return (
                  <div key={mob.id} className="space-y-0.5">
                    <div
                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${
                        mSel
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'text-[#C8D0DE] hover:bg-[#1E2430]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleMobExpand(mob.id)}
                        aria-label={`Toggle ${mob.name} limbs`}
                        className="p-0.5 text-[#8D97A8] hover:text-white"
                      >
                        {isMobExpanded ? (
                          <ChevronDown className="w-3 h-3" />
                        ) : (
                          <ChevronRight className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelection({ type: 'mob', mobId: mob.id })}
                        className="flex-1 flex items-center gap-1.5 text-left truncate text-[11px]"
                      >
                        <Skull className="w-3 h-3 text-lime-400 shrink-0" />
                        <span className="truncate">{mob.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateMob(mob.id)}
                        title={`Duplicate ${mob.name}`}
                        aria-label={`Duplicate ${mob.name}`}
                        className="p-0.5 text-[#6D7687] hover:text-white"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMob(mob.id, { visible: !mob.visible })}
                        aria-label={`Toggle ${mob.name} visibility`}
                        className="p-0.5 text-[#6D7687] hover:text-white"
                      >
                        {mob.visible ? (
                          <Eye className="w-2.5 h-2.5" />
                        ) : (
                          <EyeOff className="w-2.5 h-2.5 text-amber-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeMob(mob.id)}
                        aria-label={`Delete ${mob.name}`}
                        className="p-0.5 text-[#6D7687] hover:text-rose-400"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>

                    {isMobExpanded && (
                      <div className="pl-5 space-y-0.5">
                        {BONE_NAMES.map((bone) => {
                          const bSel =
                            selection?.type === 'mobBone' &&
                            selection.mobId === mob.id &&
                            selection.bone === bone;
                          return (
                            <button
                              key={bone}
                              type="button"
                              onClick={() =>
                                setSelection({ type: 'mobBone', mobId: mob.id, bone })
                              }
                              className={`w-full flex items-center justify-between px-1.5 py-0.5 rounded text-left text-[11px] ${
                                bSel
                                  ? 'bg-sky-500/20 text-sky-300 font-medium'
                                  : 'text-[#9AA4B5] hover:bg-[#1E2430] hover:text-white'
                              }`}
                            >
                              <span className="truncate">{BONE_LABELS[bone]}</span>
                            </button>
                          );
                        })}

                        {(
                          [
                            ['right', mob.rightHandItem, rDef] as const,
                            ['left', mob.leftHandItem, lDef] as const,
                          ] as const
                        ).map(([hand, eq, def]) =>
                          eq && def ? (
                            <div
                              key={hand}
                              className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#181D27] text-[#C8D0DE]"
                            >
                              <Sword className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                              <span className="flex-1 truncate text-[10px]">
                                {hand === 'right' ? 'R:' : 'L:'} {def.name}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateMobEquippedItem(mob.id, hand, {
                                    enchanted: !eq.enchanted,
                                  })
                                }
                                aria-label={`Enchant ${mob.name} ${def.name}`}
                                className={`p-0.5 rounded ${
                                  eq.enchanted
                                    ? 'text-purple-300 bg-purple-600/30'
                                    : 'text-[#6D7687] hover:text-purple-300'
                                }`}
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => equipMobItem(mob.id, hand, null)}
                                aria-label={`Unequip ${mob.name} ${def.name}`}
                                className="p-0.5 text-[#6D7687] hover:text-rose-400"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Breakable Blocks & 3D Beds (Destroy Stage Props) */}
          {breakableProps.length > 0 && (
            <div className="pt-1.5 mt-1 border-t border-[#222834] space-y-0.5">
              <div className="px-1.5 text-[11px] font-medium text-[#7D8798]">
                Breakable Beds &amp; Blocks
              </div>
              {breakableProps.map((prop) => {
                const pSel =
                  selection?.type === 'breakable' && selection.propId === prop.id;
                const pct =
                  prop.kind === 'tnt'
                    ? Math.round(prop.tntBlastProgress ?? 0)
                    : Math.round(
                        prop.destroyProgress ?? destroyStageToPercent(prop.destroyStage)
                      );
                return (
                  <div
                    key={prop.id}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${
                      pSel
                        ? 'bg-rose-500/20 text-rose-200'
                        : 'text-[#C8D0DE] hover:bg-[#1E2430]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelection({ type: 'breakable', propId: prop.id })
                      }
                      className="flex-1 flex items-center gap-1.5 text-left truncate text-[11px]"
                    >
                      {prop.kind === 'tnt' ? (
                        <Flame className="w-3 h-3 text-orange-400 shrink-0" />
                      ) : prop.kind === 'bed' ? (
                        <Bed className="w-3 h-3 text-rose-400 shrink-0" />
                      ) : (
                        <Hammer className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                      <span className="truncate">{prop.name}</span>
                      <span className="text-[9px] font-mono-num text-amber-300 shrink-0">
                        {pct}%
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBreakableProp(prop.id, { visible: !prop.visible })
                      }
                      aria-label={`Toggle ${prop.name} visibility`}
                      className="p-0.5 text-[#6D7687] hover:text-white"
                    >
                      {prop.visible ? (
                        <Eye className="w-2.5 h-2.5" />
                      ) : (
                        <EyeOff className="w-2.5 h-2.5 text-amber-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBreakableProp(prop.id)}
                      aria-label={`Delete ${prop.name}`}
                      className="p-0.5 text-[#6D7687] hover:text-rose-400"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Custom Model Groups & Cubes */}
          {(customGroups.length > 0 || customCubes.length > 0) && (
            <div className="pt-1.5 mt-1 border-t border-[#222834] space-y-0.5">
              <div className="px-1.5 text-[11px] font-medium text-[#7D8798]">
                Custom Model Elements
              </div>
              {customGroups.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between px-1.5 py-0.5 text-[11px] text-[#B8C1D1]"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Folder className="w-3 h-3 text-amber-400" />
                    {g.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteGroup(g.id)}
                    aria-label={`Delete group ${g.name}`}
                    className="p-0.5 text-[#6D7687] hover:text-rose-400"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
              {customCubes.map((cube) => {
                const cSel =
                  selection?.type === 'cube' && selection.cubeId === cube.id;
                return (
                  <div
                    key={cube.id}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${
                      cSel
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'text-[#B8C1D1] hover:bg-[#1E2430]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelection({ type: 'cube', cubeId: cube.id })
                      }
                      className="flex-1 flex items-center gap-1.5 text-left truncate text-[11px]"
                    >
                      <Box className="w-3 h-3 text-amber-400 shrink-0" />
                      <span className="truncate">{cube.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCube(cube.id, { visible: !cube.visible })
                      }
                      aria-label={`Toggle ${cube.name} visibility`}
                      className="p-0.5 text-[#6D7687] hover:text-white"
                    >
                      {cube.visible ? (
                        <Eye className="w-2.5 h-2.5" />
                      ) : (
                        <EyeOff className="w-2.5 h-2.5 text-amber-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCube(cube.id)}
                      aria-label={`Delete ${cube.name}`}
                      className="p-0.5 text-[#6D7687] hover:text-rose-400"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Imported Binary 3D Meshes (GLB/OBJ) */}
          {importedModels.filter((m) => !m.cubes || m.cubes.length === 0).length > 0 && (
            <div className="pt-1.5 mt-1 border-t border-[#222834] space-y-0.5">
              <div className="px-1.5 text-[11px] font-medium text-[#7D8798]">
                Imported 3D Meshes
              </div>
              {importedModels
                .filter((m) => !m.cubes || m.cubes.length === 0)
                .map((m) => {
                  const sel =
                    selection?.type === 'imported' &&
                    selection.importedId === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${
                        sel
                          ? 'bg-sky-500/20 text-sky-200'
                          : 'text-[#B8C1D1] hover:bg-[#1E2430]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelection({ type: 'imported', importedId: m.id })
                        }
                        className="flex-1 text-left truncate text-[11px]"
                      >
                        {m.name} ({m.format})
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteImportedModel(m.id)}
                        aria-label={`Delete ${m.name}`}
                        className="p-0.5 text-[#6D7687] hover:text-rose-400"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM HALF: Searchable Asset Library */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-2.5 pt-2.5 pb-2 space-y-2 border-b border-[#222834]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#D8DEE9]">Asset Library</h2>
            {(activeTab === 'weapons' ||
              activeTab === 'tools' ||
              activeTab === 'items' ||
              activeTab === 'guns' ||
              activeTab === 'blocks') && (
              <button
                type="button"
                onClick={() => setShowFavoritesOnly((v) => !v)}
                aria-label="Filter Favorites"
                className={`flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded ${
                  showFavoritesOnly
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-[#8D97A8] hover:text-white'
                }`}
              >
                <Star className="w-3 h-3" />
                Saved
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6D7687] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search weapons, mobs, skins, poses..."
              aria-label="Search Asset Library"
              className="w-full bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded pl-8 pr-7 py-1.5 text-xs text-[#E8ECF2] placeholder:text-[#5F6878] outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear Asset Search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7D8798] hover:text-white p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Instant cross-category match jumper when searching across tabs */}
          {query && crossTabMatches.length > 0 && (
            <div
              data-testid="cross-tab-search-matches"
              className="flex items-center flex-wrap gap-1 text-[10px] text-[#9AA4B5]"
            >
              <span className="text-[#7D8798]">Matches in:</span>
              {crossTabMatches.map((m) => (
                <button
                  key={m.tab}
                  type="button"
                  data-testid={`search-jump-${m.tab}`}
                  onClick={() => setActiveTab(m.tab)}
                  className="px-1.5 py-0.5 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 font-medium whitespace-nowrap"
                >
                  {m.label} ({m.count})
                </button>
              ))}
            </div>
          )}

          {/* Clean segmented category tabs */}
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Asset Categories">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => {
                  setActiveTab(t.id);
                  if (search) setSearch('');
                }}
                className={`px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-emerald-600 text-white font-medium'
                    : 'bg-[#1D222C] text-[#9AA4B5] hover:text-white hover:bg-[#252C3A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Asset Grid / List */}
        <div className="flex-1 overflow-y-auto p-2">
          {activeTab === 'blocks' && (
            <div className="mb-2 p-1.5 rounded bg-[#12151C] border border-[#272D3A] space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold text-amber-300">
                <span className="flex items-center gap-1">
                  <Hammer className="w-3 h-3" />
                  Breakable &amp; TNT Blast Props
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  data-testid="spawn-interactive-tnt-btn"
                  onClick={() => addInteractiveTntProp()}
                  className="px-1.5 py-1 text-[10px] font-medium bg-orange-950/70 hover:bg-orange-900/80 border border-orange-500/50 text-orange-200 rounded text-left truncate flex items-center gap-1"
                >
                  <Flame className="w-3 h-3 text-orange-400 shrink-0" />
                  + TNT Blast
                </button>
                <button
                  type="button"
                  data-testid="spawn-breaking-red-bed-btn"
                  onClick={() => addBreakableProp('bed', 'red_bed', 6)}
                  className="px-1.5 py-1 text-[10px] bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/40 text-rose-200 rounded text-left truncate"
                >
                  + Breaking Red Bed
                </button>
                <button
                  type="button"
                  onClick={() => addBreakableProp('bed', 'blue_bed', 6)}
                  className="px-1.5 py-1 text-[10px] bg-blue-950/60 hover:bg-blue-900/70 border border-blue-700/40 text-blue-200 rounded text-left truncate"
                >
                  + Breaking Blue Bed
                </button>
                <button
                  type="button"
                  onClick={() => addBreakableProp('block', 'obsidian', 6)}
                  className="px-1.5 py-1 text-[10px] bg-[#1C212E] hover:bg-[#252C3D] border border-[#2C3445] text-[#D8DEE9] rounded text-left truncate"
                >
                  + Break Obsidian
                </button>
              </div>
              <div
                className="flex flex-wrap gap-1 pt-1 border-t border-[#222834]"
                aria-label="Block Categories"
              >
                {[
                  'All',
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
                ].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`block-cat-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    onClick={() => setBlockCategoryFilter(cat)}
                    className={`px-1.5 py-0.5 text-[10px] rounded transition-colors ${
                      blockCategoryFilter === cat
                        ? 'bg-emerald-600 text-white font-medium'
                        : 'bg-[#1B202B] text-[#9AA4B5] hover:text-white hover:bg-[#252C3A]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'guns' && (
            <div
              className="mb-2 p-1.5 rounded bg-[#12151C] border border-[#272D3A] flex flex-wrap gap-1"
              aria-label="Firearm Categories"
            >
              {['All', 'Pistols', 'SMGs', 'Rifles', 'Shotguns', 'Snipers', 'Heavy'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  data-testid={`gun-cat-${cat.toLowerCase()}`}
                  onClick={() => setGunCategoryFilter(cat)}
                  className={`px-1.5 py-0.5 text-[10px] rounded transition-colors ${
                    gunCategoryFilter === cat
                      ? 'bg-emerald-600 text-white font-medium'
                      : 'bg-[#1B202B] text-[#9AA4B5] hover:text-white hover:bg-[#252C3A]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {activeMobObj &&
            (activeTab === 'weapons' ||
              activeTab === 'guns' ||
              activeTab === 'tools' ||
              activeTab === 'items') && (
              <div className="mb-2 px-2 py-1 rounded bg-emerald-950/50 border border-emerald-600/40 text-[10px] text-emerald-200 flex items-center justify-between">
                <span className="truncate">
                  Equipping to: <strong>{activeMobObj.name}</strong> (
                  {activeMobTargetHand === 'right' ? 'Right Hand' : 'Left Hand'})
                </span>
              </div>
            )}

          {!activeMobObj &&
            activeCharId &&
            (activeTab === 'weapons' ||
              activeTab === 'guns' ||
              activeTab === 'tools' ||
              activeTab === 'items' ||
              activeTab === 'blocks') && (
              <div
                data-testid="asset-target-hand-bar"
                className="mb-2 flex items-center justify-between gap-1 px-1.5 py-1 rounded bg-[#12151C] border border-[#252B38]"
              >
                <span className="text-[10px] text-[#8D97A8] shrink-0">Equip to:</span>
                <div className="flex items-center gap-0.5">
                  {(
                    [
                      ['auto', 'Auto'],
                      ['rightHand', 'R-Hand'],
                      ['leftHand', 'L-Hand'],
                      ['back', 'Back'],
                    ] as Array<['auto' | AttachmentLocation, string]>
                  ).map(([loc, lbl]) => (
                    <button
                      key={loc}
                      type="button"
                      data-testid={`equip-hand-${loc}`}
                      onClick={() => setTargetAttachHand(loc)}
                      className={`px-1.5 py-0.5 text-[10px] rounded transition-colors whitespace-nowrap ${
                        targetAttachHand === loc
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'text-[#9AA4B5] hover:text-white hover:bg-[#1E2431]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}

          {(activeTab === 'weapons' ||
            activeTab === 'guns' ||
            activeTab === 'tools' ||
            activeTab === 'items' ||
            activeTab === 'blocks') && (
            <div
              className="grid grid-cols-2 gap-1.5"
              data-asset-preview-ver={assetPreviewVersion}
            >
              {filteredCatalog.map((item) => {
                const isFav = favoriteAssetIds.includes(item.id);
                const previewUrl = getAssetPreviewDataUrl(
                  item,
                  officialTextureReg.itemTextures,
                  officialTextureReg.blockTextures
                );
                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData('application/x-ultraop-asset', item.id)
                    }
                    className="group relative flex flex-col bg-[#1B1F29] hover:bg-[#222836] border border-[#272D3A] hover:border-emerald-500/60 rounded p-1.5 transition-colors"
                  >
                    <button
                      type="button"
                      data-testid={`asset-card-${item.id}`}
                      onClick={() => {
                        if (activeMobId && item.category !== 'blocks') {
                          equipMobItem(activeMobId, activeMobTargetHand, item.id);
                        } else {
                          attachCatalogAsset(
                            item.id,
                            activeCharId,
                            targetAttachHand === 'auto' ? undefined : targetAttachHand
                          );
                        }
                      }}
                      className="flex flex-col items-start text-left w-full"
                    >
                      <div className="w-full h-11 rounded bg-[#12151C] mb-1 flex items-center justify-center relative overflow-hidden">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={item.name}
                            className={
                              item.category === 'guns'
                                ? 'w-full h-10 px-1 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]'
                                : 'w-9 h-9 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]'
                            }
                            style={
                              item.category === 'guns'
                                ? undefined
                                : { imageRendering: 'pixelated' }
                            }
                          />
                        ) : (
                          <div
                            className="w-5 h-5 rounded-[2px] border border-black/30"
                            style={{ backgroundColor: item.previewColor }}
                          />
                        )}
                        {item.supportsBlockState && (
                          <span className="absolute bottom-0.5 right-1 text-[9px] text-sky-400 font-mono-num">
                            State
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-[#E2E8F0] leading-tight line-clamp-1">
                        {item.name}
                      </span>
                      <span className="text-[10px] text-[#7D8798] mt-0.5 truncate w-full">
                        {item.subCategory}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteAsset(item.id)}
                      aria-label={`Favorite ${item.name}`}
                      className={`absolute top-1 right-1 p-0.5 rounded ${
                        isFav
                          ? 'text-amber-400'
                          : 'text-[#555E6F] opacity-0 group-hover:opacity-100 hover:text-amber-300'
                      }`}
                    >
                      <Star className="w-3 h-3" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                    {activeTab === 'blocks' && (
                      <div className="mt-1 flex gap-1">
                        {activeCharId && (
                          <button
                            type="button"
                            data-testid={`wear-head-${item.id}`}
                            onClick={() => equipHeadwear(activeCharId, item.id)}
                            title={`Wear ${item.name} over Character's head`}
                            className="flex-1 py-0.5 text-[10px] bg-[#141822] hover:bg-purple-600/25 border border-[#2B3242] hover:border-purple-500/50 text-purple-300 rounded transition-colors truncate"
                          >
                            + Head
                          </button>
                        )}
                        {item.shapeType !== 'head_dragon' &&
                          item.shapeType !== 'head_mob' &&
                          item.shapeType !== 'block_cross' && (
                            <button
                              type="button"
                              onClick={() =>
                                item.id === 'tnt'
                                  ? addInteractiveTntProp()
                                  : addBreakableProp(
                                      item.shapeType === 'block_bed' ? 'bed' : 'block',
                                      item.id,
                                      5
                                    )
                              }
                              title={`Spawn ${item.name} as a resizable breakable block`}
                              className="flex-1 py-0.5 text-[10px] bg-[#141822] hover:bg-amber-600/25 border border-[#2B3242] hover:border-amber-500/50 text-amber-300 rounded transition-colors truncate"
                            >
                              {item.id === 'tnt' ? '+ TNT' : '+ Break'}
                            </button>
                          )}
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredCatalog.length === 0 && (
                <div className="col-span-2 text-center py-6 text-xs text-[#7D8798]">
                  No matching assets found.
                </div>
              )}
            </div>
          )}

          {activeTab === 'mobs' && (
            <div className="space-y-2" data-mob-preview-ver={mobPreviewVersion}>
              {/* Category Filter Strip */}
              <div className="flex items-center justify-between gap-1">
                <div className="flex flex-wrap gap-1">
                  {(['All', 'Baby', 'Hostile', 'Neutral', 'Passive', 'Boss'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      data-testid={`mob-filter-${cat.toLowerCase()}`}
                      onClick={() => setMobCategoryFilter(cat)}
                      className={`px-1.5 py-0.5 text-[10px] rounded border transition-colors ${
                        mobCategoryFilter === cat
                          ? cat === 'Baby'
                            ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-medium'
                            : 'bg-emerald-600/25 border-emerald-500 text-emerald-300 font-medium'
                          : 'bg-[#14171F] border-[#262C39] text-[#8D97A8] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <span
                  data-testid="mob-library-count"
                  className="text-[10px] font-mono-num text-[#7D8798] shrink-0"
                >
                  {filteredMobs.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5" data-testid="mob-library-grid">
                {filteredMobs.map((entry) => {
                  const { mob, isBaby, displayName, displayHeight } = entry;
                  const fullBodyPreview = getMobFullBodyPreviewUrl(mob.type, isBaby);
                  return (
                    <button
                      key={`${mob.type}-${isBaby ? 'baby' : 'adult'}`}
                      type="button"
                      data-testid={isBaby ? `spawn-baby-mob-${mob.type}` : `spawn-mob-${mob.type}`}
                      onClick={() => addMob(mob.type, { isBaby })}
                      title={`${displayName} — Official Height: ${displayHeight}b · ${mob.maxHealth} HP`}
                      className="flex flex-col items-start bg-[#1B1F29] hover:bg-[#222836] border border-[#272D3A] hover:border-emerald-500/60 rounded p-1.5 text-left transition-colors"
                    >
                      <div className="w-full h-20 rounded bg-[#10131A] mb-1.5 flex items-center justify-center overflow-hidden relative">
                        {fullBodyPreview ? (
                          <img
                            src={fullBodyPreview}
                            alt={`${displayName} full body`}
                            className="w-[74px] h-[74px] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full border-2 border-[#2A3244] border-t-emerald-400 animate-spin" />
                        )}
                        <span className="absolute top-1 right-1 px-1 py-[1px] text-[9px] font-mono-num bg-black/55 text-[#B4BECE] rounded">
                          {displayHeight}b
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-[#E2E8F0] leading-tight line-clamp-1 w-full">
                        {displayName}
                      </span>
                      <span className="text-[10px] text-[#7D8798] mt-0.5 flex items-center justify-between w-full">
                        <span>{isBaby ? `Baby · ${mob.category}` : mob.category}</span>
                        <span className="font-mono-num text-[#9AA4B5]">{mob.maxHealth} HP</span>
                      </span>
                    </button>
                  );
                })}
                {filteredMobs.length === 0 && (
                  <div className="col-span-2 text-center py-6 text-xs text-[#7D8798]">
                    No matching mobs found.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'skins' && (
            <div className="space-y-2" data-skin-avatar-ver={skinAvatarVersion}>
              <button
                type="button"
                onClick={() => setActiveModal('skin-studio')}
                className="w-full py-1.5 px-2 text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded"
              >
                Import Custom Skin PNG...
              </button>

              {/* Live Mojang Username Fetch & Permanent Save */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const uname = mojangUsernameInput.trim();
                  if (!uname || fetchingSkin) return;
                  setFetchingSkin(true);
                  try {
                    const res = await importMojangPlayerSkin(uname, activeCharId);
                    if (res.ok) setMojangUsernameInput('');
                  } finally {
                    setFetchingSkin(false);
                  }
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  value={mojangUsernameInput}
                  onChange={(e) => setMojangUsernameInput(e.target.value)}
                  placeholder="Java username (e.g. UltraOP)"
                  aria-label="Fetch Mojang Skin by Username"
                  data-testid="mojang-username-input"
                  className="flex-1 min-w-0 bg-[#111318] border border-[#272D3A] focus:border-sky-500 rounded px-2 py-1 text-[11px] text-[#E8ECF2] placeholder:text-[#5F6878] outline-none"
                />
                <button
                  type="submit"
                  disabled={fetchingSkin || !mojangUsernameInput.trim()}
                  data-testid="mojang-username-fetch-btn"
                  title="Fetch official Mojang skin & save permanently"
                  className="px-2 py-1 text-[11px] font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded flex items-center gap-1 shrink-0 transition-colors"
                >
                  {fetchingSkin ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Download className="w-3 h-3" />
                  )}
                  Save
                </button>
              </form>

              <div className="grid grid-cols-2 gap-1.5" data-testid="skin-library-grid">
                {filteredSkins.map((sk) => {
                  const headAvatar = getSkinHeadPreviewDataUrl(sk.dataUrl);
                  const ytTag = youtuberTagMap.get(sk.id);
                  const isCustomSaved = !sk.builtIn;
                  return (
                    <div
                      key={sk.id}
                      className="group relative flex flex-col bg-[#1B1F29] hover:bg-[#222836] border border-[#272D3A] hover:border-sky-500/60 rounded p-1.5 transition-colors"
                    >
                      <button
                        type="button"
                        data-testid={`skin-card-${sk.id}`}
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData('application/x-ultraop-skin', sk.id)
                        }
                        onClick={() =>
                          activeCharId && applySkinToCharacter(activeCharId, sk.id)
                        }
                        className="flex flex-col items-center text-left w-full"
                      >
                        <div className="w-full h-14 rounded bg-[#111318] mb-1.5 flex items-center justify-center relative overflow-hidden">
                          <img
                            src={headAvatar ?? sk.dataUrl}
                            alt={sk.name}
                            className="w-11 h-11 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                            style={{ imageRendering: 'pixelated' }}
                          />
                          {(ytTag || isCustomSaved) && (
                            <span
                              className={`absolute bottom-0.5 left-1 px-1 py-[1px] text-[8px] font-medium rounded ${
                                isCustomSaved
                                  ? 'bg-emerald-600/80 text-white'
                                  : 'bg-black/65 text-sky-300'
                              }`}
                            >
                              {isCustomSaved ? 'Saved' : ytTag}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-[#E2E8F0] truncate w-full text-center">
                          {sk.name}
                        </span>
                        <span className="text-[10px] text-[#7D8798]">
                          {sk.variant === 'slim' ? 'Slim 3px' : 'Classic 4px'}
                        </span>
                      </button>
                      {isCustomSaved && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSkin(sk.id);
                          }}
                          title={`Delete saved skin ${sk.name}`}
                          aria-label={`Delete saved skin ${sk.name}`}
                          className="absolute top-1 right-1 p-0.5 rounded bg-black/50 text-[#8D97A8] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'poses' && (
            <div className="space-y-2">
              <div className="sticky top-0 z-10 bg-[#14171F] pb-2 -mt-2 pt-2 border-b border-[#222834] space-y-1.5">
              {/* Solo / Duet / Trio / Crowd / Vs Mobs Filter Tabs */}
              <div className="grid grid-cols-5 gap-1" role="tablist" aria-label="Pose Group Type">
                {(
                  [
                    { id: 'Solo', label: 'Solo' },
                    { id: 'Duet', label: 'Duet' },
                    { id: 'Trio', label: 'Trio' },
                    { id: 'Crowd', label: 'Crowd' },
                    { id: 'Vs Mobs', label: 'Vs Mobs' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={poseGroupFilter === tab.id}
                    data-testid={`pose-tab-${tab.id.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => setPoseGroupFilter(tab.id)}
                    className={`px-1 py-1 text-[10px] rounded border transition-colors whitespace-nowrap ${
                      poseGroupFilter === tab.id
                        ? tab.id === 'Vs Mobs'
                          ? 'bg-sky-600/25 border-sky-500 text-sky-300 font-medium'
                          : 'bg-emerald-600/25 border-emerald-500 text-emerald-300 font-medium'
                        : 'bg-[#14171F] border-[#262C39] text-[#8D97A8] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Mode Switch (Replace vs + Add to Existing Scene) + Sequential Checkout Bar */}
              <div className="p-2 bg-[#141821] border border-[#252C3A] rounded space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center bg-[#0F1219] border border-[#242B38] rounded p-0.5">
                    <button
                      type="button"
                      data-testid="pose-mode-replace"
                      onClick={() => setPoseApplyMode('replace')}
                      className={`px-2 py-0.5 text-[10px] rounded transition-colors ${
                        poseApplyMode === 'replace'
                          ? 'bg-emerald-600 text-white font-medium'
                          : 'text-[#8D97A8] hover:text-white'
                      }`}
                    >
                      Checkout
                    </button>
                    <button
                      type="button"
                      data-testid="pose-mode-add"
                      onClick={() => setPoseApplyMode('add')}
                      title="Keep existing characters/mobs and add new pose beside them"
                      className={`px-2 py-0.5 text-[10px] rounded transition-colors flex items-center gap-0.5 whitespace-nowrap ${
                        poseApplyMode === 'add'
                          ? 'bg-sky-600 text-white font-medium'
                          : 'text-[#8D97A8] hover:text-white'
                      }`}
                    >
                      <Plus className="w-2.5 h-2.5 shrink-0" />
                      Add
                    </button>
                  </div>

                  {/* Prev / Next One-by-One Pose Checkout Navigator */}
                  {(() => {
                    const list = poseGroupFilter === 'Solo' ? allPoses : filteredScenePoses;
                    const currentId =
                      poseGroupFilter === 'Solo' ? activeSoloPoseId : activeScenePoseId;
                    const currentIdx = list.findIndex((item) => item.id === currentId);
                    const stepPose = (delta: -1 | 1) => {
                      if (list.length === 0) return;
                      const nextIdx =
                        currentIdx < 0
                          ? delta > 0
                            ? 0
                            : list.length - 1
                          : (currentIdx + delta + list.length) % list.length;
                      const target = list[nextIdx];
                      if (!target) return;
                      if (poseGroupFilter === 'Solo') {
                        setActiveSoloPoseId(target.id);
                        if (activeCharId) {
                          applyPosePreset(activeCharId, target.id, {
                            variantIndex: activePoseVariant,
                            addNewCharacter: false,
                          });
                        }
                      } else {
                        setActiveScenePoseId(target.id);
                        applyMultiCharacterScenePose(target.id, {
                          mode: 'replace',
                          variantIndex: activePoseVariant,
                        });
                      }
                    };
                    return (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid="pose-checkout-prev"
                          aria-label="Previous Pose"
                          title="Check out previous pose"
                          onClick={() => stepPose(-1)}
                          className="p-1 rounded bg-[#1B202B] hover:bg-[#272F40] border border-[#2B3344] text-[#CBD5E1] hover:text-white"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <span
                          data-testid="pose-checkout-counter"
                          className="text-[10px] font-mono-num text-[#9AA4B5] min-w-[34px] text-center"
                        >
                          {list.length === 0
                            ? '0/0'
                            : `${currentIdx >= 0 ? currentIdx + 1 : 0}/${list.length}`}
                        </span>
                        <button
                          type="button"
                          data-testid="pose-checkout-next"
                          aria-label="Next Pose"
                          title="Check out next pose"
                          onClick={() => stepPose(1)}
                          className="p-1 rounded bg-[#1B202B] hover:bg-[#272F40] border border-[#2B3344] text-[#CBD5E1] hover:text-white"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })()}
                </div>

                {/* 4 Curated Style Variations Inside Every Pose */}
                <div className="flex items-center gap-1" role="group" aria-label="Pose Style Variations">
                  <span className="text-[9px] text-[#7D8798] uppercase tracking-wider shrink-0">
                    Style
                  </span>
                  <div className="grid grid-cols-4 gap-1 flex-1">
                    {POSE_VARIANT_OPTIONS.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        data-testid={`pose-variant-${v.index}`}
                        title={v.description}
                        onClick={() => {
                          setActivePoseVariant(v.index);
                          if (poseGroupFilter === 'Solo' && activeSoloPoseId && activeCharId) {
                            applyPosePreset(activeCharId, activeSoloPoseId, {
                              variantIndex: v.index,
                              addNewCharacter: false,
                            });
                          } else if (poseGroupFilter !== 'Solo' && activeScenePoseId) {
                            applyMultiCharacterScenePose(activeScenePoseId, {
                              mode: 'replace',
                              variantIndex: v.index,
                            });
                          }
                        }}
                        className={`py-0.5 text-[10px] rounded border transition-colors ${
                          activePoseVariant === v.index
                            ? 'bg-amber-600/30 border-amber-500 text-amber-200 font-semibold'
                            : 'bg-[#1B202B] border-[#293040] text-[#9AA4B5] hover:text-white'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              </div>

              {poseGroupFilter === 'Solo' ? (
                <div className="space-y-1.5">
                  <div
                    className="flex flex-wrap gap-1 pb-1 border-b border-[#222834]"
                    aria-label="Solo Pose Category"
                  >
                    {(
                      ['All', 'SMP Thumbnail', 'Combat', 'Action', 'Holding', 'Basic'] as const
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        data-testid={`solo-pose-cat-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                        onClick={() => setSoloPoseCategory(cat)}
                        className={`px-1.5 py-0.5 text-[10px] rounded transition-colors ${
                          soloPoseCategory === cat
                            ? cat === 'SMP Thumbnail'
                              ? 'bg-amber-600 text-white font-semibold'
                              : 'bg-emerald-600 text-white font-medium'
                            : 'bg-[#1B202B] text-[#9AA4B5] hover:text-white hover:bg-[#252C3A]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    {allPoses.map((pose) => {
                      const isActive = activeSoloPoseId === pose.id;
                      return (
                        <div
                          key={pose.id}
                          className={`flex items-center gap-1 rounded border transition-colors ${
                            isActive
                              ? 'bg-emerald-950/35 border-emerald-500/70'
                              : 'bg-[#1B1F29] hover:bg-[#232A38] border-[#262C38] hover:border-emerald-500/50'
                          }`}
                        >
                          <button
                            type="button"
                            data-testid={`solo-pose-${pose.id}`}
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData('application/x-ultraop-pose', pose.id)
                            }
                            onClick={() => {
                              setActiveSoloPoseId(pose.id);
                              if (activeCharId) {
                                applyPosePreset(activeCharId, pose.id, {
                                  variantIndex: activePoseVariant,
                                  addNewCharacter: poseApplyMode === 'add',
                                });
                              }
                            }}
                            className="flex-1 min-w-0 flex items-center justify-between px-2 py-1.5 text-left"
                          >
                            <span className="text-xs text-[#E2E8F0] truncate">{pose.name}</span>
                            <span
                              className={`text-[10px] shrink-0 ml-1.5 ${
                                pose.category === 'SMP Thumbnail'
                                  ? 'text-amber-300 font-medium'
                                  : 'text-[#7D8798]'
                              }`}
                            >
                              {pose.category}
                            </span>
                          </button>
                          <button
                            type="button"
                            data-testid={`add-solo-pose-${pose.id}`}
                            title={`Add new character with "${pose.name}" pose beside current scene`}
                            aria-label={`Add character with ${pose.name} pose`}
                            onClick={() => {
                              setActiveSoloPoseId(pose.id);
                              if (activeCharId) {
                                applyPosePreset(activeCharId, pose.id, {
                                  variantIndex: activePoseVariant,
                                  addNewCharacter: true,
                                });
                              }
                            }}
                            className="px-1.5 py-1 mr-1 text-[10px] rounded bg-sky-600/20 hover:bg-sky-600/40 border border-sky-500/40 text-sky-300 shrink-0"
                          >
                            +Add
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5" data-testid="scene-poses-list">
                  {filteredScenePoses.map((pose) => {
                    const isActive = activeScenePoseId === pose.id;
                    const mobCount = pose.mobs?.length ?? 0;
                    return (
                      <div
                        key={pose.id}
                        className={`rounded border transition-colors ${
                          isActive
                            ? 'bg-emerald-950/35 border-emerald-500/75'
                            : 'bg-[#1B1F29] hover:bg-[#232A38] border-[#262C38] hover:border-emerald-500/60'
                        }`}
                      >
                        <div className="flex items-start gap-1 p-2">
                          <button
                            type="button"
                            data-testid={`scene-pose-${pose.id}`}
                            onClick={() => {
                              setActiveScenePoseId(pose.id);
                              applyMultiCharacterScenePose(pose.id, {
                                mode: poseApplyMode,
                                variantIndex: activePoseVariant,
                              });
                            }}
                            className="flex-1 min-w-0 flex flex-col gap-1 text-left"
                          >
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span className="text-xs font-medium text-[#E8ECF2] truncate flex items-center gap-1.5">
                                {pose.category === 'Vs Mobs' ? (
                                  <Skull className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                ) : (
                                  <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                )}
                                <span className="truncate">{pose.name}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-[9px] font-mono-num px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-700/40 text-emerald-300">
                                {pose.members.length} {pose.members.length === 1 ? 'hero' : 'chars'}
                              </span>
                              {mobCount > 0 && (
                                <span className="text-[9px] font-mono-num px-1.5 py-0.5 rounded bg-sky-950/70 border border-sky-600/50 text-sky-300">
                                  +{mobCount} {mobCount === 1 ? 'mob' : 'mobs'}
                                </span>
                              )}
                              {pose.recommendedArmyCrowdCount && pose.recommendedArmyCrowdCount > 0 && (
                                <span className="text-[9px] font-mono-num px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-600/50 text-amber-300">
                                  +{pose.recommendedArmyCrowdCount} Army
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-[#8D97A8] leading-snug">
                              {pose.subtitle}
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid={`add-scene-pose-${pose.id}`}
                            title={`Add "${pose.name}" to your current scene without resetting`}
                            aria-label={`Add ${pose.name} to current scene`}
                            onClick={() => {
                              setActiveScenePoseId(pose.id);
                              applyMultiCharacterScenePose(pose.id, {
                                mode: 'add',
                                variantIndex: activePoseVariant,
                              });
                            }}
                            className="px-1.5 py-1 text-[10px] font-medium rounded bg-sky-600/20 hover:bg-sky-600/40 border border-sky-500/45 text-sky-200 shrink-0 mt-0.5"
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {filteredScenePoses.length === 0 && (
                    <div className="text-center py-5 text-xs text-[#7D8798]">
                      No matching group poses found.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'packs' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setActiveModal('importer')}
                className="w-full py-1.5 px-2 text-xs font-medium bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/40 rounded"
              >
                Import Minecraft JAR / Pack / Model...
              </button>
              {resourcePacks.length === 0 ? (
                <p className="text-[11px] text-[#7D8798] leading-relaxed px-1">
                  No local Vanilla JAR or Resource Packs loaded yet. Import your locally installed Minecraft client JAR or custom pack ZIP to browse and override vanilla models and glint textures.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {resourcePacks.map((pack) => (
                    <div
                      key={pack.id}
                      className="p-2 bg-[#1B1F29] border border-[#272D3A] rounded text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#E2E8F0] truncate">
                          {pack.name}
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono-num">
                          P{pack.priority}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#8D97A8]">
                        {pack.minecraftVersion} · {pack.assetCount} indexed
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
