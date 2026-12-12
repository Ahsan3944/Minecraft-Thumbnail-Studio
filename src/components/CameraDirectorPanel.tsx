import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookmarkPlus,
  Camera,
  Compass,
  Crosshair,
  Download,
  Frame,
  Lock,
  Move,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sliders,
  Trash2,
  Unlock,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import type { CameraFrameAspect, CameraRigState, Vec3 } from '../types/studio';
import type { CameraDirectorPresetId } from '../engine/cameraDirectorMath';

type DirectorTab = 'move' | 'angles' | 'saved';

const CINEMA_PRESETS: Array<{ id: CameraDirectorPresetId; label: string }> = [
  { id: 'hero_right', label: 'Hero 3/4 R' },
  { id: 'hero_left', label: 'Hero 3/4 L' },
  { id: 'low_hero', label: 'Low Epic' },
  { id: 'portrait', label: 'Close Portrait' },
  { id: 'over_shoulder', label: 'Over Shoulder' },
  { id: 'wide_city', label: 'Wide City' },
  { id: 'dutch_action', label: 'Dutch Action' },
  { id: 'front', label: 'Front' },
  { id: 'left', label: 'Side' },
  { id: 'top', label: 'Top Down' },
  { id: 'back', label: 'Back' },
  { id: 'perspective', label: 'Reset 3D' },
];

const ASPECT_OPTIONS: CameraFrameAspect[] = ['16:9', '9:16', '1:1', '4:3', '21:9'];

