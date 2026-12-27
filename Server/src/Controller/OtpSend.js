import { sendMail, isMailConfigured, allowOtpFallback } from "../utils/mailer.js";
import { createOtp, verifyOtp, consumeVerifiedOtp as consumeOtp, clearOtp, otpExpiryMinutes } from "../utils/otp.js";
import { requireEmail } from "../utils/helpers.js";

/** Re-exported for registration controllers. */
export const consumeVerifiedOTP = (email) => consumeOtp(email, "register");

// Send OTP for registration
export const sendOTP = async (req, res) => {
  const email = requireEmail(req.body.email, "Email");
  const { code } = await createOtp(email, "register");
  const minutes = otpExpiryMinutes();

  let mailSent = false;
  if (isMailConfigured()) {
    try {
      await sendMail({
        to: email,
        subject: "Your OTP Code for TrekFast",
        text: `Your OTP is: ${code}\n\nThis OTP is valid for ${minutes} minutes.`,
        html: `<p>Your OTP is: <b style="font-size:20px;letter-spacing:3px">${code}</b></p>
               <p>This OTP is valid for ${minutes} minutes.</p>`,
      });
      mailSent = true;
    } catch (err) {
      console.error("sendOTP mail error:", err.message);
    }
  }

  if (mailSent) {
    return res.json({ message: "OTP sent to your email." });
  }

  // Fallback for local development / demo environments without an email provider.
  if (allowOtpFallback()) {
    return res.json({
      message: "Email service is not configured. Use the OTP below.",
      otp: code,
      devMode: true,
    });
  }

  await clearOtp(email, "register");
  return res.status(503).json({
    error: "Email service is not configured. Please try again later.",
  });
};

// Verify OTP for registration
export const verifyOTP = async (req, res) => {
  const email = requireEmail(req.body.email, "Email");
  const otp = String(req.body.otp || "").trim();
  if (!otp) return res.status(400).json({ error: "OTP is required" });

  const result = await verifyOtp(email, otp, "register");
  if (!result.ok) return res.status(400).json({ error: result.message });
  return res.json({ message: "OTP Verified", email });
};
