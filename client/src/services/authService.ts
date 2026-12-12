import { apiRequest } from '../lib/apiClient';
import type { User, UserAffiliation } from '../types/api';

export const authService = {
  async me() {
    return apiRequest<{ user: User }>('/auth/me');
  },
  async login(payload: { identifier?: string; email?: string; password: string }) {
    return apiRequest<{ user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async sendRegisterOtp(payload: { email: string; fullName?: string }) {
    return apiRequest<{ message: string; expiresInMinutes: number }>('/auth/register/send-otp', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async verifyRegisterOtp(payload: { email: string; otp: string }) {
    return apiRequest<{ emailVerificationToken: string }>('/auth/register/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async register(payload: {
    fullName: string;
    email?: string;
    emailVerificationToken?: string;
    guardId?: string;
    password: string;
    affiliation: Exclude<UserAffiliation, 'admin'>;
    campusIdNumber?: string;
    department?: string;
    phoneNumber: string;
  }) {
    return apiRequest<{ user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async logout() {
    return apiRequest<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' });
  },
  async logoutAll() {
    return apiRequest<{ revokedCount: number }>('/auth/logout-all', { method: 'POST' });
  },
  async updateProfile(payload: {
    fullName?: string;
    campusIdNumber?: string;
    department?: string;
    phoneNumber: string;
  }) {
    return apiRequest<{ user: User }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },
  async forgotPassword(email: string) {
    return apiRequest<{ message: string; expiresInMinutes: number }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },
  async verifyResetOtp(payload: { email: string; otp: string }) {
    return apiRequest<{ resetToken: string }>('/auth/verify-reset-otp', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async resetPassword(payload: { email: string; resetToken: string; newPassword: string }) {
    return apiRequest<{ reset: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
};
