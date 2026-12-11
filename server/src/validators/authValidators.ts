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

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: collegeEmailSchema,
  password: passwordSchema,
  affiliation: z.enum(USER_AFFILIATIONS).exclude(['admin']).default('student'),
  campusIdNumber: z.string().trim().max(40).optional(),
  department: z.string().trim().max(80).optional(),
  phoneNumber: phoneNumberSchema
});

export const loginSchema = z.object({
  email: collegeEmailSchema,
  password: z.string().min(1, 'Password is required').max(128)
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
