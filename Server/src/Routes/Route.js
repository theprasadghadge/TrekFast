import express from "express";
import { registerUser } from "../Controller/Register.js";
import { loginUser } from "../Controller/Login.js";
import { registerOrganizer } from "../Controller/OrganizerReg.js";
import { sendOTP, verifyOTP } from "../Controller/OtpSend.js";
import { createContact } from "../Controller/contact.js";
import { sendResetOTP, verifyResetOTP, resetPassword } from "../Controller/resetpassword.js";
import {
  addTrek,
  getAllTreks,
  getTrekById,
  getMyTreks,
  getOrganizerTreks,
  deleteTrek,
  updateTrek,
} from "../Controller/Trek.js";
import {
  createOrder,
  verifyPayment,
  razorpayWebhook,
  getMyBookings,
  getOrganizerBookings,
  cancelBooking,
} from "../Controller/Payment.js";
import { protect, requireRole } from "../Middleware/auth.js";
import { organizerUpload } from "../Middleware/upload.js";
import { rateLimit } from "../Middleware/rateLimit.js";
import { asyncRoute } from "../utils/apiError.js";

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many login or registration attempts. Please try again later.",
});
const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: "Too many OTP requests. Please try again later.",
});
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "Too many messages sent. Please try again later.",
});
const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests. Please try again later.",
});
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: "Too many payment requests. Please try again later.",
});

// ---------- Auth ----------
router.post("/register", authLimiter, asyncRoute(registerUser));
router.post("/login", authLimiter, asyncRoute(loginUser));
router.post("/organizeregistration", authLimiter, organizerUpload, asyncRoute(registerOrganizer));

// ---------- OTP ----------
router.post("/sendotp", otpLimiter, asyncRoute(sendOTP));
router.post("/verifyotp", otpLimiter, asyncRoute(verifyOTP));

// ---------- Password Reset ----------
router.post("/send-reset-otp", otpLimiter, asyncRoute(sendResetOTP));
router.post("/verify-reset-otp", otpLimiter, asyncRoute(verifyResetOTP));
router.post("/reset-password", otpLimiter, asyncRoute(resetPassword));

// ---------- Contact ----------
router.post("/contact", contactLimiter, asyncRoute(createContact));

// ---------- Treks ----------
router.get("/gettreks", asyncRoute(getAllTreks));
router.get("/treks/:id", asyncRoute(getTrekById));
router.post("/addtrek", protect, requireRole("organizer"), writeLimiter, asyncRoute(addTrek));
router.get("/my-treks", protect, requireRole("organizer"), asyncRoute(getMyTreks));
// Legacy route kept for backwards compatibility; protected and owner-only.
router.get("/getorganizertreks/:email", protect, requireRole("organizer"), asyncRoute(getOrganizerTreks));
router.delete("/deletetrek/:id", protect, requireRole("organizer"), writeLimiter, asyncRoute(deleteTrek));
router.put("/updatetrek/:id", protect, requireRole("organizer"), writeLimiter, asyncRoute(updateTrek));

// ---------- Payments & Bookings ----------
router.post("/create-order", protect, requireRole("trekker"), paymentLimiter, asyncRoute(createOrder));
router.post("/verify-payment", protect, requireRole("trekker"), paymentLimiter, asyncRoute(verifyPayment));
router.post("/razorpay/webhook", asyncRoute(razorpayWebhook));
router.get("/mybookings", protect, requireRole("trekker"), asyncRoute(getMyBookings));
router.get("/organizerbookings", protect, requireRole("organizer"), asyncRoute(getOrganizerBookings));
router.patch("/cancelbooking/:bookingId", protect, writeLimiter, asyncRoute(cancelBooking));

export default router;
