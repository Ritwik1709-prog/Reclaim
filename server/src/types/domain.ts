export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const USER_AFFILIATIONS = ['student', 'faculty', 'staff', 'security', 'admin'] as const;
export type UserAffiliation = (typeof USER_AFFILIATIONS)[number];

export const ITEM_CATEGORIES = [
  'electronics',
  'bags',
  'identification_cards',
  'keys',
  'wallets',
  'books',
  'accessories',
  'clothing',
  'other'
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const REPORT_TYPES = ['lost', 'found'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_STATUSES = [
  'active',
  'claim_pending',
  'reserved',
  'recovered',
  'archived',
  'removed'
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const CLAIM_STATUSES = [
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'cancelled',
  'disputed',
  'completed'
] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export const MATCH_LABELS = ['strong', 'possible', 'weak'] as const;
export type MatchLabel = (typeof MATCH_LABELS)[number];

export const NOTIFICATION_TYPES = [
  'match_found',
  'claim_submitted',
  'claim_approved',
  'claim_rejected',
  'claim_disputed',
  'recovery_ready',
  'recovery_completed',
  'moderation_action'
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const RECOVERY_STATUSES = ['pending', 'completed', 'expired', 'cancelled'] as const;
export type RecoveryStatus = (typeof RECOVERY_STATUSES)[number];
