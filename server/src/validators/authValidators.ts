import { z } from 'zod';
import { USER_AFFILIATIONS } from '../types/domain.js';

export const phoneNumberSchema = z
  .string()
  .trim()
  .min(1, 'Phone number is required')
  .max(24, 'Phone number must be at most 24 characters')
  .regex(
    /^\+?[\d\s().-]{10,24}$/,
    'Enter a valid 10-digit or international phone number (e.g. +919876543210)'
  )
  .refine((val) => {
    const digits = val.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  }, 'Phone number must contain between 10 and 15 digits');

export const collegeEmailSchema = z
  .string()
  .trim()
  .email('Valid email address is required')
  .max(160)
  .toLowerCase()
  .refine(
    (val) => val.endsWith('@atria.edu'),
    'Email must be an official college email ending with @atria.edu'
  );

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit');

export const guardIdSchema = z
  .string()
  .trim()
  .min(3, 'Guard ID must be at least 3 characters (e.g. GRD-101)')
  .max(40, 'Guard ID must be at most 40 characters')
  .regex(/^[A-Za-z0-9_-]+$/, 'Guard ID may contain only letters, numbers, hyphens, and underscores')
  .transform((val) => val.toUpperCase());

export const sendRegisterOtpSchema = z.object({
  email: collegeEmailSchema,
  fullName: z.string().trim().min(2).max(100).optional()
});

export const verifyRegisterOtpSchema = z.object({
  email: collegeEmailSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit OTP from your email')
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().max(160).optional(),
    emailVerificationToken: z.string().trim().max(256).optional(),
    guardId: z.string().trim().max(40).optional(),
    password: passwordSchema,
    affiliation: z.enum(USER_AFFILIATIONS).exclude(['admin']).default('student'),
    campusIdNumber: z.string().trim().max(40).optional(),
    department: z.string().trim().max(80).optional(),
    phoneNumber: phoneNumberSchema
  })
  .superRefine((data, ctx) => {
    if (data.affiliation === 'security') {
      const parsedGuard = guardIdSchema.safeParse(data.guardId ?? '');
      if (!parsedGuard.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['guardId'],
          message:
            parsedGuard.error.issues[0]?.message || 'Guard ID is required for campus security'
        });
      }
      return;
    }

    const parsedEmail = collegeEmailSchema.safeParse(data.email ?? '');
    if (!parsedEmail.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['email'],
        message:
          parsedEmail.error.issues[0]?.message ||
          'Email must be an official college email ending with @atria.edu'
      });
    }

    if (!data.emailVerificationToken || data.emailVerificationToken.trim().length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['emailVerificationToken'],
        message: 'Please verify your official college email via OTP before creating an account'
      });
    }
  });

export const loginIdentifierSchema = z
  .string()
  .trim()
  .min(1, 'Official college email or Guard ID is required')
  .max(160)
  .superRefine((val, ctx) => {
    if (val.includes('@')) {
      const parsed = collegeEmailSchema.safeParse(val);
      if (!parsed.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            parsed.error.issues[0]?.message ||
            'Email must be an official college email ending with @atria.edu'
        });
      }
      return;
    }

    const parsedGuard = guardIdSchema.safeParse(val);
    if (!parsedGuard.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          parsedGuard.error.issues[0]?.message ||
          'Enter an @atria.edu college email or a valid Guard ID (e.g. GRD-101)'
      });
    }
  });

export const loginSchema = z
  .object({
    email: z.string().trim().optional(),
    identifier: z.string().trim().optional(),
    password: z.string().min(1, 'Password is required').max(128)
  })
  .superRefine((data, ctx) => {
    const raw = (data.identifier ?? data.email ?? '').trim();
    const parsed = loginIdentifierSchema.safeParse(raw);
    if (!parsed.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [data.identifier !== undefined ? 'identifier' : 'email'],
        message:
          parsed.error.issues[0]?.message ||
          'Official college email (@atria.edu) or Guard ID is required'
      });
    }
  });

export const forgotPasswordSchema = z.object({
  email: collegeEmailSchema
});

export const verifyResetOtpSchema = z.object({
  email: collegeEmailSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit OTP from your email')
});

export const resetPasswordSchema = z.object({
  email: collegeEmailSchema,
  resetToken: z.string().trim().min(16, 'Reset verification token is required').max(256),
  newPassword: passwordSchema
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    campusIdNumber: z.string().trim().max(40).optional(),
    department: z.string().trim().max(80).optional(),
    phoneNumber: phoneNumberSchema.optional()
  })
  .strict();
