import { after } from "next/server";
import { escapeHtml, getMailConfig, subjectPrefix } from "./mailer";
import { appendToSheet } from "./sheetBackup";
import { getClientIp } from "./contactFormGuards";
import {
  botSignalReason,
  contentSpamReason,
  isDuplicate,
  kioskEventName,
  overEventLimit,
  overSiteLimit,
  overSpamSaveLimit,
  overVisitorLimit,
  turnstileReason,
} from "./spamGuards";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^[+()\d\s.-]{6,40}$/;
const FALLBACK_CONTACT = "info@anamrinarecruitment.com";

/** The site the form was submitted on, e.g. "https://anamrina-dev-et8zs.ondigitalocean.app". */
export function getSiteOrigin(req) {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "unknown")
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.:-]/g, "");
  const proto = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim()
    || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto === "http" ? "http" : "https"}://${host}`;
}

function readFields(raw, fields) {
  const data = {};
  for (const field of fields) {
    const value = typeof raw?.[field.key] === "string" ? raw[field.key].trim() : "";
    if (!value && field.required) return { error: `${field.label} is required.` };
    if (value.length > field.max) return { error: `${field.label} is too long.` };
    if (value && field.options && !field.options.includes(value)) {
      return { error: `Please choose an answer for ${field.label}.` };
    }
    if (value && field.type === "email" && !EMAIL_RE.test(value)) {
      return { error: "Please enter a valid email address." };
    }
    if (value && field.type === "phone" && !PHONE_RE.test(value)) {
      return { error: "Please enter a valid phone number." };
    }
    data[field.key] = value;
  }
  return { data };
}

/** Raw values as Sheet columns, for spam rows that failed validation. */
function looseRow(raw, fields) {
  return Object.fromEntries(
    fields.map((f) => [f.label, typeof raw?.[f.key] === "string" ? raw[f.key].slice(0, f.max) : ""])
  );
}

function toRow(data, fields) {
  return Object.fromEntries(fields.map((f) => [f.label, data[f.key] || ""]));
}

async function sendNotification({ title, subject, row, replyTo, sheetSaved, site }) {
  const mail = getMailConfig();
  if (mail.error) throw new Error(mail.error);

  const warning = sheetSaved
    ? ""
    : "WARNING: this submission could NOT be saved to the Google Sheet. This email is the only copy.";
  const entries = Object.entries(row).filter(([, value]) => value);

  const text =
    (warning ? `${warning}\n\n` : "") +
    `${title}\n\n` +
    entries.map(([label, value]) => `${label}: ${value}`).join("\n") +
    `\n\n--\nSent from ${site}\n`;

  const html =
    (warning ? `<p style="color:#b91c1c"><strong>${escapeHtml(warning)}</strong></p>` : "") +
    `<h2>${escapeHtml(title)}</h2>` +
    entries
      .map(
        ([label, value]) =>
          `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value).replace(/\n/g, "<br/>")}</p>`
      )
      .join("") +
    `<hr/><p style="color:#6b7280;font-size:12px">Sent from ${escapeHtml(site)}</p>`;

  const info = await mail.transporter.sendMail({
    from: `"Anamrina Website" <${mail.user}>`,
    replyTo,
    to: mail.to,
    cc: mail.cc,
    subject: `${subjectPrefix(site)}${sheetSaved ? "" : "[NOT SAVED TO SHEET] "}${subject}`,
    text,
    html,
  });

  if (info.rejected?.length) console.error(`[forms] some recipients were refused:`, info.rejected);
  if (!info.accepted?.length) throw new Error("Email server did not accept the message for any recipient.");
  return info;
}

async function saveSpam(form, row, reason, tag) {
  console.info(`[${tag}] suspected spam: ${reason}`);
  if (overSpamSaveLimit()) return;
  try {
    await appendToSheet("Spam", { Form: form, Reason: reason, ...row }, { notify: false });
  } catch (err) {
    console.error(`[${tag}] could not save spam row:`, err?.message || err);
  }
}

const ok = () => Response.json({ success: true });
const fail = (status, error) => Response.json({ success: false, error }, { status });

/**
 * Handles one form submission:
 *   limits -> validation -> spam checks -> save to Sheet and email (together).
 * Suspected spam is saved quietly to the "Spam" tab (no alerts) and the visitor
 * still sees success, so a real lead caught by mistake is never lost.
 *
 * config: { form, tag, title, fields, shortFieldKeys, longFieldKey, subject(data), replyName(data),
 *           allowEventMode, extraColumns(raw) }
 * extraColumns returns { columns: { label: value }, subjectTag: "[Tag] " } (both optional).
 */
