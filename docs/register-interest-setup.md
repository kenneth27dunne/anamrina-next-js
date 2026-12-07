# Website forms: setup (Register Your Interest + Contact)

Both forms (`/register` and the contact form) handle each submission in this order:

1. **Saved to a Google Sheet** (the permanent record). Register Your Interest and Contact each
   get their own tab.
2. **Emailed** to everyone in `EMAIL_TO` through the GoDaddy SMTP login. If step 1 failed, the
   subject starts with `[NOT SAVED TO SHEET]`.
3. **Gmail alert** from the Sheet itself to everyone in `SHEET_NOTIFY_TO`. That alert doesn't
   depend on GoDaddy or DigitalOcean.

The register form has two steps: **Your business** (business name, role, and how cloud-based the
practice is) and then **Your details** (name, phone, email and, on `/win`, the draw box). The
cloud question's wording and answers are in `app/lib/registerOptions.js`; the site only accepts
those answers, and saves the chosen one in a **Cloud setup** column.

The visitor sees a confirmation if the Sheet **or** the email worked, and after 5 seconds the
form resets for the next person. If both failed, they see an
error asking them to try again or email info@anamrinarecruitment.com. The site never shows a
success message when nothing was saved.

The Sheet is **Anamrina Website Submissions**, with the Apps Script project
**Anamrina Form Webhook** attached (Extensions → Apps Script). The script's code is in
`scripts/google-sheet-webhook.gs`.

## Settings for each site

Set these in DigitalOcean under App Platform → the app → Settings → **App-Level Environment
Variables**. Tick **Encrypt** for the secret.

| Setting | Test site (anamrina-dev) and local | Live site (whale-app) |
| --- | --- | --- |
| `EMAIL_TO` | your own address | Anamrina's addresses, comma-separated |
| `EMAIL_CC` | *(leave unset)* | addresses copied on every form email, e.g. `robbie@anamrina.com` |
| `SHEET_NOTIFY_TO` | your own address | Anamrina's addresses, comma-separated |
| `FORM_ENV_LABEL` | `TEST` | *(leave unset)* |
| `SHEET_WEBHOOK_URL` | the web app URL (the same for both) | the same |
| `SHEET_WEBHOOK_SECRET` | the `SECRET` script property (the same for both) | the same |
| `UNDER_CONSTRUCTION` | `false` | `true` until the redesign is approved |
| `EVENT_KIOSK_KEY` | its own random key | a different random key (encrypted) |

A list is written like `a@anamrinarecruitment.com, b@anamrinarecruitment.com`. Changing a list
in DigitalOcean redeploys the site. No code change is needed.

`FORM_ENV_LABEL=TEST` adds `[TEST]` to every email subject and saves rows to
**TEST - Register Interest**, **TEST - Contact** and **TEST - Spam** tabs in a separate
spreadsheet, **Anamrina Website Submissions (TEST)**, so test submissions never show in the
live Sheet. (Until `setupTestSheet` has been run once, see below, those tabs are created in
the live Sheet instead.)

## Which site sent it

Every email, Sheet row and Gmail alert includes a **Website** line, such as
`https://anamrina-dev-et8zs.ondigitalocean.app`. It's taken from the request itself, so it
can't be set wrongly. Email subjects are also marked:

- `[TEST]` when `FORM_ENV_LABEL=TEST` is set.
- Otherwise `[<site address>]` for anything other than anamrinarecruitment.com, for example
  `[localhost:3000]` or `[whale-app-xxxx.ondigitalocean.app]`.
- No prefix on the live domain.

## Spam protection

The shared code is in `app/lib/formSubmission.js` and `app/lib/spamGuards.js`.

| Check | What happens |
| --- | --- |
| Hidden trap field filled in, form sent within 3 seconds, or open longer than an hour | Saved to the **Spam** tab, no alerts. The visitor sees success. |
| A link or HTML in a name, company, role or phone field, or more than 2 links in a message | Saved to the **Spam** tab, no alerts. The visitor sees success. |
| Turnstile check missing or failed (only when Turnstile is on) | Saved to the **Spam** tab, no alerts. The visitor sees success. |
| The same person sends the same details again within 10 minutes | Not saved or emailed again. |
| More than 5 submissions from one visitor in 15 minutes | Refused, with "Too many submissions". |
| More than 20 submissions to one form in an hour, across the whole site | Refused, with a message to email info@ directly. The log shows `SITE-WIDE LIMIT`. |

The Spam tab exists so that a real person caught by mistake is never lost. **Check it now
and then.** It stores at most 60 rows an hour, so a flood can't fill the Sheet. All limits
reset when the site redeploys.

### Turnstile (recommended, free)

Cloudflare Turnstile is a security check that most visitors never notice. To turn it on:

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) (a free account), then go to
   **Turnstile → Add widget**.
