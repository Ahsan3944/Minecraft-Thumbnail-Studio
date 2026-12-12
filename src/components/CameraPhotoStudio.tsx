import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  CloudFog,
  Download,
  Frame,
  Layers,
  RotateCcw,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { createDefaultAtmosphere } from '../engine/backgroundBuilder';
import { SMOKE_COLOR_SWATCHES } from '../engine/cameraAndGroupUtils';
import type { CameraViewPreset, PhotoCaptureLayer } from '../types/studio';

function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

const ANGLE_PRESETS: Array<{ id: CameraViewPreset; label: string }> = [
  { id: 'hero_right', label: 'Hero 3/4 Right' },
  { id: 'hero_left', label: 'Hero 3/4 Left' },
  { id: 'low_hero', label: 'Low Heroic' },
  { id: 'portrait', label: 'Close Portrait' },
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left Side' },
  { id: 'right', label: 'Right Side' },
  { id: 'top', label: 'Top Down' },
  { id: 'perspective', label: 'Reset 3D' },
];

const RESOLUTIONS: Array<{ label: string; w: number; h: number }> = [
  { label: '1280 × 720 (HD)', w: 1280, h: 720 },
  { label: '1920 × 1080 (Full HD)', w: 1920, h: 1080 },
  { label: '2560 × 1440 (2K QHD)', w: 2560, h: 1440 },
  { label: '3840 × 2160 (4K UHD)', w: 3840, h: 2160 },
  { label: '7680 × 4320 (8K UHD)', w: 7680, h: 4320 },
  { label: '2160 × 3840 (4K Shorts 9:16)', w: 2160, h: 3840 },
];

