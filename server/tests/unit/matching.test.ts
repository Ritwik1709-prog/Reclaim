import { describe, expect, it } from 'vitest';
import { DEFAULT_MATCHING_CONFIG, scoreReportPair } from '../../src/services/matchingService.js';
import { normalizeColor, normalizeText, tokenize } from '../../src/utils/textNormalization.js';

describe('Text Normalization & Tokenization', () => {
  it('normalizes whitespace, case, and punctuation', () => {
    expect(normalizeText('  Sony WH-1000XM5!! (Black)  ')).toBe('sony wh 1000xm5 black');
  });

  it('removes stop words and short tokens', () => {
    const tokens = tokenize('My black wireless headphones in the library near desk');
    expect(tokens).toContain('black');
    expect(tokens).toContain('wireless');
    expect(tokens).toContain('headphones');
    expect(tokens).not.toContain('the');
    expect(tokens).not.toContain('in');
  });

  it('maps color aliases to canonical families', () => {
    expect(normalizeColor('Matte Black').family).toBe('black');
    expect(normalizeColor('Navy Blue').family).toBe('blue');
    expect(normalizeColor('Charcoal').family).toBe('gray');
  });
});

describe('Deterministic Matching Engine', () => {
  const baseLost = {
    category: 'electronics' as const,
    title: 'Sony WH-1000XM5 Wireless Headphones',
    description: 'Matte black over-ear wireless noise cancelling headphones in grey case.',
    primaryColor: 'black',
    brand: 'Sony',
    modelName: 'WH-1000XM5',
    locationZone: 'Main Library',
    locationDetail: 'Second floor study desk',
    incidentDate: new Date('2026-10-10T10:00:00Z')
  };

  it('produces a strong bounded match for highly compatible lost and found reports', () => {
    const found = {
      category: 'electronics' as const,
      title: 'Black Sony Noise Cancelling Headphones',
      description: 'Found matte black Sony over-ear wireless headphones in charcoal zip case.',
      primaryColor: 'matte black',
      brand: 'Sony',
      modelName: 'WH-1000XM5',
      locationZone: 'Main Library',
      locationDetail: 'Level 2 study tables',
      incidentDate: new Date('2026-10-10T14:00:00Z')
    };

    const res = scoreReportPair(baseLost, found);
    expect(res.eligible).toBe(true);
    expect(res.label).toBe('strong');
    expect(res.score).toBeGreaterThanOrEqual(DEFAULT_MATCHING_CONFIG.thresholds.strong);
    expect(res.score).toBeLessThanOrEqual(100);
    expect(res.evidenceCoverage).toBe(100);
    expect(res.contradictionFlags).toHaveLength(0);
    expect(res.reasons.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects incompatible item categories immediately', () => {
    const foundWallet = {
      ...baseLost,
      category: 'wallets' as const,
      title: 'Black leather wallet',
      description: 'Black leather wallet found in library'
    };

    const res = scoreReportPair(baseLost, foundWallet);
    expect(res.eligible).toBe(false);
    expect(res.score).toBe(0);
    expect(res.label).toBe('none');
    expect(res.contradictionFlags).toContain('INCOMPATIBLE_CATEGORY');
  });

  it('downgrades contradictory known model information', () => {
    const foundDifferentModel = {
      ...baseLost,
      modelName: 'WH-CH520',
      incidentDate: new Date('2026-10-10T15:00:00Z')
    };

    const res = scoreReportPair(baseLost, foundDifferentModel);
    expect(res.contradictionFlags).toContain('CONTRADICTORY_MODEL');
    expect(res.label).not.toBe('strong');
    expect(res.score).toBeLessThan(DEFAULT_MATCHING_CONFIG.thresholds.strong);
  });

  it('flags and downgrades implausible chronology when found >24h before lost', () => {
    const foundTooEarly = {
      ...baseLost,
      incidentDate: new Date('2026-10-08T08:00:00Z')
    };

    const res = scoreReportPair(baseLost, foundTooEarly);
    expect(res.contradictionFlags).toContain('IMPLAUSIBLE_CHRONOLOGY');
    expect(res.label).not.toBe('strong');
  });

  it('does not award free points for missing attributes and tracks evidence coverage', () => {
    const sparseLost = {
      category: 'electronics' as const,
      title: 'Wireless Headphones',
      description: 'Lost wireless headphones near library.',
      primaryColor: 'black',
      locationZone: 'Main Library',
      locationDetail: 'Floor 2',
      incidentDate: new Date('2026-10-10T10:00:00Z')
    };
    const sparseFound = {
      category: 'electronics' as const,
      title: 'Headphones found',
      description: 'Found headphones at library.',
      primaryColor: 'black',
      locationZone: 'Main Library',
      locationDetail: 'Floor 2',
      incidentDate: new Date('2026-10-10T12:00:00Z')
    };

    const res = scoreReportPair(sparseLost, sparseFound);
    expect(res.evidenceCoverage).toBe(85); // Missing 15% brandModel weight
    const brandBreakdown = res.breakdown.find((b) => b.dimension === 'brandModel');
    expect(brandBreakdown?.status).toBe('missing');
    expect(brandBreakdown?.weightedPoints).toBe(0);
  });

  it('respects custom threshold configuration', () => {
    const found = {
      ...baseLost,
      description: 'Black Sony wireless headphones found near reading room.',
      locationDetail: 'First floor hallway',
      incidentDate: new Date('2026-10-10T14:00:00Z')
    };
    const strictConfig = {
      ...DEFAULT_MATCHING_CONFIG,
      thresholds: { strong: 95, possible: 60, weak: 30 }
    };
    const res = scoreReportPair(baseLost, found, strictConfig);
    expect(res.score).toBeGreaterThanOrEqual(60);
    expect(res.score).toBeLessThan(95);
    expect(res.label).toBe('possible');
  });
});
