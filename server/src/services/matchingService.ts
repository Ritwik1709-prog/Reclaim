import mongoose from 'mongoose';
import { MatchModel, type IDimensionScore } from '../models/Match.js';
import { ReportModel, type IReport } from '../models/Report.js';
import type { ItemCategory, MatchLabel } from '../types/domain.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import {
  ADJACENT_ZONES,
  normalizeColor,
  normalizeIdentifier,
  tokenize
} from '../utils/textNormalization.js';
import { createNotification } from './notificationService.js';

export const MATCHING_ALGORITHM_VERSION = '1.0.0';

export interface MatchingWeights {
  category: number;
  text: number;
  location: number;
  color: number;
  brandModel: number;
  temporal: number;
}

export interface MatchingThresholds {
  strong: number;
  possible: number;
  weak: number;
}

export interface MatchingConfig {
  weights: MatchingWeights;
  thresholds: MatchingThresholds;
  maxCandidates: number;
}

export const DEFAULT_MATCHING_CONFIG: MatchingConfig = {
  weights: {
    category: 0.2,
    text: 0.25,
    location: 0.2,
    color: 0.1,
    brandModel: 0.15,
    temporal: 0.1
  },
  thresholds: {
    strong: 72,
    possible: 45,
    weak: 25
  },
  maxCandidates: 100
};

export interface MatchableReportInput {
  id?: string;
  category: ItemCategory;
  title: string;
  description: string;
  primaryColor: string;
  secondaryColor?: string;
  brand?: string;
  modelName?: string;
  locationZone: string;
  locationDetail: string;
  incidentDate: Date | string;
}

export interface PairMatchEvaluation {
  eligible: boolean;
  score: number;
  evidenceCoverage: number;
  label: MatchLabel | 'none';
  contradictionFlags: string[];
  reasons: string[];
  warnings: string[];
  breakdown: IDimensionScore[];
}

const RELATED_CATEGORIES: ReadonlyArray<ReadonlySet<ItemCategory>> = [
  new Set<ItemCategory>(['wallets', 'bags']),
  new Set<ItemCategory>(['accessories', 'clothing']),
  new Set<ItemCategory>(['electronics', 'accessories'])
];

function areCategoriesRelated(a: ItemCategory, b: ItemCategory): boolean {
  return RELATED_CATEGORIES.some((group) => group.has(a) && group.has(b));
}

function jaccardAndCosineSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = union === 0 ? 0 : intersection / union;

  // Term-frequency cosine similarity
  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const t of tokensA) freqA.set(t, (freqA.get(t) ?? 0) + 1);
  for (const t of tokensB) freqB.set(t, (freqB.get(t) ?? 0) + 1);

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [term, countA] of freqA) {
    normA += countA * countA;
    const countB = freqB.get(term);
    if (countB) dot += countA * countB;
  }
  for (const countB of freqB.values()) {
    normB += countB * countB;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  const cosine = denom === 0 ? 0 : dot / denom;

  return 0.45 * jaccard + 0.55 * cosine;
}

function stringTokenDice(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.85;
  const bigramsA = new Set<string>();
  const bigramsB = new Set<string>();
  for (let i = 0; i < a.length - 1; i++) bigramsA.add(a.slice(i, i + 2));
  for (let i = 0; i < b.length - 1; i++) bigramsB.add(b.slice(i, i + 2));
  if (bigramsA.size === 0 || bigramsB.size === 0) return 0;
  let hits = 0;
  for (const bg of bigramsA) {
    if (bigramsB.has(bg)) hits++;
  }
  return (2 * hits) / (bigramsA.size + bigramsB.size);
}

/**
 * Pure deterministic, explainable scoring function comparing one Lost report and one Found report.
 * Produces a bounded 0..100 heuristic similarity score plus separate evidenceCoverage (0..100).
 */
