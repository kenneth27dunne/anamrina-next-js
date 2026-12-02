'use client';

import { useEffect, useRef, useState } from 'react';
import { isRetryable, postRegistration, useEventMode } from './useEventMode';
import Link from 'next/link';
import { Arr, lbl } from '../components/reference/Primitives';
import ContactFormHoneypot from '../components/ui/ContactFormHoneypot';
import TurnstileWidget from '../components/ui/TurnstileWidget';
import { buildContactSubmitPayload, resetBotCheck } from '../lib/contactFormClientGuards';
import { trackContactForm } from '../components/GoogleAnalyticsAdvanced';

const EMPTY = {
  firstName: '',
  lastName: '',
  businessName: '',
  role: '',
  phone: '',
  email: '',
  companyWebsite: '',
};

const FIELDS = [
  { name: 'firstName', label: 'First Name', placeholder: 'First name', autoComplete: 'given-name' },
  { name: 'lastName', label: 'Last Name', placeholder: 'Last name', autoComplete: 'family-name' },
  { name: 'businessName', label: 'Business Name', placeholder: 'Business name', autoComplete: 'organization' },
  { name: 'role', label: 'Role', placeholder: 'Your role', autoComplete: 'organization-title' },
  { name: 'phone', label: 'Phone', placeholder: 'Phone number', type: 'tel', autoComplete: 'tel', wide: true },
  { name: 'email', label: 'Email', placeholder: 'you@practice.ie', type: 'email', autoComplete: 'email', wide: true },
];

const errorText = { color: '#E53E3E', fontSize: '0.75rem', marginTop: '4px' };

function validate(data) {
  const errors = {};
  for (const field of FIELDS) {
    if (!data[field.name].trim()) errors[field.name] = `${field.label} is required.`;
  }
  if (!errors.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!errors.phone && !/^[+()\d\s.-]{6,40}$/.test(data.phone.trim())) {
    errors.phone = 'Please enter a valid phone number.';
  }
  return errors;
}

/**
 * draw: the open prize draw on /win ({ name, prize, closesLabel }), or null on /register.
 */
