export type DeliveryTier = '720p' | '1080p';

export interface SceneTextConfig {
  align: 'left' | 'right';
  placement?: 'center' | 'bottom-left';
  enterStart: number;
  enterEnd: number;
  holdEnd: number;
  exitEnd: number;
}

export interface SceneTransitionConfig {
  type: 'none' | 'direct' | 'soft-cut' | 'chapter-dip';
  durationRatio: number;
}

export interface SceneResolutionSpec {
  width: number;
  height: number;
  pathPattern: string;
  totalBytes: number;
}

export interface CinematicSceneConfig {
  id: string;
  chapterNumber: string;
  chapterLabel: string;
  title: string;
  subtitle: string;
  frameCount: number;
  fps: number;
  masterDimensions: { width: number; height: number };
  scrollVhDesktop: number;
  scrollVhMobile: number;
  poster: string;
  resolutions: Record<DeliveryTier, SceneResolutionSpec>;
  transitionIn: SceneTransitionConfig;
  text: SceneTextConfig;
}

export interface CinematicManifest {
  version: string;
  generatedAt: string;
  totalFrames: number;
  totalScrollVhDesktop: number;
  totalScrollVhMobile: number;
  backgroundHex: string;
  deliveryTiers: DeliveryTier[];
  scenes: CinematicSceneConfig[];
}

export interface SceneNormalizedRange {
  sceneIndex: number;
  scene: CinematicSceneConfig;
  startProgress: number;
  endProgress: number;
  scrollVh: number;
}

export interface TextVisualState {
  opacity: number;
  translateY: number;
  isInteractive: boolean;
}

export interface ResolvedTimelineState {
  globalProgress: number;
  sceneIndex: number;
  scene: CinematicSceneConfig;
  localProgress: number;
  frameIndex: number;
  globalFrameIndex: number;
  boundaryDimOpacity: number;
  textState: TextVisualState;
}

export interface LoaderDiagnosticsSnapshot {
  tier: DeliveryTier;
  cacheCount: number;
  maxCacheEntries: number;
  estimatedMemoryMB: number;
  pendingRequests: number;
  decodeFailures: number;
  lastLoadedKey: string | null;
}
