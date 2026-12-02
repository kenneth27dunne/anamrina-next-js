# Website forms: setup (Register Your Interest + Contact)

Both forms (`/register` and the contact form) handle each submission in this order:

1. **Saved to a Google Sheet** (the permanent record). Register Your Interest and Contact each
   get their own tab.
2. **Emailed** to everyone in `EMAIL_TO` through the GoDaddy SMTP login. If step 1 failed, the
   subject starts with `[NOT SAVED TO SHEET]`.
3. **Gmail alert** from the Sheet itself to everyone in `SHEET_NOTIFY_TO`. That alert doesn't
   depend on GoDaddy or DigitalOcean.

The visitor sees "Thank you" if the Sheet **or** the email worked. If both failed, they see an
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
| `SHEET_NOTIFY_TO` | your own address | Anamrina's addresses, comma-separated |
| `FORM_ENV_LABEL` | `TEST` | *(leave unset)* |
| `SHEET_WEBHOOK_URL` | the web app URL (the same for both) | the same |
| `SHEET_WEBHOOK_SECRET` | the `SECRET` script property (the same for both) | the same |
| `UNDER_CONSTRUCTION` | `false` | `true` until the redesign is approved |

A list is written like `a@anamrinarecruitment.com, b@anamrinarecruitment.com`. Changing a list
in DigitalOcean redeploys the site. No code change is needed.

`FORM_ENV_LABEL=TEST` adds `[TEST]` to every email subject and saves rows to separate
**TEST - Register Interest** and **TEST - Contact** tabs, so test submissions never mix with
real leads.

## Under construction

With `UNDER_CONSTRUCTION=true`, every page redirects to `/under-construction`, except
`/register`, `/privacy-policy` and `/cookies-policy`.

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

Look for lines starting with `[register-interest]`, `[send-email]` and `[form-health]` in
App Platform → Runtime Logs. Those logs are cleared on each redeploy, so they aren't a record.
