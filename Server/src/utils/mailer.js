import "../config.js";

/**
 * Universal mailer that works on Render's free plan.
 *
 * Render free web services BLOCK outbound SMTP on ports 25 / 465 / 587.
 * That is why Nodemailer + Gmail hangs forever on the deployed server.
 * This module sends over HTTPS (port 443) or a configurable SMTP port.
 *
 * Supported providers (first configured one wins):
 *   1. BREVO_API_KEY       -> Brevo HTTPS API (free 300 emails/day)  [recommended]
 *   2. RESEND_API_KEY      -> Resend HTTPS API (free tier)
 *   3. GMAIL_WEBAPP_URL    -> Google Apps Script web app using your Gmail (free)
 *   4. SMTP_HOST/SMTP_PORT -> Generic SMTP (e.g. port 2525 on Render)
 *
 * If nothing is configured, sendMail() resolves immediately with { skipped: true }
 * so requests never hang. In that mode OTP endpoints also return the OTP in the
 * response (when OTP_FALLBACK is not "false") so the app still works for a demo.
 */

const TIMEOUT_MS = Number(process.env.MAIL_TIMEOUT_MS || 12000);

const FROM_EMAIL = (
  process.env.MAIL_FROM_EMAIL ||
  process.env.GMAIL ||
  "no-reply@trekfast.app"
).trim();

const FROM_NAME = (process.env.MAIL_FROM_NAME || "TrekFast").trim();

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${ms}ms`)),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isMailConfigured() {
  return Boolean(
    process.env.BREVO_API_KEY ||
      process.env.RESEND_API_KEY ||
      process.env.GMAIL_WEBAPP_URL ||
      process.env.SMTP_HOST ||
      useLocalGmailSmtp()
  );
}

/**
 * Gmail SMTP is allowed when running on your own machine, but Render's free
 * plan blocks SMTP. Render sets RENDER / RENDER_SERVICE_ID, so we only fall
 * back to Gmail when we are clearly NOT on Render.
 */
function useLocalGmailSmtp() {
  const onRender = Boolean(process.env.RENDER || process.env.RENDER_SERVICE_ID);
  return !onRender && Boolean(process.env.GMAIL && process.env.GMAILPASS);
}

export function allowOtpFallback() {
  // Returning OTPs in the API response is a security hole in production.
  // It is only allowed in local/dev unless explicitly enabled for a demo.
  const configured = process.env.OTP_FALLBACK;
  if (configured === "true") return true;
  if (configured === "false") return false;
  const isProduction = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER || process.env.RENDER_SERVICE_ID);
  return !isProduction;
}

async function sendBrevo({ to, subject, text, html, replyTo }) {
  const res = await withTimeout(
    fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { email: FROM_EMAIL, name: FROM_NAME },
        to: [{ email: to }],
        subject,
        htmlContent: html || `<p>${escapeHtml(text)}</p>`,
        textContent: text || undefined,
        replyTo: replyTo ? { email: replyTo } : undefined,
      }),
    }),
    TIMEOUT_MS,
    "Brevo"
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Brevo ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json().catch(() => ({ ok: true }));
}

async function sendResend({ to, subject, text, html, replyTo }) {
  const fromEmail = process.env.MAIL_FROM_EMAIL || "onboarding@resend.dev";
  const res = await withTimeout(
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${FROM_NAME} <${fromEmail}>`,
        to: [to],
        subject,
        html: html || `<p>${escapeHtml(text)}</p>`,
        text: text || undefined,
        reply_to: replyTo || undefined,
      }),
    }),
    TIMEOUT_MS,
    "Resend"
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json().catch(() => ({ ok: true }));
}

async function sendAppsScript({ to, subject, text, html }) {
  const res = await withTimeout(
    fetch(process.env.GMAIL_WEBAPP_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to,
        subject,
        text: text || "",
        html: html || "",
        from: FROM_EMAIL,
      }),
    }),
    TIMEOUT_MS,
    "Gmail Apps Script"
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Gmail Apps Script ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json().catch(() => ({ ok: true }));
}

async function sendSmtp({ to, subject, text, html, replyTo }) {
  const { default: nodemailer } = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: String(process.env.SMTP_SECURE) === "true" || port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });

  return transport.sendMail({
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
    to,
    subject,
    text,
    html,
    replyTo,
  });
}

async function sendGmailSmtp({ to, subject, text, html, replyTo }) {
  const { default: nodemailer } = await import("nodemailer");
  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL,
      pass: process.env.GMAILPASS,
    },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });

  return transport.sendMail({
    from: `"${FROM_NAME}" <${process.env.GMAIL}>`,
    to,
    subject,
    text,
    html,
    replyTo,
  });
}

export async function sendMail({ to, subject, text, html, replyTo } = {}) {
  if (!to) throw new Error("sendMail: recipient email is required");
  if (!subject) subject = "(no subject)";

  try {
    if (process.env.BREVO_API_KEY) {
      return await sendBrevo({ to, subject, text, html, replyTo });
    }
    if (process.env.RESEND_API_KEY) {
      return await sendResend({ to, subject, text, html, replyTo });
    }
    if (process.env.GMAIL_WEBAPP_URL) {
      return await sendAppsScript({ to, subject, text, html });
    }
    if (process.env.SMTP_HOST) {
      return await sendSmtp({ to, subject, text, html, replyTo });
    }
    if (useLocalGmailSmtp()) {
      return await sendGmailSmtp({ to, subject, text, html, replyTo });
    }

    console.warn(
      "[mailer] No email provider configured. Skipping email to",
      to,
      "- set BREVO_API_KEY, GMAIL_WEBAPP_URL or SMTP_HOST."
    );
    return { skipped: true };
  } catch (err) {
    console.error("[mailer] send failed:", err.message);
    throw err;
  }
}