export function scoreReportPair(
  lost: MatchableReportInput,
  found: MatchableReportInput,
  config: MatchingConfig = DEFAULT_MATCHING_CONFIG
): PairMatchEvaluation {
  const { weights, thresholds } = config;
  const contradictionFlags: string[] = [];
  const reasons: string[] = [];
  const warnings: string[] = [];
  const breakdown: IDimensionScore[] = [];
  let coveredWeight = 0;

  // 1. Category similarity (20%)
  coveredWeight += weights.category;
  let categorySim = 0;
  let categoryStatus: IDimensionScore['status'] = 'mismatch';
  let categoryDetail = 'Incompatible item categories';

  if (lost.category === found.category) {
    categorySim = 1;
    categoryStatus = 'matched';
    categoryDetail = `Same item category (${lost.category.replace('_', ' ')})`;
    reasons.push(`Same item category: ${lost.category.replace('_', ' ')}`);
  } else if (areCategoriesRelated(lost.category, found.category)) {
    categorySim = 0.35;
    categoryStatus = 'partial';
    categoryDetail = `Related categories (${lost.category} vs ${found.category})`;
    warnings.push(`Category differs slightly (${lost.category} vs ${found.category})`);
  } else {
    contradictionFlags.push('INCOMPATIBLE_CATEGORY');
    return {
      eligible: false,
      score: 0,
      evidenceCoverage: 100,
      label: 'none',
      contradictionFlags,
      reasons: [],
      warnings: ['Reports belong to incompatible item categories'],
      breakdown: [
        {
          dimension: 'category',
          weight: weights.category,
          rawSimilarity: 0,
          weightedPoints: 0,
          status: 'mismatch',
          detail: categoryDetail
        }
      ]
    };
  }
  breakdown.push({
    dimension: 'category',
    weight: weights.category,
    rawSimilarity: categorySim,
    weightedPoints: Number((categorySim * weights.category * 100).toFixed(2)),
    status: categoryStatus,
    detail: categoryDetail
  });

  // 2. Title + Description similarity (25%)
  const lostTitleTokens = tokenize(lost.title);
  const foundTitleTokens = tokenize(found.title);
  const lostDescTokens = tokenize(`${lost.title} ${lost.description}`);
  const foundDescTokens = tokenize(`${found.title} ${found.description}`);

  let textSim = 0;
  let textStatus: IDimensionScore['status'] = 'missing';
  let textDetail = 'Insufficient descriptive tokens for comparison';

  if (lostDescTokens.length > 0 && foundDescTokens.length > 0) {
    coveredWeight += weights.text;
    const titleSim = jaccardAndCosineSimilarity(lostTitleTokens, foundTitleTokens);
    const fullSim = jaccardAndCosineSimilarity(lostDescTokens, foundDescTokens);
    textSim = Math.min(1, 0.4 * titleSim + 0.6 * fullSim);
    if (textSim >= 0.45) {
      textStatus = 'matched';
      textDetail = 'Strong keyword overlap across title and description';
      reasons.push('Similar item title and description keywords');
    } else if (textSim >= 0.2) {
      textStatus = 'partial';
      textDetail = 'Moderate descriptive keyword overlap';
      reasons.push('Partial keyword overlap in description');
    } else {
      textStatus = 'mismatch';
      textDetail = 'Low descriptive keyword overlap';
    }
  } else {
    warnings.push('Descriptive text is too sparse on one or both reports');
  }
  breakdown.push({
    dimension: 'text',
    weight: weights.text,
    rawSimilarity: Number(textSim.toFixed(4)),
    weightedPoints: Number((textSim * weights.text * 100).toFixed(2)),
    status: textStatus,
    detail: textDetail
  });

  // 3. Location proximity / campus-zone similarity (20%)
  coveredWeight += weights.location;
  let locSim = 0;
  let locStatus: IDimensionScore['status'] = 'mismatch';
  let locDetail = 'Different campus zones';

  const detailTokensSim = jaccardAndCosineSimilarity(
    tokenize(lost.locationDetail),
    tokenize(found.locationDetail)
  );

  if (lost.locationZone.toLowerCase() === found.locationZone.toLowerCase()) {
    locSim = Math.min(1, 0.75 + 0.25 * detailTokensSim);
    locStatus = 'matched';
    locDetail = `Same campus zone (${lost.locationZone})`;
    reasons.push(`Compatible campus zone: ${lost.locationZone}`);
  } else if (ADJACENT_ZONES[lost.locationZone]?.includes(found.locationZone)) {
    locSim = Math.min(0.65, 0.45 + 0.2 * detailTokensSim);
    locStatus = 'partial';
    locDetail = `Adjacent campus zones (${lost.locationZone} / ${found.locationZone})`;
    reasons.push(`Adjacent campus zones: ${lost.locationZone} and ${found.locationZone}`);
  } else {
    locSim = Math.min(0.25, 0.1 + 0.15 * detailTokensSim);
    locStatus = 'mismatch';
    locDetail = `Distant campus zones (${lost.locationZone} vs ${found.locationZone})`;
  }
  breakdown.push({
    dimension: 'location',
    weight: weights.location,
    rawSimilarity: Number(locSim.toFixed(4)),
    weightedPoints: Number((locSim * weights.location * 100).toFixed(2)),
    status: locStatus,
    detail: locDetail
  });

  // 4. Colour similarity (10%)
  const lostColor = normalizeColor(lost.primaryColor);
  const foundColor = normalizeColor(found.primaryColor);
  let colorSim = 0;
  let colorStatus: IDimensionScore['status'] = 'missing';
  let colorDetail = 'Colour missing on one or both reports';

  if (lostColor.raw && foundColor.raw) {
    coveredWeight += weights.color;
    if (lostColor.raw === foundColor.raw) {
      colorSim = 1;
      colorStatus = 'matched';
      colorDetail = `Matching colour (${lost.primaryColor})`;
      reasons.push(`Matching primary colour: ${lost.primaryColor}`);
    } else if (lostColor.family && lostColor.family === foundColor.family) {
      colorSim = 0.75;
      colorStatus = 'partial';
      colorDetail = `Similar colour family (${lost.primaryColor} / ${found.primaryColor})`;
      reasons.push(`Similar colour family: ${lost.primaryColor} and ${found.primaryColor}`);
    } else {
      colorSim = 0;
      colorStatus = 'mismatch';
      colorDetail = `Colour differs (${lost.primaryColor} vs ${found.primaryColor})`;
      warnings.push(`Primary colour differs (${lost.primaryColor} vs ${found.primaryColor})`);
    }
  }
  breakdown.push({
    dimension: 'color',
    weight: weights.color,
    rawSimilarity: colorSim,
    weightedPoints: Number((colorSim * weights.color * 100).toFixed(2)),
    status: colorStatus,
    detail: colorDetail
  });

  // 5. Brand & Model similarity (15%) — missing attributes NEVER get free points
  const lostBrand = normalizeIdentifier(lost.brand);
  const foundBrand = normalizeIdentifier(found.brand);
  const lostModel = normalizeIdentifier(lost.modelName);
  const foundModel = normalizeIdentifier(found.modelName);

  let brandModelSim = 0;
  let bmStatus: IDimensionScore['status'] = 'missing';
  let bmDetail = 'Brand and model not provided on both reports';

  const hasBrandPair = Boolean(lostBrand && foundBrand);
  const hasModelPair = Boolean(lostModel && foundModel);

  if (hasBrandPair || hasModelPair) {
    coveredWeight += weights.brandModel;

    if (hasBrandPair && hasModelPair) {
      const brandScore = stringTokenDice(lostBrand, foundBrand);
      const modelScore = stringTokenDice(lostModel, foundModel);
      if (brandScore >= 0.8 && modelScore >= 0.85) {
        brandModelSim = 1;
        bmStatus = 'matched';
        bmDetail = `Matching brand and model (${lost.brand} ${lost.modelName})`;
        reasons.push(`Matching brand and model: ${lost.brand} ${lost.modelName}`);
      } else if (brandScore >= 0.8 && modelScore < 0.4) {
        brandModelSim = 0;
        bmStatus = 'mismatch';
        bmDetail = `Same brand (${lost.brand}) but contradictory models (${lost.modelName} vs ${found.modelName})`;
        contradictionFlags.push('CONTRADICTORY_MODEL');
        warnings.push(`Contradictory model information: ${lost.modelName} vs ${found.modelName}`);
      } else if (brandScore < 0.4) {
        brandModelSim = 0;
        bmStatus = 'mismatch';
        bmDetail = `Different brands (${lost.brand} vs ${found.brand})`;
        contradictionFlags.push('CONTRADICTORY_BRAND');
        warnings.push(`Different brands reported: ${lost.brand} vs ${found.brand}`);
      } else {
        brandModelSim = 0.5 * brandScore + 0.5 * modelScore;
        bmStatus = 'partial';
        bmDetail = 'Partial brand/model similarity';
      }
    } else if (hasBrandPair) {
      const brandScore = stringTokenDice(lostBrand, foundBrand);
      if (brandScore >= 0.8) {
        brandModelSim = 0.65; // Brand matches, model missing on one side
        bmStatus = 'partial';
        bmDetail = `Matching brand (${lost.brand}); model missing on one report`;
        reasons.push(`Matching brand: ${lost.brand}`);
        warnings.push('Model details missing on one report');
      } else {
        brandModelSim = 0;
        bmStatus = 'mismatch';
        bmDetail = `Different brands (${lost.brand} vs ${found.brand})`;
        contradictionFlags.push('CONTRADICTORY_BRAND');
        warnings.push(`Different brands reported: ${lost.brand} vs ${found.brand}`);
      }
    } else if (hasModelPair) {
      const modelScore = stringTokenDice(lostModel, foundModel);
      if (modelScore >= 0.85) {
        brandModelSim = 0.85;
        bmStatus = 'matched';
        bmDetail = `Matching model (${lost.modelName})`;
        reasons.push(`Matching model: ${lost.modelName}`);
      } else {
        brandModelSim = 0;
        bmStatus = 'mismatch';
        bmDetail = `Contradictory model (${lost.modelName} vs ${found.modelName})`;
        contradictionFlags.push('CONTRADICTORY_MODEL');
        warnings.push(`Contradictory model information: ${lost.modelName} vs ${found.modelName}`);
      }
    }
  } else {
    warnings.push('Brand/model details missing on one or both reports');
  }
  breakdown.push({
    dimension: 'brandModel',
    weight: weights.brandModel,
    rawSimilarity: Number(brandModelSim.toFixed(4)),
    weightedPoints: Number((brandModelSim * weights.brandModel * 100).toFixed(2)),
    status: bmStatus,
    detail: bmDetail
  });

  // 6. Temporal compatibility (10%)
  coveredWeight += weights.temporal;
  const lostDate = new Date(lost.incidentDate);
  const foundDate = new Date(found.incidentDate);
  const diffHours = (foundDate.getTime() - lostDate.getTime()) / (1000 * 60 * 60);
  const diffDays = diffHours / 24;

  let temporalSim = 0;
  let temporalStatus: IDimensionScore['status'] = 'mismatch';
  let temporalDetail = '';

  if (diffHours < -24) {
    // Found more than 24 hours BEFORE reported loss -> implausible chronology
    temporalSim = 0;
    temporalStatus = 'mismatch';
    temporalDetail = 'Item was found more than 24 hours before the reported loss time';
    contradictionFlags.push('IMPLAUSIBLE_CHRONOLOGY');
    warnings.push('Implausible chronology: found date precedes reported loss by over 24 hours');
  } else if (diffHours >= -24 && diffDays <= 2) {
    temporalSim = 1;
    temporalStatus = 'matched';
    temporalDetail = 'Found within 2 days of reported loss';
    reasons.push('Compatible reporting dates (within 2 days)');
  } else if (diffDays <= 7) {
    temporalSim = 0.8;
    temporalStatus = 'matched';
    temporalDetail = 'Found within 7 days of reported loss';
    reasons.push('Compatible reporting dates (within 1 week)');
  } else if (diffDays <= 30) {
    temporalSim = 0.5;
    temporalStatus = 'partial';
    temporalDetail = 'Found within 30 days of reported loss';
  } else {
    temporalSim = 0.15;
    temporalStatus = 'mismatch';
    temporalDetail = 'More than 30 days between loss and discovery';
  }
  breakdown.push({
    dimension: 'temporal',
    weight: weights.temporal,
    rawSimilarity: temporalSim,
    weightedPoints: Number((temporalSim * weights.temporal * 100).toFixed(2)),
    status: temporalStatus,
    detail: temporalDetail
  });

  // Aggregate weighted score (0..100) and apply contradiction downgrades
  let rawTotal = breakdown.reduce((sum, item) => sum + item.weightedPoints, 0);
  if (contradictionFlags.includes('CONTRADICTORY_MODEL')) rawTotal *= 0.55;
  if (contradictionFlags.includes('CONTRADICTORY_BRAND')) rawTotal *= 0.65;
  if (contradictionFlags.includes('IMPLAUSIBLE_CHRONOLOGY')) rawTotal *= 0.5;

  const boundedScore = Math.max(0, Math.min(100, Math.round(rawTotal)));
  const evidenceCoverage = Math.max(0, Math.min(100, Math.round(coveredWeight * 100)));

  let label: MatchLabel | 'none' = 'none';
  if (boundedScore >= thresholds.strong && contradictionFlags.length === 0) {
    label = 'strong';
  } else if (boundedScore >= thresholds.possible) {
    label = 'possible';
  } else if (boundedScore >= thresholds.weak) {
    label = 'weak';
  }

  return {
    eligible: label !== 'none',
    score: boundedScore,
    evidenceCoverage,
    label,
    contradictionFlags,
    reasons,
    warnings,
    breakdown
  };
}

