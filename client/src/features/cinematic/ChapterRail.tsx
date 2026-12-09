import type { CinematicManifest } from './types';

interface ChapterItem {
  chapterNumber: string;
  label: string;
}

export function ChapterRail({
  manifest,
  activeChapterNumber,
  progressPercent,
  onSelectChapter
}: {
  manifest: CinematicManifest;
  activeChapterNumber: string;
  progressPercent: number;
  onSelectChapter: (chapterNumber: string) => void;
}) {
  // Collapse 06A & 06B into one shared chapter marker (05 / SECURITY)
  const chapters: ChapterItem[] = [];
  const seen = new Set<string>();
  for (const scene of manifest.scenes) {
    if (!seen.has(scene.chapterNumber)) {
      seen.add(scene.chapterNumber);
      chapters.push({
        chapterNumber: scene.chapterNumber,
        label: scene.chapterLabel
      });
    }
  }

  return (
    <aside
      aria-label="Story chapters"
      className="pointer-events-auto fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-4 md:flex lg:right-6"
    >
      <div className="flex flex-col items-end gap-1 text-right">
        <span className="font-mono text-[11px] tracking-[0.2em] text-cinema-gold">
          {activeChapterNumber} / 07
        </span>
        <span className="font-mono text-[10px] text-cinema-muted">
          {Math.round(progressPercent)}%
        </span>
      </div>

      <div className="relative flex flex-col items-end gap-3">
        <div
          aria-hidden="true"
          className="absolute bottom-1 right-[5px] top-1 w-px bg-cinema-gold/20"
        >
          <div
            className="w-full bg-cinema-gold transition-[height] duration-150"
            style={{ height: `${Math.max(4, Math.min(100, progressPercent))}%` }}
          />
        </div>

        {chapters.map((ch) => {
          const active = ch.chapterNumber === activeChapterNumber;
          return (
            <button
              key={ch.chapterNumber}
              type="button"
              onClick={() => onSelectChapter(ch.chapterNumber)}
              aria-label={`Jump to chapter ${ch.label}`}
              aria-current={active ? 'step' : undefined}
              className="group relative flex items-center gap-2.5 py-0.5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinema-gold focus-visible:ring-offset-2 focus-visible:ring-offset-cinema-bg rounded"
            >
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] transition-opacity ${
                  active
                    ? 'bg-cinema-bg/80 text-cinema-ivory opacity-100 backdrop-blur-xs'
                    : 'bg-cinema-bg/70 text-cinema-muted opacity-0 group-hover:opacity-95 group-focus-visible:opacity-95'
                }`}
              >
                {ch.label}
              </span>
              <span
                className={`relative z-10 block h-2.5 w-2.5 rounded-full border transition-all ${
                  active
                    ? 'scale-110 border-cinema-gold bg-cinema-gold'
                    : 'border-cinema-gold/50 bg-cinema-bg group-hover:border-cinema-gold'
                }`}
              />
            </button>
          );
        })}
      </div>
    </aside>
  );
}
