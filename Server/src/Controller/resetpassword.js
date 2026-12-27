import bcrypt from "bcryptjs";
import User from "../model/UserRegModel.js";
import Organizer from "../model/Organizer.js";
import { sendMail, isMailConfigured, allowOtpFallback } from "../utils/mailer.js";
import { createOtp, verifyOtp, hasVerifiedOtp, clearOtp, otpExpiryMinutes } from "../utils/otp.js";
import { ApiError } from "../utils/apiError.js";
import { escapeHtml, requireEmail, requirePassword } from "../utils/helpers.js";

function normalizeUserType(userType) {
  return userType === "organizer" ? "organizer" : userType === "trekker" ? "trekker" : null;
}

async function findAccount(email, userType) {
  if (userType === "organizer") return Organizer.findOne({ email });
  return User.findOne({ email });
}

// ===== STEP 1: Send Reset OTP =====
export const sendResetOTP = async (req, res) => {
  const email = requireEmail(req.body.email, "Email");
  const userType = normalizeUserType(req.body.userType || "trekker");
  if (!userType) throw new ApiError(400, "Invalid account type.");

  const user = await findAccount(email, userType);
  const genericMessage = "If an account exists with this email, an OTP has been sent.";

  // Do not reveal whether an account exists for this email/type.
  if (!user) {
    return res.status(200).json({ message: genericMessage });
  }

  const { code } = await createOtp(email, "reset");
  const minutes = otpExpiryMinutes();

  let mailSent = false;
  if (isMailConfigured()) {
    try {
      await sendMail({
        to: email,
        subject: "Password Reset OTP - TrekFast",
        text: `Hi ${user.firstName},\n\nYour OTP to reset your password is: ${code}\n\nThis OTP is valid for ${minutes} minutes.\n\nIf you didn't request this, please ignore this email.\n\nTrekFast Team`,
        html: `<p>Hi ${escapeHtml(user.firstName)},</p>
               <p>Your OTP to reset your password is: <b style="font-size:20px;letter-spacing:3px">${code}</b></p>
               <p>This OTP is valid for ${minutes} minutes.</p>
               <p>If you didn't request this, please ignore this email.</p>
               <p>TrekFast Team</p>`,
      });
      mailSent = true;
    } catch (mailErr) {
      console.error("Send reset OTP mail error:", mailErr.message);
    }
  }

  if (mailSent) {
    return res.status(200).json({ message: "OTP sent to your email!" });
  }

  if (allowOtpFallback()) {
    return res.status(200).json({
      message: "Email service is not configured. Use the OTP below.",
      otp: code,
      devMode: true,
    });
  }

  await clearOtp(email, "reset");
  return res.status(503).json({
    message: "Email service is not configured. Please try again later.",
  });
};

// ===== STEP 2: Verify Reset OTP =====
export const verifyResetOTP = async (req, res) => {
  const email = requireEmail(req.body.email, "Email");
  const otp = String(req.body.otp || "").trim();
  if (!otp) return res.status(400).json({ message: "OTP is required" });

  const result = await verifyOtp(email, otp, "reset");
  if (!result.ok) return res.status(400).json({ message: result.message });
  return res.status(200).json({ message: "OTP Verified" });
};

// ===== STEP 3: Reset Password =====
export const resetPassword = async (req, res) => {
  const email = requireEmail(req.body.email, "Email");
  const newPassword = requirePassword(req.body.newPassword, "Password");
  const userType = normalizeUserType(req.body.userType || "trekker");
  if (!userType) throw new ApiError(400, "Invalid account type.");

  const verified = await hasVerifiedOtp(email, "reset");
  if (!verified) {
    throw new ApiError(400, "Please verify OTP first.");
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);
  const Model = userType === "organizer" ? Organizer : User;
  const updated = await Model.findOneAndUpdate({ email }, { password: hashedPassword });
  if (!updated) throw new ApiError(404, "Account not found.");

  await clearOtp(email, "reset");
  return res.status(200).json({ message: "Password reset successfully!" });
};
