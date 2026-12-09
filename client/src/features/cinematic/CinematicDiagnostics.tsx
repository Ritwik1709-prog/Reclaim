import { useState } from 'react';
import type {
  CinematicManifest,
  LoaderDiagnosticsSnapshot,
  ResolvedTimelineState
} from './types';

export function CinematicDiagnostics({
  manifest,
  state,
  loaderSnapshot,
  renderedFrame,
  renderMs,
  safeZonesVisible,
  transitionsDisabled,
  onToggleSafeZones,
  onToggleTransitions,
  onToggleReducedPreview,
  onJumpScene,
  onJumpBoundary,
  onInspectFrame
}: {
  manifest: CinematicManifest;
  state: ResolvedTimelineState | null;
  loaderSnapshot: LoaderDiagnosticsSnapshot | null;
  renderedFrame: number;
  renderMs: number;
  safeZonesVisible: boolean;
  transitionsDisabled: boolean;
  onToggleSafeZones: () => void;
  onToggleTransitions: () => void;
  onToggleReducedPreview: () => void;
  onJumpScene: (sceneId: string) => void;
  onJumpBoundary: (sceneIndex: number) => void;
  onInspectFrame: (sceneId: string, frameIndex: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [inspectInput, setInspectInput] = useState('0');

  if (!import.meta.env.DEV) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 z-50 font-mono text-[11px] text-cinema-ivory">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded border border-cinema-gold/40 bg-cinema-elevated/95 px-2.5 py-1 text-cinema-gold shadow-lg hover:border-cinema-gold"
      >
        {open ? 'Hide Diagnostics' : 'DEV Diagnostics'}
      </button>

      {open && state && (
        <div className="mt-2 w-80 space-y-2.5 rounded-lg border border-cinema-gold/30 bg-cinema-elevated/95 p-3 shadow-2xl backdrop-blur">
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
            <span className="text-cinema-muted">Scene / Ch:</span>
            <span>
              {state.scene.id} ({state.scene.chapterNumber})
            </span>
            <span className="text-cinema-muted">Global / Local:</span>
            <span>
              {state.globalProgress.toFixed(3)} / {state.localProgress.toFixed(3)}
            </span>
            <span className="text-cinema-muted">Target / Rendered:</span>
            <span>
              #{state.frameIndex} / #{renderedFrame}
            </span>
            <span className="text-cinema-muted">Tier / Draw ms:</span>
            <span>
              {loaderSnapshot?.tier ?? '—'} / {renderMs}ms
            </span>
            <span className="text-cinema-muted">Cache / Mem:</span>
            <span>
              {loaderSnapshot?.cacheCount ?? 0}/{loaderSnapshot?.maxCacheEntries ?? 0} (
              {loaderSnapshot?.estimatedMemoryMB ?? 0} MB)
            </span>
            <span className="text-cinema-muted">Pending / Fails:</span>
            <span>
              {loaderSnapshot?.pendingRequests ?? 0} / {loaderSnapshot?.decodeFailures ?? 0}
            </span>
          </div>

          <div className="border-t border-cinema-gold/20 pt-2">
            <p className="mb-1 text-[10px] text-cinema-gold">Jump Scene</p>
            <div className="flex flex-wrap gap-1">
              {manifest.scenes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onJumpScene(s.id)}
                  className={`rounded border px-1.5 py-0.5 text-[10px] ${
                    s.id === state.scene.id
                      ? 'border-cinema-gold bg-cinema-gold text-cinema-bg'
                      : 'border-cinema-gold/30 text-cinema-muted hover:text-cinema-ivory'
                  }`}
                >
                  {s.id}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-cinema-gold/20 pt-2">
            <p className="mb-1 text-[10px] text-cinema-gold">Jump Boundary</p>
            <div className="flex flex-wrap gap-1">
              {manifest.scenes.slice(0, -1).map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onJumpBoundary(idx + 1)}
                  className="rounded border border-cinema-gold/30 px-1.5 py-0.5 text-[10px] text-cinema-muted hover:text-cinema-ivory"
                >
                  {s.id}→{manifest.scenes[idx + 1]!.id}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-t border-cinema-gold/20 pt-2">
            <input
              type="number"
              min={0}
              max={state.scene.frameCount - 1}
              value={inspectInput}
              onChange={(e) => setInspectInput(e.target.value)}
              aria-label="Exact frame index"
              className="w-16 rounded border border-cinema-gold/30 bg-cinema-bg px-1.5 py-0.5 text-[10px] text-cinema-ivory"
            />
            <button
              type="button"
              onClick={() =>
                onInspectFrame(
                  state.scene.id,
                  Math.max(0, Math.min(state.scene.frameCount - 1, Number(inspectInput) || 0))
                )
              }
              className="rounded border border-cinema-gold/40 px-2 py-0.5 text-[10px] text-cinema-gold"
            >
              Inspect Frame
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-cinema-gold/20 pt-2">
            <button
              type="button"
              onClick={onToggleSafeZones}
              className="rounded border border-cinema-gold/30 px-2 py-0.5 text-[10px] text-cinema-muted hover:text-cinema-ivory"
            >
              {safeZonesVisible ? 'Hide Safe Zones' : 'Show Safe Zones'}
            </button>
            <button
              type="button"
              onClick={onToggleTransitions}
              className="rounded border border-cinema-gold/30 px-2 py-0.5 text-[10px] text-cinema-muted hover:text-cinema-ivory"
            >
              {transitionsDisabled ? 'Enable Transitions' : 'Disable Transitions'}
            </button>
            <button
              type="button"
              onClick={onToggleReducedPreview}
              className="rounded border border-cinema-gold/30 px-2 py-0.5 text-[10px] text-cinema-muted hover:text-cinema-ivory"
            >
              Reduced-Motion View
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
