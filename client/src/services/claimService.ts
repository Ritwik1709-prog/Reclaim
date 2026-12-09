import { apiRequest } from '../lib/apiClient';
import type { ClaimRecord } from '../types/api';

export const claimService = {
  async submit(payload: {
    foundReportId: string;
    lostReportId?: string;
    matchId?: string;
    answers: Array<{ promptId: string; answer: string }>;
    supportingEvidence: string;
    privateAttachment?: { fileId: string; mimeType: string; sizeBytes: number };
  }) {
    return apiRequest<{ claim: ClaimRecord }>('/claims', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async listMine() {
    return apiRequest<{ items: ClaimRecord[] }>('/claims/mine');
  },
  async listIncoming() {
    return apiRequest<{ items: ClaimRecord[] }>('/claims/incoming');
  },
  async getById(id: string) {
    return apiRequest<{ claim: ClaimRecord }>(`/claims/${id}`);
  },
  async cancel(id: string) {
    return apiRequest<{ claim: ClaimRecord }>(`/claims/${id}/cancel`, { method: 'POST' });
  },
  async review(
    id: string,
    payload: {
      decision: 'under_review' | 'approved' | 'rejected' | 'disputed';
      reviewNote?: string;
      disputeReason?: string;
      handoverInstructions?: string;
      collectionPoint?: string;
    }
  ) {
    return apiRequest<{ claim: ClaimRecord; recoveryId?: string }>(`/claims/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
};
