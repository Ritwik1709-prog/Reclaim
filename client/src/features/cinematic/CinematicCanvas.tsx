import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { DecodedFrameResource, FrameCacheManager } from './frameLoader';
import type { CinematicManifest, ResolvedTimelineState } from './types';

export interface CinematicCanvasHandle {
  renderState: (state: ResolvedTimelineState) => void;
  resize: () => void;
  getLastRenderedInfo: () => { sceneId: string | null; frameIndex: number; renderMs: number };
}

interface CinematicCanvasProps {
  manifest: CinematicManifest;
  cacheManager: FrameCacheManager;
  onRenderTelemetry?: (info: {
    sceneId: string | null;
    frameIndex: number;
    renderMs: number;
  }) => void;
}

export const CinematicCanvas = forwardRef<CinematicCanvasHandle, CinematicCanvasProps>(
  function CinematicCanvas({ manifest, cacheManager, onRenderTelemetry }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const dimOverlayRef = useRef<HTMLDivElement | null>(null);
    const posterCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

    const pendingStateRef = useRef<ResolvedTimelineState | null>(null);
    const rafIdRef = useRef<number | null>(null);

    const lastDrawRef = useRef<{
      sceneId: string | null;
      frameIndex: number;
      resource: DecodedFrameResource | null;
      canvasW: number;
      canvasH: number;
      renderMs: number;
    }>({
      sceneId: null,
      frameIndex: -1,
      resource: null,
      canvasW: 0,
      canvasH: 0,
      renderMs: 0
    });

    const drawResource = (
      resource: DecodedFrameResource,
      sceneId: string,
      frameIndex: number
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const t0 = performance.now();
      const cw = canvas.width;
      const ch = canvas.height;
      if (cw === 0 || ch === 0) return;

      const iw =
        resource instanceof ImageBitmap ? resource.width : resource.naturalWidth || 1920;
      const ih =
        resource instanceof ImageBitmap ? resource.height : resource.naturalHeight || 1080;
      if (iw === 0 || ih === 0) return;

      ctx.fillStyle = manifest.backgroundHex || '#000000';
      ctx.fillRect(0, 0, cw, ch);

      const canvasAspect = cw / ch;
      const imgAspect = iw / ih;

      // On portrait or square viewports, use contained framing so objects never clip off-screen.
      // On landscape viewports, fill gracefully without distorting proportions.
      const useCover = canvasAspect >= 1.35;
      let drawW: number;
      let drawH: number;
      if (useCover) {
        if (canvasAspect > imgAspect) {
          drawW = cw;
          drawH = cw / imgAspect;
        } else {
          drawH = ch;
          drawW = ch * imgAspect;
        }
      } else {
        if (canvasAspect > imgAspect) {
          drawH = ch;
          drawW = ch * imgAspect;
        } else {
          drawW = cw;
          drawH = cw / imgAspect;
        }
      }

      const dx = (cw - drawW) / 2;
      // On portrait mobile viewports, lift the contained 16:9 frame slightly above center
      // so the bottom editorial typography band never covers the primary object.
      const dy = useCover ? (ch - drawH) / 2 : Math.max(0, (ch - drawH) * 0.28);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(resource, dx, dy, drawW, drawH);

      const renderMs = Number((performance.now() - t0).toFixed(2));
      lastDrawRef.current = {
        sceneId,
        frameIndex,
        resource,
        canvasW: cw,
        canvasH: ch,
        renderMs
      };

      onRenderTelemetry?.({ sceneId, frameIndex, renderMs });
    };

    const getOrLoadPoster = (sceneId: string): HTMLImageElement | null => {
      const existing = posterCacheRef.current.get(sceneId);
      if (existing && existing.complete && existing.naturalWidth > 0) {
        return existing;
      }
      if (!existing) {
        const scene = manifest.scenes.find((s) => s.id === sceneId);
        if (!scene) return null;
        const img = new Image();
        img.decoding = 'async';
        img.src = scene.poster;
        img.onload = () => {
          if (pendingStateRef.current?.scene.id === sceneId) {
            scheduleDraw();
          }
        };
        posterCacheRef.current.set(sceneId, img);
      }
      return null;
    };

    const performDraw = () => {
      rafIdRef.current = null;
      const state = pendingStateRef.current;
      const canvas = canvasRef.current;
      if (!state || !canvas) return;

      if (dimOverlayRef.current) {
        dimOverlayRef.current.style.opacity = String(state.boundaryDimOpacity);
      }

      const targetSceneId = state.scene.id;
      const targetFrame = state.frameIndex;
      const last = lastDrawRef.current;

      // Skip redundant draw if exact same frame & dimensions already rendered
      if (
        last.sceneId === targetSceneId &&
        last.frameIndex === targetFrame &&
        last.canvasW === canvas.width &&
        last.canvasH === canvas.height
      ) {
        return;
      }

      // 1. Try exact frame or nearby cached frame from the SAME scene
      const best = cacheManager.getBestAvailableInScene(targetSceneId, targetFrame);
      if (best) {
        if (
          last.sceneId === targetSceneId &&
          last.frameIndex === best.frameIndex &&
          last.canvasW === canvas.width &&
          last.canvasH === canvas.height
        ) {
          return;
        }
        drawResource(best.resource, targetSceneId, best.frameIndex);
        return;
      }

      // 2. If already showing a valid frame of the SAME scene, retain it (no flash!)
      if (last.sceneId === targetSceneId && last.resource) {
        return;
      }

      // 3. Fallback to preloaded scene poster while frames arrive
      const poster = getOrLoadPoster(targetSceneId);
      if (poster) {
        drawResource(poster, targetSceneId, 0);
      }
    };

    const scheduleDraw = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = requestAnimationFrame(performDraw);
    };

    const syncCanvasSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tier = cacheManager.getTier();
      const maxDim = tier === '720p' ? 1280 : 1920;

      // Uniformly scale both axes by the same factor so backing buffer aspect === CSS aspect
      const scale = Math.min(dpr, maxDim / Math.max(rect.width, rect.height));
      const targetW = Math.max(240, Math.round(rect.width * scale));
      const targetH = Math.max(240, Math.round(rect.height * scale));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        // Re-render current valid frame immediately after resize
        if (pendingStateRef.current) {
          scheduleDraw();
        }
      }
    };

    useEffect(() => {
      const posters = posterCacheRef.current;
      // Preload initial Scene 01 & Scene 02 posters immediately
      getOrLoadPoster(manifest.scenes[0]?.id || '01');
      if (manifest.scenes[1]) getOrLoadPoster(manifest.scenes[1].id);
      syncCanvasSize();

      const canvas = canvasRef.current;
      let observer: ResizeObserver | null = null;
      if (canvas && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => {
          syncCanvasSize();
        });
        observer.observe(canvas);
      }

      return () => {
        observer?.disconnect();
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        posters.clear();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [manifest]);

    useImperativeHandle(ref, () => ({
      renderState(state: ResolvedTimelineState) {
        pendingStateRef.current = state;
        scheduleDraw();
      },
      resize() {
        syncCanvasSize();
      },
      getLastRenderedInfo() {
        return {
          sceneId: lastDrawRef.current.sceneId,
          frameIndex: lastDrawRef.current.frameIndex,
          renderMs: lastDrawRef.current.renderMs
        };
      }
    }));

    return (
      <div className="relative h-full w-full overflow-hidden bg-cinema-bg">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="block h-full w-full bg-cinema-bg"
        />
        <div
          ref={dimOverlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cinema-bg opacity-0"
        />
      </div>
    );
  }
);
