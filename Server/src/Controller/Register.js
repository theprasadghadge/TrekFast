import bcrypt from "bcryptjs";
import User from "../model/UserRegModel.js";
import Organizer from "../model/Organizer.js";
import { sendMail } from "../utils/mailer.js";
import { ApiError } from "../utils/apiError.js";
import { consumeVerifiedOtp } from "../utils/otp.js";
import { signToken } from "../Middleware/auth.js";
import { escapeHtml, normalizeEmail, requireEmail, requirePassword, requirePhone, requireString } from "../utils/helpers.js";

export const registerUser = async (req, res) => {
  const firstName = requireString(req.body.firstName, "First name", { max: 60 });
  const middleName = requireString(req.body.middleName, "Middle name", { max: 60, optional: true });
  const lastName = requireString(req.body.lastName, "Last name", { max: 60 });
  const mobile = requirePhone(req.body.mobile, "Mobile number");
  const email = requireEmail(req.body.email, "Email");
  const password = requirePassword(req.body.password, "Password");

  const existingUser = await User.findOne({ $or: [{ mobile }, { email }] });
  if (existingUser) {
    throw new ApiError(400, "User with this email or mobile already exists");
  }
  const existingOrganizer = await Organizer.findOne({ $or: [{ mobile }, { email }] });
  if (existingOrganizer) {
    throw new ApiError(400, "An account with this email or mobile already exists");
  }

  const otpVerified = await consumeVerifiedOtp(email, "register");
  if (!otpVerified) {
    throw new ApiError(400, "Please verify your OTP before registering.");
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const newUser = await User.create({
    firstName,
    middleName,
    lastName,
    mobile,
    email,
    password: hashedPassword,
  });

  sendMail({
    to: email,
    subject: "Welcome to TrekFast!",
    text: `Hi ${firstName},\nThank you for registering with TrekFast!\nYour account is now active.\nHappy Trekking!`,
    html: `<p>Hi ${escapeHtml(firstName)},</p><p>Thank you for registering with <strong>TrekFast</strong>!</p><p>Your account is now active. Happy Trekking!</p>`,
  }).catch((emailErr) => console.error("Failed to send welcome email:", emailErr.message));

  const token = signToken({ _id: newUser._id, email: newUser.email, firstName: newUser.firstName, userType: "trekker" });

  res.status(201).json({
    message: "User registered successfully!",
    token,
    name: newUser.firstName || "",
    email: newUser.email,
    userType: "trekker",
  });
};
