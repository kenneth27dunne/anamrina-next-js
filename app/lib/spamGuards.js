// Server-side spam checks shared by the website forms.
// Counters live in memory, so they reset on each deploy or restart. That's
// acceptable for one App Platform instance; they're a brake, not a record.

const HONEYPOT_KEY = "companyWebsite";
const LOADED_AT_KEY = "_formLoadedAt";

const URL_RE = /(https?:\/\/|www\.|<a\s|\[url)/gi;

const counters = new Map();

function envInt(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Records one hit for `key`; returns true when the count in the window is over `max`. */
function hitOverLimit(key, windowMs, max) {
  const now = Date.now();
  const hits = (counters.get(key) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  counters.set(key, hits);

  if (counters.size > 5000) {
    for (const [k, v] of counters) {
      if (!v.length || now - v[v.length - 1] > 24 * 60 * 60 * 1000) counters.delete(k);
    }
  }
  return hits.length > max;
}

/** Per-visitor limit: FORM_RATE_LIMIT_MAX per FORM_RATE_LIMIT_WINDOW_MS (default 5 per 15 min). */
export function overVisitorLimit(form, ip) {
  return hitOverLimit(
    `ip:${form}:${ip || "unknown"}`,
    envInt("FORM_RATE_LIMIT_WINDOW_MS", envInt("CONTACT_FORM_RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000)),
    envInt("FORM_RATE_LIMIT_MAX", envInt("CONTACT_FORM_RATE_LIMIT_MAX", 5))
  );
}

/** Whole-site limit per form: FORM_GLOBAL_LIMIT_PER_HOUR (default 20). Stops a flood from many IPs. */
export function overSiteLimit(form) {
  return hitOverLimit(`site:${form}`, 60 * 60 * 1000, envInt("FORM_GLOBAL_LIMIT_PER_HOUR", 20));
}

/** Caps how many suspected-spam rows are written to the Sheet (default 60 an hour). */
export function overSpamSaveLimit() {
  return hitOverLimit("spam-saves", 60 * 60 * 1000, envInt("FORM_SPAM_SAVES_PER_HOUR", 60));
}

/**
 * True if the same form, email and content arrived in the last 10 minutes
 * (a double click or a resend). A changed submission is not a duplicate.
 */
export function isDuplicate(form, email, row) {
  const key = `dup:${form}:${String(email).toLowerCase()}:${JSON.stringify(row)}`;
  return hitOverLimit(key, 10 * 60 * 1000, 1);
}

/** Event (kiosk) sign-ups share one device: a higher whole-site cap, FORM_EVENT_LIMIT_PER_HOUR (default 150). */
export function overEventLimit(form) {
  return hitOverLimit(`event:${form}`, 60 * 60 * 1000, envInt("FORM_EVENT_LIMIT_PER_HOUR", 150));
}

/**
 * Event mode: the request carries the EVENT_KIOSK_KEY from the staff link.
 * Returns the event name to tag rows with, or null for a normal submission.
 */
export function kioskEventName(raw) {
  const key = process.env.EVENT_KIOSK_KEY;
  const given = raw?.kioskKey;
  if (!key || typeof given !== "string" || given.length !== key.length) return null;
  let diff = 0;
  for (let i = 0; i < key.length; i += 1) diff |= key.charCodeAt(i) ^ given.charCodeAt(i);
  if (diff !== 0) return null;
  const name = typeof raw.eventName === "string" ? raw.eventName.replace(/[<>]/g, "").trim().slice(0, 80) : "";
  return name || "Event";
}

/**
 * Honeypot and fill-time checks. Returns a reason string, or null.
 * `allowLongOpen` skips the maximum time, for event iPads left on the page
 * and sign-ups queued offline and sent later.
 */
export function botSignalReason(raw, { allowLongOpen = false } = {}) {
  const honeypot = raw?.[HONEYPOT_KEY];
  if (typeof honeypot === "string" && honeypot.trim()) return "hidden field filled in";

  const minMs = envInt("CONTACT_FORM_MIN_MS", 3000);
  const maxMs = envInt("CONTACT_FORM_MAX_MS", 60 * 60 * 1000);
  const elapsed = Date.now() - Number(raw?.[LOADED_AT_KEY]);
  if (!Number.isFinite(elapsed)) return "no form timestamp";
  if (elapsed < minMs) return "submitted too fast";
  if (elapsed > maxMs && !allowLongOpen) return "form open too long";
  return null;
}

/**
 * Content checks. `shortFields` (names, company, phone...) should never contain
 * links; `longText` (a message) may contain a couple.
 */
export function contentSpamReason(shortFields, longText = "") {
  for (const value of shortFields) {
    if (/[<>]/.test(value) || new RegExp(URL_RE.source, "i").test(value)) return "link or HTML in a short field";
  }
  const links = String(longText).match(URL_RE)?.length || 0;
  if (links > 2) return `${links} links in message`;
  return null;
}

/**
 * Cloudflare Turnstile check. Skipped when TURNSTILE_SECRET_KEY isn't set.
 * Fails open if Cloudflare can't be reached, so an outage there never blocks leads.
 */
export async function turnstileReason(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return null;
  if (!token || typeof token !== "string" || token.length > 2048) return "no security check token";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token, remoteip: ip }),
      signal: controller.signal,
    });
    const result = await res.json();
    if (result.success) return null;
    const codes = result["error-codes"] || [];
    if (codes.includes("internal-error")) return null;
    return `security check failed (${codes.join(", ") || "unknown"})`;
  } catch (err) {
    console.error("[spam-guards] Turnstile unreachable, allowing:", err?.message || err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
