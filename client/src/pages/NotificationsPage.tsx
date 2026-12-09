import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime } from '../lib/constants';
import { notificationService } from '../services/notificationService';
import type { NotificationItem } from '../types/api';

function resolveNotificationLink(n: NotificationItem): string {
  switch (n.resourceType) {
    case 'match':
      return n.resourceId ? `/matches/${n.resourceId}` : '/matches';
    case 'report':
      return n.resourceId ? `/reports/${n.resourceId}` : '/my-reports';
    case 'claim':
      return n.type === 'claim_submitted' ? '/claims/incoming' : '/claims';
    case 'recovery':
      return '/recovery';
    default:
      return '/dashboard';
  }
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'all'],
    queryFn: () => notificationService.list(1, 50, false)
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-serif text-3xl font-medium text-ink">Notifications</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Real-time updates on matches, ownership claims, disputes, and handover completion.
            </p>
          </div>
          {(data?.unreadCount ?? 0) > 0 && (
            <Button
              variant="outline"
              size="sm"
              isLoading={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              <CheckCheck className="h-4 w-4" />
              Mark All as Read ({data?.unreadCount})
            </Button>
          )}
        </div>

        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : data && data.items.length > 0 ? (
          <div className="space-y-3">
            {data.items.map((n) => (
              <Card
                key={n.id}
                className={`flex flex-col justify-between gap-3 sm:flex-row sm:items-center ${
                  n.isRead
                    ? 'bg-surface-elevated'
                    : 'border-cinema-gold/45 bg-brand-50'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-ink">{n.title}</h2>
                    {!n.isRead && <Badge tone="brand">Unread</Badge>}
                  </div>
                  <p className="text-sm text-ink-muted">{n.message}</p>
                  <p className="text-xs text-ink-subtle">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link
                    to={resolveNotificationLink(n)}
                    onClick={() => {
                      if (!n.isRead) markReadMutation.mutate(n.id);
                    }}
                  >
                    <Button variant="outline" size="sm">
                      Open
                    </Button>
                  </Link>
                  {!n.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => markReadMutation.mutate(n.id)}
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="You are all caught up"
            description="Notifications appear here when matches are discovered or claims progress."
          />
        )}
      </div>
    </AppLayout>
  );
}
