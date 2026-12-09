import { formatFrameUrl } from './timeline';
import type {
  CinematicManifest,
  DeliveryTier,
  LoaderDiagnosticsSnapshot
} from './types';

export type DecodedFrameResource = ImageBitmap | HTMLImageElement;

export interface FrameDecodeAdapter {
  load(url: string, signal: AbortSignal): Promise<DecodedFrameResource>;
  dispose(resource: DecodedFrameResource): void;
}

const defaultBrowserAdapter: FrameDecodeAdapter = {
  async load(url: string, signal: AbortSignal): Promise<DecodedFrameResource> {
    const response = await fetch(url, { signal, cache: 'force-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} loading frame ${url}`);
    }
    const blob = await response.blob();
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(blob);
    }
    return new Promise<HTMLImageElement>((resolve, reject) => {
      const objectUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(`Image decode error for ${url}`));
      };
      img.src = objectUrl;
    });
  },
  dispose(resource: DecodedFrameResource): void {
    if (typeof ImageBitmap !== 'undefined' && resource instanceof ImageBitmap) {
      resource.close();
    }
  }
};

export function makeFrameKey(sceneId: string, frameIndex: number, tier: DeliveryTier): string {
  return `${sceneId}:${tier}:${frameIndex}`;
}

interface CacheEntry {
  key: string;
  sceneId: string;
  frameIndex: number;
  resource: DecodedFrameResource;
  estimatedBytes: number;
}

interface InFlightRequest {
  key: string;
  controller: AbortController;
  promise: Promise<DecodedFrameResource | null>;
}

export interface FrameCacheOptions {
  maxEntries: number;
  maxConcurrent: number;
  maxRetries: number;
  adapter?: FrameDecodeAdapter;
  onFrameReady?: (sceneId: string, frameIndex: number, generation: number) => void;
}

/**
 * Bounded-memory frame loader & LRU cache with direction-aware prefetching,
 * adjacent-scene boundary prefetch, duplicate request suppression, and stale-generation protection.
 */
export class FrameCacheManager {
  private readonly manifest: CinematicManifest;
  private tier: DeliveryTier;
  private readonly maxEntries: number;
  private readonly maxConcurrent: number;
  private readonly maxRetries: number;
  private readonly adapter: FrameDecodeAdapter;
  private readonly onFrameReady?: (
    sceneId: string,
    frameIndex: number,
    generation: number
  ) => void;

  // Map preserves insertion order; delete + set moves entry to MRU tail
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, InFlightRequest>();
  private readonly failedCounts = new Map<string, number>();
  private readonly pendingQueue: Array<{
    key: string;
    url: string;
    sceneId: string;
    frameIndex: number;
    priority: number;
    generation: number;
  }> = [];

  private currentGeneration = 0;
  private activeCount = 0;
  private decodeFailures = 0;
  private lastLoadedKey: string | null = null;
  private disposed = false;

  constructor(
    manifest: CinematicManifest,
    tier: DeliveryTier,
    options: FrameCacheOptions
  ) {
    this.manifest = manifest;
    this.tier = tier;
    this.maxEntries = Math.max(8, options.maxEntries);
    this.maxConcurrent = Math.max(1, options.maxConcurrent);
    this.maxRetries = Math.max(0, options.maxRetries);
    this.adapter = options.adapter ?? defaultBrowserAdapter;
    this.onFrameReady = options.onFrameReady;
  }

  public setTier(nextTier: DeliveryTier): void {
    if (this.tier === nextTier) return;
    this.tier = nextTier;
  }

  public getTier(): DeliveryTier {
    return this.tier;
  }

  public getExact(sceneId: string, frameIndex: number): DecodedFrameResource | null {
    const key = makeFrameKey(sceneId, frameIndex, this.tier);
    const entry = this.cache.get(key);
    if (!entry) return null;
    // Touch LRU
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.resource;
  }

