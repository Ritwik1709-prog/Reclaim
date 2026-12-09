import { apiRequest } from '../lib/apiClient';
import type { RecoveryRecord } from '../types/api';

export const recoveryService = {
  async list() {
    return apiRequest<{ items: RecoveryRecord[] }>('/recoveries');
  },
  async getById(id: string) {
    return apiRequest<{ recovery: RecoveryRecord }>(`/recoveries/${id}`);
  },
  async confirm(id: string, confirmationCode: string) {
    return apiRequest<{ recovery: RecoveryRecord }>(`/recoveries/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ confirmationCode })
    });
  }
};
