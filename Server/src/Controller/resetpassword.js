import bcrypt from "bcryptjs";
import User from "../model/UserRegModel.js";
import Organizer from "../model/Organizer.js";
import { sendMail, isMailConfigured, allowOtpFallback } from "../utils/mailer.js";

// Temporary OTP store { email: { otp, expiry, verified } }
const otpStore = {};

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

// ===== STEP 1: Send Reset OTP =====
export const sendResetOTP = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { userType } = req.body;

  try {
    // Check user exists in correct model (emails are stored lowercase)
    let user;
    if (userType === "organizer") {
      user = await Organizer.findOne({ email });
    } else {
      user = await User.findOne({ email });
    }

    if (!user) {
      return res.status(404).json({ message: "No account found with this email" });
    }

    // Generate 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP with 10 min expiry
    otpStore[email] = {
      otp,
      expiry: Date.now() + 10 * 60 * 1000,
      verified: false,
    };

    let mailSent = false;
    try {
      if (isMailConfigured()) {
        await sendMail({
          to: email,
          subject: "Password Reset OTP - Trek Fast App",
          text: `Hi ${user.firstName},\n\nYour OTP to reset your password is: ${otp}\n\nThis OTP is valid for 10 minutes.\n\nIf you didn't request this, please ignore this email.\n\nTrek Fast App Team`,
          html: `<p>Hi ${user.firstName},</p>
                 <p>Your OTP to reset your password is: <b style="font-size:20px;letter-spacing:3px">${otp}</b></p>
                 <p>This OTP is valid for 10 minutes.</p>
                 <p>If you didn't request this, please ignore this email.</p>
                 <p>Trek Fast App Team</p>`,
        });
        mailSent = true;
      }
    } catch (mailErr) {
      console.error("Send reset OTP mail error:", mailErr.message);
    }

    if (mailSent) {
      return res.status(200).json({ message: "OTP sent to your email!" });
    }

    // Fallback so password reset still works without an email provider.
    if (allowOtpFallback()) {
      return res.status(200).json({
        message: "Email service is not configured. Use the OTP below.",
        otp,
        devMode: true,
      });
    }

    delete otpStore[email];
    return res.status(503).json({
      message: "Email service is not configured. Please try again later.",
    });
  } catch (err) {
    console.error("Send reset OTP error:", err);
    res.status(500).json({ message: "Server error. Try again later." });
  }
};

// ===== STEP 2: Verify Reset OTP =====
export const verifyResetOTP = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { otp } = req.body;

  try {
    const record = otpStore[email];

    if (!record) {
      return res.status(400).json({ message: "OTP not sent or already used" });
    }

    if (Date.now() > record.expiry) {
      delete otpStore[email];
      return res.status(400).json({ message: "OTP expired. Please request a new one" });
    }

    if (record.otp !== String(otp || "").trim()) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    // OTP verified — mark as verified but keep for reset step
    otpStore[email].verified = true;

    res.status(200).json({ message: "OTP Verified" });
  } catch (err) {
    console.error("Verify reset OTP error:", err);
    res.status(500).json({ message: "Server error. Try again later." });
  }
};

// ===== STEP 3: Reset Password =====
export const resetPassword = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { newPassword, userType } = req.body;

  try {
    const record = otpStore[email];

    // Must be verified first
    if (!record || !record.verified) {
      return res.status(400).json({ message: "Please verify OTP first" });
    }

    if (!newPassword || String(newPassword).length <= 6) {
      return res.status(400).json({ message: "Password must be greater than 6 characters" });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update correct model
    if (userType === "organizer") {
      await Organizer.findOneAndUpdate({ email }, { password: hashedPassword });
    } else {
      await User.findOneAndUpdate({ email }, { password: hashedPassword });
    }

    // Clear OTP store
    delete otpStore[email];

    res.status(200).json({ message: "Password reset successfully!" });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ message: "Server error. Try again later." });
  }
};
