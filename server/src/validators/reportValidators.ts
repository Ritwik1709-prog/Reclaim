import { z } from 'zod';
import { ITEM_CATEGORIES, REPORT_STATUSES, REPORT_TYPES } from '../types/domain.js';

const verificationPromptInputSchema = z.object({
  question: z.string().trim().min(5, 'Question must be at least 5 characters').max(240),
  answer: z.string().trim().min(1, 'Expected answer is required').max(120)
});

const imageMetaSchema = z.object({
  fileId: z.string().trim().min(1).max(120),
  url: z.string().trim().min(1).max(300).optional(),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  sizeBytes: z.number().int().positive().max(5242880)
});

export const createReportSchema = z
  .object({
    type: z.enum(REPORT_TYPES),
    category: z.enum(ITEM_CATEGORIES),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
    primaryColor: z.string().trim().min(2, 'Primary color is required').max(40),
    secondaryColor: z.string().trim().max(40).optional().or(z.literal('')),
    brand: z.string().trim().max(60).optional().or(z.literal('')),
    modelName: z.string().trim().max(80).optional().or(z.literal('')),
    locationZone: z.string().trim().min(2, 'Campus zone is required').max(80),
    locationDetail: z.string().trim().min(2, 'Location detail is required').max(200),
    incidentDate: z.coerce.date(),
    custodyLocation: z.string().trim().max(160).optional().or(z.literal('')),
    categoryAttributes: z.record(z.string().trim().max(80)).optional(),
    publicImage: imageMetaSchema.optional(),
    confidentialNotes: z.string().trim().max(1500).optional().or(z.literal('')),
    verificationPrompts: z.array(verificationPromptInputSchema).max(3).optional(),
    privateImage: imageMetaSchema.omit({ url: true }).optional()
  })
  .superRefine((data, ctx) => {
    if (data.type === 'found') {
      if (!data.verificationPrompts || data.verificationPrompts.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['verificationPrompts'],
          message: 'Found item reports must include at least one confidential verification question'
        });
      }
      if (!data.publicImage) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['publicImage'],
          message: 'Found item reports must include a public item photograph'
        });
      }
    }
    const maxFutureMs = 24 * 60 * 60 * 1000;
    if (data.incidentDate.getTime() > Date.now() + maxFutureMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['incidentDate'],
        message: 'Incident date cannot be in the future'
      });
    }
  });

export const updateReportSchema = z
  .object({
    category: z.enum(ITEM_CATEGORIES).optional(),
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    primaryColor: z.string().trim().min(2).max(40).optional(),
    secondaryColor: z.string().trim().max(40).optional().or(z.literal('')),
    brand: z.string().trim().max(60).optional().or(z.literal('')),
    modelName: z.string().trim().max(80).optional().or(z.literal('')),
    locationZone: z.string().trim().min(2).max(80).optional(),
    locationDetail: z.string().trim().min(2).max(200).optional(),
    incidentDate: z.coerce.date().optional(),
    custodyLocation: z.string().trim().max(160).optional().or(z.literal('')),
    categoryAttributes: z.record(z.string().trim().max(80)).optional(),
    publicImage: imageMetaSchema.optional(),
    confidentialNotes: z.string().trim().max(1500).optional().or(z.literal('')),
    verificationPrompts: z.array(verificationPromptInputSchema).min(1).max(3).optional()
  })
  .strict();

export const listReportsQuerySchema = z.object({
  type: z.enum(REPORT_TYPES).optional(),
  category: z.enum(ITEM_CATEGORIES).optional(),
  locationZone: z.string().trim().max(80).optional(),
  status: z.enum(REPORT_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12)
});