function getCandidateCategories(category: ItemCategory): ItemCategory[] {
  const related = new Set<ItemCategory>([category]);
  for (const group of RELATED_CATEGORIES) {
    if (group.has(category)) {
      for (const item of group) related.add(item);
    }
  }
  return Array.from(related);
}

/**
 * Evaluates opposite-type active reports using indexed MongoDB pre-filtering
 * and upserts deterministic match documents without leaking private evidence.
 */
export async function evaluateMatchesForReport(
  report: IReport,
  config: MatchingConfig = DEFAULT_MATCHING_CONFIG
): Promise<number> {
  if (!['active', 'claim_pending'].includes(report.status)) {
    return 0;
  }

  const oppositeType = report.type === 'lost' ? 'found' : 'lost';
  const candidateCategories = getCandidateCategories(report.category);

  const candidates = await ReportModel.find({
    _id: { $ne: report._id },
    type: oppositeType,
    category: { $in: candidateCategories },
    status: { $in: ['active', 'claim_pending'] },
    reporterId: { $ne: report.reporterId }
  })
    .sort({ createdAt: -1 })
    .limit(config.maxCandidates)
    .lean();

  let generatedCount = 0;

  for (const candidate of candidates) {
    const lost = report.type === 'lost' ? report : candidate;
    const found = report.type === 'found' ? report : candidate;

    const evaluation = scoreReportPair(
      {
        id: lost._id.toString(),
        category: lost.category,
        title: lost.title,
        description: lost.description,
        primaryColor: lost.primaryColor,
        secondaryColor: lost.secondaryColor,
        brand: lost.brand,
        modelName: lost.modelName,
        locationZone: lost.locationZone,
        locationDetail: lost.locationDetail,
        incidentDate: lost.incidentDate
      },
      {
        id: found._id.toString(),
        category: found.category,
        title: found.title,
        description: found.description,
        primaryColor: found.primaryColor,
        secondaryColor: found.secondaryColor,
        brand: found.brand,
        modelName: found.modelName,
        locationZone: found.locationZone,
        locationDetail: found.locationDetail,
        incidentDate: found.incidentDate
      },
      config
    );

    if (!evaluation.eligible || evaluation.label === 'none') {
      // Remove stale match if an edit caused it to fall below threshold
      await MatchModel.deleteOne({
        lostReportId: lost._id,
        foundReportId: found._id
      });
      continue;
    }

    const existing = await MatchModel.findOne({
      lostReportId: lost._id,
      foundReportId: found._id
    }).lean();

    await MatchModel.findOneAndUpdate(
      { lostReportId: lost._id, foundReportId: found._id },
      {
        $set: {
          lostReporterId: lost.reporterId,
          foundReporterId: found.reporterId,
          score: evaluation.score,
          evidenceCoverage: evaluation.evidenceCoverage,
          label: evaluation.label,
          contradictionFlags: evaluation.contradictionFlags,
          reasons: evaluation.reasons,
          warnings: evaluation.warnings,
          breakdown: evaluation.breakdown,
          algorithmVersion: MATCHING_ALGORITHM_VERSION,
          evaluatedAt: new Date()
        }
      },
      { upsert: true, new: true }
    );

    generatedCount++;

    // Notify both owners when a strong or possible new match is discovered
    if (!existing && (evaluation.label === 'strong' || evaluation.label === 'possible')) {
      const savedMatch = await MatchModel.findOne({
        lostReportId: lost._id,
        foundReportId: found._id
      }).lean();
      if (savedMatch) {
        await Promise.all([
          createNotification({
            userId: lost.reporterId,
            type: 'match_found',
            title: `Potential match found (${evaluation.score}% similarity)`,
            message: `A found item "${found.title}" matched your lost report "${lost.title}".`,
            resourceType: 'match',
            resourceId: savedMatch._id
          }),
          createNotification({
            userId: found.reporterId,
            type: 'match_found',
            title: `Potential owner match (${evaluation.score}% similarity)`,
            message: `A lost item report "${lost.title}" matches the item you found "${found.title}".`,
            resourceType: 'match',
            resourceId: savedMatch._id
          })
        ]);
      }
    }
  }

  return generatedCount;
}

