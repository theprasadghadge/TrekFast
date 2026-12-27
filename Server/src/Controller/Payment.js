import Razorpay from "razorpay";
import crypto from "node:crypto";
import mongoose from "mongoose";
import Booking from "../model/Booking.js";
import Trek from "../model/Trek.js";
import { sendMail } from "../utils/mailer.js";
import { config } from "../config.js";
import { ApiError } from "../utils/apiError.js";
import {
  escapeHtml,
  parseBoolean,
  requireInt,
  requirePhone,
  requireString,
} from "../utils/helpers.js";

function getRazorpay() {
  if (!config.razorpayKeyId || !config.razorpayKeySecret) {
    throw new ApiError(503, "Payment gateway is not configured. Please try again later.");
  }
  return new Razorpay({ key_id: config.razorpayKeyId, key_secret: config.razorpayKeySecret });
}

function appUrl(pathname) {
  return `${config.appUrl}${pathname}`;
}

function safeSubject(value) {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
}

function safeEqualText(a, b) {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

async function getPaidSeats(trekId, excludeBookingId = null) {
  const match = { trekId: new mongoose.Types.ObjectId(String(trekId)), status: "paid" };
  if (excludeBookingId) match._id = { $ne: new mongoose.Types.ObjectId(String(excludeBookingId)) };
  const rows = await Booking.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$participants" } } },
  ]);
  return rows[0]?.total || 0;
}

