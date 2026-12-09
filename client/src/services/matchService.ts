import { apiRequest } from '../lib/apiClient';
import type { MatchRecord, PaginatedResponse } from '../types/api';

export const matchService = {
  async list(page = 1, limit = 20) {
    return apiRequest<PaginatedResponse<MatchRecord>>(`/matches?page=${page}&limit=${limit}`);
  },
  async getById(id: string) {
    return apiRequest<{ match: MatchRecord }>(`/matches/${id}`);
  },
  async dismiss(id: string) {
    return apiRequest<{ id: string; dismissed: boolean }>(`/matches/${id}/dismiss`, {
      method: 'POST'
    });
  }
};
