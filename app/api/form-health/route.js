import { getMailConfig, verifySmtp } from "../../lib/mailer";
import { pingSheet } from "../../lib/sheetBackup";

export const dynamic = "force-dynamic";

// For an uptime monitor (e.g. UptimeRobot, keyword "\"ok\":true"). Returns 200 only
// when BOTH the email login and the Google Sheet work, otherwise 503 naming the
// part that failed. Exposes no settings or credentials.
export async function GET() {
  const [email, sheet] = await Promise.allSettled([
    (async () => {
      const mail = getMailConfig();
      if (mail.error) throw new Error(mail.error);
      await verifySmtp(mail.transporter);
    })(),
    pingSheet(),
  ]);

  const result = {
    ok: email.status === "fulfilled" && sheet.status === "fulfilled",
    email: email.status === "fulfilled" ? "ok" : "failing",
    sheet: sheet.status === "fulfilled" ? "ok" : "failing",
  };

  if (!result.ok) {
    console.error("[form-health] failing", {
      email: email.reason?.code || email.reason?.message,
      sheet: sheet.reason?.message,
    });
  }

  return Response.json(result, { status: result.ok ? 200 : 503 });
}
