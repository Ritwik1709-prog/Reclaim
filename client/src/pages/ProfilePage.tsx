import { useQueryClient } from '@tanstack/react-query';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { AppLayout } from '../layouts/AppLayout';
import { authService } from '../services/authService';

export default function ProfilePage() {
  const { user, setUserInCache } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [campusIdNumber, setCampusIdNumber] = useState(user?.campusIdNumber ?? '');
  const [department, setDepartment] = useState(user?.department ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '');
  const [saving, setSaving] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedPhone = phoneNumber.trim();
    const digits = trimmedPhone.replace(/\D/g, '');
    if (!/^\+?[\d\s().-]{10,24}$/.test(trimmedPhone) || digits.length < 10 || digits.length > 15) {
      setSavedMsg(null);
      setErrorMsg('Enter a valid 10-digit or international phone number (e.g. +919876543210).');
      return;
    }

    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const res = await authService.updateProfile({
        fullName,
        campusIdNumber,
        department,
        phoneNumber: trimmedPhone
      });
      setUserInCache(res.user);
      setSavedMsg('Profile settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoutAll() {
    setRevokingAll(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      await authService.logoutAll();
      setUserInCache(null);
      queryClient.clear();
      navigate('/login', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to revoke active sessions');
    } finally {
      setRevokingAll(false);
    }
  }

  return (
    <AppLayout>
      <div className="max-w-xl space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">Profile Settings</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage your campus identity details used during authorized recovery coordination.
          </p>
        </div>

        {savedMsg && <Alert tone="success">{savedMsg}</Alert>}
        {errorMsg && <Alert tone="error">{errorMsg}</Alert>}

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4 text-xs">
            <span className="font-medium text-ink">
              {user?.email || (user?.guardId ? `Guard ID: ${user.guardId}` : 'Account')}
            </span>
            <Badge tone="brand">{user?.role.toUpperCase()}</Badge>
            <Badge tone="neutral">{user?.affiliation}</Badge>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            {user?.affiliation === 'security' ? (
              <Input label="Guard ID" value={user.guardId ?? ''} disabled />
            ) : (
              <Input
                label="Campus ID Number"
                value={campusIdNumber}
                onChange={(e) => setCampusIdNumber(e.target.value)}
              />
            )}
            <Input
              label="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
            <Input
              label="Phone / WhatsApp Number"
              type="tel"
              required
              placeholder="+919876543210"
              hint="Private by default; revealed only to your verified recovery counterpart after a claim is approved."
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
            <Button type="submit" variant="primary" isLoading={saving}>
              Save Profile
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg border border-brand-600/25 bg-brand-50 p-2 text-brand-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">Security &amp; Sessions</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Invalidate every active session token across all browsers and campus devices
                immediately.
              </p>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <Button
              type="button"
              variant="danger"
              isLoading={revokingAll}
              onClick={() => void handleLogoutAll()}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Log out of all devices
            </Button>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
