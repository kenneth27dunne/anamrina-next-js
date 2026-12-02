import React from 'react';
import RegisterForm from '../register/RegisterForm';
import Hero from '../components/strapiComponents/Hero';
import { getOpenDraw } from '../lib/prizeDraw';

// The prize draw QR code points here. Which draw is running (name and closing date)
// comes from the "Draw settings" tab of the Google Sheet, so the printed QR code never
// has to change. The prize itself is never named on the site, so it can change at the
// last minute. With no open draw this is the normal register page.

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Register to Win - Anamrina Recruitment',
  description: 'Register your interest with Anamrina Recruitment for a chance to win.',
  robots: { index: false, follow: true },
};

export default async function WinPage() {
  const draw = await getOpenDraw();

  return (
    <>
      <header>
        <Hero
          isHomepage={false}
          pill={'Anamrina Recruitment'}
          title={draw ? 'Register to **Win**' : 'Register Your **Interest**'}
          description={
            draw
              ? `Register your interest with Anamrina Recruitment for a chance to win. Entries close ${draw.closesLabel}.`
              : 'Register your interest with Anamrina Recruitment to connect with top professionals and opportunities worldwide.'
          }
          CTA={null}
          isMini={true}
        />
      </header>
      <main>
        <section>
          <div className="inner-wrapper !py-8">
            <RegisterForm draw={draw} />
          </div>
        </section>
      </main>
    </>
  );
}