2. Name it "Anamrina website" and add these hostnames: `anamrinarecruitment.com`,
   `www.anamrinarecruitment.com`, `anamrina-dev-et8zs.ondigitalocean.app` and `localhost`.
   Choose the **Managed** mode.
3. Copy the **Site key** and **Secret key** into each site's settings:
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: the site key. It's used when the site is built, so
     redeploy after adding it.
   - `TURNSTILE_SECRET_KEY`: the secret key, with **Encrypt** ticked.

Set both keys or neither. With only the secret key, every submission goes to the Spam tab.
If Cloudflare itself can't be reached, submissions are let through rather than blocked.

## Event mode (roadshow iPad)

At events, one iPad signs up many visitors, often on patchy venue Wi-Fi. Event mode makes
the Register Your Interest page suitable for that.

**Setup, once per site:** add `EVENT_KIOSK_KEY` to the site's settings in DigitalOcean. Use a
long random value with **Encrypt** ticked, and a different one on each site. Generate one with:

```powershell
-join ((1..24) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
```

**At each event:** on the iPad, open this link once:

```
https://www.anamrinarecruitment.com/register?kiosk=<EVENT_KIOSK_KEY>&event=<Event name>
```

For example, `&event=Accountex%20Dublin%202027` (`%20` is a space). The key and event name are
saved on the iPad and removed from the address bar, so visitors don't see them. Reloading the
page keeps event mode on.

What changes on that iPad:

- **No per-visitor limit.** Event sign-ups share their own limit of 150 an hour, set with
  `FORM_EVENT_LIMIT_PER_HOUR`.
- **No Turnstile check**, and the page can stay open all day.
- **The form clears itself** 6 seconds after "Thank you", or straight away with
  **Register another person**. A half-filled form is cleared after 3 minutes without typing.
- **Offline queue.** If the Wi-Fi drops or the site can't save, the visitor still sees
  "Thank you". The sign-up is kept on the iPad and retried every 30 seconds and as soon as the
  connection is back.
- **A staff line at the bottom** shows the event name and how many sign-ups are waiting to send.
  **Before leaving an event, check it says "all sign-ups sent".** Sign-ups still waiting
  are stored only on that iPad.
- **Every row and email is tagged.** Rows get an **Event** column, and the email subject ends
  with "- at <Event name>".
- **Exit** on the staff line turns event mode off on that device.

The hidden trap field and the link checks still apply. If the key ever leaks, change
`EVENT_KIOSK_KEY` and reopen the link on the iPad with the new key.

## Prize draw (/win)

The prize draw QR code points to `https://www.anamrinarecruitment.com/win`. That page is the
register form with a draw banner and a tick box: *"Enter me into the prize draw. I've read and
accept the draw terms."* The terms are at `/win/terms`.

**Running a draw:** the settings are kept apart from the leads, in their own Google Sheet,
**Anamrina Prize Draw Settings**. The live site reads its **Prize draws** tab; the test site
reads **TEST - Prize draws**. Each draw is one row:

| Column | Example | Notes |
| --- | --- | --- |
| Draw name | `Roadshow prize draw` | Saved with each entry. |
| Prize (not shown on the website) | `€250 voucher` | For staff records only. |
| Start date | `02/12/2026` | The first day to enter. Double-click the cell to pick a date. |
| End date | `31/01/2027` | The last day to enter. Entries close at midnight Irish time. |
| Status (automatic) | `Running now` | Worked out from the dates. Don't type in it. |
| Notes | | Anything useful, such as who picked the winner. |

Status shows **Running now** (on the website today), **Scheduled** (starts later),
**Finished** or **Needs dates**. Only a draw that's running appears on `/win`.

- **New seasonal draw:** add a row with its dates. You can add it weeks ahead; it starts by itself.
- **Stop a draw early:** change its end date to yesterday, or delete the row.
- **Two draws overlap:** the one that started most recently is shown.

Keep old rows as a record. The site picks up changes within about 3 minutes, with no redeploy.
The printed QR code stays the same.

The site never names the prize. It says "for a chance to win", and the terms refer to the prize
advertised at the event or in promotional materials. The prize can change at the last minute
without touching the website.

When no draw is running (no row says Running now, or the Sheet can't be read and the site has
no earlier copy), `/win` shows the normal register form. Sign-ups are
never blocked.

**What each entry records:**
- A **Prize draw** column in the Register Interest tab, with the draw name. If someone ticked
  the box after the draw closed, it says `Not entered: draw closed (…)`. The site checks the
  draw itself and doesn't trust what the browser sends.
- A **Source** column on every row: `Register page` (the original QR code and site links) or
  `Prize draw page (/win)`.
- The email subject starts with `[Prize draw entry]`, and the email lists the draw.

