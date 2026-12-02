import { escapeHtml, getMailConfig, smtpErrorMessage, subjectPrefix, verifySmtp } from "../../lib/mailer";
import { appendToSheet } from "../../lib/sheetBackup";
import {
  checkContactRateLimit,
  getClientIp,
  pickContactEmailFields,
  validateContactAntiSpam,
} from "../../lib/contactFormGuards";

function prettifyFieldName(str) {
  return str
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase())
    .replace(/\b\w/g, (c) => c.toUpperCase());
}


export async function GET() {
  const mail = getMailConfig();
  if (mail.error) {
    return Response.json({ ok: false, error: mail.error }, { status: 503 });
  }

  try {
    await verifySmtp(mail.transporter);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[send-email] SMTP verify failed:", error?.code || error?.message || error);
    return Response.json(
      { ok: false, error: smtpErrorMessage(error) },
      { status: 503 }
    );
  }
}

async function sendContactEmail(data, { sheetSaved }) {
  const mail = getMailConfig();
  if (mail.error) throw new Error(mail.error);

  const warning = sheetSaved
    ? ""
    : "WARNING: this message could NOT be saved to the Google Sheet. This email is the only copy.";

  let emailBody = warning ? `${warning}\n\n` : "";
  let emailBodyHtml = warning ? `<p style="color:#b91c1c"><strong>${escapeHtml(warning)}</strong></p>` : "";
  emailBody += "New Contact Form Submission\n\n";
  emailBodyHtml += "<h2>New Contact Form Submission</h2>";

  for (const [key, value] of Object.entries(data)) {
    if (key === "message") continue;
    if (value) {
      const displayValue = Array.isArray(value) ? value.join(", ") : value;
      emailBody += `${prettifyFieldName(key)}: ${displayValue}\n`;
      emailBodyHtml += `<p><strong>${escapeHtml(prettifyFieldName(key))}:</strong> ${escapeHtml(displayValue)}</p>`;
    }
  }

  emailBody += `Message:\n${data.message}\n`;
  emailBodyHtml += `<p><strong>Message:</strong><br/>${escapeHtml(data.message).replace(/\n/g, "<br/>")}</p>`;

  const info = await mail.transporter.sendMail({
    from: `"Anamrina Website" <${mail.user}>`,
    replyTo: { name: data.name, address: data.email },
    to: mail.to,
    subject: `${subjectPrefix()}${sheetSaved ? "" : "[NOT SAVED TO SHEET] "}New Contact Form Submission from ${data.name}`,
    text: emailBody,
    html: emailBodyHtml,
  });

  if (info.rejected?.length) {
    console.error("[send-email] some recipients were refused:", info.rejected);
  }
  if (!info.accepted?.length) {
    throw new Error("Email server did not accept the message for any recipient.");
  }
  return info;
}

export async function POST(req) {
  try {
    const raw = await req.json();
    const ip = getClientIp(req);

    const rate = checkContactRateLimit(ip);
    if (rate.limited) {
      return Response.json(
        { success: false, error: "Too many messages sent. Please try again later." },
        { status: 429 }
      );
    }

    const spam = validateContactAntiSpam(raw);
    if (spam.blocked) {
      if (spam.silent) {
        console.info("[send-email] blocked", { reason: spam.reason, ip });
        return Response.json({ success: true });
      }
      return Response.json({ success: false, error: spam.message }, { status: 400 });
    }

    const data = pickContactEmailFields(raw);

    if (!data.name?.trim() || !data.email?.trim() || !data.message?.trim()) {
      return Response.json(
        { success: false, error: "Name, email, and message are required." },
        { status: 400 }
      );
    }

    // 1. Save to the Sheet first: it is the record that must not be lost.
    let sheetSaved = false;
    try {
      await appendToSheet("Contact", {
        Name: data.name,
        Email: data.email,
        Company: data.company || "",
        "Enquiry Type": data.role || "",
        Experience: data.experience || "",
        Message: data.message,
      });
      sheetSaved = true;
    } catch (err) {
      console.error("[send-email] SHEET FAILED:", err?.message || err);
    }

    // 2. Then the notification email (flagged in the subject if the Sheet failed).
    let emailSent = false;
    let emailError;
    try {
      const info = await sendContactEmail(data, { sheetSaved });
      emailSent = true;
      console.info("[send-email] sent", { messageId: info.messageId, accepted: info.accepted });
    } catch (err) {
      emailError = err;
      console.error("[send-email] EMAIL FAILED:", err?.code || err?.message || err);
    }

    if (!sheetSaved && !emailSent) {
      console.error("[send-email] LOST SUBMISSION: both Sheet and email failed", { email: data.email });
      return Response.json(
        {
          success: false,
          error: `${smtpErrorMessage(emailError)} You can also email us at info@anamrinarecruitment.com.`,
        },
        { status: 502 }
      );
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("[send-email] failed:", error?.code || error?.message || error);
    return Response.json(
      { success: false, error: "Something went wrong. Please try again later." },
      { status: 500 }
    );
  }
}
