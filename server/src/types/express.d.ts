import type { UserRole } from './domain.js';

export interface AuthenticatedUser {
  id: string;
  email?: string;
  guardId?: string;
  fullName: string;
  role: UserRole;
  affiliation: string;
  status: 'active' | 'suspended';
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      authUser?: AuthenticatedUser;
      sessionId?: string;
    }
  }
}
