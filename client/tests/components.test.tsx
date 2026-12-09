import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { Route, Routes, MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../src/app/AuthContext';
import { ReportCard } from '../src/components/ReportCard';
import { EmptyState } from '../src/components/ui/Card';
import IncomingClaimsPage from '../src/pages/IncomingClaimsPage';
import LoginPage from '../src/pages/LoginPage';
import MatchDetailPage from '../src/pages/MatchDetailPage';
import { authService } from '../src/services/authService';
import { claimService } from '../src/services/claimService';
import { matchService } from '../src/services/matchService';
import { notificationService } from '../src/services/notificationService';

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

  it('validates LoginPage inputs and displays server error on failed auth', async () => {
    vi.spyOn(authService, 'me').mockRejectedValue(new Error('Unauthorized'));
    vi.spyOn(authService, 'login').mockRejectedValue(new Error('Invalid email or password'));

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/campus email/i), 'alice@campus.edu');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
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
            { promptId: 'p1', question: 'Sticker inside case?', matched: true }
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
    expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
  });

  it('renders EmptyState cleanly', () => {
    render(
      <EmptyState title="Nothing here" description="No items found." />
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
});
