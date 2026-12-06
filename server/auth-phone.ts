/**
 * Phone OTP (SMS one-time passcode) issuance and verification.
 *
 * - Codes are 6 digits, stored only as HMAC-SHA256 hashes (never plaintext).
 * - TTL 5 minutes, max 5 verification attempts per code, 60s resend cooldown,
 *   max 3 fresh codes per phone per 10 minutes.
 * - Delivery: Twilio when TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM
 *   are set. In non-production without Twilio, the code is logged server-side
 *   and exposed through a dev-only endpoint so the full flow stays testable
 *   end-to-end without spending SMS credits. Production without Twilio fails
 *   closed with 503 — the UI shows an honest error instead of pretending.
 */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { getJwtSecret, isProduction } from "./env.js";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ISSUES_PER_WINDOW = 3;
const ISSUE_WINDOW_MS = 10 * 60 * 1000;

export function normalizePhone(input: string): string | null {
  const trimmed = input.trim().replace(/[\s()-]/g, "");
  if (!/^\+[1-9]\d{6,14}$/.test(trimmed)) return null;
  return trimmed;
}

type OtpRecord = {
  phone: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  issuedAt: number;
  issueTimes: number[];
};

function hashCode(code: string): string {
  return createHmac("sha256", getJwtSecret()).update(`otp:${code}`).digest("hex");
}

export class OtpStore {
  private records = new Map<string, OtpRecord>();

  /** Returns the plaintext code to deliver, or a retry-after in ms. */
  issue(phone: string, now = Date.now()): { code: string } | { retryAfterMs: number } {
    const existing = this.records.get(phone);
    const issueTimes = (existing?.issueTimes ?? []).filter((t) => now - t < ISSUE_WINDOW_MS);
    if (issueTimes.length >= OTP_MAX_ISSUES_PER_WINDOW) {
      const oldest = issueTimes[0];
      return { retryAfterMs: ISSUE_WINDOW_MS - (now - oldest) };
    }
    if (existing && now < existing.issuedAt + OTP_RESEND_COOLDOWN_MS && now < existing.expiresAt) {
      return { retryAfterMs: existing.issuedAt + OTP_RESEND_COOLDOWN_MS - now };
    }
    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    this.records.set(phone, {
      phone,
      codeHash: hashCode(code),
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      issuedAt: now,
      issueTimes: [...issueTimes, now],
    });
    return { code };
  }

  /** true = verified (record consumed), false = wrong code, throws when expired/locked. */
  verify(phone: string, code: string, now = Date.now()): boolean {
    const record = this.records.get(phone);
    if (!record) return false;
    if (now > record.expiresAt) {
      this.records.delete(phone);
      throw new Error("otp_expired");
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      this.records.delete(phone);
      throw new Error("otp_too_many_attempts");
    }
    record.attempts += 1;
    const provided = Buffer.from(hashCode(code.trim()));
    const expected = Buffer.from(record.codeHash);
    const matches = provided.length === expected.length && timingSafeEqual(provided, expected);
    if (matches) {
      this.records.delete(phone);
      return true;
    }
    return false;
  }

  /** Remaining validity in ms (for UI countdowns); 0 when absent/expired. */
  ttlMs(phone: string, now = Date.now()): number {
    const record = this.records.get(phone);
    if (!record) return 0;
    return Math.max(0, record.expiresAt - now);
  }

  resendCooldownMs(phone: string, now = Date.now()): number {
    const record = this.records.get(phone);
    if (!record) return 0;
    return Math.max(0, record.issuedAt + OTP_RESEND_COOLDOWN_MS - now);
  }
}

export type SmsAdapter = { name: string; send(phone: string, message: string): Promise<void> };

const devCodes = new Map<string, string>();

function twilioAdapter(): SmsAdapter | null {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM?.trim() || process.env.TWILIO_PHONE_NUMBER?.trim();
  if (!sid || !token || !from) return null;
  return {
    name: "twilio",
    async send(phone, message) {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
      const body = new URLSearchParams({ To: phone, From: from, Body: message });
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
      if (!response.ok) throw new Error(`twilio_send_failed_${response.status}`);
    },
  };
}

function devAdapter(): SmsAdapter {
  return {
    name: "dev-console",
    async send(phone, message) {
      const code = message.match(/(\d{6})/)?.[1] ?? "";
      devCodes.set(phone, code);
      // Never log the code in production; this adapter is only used when NODE_ENV !== production.
      console.warn(`[auth:phone] dev SMS to ${phone}: ${message}`);
    },
  };
}

export function getSmsAdapter(): SmsAdapter | null {
  return twilioAdapter() ?? (isProduction() ? null : devAdapter());
}

export function smsProviderName(): "twilio" | "dev" | "none" {
  if (twilioAdapter()) return "twilio";
  return isProduction() ? "none" : "dev";
}

/** Dev-only retrieval of the last issued code; gated hard to non-production. */
export function getDevCode(phone: string): string | null {
  if (isProduction()) return null;
  return devCodes.get(phone) ?? null;
}

export function otpMessageAr(code: string): string {
  return `رمز دخول منصة يا رسول الله ﷺ هو: ${code}. صالح لمدة 5 دقائق. لا تشاركه مع أحد.`;
}
