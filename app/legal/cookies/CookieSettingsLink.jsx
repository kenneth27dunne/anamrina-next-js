'use client';

import { openCookieSettings } from '../../lib/cookieConsent';

/** In-text link that reopens the cookie choice banner. */
export default function CookieSettingsLink({ className }) {
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      open your cookie settings
    </button>
  );
}
