import React from 'react';
import Link from 'next/link';
import { getOpenDraw } from '../../lib/prizeDraw';

// Terms for the prize draw on /win. The draw name and closing date come from
// the prize draw settings spreadsheet, so this page stays in step with it.

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Prize Draw Terms - Anamrina Recruitment',
  description: 'Terms and conditions for the Anamrina Recruitment prize draw.',
  robots: { index: false, follow: true },
};

const h2 = 'text-2xl font-bold text-[#08163B] mb-4';
const body = 'space-y-3 text-gray-700';

export default async function PrizeDrawTerms() {
  const draw = await getOpenDraw();
  const closes = draw ? `11:59pm Irish time on ${draw.closesLabel}` : '11:59pm Irish time on the closing date announced for the draw';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-[#08163B] text-white py-16">
        <div className="container mx-auto px-6 md:px-12">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">Prize Draw Terms</h1>
            <p className="text-xl text-gray-300">
              {draw ? `Terms and conditions for the ${draw.name}` : 'Terms and conditions for our prize draws'}
            </p>
          </div>
        </div>
      </div>

      <div className="py-16">
        <div className="container mx-auto px-6 md:px-12">
          <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8 md:p-12 space-y-8">
            <section>
              <h2 className={h2}>1. The promoter</h2>
              <div className={body}>
                <p>
                  The draw is run by Anamrina Recruitment (&quot;we&quot;, &quot;us&quot;), our Irish company
                  registered with the Companies Registration Office under number 804079. Questions about the draw can
                  be sent to <a href="mailto:info@anamrinarecruitment.com" className="underline">info@anamrinarecruitment.com</a>.
                </p>
              </div>
            </section>

            <section>
              <h2 className={h2}>2. Who can enter</h2>
              <div className={body}>
                <p>
                  {/* Anamrina confirmed on 3 December 2026: only people at the roadshow event can enter. */}
                  The draw is only open to people aged 18 or over who attend, in person, the roadshow event where we
                  run it. Our employees
                  and their immediate families can&apos;t enter.
                </p>
              </div>
            </section>

            <section>
              <h2 className={h2}>3. How to enter</h2>
              <div className={body}>
                <p>
                  At the event, fill in the register your interest form at our stand or from the QR code on our
                  stand, and tick the box to enter the draw. Entry is free and no purchase is necessary.
                </p>
                <p>Entries must be received by {closes}. Entries received after that time aren&apos;t included.</p>
                <p>Each person can enter once. If you enter more than once, you&apos;ll still have one entry.</p>
              </div>
            </section>

            <section>
              <h2 className={h2}>4. The prize</h2>
              <div className={body}>
                <p>
                  One winner will receive a €500 One4all gift voucher. There&apos;s no cash alternative and the prize can&apos;t be transferred. If the prize becomes unavailable, we may replace it with one of equal or greater value.
                </p>
              </div>
            </section>

            <section>
              <h2 className={h2}>5. Choosing and contacting the winner</h2>
              <div className={body}>
                <p>
                  Within 14 days after the draw closes, the winner will be drawn at random by hand, in person, from
                  all valid entries. We&apos;ll contact the winner by email or phone using the details they gave us.
                </p>
                <p>
                  If the winner doesn&apos;t reply within 14 days, or isn&apos;t eligible, we&apos;ll pick another
                  winner in the same way.
                </p>
                <p>We&apos;ll only publish the winner&apos;s name with their permission.</p>
              </div>
            </section>

            <section>
              <h2 className={h2}>6. Your details</h2>
              <div className={body}>
                <p>
                  We use the details you give us to run the draw and to follow up on your interest in our services.
                  See our{' '}
                  <Link href="/privacy-policy" className="underline">
                    privacy policy
                  </Link>{' '}
                  for how we look after your information and your rights.
                </p>
              </div>
            </section>

            <section>
              <h2 className={h2}>7. General</h2>
              <div className={body}>
                <p>
                  We may change, suspend or cancel the draw if something outside our control stops it running fairly.
                  Our decision on the winner is final. These terms are governed by the laws of Ireland.
                </p>
              </div>
            </section>

            <p className="text-sm text-gray-500">
              <Link href="/win" className="underline">
                Back to the entry form
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
