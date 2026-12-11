import { describe, expect, it } from 'vitest';
import { assertClaimTransition, assertReportTransition } from '../../src/services/stateMachine.js';
import { detectImageSignature } from '../../src/services/storageService.js';
import {
  decryptEvidence,
  encryptEvidence,
  generateRecoveryCode,
  hmacVerificationAnswer,
  normalizeVerificationAnswer,
  timingSafeHexEqual
} from '../../src/utils/crypto.js';
import {
  composeApprovalContactPayloads,
  normalizePhoneDigits
} from '../../src/services/contactNotificationService.js';
import { evaluateVerificationAnswer } from '../../src/utils/answerMatcher.js';
import { ConflictError } from '../../src/utils/errors.js';

describe('Confidential Ownership Verification Crypto', () => {
  it('normalizes answers case-insensitively and removes punctuation', () => {
    expect(normalizeVerificationAnswer('  SpaceCraft!  ')).toBe('spacecraft');
    expect(normalizeVerificationAnswer('Green   Velcro-Tie')).toBe('green velcro tie');
  });

  it('verifies matching normalized answers with HMAC and rejects mismatches', () => {
    const expected = hmacVerificationAnswer('rep123', 'p1', 'Silver Spacecraft');
    const validAttempt = hmacVerificationAnswer('rep123', 'p1', '  silver   spacecraft! ');
    const wrongAttempt = hmacVerificationAnswer('rep123', 'p1', 'blue dragon');
    const crossReportAttempt = hmacVerificationAnswer('rep999', 'p1', 'Silver Spacecraft');

    expect(timingSafeHexEqual(expected, validAttempt)).toBe(true);
    expect(timingSafeHexEqual(expected, wrongAttempt)).toBe(false);
    expect(timingSafeHexEqual(expected, crossReportAttempt)).toBe(false);
  });

  it('encrypts and decrypts private evidence using AES-256-GCM and rejects tampering', () => {
    const secretText = 'Serial ends in 9482; small dent on bottom corner.';
    const encrypted = encryptEvidence(secretText);
    expect(encrypted.ciphertext).not.toContain('9482');
    expect(decryptEvidence(encrypted)).toBe(secretText);

    const tampered = {
      ...encrypted,
      ciphertext:
        (encrypted.ciphertext.startsWith('0') ? '1' : '0') + encrypted.ciphertext.slice(1)
    };
    expect(() => decryptEvidence(tampered)).toThrow();
  });

  it('generates formatted 8-character single-use recovery codes', () => {
    const code = generateRecoveryCode();
    expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
  });
});

describe('Claim & Report State Machine', () => {
  it('allows valid claim transitions', () => {
    expect(() => assertClaimTransition('submitted', 'under_review')).not.toThrow();
    expect(() => assertClaimTransition('submitted', 'approved')).not.toThrow();
    expect(() => assertClaimTransition('approved', 'completed')).not.toThrow();
    expect(() => assertClaimTransition('disputed', 'rejected')).not.toThrow();
  });

  it('blocks invalid and terminal claim transitions', () => {
    expect(() => assertClaimTransition('completed', 'approved')).toThrow(ConflictError);
    expect(() => assertClaimTransition('rejected', 'approved')).toThrow(ConflictError);
    expect(() => assertClaimTransition('cancelled', 'submitted')).toThrow(ConflictError);
    expect(() => assertClaimTransition('submitted', 'completed')).toThrow(ConflictError);
  });

  it('validates report state transitions', () => {
    expect(() => assertReportTransition('active', 'claim_pending')).not.toThrow();
    expect(() => assertReportTransition('reserved', 'recovered')).not.toThrow();
    expect(() => assertReportTransition('recovered', 'active')).toThrow(ConflictError);
  });
});

describe('Image Magic-Byte Signature Validation', () => {
  it('accepts valid PNG, JPEG, and WebP headers and rejects SVG/script payloads', () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1]);
    const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webpHeader = Buffer.from('RIFF1234WEBP', 'ascii');
    const svgPayload = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');

    expect(detectImageSignature(pngHeader)).toBe('image/png');
    expect(detectImageSignature(jpgHeader)).toBe('image/jpeg');
    expect(detectImageSignature(webpHeader)).toBe('image/webp');
    expect(detectImageSignature(svgPayload)).toBeNull();
  });
});

