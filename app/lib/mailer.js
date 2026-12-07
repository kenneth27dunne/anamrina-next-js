import nodemailer from "nodemailer";

// Fail fast instead of nodemailer's 2-minute defaults, so a dead SMTP server
// can't hang a form submission.
const SMTP_TIMEOUT_MS = 15000;

export function getMailConfig() {
  const host = process.env.EMAIL_HOST;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  // EMAIL_TO may be a comma-separated list: "a@x.com, b@x.com".
  const to = process.env.EMAIL_TO || user;
  // EMAIL_CC: optional comma-separated list copied on every form email.
  const cc = process.env.EMAIL_CC?.trim() || undefined;
  const port = Number(process.env.EMAIL_PORT) || 587;

  if (!host || !user || !pass) {
    return { error: "Email is not configured on the server." };
  }

  if (!to) {
    return { error: "Email recipient (EMAIL_TO) is not configured." };
  }

  const secure = process.env.EMAIL_TLS === "true" || port === 465;

  return {
    transporter: nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
      ...(port === 587 && !secure ? { requireTLS: true } : {}),
    }),
    user,
    to,
    cc,
  };
}

const LIVE_HOSTS = ["anamrinarecruitment.com", "www.anamrinarecruitment.com"];

// Marks emails that don't come from the live site: "[TEST] " when FORM_ENV_LABEL
// is set, otherwise the site's own address, e.g. "[localhost:3000] ". Live
// emails get no prefix.
export function subjectPrefix(siteOrigin = "") {
  const label = process.env.FORM_ENV_LABEL?.trim();
  if (label) return `[${label}] `;
  const host = siteOrigin.replace(/^https?:\/\//, "");
  return host && !LIVE_HOSTS.includes(host) ? `[${host}] ` : "";
}

export function smtpErrorMessage(error) {
  if (error?.code === "EAUTH") {
    return "Email server rejected the login. Check SMTP credentials.";
  }
  if (error?.code === "ESOCKET" || error?.code === "ECONNECTION" || error?.code === "ETIMEDOUT") {
    return "Could not connect to the email server. Check host, port, and TLS settings.";
  }
  return "Email could not be sent. Please try again later.";
}

export async function verifySmtp(transporter) {
  if (process.env.EMAIL_SMTP_VERIFY === "false") return;
  await transporter.verify();
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
