import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Organizer from "../model/Organizer.js";
import { sendMail } from "../utils/mailer.js";

const YES_NO = ["Yes", "No"];
function normalizeYesNo(value, fallback = "No") {
  return YES_NO.includes(value) ? value : fallback;
}

export const registerOrganizer = async (req, res) => {
  try {
    // Destructure all fields from frontend
    const {
      firstName,
      middleName,
      surname,
      email,
      mobile,
      password,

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
    } = req.body;

    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanMobile = String(mobile || "").trim();

    // Check duplicate organizer by email OR mobile
    const existingOrganizer = await Organizer.findOne({
      $or: [{ email: cleanEmail }, { mobile: cleanMobile }],
    });

    if (existingOrganizer) {
      return res.status(400).json({ message: "Organizer already registered" });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create new organizer
    const newOrganizer = new Organizer({
      firstName,
      middleName,
      surname,
      email: cleanEmail,
      mobile: cleanMobile,
      password: hashedPassword,

      organizationName,
      experienceYears,
      address,
      websiteOrSocial,
      operatingRegion,

      emergencyPerson,
      emergencyNumber,
      safetyCertifications,
      // Dropdowns are optional in the form; never let "" reach the enum.
      firstAidAvailable: normalizeYesNo(firstAidAvailable),
      medicalSupport: normalizeYesNo(medicalSupport),

      personalId,
      orgRegistrationDoc,
      experienceProof,
      termsAccepted,
    });

    await newOrganizer.save();

    // Welcome email is best-effort and must NOT block registration.
    sendMail({
      to: cleanEmail,
      subject: "Welcome to Trek Fast as an Organizer! 🎉",
      html: `
        <h2>Welcome, ${firstName} ${surname}!</h2>
        <p>We are thrilled to have you join the <strong>Trek Fast</strong> platform as an organizer.</p>
        <p>With your experience of <strong>${experienceYears} years</strong> and expertise in organizing treks at <strong>${operatingRegion}</strong>, you are going to inspire and guide many adventurers!</p>
        <p>Feel free to explore your dashboard, manage your treks, and connect with our growing community of trekkers.</p>
        <br/>
        <p>Happy Trekking!<br/><strong>The Trek Fast Team</strong></p>
      `,
    }).catch((emailError) =>
      console.error("Error sending welcome email:", emailError.message)
    );

    // Return a token immediately so the organizer can open the dashboard
    // without having to log in again.
    const token = jwt.sign(
      {
        email: newOrganizer.email,
        name: newOrganizer.firstName || "",
        userType: "organizer",
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(201).json({
      message: "Organizer registered successfully!",
      token,
      email: newOrganizer.email,
      name: newOrganizer.firstName || "",
      userType: "organizer",
      organizationName: newOrganizer.organizationName || "",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Try again" });
  }
};