export const CameraDirectorPanel: React.FC = () => {
  const viewportBridge = useStudioStore((s) => s.viewportBridge);
  const cameraFov = useStudioStore((s) => s.cameraFov);
  const cameraRoll = useStudioStore((s) => s.cameraRoll);
  const cameraProjection = useStudioStore((s) => s.cameraProjection);
  const cameraLocked = useStudioStore((s) => s.cameraLocked);
  const cameraMoveMode = useStudioStore((s) => s.cameraMoveMode);
  const cameraMoveSpeed = useStudioStore((s) => s.cameraMoveSpeed);
  const cameraBookmarks = useStudioStore((s) => s.cameraBookmarks);
  const cameraFrame = useStudioStore((s) => s.cameraFrame);

  const setCameraDirectorOpen = useStudioStore((s) => s.setCameraDirectorOpen);
  const setCameraFov = useStudioStore((s) => s.setCameraFov);
  const setCameraRoll = useStudioStore((s) => s.setCameraRoll);
  const setCameraProjection = useStudioStore((s) => s.setCameraProjection);
  const toggleCameraLocked = useStudioStore((s) => s.toggleCameraLocked);
  const setCameraMoveMode = useStudioStore((s) => s.setCameraMoveMode);
  const setCameraMoveSpeed = useStudioStore((s) => s.setCameraMoveSpeed);
  const applyRandomCameraAngle = useStudioStore((s) => s.applyRandomCameraAngle);
  const saveCameraBookmark = useStudioStore((s) => s.saveCameraBookmark);
  const applyCameraBookmark = useStudioStore((s) => s.applyCameraBookmark);
  const deleteCameraBookmark = useStudioStore((s) => s.deleteCameraBookmark);
  const updateCameraFrame = useStudioStore((s) => s.updateCameraFrame);
  const setActiveModal = useStudioStore((s) => s.setActiveModal);
  const projectName = useStudioStore((s) => s.projectName);
  const notify = useStudioStore((s) => s.notify);

  const [activeTab, setActiveTab] = useState<DirectorTab>('move');
  const [snapping, setSnapping] = useState(false);
  const [bookmarkName, setBookmarkName] = useState('');
  const [camSnap, setCamSnap] = useState<CameraRigState>(() => {
    const initial = viewportBridge?.getCameraSnapshot();
    return (
      initial ?? {
        position: [-2.6, 2.3, 9.8],
        target: [0.5, 3.2, -2.5],
        fov: cameraFov,
        roll: cameraRoll,
        projection: cameraProjection,
        yaw: -14,
        pitch: -4,
        distance: 12.7,
      }
    );
  });

  // Live bidirectional telemetry sync from 3D viewport
  useEffect(() => {
    if (!viewportBridge) return;
    const initial = viewportBridge.getCameraSnapshot();
    if (initial) setCamSnap(initial);
    const unsub = viewportBridge.subscribeCameraChange?.((next) => {
      setCamSnap(next);
    });
    return () => {
      unsub?.();
    };
  }, [viewportBridge]);

  // Continuous press-and-hold helper for silky physical & rotational D-Pad movement
  const holdTimerRef = useRef<number | null>(null);
  const stopHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };
  useEffect(() => stopHold, []);

  useEffect(() => {
    if (cameraLocked) stopHold();
  }, [cameraLocked]);

  const startHold = (stepFn: () => void) => {
    if (cameraLocked) return;
    stopHold();
    stepFn();
    holdTimerRef.current = window.setInterval(stepFn, 65);
  };

  const moveStep = 0.55 * cameraMoveSpeed;
  const rotStep = 6 * Math.max(0.5, Math.min(2, cameraMoveSpeed));

  const handlePhysicalMove = (right: number, up: number, forward: number) => {
    if (cameraLocked) return;
    viewportBridge?.moveCameraPhysical(right * moveStep, up * moveStep, forward * moveStep);
  };

  const handleRotate = (deltaYaw: number, deltaPitch: number) => {
    if (cameraLocked) return;
    if (cameraMoveMode === 'freefly') {
      viewportBridge?.rotateCameraInPlace(deltaYaw * rotStep, deltaPitch * rotStep);
    } else {
      viewportBridge?.orbitCameraBy(deltaYaw * rotStep, deltaPitch * rotStep, 0);
    }
  };

  const handleZoom = (deltaDist: number) => {
    if (cameraLocked) return;
    viewportBridge?.orbitCameraBy(0, 0, deltaDist * moveStep * 1.4);
  };

  const handleExactPosChange = (axis: 0 | 1 | 2, val: number) => {
    if (cameraLocked || !Number.isFinite(val)) return;
    const nextPos: Vec3 = [...camSnap.position];
    nextPos[axis] = val;
    viewportBridge?.setCameraPose(nextPos, camSnap.target, cameraFov, cameraRoll);
  };

  const handleExactTargetChange = (axis: 0 | 1 | 2, val: number) => {
    if (cameraLocked || !Number.isFinite(val)) return;
    const nextTarget: Vec3 = [...camSnap.target];
    nextTarget[axis] = val;
    viewportBridge?.setCameraPose(camSnap.position, nextTarget, cameraFov, cameraRoll);
  };

  const handleSnapEyeLevel = () => {
    if (cameraLocked) return;
    const nextPos: Vec3 = [camSnap.position[0], camSnap.target[1], camSnap.position[2]];
    viewportBridge?.setCameraPose(nextPos, camSnap.target, cameraFov, 0);
    setCameraRoll(0);
  };

  const handleQuickSnapPng = async () => {
    if (!viewportBridge || snapping) return;
    setSnapping(true);
    try {
      const dataUrl = await viewportBridge.exportTransparentPng({
        width: 1920,
        height: 1080,
        transparent: false,
        layer: 'full',
      });
      if (dataUrl) {
        const safeName = (projectName || 'ultraop_shot').replace(/[^a-z0-9_-]/gi, '_');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `${safeName}_1080p.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        notify('Downloaded 1920×1080 PNG snapshot', 'success');
      }
    } finally {
      setSnapping(false);
    }
  };

  const dpadBtn =
    'flex items-center justify-center rounded border border-[#2C3446] bg-[#161B25] hover:bg-[#232B3B] active:bg-sky-600/40 active:border-sky-400 text-[#D8E1EE] hover:text-white transition-colors select-none';

  return (
    <aside
      aria-label="Live Camera Director"
      data-testid="camera-director-panel"
      className="pointer-events-auto absolute top-[84px] right-2.5 z-30 w-[308px] max-h-[calc(100%-6.25rem)] flex flex-col bg-[#141821]/95 border border-[#2E374A] rounded-lg shadow-2xl overflow-hidden text-[#E5EBF4]"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between px-2.5 py-2 border-b border-[#252D3D] bg-[#191F2C] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Video className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="text-xs font-semibold text-white truncate">Camera Director</span>
          {cameraLocked && (
            <span className="px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Locked
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="camera-director-quick-snap-btn"
            disabled={snapping}
            onClick={() => void handleQuickSnapPng()}
            title="Quick Snap & Download 1920×1080 PNG of Current View"
            aria-label="Quick Snap PNG"
            className="p-1 rounded border bg-emerald-600/20 hover:bg-emerald-600/35 border-emerald-500/45 text-emerald-200 disabled:opacity-45 transition-colors"
          >
            <Download className="w-3 h-3" />
          </button>
          <button
            type="button"
            data-testid="camera-director-lock-btn"
            onClick={toggleCameraLocked}
            title={cameraLocked ? 'Unlock 3D Viewport Camera Drag' : 'Lock Camera to Prevent Accidental Bumps'}
            aria-label={cameraLocked ? 'Unlock Camera' : 'Lock Camera'}
            className={`p-1 rounded border transition-colors ${
              cameraLocked
                ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                : 'bg-[#121620] border-[#293142] text-[#9AA6B8] hover:text-white'
            }`}
          >
            {cameraLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
          </button>
          <button
            type="button"
            data-testid="camera-director-close-btn"
            onClick={() => setCameraDirectorOpen(false)}
            aria-label="Close Camera Director"
            title="Close Camera Director (C)"
            className="p-1 rounded text-[#8F9BB0] hover:text-white hover:bg-[#252E3F]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Telemetry Strip */}
      <div
        data-testid="camera-director-telemetry"
        className="flex items-center justify-between px-2.5 py-1 bg-[#10131A] border-b border-[#222937] text-[10px] font-mono-num text-[#9BA8BC] shrink-0"
      >
        <span>
          Yaw <strong className="text-sky-300">{camSnap.yaw.toFixed(0)}°</strong> · Pitch{' '}
          <strong className="text-sky-300">{camSnap.pitch.toFixed(0)}°</strong>
        </span>
        <span>
          Dist <strong className="text-emerald-300">{camSnap.distance.toFixed(1)}m</strong> · FOV{' '}
          <strong className="text-amber-300">{cameraFov}°</strong>
        </span>
      </div>

      {/* 3 Clean Tabs */}
      <div
        role="tablist"
        aria-label="Camera Director Tabs"
        className="grid grid-cols-3 gap-1 p-1.5 bg-[#151A24] border-b border-[#252D3D] shrink-0"
      >
        {(
          [
            ['move', 'Move & Look', Move],
            ['angles', 'Angles & XYZ', Sliders],
            ['saved', 'Saved', Camera],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            data-testid={`camera-director-tab-${id}`}
            onClick={() => setActiveTab(id)}
            className={`flex items-center justify-center gap-1 py-1 px-1.5 text-[10px] rounded font-medium transition-colors ${
              activeTab === id
                ? 'bg-sky-600 text-white font-semibold'
                : 'bg-[#10141D] text-[#98A4B8] hover:text-white border border-[#242C3C]'
            }`}
          >
            <Icon className="w-3 h-3 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* Camera Lock Guard Banner */}
      {cameraLocked && (
        <div
          data-testid="camera-director-locked-banner"
          className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-amber-950/60 border-b border-amber-500/40 text-[10px] text-amber-200 shrink-0"
        >
          <span className="truncate">Camera locked — movement &amp; angles protected</span>
          <button
            type="button"
            onClick={toggleCameraLocked}
            className="px-1.5 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-100 font-semibold shrink-0"
          >
            Unlock
          </button>
        </div>
      )}

      {/* Scrollable Body */}
      <div
        className={`flex-1 overflow-y-auto p-2.5 space-y-2.5 ${
          cameraLocked && activeTab !== 'saved' ? 'opacity-55 pointer-events-none select-none' : ''
        }`}
      >
        {/* ================================================================
            TAB 1: PHYSICAL MOVE & ROTATIONAL LOOK CONTROLLER
           ================================================================ */}
        {activeTab === 'move' && (
          <>
            {/* Mode Switch (Orbit vs Free-Fly) + Speed */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="grid grid-cols-2 gap-1 flex-1 bg-[#0F131A] p-0.5 rounded border border-[#252D3E]">
                <button
                  type="button"
                  data-testid="camera-mode-orbit-btn"
                  onClick={() => setCameraMoveMode('orbit')}
                  className={`py-1 text-[10px] rounded font-medium transition-colors ${
                    cameraMoveMode === 'orbit'
                      ? 'bg-sky-600 text-white font-semibold'
                      : 'text-[#929FB3] hover:text-white'
                  }`}
                >
                  Orbit Subject
                </button>
                <button
                  type="button"
                  data-testid="camera-mode-freefly-btn"
                  onClick={() => setCameraMoveMode('freefly')}
                  className={`py-1 text-[10px] rounded font-medium transition-colors ${
                    cameraMoveMode === 'freefly'
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-[#929FB3] hover:text-white'
                  }`}
                >
                  Free-Fly WASD
                </button>
              </div>
              <div className="flex items-center gap-0.5 bg-[#0F131A] p-0.5 rounded border border-[#252D3E]">
                {[
                  { label: '0.3x', val: 0.35 },
                  { label: '1x', val: 1 },
                  { label: '3x', val: 3 },
                ].map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => setCameraMoveSpeed(sp.val)}
                    title={`Movement speed ${sp.label}`}
                    className={`px-1.5 py-1 text-[10px] font-mono-num rounded ${
                      Math.abs(cameraMoveSpeed - sp.val) < 0.1
                        ? 'bg-[#2B354A] text-white font-semibold'
                        : 'text-[#8491A6] hover:text-white'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            {cameraMoveMode === 'freefly' && (
              <div className="px-2 py-1 rounded bg-emerald-950/35 border border-emerald-500/35 text-[10px] text-emerald-200 leading-snug">
                Keyboard Active: <strong>W/A/S/D</strong> Move · <strong>E/Q</strong> Up/Down ·{' '}
                <strong>Arrows</strong> Rotate Look
              </div>
            )}

            {/* Physical Movement Pad + Rotational Look Pad side-by-side */}
            <div className="grid grid-cols-2 gap-2">
              {/* Physical Move D-Pad */}
              <div className="p-2 rounded-md bg-[#10141D] border border-[#252D3D] space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#C9D4E6]">
                  <span>Move Camera</span>
                  <span className="text-[9px] text-[#7D8A9F] font-mono-num">XYZ</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    data-testid="cam-move-down-btn"
                    onMouseDown={() => startHold(() => handlePhysicalMove(0, -1, 0))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Move Down (Q)"
                    className={`${dpadBtn} h-7 text-[10px] font-semibold text-amber-300`}
                  >
                    Dn
                  </button>
                  <button
                    type="button"
                    data-testid="cam-move-forward-btn"
                    onMouseDown={() => startHold(() => handlePhysicalMove(0, 0, 1))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Move Forward (W)"
                    aria-label="Move Camera Forward"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="cam-move-up-btn"
                    onMouseDown={() => startHold(() => handlePhysicalMove(0, 1, 0))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Move Up (E)"
                    className={`${dpadBtn} h-7 text-[10px] font-semibold text-emerald-300`}
                  >
                    Up
                  </button>

                  <button
                    type="button"
                    data-testid="cam-move-left-btn"
                    onMouseDown={() => startHold(() => handlePhysicalMove(-1, 0, 0))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Move Left (A)"
                    aria-label="Move Camera Left"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="cam-move-back-btn"
                    onMouseDown={() => startHold(() => handlePhysicalMove(0, 0, -1))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Move Back (S)"
                    aria-label="Move Camera Backward"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="cam-move-right-btn"
                    onMouseDown={() => startHold(() => handlePhysicalMove(1, 0, 0))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Move Right (D)"
                    aria-label="Move Camera Right"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Rotational Look / Orbit Pad */}
              <div className="p-2 rounded-md bg-[#10141D] border border-[#252D3D] space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#C9D4E6]">
                  <span>{cameraMoveMode === 'freefly' ? 'Rotate Look' : 'Orbit Angle'}</span>
                  <Compass className="w-3 h-3 text-sky-400" />
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    data-testid="cam-zoom-out-btn"
                    onMouseDown={() => startHold(() => handleZoom(1))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Zoom Out"
                    aria-label="Zoom Out"
                    className={`${dpadBtn} h-7`}
                  >
                    <ZoomOut className="w-3.5 h-3.5 text-sky-300" />
                  </button>
                  <button
                    type="button"
                    data-testid="cam-rot-up-btn"
                    onMouseDown={() => startHold(() => handleRotate(0, 1))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Tilt Up"
                    aria-label="Rotate Camera Up"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="cam-zoom-in-btn"
                    onMouseDown={() => startHold(() => handleZoom(-1))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Zoom In"
                    aria-label="Zoom In"
                    className={`${dpadBtn} h-7`}
                  >
                    <ZoomIn className="w-3.5 h-3.5 text-emerald-300" />
                  </button>

                  <button
                    type="button"
                    data-testid="cam-rot-left-btn"
                    onMouseDown={() => startHold(() => handleRotate(-1, 0))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Rotate Left"
                    aria-label="Rotate Camera Left"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="cam-rot-down-btn"
                    onMouseDown={() => startHold(() => handleRotate(0, -1))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Tilt Down"
                    aria-label="Rotate Camera Down"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="cam-rot-right-btn"
                    onMouseDown={() => startHold(() => handleRotate(1, 0))}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    title="Rotate Right"
                    aria-label="Rotate Camera Right"
                    className={`${dpadBtn} h-7`}
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Dutch Roll + Quick Snap Actions */}
            <div className="p-2 rounded-md bg-[#10141D] border border-[#252D3D] space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] text-[#A4B0C4]">
                  Dutch Tilt: <strong className="text-white font-mono-num">{cameraRoll}°</strong>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCameraRoll(cameraRoll - 5)}
                    className="px-1.5 py-0.5 text-[10px] rounded bg-[#181E2B] hover:bg-[#252E40] border border-[#2C3548] flex items-center gap-0.5"
                  >
                    <RotateCcw className="w-2.5 h-2.5" /> -5°
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraRoll(0)}
                    className="px-1.5 py-0.5 text-[10px] rounded bg-[#181E2B] hover:bg-[#252E40] border border-[#2C3548]"
                  >
                    0°
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraRoll(cameraRoll + 5)}
                    className="px-1.5 py-0.5 text-[10px] rounded bg-[#181E2B] hover:bg-[#252E40] border border-[#2C3548] flex items-center gap-0.5"
                  >
                    <RotateCw className="w-2.5 h-2.5" /> +5°
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  data-testid="cam-snap-character-btn"
                  onClick={() => viewportBridge?.applyCharacterCameraPreset('hero_right')}
                  className="flex items-center justify-center gap-1 py-1 px-1.5 text-[10px] font-medium rounded bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-emerald-200"
                >
                  <Crosshair className="w-3 h-3" />
                  Snap Hero
                </button>
                <button
                  type="button"
                  data-testid="cam-eye-level-btn"
                  onClick={handleSnapEyeLevel}
                  className="py-1 px-1.5 text-[10px] font-medium rounded bg-[#181F2D] hover:bg-[#232D40] border border-[#2A3447] text-[#C8D3E6]"
                >
                  Eye Level
                </button>
                <button
                  type="button"
                  onClick={applyRandomCameraAngle}
                  className="flex items-center justify-center gap-1 py-1 px-1.5 text-[10px] font-medium rounded bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/45 text-amber-200"
                >
                  <Shuffle className="w-3 h-3" />
                  Random
                </button>
              </div>
            </div>

            {/* Quick Cinema Presets Grid (always 1-click centered on active character) */}
            <div className="space-y-1">
              <div className="text-[10px] font-semibold text-[#9BA7BA]">
                Instant Character Angles
              </div>
              <div className="grid grid-cols-3 gap-1">
                {CINEMA_PRESETS.slice(0, 9).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`cam-preset-${p.id}`}
                    onClick={() => viewportBridge?.applyCharacterCameraPreset(p.id)}
                    className="py-1 px-1.5 text-[10px] rounded bg-[#181E2B] hover:bg-sky-600/30 border border-[#293245] hover:border-sky-400/60 text-[#CBD5E6] hover:text-white truncate transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ================================================================
            TAB 2: EXACT ANGLES, LENS FOV & COORDINATE INPUTS
           ================================================================ */}
        {activeTab === 'angles' && (
          <>
            {/* Live Orbit Sliders */}
            <div className="p-2 rounded-md bg-[#10141D] border border-[#252D3D] space-y-2">
              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] text-[#AEB9CC]">
                  <span>Horizontal Yaw</span>
                  <span className="font-mono-num text-sky-300">{camSnap.yaw.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  data-testid="cam-slider-yaw"
                  min={-180}
                  max={180}
                  step={1}
                  value={camSnap.yaw}
                  onChange={(e) =>
                    viewportBridge?.setCameraSpherical(
                      Number(e.target.value),
                      camSnap.pitch,
                      camSnap.distance,
                      cameraFov,
                      cameraRoll
                    )
                  }
                  className="w-full accent-sky-500"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] text-[#AEB9CC]">
                  <span>Vertical Pitch</span>
                  <span className="font-mono-num text-sky-300">{camSnap.pitch.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  data-testid="cam-slider-pitch"
                  min={-85}
                  max={85}
                  step={1}
                  value={camSnap.pitch}
                  onChange={(e) =>
                    viewportBridge?.setCameraSpherical(
                      camSnap.yaw,
                      Number(e.target.value),
                      camSnap.distance,
                      cameraFov,
                      cameraRoll
                    )
                  }
                  className="w-full accent-sky-500"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] text-[#AEB9CC]">
                  <span>Distance</span>
                  <span className="font-mono-num text-emerald-300">{camSnap.distance.toFixed(1)} blocks</span>
                </div>
                <input
                  type="range"
                  data-testid="cam-slider-distance"
                  min={1}
                  max={60}
                  step={0.2}
                  value={Math.min(60, camSnap.distance)}
                  onChange={(e) =>
                    viewportBridge?.setCameraSpherical(
                      camSnap.yaw,
                      camSnap.pitch,
                      Number(e.target.value),
                      cameraFov,
                      cameraRoll
                    )
                  }
                  className="w-full accent-emerald-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#202736]">
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] text-[#AEB9CC]">
                    <span>Lens FOV</span>
                    <span className="font-mono-num text-amber-300">{cameraFov}°</span>
                  </div>
                  <input
                    type="range"
                    data-testid="cam-slider-fov"
                    min={18}
                    max={95}
                    step={1}
                    value={cameraFov}
                    onChange={(e) => setCameraFov(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </label>

                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] text-[#AEB9CC]">
                    <span>Roll Tilt</span>
                    <span className="font-mono-num text-purple-300">{cameraRoll}°</span>
                  </div>
                  <input
                    type="range"
                    data-testid="cam-slider-roll"
                    min={-45}
                    max={45}
                    step={1}
                    value={cameraRoll}
                    onChange={(e) => setCameraRoll(Number(e.target.value))}
                    className="w-full accent-purple-500"
                  />
                </label>
              </div>
            </div>

            {/* Exact 3D Camera Position & Target Numeric Inputs */}
            <div className="p-2 rounded-md bg-[#10141D] border border-[#252D3D] space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-[#A0ACC0]">
                <span className="font-semibold">Camera Position (X / Y / Z)</span>
                <button
                  type="button"
                  onClick={() =>
                    setCameraProjection(
                      cameraProjection === 'perspective' ? 'orthographic' : 'perspective'
                    )
                  }
                  className="px-1.5 py-0.5 rounded bg-[#1B2230] border border-[#2D374B] text-[9px] text-sky-300"
                >
                  {cameraProjection === 'perspective' ? 'Perspective' : 'Orthographic'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                  <label key={axis} className="flex items-center gap-1 bg-[#161B25] border border-[#273043] rounded px-1.5 py-0.5">
                    <span className="text-[9px] text-[#7D8A9F] font-semibold">{axis}</span>
                    <input
                      type="number"
                      step={0.5}
                      aria-label={`Camera Position ${axis}`}
                      value={Number(camSnap.position[idx].toFixed(2))}
                      onChange={(e) => handleExactPosChange(idx as 0 | 1 | 2, Number(e.target.value))}
                      className="w-full bg-transparent text-[10px] font-mono-num text-white outline-none"
                    />
                  </label>
                ))}
              </div>

              <div className="text-[10px] font-semibold text-[#A0ACC0] pt-1">
                Look-At Target (X / Y / Z)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                  <label key={axis} className="flex items-center gap-1 bg-[#161B25] border border-[#273043] rounded px-1.5 py-0.5">
                    <span className="text-[9px] text-[#7D8A9F] font-semibold">{axis}</span>
                    <input
                      type="number"
                      step={0.5}
                      aria-label={`Camera Target ${axis}`}
                      value={Number(camSnap.target[idx].toFixed(2))}
                      onChange={(e) => handleExactTargetChange(idx as 0 | 1 | 2, Number(e.target.value))}
                      className="w-full bg-transparent text-[10px] font-mono-num text-white outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Composition Frame Grill */}
            <div className="p-2 rounded-md bg-[#10141D] border border-[#252D3D] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-[#C9D4E6] flex items-center gap-1">
                  <Frame className="w-3 h-3 text-emerald-400" />
                  Camera Grill & Ratio
                </span>
                <button
                  type="button"
                  onClick={() => updateCameraFrame({ enabled: !cameraFrame.enabled })}
                  className={`px-2 py-0.5 text-[10px] rounded border ${
                    cameraFrame.enabled
                      ? 'bg-emerald-600 border-emerald-500 text-white font-semibold'
                      : 'bg-[#181F2D] border-[#2A3346] text-[#9BA7BA]'
                  }`}
                >
                  {cameraFrame.enabled ? 'Grill ON' : 'Grill OFF'}
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {ASPECT_OPTIONS.map((asp) => (
                  <button
                    key={asp}
                    type="button"
                    onClick={() => updateCameraFrame({ enabled: true, aspect: asp })}
                    className={`py-0.5 text-[10px] font-mono-num rounded border ${
                      cameraFrame.enabled && cameraFrame.aspect === asp
                        ? 'bg-emerald-600/30 border-emerald-400 text-white font-semibold'
                        : 'bg-[#161B25] border-[#273042] text-[#9AA6B8] hover:text-white'
                    }`}
                  >
                    {asp}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ================================================================
            TAB 3: SAVED CAMERA ANGLES & 4K/8K PHOTO STUDIO
           ================================================================ */}
        {activeTab === 'saved' && (
          <>
            <div className="p-2 rounded-md bg-[#10141D] border border-[#252D3D] space-y-2">
              <div className="text-[10px] font-semibold text-[#C9D4E6]">
                Save Current Camera Angle
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  data-testid="cam-bookmark-name-input"
                  value={bookmarkName}
                  onChange={(e) => setBookmarkName(e.target.value)}
                  placeholder="e.g. Thumbnail Hero Shot..."
                  aria-label="Camera Bookmark Name"
                  className="flex-1 min-w-0 bg-[#161C27] border border-[#293347] focus:border-sky-500 rounded px-2 py-1 text-[11px] text-white outline-none"
                />
                <button
                  type="button"
                  data-testid="cam-bookmark-save-btn"
                  onClick={() => {
                    saveCameraBookmark(bookmarkName);
                    setBookmarkName('');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded shrink-0"
                >
                  <BookmarkPlus className="w-3 h-3" />
                  Save
                </button>
              </div>

              {cameraBookmarks.length === 0 ? (
                <div className="text-[10px] text-[#7D8A9F] py-2 text-center border border-dashed border-[#273042] rounded">
                  No saved angles yet. Position your camera and click Save!
                </div>
              ) : (
                <div className="space-y-1 max-h-44 overflow-y-auto">
                  {cameraBookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-1 px-2 py-1 rounded bg-[#161C27] border border-[#273043]"
                    >
                      <button
                        type="button"
                        disabled={cameraLocked}
                        onClick={() => {
                          if (!cameraLocked) applyCameraBookmark(bm.id);
                        }}
                        className="flex-1 text-left text-[10px] text-[#DCE4F0] hover:text-sky-300 disabled:opacity-45 disabled:cursor-not-allowed truncate font-medium"
                      >
                        {bm.name}{' '}
                        <span className="text-[9px] text-[#7E8BA0] font-mono-num">
                          (FOV {bm.fov}°)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCameraBookmark(bm.id)}
                        aria-label={`Delete ${bm.name}`}
                        className="p-0.5 text-[#7E8BA0] hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={snapping}
                onClick={() => void handleQuickSnapPng()}
                className="py-2 px-2 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-[11px] font-semibold flex items-center justify-center gap-1 shadow"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                {snapping ? 'Snapping...' : 'Quick 1080p PNG'}
              </button>
              <button
                type="button"
                data-testid="cam-open-photo-studio-btn"
                onClick={() => setActiveModal('camera-photo')}
                className="py-2 px-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1 shadow"
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                4K / 8K Studio
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