describe('Smart Semantic, Synonym & Typo-Tolerant Answer Matcher', () => {
  it('matches absence phrases and synonyms against "none"', () => {
    for (const candidate of [
      'Nothing was there',
      'No sticker',
      'N/A',
      'BLANK',
      'there are no stickers'
    ]) {
      const res = evaluateVerificationAnswer('none', candidate);
      expect(res.matched, `expected "none" to match "${candidate}"`).toBe(true);
      expect(res.matchType).toBe('semantic');
      expect(res.confidence).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('matches exact, typo-tolerant, and contextual answers for Orion and Spacecraft', () => {
    expect(evaluateVerificationAnswer('Orion', 'orion')).toEqual({
      matched: true,
      matchType: 'exact',
      confidence: 1
    });

    const typoOrion = evaluateVerificationAnswer('Orion', 'oroin');
    expect(typoOrion.matched).toBe(true);
    expect(typoOrion.matchType).toBe('fuzzy');

    const contextualOrion = evaluateVerificationAnswer('Orion', 'there is an orion sticker');
    expect(contextualOrion.matched).toBe(true);
    expect(contextualOrion.matchType).toBe('semantic');

    const contextualSpacecraft = evaluateVerificationAnswer(
      'spacecraft',
      'a blue spacecraft sticker'
    );
    expect(contextualSpacecraft.matched).toBe(true);
    expect(contextualSpacecraft.matchType).toBe('semantic');

    const typoSpacecraft = evaluateVerificationAnswer('spacecraft', 'spcecraft');
    expect(typoSpacecraft.matched).toBe(true);
    expect(typoSpacecraft.matchType).toBe('fuzzy');
  });

  it('handles colour and number word aliases while enforcing strictness on numeric PINs', () => {
    expect(evaluateVerificationAnswer('navy', 'dark blue').matched).toBe(true);
    expect(evaluateVerificationAnswer('two', '2').matched).toBe(true);
    expect(evaluateVerificationAnswer('grey', 'gray').matched).toBe(true);

    // Numeric codes/PINs must NEVER fuzzy-match
    expect(evaluateVerificationAnswer('1234', '1235')).toEqual({
      matched: false,
      matchType: 'none',
      confidence: 0
    });

    // Very short tokens (<= 3 chars) must not fuzzy-match
    expect(evaluateVerificationAnswer('cat', 'car').matched).toBe(false);
  });

  it('rejects genuinely conflicting or unrelated answers', () => {
    expect(evaluateVerificationAnswer('blue star', 'red circle').matched).toBe(false);
    expect(evaluateVerificationAnswer('blue star', 'nothing').matched).toBe(false);
    expect(evaluateVerificationAnswer('none', 'blue star').matched).toBe(false);
  });
});

describe('Dual Approval Contact Notification Payloads', () => {
  it('builds tailored finder and claimant messages with WhatsApp deep links and code scoping', () => {
    const payloads = composeApprovalContactPayloads({
      foundReport: {
        id: 'rep1',
        title: 'Sony WH-1000XM5 Headphones',
        description: 'Matte black over-ear headphones in dark grey zip case.',
        custodyLocation: 'Main Library Security Desk'
      },
      finder: {
        fullName: 'Bob Finder',
        email: 'bob@campus.edu',
        phoneNumber: '+91 98765 43211'
      },
      claimant: {
        fullName: 'Alice Owner',
        email: 'alice@campus.edu',
        phoneNumber: '+91 98765 43210'
      },
      recovery: {
        id: 'rec1',
        collectionPoint: 'Main Library Security Desk',
        codeExpiresAt: new Date(Date.now() + 3600_000),
        confirmationCode: 'ABCD-2345'
      }
    });

    expect(normalizePhoneDigits('+91 98765 43211')).toBe('919876543211');
    expect(payloads.finderToClaimantLink).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
    expect(payloads.claimantToFinderLink).toMatch(/^https:\/\/wa\.me\/919876543211\?text=/);

    // Finder message contains claimant's number & reminder, but NOT the claimant's secret confirmation code
    expect(payloads.finderText).toContain('Alice Owner');
    expect(payloads.finderText).toContain('+91 98765 43210');
    expect(payloads.finderText).not.toContain('ABCD-2345');

    // Claimant message contains finder's number, location, and confirmation code
    expect(payloads.claimantText).toContain('Bob Finder');
    expect(payloads.claimantText).toContain('+91 98765 43211');
    expect(payloads.claimantText).toContain('Main Library Security Desk');
    expect(payloads.claimantText).toContain('ABCD-2345');
  });
});
