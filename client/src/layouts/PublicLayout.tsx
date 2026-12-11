import { useQuery } from '@tanstack/react-query';
import { Bell, Compass, Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { notificationService } from '../services/notificationService';

function ReclaimBrandMark() {
  return (
    <img
      src="/campus-logo.png"
      alt=""
      aria-hidden="true"
      className="h-9 w-9 shrink-0 object-contain"
    />
  );
}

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
    `site-nav-link rounded-lg px-3 py-1.5 font-sans text-[14px] font-medium transition-colors duration-300 focus-ring ${
      isActive ? 'is-active' : ''
    }`;

  return (
    <header className="site-header sticky top-0 z-40 transition-colors duration-300">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-7">
          <Link to="/" className="flex items-center gap-2.5 rounded-md px-1 focus-ring">
            <ReclaimBrandMark />
            <span className="site-brand-wordmark font-display text-[20px] font-bold tracking-[-0.02em] transition-colors duration-300">
              RECLAIM
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 xl:flex">
            <NavLink to="/explore" className={navLinkClass}>
              Explore
            </NavLink>
            {user && (
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden flex-1 items-center justify-end gap-3 xl:flex">
          {user ? (
            <>
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="site-icon-btn relative rounded-lg p-2 transition-colors duration-300 focus-ring"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#00D09C] px-1 text-[10px] font-bold text-[#05291E]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to="/profile"
                className="site-user-pill max-w-32 truncate rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors duration-300 focus-ring"
              >
                {user.fullName}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="site-outline-btn inline-flex items-center justify-center rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-300 focus-ring"
              >
                Log out
              </button>
            </>
          ) : (
            <div className="site-cta-btn inline-flex items-center whitespace-nowrap rounded-lg px-3.5 py-2 font-sans text-[13.5px] font-semibold tracking-[-0.01em] transition-colors duration-300">
              <Link
                to="/login"
                className="rounded px-1.5 py-0.5 underline-offset-4 hover:underline focus-ring"
              >
                Login
              </Link>
              <span aria-hidden="true" className="opacity-60">
                /
              </span>
              <Link
                to="/register"
                className="rounded px-1.5 py-0.5 underline-offset-4 hover:underline focus-ring"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          className="site-icon-btn rounded-lg p-2 transition-colors duration-300 xl:hidden focus-ring"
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
          className="site-mobile-menu border-t px-4 py-4 transition-colors duration-300 xl:hidden"
        >
          <div className="flex flex-col space-y-1">
            <NavLink to="/explore" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Explore Items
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
                  <button
                    type="button"
                    className="site-outline-btn w-full rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-300 focus-ring"
                    onClick={() => void handleLogout()}
                  >
                    Log out
                  </button>
                </div>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link
                  to="/login"
                  className="site-outline-btn flex flex-1 items-center justify-center rounded-lg border px-3 py-2 text-xs font-medium"
                  onClick={() => setMobileOpen(false)}
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="site-cta-btn flex flex-1 items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold"
                  onClick={() => setMobileOpen(false)}
                >
                  Sign up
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
      <div
        data-theme="light"
        className="advisory-ticker overflow-hidden border-t border-border bg-[#F8FAFC] py-2.5 font-sans text-[12px] font-medium text-[#44475B]"
      >
        <div className="advisory-ticker-track flex w-max items-center gap-8 whitespace-nowrap">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 pr-8" aria-hidden={dup === 1}>
              <span className="font-semibold uppercase tracking-[0.04em] text-[#026D51]">
                CAMPUS RECOVERY ADVISORY
              </span>
              <span>•</span>
              <span>Never share serial numbers publicly</span>
              <span>•</span>
              <span>Always verify with your single-use handover code</span>
              <span>•</span>
              <span>High-value items held at Campus Security Desk</span>
              <span>•</span>
              <span>Confidential answers are encrypted with AES-256-GCM</span>
            </div>
          ))}
        </div>
      </div>
      <footer className="border-t border-border bg-[#F5F6F8] py-14 font-sans text-[12.5px] font-normal leading-[1.65] text-[#6B7280]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 pb-10 md:grid-cols-12">
            <div className="space-y-4 md:col-span-4">
              <div className="flex items-center gap-2.5">
                <ReclaimBrandMark />
                <span className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#12131A]">
                  RECLAIM
                </span>
              </div>
              <p className="max-w-xs text-[12.5px] leading-[1.65] text-[#6B7280]">
                Campus Security Desk, Student Center South Wing
                <br />
                Intelligent Lost &amp; Found Matching and Ownership Verification Platform
              </p>
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-brand-700">
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Everything lost deserves a way back.</span>
              </div>
            </div>

            <div className="space-y-3 md:col-span-2">
              <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.06em] text-[#12131A]">
                RECLAIM
              </p>
              <ul className="space-y-2 text-[12.5px] leading-[1.65] text-[#6B7280]">
                <li>
                  <Link to="/explore" className="hover:text-brand-700 focus-ring rounded">
                    Explore Items
                  </Link>
                </li>
                <li>
                  <Link to="/reports/lost/new" className="hover:text-brand-700 focus-ring rounded">
                    Report Lost Item
                  </Link>
                </li>
                <li>
                  <Link to="/reports/found/new" className="hover:text-brand-700 focus-ring rounded">
                    Report Found Item
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 md:col-span-3">
              <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.06em] text-[#12131A]">
                WORKFLOWS
              </p>
              <ul className="space-y-2 text-[12.5px] leading-[1.65] text-[#6B7280]">
                <li>
                  <Link to="/matches" className="hover:text-brand-700 focus-ring rounded">
                    Explainable Matching
                  </Link>
                </li>
                <li>
                  <Link to="/claims" className="hover:text-brand-700 focus-ring rounded">
                    Ownership Claims
                  </Link>
                </li>
                <li>
                  <Link to="/recovery" className="hover:text-brand-700 focus-ring rounded">
                    Recovery &amp; Handover
                  </Link>
                </li>
                <li>
                  <Link to="/recovery/history" className="hover:text-brand-700 focus-ring rounded">
                    Auditable Recovery History
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 md:col-span-3">
              <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.06em] text-[#12131A]">
                CAMPUS ZONES
              </p>
              <ul className="grid grid-cols-2 gap-2 text-[12.5px] leading-[1.65] text-[#6B7280]">
                {[
                  'Main Library',
                  'Student Center',
                  'Engineering Block',
                  'Science Building',
                  'Cafeteria & Dining Hall',
                  'Campus Security'
                ].map((zone) => (
                  <li key={zone}>
                    <Link
                      to={`/explore?q=${encodeURIComponent(zone)}`}
                      className="hover:text-brand-700 focus-ring rounded"
                    >
                      {zone}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-border pt-6 text-[12.5px] leading-[1.65] text-[#6B7280] sm:flex-row sm:items-center">
            <p>© 2026 RECLAIM Campus Platform. All rights reserved.</p>
            <p>Your belongings matter. Your private details stay private.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
