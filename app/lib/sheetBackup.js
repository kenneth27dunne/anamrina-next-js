// Saves form submissions to a Google Sheet through a Google Apps Script web app
// (see scripts/google-sheet-webhook.gs and docs/register-interest-setup.md).
// The Sheet is the durable record; email is only a notification on top of it.

// Apps Script is sometimes slow to start, so allow it a generous time.
const SHEET_TIMEOUT_MS = 25000;

function getSheetConfig() {
  const url = process.env.SHEET_WEBHOOK_URL;
  const secret = process.env.SHEET_WEBHOOK_SECRET;
  if (!url || !secret) {
    return { error: "Sheet backup is not configured (SHEET_WEBHOOK_URL / SHEET_WEBHOOK_SECRET)." };
  }
  return { url, secret };
}

async function callSheet(url, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SHEET_TIMEOUT_MS);
  try {
    // Apps Script answers with a redirect to the real response; fetch follows it.
    const res = await fetch(url, { ...init, redirect: "follow", signal: controller.signal, cache: "no-store" });
    const text = await res.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      // Non-JSON usually means a Google sign-in or error page: the web app is
      // not deployed with access "Anyone".
    }
    if (!res.ok || !body?.ok) {
      throw new Error(body?.error || `Sheet webhook responded ${res.status}`);
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Appends one row to the Sheet. `form` names the tab (e.g. "Register Interest"),
 * `fields` is an ordered object of column -> value.
 *
 * FORM_ENV_LABEL (e.g. "TEST") puts rows in a separate "TEST - <form>" tab.
 * SHEET_NOTIFY_TO is a comma-separated list the Sheet emails from Gmail for each new row.
 */
export async function appendToSheet(form, fields, { notify = true } = {}) {
  const config = getSheetConfig();
  if (config.error) throw new Error(config.error);

  const label = process.env.FORM_ENV_LABEL?.trim();
  return callSheet(config.url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      secret: config.secret,
      form: label ? `${label} - ${form}` : form,
      fields,
      notify: notify ? process.env.SHEET_NOTIFY_TO || "" : "",
    }),
  });
}

/** Read-only health check: confirms the web app is reachable and can open the Sheet. */
export async function pingSheet() {
  const config = getSheetConfig();
  if (config.error) throw new Error(config.error);
  return callSheet(config.url, { method: "GET" });
}
