'use client';

import { MARKETING_OPT_IN_TEXT } from '../../lib/marketingConsent';

// Optional, unticked box for marketing emails. Ticking it is the only way
// someone joins the mailing list (see lib/marketingConsent.js).
export default function MarketingOptIn({ id, checked, onChange }) {
  return (
    <label htmlFor={id} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', margin: '4px 0 12px', cursor: 'pointer' }}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: '18px', height: '18px', marginTop: '2px', flexShrink: 0 }}
      />
      <span style={{ fontSize: '0.82rem', color: '#4A5568', lineHeight: 1.5 }}>{MARKETING_OPT_IN_TEXT}</span>
    </label>
  );
}
