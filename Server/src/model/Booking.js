import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    trekId: { type: mongoose.Schema.Types.ObjectId, ref: "Trek", required: true },
    trekName: { type: String, required: true },
    trekImage: { type: String, default: "" },
    trekLocation: { type: String, default: "" },
    trekDate: { type: String, default: "" },
    trekStartDate: { type: Date, default: null },
    trekEndDate: { type: Date, default: null },

    trekkerName: { type: String, required: true },
    trekkerEmail: { type: String, required: true, lowercase: true, trim: true },
    trekkerPhone: { type: String, required: true },
    emergencyPhone: { type: String, required: true },
    age: { type: Number, required: true },
    gender: { type: String, required: true, enum: ["Male", "Female", "Other"] },
    address: { type: String, required: true },
    aadharNumber: { type: String, required: true },
    riskAcknowledged: { type: Boolean, required: true },

    participants: { type: Number, required: true, min: 1 },
    amountPaid: { type: Number, required: true },
    organizerEmail: { type: String, required: true, lowercase: true, trim: true },

    razorpayOrderId: { type: String, required: true },
    razorpayPaymentId: { type: String, default: undefined },
    razorpaySignature: { type: String, default: "" },

    status: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled"],
      default: "pending",
    },
    paidAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelledByRole: { type: String, default: "" },
    cancelledByEmail: { type: String, default: "" },

    refundId: { type: String, default: "" },
    refundStatus: { type: String, enum: ["", "initiated", "processed", "failed"], default: "" },
    refundAmount: { type: Number, default: 0 },
    refundError: { type: String, default: "" },
  },
  { timestamps: true }
);

bookingSchema.index({ trekkerEmail: 1, createdAt: -1 });
bookingSchema.index({ organizerEmail: 1, createdAt: -1 });
bookingSchema.index({ trekId: 1, status: 1 });
bookingSchema.index({ status: 1, createdAt: 1 });
bookingSchema.index({ razorpayOrderId: 1 });
bookingSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });

const Booking = mongoose.model("Booking", bookingSchema);
export default Booking;