  /**
   * Returns exact frame if cached; otherwise searches nearby frames within the SAME scene
   * (never returns a frame from an unrelated scene).
   */
  public getBestAvailableInScene(
    sceneId: string,
    targetFrameIndex: number,
    maxSearchRadius = 18
  ): { resource: DecodedFrameResource; frameIndex: number; exact: boolean } | null {
    const exact = this.getExact(sceneId, targetFrameIndex);
    if (exact) {
      return { resource: exact, frameIndex: targetFrameIndex, exact: true };
    }

    for (let offset = 1; offset <= maxSearchRadius; offset++) {
      const prev = targetFrameIndex - offset;
      if (prev >= 0) {
        const resPrev = this.getExact(sceneId, prev);
        if (resPrev) return { resource: resPrev, frameIndex: prev, exact: false };
      }
      const next = targetFrameIndex + offset;
      const resNext = this.getExact(sceneId, next);
      if (resNext) return { resource: resNext, frameIndex: next, exact: false };
    }

    return null;
  }

  public requestWindow(
    sceneIndex: number,
    targetFrameIndex: number,
    direction: 1 | -1
  ): number {
    if (this.disposed) return this.currentGeneration;
    this.currentGeneration++;
    const gen = this.currentGeneration;

    const scene = this.manifest.scenes[sceneIndex];
    if (!scene) return gen;

    // Clear stale queued requests from prior scroll targets so new frame gets immediate priority
    this.pendingQueue.length = 0;

    // 1. Highest priority: exact target frame
    this.enqueue(scene.id, targetFrameIndex, 100, gen);

    // 2. Immediate neighbors (+1, -1)
    if (targetFrameIndex + direction >= 0 && targetFrameIndex + direction < scene.frameCount) {
      this.enqueue(scene.id, targetFrameIndex + direction, 90, gen);
    }
    if (targetFrameIndex - direction >= 0 && targetFrameIndex - direction < scene.frameCount) {
      this.enqueue(scene.id, targetFrameIndex - direction, 80, gen);
    }

    // 3. Direction-aware lookahead window
    const lookAhead = this.tier === '720p' ? 6 : 8;
    for (let step = 2; step <= lookAhead; step++) {
      const idx = targetFrameIndex + direction * step;
      if (idx >= 0 && idx < scene.frameCount) {
        this.enqueue(scene.id, idx, 70 - step, gen);
      }
    }

    // 4. Adjacent-scene boundary prefetch when nearing start/end of current scene
    const progressInScene = scene.frameCount > 1 ? targetFrameIndex / (scene.frameCount - 1) : 0;
    if (progressInScene > 0.72 && sceneIndex + 1 < this.manifest.scenes.length) {
      const nextScene = this.manifest.scenes[sceneIndex + 1]!;
      this.enqueue(nextScene.id, 0, 62, gen);
      if (nextScene.frameCount > 1) this.enqueue(nextScene.id, 1, 60, gen);
    }
    if (progressInScene < 0.28 && sceneIndex - 1 >= 0) {
      const prevScene = this.manifest.scenes[sceneIndex - 1]!;
      this.enqueue(prevScene.id, prevScene.frameCount - 1, 62, gen);
    }

    this.pumpQueue();
    return gen;
  }

  public preloadInitialScenes(): void {
    if (this.disposed) return;
    const gen = ++this.currentGeneration;
    const first = this.manifest.scenes[0];
    if (first) {
      this.enqueue(first.id, 0, 100, gen);
      if (first.frameCount > 1) this.enqueue(first.id, 1, 95, gen);
      if (first.frameCount > 2) this.enqueue(first.id, 2, 90, gen);
    }
    this.pumpQueue();
  }

  private enqueue(
    sceneId: string,
    frameIndex: number,
    priority: number,
    generation: number
  ): void {
    const key = makeFrameKey(sceneId, frameIndex, this.tier);
    if (this.cache.has(key) || this.inFlight.has(key)) return;
    if ((this.failedCounts.get(key) ?? 0) > this.maxRetries) return;
    if (this.pendingQueue.some((q) => q.key === key)) return;

    const scene = this.manifest.scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    const url = formatFrameUrl(scene, frameIndex, this.tier);

    this.pendingQueue.push({
      key,
      url,
      sceneId,
      frameIndex,
      priority,
      generation
    });
  }

