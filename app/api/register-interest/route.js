import { handleFormSubmission } from "../../lib/formSubmission";
import { drawEntryValue } from "../../lib/prizeDraw";
import { CLOUD_SETUP_VALUES } from "../../lib/registerOptions";
import { marketingColumn } from "../../lib/marketingConsent";

// Which page the sign-up came from: /register (the original QR code and site links)
// or /win (the prize draw QR code).
const SOURCES = { "/register": "Register page", "/win": "Prize draw page (/win)" };

async function extraColumns(raw) {
  const columns = { Source: SOURCES[raw?.source] || "Register page", ...marketingColumn(raw) };
  if (raw?.drawEntry !== true) return { columns };

  const entry = await drawEntryValue(raw.drawName);
  columns["Prize draw"] = entry;
  const entered = !entry.startsWith("Not entered");
  return { columns, subjectTag: entered ? "[Prize draw entry] " : "" };
}

// Order here is the column order in the Sheet and the line order in the email.
const FIELDS = [
  { key: "firstName", label: "First Name", max: 80, required: true },
  { key: "lastName", label: "Last Name", max: 80, required: true },
  { key: "businessName", label: "Business Name", max: 200, required: true },
  { key: "role", label: "Role", max: 120, required: true },
  { key: "cloudSetup", label: "Cloud setup", max: 60, required: true, options: CLOUD_SETUP_VALUES },
  { key: "phone", label: "Phone", max: 40, required: true, type: "phone" },
  { key: "email", label: "Email", max: 254, required: true, type: "email" },
];

export async function POST(req) {
  return handleFormSubmission(req, {
    form: "Register Interest",
    tag: "register-interest",
    title: "New Register Your Interest submission",
    fields: FIELDS,
    shortFieldKeys: ["firstName", "lastName", "businessName", "role", "phone"],
    subject: (d) => `New registration of interest: ${d.firstName} ${d.lastName} (${d.businessName})`,
    replyName: (d) => `${d.firstName} ${d.lastName}`,
    allowEventMode: true,
    extraColumns,
  });
}
