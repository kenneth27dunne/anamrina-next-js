import { getMailConfig, smtpErrorMessage, verifySmtp } from "../../lib/mailer";
import { handleFormSubmission } from "../../lib/formSubmission";
import { marketingColumn } from "../../lib/marketingConsent";

// Order here is the column order in the Sheet and the line order in the email.
const FIELDS = [
  { key: "name", label: "Name", max: 120, required: true },
  { key: "email", label: "Email", max: 254, required: true, type: "email" },
  { key: "company", label: "Company", max: 200 },
  { key: "role", label: "Enquiry Type", max: 80 },
  { key: "experience", label: "Experience", max: 40 },
  { key: "message", label: "Message", max: 5000, required: true },
];

// Health check for the SMTP login (see also /api/form-health).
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
    return Response.json({ ok: false, error: smtpErrorMessage(error) }, { status: 503 });
  }
}

export async function POST(req) {
  return handleFormSubmission(req, {
    form: "Contact",
    tag: "send-email",
    title: "New Contact Form Submission",
    fields: FIELDS,
    shortFieldKeys: ["name", "company", "role", "experience"],
    longFieldKey: "message",
    subject: (d) => `New Contact Form Submission from ${d.name}`,
    replyName: (d) => d.name,
    extraColumns: async (raw) => ({ columns: marketingColumn(raw) }),
  });
}
