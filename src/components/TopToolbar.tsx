import React, { useRef } from 'react';
import {
  Blocks,
  BookOpen,
  Box,
  Camera,
  Download,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  FilePlus2,
  HelpCircle,
  Layers,
  Maximize2,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Undo2,
  Upload,
  UserPlus,
  Grid2x2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { serializeProject } from '../engine/projectSchema';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const TopToolbar: React.FC = () => {
  const openFileRef = useRef<HTMLInputElement | null>(null);

  const projectName = useStudioStore((s) => s.projectName);
  const setProjectName = useStudioStore((s) => s.setProjectName);
  const newProject = useStudioStore((s) => s.newProject);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const canUndo = useStudioStore((s) => s.historyPast.length > 0);
  const canRedo = useStudioStore((s) => s.historyFuture.length > 0);
  const leftPanelOpen = useStudioStore((s) => s.leftPanelOpen);
  const rightPanelOpen = useStudioStore((s) => s.rightPanelOpen);
  const timelineOpen = useStudioStore((s) => s.timelineOpen);
  const workspaceMode = useStudioStore((s) => s.workspaceMode);
  const bgVisible = useStudioStore((s) => s.backgroundWorld.visible);
  const hasAnyBg = useStudioStore(
    (s) =>
      s.backgroundWorld.blocks.length > 0 ||
      Boolean(s.backgroundWorld.backdropImage?.dataUrl)
  );
  const wikiSynced = useStudioStore((s) => s.wikiSynced);
  const zenMode = useStudioStore((s) => s.zenMode);
  const cameraDirectorOpen = useStudioStore((s) => s.cameraDirectorOpen);
  const toggleCameraDirector = useStudioStore((s) => s.toggleCameraDirector);
  const toggleLeftPanel = useStudioStore((s) => s.toggleLeftPanel);
  const toggleRightPanel = useStudioStore((s) => s.toggleRightPanel);
  const toggleTimeline = useStudioStore((s) => s.toggleTimeline);
  const toggleZenMode = useStudioStore((s) => s.toggleZenMode);
  const toggleBgVisible = useStudioStore((s) => s.toggleBgVisible);
  const setWorkspaceMode = useStudioStore((s) => s.setWorkspaceMode);
  const setActiveModal = useStudioStore((s) => s.setActiveModal);
  const addCharacter = useStudioStore((s) => s.addCharacter);
  const addCube = useStudioStore((s) => s.addCube);
  const buildProjectFile = useStudioStore((s) => s.buildProjectFile);
  const loadProjectFromJson = useStudioStore((s) => s.loadProjectFromJson);
  const saveAutosave = useStudioStore((s) => s.saveAutosave);
  const notify = useStudioStore((s) => s.notify);

  const handleSaveProject = () => {
    const proj = buildProjectFile();
    const json = serializeProject(proj);
    saveAutosave();
    const safeName = (proj.name || 'project').replace(/[^a-z0-9_-]/gi, '_');
    triggerDownload(new Blob([json], { type: 'application/json' }), `${safeName}.uoproj`);
    notify(`Saved portable project "${safeName}.uoproj"`, 'success');
  };

  const handleOpenProjectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = loadProjectFromJson(text);
      if (res.ok) {
        notify(
          res.warnings.length > 0
            ? `${res.message} (${res.warnings.length} warning)`
            : res.message,
          'success'
        );
      } else {
        notify(res.message, 'error');
      }
    } catch {
      notify('Failed to read project file', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <header className="h-11 shrink-0 flex items-center justify-between gap-1.5 px-2 bg-[#161920] border-b border-[#272D3A] select-none">
      {/* Left Zone: Brand & Project Title + File Actions */}
      <div className="flex items-center gap-1 min-w-0 shrink-0">
        <div className="flex items-center gap-1.5 pr-1.5 border-r border-[#272D3A] shrink-0">
          <div className="w-6 h-6 rounded bg-emerald-600 flex items-center justify-center text-white font-bold text-xs shadow-sm">
            U
          </div>
          <span className="text-sm font-semibold text-[#F1F5F9] whitespace-nowrap flex items-center gap-1">
            <span>UltraOP</span>
            <span className="hidden 2xl:inline text-[#9AA4B5] font-medium">Model Studio</span>
          </span>
        </div>

        <input
          type="text"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          aria-label="Project Name"
          className="w-16 xl:w-20 2xl:w-28 bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded px-1.5 py-1 text-xs text-[#E2E8F0] outline-none truncate"
        />

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => newProject(true)}
            title="New Blank Project"
            aria-label="New Project"
            className="flex items-center gap-1 p-1.5 2xl:px-2 2xl:py-1 text-xs text-[#B8C1D1] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">New</span>
          </button>

          <button
            type="button"
            onClick={() => openFileRef.current?.click()}
            title="Open .uoproj Project"
            aria-label="Open Project"
            className="flex items-center gap-1 p-1.5 2xl:px-2 2xl:py-1 text-xs text-[#B8C1D1] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Open</span>
          </button>
          <input
            ref={openFileRef}
            type="file"
            accept=".uoproj,.json"
            onChange={handleOpenProjectFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleSaveProject}
            title="Save Portable .uoproj Project (Ctrl+S)"
            aria-label="Save Project"
            className="flex items-center gap-1 p-1.5 2xl:px-2 2xl:py-1 text-xs text-[#B8C1D1] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Save</span>
          </button>

          <div className="w-px h-4 bg-[#272D3A] mx-0.5" />

          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="p-1 text-[#B8C1D1] hover:text-white hover:bg-[#232936] disabled:opacity-35 disabled:pointer-events-none rounded"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="p-1 text-[#B8C1D1] hover:text-white hover:bg-[#232936] disabled:opacity-35 disabled:pointer-events-none rounded"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center Zone: Workspace Switcher + Core Studio Workflows */}
      <nav
        aria-label="Studio Modules"
        className="flex items-center gap-0.5 min-w-0 overflow-x-auto"
      >
        {/* Dedicated Workspace Mode Switcher: Model Studio | Background Studio */}
        <div
          className="flex items-center p-0.5 bg-[#101319] border border-[#272D3A] rounded shrink-0 mr-1"
          role="group"
          aria-label="Workspace Mode"
        >
          <button
            type="button"
            onClick={() => setWorkspaceMode('model')}
            data-testid="toolbar-model-mode-btn"
            className={`flex items-center gap-1 px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap ${
              workspaceMode === 'model'
                ? 'bg-emerald-600 text-white font-semibold'
                : 'text-[#9AA4B5] hover:text-white'
            }`}
          >
            <Box className="w-3 h-3" />
            Model
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceMode('background')}
            title="Dedicated Minecraft Background Studio (B)"
            aria-label="Build Background"
            data-testid="toolbar-build-bg-btn"
            className={`flex items-center gap-1 px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap ${
              workspaceMode === 'background'
                ? 'bg-emerald-600 text-white font-semibold'
                : 'text-[#9AA4B5] hover:text-white'
            }`}
          >
            <Blocks className="w-3 h-3" />
            Background
          </button>
        </div>

        {hasAnyBg && (
          <button
            type="button"
            onClick={toggleBgVisible}
            data-testid="toolbar-toggle-bg-btn"
            title={bgVisible ? 'Hide Background Scene' : 'Show Background Scene'}
            aria-label={bgVisible ? 'Hide Background' : 'Show Background'}
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded border whitespace-nowrap shrink-0 transition-colors ${
              bgVisible
                ? 'bg-[#1B2230] border-[#2E384B] text-emerald-300 hover:bg-[#232C3E]'
                : 'bg-amber-600/20 border-amber-500/60 text-amber-200 hover:bg-amber-600/30'
            }`}
          >
            {bgVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {bgVisible ? 'Hide BG' : 'Show BG'}
          </button>
        )}

        <button
          type="button"
          onClick={() => addCharacter('classic')}
          title="Add New Steve Character"
          aria-label="Add Character"
          className="flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs text-[#C8D0DE] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
          Character
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('skin-studio')}
          title="Open Skin Studio (Import PNG, Layers, Classic/Slim)"
          aria-label="Skin Studio"
          className="flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs text-[#C8D0DE] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
        >
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          Skin
        </button>

        <button
          type="button"
          onClick={() => addCube(null)}
          title="Create Editable Model Cube"
          aria-label="Add Cube"
          className="flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs text-[#C8D0DE] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
        >
          <Box className="w-3.5 h-3.5 text-amber-400" />
          Cube
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('uv-editor')}
          title="Open 2D Texture & UV Editor"
          aria-label="UV Editor"
          className="flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs text-[#C8D0DE] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
        >
          <Grid2x2 className="w-3.5 h-3.5 text-indigo-400" />
          UV
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('importer')}
          title="Import Minecraft JAR, Resource Pack, .bbmodel, Java JSON, GLB, or OBJ"
          aria-label="Import Assets"
          className="flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs text-[#C8D0DE] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 text-teal-400" />
          Import
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('wiki-browser')}
          title="Official Minecraft Wiki A-Z Library (minecraft.wiki)"
          aria-label="Official Minecraft Wiki"
          data-testid="toolbar-wiki-btn"
          className="flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs text-[#C8D0DE] hover:text-white hover:bg-[#232936] rounded whitespace-nowrap shrink-0"
        >
          <BookOpen className={`w-3.5 h-3.5 ${wikiSynced ? 'text-emerald-400' : 'text-amber-400'}`} />
          Wiki
        </button>

        <button
          type="button"
          onClick={toggleCameraDirector}
          title="Live Camera Director — Move, Rotate & Set Exact Camera Angles (C)"
          aria-label="Live Camera Director"
          data-testid="toolbar-camera-photo-btn"
          className={`flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs rounded whitespace-nowrap shrink-0 transition-colors ${
            cameraDirectorOpen
              ? 'bg-sky-600/25 border border-sky-500/50 text-sky-200 font-medium'
              : 'text-[#C8D0DE] hover:text-white hover:bg-[#232936]'
          }`}
        >
          <Camera className="w-3.5 h-3.5 text-sky-400" />
          Camera
        </button>

        <button
          type="button"
          onClick={toggleTimeline}
          title="Toggle Pose & Animation Timeline"
          aria-label="Toggle Animation Timeline"
          className={`flex items-center gap-1 px-1.5 py-1 text-[11px] xl:text-xs rounded whitespace-nowrap shrink-0 transition-colors ${
            timelineOpen
              ? 'bg-[#252D3D] text-white font-medium'
              : 'text-[#C8D0DE] hover:text-white hover:bg-[#232936]'
          }`}
        >
          <Film className="w-3.5 h-3.5 text-purple-400" />
          Animate
        </button>
      </nav>

      {/* Right Zone: Panel Toggles & Primary Export Action */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleLeftPanel}
          title="Toggle Left Library & Outliner"
          aria-label="Toggle Left Panel"
          className={`p-1.5 rounded ${
            leftPanelOpen
              ? 'text-[#E2E8F0] bg-[#232936]'
              : 'text-[#7C8698] hover:text-white'
          }`}
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleRightPanel}
          title="Toggle Right Properties Inspector"
          aria-label="Toggle Right Panel"
          className={`p-1.5 rounded ${
            rightPanelOpen
              ? 'text-[#E2E8F0] bg-[#232936]'
              : 'text-[#7C8698] hover:text-white'
          }`}
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleZenMode}
          data-testid="toolbar-zen-mode-btn"
          title="Focus / Zen Mode — Hide All Panels (H)"
          aria-label="Focus Mode"
          className={`p-1.5 rounded ${
            zenMode
              ? 'text-emerald-200 bg-emerald-600/30 border border-emerald-500/60'
              : 'text-[#8D97A8] hover:text-white hover:bg-[#232936]'
          }`}
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('help')}
          title="Quick Start & Keyboard Shortcuts"
          aria-label="Help and Shortcuts"
          className="p-1.5 text-[#8D97A8] hover:text-white hover:bg-[#232936] rounded"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('export')}
          aria-label="Export Studio"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded transition-colors whitespace-nowrap shrink-0 ml-1"
        >
          <Download className="w-3.5 h-3.5" />
          Export
        </button>
      </div>
    </header>
  );
};