export const CameraPhotoStudio: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const viewportBridge = useStudioStore((s) => s.viewportBridge);
  const cameraFov = useStudioStore((s) => s.cameraFov);
  const cameraRoll = useStudioStore((s) => s.cameraRoll);
  const cameraProjection = useStudioStore((s) => s.cameraProjection);
  const cameraBookmarks = useStudioStore((s) => s.cameraBookmarks);
  const capturedPhotos = useStudioStore((s) => s.capturedPhotos);
  const projectName = useStudioStore((s) => s.projectName);
  const cameraFrame = useStudioStore((s) => s.cameraFrame);
  const atmosphere =
    useStudioStore((s) => s.backgroundWorld.atmosphere) ?? createDefaultAtmosphere();

  const requestCameraView = useStudioStore((s) => s.requestCameraView);
  const applyRandomCameraAngle = useStudioStore((s) => s.applyRandomCameraAngle);
  const updateAtmosphere = useStudioStore((s) => s.updateAtmosphere);
  const setCameraProjection = useStudioStore((s) => s.setCameraProjection);
  const setCameraFov = useStudioStore((s) => s.setCameraFov);
  const setCameraRoll = useStudioStore((s) => s.setCameraRoll);
  const updateCameraFrame = useStudioStore((s) => s.updateCameraFrame);
  const saveCameraBookmark = useStudioStore((s) => s.saveCameraBookmark);
  const applyCameraBookmark = useStudioStore((s) => s.applyCameraBookmark);
  const deleteCameraBookmark = useStudioStore((s) => s.deleteCameraBookmark);
  const addCapturedPhoto = useStudioStore((s) => s.addCapturedPhoto);
  const deleteCapturedPhoto = useStudioStore((s) => s.deleteCapturedPhoto);
  const clearCapturedPhotos = useStudioStore((s) => s.clearCapturedPhotos);
  const notify = useStudioStore((s) => s.notify);

  const [yaw, setYaw] = useState(34);
  const [pitch, setPitch] = useState(14);
  const [distance, setDistance] = useState(4.2);
  const [layer, setLayer] = useState<PhotoCaptureLayer>('full');
  const [transparent, setTransparent] = useState(false);
  const [resIdx, setResIdx] = useState(3); // Default to crisp 4K UHD (3840x2160)
  const [bookmarkName, setBookmarkName] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const refreshCameraValues = () => {
    const snap = viewportBridge?.getCameraSnapshot();
    if (snap) {
      setYaw(snap.yaw);
      setPitch(snap.pitch);
      setDistance(snap.distance);
    }
  };

  const refreshLivePreview = async () => {
    if (!viewportBridge) return;
    const url = await viewportBridge.exportTransparentPng({
      width: 640,
      height: 360,
      transparent: layer === 'character_cutout' ? true : transparent,
      layer,
    });
    if (url) setPreviewUrl(url);
  };

  useEffect(() => {
    refreshCameraValues();
    void refreshLivePreview();
    const unsub = viewportBridge?.subscribeCameraChange?.((next) => {
      setYaw(next.yaw);
      setPitch(next.pitch);
      setDistance(next.distance);
    });
    return () => {
      unsub?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewportBridge, layer, transparent]);

  const scheduleSettledRefresh = () => {
    window.setTimeout(() => {
      refreshCameraValues();
      void refreshLivePreview();
    }, 220);
    window.setTimeout(() => {
      refreshCameraValues();
      void refreshLivePreview();
    }, 680);
  };

  const applySpherical = (nextYaw: number, nextPitch: number, nextDist: number) => {
    setYaw(nextYaw);
    setPitch(nextPitch);
    setDistance(nextDist);
    viewportBridge?.setCameraSpherical(nextYaw, nextPitch, nextDist, cameraFov, cameraRoll);
    void refreshLivePreview();
  };

  const handlePresetClick = (preset: CameraViewPreset) => {
    requestCameraView(preset);
    scheduleSettledRefresh();
  };

  const handleTakePhoto = async () => {
    if (!viewportBridge) return;
    setCapturing(true);
    const chosen = RESOLUTIONS[resIdx] ?? RESOLUTIONS[1];
    const effectiveTransparent = layer === 'character_cutout' ? true : transparent;
    const dataUrl = await viewportBridge.exportTransparentPng({
      width: chosen.w,
      height: chosen.h,
      transparent: effectiveTransparent,
      layer,
    });
    setCapturing(false);

    if (dataUrl) {
      const layerTag =
        layer === 'character_cutout'
          ? 'Cutout'
          : layer === 'background_only'
            ? 'Background'
            : 'Full Scene';
      const name = `${layerTag} #${capturedPhotos.length + 1}`;
      addCapturedPhoto({
        name,
        width: chosen.w,
        height: chosen.h,
        layer,
        transparent: effectiveTransparent,
        dataUrl,
      });
      setPreviewUrl(dataUrl);
      notify(`Captured ${chosen.w}×${chosen.h} photo (${layerTag})`, 'success');
    }
  };

  const handleCaptureBothSeparate = async () => {
    if (!viewportBridge) return;
    setCapturing(true);
    const chosen = RESOLUTIONS[resIdx] ?? RESOLUTIONS[3];
    const bgUrl = await viewportBridge.exportTransparentPng({
      width: chosen.w,
      height: chosen.h,
      transparent: false,
      layer: 'background_only',
    });
    const charUrl = await viewportBridge.exportTransparentPng({
      width: chosen.w,
      height: chosen.h,
      transparent: true,
      layer: 'character_cutout',
    });
    setCapturing(false);

    if (bgUrl) {
      addCapturedPhoto({
        name: `BG Layer (${chosen.w}×${chosen.h})`,
        width: chosen.w,
        height: chosen.h,
        layer: 'background_only',
        transparent: false,
        dataUrl: bgUrl,
      });
    }
    if (charUrl) {
      addCapturedPhoto({
        name: `Character Cutout (${chosen.w}×${chosen.h})`,
        width: chosen.w,
        height: chosen.h,
        layer: 'character_cutout',
        transparent: true,
        dataUrl: charUrl,
      });
      setPreviewUrl(charUrl);
    }
    notify(
      `Captured matched ${chosen.w}×${chosen.h} Background + Transparent Character PNG layers!`,
      'success'
    );
  };

  const safePrefix = (projectName || 'ultraop_shot').replace(/[^a-z0-9_-]/gi, '_');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Camera Angle and Photo Capture Studio"
      data-testid="camera-photo-studio-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#161920] border border-[#2D3444] rounded-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#272D3A]">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-[#F1F5F9]">
                Camera Angle & Photo Studio
              </h2>
              <p className="text-xs text-[#8D97A8]">
                Adjust camera angle, FOV, tilt, and capture crisp HD/4K photos of the full scene, character cutout, or background only.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Camera Photo Studio"
            className="p-1.5 text-[#8D97A8] hover:text-white hover:bg-[#232936] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Live Viewfinder + Shutter + Gallery */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative aspect-video w-full checkerboard-bg rounded-md border border-[#2D3444] overflow-hidden flex items-center justify-center">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Live Camera Viewfinder"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-xs text-[#8D97A8]">Preparing viewfinder...</span>
              )}
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#111318]/85 border border-[#2B313E] text-[10px] font-mono-num text-[#C8D0DE]">
                Yaw {yaw}° · Pitch {pitch}° · Dist {distance}m · FOV {cameraFov}°
              </div>
            </div>

            {/* Capture Settings & Shutter Button */}
            <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded-md space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['full', 'Full Scene + BG'],
                    ['character_cutout', 'Character Cutout'],
                    ['background_only', 'Background Only'],
                  ] as Array<[PhotoCaptureLayer, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setLayer(id);
                      if (id === 'character_cutout') setTransparent(true);
                    }}
                    className={`py-1.5 text-xs rounded border font-medium transition-colors ${
                      layer === id
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-[#12151C] border-[#272D3A] text-[#A0A8B8] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Photo Resolution"
                    value={resIdx}
                    onChange={(e) => setResIdx(Number(e.target.value))}
                    className="bg-[#111318] border border-[#272D3A] rounded px-2.5 py-1.5 text-xs font-mono-num text-[#E8ECF2]"
                  >
                    {RESOLUTIONS.map((r, i) => (
                      <option key={r.label} value={i}>
                        {r.label}
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center gap-1.5 text-xs text-[#D8DEE9] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={layer === 'character_cutout' ? true : transparent}
                      disabled={layer === 'character_cutout'}
                      onChange={(e) => setTransparent(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Transparent PNG
                  </label>

                  <button
                    type="button"
                    onClick={() => updateCameraFrame({ enabled: !cameraFrame.enabled })}
                    className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded border ${
                      cameraFrame.enabled
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                        : 'bg-[#12151C] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                    }`}
                  >
                    <Frame className="w-3 h-3" />
                    Frame {cameraFrame.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={capturing}
                    onClick={handleCaptureBothSeparate}
                    data-testid="capture-both-separate-btn"
                    title="Capture both Background Only (with Backdrop/Blur/Smoke) AND Transparent Character Cutout at the exact same camera angle"
                    className="px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded flex items-center gap-1.5 shadow"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Capture BG + Char
                  </button>

                  <button
                    type="button"
                    disabled={capturing}
                    onClick={handleTakePhoto}
                    data-testid="take-photo-btn"
                    className="px-4 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded flex items-center gap-1.5 shadow"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {capturing ? 'Rendering...' : 'Take Photo'}
                  </button>
                </div>
              </div>
            </div>

            {/* Captured Photo Gallery */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#C8D0DE]">
                  Captured Photos ({capturedPhotos.length})
                </h3>
                {capturedPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCapturedPhotos}
                    className="text-[11px] text-[#8D97A8] hover:text-rose-400"
                  >
                    Clear Gallery
                  </button>
                )}
              </div>

              {capturedPhotos.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#7C8698] bg-[#12151C] border border-[#242A36] rounded">
                  Click <strong>Take Photo</strong> to capture shots from any angle and download them directly for Photoshop or thumbnails.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                  {capturedPhotos.map((photo) => (
                    <div
                      key={photo.id}
                      data-testid="captured-photo-card"
                      className="bg-[#1B1F29] border border-[#272D3A] rounded overflow-hidden flex flex-col"
                    >
                      <div className="aspect-video checkerboard-bg overflow-hidden">
                        <img
                          src={photo.dataUrl}
                          alt={photo.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="p-1.5 flex items-center justify-between gap-1">
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-[#E8ECF2] truncate">
                            {photo.name}
                          </div>
                          <div className="text-[10px] font-mono-num text-[#8D97A8]">
                            {photo.width}×{photo.height}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              downloadDataUrl(
                                photo.dataUrl,
                                `${safePrefix}_${photo.name.replace(/\s+/g, '_').toLowerCase()}.png`
                              )
                            }
                            title="Download PNG"
                            aria-label={`Download ${photo.name}`}
                            className="p-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                          >
                            <Download className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCapturedPhoto(photo.id)}
                            title="Delete Photo"
                            aria-label={`Delete ${photo.name}`}
                            className="p-1 bg-[#12151C] hover:text-rose-400 text-[#8D97A8] rounded"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Camera Angle Presets, Live Sliders & Bookmarks */}
          <div className="lg:col-span-5 space-y-4">
            {/* Quick Angle Presets */}
            <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded-md space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#E8ECF2]">
                  Camera Angle Presets
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCameraProjection('perspective');
                      void refreshLivePreview();
                    }}
                    className={`px-2 py-0.5 text-[11px] rounded ${
                      cameraProjection === 'perspective'
                        ? 'bg-sky-600 text-white'
                        : 'bg-[#12151C] text-[#9AA4B5]'
                    }`}
                  >
                    Persp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraProjection('orthographic');
                      void refreshLivePreview();
                    }}
                    className={`px-2 py-0.5 text-[11px] rounded ${
                      cameraProjection === 'orthographic'
                        ? 'bg-sky-600 text-white'
                        : 'bg-[#12151C] text-[#9AA4B5]'
                    }`}
                  >
                    Ortho
                  </button>
                </div>
              </div>
              <button
                type="button"
                data-testid="camera-random-angle-btn"
                onClick={() => {
                  applyRandomCameraAngle();
                  refreshCameraValues();
                  window.setTimeout(() => {
                    refreshCameraValues();
                    void refreshLivePreview();
                  }, 120);
                }}
                className="w-full py-1.5 px-2.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded flex items-center justify-center gap-1.5 shadow"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Random Thumbnail Camera Angle
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                {ANGLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePresetClick(p.id)}
                    className="px-2.5 py-1.5 text-xs bg-[#12151C] hover:bg-[#232A38] border border-[#272D3A] text-[#D8DEE9] rounded text-left transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Smoke Amount & Color Controls */}
            <div
              className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded-md space-y-2.5"
              data-testid="camera-smoke-controls"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#E8ECF2] flex items-center gap-1.5">
                  <CloudFog className="w-3.5 h-3.5 text-sky-400" />
                  Smoke &amp; Mist Overlay
                </span>
                {atmosphere.smokeDensity > 0.01 && (
                  <button
                    type="button"
                    onClick={() => {
                      updateAtmosphere({ smokeDensity: 0 });
                      window.setTimeout(() => void refreshLivePreview(), 80);
                    }}
                    className="text-[10px] text-[#9AA4B5] hover:text-rose-300"
                  >
                    Clear Smoke
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#9AA4B5]">Smoke Amount</span>
                    <span className="font-mono-num text-[#E8ECF2]">
                      {Math.round(atmosphere.smokeDensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={atmosphere.smokeDensity}
                    onChange={(e) => {
                      updateAtmosphere({ smokeDensity: Number(e.target.value) });
                      window.setTimeout(() => void refreshLivePreview(), 80);
                    }}
                    aria-label="Smoke Amount"
                    className="w-full accent-sky-400"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#9AA4B5]">Smoke Height</span>
                    <span className="font-mono-num text-[#E8ECF2]">
                      {Math.round(atmosphere.smokeHeight * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.02}
                    value={atmosphere.smokeHeight}
                    onChange={(e) => {
                      updateAtmosphere({ smokeHeight: Number(e.target.value) });
                      window.setTimeout(() => void refreshLivePreview(), 80);
                    }}
                    aria-label="Smoke Height"
                    className="w-full accent-sky-400"
                  />
                </label>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {SMOKE_COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    data-testid={`camera-smoke-swatch-${sw.id}`}
                    title={sw.label}
                    aria-label={`Smoke color ${sw.label}`}
                    onClick={() => {
                      updateAtmosphere({
                        smokeColor: sw.color,
                        smokeDensity: atmosphere.smokeDensity < 0.22 ? 0.42 : atmosphere.smokeDensity,
                      });
                      window.setTimeout(() => void refreshLivePreview(), 80);
                    }}
                    className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                      atmosphere.smokeColor.toLowerCase() === sw.color.toLowerCase()
                        ? 'border-white scale-110'
                        : 'border-[#2D3444]'
                    }`}
                    style={{ backgroundColor: sw.color }}
                  />
                ))}
                <input
                  type="color"
                  value={atmosphere.smokeColor}
                  onChange={(e) => {
                    updateAtmosphere({
                      smokeColor: e.target.value,
                      smokeDensity: atmosphere.smokeDensity < 0.22 ? 0.42 : atmosphere.smokeDensity,
                    });
                    window.setTimeout(() => void refreshLivePreview(), 80);
                  }}
                  aria-label="Custom Smoke Color"
                  className="w-6 h-5 rounded border border-[#2D3444] bg-transparent cursor-pointer ml-auto"
                />
              </div>
            </div>

            {/* Precision Camera Angle Sliders */}
            <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded-md space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#E8ECF2]">
                  Fine Camera Controls
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCameraFov(40);
                    setCameraRoll(0);
                    applySpherical(34, 14, 4.2);
                  }}
                  className="text-[11px] text-[#9AA4B5] hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#9AA4B5]">Orbit Yaw (Horizontal)</span>
                  <span className="font-mono-num text-[#E8ECF2]">{yaw}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={yaw}
                  onChange={(e) => applySpherical(Number(e.target.value), pitch, distance)}
                  className="w-full accent-sky-500"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#9AA4B5]">Orbit Pitch (Vertical)</span>
                  <span className="font-mono-num text-[#E8ECF2]">{pitch}°</span>
                </div>
                <input
                  type="range"
                  min={-75}
                  max={80}
                  step={1}
                  value={pitch}
                  onChange={(e) => applySpherical(yaw, Number(e.target.value), distance)}
                  className="w-full accent-sky-500"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#9AA4B5]">Camera Distance</span>
                  <span className="font-mono-num text-[#E8ECF2]">{distance.toFixed(2)}m</span>
                </div>
                <input
                  type="range"
                  min={1.2}
                  max={65}
                  step={0.1}
                  value={Math.min(65, Math.max(1.2, distance))}
                  onChange={(e) => applySpherical(yaw, pitch, Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#9AA4B5]">Lens FOV (Perspective)</span>
                  <span className="font-mono-num text-[#E8ECF2]">{cameraFov}°</span>
                </div>
                <input
                  type="range"
                  min={18}
                  max={90}
                  step={1}
                  value={cameraFov}
                  onChange={(e) => {
                    const nextFov = Number(e.target.value);
                    setCameraFov(nextFov);
                    viewportBridge?.setCameraSpherical(yaw, pitch, distance, nextFov, cameraRoll);
                    void refreshLivePreview();
                  }}
                  className="w-full accent-emerald-500"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#9AA4B5]">Dutch Tilt / Roll</span>
                  <span className="font-mono-num text-[#E8ECF2]">{cameraRoll}°</span>
                </div>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  step={1}
                  value={cameraRoll}
                  onChange={(e) => {
                    const nextRoll = Number(e.target.value);
                    setCameraRoll(nextRoll);
                    viewportBridge?.setCameraSpherical(yaw, pitch, distance, cameraFov, nextRoll);
                    void refreshLivePreview();
                  }}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>

            {/* Saved Camera Angle Bookmarks */}
            <div className="p-3 bg-[#1B1F29] border border-[#272D3A] rounded-md space-y-2">
              <span className="text-xs font-semibold text-[#E8ECF2]">
                Saved Camera Angles ({cameraBookmarks.length})
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={bookmarkName}
                  onChange={(e) => setBookmarkName(e.target.value)}
                  placeholder="Angle name (e.g. Thumbnail Close-Up)"
                  className="flex-1 bg-[#111318] border border-[#272D3A] focus:border-emerald-500 rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveCameraBookmark(bookmarkName);
                    setBookmarkName('');
                  }}
                  className="px-2.5 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white rounded flex items-center gap-1 whitespace-nowrap"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
              {cameraBookmarks.length > 0 && (
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {cameraBookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between px-2 py-1 bg-[#12151C] border border-[#242A36] rounded text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          applyCameraBookmark(bm.id);
                          scheduleSettledRefresh();
                        }}
                        className="text-left text-[#D8DEE9] hover:text-emerald-300 truncate flex-1"
                      >
                        {bm.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCameraBookmark(bm.id)}
                        aria-label={`Delete camera angle ${bm.name}`}
                        className="p-1 text-[#7C8698] hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
