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
