import mongoose from "mongoose";

const trekSchema = new mongoose.Schema(
  {
    trekName: { type: String, required: true, trim: true, maxlength: 150 },
    location: { type: String, required: true, trim: true, maxlength: 150 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },

    difficulty: { type: String, required: true, enum: ["Easy", "Moderate", "Difficult", "Extreme"] },
    duration: { type: String, required: true, trim: true, maxlength: 100 },
    distance: { type: String, required: true, trim: true, maxlength: 100 },
    altitude: { type: String, trim: true, maxlength: 100, default: "" },
    startingPoint: { type: String, required: true, trim: true, maxlength: 150 },
    endingPoint: { type: String, required: true, trim: true, maxlength: 150 },

    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    meetingTime: { type: String, required: true, trim: true, maxlength: 50 },

    maxParticipants: { type: Number, required: true, min: 1, max: 10000 },
    price: { type: Number, required: true, min: 1, max: 10000000 },
    includes: { type: String, trim: true, maxlength: 3000, default: "" },
    excludes: { type: String, trim: true, maxlength: 3000, default: "" },

    organizerName: { type: String, required: true, trim: true, maxlength: 150 },
    organizerEmail: { type: String, required: true, lowercase: true, trim: true },
    organizerPhone: { type: String, required: true, trim: true, maxlength: 20 },

    imageUrl: { type: String, trim: true, maxlength: 1000, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

trekSchema.index({ isActive: 1, createdAt: -1 });
trekSchema.index({ organizerEmail: 1, createdAt: -1 });
trekSchema.index({ state: 1, difficulty: 1 });
trekSchema.index({ trekName: "text", location: "text", state: "text", description: "text" });

const Trek = mongoose.model("Trek", trekSchema);
export default Trek;
