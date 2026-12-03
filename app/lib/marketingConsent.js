// Optional, unticked opt-in for marketing emails on the register and contact
// forms. Only people who tick it may be sent news or offers (see the privacy
// policy). The answer is saved in a "Marketing emails" column.

export const MARKETING_OPT_IN_TEXT =
  'Yes, send me occasional news and offers from Anamrina Recruitment by email. I can unsubscribe at any time.';

/** Sheet/email column for a submission: only an explicit tick counts as Yes. */
export function marketingColumn(raw) {
  return { 'Marketing emails': raw?.marketingOptIn === true ? 'Yes (ticked on the form)' : 'No' };
}
