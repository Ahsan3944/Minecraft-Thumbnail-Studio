import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Bed,
  Blocks,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FilePlus2,
  Flame,
  FolderUp,
  Frame,
  Image as ImageIcon,
  Layers,
  MapPin,
  MousePointer2,
  Move,
  Paintbrush,
  PanelBottom,
  PanelRight,
  PlusSquare,
  RotateCw,
  Save,
  Search,
  Shuffle,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  ATMOSPHERE_PRESETS,
  BG_BLOCK_CATEGORIES,
  BG_BLOCK_PALETTE,
  createDefaultAtmosphere,
  createDefaultBackdropImage,
  generateScenicBackdropDataUrl,
  getExportDimensionsForAspect,
  SKY_PRESET_CONFIGS,
  type BgBlockCategory,
} from '../engine/backgroundBuilder';
import { ETHEREAL_POSE_SPOTS } from '../engine/etherealWorldSets';
import { buildOfficialTextureRegistry } from '../engine/resourcePackImporter';
import { getBedPreviewDataUrl, isBedAssetId } from '../engine/destroyStageEngine';
import { getAssetPreviewDataUrl, getCatalogAssetById } from '../engine/assetCatalog';
import { SMOKE_COLOR_SWATCHES } from '../engine/cameraAndGroupUtils';
import type {
  ArmyArmorStyle,
  ArmyFormationStyle,
  ArmySkinStyle,
  ArmyWeaponStyle,
  AtmosphereBlendMode,
  BackgroundBrushSize,
  BackgroundSetGroup,
  BackgroundSkyPreset,
  BackgroundToolMode,
  CameraFrameAspect,
  CameraGridStyle,
  ExportQualityTier,
} from '../types/studio';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

const BG_SET_GROUPS: Array<{ id: 'all' | BackgroundSetGroup; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'The Ethereal', label: 'The Ethereal' },
  { id: 'Viral SMP', label: 'Viral SMP' },
  { id: 'PvP & Traps', label: 'PvP & Traps' },
  { id: 'Cinematic', label: 'Cinematic' },
  { id: 'Basic Sets', label: 'Basic' },
  { id: 'Saved', label: 'Saved' },
];

type BgStudioTab = 'worlds' | 'import' | 'blocks' | 'sky' | 'render';

