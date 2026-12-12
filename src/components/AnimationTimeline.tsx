import React, { useState } from 'react';
import {
  Camera,
  Copy,
  Diamond,
  Pause,
  Play,
  Plus,
  Repeat,
  Square,
  Trash2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { BONE_LABELS, BONE_NAMES, type InterpolationMode } from '../types/studio';

const INTERPOLATION_OPTIONS: Array<{ id: InterpolationMode; label: string }> = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeInOut', label: 'Ease In/Out' },
  { id: 'step', label: 'Step' },
];

export const AnimationTimeline: React.FC = () => {
  const [newClipName, setNewClipName] = useState('');

  const animations = useStudioStore((s) => s.animations);
  const activeClipId = useStudioStore((s) => s.activeClipId);
  const characters = useStudioStore((s) => s.characters);
  const selection = useStudioStore((s) => s.selection);
  const currentFrame = useStudioStore((s) => s.currentFrame);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const playbackSpeed = useStudioStore((s) => s.playbackSpeed);
  const selectedInterpolation = useStudioStore((s) => s.selectedInterpolation);
  const viewportBridge = useStudioStore((s) => s.viewportBridge);

  const setCurrentFrame = useStudioStore((s) => s.setCurrentFrame);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setPlaybackSpeed = useStudioStore((s) => s.setPlaybackSpeed);
  const setSelectedInterpolation = useStudioStore((s) => s.setSelectedInterpolation);
  const updateActiveClip = useStudioStore((s) => s.updateActiveClip);
  const addOrUpdateKeyframe = useStudioStore((s) => s.addOrUpdateKeyframe);
  const deleteKeyframe = useStudioStore((s) => s.deleteKeyframe);
  const duplicateKeyframe = useStudioStore((s) => s.duplicateKeyframe);
  const createNewClip = useStudioStore((s) => s.createNewClip);
  const setActiveClip = useStudioStore((s) => s.setActiveClip);
  const notify = useStudioStore((s) => s.notify);

  const activeClip = animations.find((c) => c.id === activeClipId) ?? animations[0] ?? null;
  const activeCharId =
    selection?.type === 'character' || selection?.type === 'bone'
      ? selection.characterId
      : activeClip?.characterId ?? characters[0]?.id;

  const roundedFrame = Math.round(currentFrame);
  const keyframeAtCurrent = activeClip?.keyframes.find(
    (k) => Math.round(k.frame) === roundedFrame
  );

  const handleExportCurrentFrame = async () => {
    if (!viewportBridge) return;
    const dataUrl = await viewportBridge.exportTransparentPng({
      width: 1920,
      height: 1080,
      transparent: true,
    });
    if (!dataUrl) {
      notify('Could not export frame image', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(activeClip?.name || 'pose').replace(/\s+/g, '_')}_frame_${roundedFrame}.png`;
    a.click();
    notify(`Exported transparent PNG for frame ${roundedFrame}`, 'success');
  };

  if (!activeClip) {
    return (
      <section className="h-[140px] shrink-0 bg-[#151820] border-t border-[#272D3A] flex items-center justify-center gap-3 text-xs text-[#9AA4B5]">
        <span>No animation clip in project.</span>
        <button
          type="button"
          onClick={() => activeCharId && createNewClip(activeCharId, 'Action Pose Loop')}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-medium"
        >
          Create Animation Clip
        </button>
      </section>
    );
  }

  const totalSpan = Math.max(1, activeClip.endFrame - activeClip.startFrame);

  return (
    <section
      aria-label="Animation and Keyframe Timeline"
      className="h-[192px] shrink-0 bg-[#151820] border-t border-[#272D3A] flex flex-col select-none"
    >
      {/* Timeline Controls Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#242A36] overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            aria-label={isPlaying ? 'Pause Animation' : 'Play Animation'}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentFrame(activeClip.startFrame, true);
            }}
            title="Stop & Rewind"
            aria-label="Stop Animation"
            className="p-1.5 bg-[#1D222D] hover:bg-[#262D3B] text-[#C8D0DE] rounded"
          >
            <Square className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => updateActiveClip({ loop: !activeClip.loop })}
            title="Toggle Loop Playback"
            aria-label="Toggle Loop Playback"
            className={`p-1.5 rounded border ${
              activeClip.loop
                ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                : 'bg-[#1D222D] border-[#272D3A] text-[#7D8798]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-[#272D3A] mx-0.5" />

          {/* Clip Selector */}
          <select
            aria-label="Select Animation Clip"
            value={activeClip.id}
            onChange={(e) => setActiveClip(e.target.value)}
            className="bg-[#111318] border border-[#272D3A] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none"
          >
            {animations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <input
              type="text"
              value={newClipName}
              onChange={(e) => setNewClipName(e.target.value)}
              placeholder="New clip..."
              aria-label="New Animation Clip Name"
              className="w-24 bg-[#111318] border border-[#272D3A] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!activeCharId) return;
                createNewClip(activeCharId, newClipName || `Clip ${animations.length + 1}`);
                setNewClipName('');
              }}
              aria-label="Create Clip"
              className="p-1 bg-[#1D222D] hover:bg-[#262D3B] text-[#C8D0DE] rounded"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Frame, FPS, Speed, Interpolation */}
        <div className="flex items-center gap-2 text-[11px] shrink-0">
          <label className="flex items-center gap-1 text-[#9AA4B5]">
            Frame
            <input
              type="number"
              value={roundedFrame}
              min={activeClip.startFrame}
              max={activeClip.endFrame}
              onChange={(e) => setCurrentFrame(Number(e.target.value) || 0, true)}
              aria-label="Current Frame"
              className="w-12 bg-[#111318] border border-[#272D3A] rounded px-1.5 py-0.5 text-center font-mono-num text-[#E8ECF2] outline-none"
            />
          </label>
          <span className="text-[#5C6678]">/</span>
          <label className="flex items-center gap-1 text-[#9AA4B5]">
            End
            <input
              type="number"
              value={activeClip.endFrame}
              min={4}
              max={600}
              onChange={(e) =>
                updateActiveClip({
                  endFrame: Math.max(4, Number(e.target.value) || 48),
                })
              }
              aria-label="End Frame"
              className="w-12 bg-[#111318] border border-[#272D3A] rounded px-1.5 py-0.5 text-center font-mono-num text-[#E8ECF2] outline-none"
            />
          </label>

          <select
            aria-label="Animation FPS"
            value={activeClip.fps}
            onChange={(e) => updateActiveClip({ fps: Number(e.target.value) })}
            className="bg-[#111318] border border-[#272D3A] rounded px-1.5 py-0.5 font-mono-num text-[#E8ECF2] outline-none"
          >
            {[12, 24, 30, 60].map((fps) => (
              <option key={fps} value={fps}>
                {fps} FPS
              </option>
            ))}
          </select>

          <select
            aria-label="Playback Speed"
            value={playbackSpeed}
            onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
            className="bg-[#111318] border border-[#272D3A] rounded px-1.5 py-0.5 font-mono-num text-[#E8ECF2] outline-none"
          >
            {[0.25, 0.5, 1, 1.5, 2].map((sp) => (
              <option key={sp} value={sp}>
                {sp}x
              </option>
            ))}
          </select>

          <select
            aria-label="Keyframe Interpolation Mode"
            value={selectedInterpolation}
            onChange={(e) =>
              setSelectedInterpolation(e.target.value as InterpolationMode)
            }
            className="bg-[#111318] border border-[#272D3A] rounded px-1.5 py-0.5 text-[#E8ECF2] outline-none"
          >
            {INTERPOLATION_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Right: Keyframe Actions & Frame Export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => activeCharId && addOrUpdateKeyframe(activeCharId, roundedFrame)}
            aria-label="Add or Update Keyframe"
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-amber-600/25 hover:bg-amber-600/35 border border-amber-500/50 text-amber-200 rounded whitespace-nowrap"
          >
            <Diamond className="w-3 h-3" />
            {keyframeAtCurrent ? 'Update Keyframe' : 'Add Keyframe'}
          </button>

          {keyframeAtCurrent && (
            <>
              <button
                type="button"
                onClick={() =>
                  duplicateKeyframe(
                    keyframeAtCurrent.id,
                    Math.min(activeClip.endFrame, roundedFrame + 8)
                  )
                }
                title="Duplicate Keyframe (+8 frames)"
                aria-label="Duplicate Keyframe"
                className="p-1.5 bg-[#1D222D] hover:bg-[#262D3B] text-[#C8D0DE] rounded"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => deleteKeyframe(keyframeAtCurrent.id)}
                title="Delete Keyframe at Current Frame"
                aria-label="Delete Keyframe"
                className="p-1.5 bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 rounded"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleExportCurrentFrame}
            title="Export Transparent PNG Cutout at Current Frame"
            aria-label="Export Frame PNG"
            className="flex items-center gap-1 px-2 py-1 text-xs bg-[#1D222D] hover:bg-[#262D3B] border border-[#2B313E] text-[#E2E8F0] rounded whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-400" />
            Export Frame
          </button>
        </div>
      </div>

      {/* Interactive Scrubber & Multi-Track Keyframe Sheet */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Labels */}
        <div className="w-36 shrink-0 border-r border-[#242A36] bg-[#13161D] overflow-y-auto text-[11px] text-[#9AA4B5]">
          <div className="h-6 px-2.5 flex items-center font-medium text-[#7D8798] border-b border-[#222834]">
            Bone Tracks
          </div>
          {BONE_NAMES.map((bone) => (
            <div
              key={bone}
              className="h-5 px-2.5 flex items-center border-b border-[#1D222D] truncate"
            >
              {BONE_LABELS[bone]}
            </div>
          ))}
        </div>

        {/* Scrubber & Keyframe Lanes */}
        <div className="flex-1 flex flex-col min-w-0 relative overflow-y-auto bg-[#111318]">
          {/* Scrubber Bar */}
          <div className="h-6 border-b border-[#242A36] bg-[#161A23] px-3 flex items-center relative">
            <input
              type="range"
              min={activeClip.startFrame}
              max={activeClip.endFrame}
              step={1}
              value={roundedFrame}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentFrame(Number(e.target.value), true);
              }}
              aria-label="Scrub Animation Frame"
              className="w-full studio-slider"
            />
          </div>

          {/* Keyframe Lanes */}
          <div className="relative flex-1 px-3">
            {/* Playhead indicator line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-px bg-emerald-400/80 z-10"
              style={{
                left: `calc(12px + ${((currentFrame - activeClip.startFrame) / totalSpan) * 100}% * 0.96)`,
              }}
            />

            {BONE_NAMES.map((bone) => (
              <div
                key={bone}
                className="h-5 border-b border-[#1A1F2A] relative flex items-center"
              >
                {activeClip.keyframes.map((kf) => {
                  const pct = ((kf.frame - activeClip.startFrame) / totalSpan) * 100;
                  const isCurrent = Math.round(kf.frame) === roundedFrame;
                  return (
                    <button
                      key={`${bone}-${kf.id}`}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentFrame(kf.frame, true);
                      }}
                      title={`Frame ${kf.frame} (${kf.interpolation})`}
                      aria-label={`Jump to keyframe at frame ${kf.frame}`}
                      style={{ left: `${pct}%` }}
                      className={`absolute -translate-x-1/2 w-2.5 h-2.5 rotate-45 border transition-colors ${
                        isCurrent
                          ? 'bg-amber-400 border-white scale-110'
                          : 'bg-sky-500/80 border-sky-200 hover:bg-amber-300'
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
