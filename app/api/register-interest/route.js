import { handleFormSubmission } from "../../lib/formSubmission";

// Order here is the column order in the Sheet and the line order in the email.
const FIELDS = [
  { key: "firstName", label: "First Name", max: 80, required: true },
  { key: "lastName", label: "Last Name", max: 80, required: true },
  { key: "businessName", label: "Business Name", max: 200, required: true },
  { key: "role", label: "Role", max: 120, required: true },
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
  });
}
