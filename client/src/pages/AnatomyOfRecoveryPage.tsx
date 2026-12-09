import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { ChapterRail } from '../features/cinematic/ChapterRail';
import { CinematicCanvas, type CinematicCanvasHandle } from '../features/cinematic/CinematicCanvas';
import { CinematicDiagnostics } from '../features/cinematic/CinematicDiagnostics';
import { FrameCacheManager, selectOptimalDeliveryTier } from '../features/cinematic/frameLoader';
import { ReducedMotionNarrative } from '../features/cinematic/ReducedMotionNarrative';
import {
  buildSceneRanges,
  getChapterJumpProgress,
  resolveTimelineState,
  validateManifest
} from '../features/cinematic/timeline';
import type {
  CinematicManifest,
  LoaderDiagnosticsSnapshot,
  ResolvedTimelineState
} from '../features/cinematic/types';

gsap.registerPlugin(ScrollTrigger);

export default function AnatomyOfRecoveryPage() {
  const { user } = useAuth();
  const [manifest, setManifest] = useState<CinematicManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [forceReducedPreview, setForceReducedPreview] = useState(false);

  const [activeChapter, setActiveChapter] = useState('00');
  const [progressPercent, setProgressPercent] = useState(0);

  // Dev diagnostics state (only populated in DEV builds)
  const [diagState, setDiagState] = useState<ResolvedTimelineState | null>(null);
  const [diagLoader, setDiagLoader] = useState<LoaderDiagnosticsSnapshot | null>(null);
  const [renderedFrame, setRenderedFrame] = useState(0);
  const [renderMs, setRenderMs] = useState(0);
  const [safeZonesVisible, setSafeZonesVisible] = useState(false);
  const [transitionsDisabled, setTransitionsDisabled] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollSectionRef = useRef<HTMLDivElement | null>(null);
  const pinnedStageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<CinematicCanvasHandle | null>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const sceneOverlayRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const scrollHintRef = useRef<HTMLDivElement | null>(null);
  const lastTimelineStateRef = useRef<ResolvedTimelineState | null>(null);
  const transitionsDisabledRef = useRef(false);

  useEffect(() => {
    transitionsDisabledRef.current = transitionsDisabled;
  }, [transitionsDisabled]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/cinematic/manifest.json', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to fetch manifest (${res.status})`);
        return res.json();
      })
      .then((json) => {
        setManifest(validateManifest(json));
      })
      .catch((err) => {
        if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') return;
        setManifestError(
          err instanceof Error ? err.message : 'Unable to load cinematic manifest.'
        );
      });
    return () => controller.abort();
  }, []);

  // Create one live FrameCacheManager shared directly with CinematicCanvas and ScrollTrigger
  const cacheManager = useMemo(() => {
    if (!manifest || prefersReducedMotion || forceReducedPreview) return null;
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    const tier = selectOptimalDeliveryTier(
      typeof window !== 'undefined' ? window.innerWidth : 1280
    );
    return new FrameCacheManager(manifest, tier, {
      maxEntries: isMobile ? 36 : 76,
      maxConcurrent: 4,
      maxRetries: 2,
      onFrameReady: (sceneId, frameIndex) => {
        const current = lastTimelineStateRef.current;
        if (current && current.scene.id === sceneId) {
          if (Math.abs(current.frameIndex - frameIndex) <= 3) {
            canvasRef.current?.renderState(current);
          }
        }
        if (import.meta.env.DEV && cacheManager) {
          setDiagLoader(cacheManager.getDiagnostics());
        }
      }
    });
  }, [manifest, prefersReducedMotion, forceReducedPreview]);

  useEffect(() => {
    if (!manifest || !cacheManager || prefersReducedMotion || forceReducedPreview) return;
    if (!scrollSectionRef.current || !pinnedStageRef.current) return;

    cacheManager.preloadInitialScenes();

    const getIsMobile = () => window.innerWidth < 768;
    let lastDirection: 1 | -1 = 1;
    let lastChapterSeen = '00';
    let lastRoundedPercent = -1;

    const applyTimelineProgress = (rawProgress: number, direction: 1 | -1) => {
      const isMobile = getIsMobile();
      const resolved = resolveTimelineState(rawProgress, manifest, isMobile);
      if (transitionsDisabledRef.current) {
        resolved.boundaryDimOpacity = 0;
      }
      lastTimelineStateRef.current = resolved;

      const stageEl = pinnedStageRef.current;
      if (stageEl) {
        stageEl.dataset.sceneId = resolved.scene.id;
        stageEl.dataset.targetFrame = String(resolved.frameIndex);
        stageEl.dataset.globalFrame = String(resolved.globalFrameIndex);
        stageEl.dataset.globalProgress = resolved.globalProgress.toFixed(4);
        stageEl.dataset.localProgress = resolved.localProgress.toFixed(4);
        stageEl.dataset.textOpacity = String(resolved.textState.opacity);
      }

      if (scrollHintRef.current) {
        const hintOpacity = Math.max(0, 1 - resolved.globalProgress * 22);
        scrollHintRef.current.style.opacity = String(hintOpacity);
      }

      for (const scene of manifest.scenes) {
        const el = sceneOverlayRefs.current.get(scene.id);
        if (!el) continue;
        if (scene.id === resolved.scene.id) {
          el.style.opacity = String(resolved.textState.opacity);
          el.style.transform = `translate3d(0, ${resolved.textState.translateY}px, 0)`;
          el.style.pointerEvents = resolved.textState.isInteractive ? 'auto' : 'none';
          el.setAttribute('aria-hidden', resolved.textState.opacity < 0.1 ? 'true' : 'false');
        } else {
          el.style.opacity = '0';
          el.style.transform = 'translate3d(0, 24px, 0)';
          el.style.pointerEvents = 'none';
          el.setAttribute('aria-hidden', 'true');
        }
      }

      canvasRef.current?.renderState(resolved);
      cacheManager.requestWindow(resolved.sceneIndex, resolved.frameIndex, direction);

      if (resolved.scene.chapterNumber !== lastChapterSeen) {
        lastChapterSeen = resolved.scene.chapterNumber;
        setActiveChapter(resolved.scene.chapterNumber);
      }

      const pct = Math.round(resolved.globalProgress * 100);
      if (pct !== lastRoundedPercent) {
        lastRoundedPercent = pct;
        setProgressPercent(pct);
      }

      if (import.meta.env.DEV) {
        setDiagState(resolved);
        setDiagLoader(cacheManager.getDiagnostics());
      }
    };

    const ctx = gsap.context(() => {
      const computeScrollLength = () => {
        const totalVh = getIsMobile()
          ? manifest.totalScrollVhMobile
          : manifest.totalScrollVhDesktop;
        return Math.round((totalVh / 100) * window.innerHeight);
      };

      const st = ScrollTrigger.create({
        trigger: scrollSectionRef.current,
        pin: pinnedStageRef.current,
        start: 'top top',
        end: () => `+=${computeScrollLength()}`,
        scrub: 0.2,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          lastDirection = self.direction >= 0 ? 1 : -1;
          applyTimelineProgress(self.progress, lastDirection);
        }
      });

      triggerRef.current = st;
      applyTimelineProgress(st.progress, 1);
    }, rootRef);

    const handleResize = () => {
      const nextTier = selectOptimalDeliveryTier(window.innerWidth);
      cacheManager.setTier(nextTier);
      canvasRef.current?.resize();
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      triggerRef.current = null;
      ctx.revert();
      cacheManager.dispose();
    };
  }, [manifest, cacheManager, prefersReducedMotion, forceReducedPreview]);

  const handleJumpToProgress = (targetProgress: number) => {
    const st = triggerRef.current;
    if (!st) return;
    const targetScrollY = st.start + targetProgress * (st.end - st.start);
    window.scrollTo({ top: Math.round(targetScrollY), behavior: 'auto' });
  };

  const handleJumpChapter = (chapterNumber: string) => {
    if (!manifest) return;
    const isMobile = window.innerWidth < 768;
    const targetProgress = getChapterJumpProgress(chapterNumber, manifest, isMobile);
    handleJumpToProgress(targetProgress);
  };

  const handleJumpScene = (sceneId: string) => {
    if (!manifest) return;
    const isMobile = window.innerWidth < 768;
    const ranges = buildSceneRanges(manifest.scenes, isMobile);
    const r = ranges.find((x) => x.scene.id === sceneId);
    if (!r) return;
    const readingOffset = r.scene.id === '01' ? 0.04 : r.scene.id === '08' ? 0.85 : 0.62;
    handleJumpToProgress(r.startProgress + readingOffset * (r.endProgress - r.startProgress));
  };

  const handleJumpBoundary = (incomingSceneIndex: number) => {
    if (!manifest) return;
    const isMobile = window.innerWidth < 768;
    const ranges = buildSceneRanges(manifest.scenes, isMobile);
    const r = ranges[incomingSceneIndex];
    if (r) handleJumpToProgress(r.startProgress);
  };

  const handleInspectFrame = (sceneId: string, frameIndex: number) => {
    if (!manifest) return;
    const isMobile = window.innerWidth < 768;
    const ranges = buildSceneRanges(manifest.scenes, isMobile);
    const r = ranges.find((x) => x.scene.id === sceneId);
    if (!r) return;
    const denom = Math.max(1, r.scene.frameCount - 1);
    const localP = frameIndex / denom;
    handleJumpToProgress(r.startProgress + localP * (r.endProgress - r.startProgress));
  };

  if (manifestError) {
    return (
      <div className="min-h-screen bg-cinema-bg px-6 py-20 text-center text-cinema-ivory">
        <h1 className="font-serif text-4xl">The Anatomy of Recovery</h1>
        <p className="mx-auto mt-4 max-w-md text-sm text-cinema-muted">
          Cinematic assets could not be loaded ({manifestError}). You can still explore active
          campus reports directly.
        </p>
        <div className="mt-8 flex justify-center gap-4">
          <Link
            to="/explore"
            className="rounded-lg bg-cinema-gold px-5 py-2.5 text-sm font-semibold text-cinema-bg"
          >
            Explore Campus Reports
          </Link>
          <Link
            to="/"
            className="rounded-lg border border-cinema-gold/40 px-5 py-2.5 text-sm font-semibold text-cinema-ivory"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  if (!manifest) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-cinema-bg text-cinema-ivory">
        <img
          src="/cinematic/posters/scene_01.webp"
          alt="The Anatomy of Recovery"
          className="h-screen w-full object-contain opacity-90"
        />
        <div className="absolute left-6 top-24 max-w-md sm:left-12">
          <h1 className="font-serif text-5xl font-medium tracking-tight text-cinema-ivory">
            The Anatomy of Recovery.
          </h1>
          <p className="mt-3 text-base text-cinema-muted">Everything lost deserves a way back.</p>
        </div>
      </div>
    );
  }

  if (prefersReducedMotion || forceReducedPreview) {
    return (
      <div>
        {import.meta.env.DEV && forceReducedPreview && (
          <div className="fixed bottom-4 left-4 z-50">
            <button
              type="button"
              onClick={() => setForceReducedPreview(false)}
              className="rounded border border-cinema-gold bg-cinema-elevated px-3 py-1 font-mono text-xs text-cinema-gold"
            >
              Exit Reduced-Motion Preview
            </button>
          </div>
        )}
        <ReducedMotionNarrative manifest={manifest} />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="min-h-screen bg-cinema-bg text-cinema-ivory">
      <header className="pointer-events-auto fixed left-0 right-0 top-0 z-40 flex h-14 items-center justify-between bg-gradient-to-b from-cinema-bg/90 via-cinema-bg/50 to-transparent px-4 sm:px-8">
        <Link
          to="/"
          className="font-display text-sm font-semibold tracking-wider text-cinema-ivory transition-colors hover:text-cinema-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinema-gold rounded px-1"
        >
          RECLAIM
        </Link>

        <nav aria-label="Cinematic page controls" className="flex items-center gap-4 text-xs">
          <a
            href="#after-experience"
            className="text-cinema-muted transition-colors hover:text-cinema-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinema-gold rounded px-1.5 py-1"
          >
            Skip experience
          </a>
          <Link
            to="/explore"
            className="text-cinema-muted transition-colors hover:text-cinema-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinema-gold rounded px-1.5 py-1"
          >
            Explore
          </Link>
          <Link
            to={user ? '/dashboard' : '/login'}
            className="rounded border border-cinema-gold/40 px-3 py-1 font-medium text-cinema-ivory transition-colors hover:border-cinema-gold hover:text-cinema-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinema-gold"
          >
            {user ? 'Workspace' : 'Sign In'}
          </Link>
        </nav>
      </header>

      <ChapterRail
        manifest={manifest}
        activeChapterNumber={activeChapter}
        progressPercent={progressPercent}
        onSelectChapter={handleJumpChapter}
      />

      {/* Master Pinned Cinematic Scroll Section */}
      <section ref={scrollSectionRef} aria-label="The Anatomy of Recovery visual narrative">
        <div
          ref={pinnedStageRef}
          data-testid="cinematic-stage"
          data-scene-id="01"
          data-target-frame="0"
          data-global-frame="0"
          data-global-progress="0.0000"
          data-local-progress="0.0000"
          data-text-opacity="1"
          className="relative h-screen w-full overflow-hidden bg-cinema-bg"
        >
          {cacheManager && (
            <CinematicCanvas
              ref={canvasRef}
              manifest={manifest}
              cacheManager={cacheManager}
              onRenderTelemetry={(info) => {
                if (pinnedStageRef.current) {
                  pinnedStageRef.current.dataset.renderedFrame = String(info.frameIndex);
                  pinnedStageRef.current.dataset.renderedSceneId = info.sceneId || '';
                }
                if (import.meta.env.DEV) {
                  setRenderedFrame(info.frameIndex);
                  setRenderMs(info.renderMs);
                }
              }}
            />
          )}

          {/* Scene-specific safe typography layers (outer wrapper handles positioning; inner handles animated opacity/translate3d) */}
          <div className="pointer-events-none absolute inset-0 z-20">
            {manifest.scenes.map((scene, idx) => {
              const isRight = scene.text.align === 'right';
              const isBottomLeft = scene.text.placement === 'bottom-left';
              const isFinal = scene.id === '08';
              const HeadingTag = idx === 0 ? 'h1' : 'h2';

              const desktopPositionClass = isBottomLeft
                ? 'md:left-[4.5%] md:right-auto md:bottom-10 md:top-auto md:translate-y-0 md:w-[25%] md:max-w-[350px]'
                : isRight
                  ? 'md:left-auto md:right-[5%] md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:w-[27%] md:max-w-[400px]'
                  : 'md:left-[5%] md:right-auto md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:w-[25%] md:max-w-[370px]';

              return (
                <div
                  key={scene.id}
                  className={`pointer-events-none absolute inset-x-0 bottom-0 md:p-0 ${desktopPositionClass} ${
                    safeZonesVisible
                      ? 'md:outline md:outline-1 md:outline-dashed md:outline-cinema-gold/70 md:bg-cinema-gold/5 md:p-4'
                      : ''
                  }`}
                >
                  <div
                    ref={(el) => {
                      if (el) sceneOverlayRefs.current.set(scene.id, el);
                      else sceneOverlayRefs.current.delete(scene.id);
                    }}
                    data-testid={`scene-copy-${scene.id}`}
                    aria-hidden={idx !== 0 ? 'true' : 'false'}
                    className="bg-gradient-to-t from-cinema-bg via-cinema-bg/90 to-transparent px-5 pb-10 pt-16 md:bg-none md:p-0"
                    style={{
                      opacity: idx === 0 ? 1 : 0,
                      transform: 'translate3d(0, 0px, 0)',
                      pointerEvents: idx === 0 ? 'auto' : 'none'
                    }}
                  >
                    <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-cinema-gold">
                      {scene.chapterLabel}
                    </p>
                    <HeadingTag
                      className="mt-3 font-serif font-medium tracking-[-0.02em] text-cinema-ivory"
                      style={{
                        fontSize: isBottomLeft
                          ? 'clamp(28px, 3.2vw, 46px)'
                          : 'clamp(30px, 4.1vw, 64px)',
                        lineHeight: 1.04
                      }}
                    >
                      {scene.title}
                    </HeadingTag>
                    <p
                      className="mt-4 max-w-sm font-sans font-normal text-cinema-muted"
                      style={{
                        fontSize: 'clamp(14px, 1.05vw, 18px)',
                        lineHeight: 1.55
                      }}
                    >
                      {scene.subtitle}
                    </p>

                    {isFinal && (
                      <div className="mt-7 flex flex-wrap gap-3">
                        <Link
                          to="/reports/lost/new"
                          data-testid="cta-report-lost"
                          className="inline-flex items-center gap-2 rounded-lg bg-cinema-gold px-4 py-2.5 text-sm font-semibold text-cinema-bg transition-colors hover:bg-cinema-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinema-ivory"
                        >
                          Report a lost item
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link
                          to="/reports/found/new"
                          data-testid="cta-report-found"
                          className="inline-flex items-center gap-2 rounded-lg border border-cinema-gold/55 bg-cinema-elevated/80 px-4 py-2.5 text-sm font-semibold text-cinema-ivory transition-colors hover:border-cinema-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinema-gold"
                        >
                          Report a found item
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            ref={scrollHintRef}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-cinema-muted md:flex"
          >
            <span>Scroll to explore</span>
            <ArrowDown className="h-3.5 w-3.5 text-cinema-gold" />
          </div>
        </div>
      </section>

      <footer
        id="after-experience"
        className="border-t border-cinema-gold/20 bg-cinema-stage px-6 py-16 text-cinema-ivory"
      >
        <div className="mx-auto flex max-w-5xl flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-cinema-gold">RECLAIM</p>
            <h2 className="mt-2 font-serif text-3xl text-cinema-ivory">
              Ready to recover or return an item?
            </h2>
            <p className="mt-2 max-w-lg text-sm text-cinema-muted">
              Every report enters deterministic matching and confidential verification without
              exposing private ownership details.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/explore"
              className="rounded-lg bg-cinema-gold px-5 py-2.5 text-sm font-semibold text-cinema-bg hover:bg-cinema-ivory"
            >
              Explore Campus Reports
            </Link>
            <Link
              to="/reports/lost/new"
              className="rounded-lg border border-cinema-gold/45 px-5 py-2.5 text-sm font-semibold text-cinema-ivory hover:border-cinema-gold"
            >
              Report Lost
            </Link>
            <Link
              to="/reports/found/new"
              className="rounded-lg border border-cinema-gold/45 px-5 py-2.5 text-sm font-semibold text-cinema-ivory hover:border-cinema-gold"
            >
              Report Found
            </Link>
          </div>
        </div>
      </footer>

      <CinematicDiagnostics
        manifest={manifest}
        state={diagState}
        loaderSnapshot={diagLoader}
        renderedFrame={renderedFrame}
        renderMs={renderMs}
        safeZonesVisible={safeZonesVisible}
        transitionsDisabled={transitionsDisabled}
        onToggleSafeZones={() => setSafeZonesVisible((v) => !v)}
        onToggleTransitions={() => setTransitionsDisabled((v) => !v)}
        onToggleReducedPreview={() => setForceReducedPreview(true)}
        onJumpScene={handleJumpScene}
        onJumpBoundary={handleJumpBoundary}
        onInspectFrame={handleInspectFrame}
      />
    </div>
  );
}
