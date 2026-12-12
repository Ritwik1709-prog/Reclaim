export type UserRole = 'user' | 'admin';
export type UserAffiliation = 'student' | 'faculty' | 'staff' | 'security' | 'admin';
export type ItemCategory =
  | 'electronics'
  | 'bags'
  | 'identification_cards'
  | 'keys'
  | 'wallets'
  | 'books'
  | 'accessories'
  | 'clothing'
  | 'other';

export type ReportType = 'lost' | 'found';
export type ReportStatus =
  | 'active'
  | 'claim_pending'
  | 'reserved'
  | 'recovered'
  | 'archived'
  | 'removed';

export type ClaimStatus =
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'disputed'
  | 'completed';

export type MatchLabel = 'strong' | 'possible' | 'weak';

export interface User {
  id: string;
  fullName: string;
  email?: string;
  guardId?: string;
  role: UserRole;
  affiliation: UserAffiliation;
  campusIdNumber?: string;
  department?: string;
  phoneNumber?: string;
  status: 'active' | 'suspended';
  lastLoginAt?: string;
  createdAt: string;
}

export interface ReportImage {
  fileId: string;
  url: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
}

export interface Report {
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
  incidentDate: string;
  custodyLocation?: string;
  categoryAttributes: Record<string, string>;
  publicImage?: ReportImage;
  status: ReportStatus;
  flaggedForReview: boolean;
  flagReason?: string;
  moderationNote?: string;
  verificationQuestionCount?: number;
  verificationPromptsPublic?: Array<{ promptId: string; question: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface PrivateEvidenceOwnerView {
  confidentialNotes?: string;
  verificationPrompts: Array<{ promptId: string; question: string }>;
  privateImage?: { fileId: string; mimeType: string; sizeBytes: number };
}

export interface DimensionBreakdown {
  dimension: 'category' | 'text' | 'location' | 'color' | 'brandModel' | 'temporal';
  weight: number;
  rawSimilarity: number;
  weightedPoints: number;
  status: 'matched' | 'partial' | 'missing' | 'mismatch';
  detail: string;
}

export interface MatchRecord {
  id: string;
  score: number;
  evidenceCoverage: number;
  label: MatchLabel;
  reasons: string[];
  warnings: string[];
  contradictionFlags: string[];
  breakdown: DimensionBreakdown[];
  algorithmVersion: string;
  evaluatedAt: string;
  viewerSide: 'lost_owner' | 'found_owner' | 'admin';
  lostReport: Report & { _id?: string };
  foundReport: Report & { _id?: string };
}

export interface ClaimRecord {
  id: string;
  foundReportId: string;
  foundReportTitle?: string;
  foundReportStatus?: string;
  lostReportId?: string;
  matchId?: string;
  claimantId: string;
  claimantName?: string;
  finderId: string;
  finderName?: string;
  status: ClaimStatus;
  attemptNumber: number;
  reviewNote?: string;
  disputeReason?: string;
  reviewedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  automatedCheck?: {
    totalPrompts: number;
    matchedPrompts: number;
    verificationRatio: number;
    inconsistencyFlags: string[];
  };
  promptEvaluationSummary?: Array<{
    promptId: string;
    question: string;
    matched: boolean;
    matchType?: 'exact' | 'semantic' | 'fuzzy' | 'none';
    confidence?: number;
    submittedAnswer?: string;
  }>;
  supportingEvidence?: string;
  privateAttachment?: {
    fileId: string;
    mimeType: string;
    sizeBytes: number;
  };
}

export interface RecoveryRecord {
  id: string;
  claimId: string;
  foundReportId: string;
  foundReportTitle?: string;
  lostReportId?: string;
  claimantId: string;
  claimantName?: string;
  finderId: string;
  finderName?: string;
  status: 'pending' | 'completed' | 'expired' | 'cancelled';
  handoverInstructions: string;
  collectionPoint?: string;
  codeExpiresAt: string;
  failedAttempts: number;
  maxAttempts: number;
  completedAt?: string;
  createdAt: string;
  viewerRole: 'claimant' | 'finder' | 'admin';
  confirmationCode?: string;
  counterpartName?: string;
  counterpartPhone?: string;
  whatsappUrl?: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  resourceType?: 'report' | 'match' | 'claim' | 'recovery';
  resourceId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
