import { apiRequest } from '../lib/apiClient';
import type {
  ItemCategory,
  PaginatedResponse,
  PrivateEvidenceOwnerView,
  Report,
  ReportStatus,
  ReportType
} from '../types/api';

export interface CreateReportPayload {
  type: ReportType;
  category: ItemCategory;
  title: string;
  description: string;
  primaryColor: string;
  secondaryColor?: string;
  brand?: string;
  modelName?: string;
  locationZone: string;
  locationDetail: string;
  incidentDate: string;
  custodyLocation?: string;
  categoryAttributes?: Record<string, string>;
  publicImage?: { fileId: string; url?: string; mimeType: string; sizeBytes: number };
  confidentialNotes?: string;
  verificationPrompts?: Array<{ question: string; answer: string }>;
  privateImage?: { fileId: string; mimeType: string; sizeBytes: number };
}

export const reportService = {
  async listPublic(params: {
    type?: ReportType;
    category?: ItemCategory;
    locationZone?: string;
    status?: ReportStatus;
    q?: string;
    page?: number;
    limit?: number;
  }) {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') search.set(key, String(value));
    });
    return apiRequest<PaginatedResponse<Report>>(`/reports?${search.toString()}`);
  },
  async listMine(page = 1, limit = 20) {
    return apiRequest<PaginatedResponse<Report>>(`/reports/mine?page=${page}&limit=${limit}`);
  },
  async getDetail(id: string) {
    return apiRequest<{ report: Report; privateEvidence?: PrivateEvidenceOwnerView }>(
      `/reports/${id}`
    );
  },
  async create(payload: CreateReportPayload) {
    return apiRequest<{ report: Report; matchesGenerated: number }>('/reports', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async update(id: string, payload: Partial<CreateReportPayload>) {
    return apiRequest<{ report: Report; matchesGenerated: number }>(`/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },
  async archive(id: string) {
    return apiRequest<{ report: Report }>(`/reports/${id}`, { method: 'DELETE' });
  },
  async flag(id: string, reason: string) {
    return apiRequest<{ id: string; flaggedForReview: boolean }>(`/reports/${id}/flag`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  }
};
