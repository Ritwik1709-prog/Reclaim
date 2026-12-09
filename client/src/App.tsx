import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './app/AuthContext';
import { ErrorBoundary } from './app/ErrorBoundary';
import { ProtectedRoute } from './app/ProtectedRoute';
import { Skeleton } from './components/ui/Card';
import { NotFoundPage, UnauthorizedPage } from './pages/SystemPages';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const AnatomyOfRecoveryPage = lazy(() => import('./pages/AnatomyOfRecoveryPage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const ReportDetailPage = lazy(() => import('./pages/ReportDetailPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ReportFormPage = lazy(() => import('./pages/ReportFormPage'));
const MyReportsPage = lazy(() => import('./pages/MyReportsPage'));
const MatchesPage = lazy(() => import('./pages/MatchesPage'));
const MatchDetailPage = lazy(() => import('./pages/MatchDetailPage'));
const ClaimSubmitPage = lazy(() => import('./pages/ClaimSubmitPage'));
const MyClaimsPage = lazy(() => import('./pages/MyClaimsPage'));
const IncomingClaimsPage = lazy(() => import('./pages/IncomingClaimsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const RecoveryPage = lazy(() => import('./pages/RecoveryPage'));
const RecoveryHistoryPage = lazy(() => import('./pages/RecoveryHistoryPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AdminModerationPage = lazy(() => import('./pages/AdminModerationPage'));
const AdminDisputesPage = lazy(() => import('./pages/AdminDisputesPage'));
const AdminAuditPage = lazy(() => import('./pages/AdminAuditPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-8">
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/about" element={<AnatomyOfRecoveryPage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/reports/:id" element={<ReportDetailPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Authenticated Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports/lost/new"
                  element={
                    <ProtectedRoute>
                      <ReportFormPage mode="lost" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports/found/new"
                  element={
                    <ProtectedRoute>
                      <ReportFormPage mode="found" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports/:id/edit"
                  element={
                    <ProtectedRoute>
                      <ReportFormPage mode="edit" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-reports"
                  element={
                    <ProtectedRoute>
                      <MyReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/matches"
                  element={
                    <ProtectedRoute>
                      <MatchesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/matches/:id"
                  element={
                    <ProtectedRoute>
                      <MatchDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/claims/new/:foundReportId"
                  element={
                    <ProtectedRoute>
                      <ClaimSubmitPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/claims"
                  element={
                    <ProtectedRoute>
                      <MyClaimsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/claims/incoming"
                  element={
                    <ProtectedRoute>
                      <IncomingClaimsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/recovery"
                  element={
                    <ProtectedRoute>
                      <RecoveryPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/recovery/history"
                  element={
                    <ProtectedRoute>
                      <RecoveryHistoryPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Administration Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/moderation"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminModerationPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/disputes"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminDisputesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/audit"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminAuditPage />
                    </ProtectedRoute>
                  }
                />

                {/* System Routes */}
                <Route path="/unauthorized" element={<UnauthorizedPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
