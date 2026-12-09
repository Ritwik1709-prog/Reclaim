import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../app/AuthContext';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { PublicLayout } from '../layouts/PublicLayout';
import { authService } from '../services/authService';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { setUserInCache } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const fromPath = (location.state as { from?: string } | null)?.from || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema)
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const res = await authService.login(values);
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
        <Card className="border-cinema-gold/30 p-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-700">
            Campus Authentication
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-ink">Sign in to RECLAIM</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Access your reports, potential matches, and secure ownership claims.
          </p>

          {serverError && (
            <Alert tone="error" className="mt-5">
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <Input
              label="Campus Email"
              type="email"
              autoComplete="email"
              required
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              error={errors.password?.message}
              {...register('password')}
            />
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
    </PublicLayout>
  );
}
