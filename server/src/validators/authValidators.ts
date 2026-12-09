import { z } from 'zod';
import { USER_AFFILIATIONS } from '../types/domain.js';

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required').max(160).toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one digit'),
  affiliation: z.enum(USER_AFFILIATIONS).exclude(['admin']).default('student'),
  campusIdNumber: z.string().trim().max(40).optional(),
  department: z.string().trim().max(80).optional(),
  phoneNumber: z.string().trim().max(24).optional()
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128)
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    campusIdNumber: z.string().trim().max(40).optional(),
    department: z.string().trim().max(80).optional(),
    phoneNumber: z.string().trim().max(24).optional()
  })
  .strict();