export const BackgroundBuilderBar: React.FC = () => {
  const importRef = useRef<HTMLInputElement | null>(null);
  const backdropUploadRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<BgStudioTab>('worlds');
  const [setGroupFilter, setSetGroupFilter] = useState<'all' | BackgroundSetGroup>('all');
  const [blockCategory, setBlockCategory] = useState<'all' | BgBlockCategory>('all');
  const [search, setSearch] = useState('');
  const [saveSetName, setSaveSetName] = useState('');
  const [busyExport, setBusyExport] = useState(false);
  const [dragHoverSchematic, setDragHoverSchematic] = useState(false);
  const [dragHoverImage, setDragHoverImage] = useState(false);

  const backgroundWorld = useStudioStore((s) => s.backgroundWorld);
  const savedBackgroundSets = useStudioStore((s) => s.savedBackgroundSets);
  const activeBackgroundSetId = useStudioStore((s) => s.activeBackgroundSetId);
  const activeEtherealSpotId = useStudioStore((s) => s.activeEtherealSpotId);
  const hideCharactersInBgMode = useStudioStore((s) => s.hideCharactersInBgMode);
  const bgToolMode = useStudioStore((s) => s.bgToolMode);
  const bgSelectedBlockId = useStudioStore((s) => s.bgSelectedBlockId);
  const bgBrushSize = useStudioStore((s) => s.bgBrushSize);
  const bgDrawerMinimized = useStudioStore((s) => s.bgDrawerMinimized);
  const bgDrawerDock = useStudioStore((s) => s.bgDrawerDock);
  const bgDrawerSize = useStudioStore((s) => s.bgDrawerSize);
  const cameraFrame = useStudioStore((s) => s.cameraFrame);
  const resourcePacks = useStudioStore((s) => s.resourcePacks);
  const viewportBridge = useStudioStore((s) => s.viewportBridge);

  const setWorkspaceMode = useStudioStore((s) => s.setWorkspaceMode);
  const setBgDrawerMinimized = useStudioStore((s) => s.setBgDrawerMinimized);
  const setBgDrawerDock = useStudioStore((s) => s.setBgDrawerDock);
  const setBgDrawerSize = useStudioStore((s) => s.setBgDrawerSize);
  const toggleHideCharactersInBgMode = useStudioStore((s) => s.toggleHideCharactersInBgMode);
  const saveCurrentAsBackgroundSet = useStudioStore((s) => s.saveCurrentAsBackgroundSet);
  const loadBackgroundSet = useStudioStore((s) => s.loadBackgroundSet);
  const applyEtherealPoseSpot = useStudioStore((s) => s.applyEtherealPoseSpot);
  const loadRandomEtherealSet = useStudioStore((s) => s.loadRandomEtherealSet);
  const importSchematicFile = useStudioStore((s) => s.importSchematicFile);
  const transformBackgroundWorld = useStudioStore((s) => s.transformBackgroundWorld);
  const moveCharactersToBackgroundFront = useStudioStore((s) => s.moveCharactersToBackgroundFront);
  const duplicateBackgroundSet = useStudioStore((s) => s.duplicateBackgroundSet);
  const deleteBackgroundSet = useStudioStore((s) => s.deleteBackgroundSet);
  const createNewBlankBackgroundSet = useStudioStore((s) => s.createNewBlankBackgroundSet);
  const addBreakableProp = useStudioStore((s) => s.addBreakableProp);
  const addInteractiveTntProp = useStudioStore((s) => s.addInteractiveTntProp);
  const setBgToolMode = useStudioStore((s) => s.setBgToolMode);
  const setBgSelectedBlockId = useStudioStore((s) => s.setBgSelectedBlockId);
  const setBgBrushSize = useStudioStore((s) => s.setBgBrushSize);
  const setBgSkyPreset = useStudioStore((s) => s.setBgSkyPreset);
  const updateBgSkyOptions = useStudioStore((s) => s.updateBgSkyOptions);
  const setBackgroundArmyCrowdCount = useStudioStore((s) => s.setBackgroundArmyCrowdCount);
  const updateBackgroundArmyOptions = useStudioStore((s) => s.updateBackgroundArmyOptions);
  const toggleBgVisible = useStudioStore((s) => s.toggleBgVisible);
  const setNetherPortalLit = useStudioStore((s) => s.setNetherPortalLit);
  const setNetherPortalGlow = useStudioStore((s) => s.setNetherPortalGlow);
  const setBgName = useStudioStore((s) => s.setBgName);
  const clearBgBlocks = useStudioStore((s) => s.clearBgBlocks);
  const importBackgroundJson = useStudioStore((s) => s.importBackgroundJson);
  const exportBackgroundJson = useStudioStore((s) => s.exportBackgroundJson);
  const updateBackdropImage = useStudioStore((s) => s.updateBackdropImage);
  const clearBackdropImage = useStudioStore((s) => s.clearBackdropImage);
  const updateAtmosphere = useStudioStore((s) => s.updateAtmosphere);
  const applyAtmospherePreset = useStudioStore((s) => s.applyAtmospherePreset);
  const updateCameraFrame = useStudioStore((s) => s.updateCameraFrame);
  const setActiveModal = useStudioStore((s) => s.setActiveModal);
  const notify = useStudioStore((s) => s.notify);

  const isSideDock = bgDrawerDock === 'right';
  const backdropImage = backgroundWorld.backdropImage ?? createDefaultBackdropImage();
  const atmosphere = backgroundWorld.atmosphere ?? createDefaultAtmosphere();
  const portalLit = backgroundWorld.netherPortalLit ?? true;
  const portalGlow = backgroundWorld.netherPortalGlow ?? 1.0;
  const hasPortalBlocks = useMemo(
    () => backgroundWorld.blocks.some((b) => b.blockId === 'nether_portal'),
    [backgroundWorld.blocks]
  );
  const exportDims = getExportDimensionsForAspect(cameraFrame.aspect, cameraFrame.targetQuality);

  const paletteItems = useMemo(() => {
    const reg = buildOfficialTextureRegistry(resourcePacks);
    const knownIds = new Set(BG_BLOCK_PALETTE.map((b) => b.id));
    const texAliasMap: Record<string, string> = {
      lava_block: 'lava_still',
      water_block: 'water_still',
      magma_block: 'magma',
      snow_block: 'snow',
      lantern: 'lantern_block',
      soul_lantern: 'soul_lantern_block',
      redstone_lamp: 'redstone_lamp_on',
      copper_bulb: 'copper_bulb_lit',
      ochre_froglight: 'ochre_froglight_side',
      verdant_froglight: 'verdant_froglight_side',
      pearlescent_froglight: 'pearlescent_froglight_side',
      moss_carpet: 'moss_block',
    };
    const items: Array<{
      id: string;
      name: string;
      category: BgBlockCategory;
      swatch: string;
      accent: string;
      officialTexUrl?: string;
    }> = BG_BLOCK_PALETTE.map((b) => {
      const catDef = getCatalogAssetById(b.id);
      const aliasedKey = texAliasMap[b.id] ?? b.id;
      const texUrl = isBedAssetId(b.id)
        ? getBedPreviewDataUrl(b.id)
        : reg.blockTextures[aliasedKey] ||
          reg.blockTextures[b.id] ||
          reg.blockTextures[`${b.id}_front`] ||
          reg.blockTextures[`${b.id}_side`] ||
          reg.blockTextures[`${b.id}_top`] ||
          (catDef ? getAssetPreviewDataUrl(catDef, reg.itemTextures, reg.blockTextures) : '');
      return {
        id: b.id,
        name: b.name,
        category: b.category,
        swatch: b.swatch,
        accent: b.accent,
        officialTexUrl: texUrl || undefined,
      };
    });

    const aliasSkip = new Set(['magma', 'snow', 'redstone_lamp_on', 'copper_bulb_lit', 'beehive_end', 'wet_sponge']);
    for (const [texKey, url] of Object.entries(reg.blockTextures)) {
      if (knownIds.has(texKey) || aliasSkip.has(texKey)) continue;
      if (/(top|bottom|side|front|back|end$|_lit$|_on$|overlay|stage_|flow|still|door_|trapdoor|rail)/.test(texKey)) {
        continue;
      }
      const pretty = texKey
        .split('_')
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ');
      items.push({
        id: texKey,
        name: pretty,
        category: 'Utility',
        swatch: '#64748B',
        accent: '#334155',
        officialTexUrl: url,
      });
    }

    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (blockCategory !== 'all' && it.category !== blockCategory) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [resourcePacks, search, blockCategory]);

  const safeBgName = (backgroundWorld.name || 'minecraft_backdrop').replace(/[^a-z0-9_-]/gi, '_');

  const processSchematicOrBgFile = async (file: File) => {
    try {
      const lower = file.name.toLowerCase();
      if (
        lower.endsWith('.schem') ||
        lower.endsWith('.schematic') ||
        lower.endsWith('.litematic') ||
        lower.endsWith('.mca')
      ) {
        const buf = await file.arrayBuffer();
        const res = await importSchematicFile(buf, file.name);
        notify(res.message, res.ok ? 'success' : 'error');
      } else {
        const text = await file.text();
        const res = importBackgroundJson(text);
        notify(res.message, res.ok ? 'success' : 'error');
      }
    } catch {
      notify('Could not read schematic or background file.', 'error');
    }
  };

  const handleImportBgFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSchematicOrBgFile(file);
    e.target.value = '';
  };

  const processBackdropImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      notify('Please choose a PNG, JPG, or WebP background image.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateBackdropImage({
        dataUrl: String(reader.result),
        name: file.name,
      });
      notify(`Loaded custom background image "${file.name}"`, 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleBackdropImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processBackdropImageFile(file);
    e.target.value = '';
  };

  const handleApplyScenicBackdrop = (
    theme: 'sunset_peaks' | 'emerald_valley' | 'nether_glow',
    label: string
  ) => {
    const url = generateScenicBackdropDataUrl(theme);
    if (!url) return;
    updateBackdropImage({
      dataUrl: url,
      name: label,
      blur: 8,
      scale: 1.12,
      parallax: 0.4,
    });
    notify(`Loaded "${label}" backdrop behind 3D blocks`, 'success');
  };

  const handleExportBgJson = () => {
    const json = exportBackgroundJson();
    downloadBlob(new Blob([json], { type: 'application/json' }), `${safeBgName}.uobg.json`);
    notify(`Exported standalone background "${safeBgName}.uobg.json"`, 'success');
  };

  const handleExportBgGlb = async () => {
    if (!viewportBridge) return;
    if (backgroundWorld.blocks.length === 0) {
      notify('Place or import blocks before exporting a 3D mesh.', 'error');
      return;
    }
    setBusyExport(true);
    const blob = await viewportBridge.exportBackgroundGLB(true);
    setBusyExport(false);
    if (blob) {
      downloadBlob(blob, `${safeBgName}.glb`);
      notify(`Exported background 3D mesh "${safeBgName}.glb"`, 'success');
    }
  };

  const handleExportBgObj = () => {
    if (!viewportBridge) return;
    if (backgroundWorld.blocks.length === 0) {
      notify('Place or import blocks before exporting OBJ.', 'error');
      return;
    }
    const objText = viewportBridge.exportBackgroundOBJ();
    if (objText) {
      downloadBlob(new Blob([objText], { type: 'text/plain' }), `${safeBgName}.obj`);
      notify(`Exported background OBJ "${safeBgName}.obj"`, 'success');
    }
  };

  const handleExportLayerPng = async (layer: 'background_only' | 'character_cutout' | 'full') => {
    if (!viewportBridge) return;
    setBusyExport(true);
    const { width, height } = exportDims;
    const url = await viewportBridge.exportTransparentPng({
      width,
      height,
      transparent: layer === 'character_cutout' ? true : backgroundWorld.skyPreset === 'transparent',
      layer,
    });
    setBusyExport(false);
    if (url) {
      const tag =
        layer === 'background_only'
          ? 'background'
          : layer === 'character_cutout'
            ? 'character'
            : 'full_scene';
      downloadDataUrl(url, `${safeBgName}_${tag}_${cameraFrame.targetQuality}.png`);
      notify(
        `Exported ${cameraFrame.targetQuality.toUpperCase()} (${width}×${height}) ${tag} PNG`,
        'success'
      );
    }
  };

  const handleExportBothSeparate = async () => {
    if (!viewportBridge) return;
    setBusyExport(true);
    const { width, height } = exportDims;
    const bgUrl = await viewportBridge.exportTransparentPng({
      width,
      height,
      transparent: false,
      layer: 'background_only',
    });
    const charUrl = await viewportBridge.exportTransparentPng({
      width,
      height,
      transparent: true,
      layer: 'character_cutout',
    });
    setBusyExport(false);
    if (bgUrl) {
      downloadDataUrl(bgUrl, `${safeBgName}_background_${cameraFrame.targetQuality}.png`);
    }
    if (charUrl) {
      downloadDataUrl(charUrl, `${safeBgName}_character_${cameraFrame.targetQuality}.png`);
    }
    notify(
      `Exported BOTH ${cameraFrame.targetQuality.toUpperCase()} (${width}×${height}) Background + Character PNGs!`,
      'success'
    );
  };

  const hiddenInputs = (
    <>
      <input
        ref={importRef}
        type="file"
        accept=".litematic,.schem,.schematic,.mca,.uobg.json,.json"
        onChange={handleImportBgFile}
        className="hidden"
      />
      <input
        ref={backdropUploadRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleBackdropImageUpload}
        className="hidden"
      />
    </>
  );

  // SLIM 1-ROW MINIMIZED BAR (Bottom-docked minimized state — leaves 92%+ screen space for the 3D scene!)
  if (!isSideDock && bgDrawerMinimized) {
    return (
      <section
        aria-label="Minecraft Background Studio (Minimized)"
        data-testid="background-builder-bar"
        data-minimized="true"
        className="h-10 shrink-0 bg-[#151820] border-t border-[#2A3140] px-3 flex items-center justify-between gap-2 select-none"
      >
        {hiddenInputs}
        <div className="flex items-center gap-2 min-w-0">
          <Blocks className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold text-[#F1F5F9] truncate max-w-[240px]">
            {backgroundWorld.name}
          </span>
          <span className="text-[11px] font-mono-num text-[#8D97A8] shrink-0">
            {backgroundWorld.blocks.length.toLocaleString()} blocks
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="bg-ethereal-random-btn"
            onClick={loadRandomEtherealSet}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded bg-teal-600/25 hover:bg-teal-600/45 border border-teal-500/50 text-teal-100"
          >
            <Shuffle className="w-3 h-3 text-teal-300" />
            Random Ethereal Spot
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('import');
              setBgDrawerMinimized(false);
            }}
            className="flex items-center gap-1 px-2 py-1 text-[11px] bg-[#1E2432] hover:bg-[#283042] border border-[#2F384A] text-[#E2E8F0] rounded"
          >
            <FolderUp className="w-3 h-3 text-teal-400" />
            Import BG
          </button>
          <button
            type="button"
            data-testid="bg-toggle-visibility-btn"
            onClick={toggleBgVisible}
            aria-label={backgroundWorld.visible ? 'Hide Background' : 'Show Background'}
            className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded border ${
              backgroundWorld.visible
                ? 'bg-[#111318] border-[#272D3A] text-emerald-300'
                : 'bg-amber-600/20 border-amber-500 text-amber-200'
            }`}
          >
            {backgroundWorld.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {backgroundWorld.visible ? 'Visible' : 'Hidden'}
          </button>
          <button
            type="button"
            data-testid="bg-dock-toggle-btn"
            onClick={() => setBgDrawerDock('right')}
            title="Dock Background Studio to Right Side"
            aria-label="Dock to Right Side"
            className="p-1.5 text-[#9AA4B5] hover:text-white hover:bg-[#232936] rounded"
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid="bg-minimize-toggle-btn"
            onClick={() => setBgDrawerMinimized(false)}
            title="Expand Background Studio"
            aria-label="Expand Background Studio"
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            Expand
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceMode('model')}
            title="Close Background Studio"
            aria-label="Close Background Studio"
            className="p-1 text-[#8D97A8] hover:text-white hover:bg-[#232936] rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    );
  }

  const bottomHeightClass =
    bgDrawerSize === 'tall'
      ? 'h-80'
      : bgDrawerSize === 'medium'
        ? 'h-64'
        : 'h-48';

  const containerClass = isSideDock
    ? 'w-80 xl:w-96 shrink-0 h-full bg-[#151820] border-l border-[#2A3140] flex flex-col select-none'
    : `${bottomHeightClass} shrink-0 bg-[#151820] border-t border-[#2A3140] flex flex-col select-none`;

  const tabs: Array<{ id: BgStudioTab; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'worlds', label: 'Worlds & Spots', shortLabel: 'Worlds', icon: MapPin },
    { id: 'import', label: 'Import & Add BG', shortLabel: 'Import', icon: FolderUp },
    { id: 'blocks', label: '3D Blocks', shortLabel: 'Blocks', icon: Blocks },
    { id: 'sky', label: 'Sky & Crowd', shortLabel: 'Sky', icon: CloudSun },
    { id: 'render', label: 'Render & FX', shortLabel: 'FX', icon: Sliders },
  ];

  const filteredSets = savedBackgroundSets.filter((set) => {
    if (setGroupFilter === 'all') return true;
    const g = set.group ?? (set.builtIn ? 'Cinematic' : 'Saved');
    return g === setGroupFilter;
  });

  return (
    <section
      aria-label="Minecraft Background Studio"
      data-testid="background-builder-bar"
      data-dock={bgDrawerDock}
      data-size={bgDrawerSize}
      className={containerClass}
    >
      {hiddenInputs}

      {/* Clean Studio Header (1-row on Bottom Dock, 2-row on Right Side Dock so zero tabs clip) */}
      <div className="border-b border-[#252C3A] bg-[#181C25] shrink-0">
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <div className="flex items-center gap-1 min-w-0">
            <div
              className={`flex items-center gap-1.5 shrink-0 ${
                !isSideDock ? 'pr-1.5 mr-0.5 border-r border-[#2A3140]' : ''
              }`}
            >
              <Blocks className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-semibold text-[#F1F5F9] whitespace-nowrap">
                BG Studio
              </span>
            </div>

            {!isSideDock && (
              <div role="tablist" aria-label="Background Studio Sections" className="flex items-center gap-1">
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const isSelected = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      data-testid={`bg-tab-${t.id}`}
                      onClick={() => setActiveTab(t.id)}
                      className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'bg-[#111318] text-[#A0A8B8] hover:text-white border border-[#272D3A]'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Clean Window Controls: Size, Dock, Minimize, Visibility, Close */}
          <div className="flex items-center gap-1 shrink-0">
            {!isSideDock && (
              <div
                className="flex items-center p-0.5 bg-[#101319] border border-[#272D3A] rounded"
                role="group"
                aria-label="Panel Height"
              >
                {(
                  [
                    ['compact', 'S'],
                    ['medium', 'M'],
                    ['tall', 'L'],
                  ] as const
                ).map(([sz, lbl]) => (
                  <button
                    key={sz}
                    type="button"
                    data-testid={`bg-size-${sz}`}
                    onClick={() => setBgDrawerSize(sz)}
                    title={`${sz[0].toUpperCase() + sz.slice(1)} Drawer Height`}
                    aria-label={`${sz} drawer height`}
                    className={`px-1.5 py-0.5 text-[10px] rounded font-mono-num ${
                      bgDrawerSize === sz
                        ? 'bg-[#2A3346] text-white font-semibold'
                        : 'text-[#8D97A8] hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              data-testid="bg-dock-toggle-btn"
              onClick={() => setBgDrawerDock(isSideDock ? 'bottom' : 'right')}
              title={isSideDock ? 'Dock to Bottom Bar' : 'Dock to Right Side Drawer'}
              aria-label={isSideDock ? 'Dock to Bottom Bar' : 'Dock to Right Side Drawer'}
              className="p-1 text-[#9AA4B5] hover:text-white hover:bg-[#232936] rounded border border-[#272D3A] bg-[#111318]"
            >
              {isSideDock ? <PanelBottom className="w-3.5 h-3.5" /> : <PanelRight className="w-3.5 h-3.5" />}
            </button>

            {!isSideDock && (
              <button
                type="button"
                data-testid="bg-minimize-toggle-btn"
                onClick={() => setBgDrawerMinimized(true)}
                title="Minimize Background Studio to Slim Bar"
                aria-label="Minimize Background Studio"
                className="p-1 text-[#9AA4B5] hover:text-white hover:bg-[#232936] rounded border border-[#272D3A] bg-[#111318]"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              data-testid="bg-toggle-visibility-btn"
              onClick={toggleBgVisible}
              title={backgroundWorld.visible ? 'Hide Background Scene' : 'Show Background Scene'}
              aria-label={backgroundWorld.visible ? 'Hide Background' : 'Show Background'}
              className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded border whitespace-nowrap ${
                backgroundWorld.visible
                  ? 'bg-[#111318] border-[#272D3A] text-emerald-300'
                  : 'bg-amber-600/20 border-amber-500 text-amber-200 font-medium'
              }`}
            >
              {backgroundWorld.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{backgroundWorld.visible ? 'BG On' : 'BG Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspaceMode('model')}
              title="Close Background Studio"
              aria-label="Close Background Studio"
              className="p-1 text-[#8D97A8] hover:text-white hover:bg-[#232936] rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isSideDock && (
          <div
            role="tablist"
            aria-label="Background Studio Sections"
            className="grid grid-cols-5 gap-1 px-2 pb-1.5"
          >
            {tabs.map((t) => {
              const Icon = t.icon;
              const isSelected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`bg-tab-${t.id}`}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center justify-center gap-1 px-1 py-1 text-[10px] rounded transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'bg-[#111318] text-[#A0A8B8] hover:text-white border border-[#272D3A]'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* =====================================================================
          TAB 1: WORLDS & CURATED ETHEREAL POSE SPOTS
         ===================================================================== */}
      {activeTab === 'worlds' && (
        <div
          className="flex-1 overflow-y-auto p-2.5 space-y-2.5"
          data-testid="bg-saved-sets-panel"
        >
          {/* Featured Full Ethereal City + 8 Instant Character Pose Spots */}
          <div className="p-2 rounded-md bg-[#121922] border border-teal-500/35 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span className="text-xs font-semibold text-teal-100 truncate">
                  The Ethereal — Full Original City (33,070 blocks)
                </span>
                <span className="text-[10px] text-teal-300/80 hidden sm:inline">
                  Click any pose spot to place character &amp; frame camera
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="bg-ethereal-random-btn"
                  onClick={loadRandomEtherealSet}
                  className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded bg-teal-600 hover:bg-teal-500 text-white transition-colors"
                >
                  <Shuffle className="w-3 h-3" />
                  Random Spot
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('import')}
                  className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded bg-[#1B2330] hover:bg-[#253042] border border-[#2F3B52] text-[#D8DEE9]"
                >
                  <FolderUp className="w-3 h-3 text-teal-400" />
                  Import .litematic
                </button>
              </div>
            </div>

            <div className={`grid gap-1 ${isSideDock ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8'}`}>
              {ETHEREAL_POSE_SPOTS.map((spot) => {
                const isSpotActive = activeEtherealSpotId === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    data-testid={`ethereal-spot-${spot.id}`}
                    onClick={() => applyEtherealPoseSpot(spot.id)}
                    title={spot.subtitle}
                    className={`px-2 py-1 text-left rounded border text-[10px] transition-colors truncate ${
                      isSpotActive
                        ? 'bg-teal-600/30 border-teal-400 text-white font-semibold'
                        : 'bg-[#171E2A] border-[#273246] text-[#B8C4D8] hover:border-teal-500/60 hover:text-white'
                    }`}
                  >
                    {spot.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Chips + Save Current Set Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto min-w-0">
              {BG_SET_GROUPS.map((grp) => {
                const count =
                  grp.id === 'all'
                    ? savedBackgroundSets.length
                    : savedBackgroundSets.filter(
                        (s) => (s.group ?? (s.builtIn ? 'Cinematic' : 'Saved')) === grp.id
                      ).length;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    data-testid={`bg-set-group-${grp.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    onClick={() => setSetGroupFilter(grp.id)}
                    className={`px-2 py-0.5 text-[10px] rounded whitespace-nowrap transition-colors ${
                      setGroupFilter === grp.id
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'bg-[#1B202C] text-[#9AA4B5] hover:text-white border border-[#272E3E]'
                    }`}
                  >
                    {grp.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <input
                type="text"
                value={saveSetName}
                onChange={(e) => setSaveSetName(e.target.value)}
                placeholder="Save set name..."
                aria-label="New Background Set Name"
                className="w-32 bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded px-2 py-0.5 text-[10px] text-[#E8ECF2] outline-none"
              />
              <button
                type="button"
                data-testid="save-bg-set-btn"
                onClick={() => {
                  saveCurrentAsBackgroundSet(saveSetName || backgroundWorld.name);
                  setSaveSetName('');
                }}
                className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded"
              >
                <Save className="w-3 h-3" />
                Save
              </button>
              <button
                type="button"
                onClick={createNewBlankBackgroundSet}
                title="Create a Blank Background Canvas"
                className="flex items-center gap-1 px-2 py-0.5 text-[10px] bg-[#1B1F29] hover:bg-[#252D3D] border border-[#272D3A] text-[#D8DEE9] rounded"
              >
                <FilePlus2 className="w-3 h-3 text-sky-400" />
                Blank
              </button>
            </div>
          </div>

          {/* Spacious Card Grid of Worlds & Sets */}
          <div
            className={`grid gap-1.5 ${
              isSideDock
                ? 'grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
            }`}
          >
            {filteredSets.map((set) => {
              const isActive = activeBackgroundSetId === set.id;
              const sky =
                SKY_PRESET_CONFIGS[set.data.skyPreset] ?? SKY_PRESET_CONFIGS.studio_dark;
              const groupLabel = set.group ?? (set.builtIn ? 'Cinematic' : 'Saved');
              return (
                <div
                  key={set.id}
                  data-testid={`bg-set-card-${set.id}`}
                  className={`flex flex-col justify-between p-2 rounded border transition-colors ${
                    isActive
                      ? 'bg-emerald-600/15 border-emerald-500'
                      : 'bg-[#1B1F29] border-[#272D3A] hover:border-[#3E485D]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => loadBackgroundSet(set.id)}
                    className="text-left w-full space-y-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-white/20 shrink-0"
                        style={{ backgroundColor: sky.colorHex || '#1e293b' }}
                      />
                      <span className="text-[11px] font-semibold text-[#F1F5F9] truncate flex-1">
                        {set.name}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#8D97A8] flex items-center justify-between gap-1">
                      <span className="font-mono-num">{set.data.blocks.length.toLocaleString()}</span>
                      <span
                        className={
                          groupLabel === 'The Ethereal'
                            ? 'text-teal-300 font-semibold'
                            : groupLabel === 'Viral SMP'
                              ? 'text-amber-300'
                              : groupLabel === 'PvP & Traps'
                                ? 'text-rose-300'
                                : 'text-[#8D97A8]'
                        }
                      >
                        {groupLabel}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center justify-end gap-1 mt-1 pt-1 border-t border-[#252C3A]">
                    <button
                      type="button"
                      onClick={() => duplicateBackgroundSet(set.id)}
                      title={`Duplicate ${set.name}`}
                      aria-label={`Duplicate ${set.name}`}
                      className="p-0.5 text-[#8D97A8] hover:text-white"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {!set.builtIn && (
                      <button
                        type="button"
                        onClick={() => deleteBackgroundSet(set.id)}
                        title={`Delete ${set.name}`}
                        aria-label={`Delete ${set.name}`}
                        className="p-0.5 text-[#8D97A8] hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: DEDICATED IMPORT SCHEMATIC / LITEMATIC & ADD BACKGROUND HUB
         ===================================================================== */}
      {activeTab === 'import' && (
        <div
          className={`flex-1 overflow-y-auto p-2.5 grid gap-3 ${
            isSideDock ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
          }`}
          data-testid="bg-import-hub-panel"
        >
          {/* Left Card: Import Schematic / Litematic / World + Placement Controls */}
          <div className="p-2.5 rounded-md bg-[#12151C] border border-[#272E3F] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <FolderUp className="w-4 h-4 text-teal-400" />
                <h3 className="text-xs font-semibold text-[#F1F5F9]">
                  Import Schematic / Litematic Build
                </h3>
              </div>
              <input
                type="text"
                value={backgroundWorld.name}
                onChange={(e) => setBgName(e.target.value)}
                aria-label="Background World Name"
                className="w-36 bg-[#181C24] border border-[#272D3A] focus:border-emerald-500 rounded px-2 py-0.5 text-[10px] text-[#E2E8F0] outline-none"
              />
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragHoverSchematic(true);
              }}
              onDragLeave={() => setDragHoverSchematic(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragHoverSchematic(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void processSchematicOrBgFile(f);
              }}
              className={`border border-dashed rounded-md p-2.5 flex items-center justify-between gap-3 transition-colors ${
                dragHoverSchematic
                  ? 'border-teal-400 bg-teal-950/30'
                  : 'border-[#333D52] bg-[#161B25]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#E8ECF2]">
                  Drop .litematic, .schem, .schematic, .mca or .uobg.json
                </div>
                <div className="text-[10px] text-[#8D97A8]">
                  Preserves real Minecraft stairs, slabs, roofs, fences, walls, panes &amp; lanterns
                </div>
              </div>
              <button
                type="button"
                data-testid="bg-import-schematic-btn"
                onClick={() => importRef.current?.click()}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-teal-600 hover:bg-teal-500 text-white rounded shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Browse File
              </button>
            </div>

            {/* Placement Transform Controls for Imported / Active Build */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-[#9AA4B5] flex items-center gap-1">
                  <Move className="w-3 h-3 text-emerald-400" />
                  Placement &amp; Alignment ({backgroundWorld.blocks.length.toLocaleString()} blocks)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="bg-transform-ground-snap"
                    onClick={() => transformBackgroundWorld({ groundSnap: true })}
                    className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-[#1C2230] hover:bg-[#262F42] border border-[#2F394D] text-emerald-300 rounded"
                  >
                    <ArrowDownToLine className="w-3 h-3" />
                    Ground Snap
                  </button>
                  <button
                    type="button"
                    data-testid="bg-transform-rotate-90"
                    onClick={() => transformBackgroundWorld({ rotateQuarterTurns: 1 })}
                    className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-[#1C2230] hover:bg-[#262F42] border border-[#2F394D] text-sky-300 rounded"
                  >
                    <RotateCw className="w-3 h-3" />
                    Rotate 90°
                  </button>
                  <button
                    type="button"
                    data-testid="bg-place-hero-front"
                    onClick={moveCharactersToBackgroundFront}
                    className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-emerald-200 rounded"
                  >
                    <UserCheck className="w-3 h-3" />
                    Hero Front
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['X-', { dx: -2 }],
                      ['X+', { dx: 2 }],
                      ['Y-', { dy: -1 }],
                      ['Y+', { dy: 1 }],
                      ['Z-', { dz: -2 }],
                      ['Z+', { dz: 2 }],
                    ] as const
                  ).map(([label, opts]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => transformBackgroundWorld(opts)}
                      className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#1B1F29] hover:bg-[#262D3C] border border-[#2A3244] text-[#D8DEE9] rounded"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleExportBgJson}
                    className="px-2 py-0.5 text-[10px] bg-[#1B1F29] hover:bg-[#262D3C] border border-[#2A3244] text-[#D8DEE9] rounded flex items-center gap-1"
                  >
                    <Download className="w-3 h-3 text-emerald-400" />
                    .uobg
                  </button>
                  <button
                    type="button"
                    disabled={busyExport}
                    onClick={handleExportBgGlb}
                    className="px-2 py-0.5 text-[10px] bg-[#1B1F29] hover:bg-[#262D3C] border border-[#2A3244] text-[#D8DEE9] rounded"
                  >
                    .GLB
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBgObj}
                    className="px-2 py-0.5 text-[10px] bg-[#1B1F29] hover:bg-[#262D3C] border border-[#2A3244] text-[#D8DEE9] rounded"
                  >
                    .OBJ
                  </button>
                  <button
                    type="button"
                    onClick={clearBgBlocks}
                    title="Clear all 3D background blocks"
                    aria-label="Clear Background Blocks"
                    className="p-1 text-[#9AA4B5] hover:text-rose-400 bg-[#1B1F29] border border-[#2A3244] rounded"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Card: Add Custom Background Image + Quick Scenic Presets */}
          <div className="p-2.5 rounded-md bg-[#12151C] border border-[#272E3F] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-sky-400" />
                <h3 className="text-xs font-semibold text-[#F1F5F9]">
                  Add Custom Background Image
                </h3>
              </div>
              {backdropImage.dataUrl && (
                <button
                  type="button"
                  onClick={clearBackdropImage}
                  className="flex items-center gap-1 px-2 py-0.5 text-[10px] bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/40 text-rose-200 rounded"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove Image
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragHoverImage(true);
              }}
              onDragLeave={() => setDragHoverImage(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragHoverImage(false);
                const f = e.dataTransfer.files?.[0];
                if (f) processBackdropImageFile(f);
              }}
              className={`border border-dashed rounded-md p-2 flex items-center justify-between gap-2 transition-colors ${
                dragHoverImage
                  ? 'border-sky-400 bg-sky-950/30'
                  : 'border-[#333D52] bg-[#161B25]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#E8ECF2] truncate">
                  {backdropImage.dataUrl ? backdropImage.name : 'Upload PNG / JPG / WebP Screenshot'}
                </div>
                <div className="text-[10px] text-[#8D97A8]">
                  Renders behind your 3D world with depth blur &amp; parallax
                </div>
              </div>
              <button
                type="button"
                data-testid="bg-upload-image-btn"
                onClick={() => backdropUploadRef.current?.click()}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Image
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-[#8D97A8]">Quick Scenic:</span>
              {(
                [
                  ['sunset_peaks', 'Sunset Peaks'],
                  ['emerald_valley', 'Emerald Valley'],
                  ['nether_glow', 'Nether Glow'],
                ] as const
              ).map(([theme, label]) => (
                <button
                  key={theme}
                  type="button"
                  onClick={() => handleApplyScenicBackdrop(theme, label)}
                  className="px-2 py-0.5 text-[10px] bg-[#1B1F29] hover:bg-[#252D3D] border border-[#272D3A] text-[#D8DEE9] rounded"
                >
                  {label}
                </button>
              ))}
            </div>

            {backdropImage.dataUrl && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-[#242B3A]">
                <label className="space-y-0.5 text-[10px] text-[#9AA4B5]">
                  <span className="flex justify-between">
                    Blur <strong className="text-[#E8ECF2]">{backdropImage.blur}px</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={backdropImage.blur}
                    onChange={(e) => updateBackdropImage({ blur: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                </label>
                <label className="space-y-0.5 text-[10px] text-[#9AA4B5]">
                  <span className="flex justify-between">
                    Scale <strong className="text-[#E8ECF2]">{backdropImage.scale.toFixed(2)}×</strong>
                  </span>
                  <input
                    type="range"
                    min={0.8}
                    max={2.2}
                    step={0.04}
                    value={backdropImage.scale}
                    onChange={(e) => updateBackdropImage({ scale: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                </label>
                <label className="space-y-0.5 text-[10px] text-[#9AA4B5]">
                  <span className="flex justify-between">
                    Bright <strong className="text-[#E8ECF2]">{Math.round(backdropImage.brightness * 100)}%</strong>
                  </span>
                  <input
                    type="range"
                    min={0.3}
                    max={1.6}
                    step={0.05}
                    value={backdropImage.brightness}
                    onChange={(e) => updateBackdropImage({ brightness: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                </label>
                <label className="space-y-0.5 text-[10px] text-[#9AA4B5]">
                  <span className="flex justify-between">
                    Parallax <strong className="text-[#E8ECF2]">{Math.round(backdropImage.parallax * 100)}%</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={backdropImage.parallax}
                    onChange={(e) => updateBackdropImage({ parallax: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: 3D BLOCK-BY-BLOCK BUILDER + PROPS
         ===================================================================== */}
      {activeTab === 'blocks' && (
        <div className={`flex-1 flex min-h-0 overflow-hidden ${isSideDock ? 'flex-col' : ''}`}>
          <div
            className={`${
              isSideDock
                ? 'border-b border-[#252C3A] p-2 shrink-0'
                : 'w-64 shrink-0 border-r border-[#252C3A] p-2 overflow-y-auto'
            } bg-[#12151C] flex flex-col gap-1.5`}
          >
            <div className="flex items-center gap-1">
              {(
                [
                  ['select', 'Select', MousePointer2],
                  ['place', 'Place', PlusSquare],
                  ['paint', 'Paint', Paintbrush],
                  ['erase', 'Erase', Eraser],
                ] as Array<[BackgroundToolMode, string, React.FC<{ className?: string }>]>
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  data-testid={`bg-tool-${mode}`}
                  onClick={() => setBgToolMode(mode)}
                  className={`flex-1 flex items-center justify-center gap-1 py-1 text-[10px] rounded transition-colors ${
                    bgToolMode === mode
                      ? mode === 'select'
                        ? 'bg-amber-600 text-white font-semibold'
                        : mode === 'erase'
                          ? 'bg-rose-600 text-white font-medium'
                          : mode === 'paint'
                            ? 'bg-sky-600 text-white font-medium'
                            : 'bg-emerald-600 text-white font-medium'
                      : 'bg-[#181C24] text-[#A0A8B8] hover:text-white border border-[#272D3A]'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-[#8D97A8]">Brush</span>
                {([1, 3, 5] as BackgroundBrushSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setBgBrushSize(sz)}
                    className={`px-1.5 py-0.5 text-[10px] font-mono-num rounded ${
                      bgBrushSize === sz
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'bg-[#181C24] text-[#9AA4B5] border border-[#272D3A]'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-testid="toggle-hide-chars-bg-btn"
                onClick={toggleHideCharactersInBgMode}
                className={`flex items-center gap-1 px-1.5 py-0.5 text-[10px] rounded border ${
                  hideCharactersInBgMode
                    ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                    : 'bg-[#181C24] border-[#272D3A] text-[#A0A8B8]'
                }`}
              >
                <UserX className="w-3 h-3" />
                {hideCharactersInBgMode ? 'Chars Off' : 'Hide Chars'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => {
                  addBreakableProp('bed', 'red_bed', 6);
                  setWorkspaceMode('model');
                }}
                className="flex items-center justify-center gap-1 py-1 text-[10px] bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/40 text-rose-200 rounded"
              >
                <Bed className="w-3 h-3" />
                + Bed
              </button>
              <button
                type="button"
                onClick={() => {
                  addInteractiveTntProp();
                  setWorkspaceMode('model');
                }}
                className="flex items-center justify-center gap-1 py-1 text-[10px] bg-orange-950/60 hover:bg-orange-900/70 border border-orange-500/40 text-orange-200 rounded"
              >
                <Flame className="w-3 h-3 text-orange-400" />
                + TNT
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('wiki-browser')}
                className="flex items-center justify-center gap-1 py-1 text-[10px] bg-[#1C2230] hover:bg-[#262E40] border border-[#2A3346] text-amber-300 rounded"
              >
                <BookOpen className="w-3 h-3" />
                Wiki
              </button>
            </div>

            {hasPortalBlocks && (
              <div className="p-1.5 rounded bg-purple-950/40 border border-purple-500/40 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold text-purple-200">Nether Portal</span>
                  <button
                    type="button"
                    data-testid="toggle-nether-portal-lit-btn"
                    onClick={() => setNetherPortalLit(!portalLit)}
                    className={`px-2 py-0.5 text-[10px] rounded border ${
                      portalLit
                        ? 'bg-purple-600 border-purple-400 text-white'
                        : 'bg-[#111318] border-[#272D3A] text-[#9AA4B5]'
                    }`}
                  >
                    {portalLit ? 'Lit' : 'Unlit'}
                  </button>
                </div>
                {portalLit && (
                  <input
                    type="range"
                    min={0.4}
                    max={2.2}
                    step={0.1}
                    value={portalGlow}
                    onChange={(e) => setNetherPortalGlow(Number(e.target.value))}
                    aria-label="Nether Portal Glow"
                    className="w-full accent-purple-500"
                  />
                )}
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-[#252C3A] bg-[#141821] shrink-0 overflow-x-auto">
              <div className="relative w-36 shrink-0">
                <Search className="w-3 h-3 text-[#7D8798] absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search blocks..."
                  aria-label="Search Background Blocks"
                  className="w-full bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded pl-6 pr-2 py-0.5 text-[10px] text-[#E8ECF2] outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setBlockCategory('all')}
                className={`px-2 py-0.5 text-[10px] rounded whitespace-nowrap ${
                  blockCategory === 'all'
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-[#1B202C] text-[#9AA4B5] hover:text-white'
                }`}
              >
                All
              </button>
              {BG_BLOCK_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setBlockCategory(cat)}
                  className={`px-2 py-0.5 text-[10px] rounded whitespace-nowrap ${
                    blockCategory === cat
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'bg-[#1B202C] text-[#9AA4B5] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              <div
                className={`grid gap-1 ${
                  isSideDock
                    ? 'grid-cols-3'
                    : 'grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10'
                }`}
              >
                {paletteItems.map((blk) => {
                  const isSel = bgSelectedBlockId === blk.id;
                  return (
                    <button
                      key={blk.id}
                      type="button"
                      onClick={() => {
                        setBgSelectedBlockId(blk.id);
                        if (bgToolMode === 'select') setBgToolMode('place');
                      }}
                      title={blk.name}
                      className={`flex items-center gap-1.5 px-1.5 py-1 rounded border text-left transition-colors ${
                        isSel
                          ? 'bg-emerald-600/20 border-emerald-500 text-white'
                          : 'bg-[#1A1F29] border-[#262C3A] text-[#C8D0DE] hover:border-[#3D475C]'
                      }`}
                    >
                      {blk.officialTexUrl ? (
                        <img
                          src={blk.officialTexUrl}
                          alt={blk.name}
                          className="w-4 h-4 rounded-sm shrink-0 object-cover object-top"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <span
                          className="w-4 h-4 rounded-sm shrink-0 border border-white/15"
                          style={{ backgroundColor: blk.swatch }}
                        />
                      )}
                      <span className="text-[10px] truncate">{blk.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: 3D SKY WORLD & 1v100 / 360° PLAYER ARMY CROWD
         ===================================================================== */}
      {activeTab === 'sky' && (
        <div
          className={`flex-1 overflow-y-auto p-2.5 grid gap-3 ${
            isSideDock ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
          }`}
          data-testid="bg-sky-crowd-panel"
        >
          {/* 3D Sky World Card */}
          <div className="p-2.5 rounded-md bg-[#12151C] border border-[#272E3F] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                <CloudSun className="w-4 h-4" />
                3D Minecraft Sky World
              </span>
              <select
                aria-label="3D Sky World Preset"
                data-testid="bg-sky-world-select"
                value={backgroundWorld.skyPreset}
                onChange={(e) => setBgSkyPreset(e.target.value as BackgroundSkyPreset)}
                className="bg-[#181D27] border border-[#2E374B] rounded px-2 py-1 text-[11px] text-[#E2E8F0] outline-none"
              >
                {(Object.keys(SKY_PRESET_CONFIGS) as BackgroundSkyPreset[]).map((k) => (
                  <option key={k} value={k}>
                    {SKY_PRESET_CONFIGS[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="bg-toggle-clouds-btn"
                onClick={() =>
                  updateBgSkyOptions({ showClouds: backgroundWorld.showClouds === false })
                }
                className={`py-1.5 text-[11px] rounded border transition-colors ${
                  backgroundWorld.showClouds !== false
                    ? 'bg-sky-600/25 border-sky-500/60 text-sky-100 font-medium'
                    : 'bg-[#171B24] border-[#272D3A] text-[#7D8798]'
                }`}
              >
                3D Clouds
              </button>
              <button
                type="button"
                data-testid="bg-toggle-horizon-btn"
                onClick={() =>
                  updateBgSkyOptions({
                    showWorldHorizon: backgroundWorld.showWorldHorizon === false,
                  })
                }
                className={`py-1.5 text-[11px] rounded border transition-colors ${
                  backgroundWorld.showWorldHorizon !== false
                    ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-100 font-medium'
                    : 'bg-[#171B24] border-[#272D3A] text-[#7D8798]'
                }`}
              >
                MC Horizon
              </button>
              <button
                type="button"
                data-testid="bg-toggle-sunrays-btn"
                onClick={() =>
                  updateBgSkyOptions({ showSunRays: backgroundWorld.showSunRays === false })
                }
                className={`py-1.5 text-[11px] rounded border transition-colors ${
                  backgroundWorld.showSunRays !== false
                    ? 'bg-amber-600/25 border-amber-500/60 text-amber-100 font-medium'
                    : 'bg-[#171B24] border-[#272D3A] text-[#7D8798]'
                }`}
              >
                Sun Rays
              </button>
            </div>
          </div>

          {/* 1v100 / 360° Rich-vs-Poor Background Player Crowd */}
          <div className="p-2.5 rounded-md bg-[#12151C] border border-[#272E3F] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                Background Player Crowd ({backgroundWorld.armyCrowdCount ?? 0})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="bg-army-smp-preset-btn"
                  onClick={() => {
                    const nextCount = Math.max(35, backgroundWorld.armyCrowdCount ?? 0);
                    updateBackgroundArmyOptions({
                      armyCrowdCount: nextCount,
                      armyFormation: 'surround_random',
                      armyArmorStyle: 'rich_vs_poor',
                      armyWeaponStyle: 'smp_variety',
                      armySkinStyle: 'random_players',
                      armySeed: (backgroundWorld.armySeed ?? 1) + 1,
                    });
                    notify(
                      `SMP 360° Rich vs Poor crowd ready (${nextCount} random players)!`,
                      'success'
                    );
                  }}
                  className="px-2 py-0.5 text-[10px] font-semibold rounded border bg-purple-600/30 hover:bg-purple-600/50 border-purple-400/70 text-purple-100"
                >
                  SMP 360° Rich vs Poor
                </button>
                <button
                  type="button"
                  data-testid="bg-army-shuffle-btn"
                  aria-label="Shuffle Random Crowd"
                  onClick={() =>
                    updateBackgroundArmyOptions({
                      armySeed: (backgroundWorld.armySeed ?? 1) + 1,
                    })
                  }
                  className="p-1 rounded border bg-[#181D27] hover:bg-[#232B3A] border-[#2C3548] text-amber-300"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {[0, 12, 25, 50, 88, 100].map((cnt) => {
                const active = (backgroundWorld.armyCrowdCount ?? 0) === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    data-testid={`bg-army-crowd-${cnt}`}
                    onClick={() => setBackgroundArmyCrowdCount(cnt)}
                    className={`flex-1 py-1 text-[10px] font-mono-num rounded border transition-colors ${
                      active
                        ? 'bg-amber-600 border-amber-400 text-white font-semibold'
                        : 'bg-[#171B24] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                    }`}
                  >
                    {cnt === 0 ? 'Off' : cnt}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['rows', 'Battle Rows'],
                  ['surround_random', '360° Surround'],
                  ['scatter_world', 'World Scatter'],
                ] as Array<[ArmyFormationStyle, string]>
              ).map(([formId, label]) => {
                const active = (backgroundWorld.armyFormation ?? 'rows') === formId;
                return (
                  <button
                    key={formId}
                    type="button"
                    data-testid={`bg-army-formation-${formId}`}
                    onClick={() => updateBackgroundArmyOptions({ armyFormation: formId })}
                    className={`py-1 text-[10px] rounded border transition-colors ${
                      active
                        ? 'bg-emerald-600/30 border-emerald-400 text-emerald-100 font-semibold'
                        : 'bg-[#171B24] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <select
                aria-label="Army Armor Style"
                data-testid="bg-army-armor-select"
                value={backgroundWorld.armyArmorStyle ?? 'random'}
                onChange={(e) =>
                  updateBackgroundArmyOptions({
                    armyArmorStyle: e.target.value as ArmyArmorStyle,
                  })
                }
                className="bg-[#181D27] border border-[#2B3447] rounded px-1.5 py-1 text-[10px] text-[#E2E8F0] outline-none"
              >
                <option value="rich_vs_poor">Rich vs Poor</option>
                <option value="enchanted_god">Full Enchant</option>
                <option value="random">Mixed Armor</option>
                <option value="none">No Armor</option>
                <option value="leather">Leather</option>
                <option value="iron">Iron</option>
                <option value="gold">Gold</option>
                <option value="diamond">Diamond</option>
                <option value="netherite">Netherite</option>
              </select>
              <select
                aria-label="Army Weapon Loadout"
                data-testid="bg-army-weapon-select"
                value={backgroundWorld.armyWeaponStyle ?? 'sword_shield'}
                onChange={(e) =>
                  updateBackgroundArmyOptions({
                    armyWeaponStyle: e.target.value as ArmyWeaponStyle,
                  })
                }
                className="bg-[#181D27] border border-[#2B3447] rounded px-1.5 py-1 text-[10px] text-[#E2E8F0] outline-none"
              >
                <option value="smp_variety">SMP Tools/Gear</option>
                <option value="sword_shield">Sword + Shield</option>
                <option value="sword">Swords</option>
                <option value="mace">Maces</option>
                <option value="axe_shield">Axe + Shield</option>
                <option value="random">Mix Weapons</option>
                <option value="none">No Weapon</option>
              </select>
              <select
                aria-label="Army Skin Pool"
                data-testid="bg-army-skin-select"
                value={backgroundWorld.armySkinStyle ?? 'random_players'}
                onChange={(e) =>
                  updateBackgroundArmyOptions({
                    armySkinStyle: e.target.value as ArmySkinStyle,
                  })
                }
                className="bg-[#181D27] border border-[#2B3447] rounded px-1.5 py-1 text-[10px] text-[#E2E8F0] outline-none"
              >
                <option value="random_players">All Skins</option>
                <option value="smp_creators">Creators</option>
                <option value="steve_alex">Steve / Alex</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: RENDER, ATMOSPHERE & DIRECT 1080p/2K/4K/8K EXPORT
         ===================================================================== */}
      {activeTab === 'render' && (
        <div
          className={`flex-1 overflow-y-auto p-2.5 grid gap-3 ${
            isSideDock ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
          }`}
          data-testid="bg-render-fx-panel"
        >
          {/* Atmosphere, Color Grading & Smoke */}
          <div className="p-2.5 rounded-md bg-[#12151C] border border-[#272E3F] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-purple-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Atmosphere &amp; Smoke
              </span>
              <div className="flex items-center gap-1 overflow-x-auto">
                {ATMOSPHERE_PRESETS.slice(0, 5).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyAtmospherePreset(p.id)}
                    className="px-1.5 py-0.5 text-[10px] bg-[#1B1F29] hover:bg-[#252D3D] border border-[#2A3244] text-[#D8DEE9] rounded whitespace-nowrap"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-0.5 text-[10px] text-[#9AA4B5]">
                <span className="flex justify-between">
                  Smoke <strong className="text-[#E8ECF2]">{Math.round(atmosphere.smokeDensity * 100)}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.95}
                  step={0.02}
                  value={atmosphere.smokeDensity}
                  onChange={(e) => updateAtmosphere({ smokeDensity: Number(e.target.value) })}
                  className="w-full accent-purple-500"
                />
              </label>
              <label className="space-y-0.5 text-[10px] text-[#9AA4B5]">
                <span className="flex justify-between">
                  Tint <strong className="text-[#E8ECF2]">{Math.round(atmosphere.tintOpacity * 100)}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.02}
                  value={atmosphere.tintOpacity}
                  onChange={(e) => updateAtmosphere({ tintOpacity: Number(e.target.value) })}
                  className="w-full accent-purple-500"
                />
              </label>
              <label className="space-y-0.5 text-[10px] text-[#9AA4B5]">
                <span className="flex justify-between">
                  Vignette <strong className="text-[#E8ECF2]">{Math.round(atmosphere.vignette * 100)}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.02}
                  value={atmosphere.vignette}
                  onChange={(e) => updateAtmosphere({ vignette: Number(e.target.value) })}
                  className="w-full accent-purple-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#242B3A]">
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-[#8D97A8]">Smoke Color:</span>
                {SMOKE_COLOR_SWATCHES.slice(0, 7).map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    title={sw.label}
                    aria-label={`Smoke color ${sw.label}`}
                    onClick={() => updateAtmosphere({ smokeColor: sw.color })}
                    className={`w-4 h-4 rounded-sm border ${
                      atmosphere.smokeColor.toLowerCase() === sw.color.toLowerCase()
                        ? 'border-white scale-110'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: sw.color }}
                  />
                ))}
              </div>
              <select
                aria-label="Color Tint Blend Mode"
                value={atmosphere.tintBlendMode}
                onChange={(e) =>
                  updateAtmosphere({ tintBlendMode: e.target.value as AtmosphereBlendMode })
                }
                className="bg-[#181D27] border border-[#2B3447] rounded px-1.5 py-0.5 text-[10px] text-[#E2E8F0] outline-none"
              >
                <option value="screen">Screen</option>
                <option value="overlay">Overlay</option>
                <option value="multiply">Multiply</option>
                <option value="color">Color</option>
              </select>
            </div>
          </div>

          {/* Camera Frame & High-Quality Export */}
          <div className="p-2.5 rounded-md bg-[#12151C] border border-[#272E3F] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => updateCameraFrame({ enabled: !cameraFrame.enabled })}
                className={`flex items-center gap-1 px-2 py-0.5 text-[10px] rounded border font-semibold ${
                  cameraFrame.enabled
                    ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                    : 'bg-[#181D27] border-[#2A3244] text-[#9AA4B5]'
                }`}
              >
                <Frame className="w-3 h-3" />
                Frame {cameraFrame.enabled ? 'On' : 'Off'}
              </button>

              <div className="flex items-center gap-1">
                <select
                  aria-label="Frame Aspect Ratio"
                  value={cameraFrame.aspect}
                  onChange={(e) =>
                    updateCameraFrame({ aspect: e.target.value as CameraFrameAspect })
                  }
                  className="bg-[#181D27] border border-[#2B3447] rounded px-1.5 py-0.5 text-[10px] text-[#E2E8F0]"
                >
                  <option value="16:9">16:9 YouTube</option>
                  <option value="9:16">9:16 Shorts</option>
                  <option value="1:1">1:1 Square</option>
                  <option value="4:3">4:3 Classic</option>
                  <option value="21:9">21:9 Cinema</option>
                </select>
                <select
                  aria-label="Camera Frame Grid Style"
                  value={cameraFrame.gridStyle}
                  onChange={(e) =>
                    updateCameraFrame({ gridStyle: e.target.value as CameraGridStyle })
                  }
                  className="bg-[#181D27] border border-[#2B3447] rounded px-1.5 py-0.5 text-[10px] text-[#E2E8F0]"
                >
                  <option value="thirds">Rule of Thirds</option>
                  <option value="golden">Golden Ratio</option>
                  <option value="crosshair">Center Cross</option>
                  <option value="none">No Grid</option>
                </select>
                <select
                  aria-label="Export Resolution Quality"
                  value={cameraFrame.targetQuality}
                  onChange={(e) =>
                    updateCameraFrame({ targetQuality: e.target.value as ExportQualityTier })
                  }
                  className="bg-[#181D27] border border-[#2B3447] rounded px-1.5 py-0.5 text-[10px] font-mono-num text-emerald-300"
                >
                  <option value="1080p">1080p HD</option>
                  <option value="2k">2K QHD</option>
                  <option value="4k">4K UHD</option>
                  <option value="8k">8K Master</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={busyExport}
                onClick={() => handleExportLayerPng('full')}
                className="py-1.5 px-2 text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded flex items-center justify-center gap-1"
              >
                <Download className="w-3 h-3" />
                Full Scene
              </button>
              <button
                type="button"
                disabled={busyExport}
                onClick={() => handleExportLayerPng('background_only')}
                className="py-1.5 px-2 text-[10px] font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded flex items-center justify-center gap-1"
              >
                <ImageIcon className="w-3 h-3" />
                BG Only
              </button>
              <button
                type="button"
                disabled={busyExport}
                onClick={() => handleExportLayerPng('character_cutout')}
                className="py-1.5 px-2 text-[10px] font-medium bg-[#1E2432] hover:bg-[#283144] border border-[#313B52] text-[#E2E8F0] rounded flex items-center justify-center gap-1"
              >
                <Layers className="w-3 h-3 text-emerald-400" />
                Cutout
              </button>
              <button
                type="button"
                disabled={busyExport}
                onClick={handleExportBothSeparate}
                className="py-1.5 px-2 text-[10px] font-medium bg-[#1E2432] hover:bg-[#283144] border border-[#313B52] text-amber-200 rounded flex items-center justify-center gap-1"
              >
                <Download className="w-3 h-3" />
                Both PNGs
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#8D97A8]">
              <span className="font-mono-num">
                Output: {exportDims.width} × {exportDims.height} px
              </span>
              <button
                type="button"
                onClick={() => setActiveModal('export')}
                className="text-emerald-400 hover:underline font-medium"
              >
                Open Full Export Studio →
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
