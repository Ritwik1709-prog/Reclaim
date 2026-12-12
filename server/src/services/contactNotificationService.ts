import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import type { IEncryptedField } from '../models/PrivateEvidence.js';
import { decryptEvidence } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';

export interface ApprovalContactParticipant {
  fullName: string;
  email?: string;
  phoneNumber?: string;
}

export interface ApprovalContactNotificationInput {
  foundReport: {
    id?: string;
    _id?: { toString(): string };
    title: string;
    description: string;
    custodyLocation?: string;
    locationZone?: string;
  };
  finder: ApprovalContactParticipant;
  claimant: ApprovalContactParticipant;
  recovery: {
    id?: string;
    _id?: { toString(): string };
    collectionPoint?: string;
    codeExpiresAt: Date;
    confirmationCode?: string;
    codeEncrypted?: IEncryptedField;
  };
}

export interface ContactDispatchResult {
  emailSent: boolean;
  whatsappSent: boolean;
  finderWhatsappLink?: string;
  claimantWhatsappLink?: string;
}

export function normalizePhoneDigits(phoneNumber?: string): string | undefined {
  if (!phoneNumber) return undefined;
  const digits = phoneNumber.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length < 10 || digits.length > 15) return undefined;
  return digits;
}

export function buildWhatsAppDeepLink(
  phoneNumber: string | undefined,
  prefillMessage: string
): string | undefined {
  const digits = normalizePhoneDigits(phoneNumber);
  if (!digits) return undefined;
  return `https://wa.me/${digits}?text=${encodeURIComponent(prefillMessage)}`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function resolveConfirmationCode(recovery: ApprovalContactNotificationInput['recovery']): string | undefined {
  if (recovery.confirmationCode) return recovery.confirmationCode;
  if (recovery.codeEncrypted) {
    return decryptEvidence(recovery.codeEncrypted);
  }
  return undefined;
}

export function composeApprovalContactPayloads(input: ApprovalContactNotificationInput) {
  const collectionPoint =
    input.recovery.collectionPoint ||
    input.foundReport.custodyLocation ||
    input.foundReport.locationZone ||
    'Campus Security Desk';
  const confirmationCode = resolveConfirmationCode(input.recovery) || '[View in RECLAIM Recovery]';

  const finderPrefill = `Hi ${input.claimant.fullName}, your RECLAIM ownership claim for "${input.foundReport.title}" was approved! Let's coordinate meetup at ${collectionPoint}.`;
  const claimantPrefill = `Hi ${input.finder.fullName}, I am the verified owner for "${input.foundReport.title}" on RECLAIM. Let's coordinate pickup at ${collectionPoint}.`;

  // Link given to the finder opens a chat with the claimant
  const finderToClaimantLink = buildWhatsAppDeepLink(input.claimant.phoneNumber, finderPrefill);
  // Link given to the claimant opens a chat with the finder
  const claimantToFinderLink = buildWhatsAppDeepLink(input.finder.phoneNumber, claimantPrefill);

  const finderText = [
    `RECLAIM — Verified Ownership Claim Approved`,
    ``,
    `Item: ${input.foundReport.title}`,
    `Description: ${input.foundReport.description}`,
    `Collection Point: ${collectionPoint}`,
    ``,
    `Claimant Name: ${input.claimant.fullName}`,
    `Claimant Phone: ${input.claimant.phoneNumber || 'Not provided'}`,
    finderToClaimantLink ? `Message Claimant on WhatsApp: ${finderToClaimantLink}` : '',
    ``,
    `Important: When meeting to hand over the item, ask the claimant for their single-use handover confirmation code and enter it on your RECLAIM Recovery & Handover page.`
  ]
    .filter(Boolean)
    .join('\n');

  const claimantText = [
    `RECLAIM — Ownership Verified & Claim Approved`,
    ``,
    `Item: ${input.foundReport.title}`,
    `Description: ${input.foundReport.description}`,
    `Collection / Custody Location: ${collectionPoint}`,
    `Single-Use Handover Code: ${confirmationCode}`,
    ``,
    `Finder Name: ${input.finder.fullName}`,
    `Finder Phone: ${input.finder.phoneNumber || 'Not provided'}`,
    claimantToFinderLink ? `Message Finder on WhatsApp: ${claimantToFinderLink}` : '',
    ``,
    `Share your confirmation code only in person once you inspect and receive the item.`
  ]
    .filter(Boolean)
    .join('\n');

  const finderHtml = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111827;">
      <h2>RECLAIM — Claim Approved &amp; Handover Ready</h2>
      <p><strong>Item:</strong> ${escapeHtml(input.foundReport.title)}</p>
      <p><strong>Description:</strong> ${escapeHtml(input.foundReport.description)}</p>
      <p><strong>Collection Point:</strong> ${escapeHtml(collectionPoint)}</p>
      <hr />
      <p><strong>Claimant:</strong> ${escapeHtml(input.claimant.fullName)}</p>
      <p><strong>Contact Phone:</strong> ${escapeHtml(input.claimant.phoneNumber || 'Not provided')}</p>
      ${finderToClaimantLink
      ? `<p><a href="${escapeHtml(finderToClaimantLink)}" style="display:inline-block;padding:10px 16px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:6px;">Message Claimant on WhatsApp</a></p>`
      : ''
    }
      <p><strong>Reminder:</strong> Ask the claimant for their single-use handover confirmation code when meeting and confirm the return in RECLAIM.</p>
    </div>
  `.trim();

  const claimantHtml = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111827;">
      <h2>RECLAIM — Ownership Verified &amp; Claim Approved</h2>
      <p><strong>Item:</strong> ${escapeHtml(input.foundReport.title)}</p>
      <p><strong>Description:</strong> ${escapeHtml(input.foundReport.description)}</p>
      <p><strong>Collection / Custody Location:</strong> ${escapeHtml(collectionPoint)}</p>
      <p style="padding:12px;background:#ecfdf5;border:1px solid #10b981;border-radius:6px;">
        <strong>Single-Use Handover Confirmation Code:</strong>
        <span style="font-family:monospace;font-size:18px;letter-spacing:2px;">${escapeHtml(confirmationCode)}</span>
      </p>
      <hr />
      <p><strong>Finder:</strong> ${escapeHtml(input.finder.fullName)}</p>
      <p><strong>Contact Phone:</strong> ${escapeHtml(input.finder.phoneNumber || 'Not provided')}</p>
      ${claimantToFinderLink
      ? `<p><a href="${escapeHtml(claimantToFinderLink)}" style="display:inline-block;padding:10px 16px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:6px;">Message Finder on WhatsApp</a></p>`
      : ''
    }
      <p>Keep your confirmation code private until you meet in person to collect your item.</p>
    </div>
  `.trim();

  return {
    finderText,
    finderHtml,
    claimantText,
    claimantHtml,
    finderToClaimantLink,
    claimantToFinderLink
  };
}

async function sendWhatsAppCloudMessage(toDigits: string, body: string): Promise<boolean> {
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    return false;
  }

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID)}/messages`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: toDigits,
      type: 'text',
      text: {
        preview_url: false,
        body
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`WhatsApp Cloud API returned ${response.status}: ${errText.slice(0, 200)}`);
  }

  return true;
}

export function isEmailDeliveryConfigured(): boolean {
  return Boolean(env.BREVO_API_KEY) || Boolean(env.SMTP_USER && env.SMTP_PASS);
}

function createEmailTransporter() {
  if (!env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST || 'smtp.gmail.com',
    port: env.SMTP_PORT || 587,
    secure: (env.SMTP_PORT || 587) === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS
    }
  });
}

async function sendViaBrevo(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const apiKey = env.BREVO_API_KEY;
  if (!apiKey) return;

  const senderEmail = env.BREVO_SENDER_EMAIL || env.SMTP_USER;
  if (!senderEmail) {
    throw new Error('BREVO_SENDER_EMAIL is required when BREVO_API_KEY is set');
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      sender: { name: 'RECLAIM', email: senderEmail },
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
      textContent: input.text
    })
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
  }
}

export async function dispatchTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  if (env.BREVO_API_KEY) {
    await sendViaBrevo(input);
    return true;
  }

  const transporter = createEmailTransporter();
  if (!transporter) {
    return false;
  }

  const from = env.SMTP_FROM || env.SMTP_USER;
  await transporter.sendMail({
    from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html
  });

  return true;
}

async function sendOtpEmail(input: {
  to: string;
  fullName: string;
  otp: string;
  expiresMinutes: number;
  subject: string;
  heading: string;
  introText: string;
  ignoreText: string;
}): Promise<boolean> {
  const safeName = escapeHtml(input.fullName);
  const safeOtp = escapeHtml(input.otp);
  const safeHeading = escapeHtml(input.heading);
  const safeIntro = escapeHtml(input.introText);
  const safeIgnore = escapeHtml(input.ignoreText);

  const text = [
    `Hi ${input.fullName},`,
    ``,
    input.introText,
    ``,
    `OTP: ${input.otp}`,
    ``,
    `This OTP expires in ${input.expiresMinutes} minutes and can only be used once.`,
    input.ignoreText
  ].join('\n');

  const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e7e8e9;border-radius:14px;background:#ffffff;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#026d51;">RECLAIM SECURITY</p>
        <h2 style="margin:0 0 12px;font-size:20px;color:#12131a;">${safeHeading}</h2>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#44475b;">
          Hi ${safeName}, ${safeIntro}
        </p>
        <div style="margin:16px 0;padding:14px 18px;border-radius:10px;background:#ebf9f5;border:1px solid #8ee4cf;text-align:center;">
          <span style="font-family:'JetBrains Mono',monospace;font-size:26px;font-weight:700;letter-spacing:0.28em;color:#026d51;">${safeOtp}</span>
        </div>
        <p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#7c7e8c;">
          This code expires in ${input.expiresMinutes} minutes. ${safeIgnore}
        </p>
      </div>
    `.trim();

  return dispatchTransactionalEmail({
    to: input.to,
    subject: input.subject,
    text,
    html
  });
}

