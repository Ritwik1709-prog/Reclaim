import { describe, expect, it } from 'vitest';
import {
  buildSceneRanges,
  computeTextVisualState,
  getChapterJumpProgress,
  resolveTimelineState,
  validateManifest
} from '../src/features/cinematic/timeline';
import type { CinematicManifest } from '../src/features/cinematic/types';

const SAMPLE_MANIFEST: CinematicManifest = {
  version: '1.0.0',
  generatedAt: '2026-12-08T00:00:00Z',
  totalFrames: 1124,
  totalScrollVhDesktop: 1195,
  totalScrollVhMobile: 860,
  backgroundHex: '#000000',
  deliveryTiers: ['720p', '1080p'],
  scenes: [
    { id: '01', frameCount: 145, scrollVhDesktop: 180, scrollVhMobile: 115, chapterNumber: '00' },
    { id: '02', frameCount: 109, scrollVhDesktop: 110, scrollVhMobile: 85, chapterNumber: '01' },
    { id: '03', frameCount: 145, scrollVhDesktop: 150, scrollVhMobile: 100, chapterNumber: '02' },
    { id: '04', frameCount: 168, scrollVhDesktop: 160, scrollVhMobile: 105, chapterNumber: '03' },
    { id: '05', frameCount: 145, scrollVhDesktop: 110, scrollVhMobile: 85, chapterNumber: '04' },
    { id: '06A', frameCount: 157, scrollVhDesktop: 150, scrollVhMobile: 100, chapterNumber: '05' },
    { id: '06B', frameCount: 43, scrollVhDesktop: 85, scrollVhMobile: 75, chapterNumber: '05' },
    { id: '07', frameCount: 85, scrollVhDesktop: 100, scrollVhMobile: 85, chapterNumber: '06' },
    { id: '08', frameCount: 127, scrollVhDesktop: 150, scrollVhMobile: 110, chapterNumber: '07' }
  ].map((s) => ({
    ...s,
    chapterLabel: `${s.chapterNumber} / TEST`,
    title: `Title ${s.id}`,
    subtitle: `Sub ${s.id}`,
    fps: 24,
    masterDimensions: { width: 3840, height: 2160 },
    poster: `/cinematic/posters/scene_${s.id}.webp`,
    resolutions: {
      '720p': {
        width: 1280,
        height: 720,
        pathPattern: `/cinematic/frames/${s.id}/720p/frame_{index}.webp`,
        totalBytes: 1000
      },
      '1080p': {
        width: 1920,
        height: 1080,
        pathPattern: `/cinematic/frames/${s.id}/1080p/frame_{index}.webp`,
        totalBytes: 2000
      }
    },
    transitionIn: {
      type: s.id === '07' ? 'chapter-dip' : 'direct',
      durationRatio: s.id === '07' ? 0.12 : 0
    },
    text: {
      align: 'left',
      enterStart: 0.14,
      enterEnd: 0.28,
      holdEnd: 0.78,
      exitEnd: 0.94
    }
  }))
};

describe('Cinematic Timeline & Frame Resolver', () => {
  it('validates manifest schema and rejects corrupt totals', () => {
    expect(validateManifest(SAMPLE_MANIFEST).totalFrames).toBe(1124);
    expect(() => validateManifest({ ...SAMPLE_MANIFEST, totalFrames: 999 })).toThrow();
    expect(() => validateManifest(null)).toThrow();
  });

  it('maps global progress 0 to Scene 01 frame 0 and progress 1 to Scene 08 final frame', () => {
    const start = resolveTimelineState(0, SAMPLE_MANIFEST, false);
    expect(start.scene.id).toBe('01');
    expect(start.frameIndex).toBe(0);
    expect(start.globalFrameIndex).toBe(0);

    const end = resolveTimelineState(1, SAMPLE_MANIFEST, false);
    expect(end.scene.id).toBe('08');
    expect(end.frameIndex).toBe(126);
    expect(end.globalFrameIndex).toBe(1123);
  });

  it('maintains monotonic forward and identical reverse frame selection', () => {
    let prevGlobal = -1;
    const forwardSamples: number[] = [];

    for (let i = 0; i <= 100; i++) {
      const p = i / 100;
      const state = resolveTimelineState(p, SAMPLE_MANIFEST, false);
      expect(state.globalFrameIndex).toBeGreaterThanOrEqual(prevGlobal);
      expect(state.frameIndex).toBeGreaterThanOrEqual(0);
      expect(state.frameIndex).toBeLessThan(state.scene.frameCount);
      prevGlobal = state.globalFrameIndex;
      forwardSamples.push(state.globalFrameIndex);
    }

    // Reversing over identical positions produces bit-for-bit identical states
    for (let i = 100; i >= 0; i--) {
      const p = i / 100;
      const state = resolveTimelineState(p, SAMPLE_MANIFEST, false);
      expect(state.globalFrameIndex).toBe(forwardSamples[i]);
    }
  });

  it('computes weighted scroll ranges accurately for desktop and mobile', () => {
    const desktop = buildSceneRanges(SAMPLE_MANIFEST.scenes, false);
    const mobile = buildSceneRanges(SAMPLE_MANIFEST.scenes, true);
    expect(desktop[0]!.startProgress).toBe(0);
    expect(desktop[desktop.length - 1]!.endProgress).toBe(1);
    expect(mobile[0]!.scrollVh).toBe(115);
    expect(desktop[6]!.scene.id).toBe('06B');
  });

  it('choreographs reversible text opacity and boundary dim transitions', () => {
    const cfg = SAMPLE_MANIFEST.scenes[2]!.text;
    expect(computeTextVisualState(0.05, cfg).opacity).toBe(0);
    expect(computeTextVisualState(0.50, cfg).opacity).toBe(1);
    expect(computeTextVisualState(0.98, cfg).opacity).toBe(0);
    expect(
      computeTextVisualState(0, {
        align: 'left',
        enterStart: 0,
        enterEnd: 0,
        holdEnd: 0.24,
        exitEnd: 0.36
      }).opacity
    ).toBe(1);

    const scene07Start = resolveTimelineState(
      buildSceneRanges(SAMPLE_MANIFEST.scenes, false)[7]!.startProgress,
      SAMPLE_MANIFEST,
      false
    );
    expect(scene07Start.scene.id).toBe('07');
    expect(scene07Start.boundaryDimOpacity).toBeGreaterThan(0);
  });

  it('resolves chapter jump targets into valid active chapter ranges', () => {
    const p5 = getChapterJumpProgress('05', SAMPLE_MANIFEST, false);
    const state = resolveTimelineState(p5, SAMPLE_MANIFEST, false);
    expect(state.scene.chapterNumber).toBe('05');
  });
});
