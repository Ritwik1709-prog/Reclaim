import { apiRequest } from '../lib/apiClient';
import type { User, UserAffiliation } from '../types/api';

export const authService = {
  async me() {
    return apiRequest<{ user: User }>('/auth/me');
  },
  async login(payload: { email: string; password: string }) {
    return apiRequest<{ user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async register(payload: {
    fullName: string;
    email: string;
    password: string;
    affiliation: Exclude<UserAffiliation, 'admin'>;
    campusIdNumber?: string;
    department?: string;
    phoneNumber?: string;
  }) {
    return apiRequest<{ user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async logout() {
    return apiRequest<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' });
  },
  async updateProfile(payload: {
    fullName?: string;
    campusIdNumber?: string;
    department?: string;
    phoneNumber?: string;
  }) {
    return apiRequest<{ user: User }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};
