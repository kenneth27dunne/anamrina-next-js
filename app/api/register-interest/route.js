import { escapeHtml, getMailConfig, subjectPrefix } from "../../lib/mailer";
import { appendToSheet } from "../../lib/sheetBackup";
import {
  checkContactRateLimit,
  getClientIp,
  validateContactAntiSpam,
} from "../../lib/contactFormGuards";

const SHEET_TAB = "Register Interest";

// Field key -> label and max length. Order here is the column order in the
// Sheet and the line order in the email.
const FIELDS = {
  firstName: { label: "First Name", max: 80 },
  lastName: { label: "Last Name", max: 80 },
  businessName: { label: "Business Name", max: 200 },
  role: { label: "Role", max: 120 },
  phone: { label: "Phone", max: 40 },
  email: { label: "Email", max: 254 },
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^[+()\d\s.-]{6,40}$/;

function readFields(raw) {
  const data = {};
  for (const [key, { label, max }] of Object.entries(FIELDS)) {
    const value = typeof raw?.[key] === "string" ? raw[key].trim() : "";
    if (!value) return { error: `${label} is required.` };
    if (value.length > max) return { error: `${label} is too long.` };
    data[key] = value;
  }
  if (!EMAIL_RE.test(data.email)) return { error: "Please enter a valid email address." };
  if (!PHONE_RE.test(data.phone)) return { error: "Please enter a valid phone number." };
  return { data };
}

async function sendNotification(data, { sheetSaved }) {
  const mail = getMailConfig();
  if (mail.error) throw new Error(mail.error);

  const fullName = `${data.firstName} ${data.lastName}`;
  const rows = Object.entries(FIELDS).map(([key, { label }]) => [label, data[key]]);
  const warning = sheetSaved
    ? ""
    : "WARNING: this registration could NOT be saved to the Google Sheet. This email is the only copy.";

  const text =
    (warning ? `${warning}\n\n` : "") +
    "New Register Your Interest submission\n\n" +
    rows.map(([label, value]) => `${label}: ${value}`).join("\n") +
    "\n";

  const html =
    (warning ? `<p style="color:#b91c1c"><strong>${escapeHtml(warning)}</strong></p>` : "") +
    "<h2>New Register Your Interest submission</h2>" +
    rows.map(([label, value]) => `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`).join("");

  const info = await mail.transporter.sendMail({
    from: `"Anamrina Website" <${mail.user}>`,
    replyTo: { name: fullName, address: data.email },
    to: mail.to,
    subject: `${subjectPrefix()}${sheetSaved ? "" : "[NOT SAVED TO SHEET] "}New registration of interest: ${fullName} (${data.businessName})`,
    text,
    html,
  });

  if (info.rejected?.length) {
    console.error("[register-interest] some recipients were refused:", info.rejected);
  }
  if (!info.accepted?.length) {
    throw new Error("Email server did not accept the message for any recipient.");
  }
  return info;
}

export async function POST(req) {
  let raw;
  try {
    raw = await req.json();
  } catch {
    return Response.json({ success: false, error: "Invalid request." }, { status: 400 });
  }

  const ip = getClientIp(req);
  if (checkContactRateLimit(`register:${ip}`).limited) {
    return Response.json(
      { success: false, error: "Too many submissions. Please try again later." },
      { status: 429 }
    );
  }

  const spam = validateContactAntiSpam(raw);
  if (spam.blocked) {
    if (spam.silent) {
      console.info("[register-interest] blocked", { reason: spam.reason, ip });
      return Response.json({ success: true });
    }
    return Response.json({ success: false, error: spam.message }, { status: 400 });
  }

  const { data, error } = readFields(raw);
  if (error) {
    return Response.json({ success: false, error }, { status: 400 });
  }

  // 1. Save to the Sheet first: it is the record that must not be lost.
  let sheetSaved = false;
  try {
    await appendToSheet(SHEET_TAB, {
      ...Object.fromEntries(Object.entries(FIELDS).map(([key, { label }]) => [label, data[key]])),
    });
    sheetSaved = true;
  } catch (err) {
    console.error("[register-interest] SHEET FAILED:", err?.message || err);
  }

  // 2. Then the notification email (flagged in the subject if the Sheet failed).
  let emailSent = false;
  try {
    const info = await sendNotification(data, { sheetSaved });
    emailSent = true;
    console.info("[register-interest] email sent", { messageId: info.messageId });
  } catch (err) {
    console.error("[register-interest] EMAIL FAILED:", err?.code || err?.message || err);
  }

  if (!sheetSaved && !emailSent) {
    // Nothing kept a copy: tell the visitor so they can reach us another way.
    console.error("[register-interest] LOST SUBMISSION: both Sheet and email failed", {
      email: data.email,
    });
    return Response.json(
      {
        success: false,
        error:
          "Sorry, we couldn't save your details just now. Please try again, or email us at info@anamrinarecruitment.com.",
      },
      { status: 502 }
    );
  }

  console.info("[register-interest] saved", { sheetSaved, emailSent });
  return Response.json({ success: true });
}
