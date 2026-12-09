import { ArrowRight, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PublicLayout } from '../layouts/PublicLayout';

const STORYBOARD_STAGES = [
  {
    step: '01',
    title: 'Everyday Campus Carry',
    summary:
      'Personal belongings travel between lecture halls, libraries, and transit hubs—making accurate intake metadata critical when something goes missing.'
  },
  {
    step: '02',
    title: 'Attribute Extraction & Isolation',
    summary:
      'RECLAIM separates public descriptors (category, colour, zone, brand) from confidential ownership markers (serial fragments, stickers, internal contents).'
  },
  {
    step: '03',
    title: 'Deterministic Weighted Matching',
    summary:
      'Active lost and found reports are scored across six weighted dimensions with contradiction checks and explicit evidence-coverage reporting.'
  },
  {
    step: '04',
    title: 'Confidential Ownership Verification',
    summary:
      'Before a claim is approved, claimants must answer private verification prompts checked via keyed HMAC comparisons without leaking expected answers.'
  },
  {
    step: '05',
    title: 'Authorized Lock & Handover',
    summary:
      'Claim approval atomically reserves the found item and issues a single-use expiring confirmation code to finalize physical return and audit history.'
  }
];

/**
 * Modular informational fallback for /about ("The Anatomy of Recovery").
 * Reserved for future 4K UHD frame-sequence & GSAP ScrollTrigger integration
 * without coupling cinematic assets to functional application routes.
 */
export default function AboutCinematicFallbackPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <header className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">
            Information Architecture
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            The Anatomy of Recovery
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">
            An inside look at how RECLAIM bridges independent lost and found submissions through
            explainable similarity scoring, cryptographic verification, and controlled handover.
          </p>
        </header>

        <Alert tone="info" title="Cinematic Sequence Slot Reserved" className="mt-8">
          This route uses a lightweight informational architecture while the dedicated 4K UHD
          reversible scroll-controlled visual sequence is prepared separately.
        </Alert>

        <div className="mt-10 space-y-4">
          {STORYBOARD_STAGES.map((stage) => (
            <Card key={stage.step} className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <span className="font-mono text-sm font-bold text-brand-700">{stage.step}</span>
              <div>
                <h2 className="text-base font-semibold text-ink">{stage.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{stage.summary}</p>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <Card>
            <Sparkles className="h-5 w-5 text-brand-700" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-ink">No Black-Box AI</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Every match score breaks down exact points per attribute so users understand why two
              reports were paired.
            </p>
          </Card>
          <Card>
            <Lock className="h-5 w-5 text-accent-600" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-ink">Zero-Leak Evidence</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Private verification notes and answers stay isolated in a separate collection and are
              never sent in public APIs.
            </p>
          </Card>
          <Card>
            <ShieldCheck className="h-5 w-5 text-brand-700" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-ink">Concurrence-Safe</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Atomic database transitions prevent multiple claimants from reserving or recovering the
              same found item.
            </p>
          </Card>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/explore">
            <Button variant="primary">
              Explore Active Reports
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link to="/register">
            <Button variant="outline">Create Campus Account</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