export async function listMatchesForUser(userId: string, page = 1, limit = 20) {
  const oid = new mongoose.Types.ObjectId(userId);
  const filter = {
    $or: [
      { lostReporterId: oid, dismissedByLostOwner: false },
      { foundReporterId: oid, dismissedByFoundOwner: false }
    ]
  };
  const skip = (page - 1) * limit;

  const [matches, total] = await Promise.all([
    MatchModel.find(filter)
      .sort({ score: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(
        'lostReportId',
        'title category primaryColor brand modelName locationZone incidentDate status publicImage type'
      )
      .populate(
        'foundReportId',
        'title category primaryColor brand modelName locationZone incidentDate status publicImage type'
      )
      .lean(),
    MatchModel.countDocuments(filter)
  ]);

  return {
    items: matches.map((m) => ({
      id: m._id.toString(),
      score: m.score,
      evidenceCoverage: m.evidenceCoverage,
      label: m.label,
      reasons: m.reasons,
      warnings: m.warnings,
      contradictionFlags: m.contradictionFlags,
      breakdown: m.breakdown,
      algorithmVersion: m.algorithmVersion,
      evaluatedAt: m.evaluatedAt,
      viewerSide: m.lostReporterId.toString() === userId ? 'lost_owner' : 'found_owner',
      lostReport: m.lostReportId,
      foundReport: m.foundReportId
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getMatchByIdForUser(matchId: string, userId: string, userRole: string) {
  const match = await MatchModel.findById(matchId)
    .populate(
      'lostReportId',
      'title category description primaryColor secondaryColor brand modelName locationZone locationDetail incidentDate status publicImage type reporterId'
    )
    .populate(
      'foundReportId',
      'title category description primaryColor secondaryColor brand modelName locationZone locationDetail incidentDate custodyLocation status publicImage type reporterId'
    )
    .lean();

  if (!match) {
    throw new NotFoundError('Match record not found');
  }

  const isParticipant =
    match.lostReporterId.toString() === userId || match.foundReporterId.toString() === userId;

  if (!isParticipant && userRole !== 'admin') {
    throw new ForbiddenError('You are not authorized to inspect this match');
  }

  return {
    id: match._id.toString(),
    score: match.score,
    evidenceCoverage: match.evidenceCoverage,
    label: match.label,
    reasons: match.reasons,
    warnings: match.warnings,
    contradictionFlags: match.contradictionFlags,
    breakdown: match.breakdown,
    algorithmVersion: match.algorithmVersion,
    evaluatedAt: match.evaluatedAt,
    viewerSide:
      match.lostReporterId.toString() === userId
        ? 'lost_owner'
        : match.foundReporterId.toString() === userId
          ? 'found_owner'
          : 'admin',
    lostReport: match.lostReportId,
    foundReport: match.foundReportId
  };
}

export async function dismissMatch(matchId: string, userId: string) {
  const match = await MatchModel.findById(matchId);
  if (!match) throw new NotFoundError('Match record not found');

  if (match.lostReporterId.toString() === userId) {
    match.dismissedByLostOwner = true;
  } else if (match.foundReporterId.toString() === userId) {
    match.dismissedByFoundOwner = true;
  } else {
    throw new ForbiddenError('You cannot dismiss a match you do not own');
  }

  await match.save();
  return { id: match._id.toString(), dismissed: true };
}