**Picking a winner:** filter the **Prize draw** column on the draw name. Each person gets one
entry, so ignore repeat entries from the same email address (Data → Data cleanup → Remove
duplicates on a copy of the rows). Then pick a random row, for example with
`=INDEX(range, RANDBETWEEN(1, ROWS(range)))`.

**At events:** open `/win?kiosk=<EVENT_KIOSK_KEY>&event=<Event name>` on the iPad to use event
mode on the draw page.

**The QR code itself** uses error correction level H, so the logo in the middle doesn't stop
it scanning. Print it at least 2.5 cm wide; about 4–5 cm suits an A5 flyer. Always use
`www.` in links: `anamrinarecruitment.com/win` without `www` doesn't work, because the domain
only forwards its home page.

## Under construction

With `UNDER_CONSTRUCTION=true`, every page redirects to `/under-construction`, except
`/register`, `/win` (and its terms), `/privacy-policy` and `/cookies-policy`.

## Recreating the Sheet from scratch

1. Create a Google Sheet, then open **Extensions → Apps Script**.
2. Replace the starter code with `scripts/google-sheet-webhook.gs` and save.
3. Choose **setup** in the function list and click **Run**. Approve the permissions Google asks
   for: access to this spreadsheet, and sending email as you. This creates the `SECRET`
   script property.
4. Click **Deploy → New deployment**. Choose the type **Web app**, set **Execute as: Me** and
   **Who has access: Anyone**, then click **Deploy** and copy the URL that ends in `/exec`.
   Without the secret, a request is refused and nothing is written.
5. Put the URL and the `SECRET` (Project Settings → Script properties) into the settings above.

**If you change the script later,** use **Deploy → Manage deployments → Edit → Version: New version**.
That keeps the same URL. A *new* deployment would get a new URL.

The script also serves the prize draw settings (`?draw=1`, or `?draw=TEST` for the test site).
They come from the separate **Anamrina Prize Draw Settings** spreadsheet. To create it, choose
**setupDrawSheet** in the function list and click **Run** once. That saves its ID as the
`DRAW_SHEET_ID` script property and sets up both **Prize draws** tabs. Until then, no draw runs.

Test-site rows go to their own spreadsheet, **Anamrina Website Submissions (TEST)**. To create
it, choose **setupTestSheet** in the function list and click **Run** once. That saves its ID as
the `TEST_SHEET_ID` script property and moves any **TEST - ...** tabs out of the live Sheet.
It's safe to run again: rows that landed in a TEST tab in the meantime are added to the test
spreadsheet.

Gmail allows about 100 alert emails a day from a personal Google account. Each recipient
counts towards that.

## Get an alert when something breaks

`GET /api/form-health` returns `{"ok":true,"email":"ok","sheet":"ok"}` with status 200 when both
the email login and the Sheet work. If either fails, it returns status 503 and names the part
that failed. It never shows passwords or other settings.

Set up a free [UptimeRobot](https://uptimerobot.com) monitor:

- **Monitor type:** Keyword
- **URL:** `https://www.anamrinarecruitment.com/api/form-health` (add a second monitor for
  the test site if you want)
- **Keyword:** `"ok":true`, alert when the keyword does **not** exist
- **Interval:** 5 minutes or longer (each check logs in to the email server)
- **Alert contact:** an address that does **not** use the GoDaddy mailbox, so the alert still
  arrives when GoDaddy email is the thing that's broken.

## Test after each deploy

Submit each form once with your own details, then check that:
- a new row appears in the right tab,
- the notification email arrives (check spam the first time),
- the Gmail alert arrives.

## Troubleshooting

| What you see | Likely cause |
| --- | --- |
| `sheet: failing`; logs say `Sheet webhook responded 401/403` or a non-JSON reply | The web app isn't deployed with **Who has access: Anyone**, or the URL belongs to an old deployment. |
| `unauthorized` in the logs | `SHEET_WEBHOOK_SECRET` doesn't match the script's `SECRET` property. |
| `email: failing` | The GoDaddy SMTP login was refused (password changed, or the mailbox moved to Microsoft 365), or DigitalOcean is blocking the email port. |
| Emails say `[NOT SAVED TO SHEET]` | Same causes as `sheet: failing`. Copy those submissions into the Sheet by hand. |
| No Gmail alert | `SHEET_NOTIFY_TO` isn't set, or the daily Gmail limit has been reached. |
| A real enquiry never arrived | Check the **Spam** tab and its **Reason** column. |
| Visitors are told to email info@ directly | The site-wide hourly limit was reached. Look for `SITE-WIDE LIMIT` in the logs. |

Look for lines starting with `[register-interest]`, `[send-email]` and `[form-health]` in
App Platform → Runtime Logs. Those logs are cleared on each redeploy, so they aren't a record.
