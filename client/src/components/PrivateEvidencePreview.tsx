import { Eye, Lock, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../lib/apiClient';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';
import { Skeleton } from './ui/Card';
import { Modal } from './ui/Modal';

export interface PrivateEvidencePreviewProps {
  fileId: string;
  mimeType?: string;
  sizeBytes?: number;
  label?: string;
  modalTitle?: string;
}

export function PrivateEvidencePreview({
  fileId,
  mimeType,
  sizeBytes,
  label = 'Confidential Evidence Image',
  modalTitle = 'Private Evidence Attachment'
}: PrivateEvidencePreviewProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let createdUrl: string | null = null;
    setLoading(true);
    setErrorMsg(null);
    setObjectUrl(null);

    const url = `${API_BASE_URL}/uploads/private/${encodeURIComponent(fileId)}`;
    fetch(url, {
      credentials: 'include',
      headers: { 'X-Requested-With': 'RECLAIM' },
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 403 || res.status === 401) {
            throw new Error(
              'You do not have permission to view this private evidence image (403).'
            );
          }
          throw new Error(`Private evidence image is unavailable (${res.status}).`);
        }
        const blob = await res.blob();
        if (typeof URL.createObjectURL !== 'function') {
          throw new Error('Image preview is not supported in this browser environment.');
        }
        createdUrl = URL.createObjectURL(blob);
        if (!controller.signal.aborted) {
          setObjectUrl(createdUrl);
        }
      })
      .catch((err) => {
        if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') return;
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to load private evidence image.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (createdUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [fileId]);

  const sizeLabel = sizeBytes ? `${Math.max(1, Math.round(sizeBytes / 1024))} KB` : undefined;

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-muted/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          <Lock className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
          {label}
        </span>
        {(mimeType || sizeLabel) && (
          <span className="text-xs text-ink-muted">
            {[mimeType, sizeLabel].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-24 w-36" />
      ) : errorMsg || !objectUrl ? (
        <Alert tone="warning">
          <span className="inline-flex items-center gap-1.5 text-xs">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            {errorMsg ?? 'Private evidence image could not be loaded.'}
          </span>
        </Alert>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="group relative overflow-hidden rounded-lg border border-border bg-white focus-ring"
            aria-label={`Open full preview of ${label}`}
          >
            <img
              src={objectUrl}
              alt={label}
              onError={() => {
                setObjectUrl(null);
                setErrorMsg('Private evidence image failed to render.');
              }}
              className="h-20 w-28 object-cover transition-transform duration-200 group-hover:scale-105"
            />
          </button>
          <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(true)}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            View Private Evidence
          </Button>
        </div>
      )}

      <Modal
        open={modalOpen && Boolean(objectUrl)}
        onClose={() => setModalOpen(false)}
        title={modalTitle}
        description={[mimeType, sizeLabel].filter(Boolean).join(' · ') || undefined}
      >
        {objectUrl && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg border border-border bg-black/60">
              <img
                src={objectUrl}
                alt={modalTitle}
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
