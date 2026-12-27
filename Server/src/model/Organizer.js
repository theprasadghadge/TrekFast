import mongoose from "mongoose";

const YES_NO = ["Yes", "No"];

const organizerSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    middleName: { type: String, trim: true, maxlength: 60, default: "" },
    surname: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true, select: false },

    organizationName: { type: String, required: true, trim: true, maxlength: 150 },
    experienceYears: { type: Number, required: true, min: 0 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    websiteOrSocial: { type: String, trim: true, maxlength: 300, default: "" },
    operatingRegion: { type: String, required: true, trim: true, maxlength: 200 },

    emergencyPerson: { type: String, required: true, trim: true, maxlength: 120 },
    emergencyNumber: { type: String, required: true, trim: true },
    safetyCertifications: { type: String, trim: true, maxlength: 2000, default: "" },
    firstAidAvailable: { type: String, enum: YES_NO, default: "No" },
    medicalSupport: { type: String, enum: YES_NO, default: "No" },

    personalId: { type: String, required: true },
    orgRegistrationDoc: { type: String, required: true },
    experienceProof: { type: String, default: "" },

    termsAccepted: { type: Boolean, required: true },
  },
  { timestamps: true }
);

const Organizer = mongoose.model("Organizer", organizerSchema);
export default Organizer;
