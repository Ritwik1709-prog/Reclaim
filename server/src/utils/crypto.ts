import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Generates an unambiguous single-use 8-character alphanumeric recovery code
 * (excluding easily confused characters 0/O, 1/I/L).
 */
export function generateRecoveryCode(): string {
  const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) {
    const b = bytes[i] ?? 0;
    code += alphabet[b % alphabet.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function normalizeVerificationAnswer(answer: string): string {
  return answer
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hmacVerificationAnswer(
  reportId: string,
  promptId: string,
  rawAnswer: string,
  secret = env.VERIFICATION_HMAC_SECRET
): string {
  const normalized = normalizeVerificationAnswer(rawAnswer);
  return crypto
    .createHmac('sha256', secret)
    .update(`${reportId}:${promptId}:${normalized}`, 'utf8')
    .digest('hex');
}

export function timingSafeHexEqual(hexA: string, hexB: string): boolean {
  if (hexA.length !== hexB.length || hexA.length === 0) return false;
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface EncryptedPayload {
  iv: string;
  authTag: string;
  ciphertext: string;
}

export function encryptEvidence(
  plaintext: string,
  hexKey = env.EVIDENCE_ENCRYPTION_KEY
): EncryptedPayload {
  const key = Buffer.from(hexKey, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex')
  };
}

export function decryptEvidence(
  payload: EncryptedPayload,
  hexKey = env.EVIDENCE_ENCRYPTION_KEY
): string {
  const key = Buffer.from(hexKey, 'hex');
  const iv = Buffer.from(payload.iv, 'hex');
  const authTag = Buffer.from(payload.authTag, 'hex');
  const ciphertext = Buffer.from(payload.ciphertext, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
