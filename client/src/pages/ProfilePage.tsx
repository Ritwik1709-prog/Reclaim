import { useState, type FormEvent } from 'react';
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
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [campusIdNumber, setCampusIdNumber] = useState(user?.campusIdNumber ?? '');
  const [department, setDepartment] = useState(user?.department ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const res = await authService.updateProfile({
        fullName,
        campusIdNumber,
        department,
        phoneNumber
      });
      setUserInCache(res.user);
      setSavedMsg('Profile settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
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
            <span className="font-medium text-ink">{user?.email}</span>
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
            <Input
              label="Campus ID Number"
              value={campusIdNumber}
              onChange={(e) => setCampusIdNumber(e.target.value)}
            />
            <Input
              label="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
            <Input
              label="Contact Phone (Optional)"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
            <Button type="submit" variant="primary" isLoading={saving}>
              Save Profile
            </Button>
          </form>
        </Card>
      </div>
    </AppLayout>
  );
}
