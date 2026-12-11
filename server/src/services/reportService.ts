import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MatchModel } from '../models/Match.js';
import { PrivateEvidenceModel } from '../models/PrivateEvidence.js';
import { ReportModel, type IReport } from '../models/Report.js';
import type { ItemCategory, ReportStatus, ReportType } from '../types/domain.js';
import { decryptEvidence, encryptEvidence, hmacVerificationAnswer } from '../utils/crypto.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { evaluateMatchesForReport } from './matchingService.js';

export interface PublicReportDTO {
  id: string;
  reporterId: string;
  reporterName?: string;
  type: ReportType;
  category: ItemCategory;
  title: string;
  description: string;
  primaryColor: string;
  secondaryColor?: string;
  brand?: string;
  modelName?: string;
  locationZone: string;
  locationDetail: string;
  incidentDate: Date;
  custodyLocation?: string;
  categoryAttributes: Record<string, string>;
  publicImage?: {
    fileId: string;
    url: string;
    mimeType: string;
    sizeBytes: number;
  };
  status: ReportStatus;
  flaggedForReview: boolean;
  verificationQuestionCount?: number;
  verificationPromptsPublic?: Array<{ promptId: string; question: string }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface OwnerPrivateEvidenceDTO {
  confidentialNotes?: string;
  verificationPrompts: Array<{ promptId: string; question: string }>;
  privateImage?: { fileId: string; mimeType: string; sizeBytes: number };
}

export function toPublicReportDTO(
  report: IReport | (Record<string, unknown> & { _id: mongoose.Types.ObjectId }),
  reporterName?: string
): PublicReportDTO {
  const attrs =
    report.categoryAttributes instanceof Map
      ? Object.fromEntries(report.categoryAttributes.entries())
      : ((report.categoryAttributes as Record<string, string> | undefined) ?? {});

  const reporterRef = report.reporterId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId; fullName?: string };

  const reporterId =
    reporterRef && typeof reporterRef === 'object' && '_id' in reporterRef
      ? reporterRef._id.toString()
      : String(reporterRef);

  const resolvedReporterName =
    reporterName ??
    (reporterRef && typeof reporterRef === 'object' && 'fullName' in reporterRef
      ? reporterRef.fullName
      : undefined);

  return {
    id: report._id.toString(),
    reporterId,
    reporterName: resolvedReporterName,
    type: report.type as ReportType,
    category: report.category as ItemCategory,
    title: report.title as string,
    description: report.description as string,
    primaryColor: report.primaryColor as string,
    secondaryColor: (report.secondaryColor as string | undefined) || undefined,
    brand: (report.brand as string | undefined) || undefined,
    modelName: (report.modelName as string | undefined) || undefined,
    locationZone: report.locationZone as string,
    locationDetail: report.locationDetail as string,
    incidentDate: report.incidentDate as Date,
    custodyLocation: (report.custodyLocation as string | undefined) || undefined,
    categoryAttributes: attrs,
    publicImage: (report.publicImage as PublicReportDTO['publicImage']) || undefined,
    status: report.status as ReportStatus,
    flaggedForReview: Boolean(report.flaggedForReview),
    createdAt: report.createdAt as Date,
    updatedAt: report.updatedAt as Date
  };
}

export interface CreateReportInput {
  type: ReportType;
  category: ItemCategory;
  title: string;
  description: string;
  primaryColor: string;
  secondaryColor?: string;
  brand?: string;
  modelName?: string;
  locationZone: string;
  locationDetail: string;
  incidentDate: Date;
  custodyLocation?: string;
  categoryAttributes?: Record<string, string>;
  publicImage?: { fileId: string; url?: string; mimeType: string; sizeBytes: number };
  confidentialNotes?: string;
  verificationPrompts?: Array<{ question: string; answer: string }>;
  privateImage?: { fileId: string; mimeType: string; sizeBytes: number };
}

