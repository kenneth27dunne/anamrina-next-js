import Link from 'next/link';
import PolicyPage, { PolicyList, PolicySection, PolicyTable } from '../../components/ui/PolicyPage';
import CookieSettingsLink from './CookieSettingsLink';

// The Cookie Policy, shown at /cookies-policy through a rewrite in next.config.mjs.
// It lives in app/legal/cookies, not app/cookies-policy, because Next.js names a
// page's code file after its folder, and ad blockers using the AdGuard cookie-notice
// lists block every file under ".../cookies-policy/". That crashed the site whenever
// a visitor with one of those lists followed a link to this page.
//
// Lists everything the site stores on a visitor's device. Keep it in step with
// lib/cookieConsent.js, components/GoogleAnalytics.jsx, components/ui/TurnstileWidget.jsx
// and register/useEventMode.js.

const UPDATED = '3 December 2026';

export const metadata = {
  title: 'Cookie Policy - Anamrina Recruitment',
  description: 'The cookies and similar technologies the Anamrina Recruitment website uses, and how to control them.',
  robots: { index: true, follow: true },
  alternates: { canonical: 'https://www.anamrinarecruitment.com/cookies-policy' },
};

const a = 'text-[#0096B7] underline';

export default function CookiePolicy() {
  return (
    <PolicyPage
      title="Cookie Policy"
      intro="What our website stores on your device, why, and how to change your choice."
      updated={UPDATED}
    >
      <PolicySection title="1. What cookies are">
        <p>
          Cookies are small files a website saves in your browser. Websites can also keep information in your
          browser&apos;s storage, which works in a similar way. This policy covers both.
        </p>
        <p>
          Some are strictly necessary for a site to work and don&apos;t need your consent. Others, like analytics
          cookies, are only used if you agree.
        </p>
      </PolicySection>

      <PolicySection title="2. What we use">
        <PolicyTable
          head={['Name', 'Provider', 'Purpose', 'Type', 'How long']}
          rows={[
            [
              <code key="c">anamrina-cookie-consent</code>,
              'Us',
              'Remembers whether you accepted or rejected analytics cookies',
              'Browser storage, strictly necessary',
              'We ask again after 6 months',
            ],
            [
              <code key="g">_ga</code>,
              'Google Analytics',
              'Tells visits from different browsers apart, so we can count visitors',
              'Cookie, analytics: only if you accept',
              '2 years',
            ],
            [
              <code key="gs">_ga_*</code>,
              'Google Analytics',
              'Keeps track of your visit (for example, how many pages you view)',
              'Cookie, analytics: only if you accept',
              '2 years',
            ],
            [
              'Cloudflare Turnstile',
              'Cloudflare',
              'Runs a security check in the background on our forms to stop automated spam. It looks at signals from your browser and doesn’t track you for advertising',
              'Security check, strictly necessary: only on pages with a form',
              'Only while you use the form',
            ],
            [
              <>
                <code>anamrina-event-mode</code>, <code>anamrina-register-queue</code>
              </>,
              'Us',
              'Only on our own tablets at events: keeps the sign-up form in event mode and holds sign-ups until there’s an internet connection',
              'Browser storage, strictly necessary',
              'Until our staff turn event mode off',
            ],
          ]}
        />
        <p>
          We don&apos;t use advertising cookies, and we don&apos;t use cookies to track you across other
          websites. Our fonts are served from our own website, so loading a page doesn&apos;t contact Google.
        </p>
      </PolicySection>

      <PolicySection title="3. Google Analytics">
        <p>
          If you accept, Google Analytics shows us things like how many people visit, which pages they look at,
          and roughly where they are, so we can improve the site. Google processes this data for us; see our{' '}
          <Link href="/privacy-policy" className={a}>
            privacy policy
          </Link>{' '}
          and{' '}
          <a href="https://policies.google.com/technologies/partner-sites" className={a} target="_blank" rel="noopener noreferrer">
            how Google uses information from sites that use its services
          </a>
          . If you don&apos;t accept, Google Analytics isn&apos;t loaded at all.
        </p>
      </PolicySection>

      <PolicySection title="4. Changing your choice">
        <p>
          You can change your mind at any time: <CookieSettingsLink className={a} />. There&apos;s also a
          &quot;Cookie settings&quot; link at the bottom of every page. If you withdraw consent, we stop Google
          Analytics and delete its cookies.
        </p>
        <p>You can also block or delete cookies in your browser settings:</p>
        <PolicyList
          items={[
            <a key="ch" href="https://support.google.com/chrome/answer/95647" className={a} target="_blank" rel="noopener noreferrer">
              Chrome
            </a>,
            <a key="sa" href="https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac" className={a} target="_blank" rel="noopener noreferrer">
              Safari
            </a>,
            <a key="ff" href="https://support.mozilla.org/kb/clear-cookies-and-site-data-firefox" className={a} target="_blank" rel="noopener noreferrer">
              Firefox
            </a>,
            <a key="ed" href="https://support.microsoft.com/microsoft-edge/delete-cookies-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09" className={a} target="_blank" rel="noopener noreferrer">
              Edge
            </a>,
          ]}
        />
        <p>
          Google also offers a{' '}
          <a href="https://tools.google.com/dlpage/gaoptout" className={a} target="_blank" rel="noopener noreferrer">
            browser add-on to opt out of Google Analytics
          </a>{' '}
          on all websites.
        </p>
      </PolicySection>

      <PolicySection title="5. Questions">
        <p>
          Email{' '}
          <a href="mailto:info@anamrinarecruitment.com" className={a}>
            info@anamrinarecruitment.com
          </a>
          . We&apos;ll update this policy if the cookies we use change.
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
