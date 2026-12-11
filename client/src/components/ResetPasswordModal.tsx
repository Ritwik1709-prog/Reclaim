import { KeyRound, Mail, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { authService } from '../services/authService';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

type ResetStep = 'request' | 'otp' | 'reset';

interface ResetPasswordModalProps {
  open: boolean;
  initialEmail?: string;
  onClose: () => void;
  onCompleted: (resetEmail: string) => void;
}

function validateStrongPassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Z]/.test(password)) return 'Include at least one uppercase letter';
  if (!/[a-z]/.test(password)) return 'Include at least one lowercase letter';
  if (!/[0-9]/.test(password)) return 'Include at least one number';
  return null;
}

function isAtriaEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) && trimmed.endsWith('@atria.edu');
}

export function ResetPasswordModal({
  open,
  initialEmail = '',
  onClose,
  onCompleted
}: ResetPasswordModalProps) {
  const [step, setStep] = useState<ResetStep>('request');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep('request');
    setEmail(initialEmail);
    setOtp('');
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    setInfoMessage(null);
    setError(null);
  }, [open, initialEmail]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isAtriaEmail(email)) {
      setError('Email must be an official college email ending with @atria.edu');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setInfoMessage(res.message);
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset OTP');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanedOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setError('Please enter the 6-digit OTP from your email');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.verifyResetOtp({
        email: email.trim(),
        otp: cleanedOtp
      });
      setResetToken(res.resetToken);
      setInfoMessage(null);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired OTP');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const pwdIssue = validateStrongPassword(newPassword);
    if (pwdIssue) {
      setError(pwdIssue);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      await authService.resetPassword({
        email: email.trim(),
        resetToken,
        newPassword
      });
      onCompleted(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reset password dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-ring"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
          {step === 'reset' ? (
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Password Recovery</span>
        </div>

        <h2 id="reset-password-title" className="mt-2 font-display text-2xl font-bold text-ink">
          {step === 'request' && 'Reset your password'}
          {step === 'otp' && 'Enter 6-Digit Verification Code'}
          {step === 'reset' && 'Set New Password'}
        </h2>

        <p className="mt-1 text-sm text-ink-muted">
          {step === 'request' &&
            'Enter your Student Official College Email to receive a 6-digit verification OTP.'}
          {step === 'otp' &&
            `Enter the 6-digit OTP sent to ${email.trim()} to unlock the reset password window.`}
          {step === 'reset' && 'OTP verified. Choose a strong new password for your account.'}
        </p>

        {infoMessage && (
          <Alert tone="info" className="mt-4">
            {infoMessage}
          </Alert>
        )}

        {error && (
          <Alert tone="error" className="mt-4">
            {error}
          </Alert>
        )}

        {step === 'request' && (
          <form onSubmit={handleRequestOtp} className="mt-5 space-y-4" noValidate>
            <Input
              label="Student Official College Email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@atria.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="flex items-center justify-end gap-3 pt-1">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={submitting}>
                Send OTP to Email
              </Button>
            </div>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4" noValidate>
            <Input
              label="Email OTP"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              autoComplete="one-time-code"
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInfoMessage(null);
                  setStep('request');
                }}
                className="rounded text-xs font-medium text-brand-700 hover:underline focus-ring"
              >
                Change email / Resend OTP
              </button>
              <Button type="submit" variant="primary" isLoading={submitting}>
                Verify OTP
              </Button>
            </div>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleResetPassword} className="mt-5 space-y-4" noValidate>
            <Input
              label="New Password"
              type="password"
              required
              autoComplete="new-password"
              hint="Minimum 8 characters with uppercase, lowercase, and a number."
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Confirm Password"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <div className="flex items-center justify-end gap-3 pt-1">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={submitting}>
                Reset Password
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
