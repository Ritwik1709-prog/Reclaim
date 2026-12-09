import type {
  CinematicManifest,
  CinematicSceneConfig,
  DeliveryTier,
  ResolvedTimelineState,
  SceneNormalizedRange,
  SceneTextConfig,
  TextVisualState
} from './types';

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export function validateManifest(raw: unknown): CinematicManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Cinematic manifest must be a JSON object');
  }
  const m = raw as Partial<CinematicManifest>;
  if (!Array.isArray(m.scenes) || m.scenes.length === 0) {
    throw new Error('Cinematic manifest contains no scenes');
  }

  let computedTotalFrames = 0;
  for (const scene of m.scenes) {
    if (
      !scene.id ||
      typeof scene.frameCount !== 'number' ||
      scene.frameCount < 1 ||
      typeof scene.scrollVhDesktop !== 'number' ||
      scene.scrollVhDesktop <= 0 ||
      typeof scene.scrollVhMobile !== 'number' ||
      scene.scrollVhMobile <= 0 ||
      !scene.resolutions?.['720p']?.pathPattern ||
      !scene.resolutions?.['1080p']?.pathPattern
    ) {
      throw new Error(`Invalid scene entry in cinematic manifest: ${String(scene?.id)}`);
    }
    computedTotalFrames += scene.frameCount;
  }

  if (m.totalFrames !== computedTotalFrames) {
    throw new Error(
      `Manifest totalFrames (${String(m.totalFrames)}) does not match sum (${computedTotalFrames})`
    );
  }

  return m as CinematicManifest;
}

export function formatFrameUrl(
  scene: CinematicSceneConfig,
  frameIndex: number,
  tier: DeliveryTier
): string {
  const bounded = Math.max(0, Math.min(scene.frameCount - 1, Math.floor(frameIndex)));
  const padded = String(bounded).padStart(4, '0');
  return scene.resolutions[tier].pathPattern.replace('{index}', padded);
}

export function buildSceneRanges(
  scenes: CinematicSceneConfig[],
  isMobile: boolean
): SceneNormalizedRange[] {
  const weights = scenes.map((s) => (isMobile ? s.scrollVhMobile : s.scrollVhDesktop));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (totalWeight <= 0) {
    throw new Error('Total scene scroll weight must be positive');
  }

  let cursor = 0;
  return scenes.map((scene, sceneIndex) => {
    const scrollVh = weights[sceneIndex]!;
    const span = scrollVh / totalWeight;
    const startProgress = cursor;
    const endProgress = sceneIndex === scenes.length - 1 ? 1 : cursor + span;
    cursor = endProgress;
    return {
      sceneIndex,
      scene,
      startProgress,
      endProgress,
      scrollVh
    };
  });
}

export function computeTextVisualState(
  localProgress: number,
  config: SceneTextConfig
): TextVisualState {
  const p = clamp01(localProgress);

  if (p < config.enterStart) {
    return { opacity: 0, translateY: 24, isInteractive: false };
  }

  if (config.enterEnd > config.enterStart && p < config.enterEnd) {
    const span = config.enterEnd - config.enterStart;
    const t = easeOutCubic((p - config.enterStart) / span);
    return {
      opacity: Number(t.toFixed(4)),
      translateY: Number(((1 - t) * 24).toFixed(2)),
      isInteractive: t > 0.6
    };
  }

  if (p <= config.holdEnd || config.exitEnd <= config.holdEnd) {
    return { opacity: 1, translateY: 0, isInteractive: true };
  }

  if (p < config.exitEnd) {
    const span = Math.max(0.001, config.exitEnd - config.holdEnd);
    const t = easeInOutQuad((p - config.holdEnd) / span);
    return {
      opacity: Number((1 - t).toFixed(4)),
      translateY: Number((-t * 18).toFixed(2)),
      isInteractive: 1 - t > 0.5
    };
  }

  return { opacity: 0, translateY: -18, isInteractive: false };
}

export function computeBoundaryDimOpacity(
  localProgress: number,
  scene: CinematicSceneConfig
): number {
  const { type, durationRatio } = scene.transitionIn;
  if (type === 'none' || type === 'direct' || durationRatio <= 0) {
    return 0;
  }
  const p = clamp01(localProgress);
  if (p >= durationRatio) return 0;

  // Brief, reversible dim curve peeking at 0 and settling smoothly to 0 without black flash
  const t = 1 - p / durationRatio;
  if (type === 'soft-cut') {
    return Number((t * 0.25).toFixed(4));
  }
  // chapter-dip (used specifically for 06B -> 07 spatial reset)
  return Number((t * 0.72).toFixed(4));
}

export function resolveTimelineState(
  rawProgress: number,
  manifest: CinematicManifest,
  isMobile: boolean
): ResolvedTimelineState {
  const globalProgress = clamp01(rawProgress);
  const ranges = buildSceneRanges(manifest.scenes, isMobile);

  let matched = ranges[ranges.length - 1]!;
  for (let i = 0; i < ranges.length; i++) {
    const r = ranges[i]!;
    if (globalProgress < r.endProgress || i === ranges.length - 1) {
      matched = r;
      break;
    }
  }

  const span = Math.max(1e-6, matched.endProgress - matched.startProgress);
  const localProgress =
    globalProgress >= 1 ? 1 : clamp01((globalProgress - matched.startProgress) / span);

  const maxFrameIdx = matched.scene.frameCount - 1;
  const frameIndex = Math.max(
    0,
    Math.min(maxFrameIdx, Math.round(localProgress * maxFrameIdx))
  );

  let frameOffset = 0;
  for (let i = 0; i < matched.sceneIndex; i++) {
    frameOffset += manifest.scenes[i]!.frameCount;
  }

  return {
    globalProgress,
    sceneIndex: matched.sceneIndex,
    scene: matched.scene,
    localProgress,
    frameIndex,
    globalFrameIndex: frameOffset + frameIndex,
    boundaryDimOpacity: computeBoundaryDimOpacity(localProgress, matched.scene),
    textState: computeTextVisualState(localProgress, matched.scene.text)
  };
}

export function getChapterJumpProgress(
  chapterNumber: string,
  manifest: CinematicManifest,
  isMobile: boolean
): number {
  const ranges = buildSceneRanges(manifest.scenes, isMobile);
  const target = ranges.find((r) => r.scene.chapterNumber === chapterNumber);
  if (!target) return 0;
  // Jump cleanly into the stable reading window of the scene
  const readingLocal =
    target.scene.id === '01'
      ? 0.04
      : target.scene.id === '08'
        ? 0.85
        : Math.min(0.9, (target.scene.text.enterEnd + target.scene.text.holdEnd) / 2);
  return clamp01(
    target.startProgress + readingLocal * (target.endProgress - target.startProgress)
  );
}