export async function createReport(
  userId: string,
  userRole: string,
  input: CreateReportInput,
  requestId?: string
) {
  const report = await ReportModel.create({
    reporterId: new mongoose.Types.ObjectId(userId),
    type: input.type,
    category: input.category,
    title: input.title,
    description: input.description,
    primaryColor: input.primaryColor,
    secondaryColor: input.secondaryColor || undefined,
    brand: input.brand || undefined,
    modelName: input.modelName || undefined,
    locationZone: input.locationZone,
    locationDetail: input.locationDetail,
    incidentDate: input.incidentDate,
    custodyLocation: input.custodyLocation || undefined,
    categoryAttributes: input.categoryAttributes ?? {},
    publicImage: input.publicImage
      ? {
        fileId: input.publicImage.fileId,
        url: input.publicImage.url ?? `/uploads/public/${input.publicImage.fileId}`,
        mimeType: input.publicImage.mimeType,
        sizeBytes: input.publicImage.sizeBytes
      }
      : undefined,
    status: 'active'
  });

  const hasPrivateData =
    Boolean(input.confidentialNotes) ||
    Boolean(input.verificationPrompts?.length) ||
    Boolean(input.privateImage);

  if (hasPrivateData) {
    const reportIdStr = report._id.toString();
    const hashedPrompts = (input.verificationPrompts ?? []).map((p) => {
      const promptId = crypto.randomUUID();
      return {
        promptId,
        question: p.question,
        answerHash: hmacVerificationAnswer(reportIdStr, promptId, p.answer),
        answerEncrypted: encryptEvidence(p.answer)
      };
    });

    await PrivateEvidenceModel.create({
      reportId: report._id,
      ownerId: new mongoose.Types.ObjectId(userId),
      confidentialNotesEncrypted: input.confidentialNotes
        ? encryptEvidence(input.confidentialNotes)
        : undefined,
      verificationPrompts: hashedPrompts,
      privateImage: input.privateImage
    });
  }

  const matchesGenerated = await evaluateMatchesForReport(report);

  await recordAudit({
    actorId: userId,
    actorRole: userRole,
    action: 'report.create',
    entityType: 'report',
    entityId: report._id.toString(),
    outcome: 'success',
    metadata: { type: report.type, category: report.category, matchesGenerated },
    requestId
  });

  return {
    report: toPublicReportDTO(report),
    matchesGenerated
  };
}

export async function listPublicReports(query: {
  type?: ReportType;
  category?: ItemCategory;
  locationZone?: string;
  status?: ReportStatus;
  q?: string;
  page: number;
  limit: number;
}) {
  const filter: Record<string, unknown> = {
    status: query.status && ['active', 'claim_pending', 'reserved', 'recovered'].includes(query.status)
      ? query.status
      : { $in: ['active', 'claim_pending'] }
  };

  if (query.type) filter.type = query.type;
  if (query.category) filter.category = query.category;
  if (query.locationZone) filter.locationZone = query.locationZone;
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { title: regex },
      { description: regex },
      { brand: regex },
      { modelName: regex },
      { locationDetail: regex }
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [rows, total] = await Promise.all([
    ReportModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate('reporterId', 'fullName')
      .lean(),
    ReportModel.countDocuments(filter)
  ]);

  return {
    items: rows.map((r) => toPublicReportDTO(r as unknown as IReport)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    }
  };
}