export default function RegisterForm({ draw = null }) {
  const formLoadedAt = useRef(Date.now());
  const [formData, setFormData] = useState(EMPTY);
  const [drawEntry, setDrawEntry] = useState(false);
  const [enteredDraw, setEnteredDraw] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const { event, pending, enqueue, flush, exitEventMode } = useEventMode();

  const startNextPerson = () => {
    setSubmitted(false);
    setFormData(EMPTY);
    setDrawEntry(false);
    setEnteredDraw(false);
    setErrors({});
    setSubmitError('');
    formLoadedAt.current = Date.now();
  };

  // Event mode: after "Thank you", clear the form for the next visitor.
  useEffect(() => {
    if (!event || !submitted) return undefined;
    const timer = setTimeout(startNextPerson, 6000);
    return () => clearTimeout(timer);
  }, [event, submitted]);

  // Event mode: clear a half-filled form after 3 minutes without typing,
  // so the next visitor doesn't see someone else's details.
  useEffect(() => {
    if (!event || submitted) return undefined;
    const hasInput = drawEntry || Object.values(formData).some((value) => value);
    if (!hasInput) return undefined;
    const timer = setTimeout(startNextPerson, 3 * 60 * 1000);
    return () => clearTimeout(timer);
  }, [event, submitted, formData, drawEntry]);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setSubmitError('');

    const found = validate(formData);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    const entering = Boolean(draw && drawEntry);
    const payload = {
      ...buildContactSubmitPayload(formData, formLoadedAt.current, form),
      source: window.location.pathname,
      ...(entering ? { drawEntry: true, drawName: draw.name } : {}),
      ...(event ? { kioskKey: event.key, eventName: event.name } : {}),
    };
    const succeed = () => {
      trackContactForm(entering ? 'prize_draw_entry' : event ? 'register_interest_event' : 'register_interest');
      setEnteredDraw(entering);
      setSubmitted(true);
      setFormData(EMPTY);
      setDrawEntry(false);
    };

    try {
      let result = null;
      try {
        result = await postRegistration(payload);
      } catch {
        result = null;
      }

      if (result?.ok) {
        succeed();
        if (event) flush();
      } else if (event && isRetryable(result) && enqueue(payload)) {
        // No Wi-Fi or a server problem at the event: keep it on the iPad and send later.
        succeed();
      } else if (!result) {
        setSubmitError(
          "Could not reach the server. Check your connection and try again, or email us at info@anamrinarecruitment.com."
        );
      } else {
        setSubmitError(result.error || 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
      resetBotCheck(form);
    }
  };

  if (submitted) {
    return (
      <div role="status" className="flex flex-col items-center justify-center min-h-[300px] text-center">
        <svg className="w-16 h-16 mb-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 className="text-3xl font-bold mb-4">Thank You!</h2>
        <p className="text-lg text-gray-600 mb-2">Your interest has been registered successfully.</p>
        {enteredDraw && draw && (
          <p className="text-lg text-gray-600 mb-2">
            You&apos;re in the draw for {draw.prize}. Good luck!
          </p>
        )}
        <p className="text-sm text-gray-500">We&apos;ll be in touch with you soon.</p>
        {event && (
          <button type="button" className="btn-primary" onClick={startNextPerson} style={{ marginTop: '24px', padding: '12px 28px' }}>
            Register another person
          </button>
        )}
        {event && <EventStatus event={event} pending={pending} onExit={exitEventMode} />}
      </div>
    );
  }

  const renderField = (field) => (
    <div key={field.name} style={field.wide ? { marginBottom: '14px' } : undefined}>
      <label htmlFor={`register-${field.name}`} style={lbl}>
        {field.label} *
      </label>
      <input
        id={`register-${field.name}`}
        className="inp"
        type={field.type || 'text'}
        name={field.name}
        placeholder={field.placeholder}
        autoComplete={field.autoComplete}
        value={formData[field.name]}
        onChange={handleChange}
        aria-invalid={errors[field.name] ? 'true' : undefined}
        aria-describedby={errors[field.name] ? `register-${field.name}-error` : undefined}
        style={{ borderColor: errors[field.name] ? '#E53E3E' : undefined }}
      />
      {errors[field.name] && (
        <p id={`register-${field.name}-error`} style={errorText}>
          {errors[field.name]}
        </p>
      )}
    </div>
  );

  const paired = FIELDS.filter((f) => !f.wide);
  const wide = FIELDS.filter((f) => f.wide);

  return (
    <form onSubmit={handleSubmit} noValidate style={{ maxWidth: '720px' }}>
      {[0, 2].map((i) => (
        <div key={i} style={{ marginBottom: '14px' }} className="two-col two-col-form">
          {paired.slice(i, i + 2).map(renderField)}
        </div>
      ))}
      {wide.map(renderField)}

      <ContactFormHoneypot value={formData.companyWebsite} onChange={handleChange} />
      {!event && <TurnstileWidget />}

      {draw && (
        <label
          htmlFor="register-drawEntry"
          style={{
            display: 'flex',
            gap: '12px',
            alignItems: 'flex-start',
            padding: '14px 16px',
            margin: '6px 0 14px',
            border: '1px solid #CBD5E0',
            borderRadius: '8px',
            background: drawEntry ? '#EBF4FF' : '#fff',
            cursor: 'pointer',
          }}
        >
          <input
            id="register-drawEntry"
            type="checkbox"
            checked={drawEntry}
            onChange={(e) => setDrawEntry(e.target.checked)}
            style={{ width: '20px', height: '20px', marginTop: '2px', flexShrink: 0 }}
          />
          <span style={{ fontSize: '0.9rem', color: '#2D3748' }}>
            Enter me into the prize draw for {draw.prize}. I&apos;ve read and accept the{' '}
            <Link href="/win/terms" target="_blank" style={{ textDecoration: 'underline' }}>
              draw terms
            </Link>
            . Closes {draw.closesLabel}.
          </span>
        </label>
      )}

      <p style={{ fontSize: '0.75rem', color: '#718096', margin: '4px 0 18px' }}>
        We use these details only to contact you about your enquiry. See our{' '}
        <Link href="/privacy-policy" style={{ textDecoration: 'underline' }}>
          privacy policy
        </Link>
        .
      </p>

      <button type="submit" className="btn-primary" disabled={loading} style={{ justifyContent: 'center', padding: '15px 32px' }}>
        {loading ? 'Submitting...' : (
          <>
            Submit <Arr />
          </>
        )}
      </button>

      {submitError && (
        <p role="alert" style={{ ...errorText, fontSize: '0.85rem', marginTop: '12px' }}>
          {submitError}
        </p>
      )}

      {event && <EventStatus event={event} pending={pending} onExit={exitEventMode} />}
    </form>
  );
}

// Small line for staff at the stand: which event, and how many sign-ups are
// still waiting on the iPad for a connection.
function EventStatus({ event, pending, onExit }) {
  return (
    <p style={{ fontSize: '0.72rem', color: '#718096', marginTop: '28px' }}>
      Event mode{event.name ? `: ${event.name}` : ''}
      {' · '}
      {pending > 0 ? (
        <strong style={{ color: '#B7791F' }}>{pending} waiting to send (will retry automatically)</strong>
      ) : (
        'all sign-ups sent'
      )}
      {' · '}
      <button
        type="button"
        onClick={() => {
          if (window.confirm('Turn off event mode on this device?')) onExit();
        }}
        style={{ textDecoration: 'underline', color: 'inherit' }}
      >
        Exit
      </button>
    </p>
  );
}
