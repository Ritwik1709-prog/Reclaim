import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import type { CinematicManifest } from './types';

/**
 * Accessible static editorial fallback for prefers-reduced-motion users
 * or degraded network/asset environments.
 */
export function ReducedMotionNarrative({
  manifest,
  notice
}: {
  manifest: CinematicManifest;
  notice?: string;
}) {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-cinema-bg text-cinema-ivory">
      <header className="sticky top-0 z-30 border-b border-cinema-gold/20 bg-cinema-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="font-display text-base font-semibold tracking-wide text-cinema-ivory hover:text-cinema-gold"
          >
            ← RECLAIM
          </Link>
          <div className="flex items-center gap-4 text-xs font-medium uppercase tracking-widest text-cinema-muted">
            <Link to="/explore" className="hover:text-cinema-ivory">
              Explore
            </Link>
            <Link to={user ? '/dashboard' : '/login'} className="hover:text-cinema-ivory">
              {user ? 'Workspace' : 'Sign In'}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-[0.22em] text-cinema-gold">
            Reduced Motion Narrative
          </p>
          <h1 className="mt-3 font-serif text-4xl font-medium tracking-tight text-cinema-ivory sm:text-6xl">
            The Anatomy of Recovery
          </h1>
          <p className="mt-4 text-base leading-relaxed text-cinema-muted">
            Everything lost deserves a way back. Explore each stage of RECLAIM’s intelligent
            matching, confidential ownership verification, and controlled recovery workflow.
          </p>
          {notice && (
            <p className="mt-4 rounded-lg border border-cinema-gold/25 bg-cinema-elevated px-4 py-2.5 text-xs text-cinema-muted">
              {notice}
            </p>
          )}
        </div>

        <div className="mt-14 space-y-12">
          {manifest.scenes.map((scene) => (
            <article
              key={scene.id}
              className="grid items-center gap-8 rounded-2xl border border-cinema-gold/15 bg-cinema-elevated p-6 sm:p-8 lg:grid-cols-2"
            >
              <div className="overflow-hidden rounded-xl bg-cinema-bg">
                <img
                  src={scene.poster}
                  alt={scene.title}
                  loading="lazy"
                  className="aspect-video w-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.22em] text-cinema-gold">
                  {scene.chapterLabel}
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium text-cinema-ivory">
                  {scene.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-cinema-muted">
                  {scene.subtitle}
                </p>
              </div>
            </article>
          ))}
        </div>

        <section className="mt-16 rounded-2xl border border-cinema-gold/25 bg-cinema-elevated p-8 text-center">
          <h2 className="font-serif text-3xl text-cinema-ivory sm:text-4xl">
            Everything belongs somewhere.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-cinema-muted">
            Find what matters. Verify what is yours. Reclaim what was lost.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Link
              to="/reports/lost/new"
              className="inline-flex items-center gap-2 rounded-lg bg-cinema-gold px-5 py-2.5 text-sm font-semibold text-cinema-bg hover:bg-cinema-ivory"
            >
              Report a lost item
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/reports/found/new"
              className="inline-flex items-center gap-2 rounded-lg border border-cinema-gold/50 px-5 py-2.5 text-sm font-semibold text-cinema-ivory hover:border-cinema-gold"
            >
              Report a found item
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
