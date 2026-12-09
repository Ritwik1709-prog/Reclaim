import {
  ClipboardList,
  FilePlus2,
  FolderCheck,
  History,
  Inbox,
  LayoutDashboard,
  Shield,
  Sparkles,
  UserCircle
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { PublicLayout } from './PublicLayout';

export function AppLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  const sideLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-ring ${
      isActive
        ? 'border-cinema-gold/30 bg-brand-50 text-brand-700'
        : 'border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
    }`;

  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <aside aria-label="Workspace navigation" className="hidden w-60 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
              Workspace
            </p>
            <NavLink to="/dashboard" className={sideLinkClass}>
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </NavLink>
            <NavLink to="/reports/lost/new" className={sideLinkClass}>
              <FilePlus2 className="h-4 w-4" />
              Report Lost Item
            </NavLink>
            <NavLink to="/reports/found/new" className={sideLinkClass}>
              <FilePlus2 className="h-4 w-4" />
              Report Found Item
            </NavLink>
            <NavLink to="/my-reports" className={sideLinkClass}>
              <ClipboardList className="h-4 w-4" />
              My Reports
            </NavLink>
            <NavLink to="/matches" className={sideLinkClass}>
              <Sparkles className="h-4 w-4" />
              Potential Matches
            </NavLink>

            <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
              Verification &amp; Handover
            </p>
            <NavLink to="/claims" end className={sideLinkClass}>
              <FolderCheck className="h-4 w-4" />
              My Claims
            </NavLink>
            <NavLink to="/claims/incoming" className={sideLinkClass}>
              <Inbox className="h-4 w-4" />
              Incoming Claims
            </NavLink>
            <NavLink to="/recovery" end className={sideLinkClass}>
              <Shield className="h-4 w-4" />
              Active Handover
            </NavLink>
            <NavLink to="/recovery/history" className={sideLinkClass}>
              <History className="h-4 w-4" />
              Recovery History
            </NavLink>
            <NavLink to="/profile" className={sideLinkClass}>
              <UserCircle className="h-4 w-4" />
              Profile Settings
            </NavLink>

            {user?.role === 'admin' && (
              <>
                <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
                  Administration
                </p>
                <NavLink to="/admin" end className={sideLinkClass}>
                  <Shield className="h-4 w-4" />
                  Admin Overview
                </NavLink>
                <NavLink to="/admin/moderation" className={sideLinkClass}>
                  <ClipboardList className="h-4 w-4" />
                  Report Moderation
                </NavLink>
                <NavLink to="/admin/disputes" className={sideLinkClass}>
                  <Inbox className="h-4 w-4" />
                  Dispute Review
                </NavLink>
                <NavLink to="/admin/audit" className={sideLinkClass}>
                  <History className="h-4 w-4" />
                  Audit Logs
                </NavLink>
              </>
            )}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </PublicLayout>
  );
}
