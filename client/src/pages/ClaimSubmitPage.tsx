import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ImageUploader } from '../components/ImageUploader';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card, Skeleton } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { AppLayout } from '../layouts/AppLayout';
import { claimService } from '../services/claimService';
import { reportService } from '../services/reportService';
import type { UploadedImageMeta } from '../services/uploadService';

export default function ClaimSubmitPage() {
  const { foundReportId } = useParams<{ foundReportId: string }>();
  const [searchParams] = useSearchParams();
  const lostReportId = searchParams.get('lostReportId') || undefined;
  const matchId = searchParams.get('matchId') || undefined;

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [supportingEvidence, setSupportingEvidence] = useState('');
  const [privateAttachment, setPrivateAttachment] = useState<UploadedImageMeta | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reportQuery = useQuery({
    queryKey: ['report', foundReportId],
    queryFn: () => reportService.getDetail(foundReportId!),
    enabled: Boolean(foundReportId)
  });

  if (reportQuery.isLoading) {
    return (
      <AppLayout>
        <Skeleton className="h-72 w-full" />
      </AppLayout>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <AppLayout>
        <Alert tone="error">Found report could not be loaded for claiming.</Alert>
      </AppLayout>
    );
  }

  const { report } = reportQuery.data;
  const prompts = report.verificationPromptsPublic ?? [];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const formattedAnswers = prompts.map((p) => ({
        promptId: p.promptId,
        answer: answers[p.promptId] || ''
      }));

      const res = await claimService.submit({
        foundReportId: report.id,
        lostReportId,
        matchId,
        answers: formattedAnswers,
        supportingEvidence,
        privateAttachment: privateAttachment
          ? {
              fileId: privateAttachment.fileId,
              mimeType: privateAttachment.mimeType,
              sizeBytes: privateAttachment.sizeBytes
            }
          : undefined
      });

      await queryClient.invalidateQueries({ queryKey: ['claims'] });
      await queryClient.invalidateQueries({ queryKey: ['reports'] });
      if (res.claim.status === 'approved') {
        await queryClient.invalidateQueries({ queryKey: ['recoveries'] });
        navigate('/recovery');
        return;
      }
      navigate('/claims');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit ownership claim');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppLayout>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">
            Submit Confidential Ownership Claim
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Claiming: <span className="font-semibold text-ink">{report.title}</span> (
            {report.locationZone})
          </p>
        </div>

        <Alert tone="info" title="Privacy &amp; Fair Review">
          Your verification answers are compared securely on the server without revealing expected
          answers. Your written ownership evidence is encrypted at rest and visible only to the
          item holder and campus administrators.
        </Alert>

        {error && <Alert tone="error">{error}</Alert>}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
          {prompts.length > 0 && (
            <Card className="space-y-4">
              <div className="flex items-center gap-2 text-brand-700">
                <Lock className="h-4 w-4" aria-hidden="true" />
                <h2 className="text-base font-semibold">Confidential Verification Questions</h2>
              </div>
              {prompts.map((prompt, index) => (
                <Input
                  key={prompt.promptId}
                  label={`Question ${index + 1}: ${prompt.question}`}
                  required
                  value={answers[prompt.promptId] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [prompt.promptId]: e.target.value }))
                  }
                  placeholder="Enter your answer"
                />
              ))}
            </Card>
          )}

          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-ink">Supporting Ownership Evidence</h2>
            <Textarea
              label="Describe unique proof of ownership"
              required
              minLength={10}
              value={supportingEvidence}
              onChange={(e) => setSupportingEvidence(e.target.value)}
              placeholder="Include serial fragment, purchase receipt note, engraving, wallpaper/contents, or other verifiable details..."
            />

            <ImageUploader
              label="Private Proof Image (Optional — e.g., receipt or prior photo)"
              visibility="private"
              value={privateAttachment}
              onChange={setPrivateAttachment}
              hint="Protected behind authenticated authorization checks; never exposed publicly."
            />
          </Card>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              <ShieldCheck className="h-4 w-4" />
              Submit Claim for Review
            </Button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
