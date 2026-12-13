import { useEffect, useState } from 'react';
import { useStudioStore } from '../store/useStudioStore';
import { listSnapshots, loadSnapshot, type SnapshotMeta } from '../services/projectStorage';

/**
 * Offers to restore the newest IndexedDB autosave on startup.
 * (The previous localStorage autosave was write-only: nothing ever restored it.)
 */
export function RecoverSessionBanner() {
  const [snap, setSnap] = useState<SnapshotMeta | null>(null);

  useEffect(() => {
    let cancelled = false;
    listSnapshots()
      .then((list) => {
        if (!cancelled && list.length > 0) setSnap(list[0]);
      })
      .catch(() => {
        /* IndexedDB unavailable: nothing to offer */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!snap) return null;

  const restore = async () => {
    const s = useStudioStore.getState();
    try {
      const json = await loadSnapshot(snap.id);
      if (!json) {
        s.notify('That autosave no longer exists.', 'error');
      } else {
        const res = s.loadProjectFromJson(json);
        s.notify(res.ok ? `Restored "${snap.name}"` : res.message, res.ok ? 'success' : 'error');
      }
    } catch (e) {
      s.notify(`Could not restore autosave: ${e instanceof Error ? e.message : 'unknown error'}`, 'error');
    }
    setSnap(null);
  };

  return (
    <div
      role="dialog"
      aria-label="Recover previous session"
      className="fixed top-14 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-md border border-[#343D4F] bg-[#181D27] px-4 py-2 text-xs text-[#E8ECF2] shadow-lg"
    >
      <span>
        Recover <strong>{snap.name}</strong> autosaved {new Date(snap.savedAt).toLocaleString()}?
      </span>
      <button
        type="button"
        onClick={restore}
        className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
      >
        Restore
      </button>
      <button
        type="button"
        onClick={() => setSnap(null)}
        className="rounded border border-[#343D4F] px-2.5 py-1 hover:bg-[#232B3A]"
      >
        Dismiss
      </button>
    </div>
  );
}
