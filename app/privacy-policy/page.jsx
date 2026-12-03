import Link from 'next/link';
import PolicyPage, { PolicyList, PolicySection, PolicyTable } from '../components/ui/PolicyPage';
import { ADDRESS } from '../lib/company';

// Keep this in step with what the site actually does: the forms
// (app/api/register-interest, app/api/send-email), where submissions go
// (lib/sheetBackup.js, lib/mailer.js), the marketing opt-in
// (lib/marketingConsent.js) and analytics (lib/cookieConsent.js).
// Update UPDATED whenever the content changes.

const UPDATED = '3 December 2026';

export const metadata = {
  title: 'Privacy Policy - Anamrina Recruitment',
  description:
    'How Anamrina Recruitment collects, uses and protects your personal data, how long we keep it, and your rights.',
  robots: { index: true, follow: true },
  alternates: { canonical: 'https://www.anamrinarecruitment.com/privacy-policy' },
};

const a = 'text-[#0096B7] underline';

export default function PrivacyPolicy() {
  return (
    <PolicyPage
      title="Privacy Policy"
      intro="How we collect, use and look after your personal data, and the rights you have over it."
      updated={UPDATED}
    >
      <PolicySection title="1. Who we are">
        <p>
          This website is run by <strong>Anamrina Recruitment</strong> (&quot;we&quot;, &quot;us&quot;): our Irish
          company, registered with the Companies Registration Office under number 804079, whose office is in
          Dublin, and Anamrina Recruitment Solutions Pvt Ltd in India. We place experienced accountants and
          bookkeepers in India with businesses in Ireland, acting as their employer of record (EOR) in India. We
          decide how the personal data described here is used, so we&apos;re its controller under data protection
          law, including the GDPR.
        </p>
        <p>
          Our data protection contact is Abhay Mahal, Legal Advisor. For anything about your data, email{' '}
          <a href="mailto:info@anamrinarecruitment.com" className={a}>
            info@anamrinarecruitment.com
          </a>{' '}
          or write to us at {ADDRESS}.
        </p>
        <p>
          This policy covers our website, its forms, our prize draws, and emails and calls with us about our
          services.
        </p>
      </PolicySection>

      <PolicySection title="2. What we collect">
        <p>
          <strong>When you register your interest</strong> (on our website, from a QR code or at our stand at an
          event): your first and last name, business name, role, phone number, email address, and how
          cloud-based your practice is. We also note whether you entered a prize draw, whether you asked for
          marketing emails, which page you used and, at events, which event it was.
        </p>
        <p>
          <strong>When you use our contact form:</strong> your name, email address, company, the type of enquiry,
          experience level and skills you select, and your message.
        </p>
        <p>
          <strong>When you contact us directly</strong> by email or phone: the details you give us and what we
          discuss.
        </p>
        <p>
          <strong>Technical information:</strong> when you send a form, our server briefly uses your IP address to
          block spam and abuse; we don&apos;t save it with your details. Our hosting provider keeps short-term
          server logs, which include IP addresses, for security. If you accept analytics cookies, Google Analytics
          collects information about how you use the site (see section 8).
        </p>
        <p>
          Our forms are meant for business contacts. Please don&apos;t send us sensitive information such as health
          details.
        </p>
      </PolicySection>

      <PolicySection title="3. Why we use it, and our legal basis">
        <PolicyTable
          head={['What we do', 'Legal basis']}
          rows={[
            [
              'Reply to your enquiry or registration, and follow up about our services for your business',
              'Our legitimate interests in answering enquiries and developing our business; and taking steps you ask for before a contract',
            ],
            ['Run prize draws you enter: pick and contact the winner', 'Performing the draw terms you accepted'],
            [
              'Send you news and offers by email, only if you ticked the box on our form',
              'Your consent, which you can withdraw at any time',
            ],
            ['Measure how our website is used with Google Analytics, only if you accept cookies', 'Your consent'],
            ['Keep our forms and website secure and free of spam', 'Our legitimate interests in protecting our website'],
            ['Keep records we must keep by law, and deal with legal claims', 'Legal obligation; our legitimate interests'],
          ]}
        />
        <p>
          Where we rely on legitimate interests, we&apos;ve weighed them against your rights, and you can object at
          any time (see section 7). We don&apos;t make decisions about you by automated means alone.
        </p>
      </PolicySection>

      <PolicySection title="4. Who sees your data">
        <p>
          Our team in Ireland and in India, who need it to reply to you and to run our services. We don&apos;t sell
          your data. We use these providers, who handle it only on our instructions:
        </p>
        <PolicyList
          items={[
            <>
              <strong>Google</strong>: Google Sheets stores our records of form submissions, Gmail sends us alerts
              about them, and Google Analytics measures website use (with your consent).
            </>,
            <>
              <strong>GoDaddy</strong>: our business email, which receives form submissions and our emails with
              you.
            </>,
            <>
              <strong>DigitalOcean</strong>: hosts our website, in London.
            </>,
            <>
              <strong>Cloudflare</strong>: Turnstile, a security check on our forms that stops automated spam. It
              sees technical information from your browser, such as your IP address, when you use a form.
            </>,
          ]}
        />
        <p>
          We may also share data if the law requires it, to protect our rights, or with a buyer if our business is
          sold, who would have to treat it in line with this policy.
        </p>
      </PolicySection>

      <PolicySection title="5. Data outside Ireland and the EU">
        <p>
          Our team in India can access your details. India isn&apos;t covered by an EU &quot;adequacy&quot;
          decision, so we protect your data with the European Commission&apos;s Standard Contractual Clauses and
          our own security measures, and our staff are bound by confidentiality.
        </p>
        <p>
          Our website is hosted in the UK, which the EU recognises as giving adequate protection. Google,
          GoDaddy and Cloudflare may process data in the United States; they rely on the EU-US Data Privacy Framework or Standard
          Contractual Clauses. You can ask us for more information about these safeguards.
        </p>
      </PolicySection>

      <PolicySection title="6. How long we keep it">
        <PolicyTable
          head={['Data', 'How long']}
          rows={[
            ['Enquiries and registrations', '2 years after we were last in touch, then deleted'],
            [
              'Prize draw entry records',
              '3 months after the winner is confirmed (your enquiry details are kept as above)',
            ],
            ['Marketing emails', 'Until you unsubscribe. We then keep a note of that so we don’t email you again'],
            ['Submissions our spam filter catches', '3 months'],
            ['Google Analytics data', 'Up to 14 months'],
            ['If you become a client', 'As long as needed for our contract, and for the periods tax and company law require'],
          ]}
        />
      </PolicySection>

      <PolicySection title="7. Your rights">
        <p>You have the right to:</p>
        <PolicyList
          items={[
            'get a copy of the data we hold about you',
            'have it corrected if it’s wrong',
            'have it deleted',
            'restrict how we use it',
            'object to us using it, including for marketing at any time',
            'receive it in a format you can take elsewhere, where that applies',
            'withdraw your consent at any time, without affecting anything we did before',
          ]}
        />
        <p>
          To use any of these rights, or to stop marketing emails, email{' '}
          <a href="mailto:info@anamrinarecruitment.com" className={a}>
            info@anamrinarecruitment.com
          </a>
          . Every marketing email also has an unsubscribe link. We&apos;ll reply within one month and may ask you
          to confirm who you are.
        </p>
        <p>
          You can also complain to the Data Protection Commission in Ireland at{' '}
          <a href="https://www.dataprotection.ie" className={a} target="_blank" rel="noopener noreferrer">
            dataprotection.ie
          </a>
          . We&apos;d appreciate the chance to sort things out first, so please contact us.
        </p>
      </PolicySection>

      <PolicySection title="8. Cookies">
        <p>
          We only use analytics cookies if you accept them, and you can change your choice at any time from the
          &quot;Cookie settings&quot; link at the bottom of every page. Our{' '}
          <Link href="/cookies-policy" className={a}>
            cookie policy
          </Link>{' '}
          lists everything our website stores on your device.
        </p>
      </PolicySection>

      <PolicySection title="9. Keeping your data safe">
        <p>
          We limit access to the people who need it, use providers with strong security, send website forms over
          an encrypted connection, and require our team to keep your data confidential. No system is completely
          secure, but we work to protect your data and will tell you and the Data Protection Commission about a
          breach where the law requires.
        </p>
      </PolicySection>

      <PolicySection title="10. Children">
        <p>
          Our services are for businesses and our prize draws are for adults. We don&apos;t knowingly collect data
          from anyone under 18.
        </p>
      </PolicySection>

      <PolicySection title="11. Changes to this policy">
        <p>
          We&apos;ll update this policy when our use of personal data changes, and change the date at the top. If
          a change is significant, we&apos;ll tell people it affects.
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
