// The visitor's cookie choice. Google Analytics only loads after "Accept".
// The choice is kept in this browser's storage (not a cookie) and asked again
// after 6 months, in line with the Data Protection Commission's guidance.
// See app/legal/cookies/page.jsx (the Cookie Policy), which lists everything the site stores.

export const CONSENT_KEY = 'anamrina-cookie-consent';
export const CONSENT_CHANGED = 'anamrina-consent-changed';
export const OPEN_COOKIE_SETTINGS = 'anamrina-open-cookie-settings';

const ASK_AGAIN_MS = 182 * 24 * 60 * 60 * 1000; // about 6 months

/** 'granted', 'denied', or null when the visitor hasn't chosen (or chose long ago). */
export function readConsent() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CONSENT_KEY));
    if (!saved || typeof saved.analytics !== 'boolean') return null;
    if (!(Date.now() - Date.parse(saved.at) < ASK_AGAIN_MS)) return null;
    return saved.analytics ? 'granted' : 'denied';
  } catch {
    return null;
  }
}

export function saveConsent(analytics) {
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics, at: new Date().toISOString() }));
  } catch {
    // Private browsing can block storage: the choice still applies to this visit.
  }
  if (!analytics) removeAnalyticsCookies();
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED, { detail: analytics ? 'granted' : 'denied' }));
}

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS));
}

// Google Analytics sets _ga and _ga_<id> on the site's main domain.
function removeAnalyticsCookies() {
  const names = document.cookie
    .split(';')
    .map((part) => part.split('=')[0].trim())
    .filter((name) => name === '_ga' || name.startsWith('_ga_') || name === '_gid');
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.replace(/^www\./, '')}`];
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  }
}
