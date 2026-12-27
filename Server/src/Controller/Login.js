import bcrypt from "bcryptjs";
import User from "../model/UserRegModel.js";
import Organizer from "../model/Organizer.js";
import { signToken } from "../Middleware/auth.js";
import { ApiError } from "../utils/apiError.js";
import { normalizeEmail, requireEmail } from "../utils/helpers.js";

export const loginUser = async (req, res) => {
  const email = requireEmail(req.body.email, "Email");
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const userType = req.body.userType;

  if (!password) throw new ApiError(400, "Password is required.");
  if (!["trekker", "organizer"].includes(userType)) {
    throw new ApiError(400, "Invalid account type.");
  }

  if (userType === "trekker") {
    const user = await User.findOne({ email: normalizeEmail(email) }).select("+password");
    const isMatch = user ? await bcrypt.compare(password, user.password) : false;
    if (!user || !isMatch) throw new ApiError(401, "Invalid email or password");

    const token = signToken({
      _id: user._id,
      email: user.email,
      firstName: user.firstName || user.name || "",
      userType: "trekker",
    });

    return res.status(200).json({
      message: "Login successful. Enjoy your trek!",
      token,
      name: user.firstName || user.name || "",
      email: user.email,
      userType: "trekker",
    });
  }

  const organizer = await Organizer.findOne({ email: normalizeEmail(email) }).select("+password");
  const isMatch = organizer ? await bcrypt.compare(password, organizer.password) : false;
  if (!organizer || !isMatch) throw new ApiError(401, "Invalid email or password");

  const token = signToken({
    _id: organizer._id,
    email: organizer.email,
    firstName: organizer.firstName || "",
    userType: "organizer",
  });

  return res.status(200).json({
    message: "Welcome to Organizer Profile",
    token,
    name: organizer.firstName || "",
    email: organizer.email,
    userType: "organizer",
    organizationName: organizer.organizationName || "",
  });
};
