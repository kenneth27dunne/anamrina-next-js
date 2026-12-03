'use client';

import { useEffect, useState } from 'react';
import { GoogleAnalytics as GA } from '@next/third-parties/google';
import { CONSENT_CHANGED, readConsent } from '../lib/cookieConsent';

// Loads Google Analytics only once the visitor has accepted analytics cookies
// (see CookieBanner). If they later reject, GA's own switch stops it sending.
export default function GoogleAnalytics() {
  const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    const update = () => setGranted(readConsent() === 'granted');
    update();
    window.addEventListener(CONSENT_CHANGED, update);
    return () => window.removeEventListener(CONSENT_CHANGED, update);
  }, []);

  useEffect(() => {
    if (GA_ID) window[`ga-disable-${GA_ID}`] = !granted;
  }, [GA_ID, granted]);

  if (!GA_ID || !granted) return null;
  return <GA gaId={GA_ID} />;
}
