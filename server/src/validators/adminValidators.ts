import { z } from 'zod';

export const moderateReportSchema = z.object({
  action: z.enum(['clear_flag', 'archive', 'remove', 'restore']),
  moderationNote: z.string().trim().min(3).max(500)
});

export const flagReportSchema = z.object({
  reason: z.string().trim().min(5, 'Please specify why you are flagging this report').max(300)
});

export const suspendUserSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: z.string().trim().min(3).max(300).optional()
});

export const adminResolveDisputeSchema = z.object({
  decision: z.enum(['under_review', 'approved', 'rejected']),
  reviewNote: z.string().trim().min(5).max(500),
  handoverInstructions: z.string().trim().min(5).max(500).optional(),
  collectionPoint: z.string().trim().max(160).optional()
});
