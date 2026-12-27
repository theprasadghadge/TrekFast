import crypto from "node:crypto";
import Otp from "../model/Otp.js";
import { config } from "../config.js";
import { ApiError } from "./apiError.js";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

function hashCode(code) {
  return crypto.createHash("sha256").update(`${code}:${config.otpPepper}`).digest("hex");
}

function safeEqualHex(a, b) {
  const bufA = Buffer.from(String(a), "hex");
  const bufB = Buffer.from(String(b), "hex");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates and stores a hashed OTP for (email, purpose).
 * Throws 429 when called again within the resend cooldown.
 */
export async function createOtp(email, purpose) {
  const now = Date.now();
  const existing = await Otp.findOne({ email, purpose });

  if (existing && now - new Date(existing.lastSentAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
    const retryAfter = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - new Date(existing.lastSentAt).getTime())) / 1000);
    throw new ApiError(429, `Please wait ${retryAfter} second(s) before requesting another OTP.`);
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(now + OTP_TTL_MS);

  await Otp.findOneAndUpdate(
    { email, purpose },
    { email, purpose, codeHash: hashCode(code), expiresAt, verified: false, attempts: 0, lastSentAt: new Date(now) },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return { code, expiresAt };
}

/**
 * Returns { ok, message, retryAfter? }. Marks the OTP as verified on success.
 */
export async function verifyOtp(email, code, purpose) {
  const record = await Otp.findOne({ email, purpose });
  if (!record) return { ok: false, message: "OTP not requested or already used. Please request a new OTP." };

  if (record.expiresAt.getTime() < Date.now()) {
    await Otp.deleteOne({ _id: record._id });
    return { ok: false, message: "OTP expired. Please request a new one." };
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await Otp.deleteOne({ _id: record._id });
    return { ok: false, message: "Too many incorrect attempts. Please request a new OTP." };
  }

  const trimmed = String(code ?? "").trim();
  if (!/^\d{6}$/.test(trimmed) || !safeEqualHex(hashCode(trimmed), record.codeHash)) {
    record.attempts += 1;
    await record.save();
    return { ok: false, message: "Invalid OTP." };
  }

  record.verified = true;
  record.attempts = 0;
  await record.save();
  return { ok: true, message: "OTP Verified" };
}

export async function hasVerifiedOtp(email, purpose) {
  const record = await Otp.findOne({ email, purpose, verified: true, expiresAt: { $gt: new Date() } });
  return Boolean(record);
}

/** Atomically consumes a verified, unexpired OTP. Returns true only once. */
export async function consumeVerifiedOtp(email, purpose) {
  const record = await Otp.findOneAndDelete({
    email,
    purpose,
    verified: true,
    expiresAt: { $gt: new Date() },
  });
  return Boolean(record);
}

export async function clearOtp(email, purpose) {
  await Otp.deleteOne({ email, purpose });
}

export function otpExpiryMinutes() {
  return Math.round(OTP_TTL_MS / 60000);
}
