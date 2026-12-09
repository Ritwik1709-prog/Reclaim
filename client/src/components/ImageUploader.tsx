import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { resolvePublicAssetUrl } from '../lib/apiClient';
import { uploadService, type UploadedImageMeta } from '../services/uploadService';
import { Alert } from './ui/Alert';

export function ImageUploader({
  label,
  visibility = 'public',
  value,
  onChange,
  hint
}: {
  label: string;
  visibility?: 'public' | 'private';
  value?: UploadedImageMeta;
  onChange: (meta: UploadedImageMeta | undefined) => void;
  hint?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const res = await uploadService.uploadImage(file, visibility);
      onChange(res.file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-ink">{label}</span>
      {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
      {error && <Alert tone="error">{error}</Alert>}

      {value ? (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-muted/80 p-3">
          <div className="flex items-center gap-3">
            {value.url ? (
              <img
                src={resolvePublicAssetUrl(value.url)}
                alt="Uploaded item preview"
                className="h-14 w-14 rounded-md border border-border object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-md border border-border bg-surface-elevated text-xs font-medium text-ink-muted">
                Private
              </div>
            )}
            <div className="text-xs">
              <p className="font-medium text-ink">{value.fileId}</p>
              <p className="text-ink-subtle">
                {value.mimeType} · {(value.sizeBytes / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-950/60 focus-ring"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-cinema-gold/35 bg-surface-muted/60 px-4 py-5 text-sm text-ink-muted transition hover:border-cinema-gold hover:text-ink focus-within:ring-2 focus-within:ring-brand-600">
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
              <span>Uploading and verifying signature…</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4 text-brand-700" />
              <span>Select JPEG, PNG, or WebP image (max 5 MB)</span>
            </>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => void handleFileChange(e)}
          />
        </label>
      )}
    </div>
  );
}
