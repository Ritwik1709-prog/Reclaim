import {
  Camera,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  X
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { resolvePublicAssetUrl } from '../lib/apiClient';
import { uploadService, type UploadedImageMeta } from '../services/uploadService';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_CAPTURE_DIMENSION = 1920;

export function ImageUploader({
  label,
  visibility = 'public',
  value,
  onChange,
  hint,
  enableCamera = false,
  required = false,
  externalError
}: {
  label: string;
  visibility?: 'public' | 'private';
  value?: UploadedImageMeta;
  onChange: (meta: UploadedImageMeta | undefined) => void;
  hint?: string;
  enableCamera?: boolean;
  required?: boolean;
  externalError?: string | null;
}) {
  const [uploading, setUploading] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceIndex, setActiveDeviceIndex] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  useEffect(() => {
    if (!cameraOpen || !videoRef.current || !streamRef.current) return;
    const videoEl = videoRef.current;
    videoEl.srcObject = streamRef.current;
    try {
      const playPromise = videoEl.play?.();
      if (playPromise && typeof playPromise.catch === 'function') {
        void playPromise.catch(() => {});
      }
    } catch {
      // Ignore play errors in environments where media playback is not implemented
    }
  }, [cameraOpen, facingMode, activeDeviceIndex]);

  async function uploadImageFile(file: File) {
    setError(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const res = await uploadService.uploadImage(file, visibility);
      setCameraNotice(null);
      onChange(res.file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await uploadImageFile(file);
  }

  async function openCamera(
    nextFacing: 'environment' | 'user' = facingMode,
    deviceId?: string
  ) {
    setError(null);
    setCameraNotice(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraOpen(false);
      setCameraNotice(
        'Live camera preview is unavailable in this browser. Use "Upload from Device" to capture or select a photo.'
      );
      return;
    }

    stopCameraStream();

    try {
      const constraints: MediaStreamConstraints = deviceId
        ? { video: { deviceId: { exact: deviceId } }, audio: false }
        : { video: { facingMode: nextFacing }, audio: false };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (navigator.mediaDevices.enumerateDevices) {
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
        } catch {
          setVideoDevices([]);
        }
      }

      setCameraOpen(true);
    } catch (err) {
      stopCameraStream();
      setCameraOpen(false);
      const errName =
        err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setCameraNotice(
          'Camera permission was denied. Allow camera access or use "Upload from Device" below.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setCameraNotice(
          'No camera was detected on this device. Use "Upload from Device" below.'
        );
      } else {
        setCameraNotice(
          'Unable to start live camera preview. Use "Upload from Device" below.'
        );
      }
    }
  }

  async function handleSwitchCamera() {
    if (videoDevices.length > 1) {
      const nextIndex = (activeDeviceIndex + 1) % videoDevices.length;
      setActiveDeviceIndex(nextIndex);
      await openCamera(facingMode, videoDevices[nextIndex]?.deviceId);
      return;
    }
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    await openCamera(nextFacing);
  }

  function handleCancelCamera() {
    stopCameraStream();
    setCameraOpen(false);
  }

  async function handleCapturePhoto() {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    const rawWidth = videoEl.videoWidth || 1280;
    const rawHeight = videoEl.videoHeight || 720;
    const scale = Math.min(1, MAX_CAPTURE_DIMENSION / Math.max(rawWidth, rawHeight));
    const width = Math.max(1, Math.round(rawWidth * scale));
    const height = Math.max(1, Math.round(rawHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setError('Unable to capture frame from camera preview.');
      return;
    }

    setCapturing(true);
    try {
      ctx.drawImage(videoEl, 0, 0, width, height);

      const encodeBlob = (quality: number) =>
        new Promise<Blob | null>((resolve) => {
          canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
        });

      let blob = await encodeBlob(0.85);
      if (blob && blob.size > MAX_UPLOAD_BYTES) {
        blob = await encodeBlob(0.7);
      }

      if (!blob) {
        setError('Could not encode captured photo.');
        return;
      }

      stopCameraStream();
      setCameraOpen(false);

      const capturedFile = new File([blob], `reclaim-capture-${Date.now()}.jpg`, {
        type: 'image/jpeg'
      });
      await uploadImageFile(capturedFile);
    } finally {
      setCapturing(false);
    }
  }

  const displayedError = error ?? externalError ?? null;

  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-ink">
        {label}
        {required && (
          <span className="ml-1 text-rose-400" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
      {displayedError && <Alert tone="error">{displayedError}</Alert>}
      {cameraNotice && <Alert tone="warning">{cameraNotice}</Alert>}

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
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 focus-ring"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      ) : cameraOpen ? (
        <div className="space-y-3 rounded-lg border border-brand-600/35 bg-white p-4">
          <div className="overflow-hidden rounded-lg border border-border bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="max-h-80 w-full object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={capturing || uploading}
                onClick={() => void handleCapturePhoto()}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Capture Photo
              </Button>
              {videoDevices.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={capturing || uploading}
                  onClick={() => void handleSwitchCamera()}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Switch Camera
                </Button>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={capturing || uploading}
              onClick={handleCancelCamera}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
          </div>
        </div>
      ) : enableCamera ? (
        <div className="flex flex-col gap-3 rounded-lg border border-dashed border-brand-600/40 bg-brand-50/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={uploading}
              onClick={() => void openCamera()}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Take Photo
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600">
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-brand-700" aria-hidden="true" />
                  <span>Uploading…</span>
                </>
              ) : (
                <>
                  <ImagePlus className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  <span>Upload from Device</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture={cameraNotice ? 'environment' : undefined}
                className="sr-only"
                disabled={uploading}
                onChange={(e) => void handleFileChange(e)}
              />
            </label>
          </div>
          <span className="text-xs text-ink-subtle">JPEG, PNG, or WebP · max 5 MB</span>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-surface-muted/60 px-4 py-5 text-sm text-ink-muted transition hover:border-brand-600 hover:text-ink focus-within:ring-2 focus-within:ring-brand-600">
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
