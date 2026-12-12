import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Lock, Mail } from 'lucide-react';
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

const emailFormatSchema = z
  .string()
  .trim()
  .email('Valid email address is required')
  .refine(
    (val) => val.toLowerCase().endsWith('@atria.edu'),
    'Email must be an official college email ending with @atria.edu'
  );

const guardIdSchema = z
  .string()
  .trim()
  .min(3, 'Guard ID is required (at least 3 characters, e.g. GRD-101)')
  .max(40, 'Guard ID must be at most 40 characters')
  .regex(/^[A-Za-z0-9_-]+$/, 'Guard ID may contain only letters, numbers, hyphens, and underscores');

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    affiliation: z.enum(['student', 'faculty', 'staff', 'security']),
    email: z.string().trim().optional(),
    guardId: z.string().trim().optional(),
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
      }, 'Phone number must contain between 10 and 15 digits'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password')
  })
  .superRefine((data, ctx) => {
    if (data.affiliation === 'security') {
      const parsedGuard = guardIdSchema.safeParse(data.guardId ?? '');
      if (!parsedGuard.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['guardId'],
          message: parsedGuard.error.issues[0]?.message || 'Guard ID is required'
        });
      }
    } else {
      const parsedEmail = emailFormatSchema.safeParse(data.email ?? '');
      if (!parsedEmail.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['email'],
          message:
            parsedEmail.error.issues[0]?.message ||
            'Email must be an official college email ending with @atria.edu'
        });
      }
    }

    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match'
      });
    }
  });

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { setUserInCache } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting }
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { affiliation: 'student', email: '', guardId: '' }
  });

  const affiliation = watch('affiliation');
  const watchedEmail = (watch('email') ?? '').trim().toLowerCase();
  const isSecurity = affiliation === 'security';
  const isEmailVerified =
    !isSecurity && Boolean(emailVerificationToken) && verifiedEmail === watchedEmail;
  const isRemainingLocked = !isSecurity && !isEmailVerified;

  function resetEmailVerificationState() {
    setOtpSent(false);
    setOtpCode('');
    setOtpError(null);
    setOtpMessage(null);
    setEmailVerificationToken(null);
    setVerifiedEmail(null);
  }

  async function handleSendOtp() {
    setOtpError(null);
    setOtpMessage(null);
    setServerError(null);

    const rawEmail = (getValues('email') ?? '').trim();
    const parsed = emailFormatSchema.safeParse(rawEmail);
    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message ||
        'Email must be an official college email ending with @atria.edu';
      setError('email', { type: 'manual', message: msg });
      return;
    }

    clearErrors('email');
    setSendingOtp(true);
    try {
      const res = await authService.sendRegisterOtp({
        email: rawEmail.toLowerCase(),
        fullName: getValues('fullName')?.trim() || undefined
      });
      setOtpSent(true);
      setOtpCode('');
      setEmailVerificationToken(null);
      setVerifiedEmail(null);
      setOtpMessage(res.message);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Unable to send verification OTP');
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleVerifyOtp() {
    setOtpError(null);
    const cleanedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setOtpError('Please enter the 6-digit OTP sent to your college email.');
      return;
    }

    const normalizedEmail = (getValues('email') ?? '').trim().toLowerCase();
    setVerifyingOtp(true);
    try {
      const res = await authService.verifyRegisterOtp({
        email: normalizedEmail,
        otp: cleanedOtp
      });
      setEmailVerificationToken(res.emailVerificationToken);
      setVerifiedEmail(normalizedEmail);
      setOtpMessage('Email verified. You can now complete the remaining fields.');
      setOtpError(null);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid or expired OTP');
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    try {
      if (values.affiliation === 'security') {
        const res = await authService.register({
          fullName: values.fullName,
          guardId: values.guardId?.trim().toUpperCase(),
          password: values.password,
          affiliation: 'security',
          department: values.department || undefined,
          phoneNumber: values.phoneNumber
        });
        setUserInCache(res.user);
        navigate('/dashboard', { replace: true });
        return;
      }

      if (!emailVerificationToken || verifiedEmail !== (values.email ?? '').trim().toLowerCase()) {
        setServerError('Please verify your official college email via OTP before submitting.');
        return;
      }

      const res = await authService.register({
        fullName: values.fullName,
        email: values.email?.trim().toLowerCase(),
        emailVerificationToken,
        password: values.password,
        affiliation: values.affiliation,
        campusIdNumber: values.campusIdNumber || undefined,
        department: values.department || undefined,
        phoneNumber: values.phoneNumber
      });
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
            Register as a student, faculty member, institutional staff, or campus security guard.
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
              {...register('affiliation', {
                onChange: () => {
                  setServerError(null);
                  clearErrors(['email', 'guardId']);
                  resetEmailVerificationState();
                }
              })}
            />

            {isSecurity ? (
              <Input
                label="Guard ID"
                required
                autoComplete="username"
                placeholder="GRD-101"
                hint="Security guards sign up and sign in using their assigned Guard ID instead of an official college email."
                error={errors.guardId?.message}
                {...register('guardId')}
              />
            ) : (
              <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/60 p-4">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Input
                      label="Student Official College Email"
                      type="email"
                      required
                      readOnly={isEmailVerified}
                      autoComplete="email"
                      placeholder="name@atria.edu"
                      error={errors.email?.message}
                      {...register('email', {
                        onChange: (e) => {
                          const nextVal = String(e.target.value || '').trim().toLowerCase();
                          if (verifiedEmail && nextVal !== verifiedEmail) {
                            resetEmailVerificationState();
                          }
                        }
                      })}
                    />
                  </div>
                  {isEmailVerified ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setValue('email', '');
                        resetEmailVerificationState();
                      }}
                      className="shrink-0"
                    >
                      Change Email
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      isLoading={sendingOtp}
                      onClick={() => void handleSendOtp()}
                      className="shrink-0 gap-1.5"
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      {otpSent ? 'Resend OTP' : 'Send OTP'}
                    </Button>
                  )}
                </div>

                {isEmailVerified && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Official college email verified ({verifiedEmail}).</span>
                  </div>
                )}

                {otpSent && !isEmailVerified && (
                  <div className="space-y-2.5 border-t border-border pt-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <Input
                          label="Email Verification OTP"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          autoComplete="one-time-code"
                          placeholder="Enter 6-digit OTP"
                          value={otpCode}
                          onChange={(e) =>
                            setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        isLoading={verifyingOtp}
                        onClick={() => void handleVerifyOtp()}
                        className="shrink-0"
                      >
                        Verify OTP
                      </Button>
                    </div>
                  </div>
                )}

                {otpMessage && !otpError && !isEmailVerified && (
                  <p className="text-xs font-medium text-brand-700">{otpMessage}</p>
                )}

                {otpError && (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {otpError}
                  </p>
                )}
              </div>
            )}

            {isRemainingLocked && (
              <div
                data-testid="registration-locked-notice"
                className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
              >
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Verify your official `@atria.edu` college email via OTP above to unlock the
                  remaining registration fields.
                </span>
              </div>
            )}

            <fieldset
              disabled={isRemainingLocked}
              aria-disabled={isRemainingLocked}
              className={`space-y-4 transition-opacity ${isRemainingLocked ? 'opacity-60' : ''}`}
            >
              {!isSecurity && (
                <Input
                  label="Campus ID (Optional)"
                  placeholder="STU-2026-101"
                  disabled={isRemainingLocked}
                  error={errors.campusIdNumber?.message}
                  {...register('campusIdNumber')}
                />
              )}
              <Input
                label="Department (Optional)"
                placeholder={isSecurity ? 'Campus Security Office' : 'Computer Science'}
                disabled={isRemainingLocked}
                error={errors.department?.message}
                {...register('department')}
              />
              <Input
                label="Phone / WhatsApp Number"
                type="tel"
                required
                autoComplete="tel"
                placeholder="+919876543210"
                disabled={isRemainingLocked}
                hint="Kept private; shared only with your verified recovery counterpart after claim approval."
                error={errors.phoneNumber?.message}
                {...register('phoneNumber')}
              />
              <Input
                label="New Password"
                type="password"
                required
                autoComplete="new-password"
                disabled={isRemainingLocked}
                hint="Minimum 8 characters with uppercase, lowercase, and a number."
                error={errors.password?.message}
                {...register('password')}
              />
              <Input
                label="Confirm Password"
                type="password"
                required
                autoComplete="new-password"
                disabled={isRemainingLocked}
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={isRemainingLocked}
                isLoading={isSubmitting}
              >
                Create Account
              </Button>
            </fieldset>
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
