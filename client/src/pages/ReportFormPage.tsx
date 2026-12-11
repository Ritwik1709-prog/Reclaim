import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { ImageUploader } from '../components/ImageUploader';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card, Skeleton } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { AppLayout } from '../layouts/AppLayout';
import { CAMPUS_ZONE_OPTIONS, CATEGORY_OPTIONS } from '../lib/constants';
import { reportService } from '../services/reportService';
import type { UploadedImageMeta } from '../services/uploadService';
import type { ItemCategory, ReportType } from '../types/api';

const reportFormSchema = z.object({
  category: z.enum([
    'electronics',
    'bags',
    'identification_cards',
    'keys',
    'wallets',
    'books',
    'accessories',
    'clothing',
    'other'
  ]),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  primaryColor: z.string().trim().min(2, 'Primary colour is required').max(40),
  secondaryColor: z.string().trim().max(40).optional(),
  brand: z.string().trim().max(60).optional(),
  modelName: z.string().trim().max(80).optional(),
  locationZone: z.string().trim().min(2, 'Campus zone is required'),
  locationDetail: z.string().trim().min(2, 'Specific location detail is required').max(200),
  incidentDate: z.string().min(1, 'Date and time is required'),
  custodyLocation: z.string().trim().max(160).optional(),
  confidentialNotes: z.string().trim().max(1500).optional(),
  verificationPrompts: z
    .array(
      z.object({
        question: z.string().trim().min(5, 'Question must be at least 5 characters').max(240),
        answer: z.string().trim().min(1, 'Expected answer is required').max(120)
      })
    )
    .max(3)
});

type ReportFormValues = z.infer<typeof reportFormSchema>;

function toLocalDateTimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const offsetMs = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function ReportFormPage({ mode }: { mode: 'lost' | 'found' | 'edit' }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [publicImage, setPublicImage] = useState<UploadedImageMeta | undefined>();
  const [privateImage, setPrivateImage] = useState<UploadedImageMeta | undefined>();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const existingQuery = useQuery({
    queryKey: ['report', id],
    queryFn: () => reportService.getDetail(id!),
    enabled: mode === 'edit' && Boolean(id)
  });

  const reportType: ReportType =
    mode === 'edit' ? (existingQuery.data?.report.type ?? 'lost') : mode;

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
      category: 'electronics',
      locationZone: CAMPUS_ZONE_OPTIONS[0],
      incidentDate: toLocalDateTimeInput(),
      verificationPrompts:
        mode === 'found'
          ? [{ question: '', answer: '' }]
          : []
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'verificationPrompts'
  });

  useEffect(() => {
    if (mode === 'edit' && existingQuery.data) {
      const r = existingQuery.data.report;
      const priv = existingQuery.data.privateEvidence;
      reset({
        category: r.category as ItemCategory,
        title: r.title,
        description: r.description,
        primaryColor: r.primaryColor,
        secondaryColor: r.secondaryColor || '',
        brand: r.brand || '',
        modelName: r.modelName || '',
        locationZone: r.locationZone,
        locationDetail: r.locationDetail,
        incidentDate: toLocalDateTimeInput(r.incidentDate),
        custodyLocation: r.custodyLocation || '',
        confidentialNotes: priv?.confidentialNotes || '',
        verificationPrompts: []
      });
      if (r.publicImage) {
        setPublicImage({ ...r.publicImage, visibility: 'public' });
      }
    }
  }, [mode, existingQuery.data, reset]);

  async function onSubmit(values: ReportFormValues) {
    setServerError(null);
    setPhotoError(null);

    if (reportType === 'found' && mode === 'found' && !publicImage) {
      const msg = 'Found item reports must include a photograph of the item.';
      setPhotoError(msg);
      setServerError(msg);
      return;
    }

    if (reportType === 'found' && mode === 'found' && values.verificationPrompts.length === 0) {
      setServerError('Found item reports must include at least one confidential verification question.');
      return;
    }

    try {
      const payload = {
        ...values,
        incidentDate: new Date(values.incidentDate).toISOString(),
        publicImage: publicImage
          ? {
            fileId: publicImage.fileId,
            url: publicImage.url,
            mimeType: publicImage.mimeType,
            sizeBytes: publicImage.sizeBytes
          }
          : undefined,
        privateImage: privateImage
          ? {
            fileId: privateImage.fileId,
            mimeType: privateImage.mimeType,
            sizeBytes: privateImage.sizeBytes
          }
          : undefined,
        verificationPrompts:
          values.verificationPrompts.length > 0 ? values.verificationPrompts : undefined
      };

      if (mode === 'edit' && id) {
        await reportService.update(id, payload);
        await queryClient.invalidateQueries({ queryKey: ['report', id] });
        await queryClient.invalidateQueries({ queryKey: ['reports'] });
        await queryClient.invalidateQueries({ queryKey: ['matches'] });
        navigate(`/reports/${id}`);
      } else {
        const res = await reportService.create({
          type: reportType,
          ...payload
        });
        await queryClient.invalidateQueries({ queryKey: ['reports'] });
        await queryClient.invalidateQueries({ queryKey: ['matches'] });
        navigate(`/reports/${res.report.id}`);
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not save report');
    }
  }

  if (mode === 'edit' && existingQuery.isLoading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    );
  }

  const pageTitle =
    mode === 'edit'
      ? 'Edit Report'
      : reportType === 'lost'
        ? 'Report a Lost Item'
        : 'Report a Found Item';

  return (
    <AppLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">{pageTitle}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {reportType === 'found'
              ? 'Keep public descriptions helpful while reserving unique identifying characteristics for confidential verification.'
              : 'Provide accurate attributes so RECLAIM’s deterministic matching engine can identify potential recoveries.'}
          </p>
        </div>

        {serverError && <Alert tone="error">{serverError}</Alert>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <Card className="space-y-5">
            <h2 className="text-base font-semibold text-ink">Public Item Attributes</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Item Category"
                required
                options={CATEGORY_OPTIONS}
                error={errors.category?.message}
                {...register('category')}
              />
              <Input
                label="Item Title"
                required
                placeholder="e.g., Sony WH-1000XM5 Wireless Headphones"
                error={errors.title?.message}
                {...register('title')}
              />
            </div>

            <Textarea
              label="Public Description"
              required
              placeholder="Describe general appearance, size, carrying case, and context without revealing secret serial numbers or hidden marks..."
              hint="Do not put serial numbers, ID numbers, or secret ownership markers in the public description."
              error={errors.description?.message}
              {...register('description')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Primary Colour"
                required
                placeholder="Black"
                error={errors.primaryColor?.message}
                {...register('primaryColor')}
              />
              <Input
                label="Secondary Colour (Optional)"
                placeholder="Gray"
                error={errors.secondaryColor?.message}
                {...register('secondaryColor')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Brand (Optional)"
                placeholder="Sony, Apple, Bellroy..."
                error={errors.brand?.message}
                {...register('brand')}
              />
              <Input
                label="Model (Optional)"
                placeholder="WH-1000XM5, A2681..."
                error={errors.modelName?.message}
                {...register('modelName')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Campus Zone"
                required
                options={CAMPUS_ZONE_OPTIONS.map((z) => ({ value: z, label: z }))}
                error={errors.locationZone?.message}
                {...register('locationZone')}
              />
              <Input
                label="Specific Spot / Room"
                required
                placeholder="Level 2 reading table near window"
                error={errors.locationDetail?.message}
                {...register('locationDetail')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={reportType === 'lost' ? 'Approximate Time Lost' : 'Time Found'}
                type="datetime-local"
                required
                error={errors.incidentDate?.message}
                {...register('incidentDate')}
              />
              {reportType === 'found' && (
                <Input
                  label="Current Custody Location"
                  placeholder="Main Library Desk or Campus Security Office"
                  error={errors.custodyLocation?.message}
                  {...register('custodyLocation')}
                />
              )}
            </div>

            <ImageUploader
              label={
                reportType === 'found'
                  ? 'Item Photograph (Required — Click a photo of the found item)'
                  : 'Public Item Photograph (Optional)'
              }
              visibility="public"
              enableCamera={true}
              required={reportType === 'found' && mode === 'found'}
              externalError={photoError}
              value={publicImage}
              onChange={(meta) => {
                if (meta) setPhotoError(null);
                setPublicImage(meta);
              }}
              hint="Avoid uploading photos showing government IDs, bank cards, or visible serial stickers."
            />
          </Card>

          <Card className="space-y-5 border-emerald-300 bg-emerald-50/40">
            <div className="flex items-center gap-2 text-emerald-800">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <h2 className="text-base font-semibold">Confidential Ownership Evidence</h2>
            </div>

            <Alert tone="warning">
              Information in this section is encrypted or HMAC-hashed and is never published in
              public listings or match explanations.
            </Alert>

            <Textarea
              label="Confidential Identifying Notes (Encrypted at Rest)"
              placeholder="Distinctive scratch on left hinge, custom sticker inside pocket, wallet contents..."
              error={errors.confidentialNotes?.message}
              {...register('confidentialNotes')}
            />

            {reportType === 'found' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      Verification Challenge Questions{' '}
                      {mode === 'found' && <span className="text-brand-700">*</span>}
                    </p>
                    <p className="text-xs text-ink-muted">
                      Claimants must answer these questions. Expected answers are normalized and
                      HMAC-SHA256 hashed on the server.
                    </p>
                  </div>
                  {fields.length < 3 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => append({ question: '', answer: '' })}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Question
                    </Button>
                  )}
                </div>

                {fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="space-y-3 rounded-lg border border-border bg-surface-elevated p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-muted">
                        Challenge #{index + 1}
                      </span>
                      {(mode === 'edit' || fields.length > 1) && (
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="inline-flex items-center gap-1 rounded text-xs font-medium text-rose-300 hover:underline focus-ring"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                    <Input
                      label="Question shown to claimant"
                      required
                      placeholder="e.g., What sticker is inside the carrying case mesh pocket?"
                      error={errors.verificationPrompts?.[index]?.question?.message}
                      {...register(`verificationPrompts.${index}.question`)}
                    />
                    <Input
                      label="Expected answer (hashed, never exposed)"
                      required
                      placeholder="e.g., spacecraft"
                      error={errors.verificationPrompts?.[index]?.answer?.message}
                      {...register(`verificationPrompts.${index}.answer`)}
                    />
                  </div>
                ))}
              </div>
            )}

            <ImageUploader
              label="Private Evidence Photo (Optional, Access-Controlled)"
              visibility="private"
              value={privateImage}
              onChange={setPrivateImage}
              hint="Stored outside public static folders and served only to authorized reviewers/owners."
            />
          </Card>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {mode === 'edit' ? 'Save Changes' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
