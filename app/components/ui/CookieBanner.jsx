'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { OPEN_COOKIE_SETTINGS, readConsent, saveConsent } from '../../lib/cookieConsent';

// Asks before any analytics cookies are set. "Accept" and "Reject" look the same,
// so neither is pushed. Hidden on staff iPads in event mode (see register/useEventMode).
export default function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let eventDevice = false;
    try {
      eventDevice = Boolean(window.localStorage.getItem('anamrina-event-mode'));
    } catch {
      // Storage blocked: treat as a normal visitor.
    }
    if (!eventDevice && readConsent() === null) setOpen(true);

    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, reopen);
  }, []);

  if (!open) return null;

  const choose = (analytics) => {
    saveConsent(analytics);
    setOpen(false);
  };

  return (
    <div role="dialog" aria-labelledby="cookie-banner-title" className="cookie-banner">
      <p id="cookie-banner-title" className="cookie-banner-title">
        Cookies
      </p>
      <p className="cookie-banner-text">
        We&apos;d like to use Google Analytics cookies to see how people use our website, so we can improve it.
        They&apos;re only set if you accept. You can change your mind any time from the footer.{' '}
        <Link href="/cookies-policy" className="cookie-banner-link">
          Cookie policy
        </Link>
      </p>
      <div className="cookie-banner-actions">
        <button type="button" className="cookie-banner-button" onClick={() => choose(false)}>
          Reject
        </button>
        <button type="button" className="cookie-banner-button" onClick={() => choose(true)}>
          Accept
        </button>
      </div>
    </div>
  );
}

/** "Cookie settings" link for the footer: reopens the banner. */
export function CookieSettingsButton({ className, style }) {
  const open = () => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS));
  return (
    <button type="button" onClick={open} className={className} style={style}>
      Cookie settings
    </button>
  );
}
