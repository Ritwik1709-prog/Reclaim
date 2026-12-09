import { describe, expect, it, vi } from 'vitest';
import {
  FrameCacheManager,
  type DecodedFrameResource,
  type FrameDecodeAdapter
} from '../src/features/cinematic/frameLoader';
import type { CinematicManifest } from '../src/features/cinematic/types';

function makeManifest(): CinematicManifest {
  return {
    version: '1.0.0',
    generatedAt: '2026-12-08T00:00:00Z',
    totalFrames: 40,
    totalScrollVhDesktop: 200,
    totalScrollVhMobile: 160,
    backgroundHex: '#000000',
    deliveryTiers: ['720p', '1080p'],
    scenes: [
      {
        id: '01',
        chapterNumber: '00',
        chapterLabel: '00',
        title: 'S1',
        subtitle: 'Sub1',
        frameCount: 20,
        fps: 24,
        masterDimensions: { width: 3840, height: 2160 },
        scrollVhDesktop: 100,
        scrollVhMobile: 80,
        poster: '/p1.webp',
        resolutions: {
          '720p': { width: 1280, height: 720, pathPattern: '/s1/720/frame_{index}.webp', totalBytes: 100 },
          '1080p': { width: 1920, height: 1080, pathPattern: '/s1/1080/frame_{index}.webp', totalBytes: 200 }
        },
        transitionIn: { type: 'none', durationRatio: 0 },
        text: { align: 'left', enterStart: 0, enterEnd: 0.2, holdEnd: 0.8, exitEnd: 1 }
      },
      {
        id: '02',
        chapterNumber: '01',
        chapterLabel: '01',
        title: 'S2',
        subtitle: 'Sub2',
        frameCount: 20,
        fps: 24,
        masterDimensions: { width: 3840, height: 2160 },
        scrollVhDesktop: 100,
        scrollVhMobile: 80,
        poster: '/p2.webp',
        resolutions: {
          '720p': { width: 1280, height: 720, pathPattern: '/s2/720/frame_{index}.webp', totalBytes: 100 },
          '1080p': { width: 1920, height: 1080, pathPattern: '/s2/1080/frame_{index}.webp', totalBytes: 200 }
        },
        transitionIn: { type: 'direct', durationRatio: 0 },
        text: { align: 'right', enterStart: 0.2, enterEnd: 0.4, holdEnd: 0.8, exitEnd: 1 }
      }
    ]
  };
}

describe('Bounded FrameCacheManager & LRU Eviction', () => {
  it('enforces bounded LRU cache eviction and calls dispose on evicted resources', async () => {
    const manifest = makeManifest();
    const disposed = vi.fn();
    const loadSpy = vi.fn(async (url: string) => ({ url }) as unknown as DecodedFrameResource);

    const adapter: FrameDecodeAdapter = {
      load: loadSpy,
      dispose: disposed
    };

    const manager = new FrameCacheManager(manifest, '720p', {
      maxEntries: 8,
      maxConcurrent: 4,
      maxRetries: 1,
      adapter
    });

    manager.requestWindow(0, 0, 1);
    await new Promise((r) => setTimeout(r, 30));

    manager.requestWindow(0, 12, 1);
    await new Promise((r) => setTimeout(r, 30));

    const diag = manager.getDiagnostics();
    expect(diag.cacheCount).toBeLessThanOrEqual(8);
    expect(disposed).toHaveBeenCalled();

    // Nearby frame fallback stays strictly within the requested scene
    expect(manager.getBestAvailableInScene('02', 0)).toBeNull();

    manager.dispose();
    expect(manager.getDiagnostics().cacheCount).toBe(0);
  });

  it('prevents duplicate concurrent loads and discards stale generation results', async () => {
    const manifest = makeManifest();
    let resolveSlow!: (res: DecodedFrameResource) => void;
    const disposed = vi.fn();
    let callCount = 0;

    const adapter: FrameDecodeAdapter = {
      load: () => {
        callCount++;
        return new Promise((resolve) => {
          if (callCount === 1) {
            resolveSlow = resolve;
          } else {
            resolve({ fast: true } as unknown as DecodedFrameResource);
          }
        });
      },
      dispose: disposed
    };

    const manager = new FrameCacheManager(manifest, '1080p', {
      maxEntries: 10,
      maxConcurrent: 4,
      maxRetries: 1,
      adapter
    });

    manager.requestWindow(0, 0, 1);
    // Advance generation > 12 steps so the first slow frame becomes stale
    for (let i = 1; i <= 15; i++) {
      manager.requestWindow(0, i, 1);
    }

    resolveSlow({ stale: true } as unknown as DecodedFrameResource);
    await new Promise((r) => setTimeout(r, 30));

    expect(disposed).toHaveBeenCalled();
    manager.dispose();
  });
});
