import { ApiError } from "./apiError.js";

export function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

export function normalizePhone(phone) {
  return String(phone ?? "").replace(/\D/g, "");
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? ""));
}

export function isValidPhone(phone) {
  return /^\d{10}$/.test(normalizePhone(phone));
}

export function isValidHttpUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeRegex(value) {
  return String(value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Returns a trimmed string, throws ApiError(400) when required and missing. */
export function requireString(value, label, { max = 2000, min = 1, optional = false } = {}) {
  const str = typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  if (!str) {
    if (optional) return "";
    throw new ApiError(400, `${label} is required.`);
  }
  if (str.length < min) throw new ApiError(400, `${label} is too short.`);
  if (str.length > max) throw new ApiError(400, `${label} is too long (max ${max} characters).`);
  return str;
}

export function requireEmail(value, label = "Email") {
  const email = normalizeEmail(value);
  if (!isValidEmail(email)) throw new ApiError(400, `${label} is not valid.`);
  return email;
}

export function requirePhone(value, label = "Mobile number") {
  const phone = normalizeString(value).trim();
  if (!isValidPhone(phone)) throw new ApiError(400, `${label} must be a valid 10-digit number.`);
  return normalizePhone(phone);
}

function normalizeString(value) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

export function requirePassword(value, label = "Password") {
  const password = typeof value === "string" ? value : "";
  if (password.length < 8) throw new ApiError(400, `${label} must be at least 8 characters long.`);
  if (password.length > 128) throw new ApiError(400, `${label} is too long.`);
  return password;
}

export function requireInt(value, label, { min = -Infinity, max = Infinity } = {}) {
  const num = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isInteger(num)) throw new ApiError(400, `${label} must be a whole number.`);
  if (num < min || num > max) {
    const range = `${min === -Infinity ? "" : `min ${min}`}${min !== -Infinity && max !== Infinity ? ", " : ""}${max === Infinity ? "" : `max ${max}`}`;
    throw new ApiError(400, `${label} is out of range${range ? ` (${range})` : ""}.`);
  }
  return num;
}

export function requireNumber(value, label, { min = -Infinity, max = Infinity } = {}) {
  const num = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isFinite(num)) throw new ApiError(400, `${label} must be a number.`);
  if (num < min || num > max) throw new ApiError(400, `${label} is out of range.`);
  return num;
}

export function requireDate(value, label) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) throw new ApiError(400, `${label} is not a valid date.`);
  return date;
}

export function parseBoolean(value, fallback = false) {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(v)) return true;
    if (["false", "0", "no", "off", ""].includes(v)) return false;
  }
  if (typeof value === "number") return value !== 0;
  return fallback;
}