export async function listUserReports(userId: string, page = 1, limit = 20) {
  const filter = {
    reporterId: new mongoose.Types.ObjectId(userId),
    status: { $ne: 'removed' }
  };
  const skip = (page - 1) * limit;
  const [rows, total] = await Promise.all([
    ReportModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ReportModel.countDocuments(filter)
  ]);

  return {
    items: rows.map((r) => toPublicReportDTO(r as unknown as IReport)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getReportDetail(
  reportId: string,
  viewer?: { id: string; role: string }
) {
  const report = await ReportModel.findById(reportId)
    .populate('reporterId', 'fullName')
    .lean();

  if (!report) {
    throw new NotFoundError('Report not found');
  }

  const ownerId =
    typeof report.reporterId === 'object' && '_id' in report.reporterId
      ? (report.reporterId as { _id: mongoose.Types.ObjectId })._id.toString()
      : String(report.reporterId);

  const isOwner = viewer?.id === ownerId;
  const isAdmin = viewer?.role === 'admin';

  if ((report.status === 'archived' || report.status === 'removed') && !isOwner && !isAdmin) {
    throw new NotFoundError('Report not found');
  }

  const dto = toPublicReportDTO(report as unknown as IReport);

  // Load ONLY public verification questions (never hashes or confidential notes) for found items
  const evidence = await PrivateEvidenceModel.findOne({ reportId: report._id }).lean();
  if (evidence) {
    dto.verificationQuestionCount = evidence.verificationPrompts.length;
    dto.verificationPromptsPublic = evidence.verificationPrompts.map((p) => ({
      promptId: p.promptId,
      question: p.question
    }));
  }

  let privateEvidence: OwnerPrivateEvidenceDTO | undefined;
  if (evidence && (isOwner || isAdmin)) {
    privateEvidence = {
      confidentialNotes: evidence.confidentialNotesEncrypted
        ? decryptEvidence(evidence.confidentialNotesEncrypted)
        : undefined,
      verificationPrompts: evidence.verificationPrompts.map((p) => ({
        promptId: p.promptId,
        question: p.question
      })),
      privateImage: evidence.privateImage
    };
  }

  return {
    report: dto,
    ...(privateEvidence ? { privateEvidence } : {})
  };
}

export async function updateReport(
  reportId: string,
  userId: string,
  userRole: string,
  updates: Partial<CreateReportInput>,
  requestId?: string
) {
  const report = await ReportModel.findById(reportId);
  if (!report) {
    throw new NotFoundError('Report not found');
  }

  if (report.reporterId.toString() !== userId && userRole !== 'admin') {
    throw new ForbiddenError('You can only edit your own reports');
  }

  // Guardrail: prevent arbitrary edits once a claim has reserved or recovered the item
  if (['reserved', 'recovered', 'removed'].includes(report.status)) {
    throw new ConflictError(
      `Reports in "${report.status}" status cannot be edited to preserve claim and recovery integrity`,
      'REPORT_LOCKED'
    );
  }

  if (updates.category !== undefined) report.category = updates.category;
  if (updates.title !== undefined) report.title = updates.title;
  if (updates.description !== undefined) report.description = updates.description;
  if (updates.primaryColor !== undefined) report.primaryColor = updates.primaryColor;
  if (updates.secondaryColor !== undefined)
    report.secondaryColor = updates.secondaryColor || undefined;
  if (updates.brand !== undefined) report.brand = updates.brand || undefined;
  if (updates.modelName !== undefined) report.modelName = updates.modelName || undefined;
  if (updates.locationZone !== undefined) report.locationZone = updates.locationZone;
  if (updates.locationDetail !== undefined) report.locationDetail = updates.locationDetail;
  if (updates.incidentDate !== undefined) report.incidentDate = updates.incidentDate;
  if (updates.custodyLocation !== undefined)
    report.custodyLocation = updates.custodyLocation || undefined;
  if (updates.categoryAttributes !== undefined) {
    report.categoryAttributes = updates.categoryAttributes;
  }
  if (updates.publicImage !== undefined) {
    report.publicImage = {
      fileId: updates.publicImage.fileId,
      url: updates.publicImage.url ?? `/uploads/public/${updates.publicImage.fileId}`,
      mimeType: updates.publicImage.mimeType,
      sizeBytes: updates.publicImage.sizeBytes
    };
  }

  await report.save();

  if (updates.confidentialNotes !== undefined || updates.verificationPrompts !== undefined) {
    const existingEvidence = await PrivateEvidenceModel.findOne({ reportId: report._id });
    const nextPrompts = updates.verificationPrompts
      ? updates.verificationPrompts.map((p) => {
        const promptId = crypto.randomUUID();
        return {
          promptId,
          question: p.question,
          answerHash: hmacVerificationAnswer(report._id.toString(), promptId, p.answer),
          answerEncrypted: encryptEvidence(p.answer)
        };
      })
      : existingEvidence?.verificationPrompts ?? [];

    const nextNotesEncrypted =
      updates.confidentialNotes !== undefined
        ? updates.confidentialNotes
          ? encryptEvidence(updates.confidentialNotes)
          : undefined
        : existingEvidence?.confidentialNotesEncrypted;

    await PrivateEvidenceModel.findOneAndUpdate(
      { reportId: report._id },
      {
        $set: {
          ownerId: report.reporterId,
          confidentialNotesEncrypted: nextNotesEncrypted,
          verificationPrompts: nextPrompts
        }
      },
      { upsert: true }
    );
  }

  const matchesGenerated = await evaluateMatchesForReport(report);

  await recordAudit({
    actorId: userId,
    actorRole: userRole,
    action: 'report.update',
    entityType: 'report',
    entityId: report._id.toString(),
    outcome: 'success',
    metadata: { matchesGenerated },
    requestId
  });

  return {
    report: toPublicReportDTO(report),
    matchesGenerated
  };
}

export async function archiveReport(
  reportId: string,
  userId: string,
  userRole: string,
  requestId?: string
) {
  const report = await ReportModel.findById(reportId);
  if (!report) {
    throw new NotFoundError('Report not found');
  }

  if (report.reporterId.toString() !== userId && userRole !== 'admin') {
    throw new ForbiddenError('You can only archive your own reports');
  }

  if (report.status === 'reserved') {
    throw new ConflictError(
      'Cannot archive a report while an approved claim reservation is active',
      'REPORT_RESERVED'
    );
  }

  report.status = 'archived';
  report.archivedAt = new Date();
  await report.save();

  // Clean up pending match entries for archived reports
  await MatchModel.deleteMany({
    $or: [{ lostReportId: report._id }, { foundReportId: report._id }]
  });

  await recordAudit({
    actorId: userId,
    actorRole: userRole,
    action: 'report.archive',
    entityType: 'report',
    entityId: report._id.toString(),
    outcome: 'success',
    requestId
  });

  return toPublicReportDTO(report);
}

export async function flagReportForReview(
  reportId: string,
  userId: string,
  reason: string,
  requestId?: string
) {
  const report = await ReportModel.findById(reportId);
  if (!report) throw new NotFoundError('Report not found');

  report.flaggedForReview = true;
  report.flagReason = reason;
  await report.save();

  await recordAudit({
    actorId: userId,
    action: 'report.flag',
    entityType: 'report',
    entityId: report._id.toString(),
    outcome: 'success',
    metadata: { reason },
    requestId
  });

  return { id: report._id.toString(), flaggedForReview: true };
}