  private pumpQueue(): void {
    if (this.disposed) return;
    this.pendingQueue.sort((a, b) => b.priority - a.priority);

    while (this.activeCount < this.maxConcurrent && this.pendingQueue.length > 0) {
      const item = this.pendingQueue.shift()!;
      if (this.cache.has(item.key) || this.inFlight.has(item.key)) continue;
      this.startLoad(item);
    }
  }

  private startLoad(item: {
    key: string;
    url: string;
    sceneId: string;
    frameIndex: number;
    generation: number;
  }): void {
    const controller = new AbortController();
    this.activeCount++;

    const promise = this.adapter
      .load(item.url, controller.signal)
      .then((resource) => {
        if (this.disposed) {
          this.adapter.dispose(resource);
          return null;
        }
        // Only cache if generation is still reasonably current (avoid thrashing on huge jump)
        if (this.currentGeneration - item.generation > 12) {
          this.adapter.dispose(resource);
          return null;
        }
        this.insertCache(item.key, item.sceneId, item.frameIndex, resource);
        this.lastLoadedKey = item.key;
        this.onFrameReady?.(item.sceneId, item.frameIndex, item.generation);
        return resource;
      })
      .catch((err) => {
        if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
          return null;
        }
        const prevFailures = this.failedCounts.get(item.key) ?? 0;
        this.failedCounts.set(item.key, prevFailures + 1);
        this.decodeFailures++;
        return null;
      })
      .finally(() => {
        this.activeCount = Math.max(0, this.activeCount - 1);
        this.inFlight.delete(item.key);
        this.pumpQueue();
      });

    this.inFlight.set(item.key, {
      key: item.key,
      controller,
      promise
    });
  }

  private insertCache(
    key: string,
    sceneId: string,
    frameIndex: number,
    resource: DecodedFrameResource
  ): void {
    if (this.cache.has(key)) {
      const existing = this.cache.get(key)!;
      this.cache.delete(key);
      this.cache.set(key, existing);
      this.adapter.dispose(resource);
      return;
    }

    while (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (!oldestKey) break;
      const evicted = this.cache.get(oldestKey);
      this.cache.delete(oldestKey);
      if (evicted) {
        this.adapter.dispose(evicted.resource);
      }
    }

    const scene = this.manifest.scenes.find((s) => s.id === sceneId);
    const dims = scene?.resolutions[this.tier] ?? { width: 1920, height: 1080 };
    const estimatedBytes = dims.width * dims.height * 4;

    this.cache.set(key, {
      key,
      sceneId,
      frameIndex,
      resource,
      estimatedBytes
    });
  }

  public getDiagnostics(): LoaderDiagnosticsSnapshot {
    let totalBytes = 0;
    for (const entry of this.cache.values()) {
      totalBytes += entry.estimatedBytes;
    }
    return {
      tier: this.tier,
      cacheCount: this.cache.size,
      maxCacheEntries: this.maxEntries,
      estimatedMemoryMB: Number((totalBytes / (1024 * 1024)).toFixed(1)),
      pendingRequests: this.inFlight.size + this.pendingQueue.length,
      decodeFailures: this.decodeFailures,
      lastLoadedKey: this.lastLoadedKey
    };
  }

  public dispose(): void {
    this.disposed = true;
    this.pendingQueue.length = 0;
    for (const req of this.inFlight.values()) {
      req.controller.abort();
    }
    this.inFlight.clear();
    for (const entry of this.cache.values()) {
      this.adapter.dispose(entry.resource);
    }
    this.cache.clear();
  }
}

export function selectOptimalDeliveryTier(viewportWidth: number): DeliveryTier {
  if (viewportWidth < 960) return '720p';
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const conn = (nav as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)
    ?.connection;
  if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === '3g') {
    return '720p';
  }
  const deviceMem = (nav as { deviceMemory?: number } | undefined)?.deviceMemory;
  if (typeof deviceMem === 'number' && deviceMem <= 4) {
    return '720p';
  }
  return '1080p';
}
