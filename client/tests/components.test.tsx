import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { Route, Routes, MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../src/app/AuthContext';
import { ImageUploader } from '../src/components/ImageUploader';
import { ReportCard } from '../src/components/ReportCard';
import { EmptyState } from '../src/components/ui/Card';
import AdminDashboardPage from '../src/pages/AdminDashboardPage';
import ClaimSubmitPage from '../src/pages/ClaimSubmitPage';
import IncomingClaimsPage from '../src/pages/IncomingClaimsPage';
import LandingPage from '../src/pages/LandingPage';
import LoginPage from '../src/pages/LoginPage';
import MatchDetailPage from '../src/pages/MatchDetailPage';
import ProfilePage from '../src/pages/ProfilePage';
import RecoveryPage from '../src/pages/RecoveryPage';
import RegisterPage from '../src/pages/RegisterPage';
import ReportDetailPage from '../src/pages/ReportDetailPage';
import ReportFormPage from '../src/pages/ReportFormPage';
import { adminService } from '../src/services/adminService';
import { authService } from '../src/services/authService';
import { claimService } from '../src/services/claimService';
import { matchService } from '../src/services/matchService';
import { notificationService } from '../src/services/notificationService';
import { recoveryService } from '../src/services/recoveryService';
import { reportService } from '../src/services/reportService';

function TestWrapper({
  children,
  initialEntries = ['/']
}: {
  children: ReactNode;
  initialEntries?: string[];
}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RECLAIM React Component Tests', () => {
  it('renders ReportCard with public metadata and navigation link', () => {
    render(
      <MemoryRouter>
        <ReportCard
          report={{
            id: 'r1',
            reporterId: 'u1',
            type: 'lost',
            category: 'electronics',
            title: 'Sony WH-1000XM5 Headphones',
            description: 'Black wireless headphones lost in library.',
            primaryColor: 'black',
            locationZone: 'Main Library',
            locationDetail: 'Floor 2',
            incidentDate: '2026-10-10T10:00:00Z',
            categoryAttributes: {},
            status: 'active',
            flaggedForReview: false,
            createdAt: '2026-10-10T10:00:00Z',
            updatedAt: '2026-10-10T10:00:00Z'
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Sony WH-1000XM5 Headphones')).toBeInTheDocument();
    expect(screen.getByText('Main Library')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view details/i })).toHaveAttribute(
      'href',
      '/reports/r1'
    );
  });

  it('validates LoginPage inputs and supports @atria.edu email or Guard ID login', async () => {
    vi.spyOn(authService, 'me').mockRejectedValue(new Error('Unauthorized'));
    const loginSpy = vi
      .spyOn(authService, 'login')
      .mockRejectedValue(new Error('Invalid credentials or password'));

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/official college email or guard id is required/i)).toBeInTheDocument();

    const identifierInput = screen.getByLabelText(/official college email or guard id/i);
    await user.type(identifierInput, 'alice@gmail.com');
    await user.type(screen.getByLabelText(/^password/i), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/ending with @atria\.edu/i)).toBeInTheDocument();

    await user.clear(identifierInput);
    await user.type(identifierInput, 'alice@atria.edu');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Invalid credentials or password')).toBeInTheDocument();
    expect(loginSpy).toHaveBeenCalledWith({
      identifier: 'alice@atria.edu',
      password: 'WrongPass1'
    });

    await user.clear(identifierInput);
    await user.type(identifierInput, 'GRD-101');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(loginSpy).toHaveBeenCalledWith({
      identifier: 'GRD-101',
      password: 'WrongPass1'
    });
  });

  it('supports Reset Password via email OTP -> verified New Password & Confirm Password modal with eye toggles on LoginPage', async () => {
    vi.spyOn(authService, 'me').mockRejectedValue(new Error('Unauthorized'));
    const forgotSpy = vi.spyOn(authService, 'forgotPassword').mockResolvedValue({
      message:
        'If an active account exists for this email, a 6-digit OTP has been sent to your mailbox.',
      expiresInMinutes: 10
    });
    const verifyOtpSpy = vi
      .spyOn(authService, 'verifyResetOtp')
      .mockResolvedValue({ resetToken: 'reset-tok-1234567890' });
    const resetSpy = vi.spyOn(authService, 'resetPassword').mockResolvedValue({ reset: true });

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    );

    await user.click(screen.getByRole('button', { name: /reset password\?/i }));
    const dialog = screen.getByRole('dialog', { name: /reset your password/i });
    expect(dialog).toBeInTheDocument();

    const resetEmailInput = screen.getAllByLabelText(/student official college email/i).at(-1)!;
    await user.type(resetEmailInput, 'alice@atria.edu');
    await user.click(screen.getByRole('button', { name: /send otp to email/i }));

    expect(forgotSpy).toHaveBeenCalledWith('alice@atria.edu');
    expect(await screen.findByLabelText(/email otp/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email otp/i), '482910');
    await user.click(screen.getByRole('button', { name: /verify otp/i }));

    expect(verifyOtpSpy).toHaveBeenCalledWith({ email: 'alice@atria.edu', otp: '482910' });

    const newPwdInput = await screen.findByLabelText(/^new password/i);
    const confirmPwdInput = screen.getByLabelText(/^confirm password/i);
    expect(newPwdInput).toHaveAttribute('type', 'password');
    expect(confirmPwdInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show new password/i }));
    expect(newPwdInput).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: /hide new password/i }));
    expect(newPwdInput).toHaveAttribute('type', 'password');

    await user.type(newPwdInput, 'NewPass!123');
    await user.type(confirmPwdInput, 'Mismatch!123');
    await user.click(screen.getByRole('button', { name: /^reset password$/i }));
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();

    await user.clear(confirmPwdInput);
    await user.type(confirmPwdInput, 'NewPass!123');
    await user.click(screen.getByRole('button', { name: /^reset password$/i }));

    expect(resetSpy).toHaveBeenCalledWith({
      email: 'alice@atria.edu',
      resetToken: 'reset-tok-1234567890',
      newPassword: 'NewPass!123'
    });
    expect(
      await screen.findByText(/your password has been reset\. please sign in/i)
    ).toBeInTheDocument();
  });

  it('displays explainable matching score breakdown in MatchDetailPage', async () => {
    vi.spyOn(notificationService, 'list').mockResolvedValue({
      items: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 1, total: 0, totalPages: 1 }
    });
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'u1',
        fullName: 'Alice',
        email: 'alice@campus.edu',
        role: 'user',
        affiliation: 'student',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });

    vi.spyOn(matchService, 'getById').mockResolvedValue({
      match: {
        id: 'm1',
        score: 88,
        evidenceCoverage: 100,
        label: 'strong',
        reasons: ['Same item category: electronics', 'Matching brand and model: Sony WH-1000XM5'],
        warnings: [],
        contradictionFlags: [],
        algorithmVersion: '1.0.0',
        evaluatedAt: '2026-10-10T12:00:00Z',
        viewerSide: 'lost_owner',
        breakdown: [
          {
            dimension: 'category',
            weight: 0.2,
            rawSimilarity: 1,
            weightedPoints: 20,
            status: 'matched',
            detail: 'Same item category (electronics)'
          }
        ],
        lostReport: {
          id: 'r1',
          reporterId: 'u1',
          type: 'lost',
          category: 'electronics',
          title: 'Lost Sony Headphones',
          description: 'Black Sony headphones',
          primaryColor: 'black',
          locationZone: 'Main Library',
          locationDetail: 'Floor 2',
          incidentDate: '2026-10-10T10:00:00Z',
          categoryAttributes: {},
          status: 'active',
          flaggedForReview: false,
          createdAt: '2026-10-10T10:00:00Z',
          updatedAt: '2026-10-10T10:00:00Z'
        },
        foundReport: {
          id: 'r2',
          reporterId: 'u2',
          type: 'found',
          category: 'electronics',
          title: 'Found Sony Headphones',
          description: 'Black Sony headphones found',
          primaryColor: 'black',
          locationZone: 'Main Library',
          locationDetail: 'Floor 2',
          incidentDate: '2026-10-10T12:00:00Z',
          categoryAttributes: {},
          status: 'active',
          flaggedForReview: false,
          createdAt: '2026-10-10T12:00:00Z',
          updatedAt: '2026-10-10T12:00:00Z'
        }
      }
    });

    render(
      <TestWrapper initialEntries={['/matches/m1']}>
        <Routes>
          <Route path="/matches/:id" element={<MatchDetailPage />} />
        </Routes>
      </TestWrapper>
    );

    expect(await screen.findByText(/88% · Strong Match/i)).toBeInTheDocument();
    expect(screen.getByText(/Evidence Coverage: 100%/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /proceed to ownership verification/i })
    ).toBeInTheDocument();
  });

  it('renders verification summary and approval actions in IncomingClaimsPage', async () => {
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'u2',
        fullName: 'Bob',
        email: 'bob@campus.edu',
        role: 'user',
        affiliation: 'student',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });

    vi.spyOn(claimService, 'listIncoming').mockResolvedValue({
      items: [
        {
          id: 'c1',
          foundReportId: 'r2',
          foundReportTitle: 'Black Sony Headphones',
          claimantId: 'u1',
          claimantName: 'Alice',
          finderId: 'u2',
          status: 'submitted',
          attemptNumber: 1,
          createdAt: '2026-10-10T13:00:00Z',
          updatedAt: '2026-10-10T13:00:00Z',
          automatedCheck: {
            totalPrompts: 1,
            matchedPrompts: 1,
            verificationRatio: 1,
            inconsistencyFlags: []
          },
          promptEvaluationSummary: [
            {
              promptId: 'p1',
              question: 'Sticker inside case?',
              matched: true,
              matchType: 'semantic',
              submittedAnswer: 'silver spacecraft sticker'
            }
          ],
          supportingEvidence: 'Green velcro tie on USB-C cable.'
        }
      ]
    });

    render(
      <TestWrapper>
        <IncomingClaimsPage />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Black Sony Headphones')).toBeInTheDocument();
    });
    expect(screen.getByText(/Confidential Prompts: 1\/1 matched/i)).toBeInTheDocument();
    expect(screen.getByText('Semantic Match')).toBeInTheDocument();
    expect(screen.getByText(/silver spacecraft sticker/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
  });

  it('renders EmptyState cleanly', () => {
    render(
      <EmptyState title="Nothing here" description="No items found." />
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('calls logoutAll, clears query cache, and redirects to /login from ProfilePage', async () => {
    vi.spyOn(notificationService, 'list').mockResolvedValue({
      items: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 1, total: 0, totalPages: 1 }
    });
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'u1',
        fullName: 'Alice Claimant',
        email: 'alice@campus.edu',
        role: 'user',
        affiliation: 'student',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });
    const logoutAllSpy = vi
      .spyOn(authService, 'logoutAll')
      .mockResolvedValue({ revokedCount: 2 });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const clearSpy = vi.spyOn(qc, 'clear');
    const user = userEvent.setup();

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/profile']}>
            <Routes>
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/login" element={<div>Signed Out Destination</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    expect(await screen.findByText(/security & sessions/i)).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /log out of all devices/i });
    await user.click(button);

    await waitFor(() => {
      expect(logoutAllSpy).toHaveBeenCalledTimes(1);
      expect(clearSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Signed Out Destination')).toBeInTheDocument();
  });

  it('allows admin to revoke user sessions with inline confirmation feedback', async () => {
    vi.spyOn(notificationService, 'list').mockResolvedValue({
      items: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 1, total: 0, totalPages: 1 }
    });
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'admin1',
        fullName: 'Campus Admin',
        email: 'admin@campus.edu',
        role: 'admin',
        affiliation: 'admin',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });
    vi.spyOn(adminService, 'overview').mockResolvedValue({
      metrics: {
        totalUsers: 2,
        suspendedUsers: 0,
        activeReports: 1,
        flaggedReports: 0,
        recoveredItems: 0,
        disputedClaims: 0,
        pendingClaims: 0
      }
    });
    vi.spyOn(adminService, 'users').mockResolvedValue({
      items: [
        {
          id: 'u-bob',
          fullName: 'Bob Finder',
          email: 'bob@campus.edu',
          role: 'user',
          affiliation: 'staff',
          status: 'active',
          createdAt: '2026-10-02T00:00:00Z'
        }
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 }
    });
    const revokeSpy = vi
      .spyOn(adminService, 'revokeUserSessions')
      .mockResolvedValue({ revokedCount: 3 });

    const user = userEvent.setup();
    render(
      <TestWrapper initialEntries={['/admin']}>
        <AdminDashboardPage />
      </TestWrapper>
    );

    const revokeBtn = await screen.findByRole('button', { name: /revoke sessions/i });
    await user.click(revokeBtn);

    expect(revokeSpy).toHaveBeenCalledWith('u-bob');
    expect(await screen.findByText(/revoked 3 active sessions for bob finder/i)).toBeInTheDocument();

    // Test System Integrity & Storage Health controls
    const integritySpy = vi.spyOn(adminService, 'getIntegrityAudit').mockResolvedValue({
      checkedAt: '2026-12-10T15:50:00Z',
      healthy: false,
      totalIssues: 2,
      findings: [
        {
          category: 'orphaned_upload_records',
          severity: 'warning',
          count: 2,
          ids: ['orphan-1.png', 'orphan-2.png'],
          remediationHint: 'Run orphan upload cleanup (>24h).'
        }
      ]
    });
    const cleanupSpy = vi
      .spyOn(adminService, 'cleanupOrphanedUploads')
      .mockResolvedValue({ scanned: 2, deleted: 2, failed: 0 });

    await user.click(screen.getByRole('button', { name: /run integrity audit/i }));
    expect(integritySpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('orphaned_upload_records')).toBeInTheDocument();
    expect(screen.getByText(/run orphan upload cleanup/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clean up orphaned uploads/i }));
    expect(cleanupSpy).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/orphan upload cleanup completed: scanned 2, deleted 2, failed 0/i)
    ).toBeInTheDocument();
  });

  it('loads authenticated private evidence previews and handles 403 fallback gracefully', async () => {
    vi.spyOn(notificationService, 'list').mockResolvedValue({
      items: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 1, total: 0, totalPages: 1 }
    });
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'u2',
        fullName: 'Bob Finder',
        email: 'bob@campus.edu',
        role: 'user',
        affiliation: 'staff',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });

    vi.spyOn(reportService, 'getDetail').mockResolvedValue({
      report: {
        id: 'r2',
        reporterId: 'u2',
        type: 'found',
        category: 'electronics',
        title: 'Found Sony Headphones',
        description: 'Black Sony headphones found in Main Library.',
        primaryColor: 'black',
        locationZone: 'Main Library',
        locationDetail: 'Floor 2',
        incidentDate: '2026-10-10T12:00:00Z',
        categoryAttributes: {},
        status: 'active',
        flaggedForReview: false,
        createdAt: '2026-10-10T12:00:00Z',
        updatedAt: '2026-10-10T12:00:00Z'
      },
      privateEvidence: {
        verificationPrompts: [{ promptId: 'p1', question: 'Sticker inside case?' }],
        privateImage: {
          fileId: 'priv-report-123.png',
          mimeType: 'image/png',
          sizeBytes: 2048
        }
      }
    });

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue('blob:http://localhost/private-preview-1')
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn()
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(new Blob(['png'], { type: 'image/png' }), {
        status: 200,
        headers: { 'Content-Type': 'image/png' }
      })
    );

    const user = userEvent.setup();
    render(
      <TestWrapper initialEntries={['/reports/r2']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetailPage />} />
        </Routes>
      </TestWrapper>
    );

    const viewBtn = await screen.findByRole('button', { name: /view private evidence/i });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/uploads/private/priv-report-123.png'),
      expect.objectContaining({ credentials: 'include' })
    );

    await user.click(viewBtn);
    expect(
      await screen.findByRole('dialog')
    ).toHaveTextContent(/owner & admin private verification photo/i);

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: originalCreateObjectURL
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: originalRevokeObjectURL
    });

    // Now test graceful 403 fallback in IncomingClaimsPage
    vi.spyOn(claimService, 'listIncoming').mockResolvedValue({
      items: [
        {
          id: 'c2',
          foundReportId: 'r2',
          foundReportTitle: 'Found Sony Headphones',
          claimantId: 'u1',
          claimantName: 'Alice',
          finderId: 'u2',
          status: 'submitted',
          attemptNumber: 1,
          createdAt: '2026-10-10T13:00:00Z',
          updatedAt: '2026-10-10T13:00:00Z',
          supportingEvidence: 'Receipt photo attached.',
          privateAttachment: {
            fileId: 'priv-claim-denied.png',
            mimeType: 'image/png',
            sizeBytes: 1024
          }
        }
      ]
    });

    fetchSpy.mockResolvedValueOnce(new Response(null, { status: 403 }));

    render(
      <TestWrapper initialEntries={['/claims/incoming']}>
        <IncomingClaimsPage />
      </TestWrapper>
    );

    expect(
      await screen.findByText(/you do not have permission to view this private evidence image/i)
    ).toBeInTheDocument();
  });

  it('renders Take Photo trigger when enableCamera is set and handles camera permission denial gracefully', async () => {
    const originalMediaDevices = navigator.mediaDevices;
    const deniedErr = new DOMException('Permission denied', 'NotAllowedError');
    const getUserMediaSpy = vi.fn().mockRejectedValueOnce(deniedErr);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaSpy }
    });

    const user = userEvent.setup();
    const { container, rerender } = render(
      <ImageUploader
        label="Item Photograph"
        enableCamera={true}
        required={true}
        onChange={() => {}}
      />
    );

    const takePhotoBtn = screen.getByRole('button', { name: /take photo/i });
    expect(takePhotoBtn).toBeInTheDocument();
    expect(screen.getByText(/upload from device/i)).toBeInTheDocument();

    await user.click(takePhotoBtn);

    expect(getUserMediaSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/camera permission was denied/i)).toBeInTheDocument();
    const fallbackInput = container.querySelector('input[type="file"]');
    expect(fallbackInput).toHaveAttribute('capture', 'environment');

    // Also test active stream cleanup on Cancel
    const stopSpy = vi.fn();
    getUserMediaSpy.mockResolvedValueOnce({
      getTracks: () => [{ stop: stopSpy }]
    });
    rerender(
      <ImageUploader
        key="reset"
        label="Item Photograph"
        enableCamera={true}
        required={true}
        onChange={() => {}}
      />
    );
    await user.click(screen.getByRole('button', { name: /take photo/i }));
    const cancelBtn = await screen.findByRole('button', { name: /cancel/i });
    await user.click(cancelBtn);
    expect(stopSpy).toHaveBeenCalledTimes(1);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices
    });
  });

  it('requires a photo when submitting a new found report in ReportFormPage', async () => {
    vi.spyOn(notificationService, 'list').mockResolvedValue({
      items: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 1, total: 0, totalPages: 1 }
    });
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'u2',
        fullName: 'Bob Finder',
        email: 'bob@campus.edu',
        role: 'user',
        affiliation: 'staff',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });
    const createSpy = vi.spyOn(reportService, 'create');

    const user = userEvent.setup();
    render(
      <TestWrapper initialEntries={['/reports/found/new']}>
        <ReportFormPage mode="found" />
      </TestWrapper>
    );

    expect(
      await screen.findByText(/item photograph \(required — click a photo of the found item\)/i)
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/item title/i), 'Black Leather Wallet');
    await user.type(
      screen.getByLabelText(/public description/i),
      'Found a black leather bifold wallet on the second floor reading table.'
    );
    await user.type(screen.getByLabelText(/primary colour/i), 'Black');
    await user.type(screen.getByLabelText(/specific spot/i), 'Level 2 Table 4');
    await user.type(
      screen.getByLabelText(/question shown to claimant/i),
      'What emblem is inside the wallet?'
    );
    await user.type(screen.getByLabelText(/expected answer/i), 'Owl');

    await user.click(screen.getByRole('button', { name: /submit report/i }));

    expect(
      (await screen.findAllByText(/found item reports must include a photograph of the item/i))
        .length
    ).toBeGreaterThanOrEqual(1);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('locks RegisterPage fields until @atria.edu email OTP is verified and validates passwords + phone', async () => {
    vi.spyOn(authService, 'me').mockRejectedValue(new Error('Unauthorized'));
    const sendOtpSpy = vi.spyOn(authService, 'sendRegisterOtp').mockResolvedValue({
      message: 'A 6-digit verification OTP has been sent to alice@atria.edu.',
      expiresInMinutes: 10
    });
    const verifyOtpSpy = vi
      .spyOn(authService, 'verifyRegisterOtp')
      .mockResolvedValue({ emailVerificationToken: 'reg-verify-tok-1234567890' });
    const regSpy = vi.spyOn(authService, 'register').mockResolvedValue({
      user: {
        id: 'u1',
        fullName: 'Alice Owner',
        email: 'alice@atria.edu',
        role: 'user',
        affiliation: 'student',
        phoneNumber: '+919876543210',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });

    const user = userEvent.setup();
    render(
      <TestWrapper initialEntries={['/register']}>
        <RegisterPage />
      </TestWrapper>
    );

    const phoneInput = screen.getByLabelText(/phone \/ whatsapp number/i);
    const newPasswordInput = screen.getByLabelText(/^new password/i);
    const confirmPasswordInput = screen.getByLabelText(/^confirm password/i);
    const submitBtn = screen.getByRole('button', { name: /create account/i });

    // Remaining fields stay locked until email OTP verification succeeds
    expect(phoneInput).toBeDisabled();
    expect(newPasswordInput).toBeDisabled();
    expect(confirmPasswordInput).toBeDisabled();
    expect(submitBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/full name/i), 'Alice Owner');
    await user.type(screen.getByLabelText(/student official college email/i), 'alice@gmail.com');
    await user.click(screen.getByRole('button', { name: /send otp/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/ending with @atria\.edu/i);
    expect(sendOtpSpy).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/student official college email/i));
    await user.type(screen.getByLabelText(/student official college email/i), 'alice@atria.edu');
    await user.click(screen.getByRole('button', { name: /send otp/i }));
    expect(sendOtpSpy).toHaveBeenCalledWith({
      email: 'alice@atria.edu',
      fullName: 'Alice Owner'
    });

    const otpInput = await screen.findByLabelText(/email verification otp/i);
    await user.type(otpInput, '482910');
    await user.click(screen.getByRole('button', { name: /verify otp/i }));
    expect(verifyOtpSpy).toHaveBeenCalledWith({ email: 'alice@atria.edu', otp: '482910' });

    // Remaining fields unlock after OTP verification
    expect(await screen.findByText(/official college email verified/i)).toBeInTheDocument();
    expect(phoneInput).toBeEnabled();
    expect(newPasswordInput).toBeEnabled();
    expect(confirmPasswordInput).toBeEnabled();

    expect(newPasswordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show new password/i }));
    expect(newPasswordInput).toHaveAttribute('type', 'text');

    await user.type(phoneInput, '+919876543210');
    await user.type(newPasswordInput, 'Password123');
    await user.type(confirmPasswordInput, 'Different123');
    await user.click(submitBtn);

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(regSpy).not.toHaveBeenCalled();

    await user.clear(confirmPasswordInput);
    await user.type(confirmPasswordInput, 'Password123');
    await user.click(submitBtn);

    expect(regSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Alice Owner',
        email: 'alice@atria.edu',
        emailVerificationToken: 'reg-verify-tok-1234567890',
        affiliation: 'student',
        phoneNumber: '+919876543210'
      })
    );
  });

  it('replaces official college email & campus ID with Guard ID for Campus Security on RegisterPage', async () => {
    vi.spyOn(authService, 'me').mockRejectedValue(new Error('Unauthorized'));
    const regSpy = vi.spyOn(authService, 'register').mockResolvedValue({
      user: {
        id: 'u-guard',
        fullName: 'Ramesh Security',
        guardId: 'GRD-204',
        role: 'user',
        affiliation: 'security',
        phoneNumber: '+919876543299',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });

    const user = userEvent.setup();
    render(
      <TestWrapper initialEntries={['/register']}>
        <RegisterPage />
      </TestWrapper>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Ramesh Security');
    await user.selectOptions(screen.getByLabelText(/campus affiliation/i), 'security');

    expect(screen.queryByLabelText(/student official college email/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/campus id/i)).not.toBeInTheDocument();

    const guardIdInput = screen.getByLabelText(/guard id/i);
    const phoneInput = screen.getByLabelText(/phone \/ whatsapp number/i);
    expect(guardIdInput).toBeInTheDocument();
    expect(phoneInput).toBeEnabled();

    await user.type(guardIdInput, 'grd-204');
    await user.type(phoneInput, '+919876543299');
    await user.type(screen.getByLabelText(/^new password/i), 'GuardPass123');
    await user.type(screen.getByLabelText(/^confirm password/i), 'GuardPass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(regSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Ramesh Security',
        guardId: 'GRD-204',
        affiliation: 'security',
        phoneNumber: '+919876543299'
      })
    );
  });

  it('displays Coordinate Meetup contact details and WhatsApp link on RecoveryPage', async () => {
    vi.spyOn(notificationService, 'list').mockResolvedValue({
      items: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 1, total: 0, totalPages: 1 }
    });
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'u1',
        fullName: 'Alice Owner',
        email: 'alice@campus.edu',
        role: 'user',
        affiliation: 'student',
        phoneNumber: '+919876543210',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });
    vi.spyOn(recoveryService, 'list').mockResolvedValue({
      items: [
        {
          id: 'rec1',
          claimId: 'c1',
          foundReportId: 'r1',
          foundReportTitle: 'Sony WH-1000XM5 Headphones',
          claimantId: 'u1',
          claimantName: 'Alice Owner',
          finderId: 'u2',
          finderName: 'Bob Finder',
          status: 'pending',
          handoverInstructions: 'Meet at Main Library Security Desk.',
          collectionPoint: 'Main Library Security Desk',
          codeExpiresAt: '2026-12-31T10:00:00Z',
          failedAttempts: 0,
          maxAttempts: 5,
          createdAt: '2026-12-10T10:00:00Z',
          viewerRole: 'claimant',
          confirmationCode: 'ABCD-2345',
          counterpartName: 'Bob Finder',
          counterpartPhone: '+919876543211',
          whatsappUrl: 'https://wa.me/919876543211?text=Hi'
        }
      ]
    });

    render(
      <TestWrapper initialEntries={['/recovery']}>
        <RecoveryPage />
      </TestWrapper>
    );

    expect(await screen.findByText(/coordinate meetup/i)).toBeInTheDocument();
    expect(screen.getByText(/finder: bob finder/i)).toBeInTheDocument();
    expect(screen.getByText('+919876543211')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /copy code/i })).toBeInTheDocument();
    const waLink = screen.getByRole('link', { name: /chat on whatsapp/i });
    expect(waLink).toHaveAttribute('href', 'https://wa.me/919876543211?text=Hi');
    expect(waLink.getAttribute('href')).not.toContain('ABCD-2345');
    expect(waLink).toHaveAttribute('target', '_blank');
    expect(waLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('redirects directly to /recovery on auto-approved ClaimSubmitPage and formats 10-digit WhatsApp links on RecoveryPage', async () => {
    vi.spyOn(notificationService, 'list').mockResolvedValue({
      items: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 1, total: 0, totalPages: 1 }
    });
    vi.spyOn(authService, 'me').mockResolvedValue({
      user: {
        id: 'u1',
        fullName: 'Alice Owner',
        email: 'alice@atria.edu',
        role: 'user',
        affiliation: 'student',
        phoneNumber: '+919876543210',
        status: 'active',
        createdAt: '2026-10-01T00:00:00Z'
      }
    });
    vi.spyOn(reportService, 'getDetail').mockResolvedValue({
      report: {
        id: 'r-found-1',
        reporterId: 'u2',
        reporterName: 'Bob Finder',
        type: 'found',
        category: 'electronics',
        title: 'Sony Headphones',
        description: 'Black over-ear headphones found near library.',
        primaryColor: 'black',
        locationZone: 'Main Library',
        locationDetail: 'Desk 4',
        incidentDate: '2026-12-01T10:00:00Z',
        categoryAttributes: {},
        status: 'active',
        flaggedForReview: false,
        verificationPromptsPublic: [
          { promptId: 'p1', question: 'What sticker is inside?' }
        ],
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z'
      }
    });
    vi.spyOn(claimService, 'submit').mockResolvedValue({
      claim: {
        id: 'c-auto-1',
        foundReportId: 'r-found-1',
        claimantId: 'u1',
        finderId: 'u2',
        status: 'approved',
        attemptNumber: 1,
        createdAt: '2026-12-01T11:00:00Z',
        updatedAt: '2026-12-01T11:00:00Z'
      }
    });
    vi.spyOn(recoveryService, 'list').mockResolvedValue({
      items: [
        {
          id: 'rec-ten',
          claimId: 'c-auto-1',
          foundReportId: 'r-found-1',
          foundReportTitle: 'Sony Headphones',
          claimantId: 'u1',
          finderId: 'u2',
          status: 'pending',
          handoverInstructions: 'Coordinate via WhatsApp.',
          collectionPoint: 'Campus Security Desk',
          codeExpiresAt: '2026-12-31T10:00:00Z',
          failedAttempts: 0,
          maxAttempts: 5,
          createdAt: '2026-12-01T11:00:00Z',
          viewerRole: 'claimant',
          confirmationCode: 'WXYZ-9876',
          counterpartName: 'Bob Finder',
          counterpartPhone: '9876543211'
        }
      ]
    });

    const user = userEvent.setup();
    render(
      <TestWrapper initialEntries={['/claims/new/r-found-1']}>
        <Routes>
          <Route path="/claims/new/:foundReportId" element={<ClaimSubmitPage />} />
          <Route path="/recovery" element={<RecoveryPage />} />
        </Routes>
      </TestWrapper>
    );

    await user.type(await screen.findByLabelText(/question 1/i), 'Spacecraft');
    await user.type(
      screen.getByLabelText(/describe unique proof of ownership/i),
      'Has a silver spacecraft sticker inside the case.'
    );
    await user.click(screen.getByRole('button', { name: /submit claim for review/i }));

    expect(await screen.findByTestId('recovery-confirmation-code')).toHaveTextContent('WXYZ-9876');
    const waLink = screen.getByRole('link', { name: /chat on whatsapp/i });
    const href = waLink.getAttribute('href') || '';
    expect(href.startsWith('https://wa.me/919876543211?text=')).toBe(true);
    expect(href).not.toContain('WXYZ-9876');
  });

  it('renders Groww-inspired LandingPage hero and accessible recovery feature switcher', async () => {
    vi.spyOn(authService, 'me').mockRejectedValue(new Error('Unauthorized'));

    const user = userEvent.setup();
    render(
      <TestWrapper initialEntries={['/']}>
        <LandingPage />
      </TestWrapper>
    );

    expect(
      screen.getByRole('heading', { name: /reclaim what.s yours/i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /get started/i })[0]).toHaveAttribute(
      'href',
      '/register'
    );
    expect(screen.queryByPlaceholderText(/search RECLAIM/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');

    await user.click(screen.getByRole('button', { name: /verify ownership with smart semantic q&a/i }));
    expect(screen.getByText(/server-side confidential challenge check/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /coordinate handovers via whatsapp/i }));
    expect(screen.getByText(/authorized recovery & meetup dispatch/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open recovery desk/i })).toHaveAttribute('href', '/recovery');
    expect(screen.getByRole('link', { name: /explore active items/i })).toHaveAttribute('href', '/explore');
    expect(screen.getByRole('link', { name: /see how claims work/i })).toHaveAttribute('href', '/claims');

    // Interactive Hover-Morph Recent Reports Phone + Interactive Recovery Stage Tabs
    expect(screen.getByText(/campus's #1 recovery platform/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /sony wh-1000xm5 headphones/i }));
    expect(screen.getByRole('link', { name: /verify ownership/i })).toHaveAttribute('href', '/explore');

    await user.click(screen.getByRole('tab', { name: 'Returned' }));
    expect(screen.getByText(/handover code confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/100% recovered/i)).toBeInTheDocument();

    // Phase 3 sections: Parallax Community Wall, Logo Glow Finale, Ecosystem & Advisory Ticker
    expect(screen.getByText(/trusted by/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /no friction, no guesswork\. just reclaim\./i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /more from the reclaim platform/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /how it works/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse campus feed/i })).toHaveAttribute(
      'href',
      '/explore'
    );
    expect(screen.getAllByText(/campus recovery advisory/i).length).toBeGreaterThanOrEqual(1);
  });
});
