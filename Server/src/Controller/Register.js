import bcrypt from "bcryptjs";
import User from "../model/UserRegModel.js";
import { sendMail } from "../utils/mailer.js";

export const registerUser = async (req, res) => {
  const { firstName, middleName, lastName, mobile, email, password } = req.body;

  try {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const existingUser = await User.findOne({
      $or: [{ mobile }, { email: cleanEmail }],
    });
    if (existingUser) {
      return res.status(400).json({ message: "User with email or mobile already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      firstName,
      middleName,
      lastName,
      mobile,
      email: cleanEmail,
      password: hashedPassword,
    });
    await newUser.save();

    // Welcome email is best-effort and must NOT block registration.
    sendMail({
      to: cleanEmail,
      subject: "Welcome to Trek Fast App!",
      text: `Hi ${firstName},\nThank you for registering with Trek Fast App!\nYour account is now active.\nHappy Trekking!`,
    }).catch((emailErr) =>
      console.error("Failed to send welcome email:", emailErr.message)
    );

    res.status(201).json({ message: "User registered successfully!" });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ message: "Server error. Try again later." });
  }
};
