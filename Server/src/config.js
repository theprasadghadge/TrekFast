import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load Server/.env first, then fall back to process cwd.
dotenv.config({ path: path.resolve(__dirname, "../.env"), quiet: true });

function trim(value, fallback = "") {
  return String(value ?? fallback).trim();
}

const port = Number(trim(process.env.PORT, "3000")) || 3000;
const nodeEnv = trim(process.env.NODE_ENV, "development");

export const config = {
  port,
  nodeEnv,
  isProduction: nodeEnv === "production",
  onRender: Boolean(process.env.RENDER || process.env.RENDER_SERVICE_ID),
  mongoUri: trim(process.env.URI),
  jwtSecret: trim(process.env.JWT_SECRET),
  jwtExpiresIn: trim(process.env.JWT_EXPIRES_IN, "7d"),
  appUrl: trim(
    process.env.APP_URL || process.env.RENDER_EXTERNAL_URL,
    `http://localhost:${port}`
  ).replace(/\/+$/, ""),
  corsOrigins: trim(process.env.CORS_ORIGINS)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  razorpayKeyId: trim(process.env.RAZORPAY_KEY_ID),
  razorpayKeySecret: trim(process.env.RAZORPAY_KEY_SECRET),
  razorpayWebhookSecret: trim(process.env.RAZORPAY_WEBHOOK_SECRET),
  supportEmail: trim(process.env.SUPPORT_EMAIL || process.env.GMAIL || "support@trekfast.local"),
  otpPepper: trim(process.env.OTP_PEPPER || process.env.JWT_SECRET),
  uploadDir: path.resolve(__dirname, "../uploads"),
  clientDir: path.resolve(__dirname, "../../Client"),
};

export function assertRuntimeConfig() {
  const missing = [];
  if (!config.mongoUri) missing.push("URI");
  if (!config.jwtSecret) missing.push("JWT_SECRET");
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}. See Server/.env.example.`);
  }
}