// ---------- Email templates ----------
function buildTrekkerEmailHTML(booking, paymentId) {
  const e = escapeHtml;
  const rows = [
    ["Booking ID", e(booking._id)],
    ["Trek Name", e(booking.trekName)],
    ["Trek Date", e(booking.trekDate || "-")],
    ["Participants", `${e(booking.participants)} Person${booking.participants !== 1 ? "s" : ""}`],
    ["Amount Paid", `&#8377;${Number(booking.amountPaid).toLocaleString("en-IN")}`],
    ["Payment ID", e(paymentId)],
    ["Status", "&#9989; Confirmed"],
  ]
    .map(
      ([l, v], i) => `
    <tr style="background:${i % 2 === 0 ? "#f0fdf4" : "#ffffff"}">
      <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#374151;width:45%;border-bottom:1px solid #d1fae5;">${l}</td>
      <td style="padding:12px 16px;font-size:13px;color:#1f2937;border-bottom:1px solid #d1fae5;">${v}</td>
    </tr>`
    )
    .join("");

  const trekkerRows = [
    ["Name", e(booking.trekkerName)],
    ["Email", e(booking.trekkerEmail)],
    ["Phone", e(booking.trekkerPhone)],
    ["Emergency Contact", e(booking.emergencyPhone || "-")],
  ]
    .map(
      ([l, v], i) => `
    <tr style="background:${i % 2 === 0 ? "#f0fdf4" : "#ffffff"}">
      <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#374151;width:45%;border-bottom:1px solid #d1fae5;">${l}</td>
      <td style="padding:12px 16px;font-size:13px;color:#1f2937;border-bottom:1px solid #d1fae5;">${v}</td>
    </tr>`
    )
    .join("");

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Booking Confirmed</title></head>
<body style="margin:0;padding:0;background:#f0fdf4;font-family:'Segoe UI',Roboto,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;padding:40px 16px;"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:20px;overflow:hidden;">
  <tr><td style="background:#15803d;padding:40px;text-align:center;">
    <h1 style="margin:0;color:#ffffff;font-size:26px;">Booking Confirmed!</h1>
    <p style="margin:10px 0 0;color:#dcfce7;font-size:15px;">Your adventure awaits, ${e(String(booking.trekkerName || "").split(" ")[0])}!</p>
  </td></tr>
  <tr><td style="padding:24px 40px;text-align:center;">
    <h2 style="margin:0 0 8px;color:#166534;font-size:20px;">${e(booking.trekName)}</h2>
    <p style="margin:0;color:#6b7280;font-size:14px;">Your payment has been received. See you on the trail!</p>
  </td></tr>
  <tr><td style="padding:0 40px 24px;">
    <h3 style="margin:0 0 12px;color:#15803d;font-size:14px;text-transform:uppercase;letter-spacing:0.5px;">Booking Details</h3>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #d1fae5;">${rows}</table>
  </td></tr>
  <tr><td style="padding:0 40px 24px;">
    <h3 style="margin:0 0 12px;color:#15803d;font-size:14px;text-transform:uppercase;letter-spacing:0.5px;">Trekker Details</h3>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #d1fae5;">${trekkerRows}</table>
  </td></tr>
  <tr><td style="padding:0 40px 24px;">
    <div style="background:#fef9c3;border:1px solid #fde68a;border-radius:12px;padding:16px 20px;">
      <p style="margin:0;font-size:13px;color:#92400e;font-weight:600;">Important Reminder</p>
      <p style="margin:6px 0 0;font-size:13px;color:#78350f;">Please carry a copy of this email on the day of the trek. Participation is entirely at your own risk.</p>
    </div>
  </td></tr>
  <tr><td style="padding:0 40px 32px;text-align:center;">
    <a href="${escapeHtml(appUrl("/mybooking.html"))}" style="display:inline-block;background:#15803d;color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:15px;font-weight:700;">View My Bookings</a>
  </td></tr>
  <tr><td style="padding:24px 40px;text-align:center;">
    <p style="margin:0 0 6px;font-size:15px;font-weight:700;color:#15803d;">TrekFast</p>
    <p style="margin:0;font-size:12px;color:#9ca3af;">Curated trekking experiences across India's most beautiful trails.</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function buildOrganizerEmailHTML(booking, paymentId) {
  const e = escapeHtml;
  const rows = [
    ["Booking ID", e(booking._id)],
    ["Trek Name", e(booking.trekName)],
    ["Trek Date", e(booking.trekDate || "-")],
    ["Participants", `${e(booking.participants)} Person${booking.participants !== 1 ? "s" : ""}`],
    ["Revenue Earned", `&#8377;${Number(booking.amountPaid).toLocaleString("en-IN")}`],
    ["Payment ID", e(paymentId)],
    ["Status", "&#9989; Payment Confirmed"],
  ]
    .map(
      ([l, v], i) => `
    <tr style="background:${i % 2 === 0 ? "#eff6ff" : "#ffffff"}">
      <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#374151;width:45%;border-bottom:1px solid #bfdbfe;">${l}</td>
      <td style="padding:12px 16px;font-size:13px;color:#1f2937;border-bottom:1px solid #bfdbfe;">${v}</td>
    </tr>`
    )
    .join("");

  const trekkerRows = [
    ["Name", e(booking.trekkerName)],
    ["Email", e(booking.trekkerEmail)],
    ["Phone", e(booking.trekkerPhone)],
    ["Emergency Contact", e(booking.emergencyPhone || "-")],
    ["Age / Gender", `${e(booking.age || "-")} / ${e(booking.gender || "-")}`],
    ["Address", e(booking.address || "-")],
  ]
    .map(
      ([l, v], i) => `
    <tr style="background:${i % 2 === 0 ? "#eff6ff" : "#ffffff"}">
      <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#374151;width:45%;border-bottom:1px solid #bfdbfe;">${l}</td>
      <td style="padding:12px 16px;font-size:13px;color:#1f2937;border-bottom:1px solid #bfdbfe;">${v}</td>
    </tr>`
    )
    .join("");

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>New Booking Alert</title></head>
<body style="margin:0;padding:0;background:#f0f9ff;font-family:'Segoe UI',Roboto,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f9ff;padding:40px 16px;"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:20px;overflow:hidden;">
  <tr><td style="background:#1e40af;padding:40px;text-align:center;">
    <h1 style="margin:0;color:#ffffff;font-size:26px;">New Booking Received!</h1>
    <p style="margin:10px 0 0;color:#dbeafe;font-size:15px;">Someone just booked your trek on TrekFast</p>
  </td></tr>
  <tr><td style="padding:24px 40px;text-align:center;">
    <h2 style="margin:0 0 8px;color:#1e40af;font-size:20px;">${e(booking.trekName)}</h2>
    <p style="margin:0;color:#6b7280;font-size:14px;">A new trekker has joined your adventure. Here are their details.</p>
  </td></tr>
  <tr><td style="padding:0 40px 24px;">
    <h3 style="margin:0 0 12px;color:#1e40af;font-size:14px;text-transform:uppercase;letter-spacing:0.5px;">Booking Summary</h3>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #bfdbfe;">${rows}</table>
  </td></tr>
  <tr><td style="padding:0 40px 24px;">
    <h3 style="margin:0 0 12px;color:#1e40af;font-size:14px;text-transform:uppercase;letter-spacing:0.5px;">Trekker Information</h3>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #bfdbfe;">${trekkerRows}</table>
  </td></tr>
  <tr><td style="padding:0 40px 32px;text-align:center;">
    <a href="${escapeHtml(appUrl("/dashboard.html"))}" style="display:inline-block;background:#1e40af;color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:15px;font-weight:700;">View Dashboard</a>
  </td></tr>
  <tr><td style="padding:24px 40px;text-align:center;">
    <p style="margin:0;font-size:15px;font-weight:700;color:#2563eb;">TrekFast</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function sendBookingConfirmationEmails(booking, paymentId) {
  const safeTrekName = safeSubject(booking.trekName);
  sendMail({
    to: booking.trekkerEmail,
    subject: `Booking Confirmed - ${safeTrekName} | TrekFast`,
    html: buildTrekkerEmailHTML(booking, paymentId),
  })
    .then(() => console.log("Confirmation email sent to trekker:", booking.trekkerEmail))
    .catch((emailErr) => console.error("Email send error (trekker, non-fatal):", emailErr.message));

  if (booking.organizerEmail) {
    sendMail({
      to: booking.organizerEmail,
      subject: `New Booking Alert - ${safeTrekName} | TrekFast`,
      html: buildOrganizerEmailHTML(booking, paymentId),
    })
      .then(() => console.log("New booking alert sent to organizer:", booking.organizerEmail))
      .catch((emailErr) => console.error("Email send error (organizer, non-fatal):", emailErr.message));
  }
}

// ---------- 1. Create Razorpay Order ----------
export const createOrder = async (req, res) => {
  const trekId = String(req.body.trekId || "");
  if (!mongoose.Types.ObjectId.isValid(trekId)) throw new ApiError(400, "Invalid trek.");

  const participants = requireInt(req.body.participants, "Participants", { min: 1, max: 100 });
  const trekkerName = requireString(req.body.trekkerName, "Full name", { max: 120 });
  const trekkerPhone = requirePhone(req.body.trekkerPhone, "Phone number");
  const emergencyPhone = requirePhone(req.body.emergencyPhone, "Emergency phone number");
  const age = requireInt(req.body.age, "Age", { min: 5, max: 100 });
  const gender = requireString(req.body.gender, "Gender", { max: 20 });
  if (!["Male", "Female", "Other"].includes(gender)) throw new ApiError(400, "Invalid gender.");
  const address = requireString(req.body.address, "Address", { max: 500 });
  const aadharNumber = String(req.body.aadharNumber || "").replace(/\s+/g, "");
  if (!/^\d{12}$/.test(aadharNumber)) throw new ApiError(400, "Aadhar number must be exactly 12 digits.");
  if (!parseBoolean(req.body.riskAcknowledged, false)) {
    throw new ApiError(400, "You must acknowledge the risk disclaimer.");
  }

  const trek = await Trek.findOne({ _id: trekId, isActive: true });
  if (!trek) throw new ApiError(404, "Trek not found.");
  if (new Date(trek.startDate).getTime() <= Date.now()) {
    throw new ApiError(400, "Booking is closed for this trek.");
  }

  const paidSeats = await getPaidSeats(trek._id);
  const remaining = Math.max(0, Number(trek.maxParticipants) - paidSeats);
  if (remaining <= 0) throw new ApiError(400, "This trek is fully booked.");
  if (participants > remaining) {
    throw new ApiError(400, `Only ${remaining} seat(s) remaining for this trek.`);
  }

  const totalAmount = Math.round(Number(trek.price) * participants * 100) / 100;
  const amountInPaise = Math.round(totalAmount * 100);
  if (!Number.isFinite(totalAmount) || amountInPaise < 100) {
    throw new ApiError(400, "Invalid booking amount.");
  }

  const razorpay = getRazorpay();
  let order;
  try {
    order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `tf_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      notes: { trekId: String(trek._id), trekName: trek.trekName, trekkerEmail: req.user.email },
    });
  } catch (rzpErr) {
    console.error("Razorpay order error:", rzpErr?.message || rzpErr);
    throw new ApiError(502, "Payment gateway error. Please try again.");
  }

  const booking = await Booking.create({
    trekId: trek._id,
    trekName: trek.trekName,
    trekImage: trek.imageUrl || "",
    trekLocation: `${trek.location || ""}${trek.state ? `, ${trek.state}` : ""}`,
    trekDate: trek.startDate
      ? new Date(trek.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
      : "",
    trekStartDate: trek.startDate || null,
    trekEndDate: trek.endDate || null,
    organizerEmail: trek.organizerEmail,
    trekkerName,
    trekkerEmail: req.user.email,
    trekkerPhone,
    emergencyPhone,
    age,
    gender,
    address,
    aadharNumber,
    riskAcknowledged: true,
    participants,
    amountPaid: totalAmount,
    razorpayOrderId: order.id,
    status: "pending",
  });

  res.status(200).json({
    orderId: order.id,
    amount: amountInPaise,
    currency: "INR",
    bookingId: booking._id,
    trekName: trek.trekName,
    keyId: config.razorpayKeyId,
  });
};

// ---------- 2. Verify Payment ----------
export const verifyPayment = async (req, res) => {
  const razorpay_order_id = String(req.body.razorpay_order_id || "").trim();
  const razorpay_payment_id = String(req.body.razorpay_payment_id || "").trim();
  const razorpay_signature = String(req.body.razorpay_signature || "").trim();
  const bookingId = String(req.body.bookingId || "");

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new ApiError(400, "Incomplete payment verification data.");
  }
  if (!config.razorpayKeySecret) throw new ApiError(503, "Payment gateway is not configured.");

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.trekkerEmail.toLowerCase() !== req.user.email) {
    throw new ApiError(403, "Not authorized to verify this booking.");
  }
  if (booking.razorpayOrderId !== razorpay_order_id) {
    throw new ApiError(400, "Payment order does not match this booking.");
  }
  if (booking.status === "paid") {
    return res.status(200).json({ message: "Payment already verified.", booking });
  }
  if (booking.status !== "pending") {
    throw new ApiError(400, "This booking can no longer be paid.");
  }

  const expected = crypto
    .createHmac("sha256", config.razorpayKeySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (!safeEqualText(expected, razorpay_signature)) {
    await Booking.updateOne({ _id: booking._id, status: "pending" }, { $set: { status: "failed" } });
    throw new ApiError(400, "Payment verification failed. Signature mismatch.");
  }

  // Re-check availability before confirming the seats.
  const trek = await Trek.findById(booking.trekId);
  const paidSeats = await getPaidSeats(booking.trekId, booking._id);
  if (!trek || !trek.isActive || paidSeats + Number(booking.participants) > Number(trek.maxParticipants)) {
    await Booking.updateOne({ _id: booking._id, status: "pending" }, { $set: { status: "failed" } });
    try {
      const razorpay = getRazorpay();
      const refund = await razorpay.payments.refund(razorpay_payment_id, {
        amount: Math.round(Number(booking.amountPaid) * 100),
        notes: { reason: "Seats unavailable", bookingId: String(booking._id) },
      });
      await Booking.findByIdAndUpdate(booking._id, {
        refundId: refund.id,
        refundStatus: "initiated",
        refundAmount: Number(booking.amountPaid),
      });
    } catch (refundErr) {
      await Booking.findByIdAndUpdate(booking._id, {
        refundStatus: "failed",
        refundError: String(refundErr?.message || "Refund failed").slice(0, 300),
      });
      console.error("Auto-refund failed (non-fatal):", refundErr?.message || refundErr);
    }
    throw new ApiError(409, "Sorry, seats are no longer available for this trek. Your payment will be refunded.");
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: "pending" },
    {
      $set: {
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        status: "paid",
        paidAt: new Date(),
      },
    },
    { new: true }
  );
  if (!updated) {
    const current = await Booking.findById(booking._id);
    if (current?.status === "paid") {
      return res.status(200).json({ message: "Payment already verified.", booking: current });
    }
    throw new ApiError(409, "Booking status changed. Please contact support.");
  }

  sendBookingConfirmationEmails(updated, razorpay_payment_id);
  res.status(200).json({ message: "Payment verified and booking confirmed!", booking: updated });
};

// ---------- 2b. Razorpay Webhook (source of truth if enabled) ----------
export const razorpayWebhook = async (req, res) => {
  if (!config.razorpayWebhookSecret) {
    return res.status(503).json({ message: "Webhook not configured." });
  }
  const signature = String(req.headers["x-razorpay-signature"] || "");
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  const expected = crypto.createHmac("sha256", config.razorpayWebhookSecret).update(rawBody).digest("hex");
  if (!signature || !safeEqualText(expected, signature)) {
    return res.status(400).json({ message: "Invalid webhook signature." });
  }

  const event = req.body?.event;
  const entity = req.body?.payload?.payment?.entity || {};
  const orderId = entity.order_id;
  const paymentId = entity.id;
  if (!orderId) return res.json({ received: true });

  const booking = await Booking.findOne({ razorpayOrderId: orderId });
  if (!booking) return res.json({ received: true });

  if ((event === "payment.captured" || event === "order.paid") && booking.status === "pending") {
    booking.status = "paid";
    booking.razorpayPaymentId = paymentId || booking.razorpayPaymentId;
    booking.paidAt = new Date();
    await booking.save();
    if (paymentId) sendBookingConfirmationEmails(booking, paymentId);
  } else if (event === "payment.failed" && booking.status === "pending") {
    booking.status = "failed";
    await booking.save();
  }

  return res.json({ received: true });
};

// ---------- 3. Get my bookings (trekker) ----------
export const getMyBookings = async (req, res) => {
  const bookings = await Booking.find({ trekkerEmail: req.user.email }).sort({ createdAt: -1 });
  res.status(200).json(bookings);
};

// ---------- 4. Get bookings for my treks (organizer) ----------
export const getOrganizerBookings = async (req, res) => {
  const bookings = await Booking.find({ organizerEmail: req.user.email }).sort({ createdAt: -1 });
  res.status(200).json(bookings);
};

// ---------- 5. Cancel a booking (trekker or organizer) ----------
export const cancelBooking = async (req, res) => {
  const { bookingId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(bookingId)) throw new ApiError(400, "Invalid booking id.");

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ApiError(404, "Booking not found.");

  const isTrekker =
    req.user.userType === "trekker" && booking.trekkerEmail.toLowerCase() === req.user.email;
  const isOrganizer =
    req.user.userType === "organizer" && booking.organizerEmail.toLowerCase() === req.user.email;
  if (!isTrekker && !isOrganizer) {
    throw new ApiError(403, "Not authorized to cancel this booking.");
  }
  if (booking.status === "cancelled") throw new ApiError(400, "Booking is already cancelled.");
  if (!["paid", "pending"].includes(booking.status)) {
    throw new ApiError(400, "Only active or pending bookings can be cancelled.");
  }
  if (booking.trekStartDate && new Date(booking.trekStartDate).getTime() <= Date.now()) {
    throw new ApiError(400, "This trek has already started and can no longer be cancelled.");
  }

  const wasPaid = booking.status === "paid";
  booking.status = "cancelled";
  booking.cancelledAt = new Date();
  booking.cancelledByRole = req.user.userType;
  booking.cancelledByEmail = req.user.email;
  await booking.save();

  let refundFailed = false;
  if (wasPaid && !booking.razorpayPaymentId) {
    refundFailed = true;
    booking.refundStatus = "failed";
    booking.refundError = "Missing Razorpay payment id.";
  } else if (wasPaid) {
    try {
      const razorpay = getRazorpay();
      const refund = await razorpay.payments.refund(booking.razorpayPaymentId, {
        amount: Math.round(Number(booking.amountPaid) * 100),
        notes: { reason: "Booking cancelled on TrekFast", bookingId: String(booking._id) },
      });
      booking.refundId = refund.id || "";
      booking.refundStatus = "initiated";
      booking.refundAmount = Number(booking.amountPaid);
      booking.refundError = "";
    } catch (refundErr) {
      refundFailed = true;
      booking.refundStatus = "failed";
      booking.refundError = String(refundErr?.message || "Refund failed").slice(0, 300);
      console.error("Refund failed (non-fatal):", refundErr?.message || refundErr);
    }
    await booking.save();
  }

  // Best-effort cancellation notifications.
  const notifySubject = safeSubject(`Booking Cancelled - ${booking.trekName} | TrekFast`);
  const notifyHtml = `<p>Your booking <strong>${escapeHtml(booking.trekName)}</strong> (ID: ${escapeHtml(booking._id)}) has been cancelled.</p>
    <p>${wasPaid ? (refundFailed ? "The automatic refund could not be processed; the organizer will contact you regarding the refund." : "A refund has been initiated to your original payment method.") : "No payment was captured for this booking."}</p>`;
  sendMail({ to: booking.trekkerEmail, subject: notifySubject, html: notifyHtml }).catch(
    (e) => console.error("Cancel mail (trekker) failed:", e.message)
  );
  sendMail({ to: booking.organizerEmail, subject: notifySubject, html: notifyHtml }).catch(
    (e) => console.error("Cancel mail (organizer) failed:", e.message)
  );

  const message = wasPaid
    ? refundFailed
      ? "Booking cancelled, but the automatic refund failed. The organizer will process it manually."
      : "Booking cancelled successfully. Refund has been initiated."
    : "Booking cancelled successfully.";

  res.status(200).json({ message, booking });
};
