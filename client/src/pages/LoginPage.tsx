import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../app/AuthContext';
import { ResetPasswordModal } from '../components/ResetPasswordModal';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { PublicLayout } from '../layouts/PublicLayout';
import { authService } from '../services/authService';

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Official college email or Guard ID is required')
    .superRefine((val, ctx) => {
      if (val.includes('@')) {
        const emailCheck = z.string().email('Please enter a valid email address').safeParse(val);
        if (!emailCheck.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: emailCheck.error.issues[0]?.message || 'Please enter a valid email address'
          });
          return;
        }
        if (!val.toLowerCase().endsWith('@atria.edu')) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Email must be an official college email ending with @atria.edu'
          });
        }
        return;
      }

      if (!/^[A-Za-z0-9_-]{3,40}$/.test(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Enter an @atria.edu college email or a valid Guard ID (e.g. GRD-101)'
        });
      }
    }),
  password: z.string().min(1, 'Password is required')
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { setUserInCache } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const fromPath = (location.state as { from?: string } | null)?.from || '/dashboard';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema)
  });

  const typedIdentifier = watch('identifier') ?? '';
  const modalInitialEmail = typedIdentifier.includes('@') ? typedIdentifier : '';

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    setResetSuccess(null);
    try {
      const res = await authService.login({
        identifier: values.identifier,
        password: values.password
      });
      setUserInCache(res.user);
      navigate(res.user.role === 'admin' && fromPath === '/dashboard' ? '/admin' : fromPath, {
        replace: true
      });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <Card className="p-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-700">
            Campus Authentication
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">Sign in to RECLAIM</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Access your reports, potential matches, and secure ownership claims.
          </p>

          {resetSuccess && (
            <Alert tone="success" className="mt-5">
              {resetSuccess}
            </Alert>
          )}

          {serverError && (
            <Alert tone="error" className="mt-5">
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <Input
              label="Official College Email or Guard ID"
              type="text"
              autoComplete="username"
              placeholder="name@atria.edu or GRD-101"
              required
              error={errors.identifier?.message}
              {...register('identifier')}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              error={errors.password?.message}
              {...register('password')}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                className="rounded text-xs font-semibold text-brand-700 hover:underline focus-ring"
              >
                Reset password?
              </button>
            </div>
            <Button type="submit" variant="primary" className="w-full" isLoading={isSubmitting}>
              Sign In
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-muted">
            New to RECLAIM?{' '}
            <Link to="/register" className="font-semibold text-brand-700 hover:underline">
              Create a campus account
            </Link>
          </p>
        </Card>
      </div>

      <ResetPasswordModal
        open={resetModalOpen}
        initialEmail={modalInitialEmail}
        onClose={() => setResetModalOpen(false)}
        onCompleted={(resetEmail) => {
          setResetModalOpen(false);
          setValue('identifier', resetEmail, { shouldValidate: true });
          setValue('password', '');
          setServerError(null);
          setResetSuccess(
            'Your password has been reset. Please sign in with your new password.'
          );
        }}
      />
    </PublicLayout>
  );
}
