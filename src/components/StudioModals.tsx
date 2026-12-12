import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  Package,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { normalizeUploadedMinecraftSkin } from '../engine/proceduralSkins';
import {
  createDefaultEnchantment,
  exportToBBModelJson,
  exportToJavaModelJson,
  parseBBModel,
  parseJavaModelJson,
} from '../engine/modelParsers';
import { importResourcePackArchive } from '../engine/resourcePackImporter';
import { serializeProject } from '../engine/projectSchema';
import { CameraPhotoStudio } from './CameraPhotoStudio';
import { WikiBrowserModal } from './WikiBrowserModal';
import type {
  CubeFaceName,
  ImportValidationReport,
  ImportedMeshObject,
  PhotoCaptureLayer,
  SkinAsset,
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

const ModalShell: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, wide = false, children }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={title}
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
  >
    <div
      className={`w-full ${
        wide ? 'max-w-4xl' : 'max-w-2xl'
      } max-h-[88vh] flex flex-col bg-[#161920] border border-[#2D3444] rounded-lg shadow-2xl overflow-hidden`}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#272D3A]">
        <div>
          <h2 className="text-sm font-semibold text-[#F1F5F9]">{title}</h2>
          {subtitle && <p className="text-xs text-[#8D97A8] mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="p-1.5 text-[#8D97A8] hover:text-white hover:bg-[#232936] rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </div>
  </div>
);

/* =========================================================================
   1. SKIN STUDIO MODAL
   ========================================================================= */
const SkinStudioModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const characters = useStudioStore((s) => s.characters);
  const selection = useStudioStore((s) => s.selection);
  const skins = useStudioStore((s) => s.skins);
  const applySkinToCharacter = useStudioStore((s) => s.applySkinToCharacter);
  const addSkin = useStudioStore((s) => s.addSkin);
  const duplicateSkin = useStudioStore((s) => s.duplicateSkin);
  const deleteSkin = useStudioStore((s) => s.deleteSkin);
  const updateCharacter = useStudioStore((s) => s.updateCharacter);
  const updateCharacterLayers = useStudioStore((s) => s.updateCharacterLayers);
  const notify = useStudioStore((s) => s.notify);

  const activeChar =
    (selection?.type === 'character' || selection?.type === 'bone'
      ? characters.find((c) => c.id === selection.characterId)
      : characters[0]) ?? characters[0];

  const activeSkin =
    skins.find((sk) => sk.id === activeChar?.skinId) ?? skins[0];

  const handleSkinFile = (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('Please upload a PNG skin image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const normalized = normalizeUploadedMinecraftSkin(img);
        if (!normalized.valid || !normalized.dataUrl) {
          setUploadError(normalized.reason || 'Unsupported skin resolution.');
          return;
        }
        const detectedVariant = normalized.variant ?? activeChar?.variant ?? 'classic';
        const newSkin: SkinAsset = {
          id: `skin-${Date.now().toString(36)}`,
          name: file.name.replace(/\.png$/i, ''),
          variant: detectedVariant,
          width: normalized.width,
          height: normalized.height,
          isLegacy64x32: normalized.isLegacy64x32,
          dataUrl: normalized.dataUrl,
          createdAt: Date.now(),
        };
        addSkin(newSkin);
        if (activeChar) {
          updateCharacter(activeChar.id, { variant: detectedVariant });
          applySkinToCharacter(activeChar.id, newSkin.id);
        }
        const variantLabel = detectedVariant === 'slim' ? 'Slim 3px' : 'Classic 4px';
        notify(
          normalized.isLegacy64x32
            ? `Imported legacy 64x32 skin "${newSkin.name}" → upgraded to 64x64 (${variantLabel})`
            : `Imported "${newSkin.name}" (${normalized.width}x${normalized.height}, auto-detected ${variantLabel})`,
          'success'
        );
      };
      img.onerror = () => setUploadError('Could not decode image file.');
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <ModalShell
      title="Skin Studio"
      subtitle="Import 64x64, legacy 64x32, or HD Minecraft skin PNGs, toggle outer overlay layers, and switch Classic / Slim geometry."
      onClose={onClose}
      wide
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Left: Preview & Upload */}
        <div className="md:col-span-5 space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleSkinFile(f);
            }}
            className="border border-dashed border-[#343D4F] hover:border-emerald-500 rounded-md p-4 bg-[#111318] flex flex-col items-center text-center gap-2"
          >
            <Upload className="w-5 h-5 text-emerald-400" />
            <div className="text-xs font-medium text-[#E8ECF2]">
              Drop Minecraft Skin PNG here
            </div>
            <div className="text-[11px] text-[#7D8798]">
              Supports 64x64, legacy 64x32, and HD skins (128x128+)
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-1 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded"
            >
              Browse PNG File
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleSkinFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>

          {uploadError && (
            <div className="p-2.5 bg-rose-950/60 border border-rose-700/60 rounded text-xs text-rose-200">
              {uploadError}
            </div>
          )}

          {activeSkin && (
            <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#E8ECF2]">
                  {activeSkin.name}
                </span>
                <span className="text-[11px] font-mono-num text-[#8D97A8]">
                  {activeSkin.width}×{activeSkin.height}
                </span>
              </div>
              <div className="checkerboard-bg rounded border border-[#272D3A] p-2 flex items-center justify-center">
                <img
                  src={activeSkin.dataUrl}
                  alt={activeSkin.name}
                  className="w-44 h-44 object-contain"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadDataUrl(activeSkin.dataUrl, `${activeSkin.name}.png`)
                  }
                  className="flex-1 py-1.5 text-xs bg-[#232A38] hover:bg-[#2E3647] text-white rounded flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PNG
                </button>
                <button
                  type="button"
                  onClick={() => duplicateSkin(activeSkin.id)}
                  className="px-3 py-1.5 text-xs bg-[#232A38] hover:bg-[#2E3647] text-[#C8D0DE] rounded flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Active Character Settings + Skin Library */}
        <div className="md:col-span-7 space-y-4">
          {activeChar && (
            <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#E8ECF2]">
                  Character: {activeChar.name}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateCharacter(activeChar.id, { variant: 'classic' })
                    }
                    className={`px-2.5 py-1 text-xs rounded ${
                      activeChar.variant === 'classic'
                        ? 'bg-emerald-600 text-white font-medium'
                        : 'bg-[#12151C] text-[#9AA4B5]'
                    }`}
                  >
                    Classic (4px)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCharacter(activeChar.id, { variant: 'slim' })
                    }
                    className={`px-2.5 py-1 text-xs rounded ${
                      activeChar.variant === 'slim'
                        ? 'bg-emerald-600 text-white font-medium'
                        : 'bg-[#12151C] text-[#9AA4B5]'
                    }`}
                  >
                    Slim (3px)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['hat', 'Head Hat'],
                    ['jacket', 'Body Jacket'],
                    ['rightSleeve', 'Right Sleeve'],
                    ['leftSleeve', 'Left Sleeve'],
                    ['rightPants', 'Right Pants'],
                    ['leftPants', 'Left Pants'],
                  ] as const
                ).map(([k, label]) => (
                  <label
                    key={k}
                    className="flex items-center gap-1.5 px-2 py-1 bg-[#12151C] border border-[#242A36] rounded text-[11px] text-[#C8D0DE] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={activeChar.layers[k]}
                      onChange={(e) =>
                        updateCharacterLayers(activeChar.id, {
                          [k]: e.target.checked,
                        })
                      }
                      className="accent-emerald-500"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#C8D0DE]">
              Skin Library ({skins.length})
            </h3>
            <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
              {skins.map((sk) => {
                const isApplied = activeChar?.skinId === sk.id;
                return (
                  <div
                    key={sk.id}
                    className={`p-2 rounded border flex flex-col items-center gap-1.5 ${
                      isApplied
                        ? 'bg-emerald-600/15 border-emerald-500'
                        : 'bg-[#1B1F29] border-[#272D3A] hover:border-[#3A4357]'
                    }`}
                  >
                    <img
                      src={sk.dataUrl}
                      alt={sk.name}
                      className="w-14 h-14 bg-[#111318] rounded object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <div className="text-[11px] font-medium text-[#E8ECF2] truncate w-full text-center">
                      {sk.name}
                    </div>
                    <div className="flex items-center gap-1 w-full">
                      <button
                        type="button"
                        onClick={() =>
                          activeChar && applySkinToCharacter(activeChar.id, sk.id)
                        }
                        className="flex-1 py-1 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                      >
                        {isApplied ? 'Applied' : 'Apply'}
                      </button>
                      {!sk.builtIn && (
                        <button
                          type="button"
                          onClick={() => deleteSkin(sk.id)}
                          aria-label={`Delete skin ${sk.name}`}
                          className="p-1 bg-[#12151C] hover:text-rose-400 text-[#8D97A8] rounded"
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
        </div>
      </div>
    </ModalShell>
  );
};

/* =========================================================================
   2. VANILLA ASSET & 3D MODEL IMPORTER MODAL
   ========================================================================= */
const ImporterModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<'models' | 'packs'>('models');
  const [report, setReport] = useState<ImportValidationReport | null>(null);
  const [packProgress, setPackProgress] = useState<{
    phase: string;
    processed: number;
    total: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const resourcePacks = useStudioStore((s) => s.resourcePacks);
  const addResourcePack = useStudioStore((s) => s.addResourcePack);
  const toggleResourcePack = useStudioStore((s) => s.toggleResourcePack);
  const moveResourcePackPriority = useStudioStore((s) => s.moveResourcePackPriority);
  const removeResourcePack = useStudioStore((s) => s.removeResourcePack);
  const addImportedModel = useStudioStore((s) => s.addImportedModel);
  const notify = useStudioStore((s) => s.notify);

  // Build lookup maps from enabled Resource Packs ordered by priority
  const buildPackLookups = () => {
    const texMap: Record<string, string> = {};
    const modelMap: Record<string, Record<string, unknown>> = {};
    const enabled = [...resourcePacks]
      .filter((p) => p.enabled)
      .sort((a, b) => a.priority - b.priority); // higher overrides lower

    for (const pack of enabled) {
      for (const item of pack.assets) {
        if (item.kind === 'texture' && item.textureDataUrl) {
          const cleanPath = item.path.replace(/^textures\//, '').replace(/\.png$/, '');
          texMap[cleanPath] = item.textureDataUrl;
          texMap[`${item.namespace}:${cleanPath}`] = item.textureDataUrl;
          texMap[item.path] = item.textureDataUrl;
        } else if (item.modelJson && (item.kind === 'item' || item.kind === 'block')) {
          const cleanPath = item.path.replace(/^models\//, '').replace(/\.json$/, '');
          modelMap[cleanPath] = item.modelJson;
          modelMap[`${item.namespace}:${cleanPath}`] = item.modelJson;
        }
      }
    }
    return { texMap, modelMap };
  };

  const handleModelFileImport = async (file: File) => {
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.bbmodel')) {
      const text = await file.text();
      const parsed = parseBBModel(text, file.name);
      setReport(parsed.validation);
      if (parsed.cubes.length > 0) {
        const rec: ImportedMeshObject = {
          id: `imp-${Date.now().toString(36)}`,
          name: parsed.name,
          format: 'bbmodel',
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          visible: true,
          locked: false,
          enchantment: createDefaultEnchantment(),
          cubes: parsed.cubes,
          groups: parsed.groups,
          textures: parsed.textures,
          validation: parsed.validation,
        };
        addImportedModel(rec);
        notify(`Imported .bbmodel "${parsed.name}" (${parsed.cubes.length} cubes)`, 'success');
      } else {
        notify('Model failed validation — inspect report below', 'error');
      }
      return;
    }

    if (lower.endsWith('.json')) {
      const text = await file.text();
      const { texMap, modelMap } = buildPackLookups();
      const parsed = parseJavaModelJson(
        text,
        file.name,
        texMap,
        (parentId) => modelMap[parentId] ?? modelMap[parentId.replace(/^minecraft:/, '')] ?? null
      );
      setReport(parsed.validation);
      if (parsed.cubes.length > 0) {
        const rec: ImportedMeshObject = {
          id: `imp-${Date.now().toString(36)}`,
          name: parsed.name,
          format: 'java-json',
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          visible: true,
          locked: false,
          enchantment: createDefaultEnchantment(),
          cubes: parsed.cubes,
          groups: [],
          textures: parsed.textures,
          validation: parsed.validation,
        };
        addImportedModel(rec);
        notify(`Imported Java model "${parsed.name}" (${parsed.cubes.length} elements)`, 'success');
      } else {
        notify('Java model has missing parent or no direct elements — see report', 'error');
      }
      return;
    }

    if (lower.endsWith('.glb') || lower.endsWith('.gltf') || lower.endsWith('.obj')) {
      const fmt: ImportedMeshObject['format'] = lower.endsWith('.glb')
        ? 'glb'
        : lower.endsWith('.gltf')
          ? 'gltf'
          : 'obj';
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const validation: ImportValidationReport = {
        format: fmt,
        valid: true,
        elementCount: 1,
        textureCount: 0,
        missingTextures: [],
        missingParents: [],
        invalidUVs: 0,
        unsupportedProperties: [],
        issues: [
          {
            severity: 'info',
            code: 'MESH_IMPORTED',
            message: `Loaded ${fmt.toUpperCase()} mesh "${file.name}" into scene root.`,
          },
        ],
      };
      setReport(validation);
      addImportedModel({
        id: `imp-${Date.now().toString(36)}`,
        name: file.name.replace(/\.(glb|gltf|obj)$/i, ''),
        format: fmt,
        position: [1.2, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        visible: true,
        locked: false,
        enchantment: createDefaultEnchantment(),
        sourceDataUrl: dataUrl,
        textures: {},
        validation,
      });
      notify(`Imported ${fmt.toUpperCase()} model "${file.name}"`, 'success');
      return;
    }

    notify('Unsupported file type. Use .bbmodel, Java .json, .glb, .gltf, or .obj.', 'error');
  };

  const handlePackImport = async (file: File) => {
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const maxPrio = resourcePacks.reduce((m, p) => Math.max(m, p.priority), 0);
      const pack = await importResourcePackArchive(
        file,
        maxPrio,
        (prog) => setPackProgress(prog),
        controller.signal
      );
      addResourcePack(pack);
      notify(
        `Indexed "${pack.name}" (${pack.minecraftVersion}, ${pack.assetCount} assets)`,
        'success'
      );
    } catch (err) {
      if ((err as Error).message !== 'Import cancelled') {
        notify(`Resource pack import failed: ${(err as Error).message}`, 'error');
      } else {
        notify('Resource pack import cancelled', 'info');
      }
    } finally {
      setPackProgress(null);
      abortRef.current = null;
    }
  };

  return (
    <ModalShell
      title="Import Models & Vanilla Minecraft Assets"
      subtitle="Load .bbmodel, Java Edition Model JSON, GLB/GLTF/OBJ, or index your local Minecraft client JAR and Resource Pack ZIPs."
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <div className="flex gap-2 border-b border-[#272D3A] pb-2">
          <button
            type="button"
            onClick={() => setTab('models')}
            className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 ${
              tab === 'models'
                ? 'bg-emerald-600 text-white'
                : 'bg-[#1B1F29] text-[#9AA4B5] hover:text-white'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" />
            3D Model Importer
          </button>
          <button
            type="button"
            onClick={() => setTab('packs')}
            className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 ${
              tab === 'packs'
                ? 'bg-emerald-600 text-white'
                : 'bg-[#1B1F29] text-[#9AA4B5] hover:text-white'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Minecraft JAR & Resource Packs ({resourcePacks.length})
          </button>
        </div>

        {tab === 'models' && (
          <div className="space-y-4">
            <label className="block border border-dashed border-[#343D4F] hover:border-emerald-500 rounded-md p-6 bg-[#111318] text-center cursor-pointer">
              <Upload className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
              <div className="text-xs font-semibold text-[#E8ECF2]">
                Choose a 3D Model File (.bbmodel, Java .json, .glb, .gltf, .obj)
              </div>
              <div className="text-[11px] text-[#7D8798] mt-1">
                Blockbench v3–v5+, Java Block/Item JSON (including 1.21.4 item definitions), glTF 2.0, and Wavefront OBJ
              </div>
              <input
                type="file"
                accept=".bbmodel,.json,.glb,.gltf,.obj"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleModelFileImport(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            {report && (
              <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    {report.valid ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    )}
                    Import Validation Report ({report.format}
                    {report.formatVersion ? ` · ${report.formatVersion}` : ''})
                  </span>
                  <span className="font-mono-num text-[11px] text-[#9AA4B5]">
                    {report.elementCount} elements · {report.textureCount} textures
                  </span>
                </div>

                {report.missingParents.length > 0 && (
                  <div className="text-amber-300 text-[11px]">
                    Missing Parents: {report.missingParents.join(', ')}
                  </div>
                )}
                {report.missingTextures.length > 0 && (
                  <div className="text-amber-300 text-[11px]">
                    Missing Textures: {report.missingTextures.join(', ')}
                  </div>
                )}
                {report.issues.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-[#B8C1D1] max-h-36 overflow-y-auto">
                    {report.issues.map((iss, i) => (
                      <li key={i} className="flex gap-2">
                        <span
                          className={
                            iss.severity === 'error'
                              ? 'text-rose-400 font-semibold'
                              : iss.severity === 'warning'
                                ? 'text-amber-400 font-semibold'
                                : 'text-sky-400 font-semibold'
                          }
                        >
                          [{iss.severity.toUpperCase()}]
                        </span>
                        <span>{iss.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'packs' && (
          <div className="space-y-4">
            <div className="p-3 bg-[#111318] border border-emerald-700/40 rounded text-xs text-[#C8D0DE] leading-relaxed">
              <strong className="text-emerald-300">Official Minecraft Texture Sync:</strong> Select your official Minecraft Java Edition client <span className="font-mono-num text-white">.jar</span> (e.g. <span className="font-mono-num text-[#E2E8F0]">%APPDATA%\.minecraft\versions\1.21.4\1.21.4.jar</span>) or any official/custom Resource Pack <span className="font-mono-num text-white">.zip</span>. Every sword, tool, item, block, enchantment glint, and Background Builder block across the entire studio immediately switches to those exact official 16×16 textures!
            </div>

            <label className="block border border-dashed border-[#343D4F] hover:border-sky-500 rounded-md p-5 bg-[#111318] text-center cursor-pointer">
              <Package className="w-6 h-6 text-sky-400 mx-auto mb-1.5" />
              <div className="text-xs font-semibold text-[#E8ECF2]">
                Select Minecraft Client .JAR or Resource Pack .ZIP
              </div>
              <input
                type="file"
                accept=".jar,.zip"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePackImport(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            {packProgress && (
              <div className="p-3 bg-[#1B1F29] border border-sky-500/40 rounded space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#E8ECF2]">{packProgress.phase}</span>
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="text-rose-400 hover:underline"
                  >
                    Cancel
                  </button>
                </div>
                <div className="w-full h-1.5 bg-[#111318] rounded overflow-hidden">
                  <div
                    className="h-full bg-sky-500 transition-all"
                    style={{
                      width: `${Math.round(
                        (packProgress.processed / Math.max(1, packProgress.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {resourcePacks.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[#C8D0DE]">
                  Loaded Resource Packs (Top Overrides Bottom)
                </h3>
                {resourcePacks.map((pack, idx) => (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between p-2.5 bg-[#1B1F29] border border-[#272D3A] rounded text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={pack.enabled}
                        onChange={() => toggleResourcePack(pack.id)}
                        aria-label={`Enable ${pack.name}`}
                        className="accent-emerald-500"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-[#E8ECF2] truncate">
                          {pack.name}
                        </div>
                        <div className="text-[11px] text-[#8D97A8]">
                          {pack.minecraftVersion} · {pack.assetCount} indexed
                          {pack.blockTextures ? ` · ${Object.keys(pack.blockTextures).length} blocks` : ''}
                          {pack.itemTextures ? ` · ${Object.keys(pack.itemTextures).length} items` : ''}
                          {pack.glintItemTextureUrl ? ' · Official Glint' : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveResourcePackPriority(pack.id, 'up')}
                        aria-label={`Raise ${pack.name} priority`}
                        className="p-1 text-[#9AA4B5] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === resourcePacks.length - 1}
                        onClick={() => moveResourcePackPriority(pack.id, 'down')}
                        aria-label={`Lower ${pack.name} priority`}
                        className="p-1 text-[#9AA4B5] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeResourcePack(pack.id)}
                        aria-label={`Remove ${pack.name}`}
                        className="p-1 text-[#9AA4B5] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* =========================================================================
   3. 2D TEXTURE & UV EDITOR MODAL
   ========================================================================= */
const UVEditorModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [selectedFace, setSelectedFace] = useState<CubeFaceName>('north');
  const texInputRef = useRef<HTMLInputElement | null>(null);

  const customCubes = useStudioStore((s) => s.customCubes);
  const selection = useStudioStore((s) => s.selection);
  const addCube = useStudioStore((s) => s.addCube);
  const updateCube = useStudioStore((s) => s.updateCube);
  const updateCubeFaceUV = useStudioStore((s) => s.updateCubeFaceUV);
  const resetCubeUVs = useStudioStore((s) => s.resetCubeUVs);
  const setSelection = useStudioStore((s) => s.setSelection);

  const activeCube =
    (selection?.type === 'cube'
      ? customCubes.find((c) => c.id === selection.cubeId)
      : customCubes[0]) ?? null;

  const faceObj = activeCube?.faces[selectedFace];

  const handleTextureUpload = (file: File) => {
    if (!activeCube) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateCube(activeCube.id, { textureDataUrl: String(reader.result) }, true);
    };
    reader.readAsDataURL(file);
  };

  return (
    <ModalShell
      title="2D Texture & Face UV Editor"
      subtitle="Select any cube face to inspect and adjust pixel-accurate Minecraft UV coordinates, rotation, visibility, and textures."
      onClose={onClose}
      wide
    >
      {!activeCube ? (
        <div className="py-10 text-center space-y-3">
          <Grid2x2 className="w-8 h-8 text-indigo-400 mx-auto" />
          <p className="text-xs text-[#9AA4B5]">
            Create a custom model cube (or import a .bbmodel / Java Model JSON) to edit face UVs.
          </p>
          <button
            type="button"
            onClick={() => addCube(null)}
            className="px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded"
          >
            Create Editable Cube
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: 2D UV Canvas Preview */}
          <div className="md:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <select
                aria-label="Select Cube for UV Editing"
                value={activeCube.id}
                onChange={(e) =>
                  setSelection({ type: 'cube', cubeId: e.target.value })
                }
                className="bg-[#111318] border border-[#272D3A] rounded px-2.5 py-1 text-xs text-[#E8ECF2]"
              >
                {customCubes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => texInputRef.current?.click()}
                className="px-2.5 py-1 text-xs bg-[#232A38] hover:bg-[#2F384A] text-white rounded flex items-center gap-1"
              >
                <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                Replace Texture
              </button>
              <input
                ref={texInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleTextureUpload(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>

            {/* Interactive 16x16 UV Coordinate Grid */}
            <div className="relative aspect-square w-full max-w-[320px] mx-auto checkerboard-bg border border-[#343D4F] rounded overflow-hidden">
              {activeCube.textureDataUrl && (
                <img
                  src={activeCube.textureDataUrl}
                  alt="Cube Texture"
                  className="absolute inset-0 w-full h-full object-fill"
                  style={{ imageRendering: 'pixelated' }}
                />
              )}
              {/* 16x16 pixel grid overlay */}
              <div
                className="absolute inset-0 pointer-events-none opacity-25"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #94A3B8 1px, transparent 1px), linear-gradient(to bottom, #94A3B8 1px, transparent 1px)',
                  backgroundSize: '6.25% 6.25%',
                }}
              />
              {/* Active Face UV Selection Box */}
              {faceObj && faceObj.visible && (
                <div
                  className="absolute border-2 border-emerald-400 bg-emerald-400/20 pointer-events-none"
                  style={{
                    left: `${(Math.min(faceObj.uv[0], faceObj.uv[2]) / 16) * 100}%`,
                    top: `${(Math.min(faceObj.uv[1], faceObj.uv[3]) / 16) * 100}%`,
                    width: `${(Math.abs(faceObj.uv[2] - faceObj.uv[0]) / 16) * 100}%`,
                    height: `${(Math.abs(faceObj.uv[3] - faceObj.uv[1]) / 16) * 100}%`,
                  }}
                >
                  <span className="absolute top-0.5 left-1 text-[10px] font-mono-num font-bold text-white drop-shadow">
                    {selectedFace.toUpperCase()}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Face Selector & Numeric UV Controls */}
          <div className="md:col-span-6 space-y-4">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#C8D0DE]">Select Face</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['north', 'south', 'east', 'west', 'up', 'down'] as CubeFaceName[]).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFace(f)}
                      className={`py-1.5 text-xs rounded capitalize border ${
                        selectedFace === f
                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200 font-medium'
                          : 'bg-[#1B1F29] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  )
                )}
              </div>
            </div>

            {faceObj && (
              <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-3">
                <label className="flex items-center gap-2 text-xs text-[#E8ECF2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={faceObj.visible}
                    onChange={(e) =>
                      updateCubeFaceUV(activeCube.id, selectedFace, {
                        visible: e.target.checked,
                      })
                    }
                    className="accent-emerald-500"
                  />
                  Render {selectedFace} face
                </label>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['U1 (Left)', 0],
                      ['V1 (Top)', 1],
                      ['U2 (Right)', 2],
                      ['V2 (Bottom)', 3],
                    ] as const
                  ).map(([lbl, idx]) => (
                    <label key={lbl} className="space-y-1">
                      <span className="text-[11px] text-[#9AA4B5]">{lbl}</span>
                      <input
                        type="number"
                        min={0}
                        max={16}
                        step={0.5}
                        value={faceObj.uv[idx]}
                        onChange={(e) => {
                          const n = parseFloat(e.target.value);
                          if (Number.isNaN(n)) return;
                          const nextUV: [number, number, number, number] = [
                            ...faceObj.uv,
                          ];
                          nextUV[idx] = Math.max(0, Math.min(16, n));
                          updateCubeFaceUV(activeCube.id, selectedFace, {
                            uv: nextUV,
                          });
                        }}
                        className="w-full bg-[#111318] border border-[#272D3A] rounded px-2 py-1 text-xs font-mono-num text-[#E8ECF2]"
                      />
                    </label>
                  ))}
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-[#9AA4B5]">UV Rotation</span>
                  <div className="grid grid-cols-4 gap-1">
                    {([0, 90, 180, 270] as const).map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() =>
                          updateCubeFaceUV(activeCube.id, selectedFace, {
                            rotation: deg,
                          })
                        }
                        className={`py-1 text-xs font-mono-num rounded ${
                          faceObj.rotation === deg
                            ? 'bg-sky-600 text-white font-medium'
                            : 'bg-[#12151C] text-[#9AA4B5]'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => resetCubeUVs(activeCube.id)}
                  className="w-full py-1.5 text-xs bg-[#232A38] hover:bg-[#2E3647] text-[#E2E8F0] rounded flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Default UV Mapping
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
};

/* =========================================================================
   4. EXPORT STUDIO MODAL
   ========================================================================= */
const ExportStudioModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const projectName = useStudioStore((s) => s.projectName);
  const characters = useStudioStore((s) => s.characters);
  const customCubes = useStudioStore((s) => s.customCubes);
  const customGroups = useStudioStore((s) => s.customGroups);
  const viewportBridge = useStudioStore((s) => s.viewportBridge);
  const buildProjectFile = useStudioStore((s) => s.buildProjectFile);
  const notify = useStudioStore((s) => s.notify);

  const backgroundWorld = useStudioStore((s) => s.backgroundWorld);
  const exportBackgroundJson = useStudioStore((s) => s.exportBackgroundJson);
  const [filename, setFilename] = useState(
    (projectName || 'minecraft_character').replace(/[^a-z0-9_-]/gi, '_')
  );
  const [pngRes, setPngRes] = useState<
    '1024x1024' | '1920x1080' | '2048x2048' | '3840x2160' | '7680x4320'
  >('3840x2160');
  const hasActiveBg = backgroundWorld.visible && backgroundWorld.blocks.length > 0;
  const [captureLayer, setCaptureLayer] = useState<PhotoCaptureLayer>(
    hasActiveBg ? 'full' : 'character_cutout'
  );
  const [transparentPng, setTransparentPng] = useState(!hasActiveBg);
  const [previewPng, setPreviewPng] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    viewportBridge
      ?.exportTransparentPng({
        width: 640,
        height: 360,
        transparent: transparentPng,
        layer: captureLayer,
      })
      .then((url) => {
        if (mounted && url) setPreviewPng(url);
      });
    return () => {
      mounted = false;
    };
  }, [viewportBridge, transparentPng, captureLayer]);

  const handleExportPng = async () => {
    if (!viewportBridge) return;
    setBusy(true);
    const [w, h] = pngRes.split('x').map(Number);
    const url = await viewportBridge.exportTransparentPng({
      width: w,
      height: h,
      transparent: transparentPng,
      layer: captureLayer,
    });
    setBusy(false);
    if (url) {
      const suffix =
        captureLayer === 'background_only'
          ? '_bg'
          : captureLayer === 'full'
            ? '_scene'
            : '';
      downloadDataUrl(url, `${filename}${suffix}.png`);
      notify(`Exported ${w}×${h} PNG "${filename}${suffix}.png"`, 'success');
    }
  };

  const handleExportBothSeparatePng = async () => {
    if (!viewportBridge) return;
    setBusy(true);
    const [w, h] = pngRes.split('x').map(Number);
    const bgUrl = await viewportBridge.exportTransparentPng({
      width: w,
      height: h,
      transparent: false,
      layer: 'background_only',
    });
    const charUrl = await viewportBridge.exportTransparentPng({
      width: w,
      height: h,
      transparent: true,
      layer: 'character_cutout',
    });
    setBusy(false);
    if (bgUrl) downloadDataUrl(bgUrl, `${filename}_background_${w}x${h}.png`);
    if (charUrl) downloadDataUrl(charUrl, `${filename}_character_${w}x${h}.png`);
    notify(`Exported BOTH ${w}×${h} Background + Transparent Character PNGs`, 'success');
  };

  const handleExportBackgroundFile = () => {
    const json = exportBackgroundJson();
    downloadBlob(new Blob([json], { type: 'application/json' }), `${filename}_bg.uobg.json`);
    notify(`Exported standalone background "${filename}_bg.uobg.json"`, 'success');
  };

  const handleExportBackgroundGlb = async () => {
    if (!viewportBridge) return;
    if (backgroundWorld.blocks.length === 0) {
      notify('Add blocks in Build BG first to export background GLB.', 'error');
      return;
    }
    setBusy(true);
    const blob = await viewportBridge.exportBackgroundGLB(true);
    setBusy(false);
    if (blob) {
      downloadBlob(blob, `${filename}_bg.glb`);
      notify(`Exported standalone background GLB "${filename}_bg.glb"`, 'success');
    }
  };

  const handleExportGLB = async (binary: boolean) => {
    if (!viewportBridge) return;
    setBusy(true);
    const blob = await viewportBridge.exportGLB(binary);
    setBusy(false);
    if (blob) {
      downloadBlob(blob, `${filename}.${binary ? 'glb' : 'gltf'}`);
      notify(`Exported ${binary ? 'GLB' : 'GLTF'} 3D scene`, 'success');
    }
  };

  const handleExportOBJ = () => {
    if (!viewportBridge) return;
    const objText = viewportBridge.exportOBJ();
    if (objText) {
      downloadBlob(new Blob([objText], { type: 'text/plain' }), `${filename}.obj`);
      notify(`Exported Wavefront OBJ "${filename}.obj"`, 'success');
    }
  };

  const handleExportBBModel = () => {
    const json = exportToBBModelJson(filename, customCubes, customGroups);
    downloadBlob(new Blob([json], { type: 'application/json' }), `${filename}.bbmodel`);
    notify(`Exported Blockbench .bbmodel (${customCubes.length} cubes)`, 'success');
  };

  const handleExportJavaJson = () => {
    const json = exportToJavaModelJson(filename, customCubes);
    downloadBlob(new Blob([json], { type: 'application/json' }), `${filename}.json`);
    notify(`Exported Minecraft Java model JSON`, 'success');
  };

  const handleExportPoseJson = () => {
    const ch = characters[0];
    if (!ch) return;
    const json = JSON.stringify(
      {
        format: 'ultraop-pose',
        character: ch.name,
        variant: ch.variant,
        bones: ch.bones,
        proportions: ch.proportions,
      },
      null,
      2
    );
    downloadBlob(new Blob([json], { type: 'application/json' }), `${filename}_pose.json`);
    notify('Exported reusable pose JSON', 'success');
  };

  const handleExportProject = () => {
    const json = serializeProject(buildProjectFile());
    downloadBlob(new Blob([json], { type: 'application/json' }), `${filename}.uoproj`);
    notify(`Exported portable .uoproj package`, 'success');
  };

  return (
    <ModalShell
      title="Export Studio"
      subtitle="Export Photoshop-ready transparent PNG character cutouts, 3D meshes (GLB/GLTF/OBJ/BBModel/Java JSON), poses, or portable .uoproj packages."
      onClose={onClose}
      wide
    >
      <div className="space-y-5">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-[#C8D0DE]">Output Filename</span>
          <input
            type="text"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            className="w-full max-w-sm bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded px-3 py-1.5 text-xs font-mono-num text-[#E8ECF2] outline-none"
          />
        </label>

        {/* Section 1: Isolated PNG Cutout for Photoshop */}
        <div className="p-4 bg-[#1B1F29] border border-[#272D3A] rounded-md grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 checkerboard-bg rounded border border-[#2C3444] aspect-video flex items-center justify-center overflow-hidden">
            {previewPng ? (
              <img
                src={previewPng}
                alt="Transparent cutout preview"
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-xs text-[#7D8798]">Rendering preview...</span>
            )}
          </div>
          <div className="md:col-span-7 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F1F5F9]">
                Isolated Character Cutout (PNG)
              </h3>
              <p className="text-xs text-[#8D97A8] mt-0.5">
                Clean render with current pose, armor, attachments, and active enchantment glint — ready to drag straight into Photoshop.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="PNG Export Layer"
                value={captureLayer}
                onChange={(e) => setCaptureLayer(e.target.value as PhotoCaptureLayer)}
                className="bg-[#111318] border border-[#272D3A] rounded px-2.5 py-1.5 text-xs text-[#E8ECF2]"
              >
                <option value="character_cutout">Character Cutout Only</option>
                <option value="full">Full Scene + Background</option>
                <option value="background_only">Background Only</option>
              </select>
              <select
                aria-label="PNG Export Resolution"
                value={pngRes}
                onChange={(e) => setPngRes(e.target.value as typeof pngRes)}
                className="bg-[#111318] border border-[#272D3A] rounded px-2.5 py-1.5 text-xs font-mono-num text-[#E8ECF2]"
              >
                <option value="1024x1024">1024 × 1024 (Square)</option>
                <option value="1920x1080">1920 × 1080 (Full HD)</option>
                <option value="2048x2048">2048 × 2048 (2K Square)</option>
                <option value="3840x2160">3840 × 2160 (4K UHD)</option>
                <option value="7680x4320">7680 × 4320 (8K UHD)</option>
              </select>
              <label className="flex items-center gap-2 text-xs text-[#D8DEE9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={transparentPng}
                  onChange={(e) => setTransparentPng(e.target.checked)}
                  className="accent-emerald-500"
                />
                Transparent Background
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportPng}
                className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                {busy ? 'Rendering UHD...' : 'Export PNG Render'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleExportBothSeparatePng}
                className="px-3.5 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded flex items-center gap-1.5"
              >
                <Layers className="w-4 h-4" />
                Export Both (BG + Character)
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: 3D Model & Project Formats with Honest Limitations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F1F5F9]">glTF 2.0 (.glb / .gltf)</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleExportGLB(true)}
                  className="px-2.5 py-1 text-xs bg-sky-600 hover:bg-sky-500 text-white rounded"
                >
                  Export GLB
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleExportGLB(false)}
                  className="px-2.5 py-1 text-xs bg-[#232A38] hover:bg-[#2F384A] text-[#E2E8F0] rounded"
                >
                  GLTF
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#8D97A8]">
              Preserves posed character rig, skin textures, armor, and attached weapons for Blender / Cinema 4D. Animated GLSL glint shader is excluded from static glTF material slots.
            </p>
          </div>

          <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F1F5F9]">Wavefront (.obj)</span>
              <button
                type="button"
                onClick={handleExportOBJ}
                className="px-2.5 py-1 text-xs bg-[#232A38] hover:bg-[#2F384A] text-white rounded"
              >
                Export OBJ
              </button>
            </div>
            <p className="text-[11px] text-[#8D97A8]">
              Exports posed geometry and UVs. Limitation: OBJ does not embed textures or bone hierarchy; pair with your skin PNG in external 3D apps.
            </p>
          </div>

          <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F1F5F9]">
                Blockbench (.bbmodel) & Java JSON
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleExportBBModel}
                  className="px-2.5 py-1 text-xs bg-[#232A38] hover:bg-[#2F384A] text-white rounded"
                >
                  .bbmodel
                </button>
                <button
                  type="button"
                  onClick={handleExportJavaJson}
                  className="px-2.5 py-1 text-xs bg-[#232A38] hover:bg-[#2F384A] text-white rounded"
                >
                  Java JSON
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#8D97A8]">
              Exports Model Editor cubes, groups, pivots, and per-face UVs ({customCubes.length} custom cube(s) in scene). Java JSON clamps element rotation to single-axis ±45° per vanilla spec.
            </p>
          </div>

          <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F1F5F9]">
                Portable Project & Pose
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleExportProject}
                  className="px-2.5 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                >
                  .uoproj
                </button>
                <button
                  type="button"
                  onClick={handleExportPoseJson}
                  className="px-2.5 py-1 text-xs bg-[#232A38] hover:bg-[#2F384A] text-white rounded"
                >
                  Pose JSON
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#8D97A8]">
              Self-contained `.uoproj` embeds all skins, textures, characters, poses, keyframes, and custom cubes so you can move projects across computers.
            </p>
          </div>
          <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-2 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F1F5F9]">
                Standalone Minecraft Background ({backgroundWorld.blocks.length} blocks)
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleExportBackgroundFile}
                  className="px-2.5 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                >
                  Export .uobg.json
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExportBackgroundGlb}
                  className="px-2.5 py-1 text-xs bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded"
                >
                  Background GLB
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#8D97A8]">
              Export your block-by-block Minecraft background separately so you can reuse or import it into any other project without changing characters.
            </p>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* =========================================================================
   5. QUICK GUIDE & SHORTCUTS MODAL
   ========================================================================= */
const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const newProject = useStudioStore((s) => s.newProject);
  return (
    <ModalShell
      title="Quick Start & Keyboard Shortcuts"
      subtitle="UltraOP Minecraft Model Studio workflow guide for Minecraft content creators."
      onClose={onClose}
    >
      <div className="space-y-4 text-xs text-[#C8D0DE]">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-1.5">
            <div className="font-semibold text-[#F1F5F9]">Core Workflow</div>
            <ol className="list-decimal pl-4 space-y-1 text-[11px] text-[#9AA4B5]">
              <li>Click any body part (Head, Arms, Legs) directly in the 3D viewport to pose with the gizmo or numeric sliders.</li>
              <li>Open <strong>Skin Studio</strong> to drag & drop any 64x64 or legacy 64x32 PNG skin and toggle outer hat/jacket/sleeve layers.</li>
              <li>Click or drag weapons, tools, or blocks from the left <strong>Asset Library</strong> to attach them to the character&apos;s hands.</li>
              <li>Toggle <strong>Minecraft Enchantment ON/OFF</strong> in the right inspector for weapons, armor, or items.</li>
              <li>Open <strong>Export</strong> to render a 1080p/4K transparent PNG cutout for Photoshop or export GLB / .bbmodel / .uoproj.</li>
            </ol>
          </div>

          <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded space-y-1.5">
            <div className="font-semibold text-[#F1F5F9]">Keyboard Shortcuts</div>
            <div className="space-y-1 font-mono-num text-[11px]">
              <div className="flex justify-between"><span>G / R / S</span><span className="text-[#8D97A8]">Move / Rotate / Scale Gizmo</span></div>
              <div className="flex justify-between"><span>C / L</span><span className="text-[#8D97A8]">Camera Director / Lock Camera</span></div>
              <div className="flex justify-between"><span>WASD / Q / E</span><span className="text-[#8D97A8]">Free-Fly Camera Movement</span></div>
              <div className="flex justify-between"><span>Arrow Keys</span><span className="text-[#8D97A8]">Free-Fly Camera Look</span></div>
              <div className="flex justify-between"><span>Delete</span><span className="text-[#8D97A8]">Delete Selected Item / Mob / Block</span></div>
              <div className="flex justify-between"><span>Ctrl + D</span><span className="text-[#8D97A8]">Duplicate Selected Entity</span></div>
              <div className="flex justify-between"><span>B / H</span><span className="text-[#8D97A8]">Background Studio / Focus Mode</span></div>
              <div className="flex justify-between"><span>P / F</span><span className="text-[#8D97A8]">Photo Studio / Frame Selected</span></div>
              <div className="flex justify-between"><span>Space</span><span className="text-[#8D97A8]">Play / Pause Animation</span></div>
              <div className="flex justify-between"><span>Ctrl + Z / Y</span><span className="text-[#8D97A8]">Undo / Redo</span></div>
              <div className="flex justify-between"><span>Ctrl + S</span><span className="text-[#8D97A8]">Save Portable .uoproj</span></div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between p-3 bg-[#111318] border border-[#242A36] rounded">
          <span className="text-[11px] text-[#9AA4B5]">
            Need a fresh starting point? Reload the built-in Hero Pose sample scene anytime.
          </span>
          <button
            type="button"
            onClick={() => {
              newProject(false);
              onClose();
            }}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-medium flex items-center gap-1"
          >
            <Layers className="w-3.5 h-3.5" />
            Load Sample Project
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const StudioModals: React.FC = () => {
  const activeModal = useStudioStore((s) => s.activeModal);
  const setActiveModal = useStudioStore((s) => s.setActiveModal);

  if (!activeModal) return null;
  const close = () => setActiveModal(null);

  if (activeModal === 'skin-studio') return <SkinStudioModal onClose={close} />;
  if (activeModal === 'importer') return <ImporterModal onClose={close} />;
  if (activeModal === 'uv-editor') return <UVEditorModal onClose={close} />;
  if (activeModal === 'export') return <ExportStudioModal onClose={close} />;
  if (activeModal === 'camera-photo') return <CameraPhotoStudio onClose={close} />;
  if (activeModal === 'wiki-browser') return <WikiBrowserModal onClose={close} />;
  if (activeModal === 'help') return <HelpModal onClose={close} />;
  return null;
};
