// Prize draw settings for /win, read through the Google Apps Script web app from
// the "Anamrina Prize Draw Settings" spreadsheet (see scripts/google-sheet-webhook.gs).
// Staff add one row per draw with start and end dates; the script returns the
// draw running today and the site picks up changes within a few minutes.
// The prize is deliberately never shown, so it can change at the last minute.
//
// If the settings can't be read, the last good copy is used. With no copy at all,
// /win behaves like the normal register page, so sign-ups are never blocked.

const CACHE_MS = 3 * 60 * 1000;
const STALE_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 8000;
// Checking an entry can wait longer than a page load: Apps Script sometimes takes
// 20-30 seconds to answer, and the form already waits that long for the Sheet.
const ENTRY_TIMEOUT_MS = 25000;
const TIME_ZONE = "Europe/Dublin";

let cached = null; // { settings, at }

/** Accepts "2027-01-31" or "31/01/2027". Returns "yyyy-mm-dd" or "". */
function normaliseDate(value) {
  const text = String(value || "").trim();
  let m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

/** Today's date in Ireland as "yyyy-mm-dd". */
function todayInIreland(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** "31 January 2027" */
export function formatClosingDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
}

async function fetchSettings(timeoutMs) {
  const url = process.env.SHEET_WEBHOOK_URL;
  if (!url) throw new Error("SHEET_WEBHOOK_URL is not set.");
  const label = process.env.FORM_ENV_LABEL?.trim();
  const query = `draw=${encodeURIComponent(label || "1")}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}${query}`, {
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
    });
    const body = await res.json();
    if (!body?.ok || !body.draw) throw new Error(body?.error || `Draw settings responded ${res.status}`);
    return {
      name: String(body.draw.name || "").trim().slice(0, 80),
      opensOn: normaliseDate(body.draw.opensOn),
      closesOn: normaliseDate(body.draw.closesOn),
    };
  } finally {
    clearTimeout(timer);
  }
}

let refreshing = null; // the fetch in progress, so visitors share one

function refresh(timeoutMs = TIMEOUT_MS) {
  refreshing ??= fetchSettings(timeoutMs)
    .then((settings) => {
      cached = { settings, at: Date.now() };
      return settings;
    })
    .catch((err) => {
      console.error("[prize-draw] could not read draw settings:", err?.message || err);
      if (cached) {
        // Keep using the last good copy, and try again in a minute.
        cached.at = Date.now() - CACHE_MS + 60 * 1000;
        return cached.settings;
      }
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function getSettings() {
  const age = cached ? Date.now() - cached.at : Infinity;
  if (age < CACHE_MS) return cached.settings;
  // A copy from the last hour is used straight away while a fresh one is fetched,
  // so a sign-up never waits on Google. Draws run by the day, so that's close enough.
  if (age < STALE_MS) {
    refresh();
    return cached.settings;
  }
  return refresh();
}

/**
 * The "Prize draw" value saved for a visitor who ticked the entry box.
 * The site checks the draw itself instead of trusting the name the browser sent.
 */
export async function drawEntryValue(clientDrawName, now = new Date()) {
  const claimed = String(clientDrawName || "").trim().slice(0, 80) || "unknown draw";
  // With no copy yet (e.g. just after a redeploy) the quick check can time out,
  // so try once more with a longer wait before giving up.
  const settings = (await getSettings()) ?? (await refresh(ENTRY_TIMEOUT_MS));
  if (!settings) return `${claimed} (could not check the draw was open)`;
  const open = await getOpenDraw(now);
  if (!open) return `Not entered: draw closed (${claimed})`;
  return open.name;
}

/**
 * The draw that is open right now, or null.
 * Returns { name, opensOn, closesOn: "yyyy-mm-dd", closesLabel: "31 January 2027" }.
 * A draw with no closing date is treated as closed, so it can't run forever by mistake.
 */
export async function getOpenDraw(now = new Date()) {
  const settings = await getSettings();
  if (!settings?.name || !settings.closesOn) return null;
  const today = todayInIreland(now);
  if (today > settings.closesOn) return null;
  if (settings.opensOn && today < settings.opensOn) return null;
  return { ...settings, closesLabel: formatClosingDate(settings.closesOn) };
}
