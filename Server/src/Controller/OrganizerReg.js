import bcrypt from "bcryptjs";
import Organizer from "../model/Organizer.js";
import User from "../model/UserRegModel.js";
import { sendMail } from "../utils/mailer.js";
import { ApiError } from "../utils/apiError.js";
import { consumeVerifiedOtp } from "../utils/otp.js";
import { signToken } from "../Middleware/auth.js";
import { removeUploadedFiles } from "../Middleware/upload.js";
import {
  escapeHtml,
  parseBoolean,
  requireEmail,
  requireInt,
  requirePassword,
  requirePhone,
  requireString,
} from "../utils/helpers.js";

const YES_NO = ["Yes", "No"];
function normalizeYesNo(value, fallback = "No") {
  return YES_NO.includes(value) ? value : fallback;
}

export const registerOrganizer = async (req, res) => {
  const files = req.files || {};
  const filePath = (field) => files[field]?.[0]?.path || files[field]?.[0]?.filename || "";

  try {
    const firstName = requireString(req.body.firstName, "First name", { max: 60 });
    const middleName = requireString(req.body.middleName, "Middle name", { max: 60, optional: true });
    const surname = requireString(req.body.surname, "Surname", { max: 60 });
    const email = requireEmail(req.body.email, "Email");
    const mobile = requirePhone(req.body.mobile, "Mobile number");
    const password = requirePassword(req.body.password, "Password");

    const organizationName = requireString(req.body.organizationName, "Organization name", { max: 150 });
    const experienceYears = requireInt(req.body.experienceYears, "Experience years", { min: 0, max: 80 });
    const address = requireString(req.body.address, "Address", { max: 500 });
    const websiteOrSocial = requireString(req.body.websiteOrSocial, "Website / social link", { max: 300, optional: true });
    const operatingRegion = requireString(req.body.operatingRegion, "Operating region", { max: 200 });

    const emergencyPerson = requireString(req.body.emergencyPerson, "Emergency contact person", { max: 120 });
    const emergencyNumber = requirePhone(req.body.emergencyNumber, "Emergency contact number");
    const safetyCertifications = requireString(req.body.safetyCertifications, "Safety certifications", { max: 2000, optional: true });
    const firstAidAvailable = normalizeYesNo(req.body.firstAidAvailable);
    const medicalSupport = normalizeYesNo(req.body.medicalSupport);

    const termsAccepted = parseBoolean(req.body.termsAccepted, false);
    if (!termsAccepted) throw new ApiError(400, "You must accept the Terms & Conditions.");

    const personalId = filePath("personalId");
    const orgRegistrationDoc = filePath("orgRegistrationDoc");
    const experienceProof = filePath("experienceProof");
    if (!personalId) throw new ApiError(400, "Personal ID document is required.");
    if (!orgRegistrationDoc) throw new ApiError(400, "Organization registration document is required.");

    const existingOrganizer = await Organizer.findOne({ $or: [{ email }, { mobile }] });
    if (existingOrganizer) {
      throw new ApiError(400, "Organizer with this email or mobile already exists");
    }
    const existingUser = await User.findOne({ $or: [{ email }, { mobile }] });
    if (existingUser) {
      throw new ApiError(400, "An account with this email or mobile already exists");
    }

    const otpVerified = await consumeVerifiedOtp(email, "register");
    if (!otpVerified) {
      throw new ApiError(400, "Please verify your OTP before registering.");
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newOrganizer = await Organizer.create({
      firstName,
      middleName,
      surname,
      email,
      mobile,
      password: hashedPassword,
      organizationName,
      experienceYears,
      address,
      websiteOrSocial,
      operatingRegion,
      emergencyPerson,
      emergencyNumber,
      safetyCertifications,
      firstAidAvailable,
      medicalSupport,
      personalId,
      orgRegistrationDoc,
      experienceProof,
      termsAccepted,
    });

    sendMail({
      to: email,
      subject: "Welcome to TrekFast as an Organizer!",
      html: `
        <h2>Welcome, ${escapeHtml(firstName)} ${escapeHtml(surname)}!</h2>
        <p>We are thrilled to have you join the <strong>TrekFast</strong> platform as an organizer.</p>
        <p>With your experience of <strong>${escapeHtml(experienceYears)} years</strong> and expertise in organizing treks at <strong>${escapeHtml(operatingRegion)}</strong>, you are going to inspire and guide many adventurers!</p>
        <p>Feel free to explore your dashboard, manage your treks, and connect with our growing community of trekkers.</p>
        <br/>
        <p>Happy Trekking!<br/><strong>The TrekFast Team</strong></p>
      `,
    }).catch((emailError) => console.error("Error sending welcome email:", emailError.message));

    const token = signToken({
      _id: newOrganizer._id,
      email: newOrganizer.email,
      firstName: newOrganizer.firstName || "",
      userType: "organizer",
    });

    return res.status(201).json({
      message: "Organizer registered successfully!",
      token,
      email: newOrganizer.email,
      name: newOrganizer.firstName || "",
      userType: "organizer",
      organizationName: newOrganizer.organizationName || "",
    });
  } catch (err) {
    removeUploadedFiles(files);
    throw err;
  }
};
