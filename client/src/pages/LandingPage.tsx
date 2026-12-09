import { ArrowRight, CheckCircle2, Lock, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PublicLayout } from '../layouts/PublicLayout';

const PILLARS = [
  {
    number: '01',
    icon: Sparkles,
    title: 'Explainable Intelligent Matching',
    description:
      'Deterministic multi-attribute scoring across category, text similarity, campus zone, colour, brand/model, and timeline — with transparent score breakdowns and missing-data coverage.'
  },
  {
    number: '02',
    icon: Lock,
    title: 'Confidential Ownership Verification',
    description:
      'Finders define private verification questions whose answers are HMAC-protected and never exposed publicly. Supporting evidence is encrypted at rest with AES-256-GCM.'
  },
  {
    number: '03',
    icon: ShieldCheck,
    title: 'Controlled Handover & Audit Trail',
    description:
      'Atomic claim approval reserves items against competing claims and issues a single-use expiring confirmation code for verified in-person handover.'
  }
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <PublicLayout>
      <section className="relative overflow-hidden border-b border-border bg-cinema-bg bg-[radial-gradient(ellipse_75%_55%_at_65%_0%,rgba(182,154,105,0.14),transparent)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-cinema-gold/35 bg-brand-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
              Campus Recovery Infrastructure
            </p>
            <h1
              className="mt-6 font-serif font-medium tracking-[-0.02em] text-ink"
              style={{ fontSize: 'clamp(40px, 5.2vw, 72px)', lineHeight: 1.03 }}
            >
              Everything lost deserves a way back.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
              RECLAIM goes beyond static lost-and-found bulletin boards. Independently submitted
              lost and found reports are cross-evaluated with explainable matching, verified via
              confidential ownership challenges, and closed through single-use handover codes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <>
                  <Link to="/reports/lost/new">
                    <Button variant="primary" size="lg">
                      Report Lost Item
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Link to="/reports/found/new">
                    <Button variant="secondary" size="lg">
                      Report Found Item
                    </Button>
                  </Link>
                  <Link to="/dashboard">
                    <Button variant="outline" size="lg">
                      Open Workspace
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register">
                    <Button variant="primary" size="lg">
                      Get Started
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Link to="/explore">
                    <Button variant="outline" size="lg">
                      <Search className="h-4 w-4" aria-hidden="true" />
                      Explore Campus Reports
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Link
              to="/about"
              className="group block overflow-hidden rounded-2xl border border-cinema-gold/25 bg-cinema-bg p-3 transition-colors hover:border-cinema-gold/60 focus-ring"
            >
              <div className="overflow-hidden rounded-xl bg-cinema-bg">
                <img
                  src="/cinematic/posters/scene_01.webp"
                  alt="RECLAIM floating backpack studio preview"
                  className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center justify-between px-2 pt-3 pb-1">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-700">
                    Interactive Experience
                  </p>
                  <p className="mt-0.5 font-serif text-xl text-ink">The Anatomy of Recovery</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 group-hover:text-ink">
                  Explore <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-700">
            Platform Architecture
          </p>
          <h2 className="mt-2 font-serif text-3xl font-medium text-ink sm:text-4xl">
            Built for accountability, not guesswork
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Every step from report intake to physical return enforces strict data separation and
            authorized state transitions.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card
                key={pillar.title}
                className="flex flex-col gap-3 transition-colors hover:border-cinema-gold/45"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-cinema-gold/30 bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs tracking-widest text-ink-subtle">
                    {pillar.number}
                  </span>
                </div>
                <h3 className="mt-1 font-serif text-2xl font-medium text-ink">{pillar.title}</h3>
                <p className="text-sm leading-relaxed text-ink-muted">{pillar.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="border-t border-border bg-surface-elevated/60">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-cinema-gold/30 bg-surface-elevated p-8 sm:flex-row sm:items-center">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-700">
                Scroll-Driven Narrative
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium text-ink">
                The Anatomy of Recovery
              </h2>
              <p className="mt-2 text-sm text-ink-muted">
                Step inside RECLAIM’s 9-scene visual breakdown showing how item attributes are
                isolated, private ownership markers are shielded, and secure handovers close.
              </p>
              <ul className="mt-4 flex flex-wrap gap-5 text-xs font-medium text-ink-muted">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  Zero plaintext secrets
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  Atomic claim reservation
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  Auditable history
                </li>
              </ul>
            </div>
            <Link to="/about">
              <Button variant="primary">Experience Visual Story</Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
