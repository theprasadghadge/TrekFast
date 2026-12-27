import { sendMail, isMailConfigured, allowOtpFallback } from "../utils/mailer.js";

/**
 * Per-email OTP store.
 *   email -> { otp, expiry, verified }
 *
 * Note: this lives in memory, so it resets when the server restarts.
 * For the current project scope that is enough, and it is far safer
 * than the old single global OTP that every user shared.
 */
const otpStore = new Map();
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function makeOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Send OTP
export const sendOTP = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }

  const otp = makeOtp();
  otpStore.set(email, { otp, expiry: Date.now() + OTP_TTL_MS, verified: false });

  let mailSent = false;
  try {
    if (isMailConfigured()) {
      await sendMail({
        to: email,
        subject: "Your OTP Code For TrekFast",
        text: `Your OTP is: ${otp}\n\nThis OTP is valid for 10 minutes.`,
        html: `<p>Your OTP is: <b style="font-size:20px;letter-spacing:3px">${otp}</b></p>
               <p>This OTP is valid for 10 minutes.</p>`,
      });
      mailSent = true;
    }
  } catch (err) {
    console.error("sendOTP mail error:", err.message);
  }

  if (mailSent) {
    return res.json({ message: "OTP sent to your email." });
  }

  // Fallback: no email provider configured (or send failed).
  // Return the OTP so registration / login flows still work.
  // Email is the safe, real-world path; this keeps the project usable
  // on Render's free plan until BREVO_API_KEY is added.
  if (allowOtpFallback()) {
    return res.json({
      message: "Email service is not configured. Use the OTP below.",
      otp,
      devMode: true,
    });
  }

  otpStore.delete(email);
  return res.status(503).json({
    error: "Email service is not configured. Please try again later.",
  });
};

// Verify OTP
export const verifyOTP = (req, res) => {
  const email = normalizeEmail(req.body.email);
  const otp = String(req.body.otp || "").trim();

  if (!otp) {
    return res.status(400).json({ error: "OTP is required" });
  }

  // If an email is supplied, check only that email. Otherwise check any
  // pending OTP (kept for backwards compatibility with older clients).
  const keys = email ? [email] : [...otpStore.keys()];

  for (const key of keys) {
    const record = otpStore.get(key);
    if (!record) continue;

    if (Date.now() > record.expiry) {
      otpStore.delete(key);
      continue;
    }

    if (record.otp === otp) {
      record.verified = true;
      return res.json({ message: "OTP Verified", email: key });
    }
  }

  return res.status(400).json({ error: "Invalid or expired OTP" });
};

/** Used by Register / OrganizerReg to enforce that the OTP was verified. */
export function consumeVerifiedOTP(email) {
  const key = normalizeEmail(email);
  const record = otpStore.get(key);
  if (!record || !record.verified) return false;
  if (Date.now() > record.expiry) {
    otpStore.delete(key);
    return false;
  }
  otpStore.delete(key); // one-time use
  return true;
}