export async function handleFormSubmission(req, config) {
  const { form, tag, fields } = config;

  let raw;
  try {
    raw = await req.json();
  } catch {
    return fail(400, "Invalid request.");
  }

  const ip = getClientIp(req);
  const site = getSiteOrigin(req);

  // Event mode (staff iPad at a roadshow): one device signs up many people, so the
  // per-visitor limit and Turnstile are skipped and a higher event cap applies.
  const eventName = config.allowEventMode ? kioskEventName(raw) : null;
  const tagRow = (row) => (eventName ? { Website: site, Event: eventName, ...row } : { Website: site, ...row });

  if (eventName) {
    if (overEventLimit(form)) {
      console.error(`[${tag}] EVENT LIMIT reached for ${eventName}`);
      return fail(429, "Too many sign-ups this hour. Please wait a few minutes and try again.");
    }
  } else {
    if (overVisitorLimit(form, ip)) {
      console.info(`[${tag}] visitor rate limit`, { ip });
      return fail(429, "Too many submissions. Please try again later.");
    }
    if (overSiteLimit(form)) {
      console.error(`[${tag}] SITE-WIDE LIMIT reached: unusually many submissions this hour`);
      return fail(
        429,
        `We're receiving an unusual number of messages right now. Please email us at ${FALLBACK_CONTACT}.`
      );
    }
  }

  const spamBase = tagRow(looseRow(raw, fields));

  const botReason =
    botSignalReason(raw, { allowLongOpen: Boolean(eventName) }) ||
    (eventName ? null : await turnstileReason(raw?.turnstileToken, ip));
  if (botReason) {
    after(() => saveSpam(form, spamBase, botReason, tag));
    return ok();
  }

  const { data, error } = readFields(raw, fields);
  if (error) return fail(400, error);

  const contentReason = contentSpamReason(
    config.shortFieldKeys.map((k) => data[k] || ""),
    config.longFieldKey ? data[config.longFieldKey] : ""
  );
  if (contentReason) {
    after(() => saveSpam(form, spamBase, contentReason, tag));
    return ok();
  }

  // Extra columns worked out by the form itself (e.g. prize draw entry, source page).
  const extra = config.extraColumns ? await config.extraColumns(raw) : {};
  const row = tagRow({ ...toRow(data, fields), ...extra.columns });

  if (isDuplicate(form, data.email, row)) {
    console.info(`[${tag}] duplicate within 10 minutes, not saved again`);
    return ok();
  }

  // Save to the Sheet (the record) and send the email at the same time. Each takes
  // a few seconds, so waiting for one after the other made the form feel slow.
  const email = (sheetSaved) =>
    sendNotification({
      title: config.title,
      subject: `${extra.subjectTag || ""}${config.subject(data)}${eventName ? ` - at ${eventName}` : ""}`,
      row,
      replyTo: { name: config.replyName(data), address: data.email },
      sheetSaved,
      site,
    });

  const sheetTask = appendToSheet(form, row).then(
    () => true,
    (err) => {
      console.error(`[${tag}] SHEET FAILED:`, err?.message || err);
      return false;
    }
  );
  const emailTask = email(true).then(
    (info) => {
      console.info(`[${tag}] email sent`, { messageId: info.messageId });
      return true;
    },
    (err) => {
      console.error(`[${tag}] EMAIL FAILED:`, err?.code || err?.message || err);
      return false;
    }
  );

  // The visitor gets an answer as soon as either copy is safe; the other one
  // finishes after the response.
  const saved = await firstSuccess([sheetTask, emailTask]);

  after(async () => {
    const [sheetSaved, emailSent] = await Promise.all([sheetTask, emailTask]);
    if (!sheetSaved && emailSent) {
      // The first email didn't know the Sheet would fail: send a flagged copy so
      // nobody relies on the Sheet having this one.
      try {
        await email(false);
      } catch (err) {
        console.error(`[${tag}] flagged email failed too:`, err?.code || err?.message || err);
      }
    }
    if (sheetSaved || emailSent) console.info(`[${tag}] saved`, { sheetSaved, emailSent, site });
  });

  if (!saved) {
    console.error(`[${tag}] LOST SUBMISSION: both Sheet and email failed`, { email: data.email });
    return fail(
      502,
      `Sorry, we couldn't save your details just now. Please try again, or email us at ${FALLBACK_CONTACT}.`
    );
  }
  return ok();
}

/** Resolves true as soon as any task resolves true, or false once all resolve false. */
function firstSuccess(tasks) {
  return new Promise((resolve) => {
    let left = tasks.length;
    for (const task of tasks) {
      task.then((succeeded) => {
        if (succeeded) resolve(true);
        else if (--left === 0) resolve(false);
      });
    }
  });
}
