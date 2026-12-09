import { z } from 'zod';

export const createClaimSchema = z.object({
  foundReportId: z.string().trim().min(1),
  lostReportId: z.string().trim().optional(),
  matchId: z.string().trim().optional(),
  answers: z
    .array(
      z.object({
        promptId: z.string().trim().min(1),
        answer: z.string().trim().min(1, 'Answer cannot be empty').max(120)
      })
    )
    .max(5),
  supportingEvidence: z
    .string()
    .trim()
    .min(10, 'Please provide at least 10 characters of supporting ownership details')
    .max(2000),
  privateAttachment: z
    .object({
      fileId: z.string().trim().min(1).max(120),
      mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      sizeBytes: z.number().int().positive().max(5242880)
    })
    .optional()
});

export const reviewClaimSchema = z.object({
  decision: z.enum(['under_review', 'approved', 'rejected', 'disputed']),
  reviewNote: z.string().trim().max(500).optional(),
  disputeReason: z.string().trim().max(500).optional(),
  handoverInstructions: z.string().trim().min(5).max(500).optional(),
  collectionPoint: z.string().trim().max(160).optional()
});

export const confirmRecoverySchema = z.object({
  confirmationCode: z
    .string()
    .trim()
    .min(6, 'Confirmation code is required')
    .max(20)
});
