import { AlertTriangle, Lock, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { PublicLayout } from '../layouts/PublicLayout';

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
        <SearchX className="h-10 w-10 text-brand-700" aria-hidden="true" />
        <h1 className="mt-4 font-serif text-3xl font-medium text-ink">Page not found</h1>
        <p className="mt-2 text-sm text-ink-muted">
          The route you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex gap-3">
          <Link to="/">
            <Button variant="primary">Return Home</Button>
          </Link>
          <Link to="/explore">
            <Button variant="outline">Explore Reports</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function UnauthorizedPage() {
  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
        <Lock className="h-10 w-10 text-rose-400" aria-hidden="true" />
        <h1 className="mt-4 font-serif text-3xl font-medium text-ink">Access Restricted</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Your account does not have permission to view this page.
        </p>
        <div className="mt-6">
          <Link to="/dashboard">
            <Button variant="primary">Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function GenericErrorView({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center bg-surface px-4 py-24 text-center text-ink">
      <AlertTriangle className="h-10 w-10 text-brand-700" aria-hidden="true" />
      <h1 className="mt-4 font-serif text-3xl font-medium text-ink">Something went wrong</h1>
      <p className="mt-2 text-sm text-ink-muted">
        An unexpected error occurred while rendering this view.
      </p>
      <div className="mt-6 flex gap-3">
        {onRetry && (
          <Button variant="primary" onClick={onRetry}>
            Reload View
          </Button>
        )}
        <Link to="/">
          <Button variant="outline">Return Home</Button>
        </Link>
      </div>
    </div>
  );
}