export async function sendPasswordResetOtpEmail(input: {
  to: string;
  fullName: string;
  otp: string;
  expiresMinutes: number;
}): Promise<boolean> {
  return sendOtpEmail({
    ...input,
    subject: 'RECLAIM: Your password reset OTP',
    heading: 'Password reset verification',
    introText: 'enter the 6-digit OTP below in the RECLAIM reset password window to continue:',
    ignoreText: 'If you did not request a password reset, you can safely ignore this email.'
  });
}

export async function sendRegistrationOtpEmail(input: {
  to: string;
  fullName?: string;
  otp: string;
  expiresMinutes: number;
}): Promise<boolean> {
  return sendOtpEmail({
    to: input.to,
    fullName: input.fullName?.trim() || 'Campus Member',
    otp: input.otp,
    expiresMinutes: input.expiresMinutes,
    subject: 'RECLAIM: Verify your official college email',
    heading: 'Verify your college email',
    introText: 'enter the 6-digit OTP below on the RECLAIM Create Account page to unlock registration:',
    ignoreText: 'If you did not start creating a RECLAIM account, you can safely ignore this email.'
  });
}

export async function sendApprovalContactMessages(
  input: ApprovalContactNotificationInput
): Promise<ContactDispatchResult> {
  const payloads = composeApprovalContactPayloads(input);
  let emailSent = false;
  let whatsappSent = false;

  // 1. Email dispatch via Brevo HTTPS API (when BREVO_API_KEY is set) or Nodemailer SMTP fallback
  if (isEmailDeliveryConfigured()) {
    try {
      const emailTasks: Promise<boolean>[] = [];

      if (input.finder.email) {
        emailTasks.push(
          dispatchTransactionalEmail({
            to: input.finder.email,
            subject: `RECLAIM: Claim approved for "${input.foundReport.title}" — Coordinate handover`,
            text: payloads.finderText,
            html: payloads.finderHtml
          })
        );
      }
      if (input.claimant.email) {
        emailTasks.push(
          dispatchTransactionalEmail({
            to: input.claimant.email,
            subject: `RECLAIM: Your ownership claim for "${input.foundReport.title}" was approved`,
            text: payloads.claimantText,
            html: payloads.claimantHtml
          })
        );
      }

      if (emailTasks.length > 0) {
        await Promise.all(emailTasks);
        emailSent = true;
      }
    } catch (err) {
      logger.warn('Failed to send approval contact emails; approval remains valid', {
        error: err instanceof Error ? err.message : String(err),
        foundReportId: input.foundReport.id || input.foundReport._id?.toString()
      });
    }
  }

  // 2. Meta WhatsApp Cloud API dispatch when credentials are configured
  if (env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID) {
    try {
      const finderDigits = normalizePhoneDigits(input.finder.phoneNumber);
      const claimantDigits = normalizePhoneDigits(input.claimant.phoneNumber);
      const waTasks: Promise<boolean>[] = [];

      if (finderDigits) {
        waTasks.push(sendWhatsAppCloudMessage(finderDigits, payloads.finderText));
      }
      if (claimantDigits) {
        waTasks.push(sendWhatsAppCloudMessage(claimantDigits, payloads.claimantText));
      }

      if (waTasks.length > 0) {
        await Promise.all(waTasks);
        whatsappSent = true;
      }
    } catch (err) {
      logger.warn('Failed to dispatch WhatsApp Cloud API messages; approval remains valid', {
        error: err instanceof Error ? err.message : String(err),
        foundReportId: input.foundReport.id || input.foundReport._id?.toString()
      });
    }
  }

  return {
    emailSent,
    whatsappSent,
    finderWhatsappLink: payloads.finderToClaimantLink,
    claimantWhatsappLink: payloads.claimantToFinderLink
  };
}

export const contactNotificationService = {
  sendApprovalContactMessages,
  sendPasswordResetOtpEmail,
  sendRegistrationOtpEmail
};
