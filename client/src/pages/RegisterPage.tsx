import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../app/AuthContext';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { PublicLayout } from '../layouts/PublicLayout';
import { authService } from '../services/authService';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    email: z
      .string()
      .trim()
      .email('Valid email address is required')
      .refine(
        (val) => val.toLowerCase().endsWith('@atria.edu'),
        'Email must be an official college email ending with @atria.edu'
      ),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    affiliation: z.enum(['student', 'faculty', 'staff', 'security']),
    campusIdNumber: z.string().trim().optional(),
    department: z.string().trim().optional(),
    phoneNumber: z
      .string()
      .trim()
      .min(1, 'Phone / WhatsApp number is required')
      .max(24, 'Phone number must be at most 24 characters')
      .regex(
        /^\+?[\d\s().-]{10,24}$/,
        'Enter a valid 10-digit or international phone number (e.g. +919876543210)'
      )
      .refine((val) => {
        const digits = val.replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
      }, 'Phone number must contain between 10 and 15 digits')
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { setUserInCache } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { affiliation: 'student' }
  });

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    try {
      const { confirmPassword: _confirmPassword, ...payload } = values;
      void _confirmPassword;
      const res = await authService.register(payload);
      setUserInCache(res.user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <Card className="p-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-700">
            Campus Membership
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">
            Create your RECLAIM account
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Register as a student, faculty member, institutional staff, or campus security user.
          </p>

          {serverError && (
            <Alert tone="error" className="mt-5">
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <Input
              label="Full Name"
              required
              autoComplete="name"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              label="Student Official College Email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@atria.edu"
              error={errors.email?.message}
              {...register('email')}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Campus Affiliation"
                required
                options={[
                  { value: 'student', label: 'Student' },
                  { value: 'faculty', label: 'Faculty Member' },
                  { value: 'staff', label: 'Institutional Staff' },
                  { value: 'security', label: 'Campus Security' }
                ]}
                error={errors.affiliation?.message}
                {...register('affiliation')}
              />
              <Input
                label="Campus ID (Optional)"
                placeholder="STU-2026-101"
                error={errors.campusIdNumber?.message}
                {...register('campusIdNumber')}
              />
            </div>
            <Input
              label="Department (Optional)"
              placeholder="Computer Science"
              error={errors.department?.message}
              {...register('department')}
            />
            <Input
              label="Phone / WhatsApp Number"
              type="tel"
              required
              autoComplete="tel"
              placeholder="+919876543210"
              hint="Kept private; shared only with your verified recovery counterpart after claim approval."
              error={errors.phoneNumber?.message}
              {...register('phoneNumber')}
            />
            <Input
              label="New Password"
              type="password"
              required
              autoComplete="new-password"
              hint="Minimum 8 characters with uppercase, lowercase, and a number."
              error={errors.password?.message}
              {...register('password')}
            />
            <Input
              label="Confirm Password"
              type="password"
              required
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
            <Button type="submit" variant="primary" className="w-full" isLoading={isSubmitting}>
              Create Account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-muted">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-700 hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </PublicLayout>
  );
}
