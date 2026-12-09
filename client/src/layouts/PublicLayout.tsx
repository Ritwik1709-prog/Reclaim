import { useQuery } from '@tanstack/react-query';
import { Bell, Compass, Menu, ShieldCheck, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { Button } from '../components/ui/Button';
import { notificationService } from '../services/notificationService';

export function SiteHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: notifData } = useQuery({
    queryKey: ['notifications', 'unread-badge'],
    queryFn: () => notificationService.list(1, 1, true),
    enabled: Boolean(user),
    refetchInterval: 20_000
  });

  const unreadCount = notifData?.unreadCount ?? 0;

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    navigate('/');
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-ring ${
      isActive
        ? 'bg-brand-50 text-brand-700 border border-cinema-gold/25'
        : 'text-ink-muted hover:bg-surface-muted hover:text-ink border border-transparent'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/92 backdrop-blur-md">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-md px-1 focus-ring">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cinema-gold/40 bg-brand-50 text-brand-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-serif text-xl font-semibold tracking-wider text-ink">
              RECLAIM
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            <NavLink to="/explore" className={navLinkClass}>
              Explore Items
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              Anatomy of Recovery
            </NavLink>
            {user && (
              <>
                <NavLink to="/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
                <NavLink to="/matches" className={navLinkClass}>
                  Matches
                </NavLink>
                <NavLink to="/claims" className={navLinkClass}>
                  Claims
                </NavLink>
                <NavLink to="/recovery" className={navLinkClass}>
                  Recovery
                </NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" className={navLinkClass}>
                    Admin
                  </NavLink>
                )}
              </>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative rounded-lg p-2 text-ink-muted hover:bg-surface-muted hover:text-ink focus-ring"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-[#0B0B0A]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to="/profile"
                className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-ink hover:bg-surface-muted focus-ring"
              >
                {user.fullName}
              </Link>
              <Button variant="outline" size="sm" onClick={() => void handleLogout()}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Register
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-ink-muted hover:bg-surface-muted hover:text-ink md:hidden focus-ring"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-border bg-surface-elevated px-4 py-4 md:hidden"
        >
          <div className="flex flex-col space-y-1">
            <NavLink to="/explore" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Explore Items
            </NavLink>
            <NavLink to="/about" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Anatomy of Recovery
            </NavLink>
            {user ? (
              <>
                <NavLink
                  to="/dashboard"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Dashboard
                </NavLink>
                <NavLink
                  to="/reports/lost/new"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Report Lost Item
                </NavLink>
                <NavLink
                  to="/reports/found/new"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Report Found Item
                </NavLink>
                <NavLink
                  to="/my-reports"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  My Reports
                </NavLink>
                <NavLink
                  to="/matches"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Matches
                </NavLink>
                <NavLink to="/claims" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  My Claims
                </NavLink>
                <NavLink
                  to="/claims/incoming"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Incoming Claims
                </NavLink>
                <NavLink
                  to="/recovery"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Recovery &amp; Handover
                </NavLink>
                <NavLink
                  to="/notifications"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                </NavLink>
                <NavLink
                  to="/profile"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Profile
                </NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    Admin Console
                  </NavLink>
                )}
                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => void handleLogout()}
                  >
                    Log out
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" size="sm" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link to="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" size="sm" className="w-full">
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <SiteHeader />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-border bg-surface-elevated py-8 text-sm text-ink-muted">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-brand-700" aria-hidden="true" />
            <span className="font-serif text-base font-semibold tracking-wider text-ink">
              RECLAIM
            </span>
            <span>— Everything lost deserves a way back.</span>
          </div>
          <div className="flex flex-wrap gap-5 text-xs">
            <Link to="/explore" className="rounded text-ink-muted hover:text-brand-700 focus-ring">
              Explore Reports
            </Link>
            <Link to="/about" className="rounded text-ink-muted hover:text-brand-700 focus-ring">
              The Anatomy of Recovery
            </Link>
            <Link to="/login" className="rounded text-ink-muted hover:text-brand-700 focus-ring">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
