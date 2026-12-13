import { useEffect } from 'react';
import { Minimize2 } from 'lucide-react';
import { TopToolbar } from './components/TopToolbar';
import { LeftAssetPanel } from './components/LeftAssetPanel';
import { Viewport3D } from './components/Viewport3D';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { AnimationTimeline } from './components/AnimationTimeline';
import { BackgroundBuilderBar } from './components/BackgroundBuilderBar';
import { StudioModals } from './components/StudioModals';
import { useStudioStore } from './store/useStudioStore';
import { serializeProject } from './engine/projectSchema';
import { saveSnapshot } from './services/projectStorage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RecoverSessionBanner } from './components/RecoverSessionBanner';

export default function App() {
  const leftPanelOpen = useStudioStore((s) => s.leftPanelOpen);
  const rightPanelOpen = useStudioStore((s) => s.rightPanelOpen);
  const timelineOpen = useStudioStore((s) => s.timelineOpen);
  const bgBuilderActive = useStudioStore((s) => s.bgBuilderActive);
  const bgDrawerDock = useStudioStore((s) => s.bgDrawerDock);
  const zenMode = useStudioStore((s) => s.zenMode);
  const setZenMode = useStudioStore((s) => s.setZenMode);
  const toast = useStudioStore((s) => s.toast);
  const clearToast = useStudioStore((s) => s.clearToast);

  // Auto-dismiss notifications cleanly
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(clearToast, 3400);
    return () => window.clearTimeout(t);
  }, [toast, clearToast]);

  // Periodic background autosave (localStorage recovery) & initial Official Minecraft Wiki sync
  useEffect(() => {
    void useStudioStore.getState().syncOfficialMinecraftWiki(true);
    let lastJson = '';
    let lastWarnAt = 0;
    const interval = window.setInterval(() => {
      const s = useStudioStore.getState();
      s.saveAutosave();
      // Full-fidelity autosave to IndexedDB (keeps large background worlds). Failures are surfaced, not swallowed.
      try {
        const proj = s.buildProjectFile();
        const json = serializeProject(proj);
        if (json === lastJson) return;
        saveSnapshot(json, proj.name || 'project')
          .then(() => {
            lastJson = json;
          })
          .catch((err: unknown) => {
            console.error('Autosave failed', err);
            if (Date.now() - lastWarnAt > 5 * 60 * 1000) {
              lastWarnAt = Date.now();
              useStudioStore
                .getState()
                .notify('Autosave failed: your browser storage may be full. Save a .uoproj file (Ctrl+S).', 'error');
            }
          });
      } catch (err) {
        console.error('Autosave serialization failed', err);
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, []);

  // Global Studio Keyboard Shortcuts (G/R/S, F, H Zen Mode, B BG Studio, P Photo, Space, Ctrl+Z/Y, Ctrl+S)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) useStudioStore.getState().redo();
        else useStudioStore.getState().undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        useStudioStore.getState().redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const s = useStudioStore.getState();
        const proj = s.buildProjectFile();
        const json = serializeProject(proj);
        s.saveAutosave();
        const safeName = (proj.name || 'project').replace(/[^a-z0-9_-]/gi, '_');
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeName}.uoproj`;
        a.click();
        URL.revokeObjectURL(url);
        s.notify(`Saved "${safeName}.uoproj"`, 'success');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (isTyping) return;
        e.preventDefault();
        const s = useStudioStore.getState();
        const sel = s.selection;
        if (sel?.type === 'character' || sel?.type === 'bone') {
          s.duplicateCharacter(sel.characterId);
        } else if (sel?.type === 'mob' || sel?.type === 'mobBone') {
          s.duplicateMob(sel.mobId);
        } else if (sel?.type === 'cube') {
          s.duplicateCube(sel.cubeId);
        } else if (sel?.type === 'bgBlock') {
          s.duplicateBgBlock(sel.blockUid);
        }
        return;
      }

      if (isTyping) return;

      const key = e.key.toLowerCase();
      const st = useStudioStore.getState();
      const inFreeFly = st.cameraDirectorOpen && st.cameraMoveMode === 'freefly' && !st.activeModal;

      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !st.activeModal &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const sel = st.selection;
        if (!sel) return;
        e.preventDefault();
        if (sel.type === 'attachment') {
          st.detachObject(sel.attachmentId);
        } else if (sel.type === 'mob' || sel.type === 'mobBone') {
          st.removeMob(sel.mobId);
        } else if (sel.type === 'breakable') {
          st.removeBreakableProp(sel.propId);
        } else if (sel.type === 'cube') {
          st.deleteCube(sel.cubeId);
        } else if (sel.type === 'bgBlock') {
          st.deleteBgBlock(sel.blockUid);
        } else if (sel.type === 'imported') {
          st.deleteImportedModel(sel.importedId);
        } else if (sel.type === 'character') {
          if (st.characters.length > 1) {
            st.removeCharacter(sel.characterId);
          } else {
            st.notify('Cannot delete the last character in the scene', 'info');
          }
        }
        return;
      }

      if (key === 'c') {
        st.toggleCameraDirector();
      } else if (key === 'l' && !st.activeModal) {
        st.toggleCameraLocked();
        const lockedNow = useStudioStore.getState().cameraLocked;
        st.notify(lockedNow ? 'Camera locked (L to unlock)' : 'Camera unlocked', 'info');
      } else if (key === 'g') {
        st.setTransformMode('translate');
      } else if (key === 'r') {
        st.setTransformMode('rotate');
      } else if (key === 's' && !inFreeFly) {
        st.setTransformMode('scale');
      } else if (key === 'b') {
        st.toggleBgBuilder();
      } else if (key === 'h') {
        st.toggleZenMode();
      } else if (key === 'p') {
        st.setActiveModal('camera-photo');
      } else if (key === 'f') {
        st.requestCameraView('focus');
      } else if (e.code === 'Space') {
        e.preventDefault();
        st.setIsPlaying(!st.isPlaying);
      } else if (key === 'escape') {
        st.setActiveModal(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showSideBgDrawer = !zenMode && bgBuilderActive && bgDrawerDock === 'right';
  const showBottomBgDrawer = !zenMode && bgBuilderActive && bgDrawerDock === 'bottom';

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#111318] text-[#E8ECF2]">
      <TopToolbar />

      <main className="relative flex-1 flex min-h-0 overflow-hidden">
        {!zenMode && leftPanelOpen && <LeftAssetPanel />}
        <ErrorBoundary label="the 3D viewport">
          <Viewport3D />
        </ErrorBoundary>
        {showSideBgDrawer && <BackgroundBuilderBar />}
        {!zenMode && rightPanelOpen && !showSideBgDrawer && <RightInspectorPanel />}

        {zenMode && (
          <button
            type="button"
            data-testid="exit-zen-mode-btn"
            onClick={() => setZenMode(false)}
            title="Restore all studio panels (H)"
            aria-label="Exit Focus Mode"
            className="absolute top-3 right-3 z-30 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#181D27] hover:bg-[#232B3A] border border-emerald-500/60 text-emerald-200 rounded-md shadow-lg"
          >
            <Minimize2 className="w-3.5 h-3.5 text-emerald-400" />
            Show Panels (H)
          </button>
        )}
      </main>

      {showBottomBgDrawer && <BackgroundBuilderBar />}
      {!zenMode && timelineOpen && !showBottomBgDrawer && <AnimationTimeline />}

      <StudioModals />
      <RecoverSessionBanner />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-md border text-xs font-medium shadow-lg ${
            toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-600/70 text-rose-100'
              : toast.kind === 'success'
                ? 'bg-[#16251F] border-emerald-500/60 text-emerald-100'
                : 'bg-[#1B202B] border-[#343D4F] text-[#E8ECF2]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
