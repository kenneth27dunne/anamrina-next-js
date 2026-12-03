'use client';

import { useEffect, useRef, useState } from 'react';
import { isRetryable, postRegistration, useEventMode } from './useEventMode';
import Link from 'next/link';
import { Arr, lbl } from '../components/reference/Primitives';
import ContactFormHoneypot from '../components/ui/ContactFormHoneypot';
import TurnstileWidget from '../components/ui/TurnstileWidget';
import { buildContactSubmitPayload, resetBotCheck } from '../lib/contactFormClientGuards';
import { trackContactForm } from '../components/GoogleAnalyticsAdvanced';
import { CLOUD_SETUP } from '../lib/registerOptions';
import MarketingOptIn from '../components/ui/MarketingOptIn';

const EMPTY = {
  firstName: '',
  lastName: '',
  businessName: '',
  role: '',
  cloudSetup: '',
  phone: '',
  email: '',
  companyWebsite: '',
};

const FIELDS = [
  { name: 'businessName', label: 'Business Name', placeholder: 'Business name', autoComplete: 'organization' },
  { name: 'role', label: 'Role', placeholder: 'Your role', autoComplete: 'organization-title' },
  { name: 'cloudSetup', label: CLOUD_SETUP.label, select: CLOUD_SETUP, wide: true, required: 'Please choose an answer.' },
  { name: 'firstName', label: 'First Name', placeholder: 'First name', autoComplete: 'given-name' },
  { name: 'lastName', label: 'Last Name', placeholder: 'Last name', autoComplete: 'family-name' },
  { name: 'phone', label: 'Phone', placeholder: 'Phone number', type: 'tel', autoComplete: 'tel', wide: true },
  { name: 'email', label: 'Email', placeholder: 'you@practice.ie', type: 'email', autoComplete: 'email', wide: true },
];

// The form is shown in two steps, business first, then the person.
const STEPS = [
  { title: 'Your business', fields: ['businessName', 'role', 'cloudSetup'] },
  { title: 'Your details', fields: ['firstName', 'lastName', 'phone', 'email'] },
];
const LAST_STEP = STEPS.length - 1;

const errorText = { color: '#E53E3E', fontSize: '0.75rem', marginTop: '4px' };

// How long the confirmation shows before the form resets for the next person.
const CONFIRMATION_MS = 5000;

/** Checks the named fields (all of them by default). */
function validate(data, names = FIELDS.map((f) => f.name)) {
  const errors = {};
  for (const field of FIELDS) {
    if (!names.includes(field.name)) continue;
    if (!data[field.name].trim()) errors[field.name] = field.required || `${field.label} is required.`;
  }
  if (names.includes('email') && !errors.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (names.includes('phone') && !errors.phone && !/^[+()\d\s.-]{6,40}$/.test(data.phone.trim())) {
    errors.phone = 'Please enter a valid phone number.';
  }
  return errors;
}

function stepOf(fieldName) {
  return STEPS.findIndex((s) => s.fields.includes(fieldName));
}

/**
 * draw: the open prize draw on /win ({ name, closesLabel }), or null on /register.
 */
export default function RegisterForm({ draw = null }) {
  const formLoadedAt = useRef(Date.now());
  const [formData, setFormData] = useState(EMPTY);
  const [drawEntry, setDrawEntry] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [enteredDraw, setEnteredDraw] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState('forward');
  const stepRef = useRef(null);
  const stepChanged = useRef(false);
  const { event, pending, enqueue, flush, exitEventMode } = useEventMode();

  const goToStep = (next) => {
    setDirection(next > step ? 'forward' : 'back');
    stepChanged.current = true;
    setStep(next);
  };

  // Move the cursor into the new step (not on first load, so the page doesn't jump).
  useEffect(() => {
    if (!stepChanged.current) return;
    stepChanged.current = false;
    stepRef.current?.querySelector('input, select')?.focus({ preventScroll: true });
  }, [step]);

  const startNextPerson = () => {
    setStep(0);
    setDirection('forward');
    setSubmitted(false);
    setFormData(EMPTY);
    setDrawEntry(false);
    setMarketingOptIn(false);
    setEnteredDraw(false);
    setErrors({});
    setSubmitError('');
    formLoadedAt.current = Date.now();
    window.scrollTo({ top: 0 });
  };

  // After a sign-up, show the confirmation for a few seconds, then a fresh form
  // for the next person (at the stand or on the same phone).
  useEffect(() => {
    if (!submitted) return undefined;
    const timer = setTimeout(startNextPerson, CONFIRMATION_MS);
    return () => clearTimeout(timer);
  }, [submitted]);

  // Event mode: clear a half-filled form after 3 minutes without typing,
  // so the next visitor doesn't see someone else's details.
  useEffect(() => {
    if (!event || submitted) return undefined;
    const hasInput = drawEntry || marketingOptIn || Object.values(formData).some((value) => value);
    if (!hasInput) return undefined;
    const timer = setTimeout(startNextPerson, 3 * 60 * 1000);
    return () => clearTimeout(timer);
  }, [event, submitted, formData, drawEntry, marketingOptIn]);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setSubmitError('');

    // Earlier steps: check just this step, then move on.
    if (step < LAST_STEP) {
      const found = validate(formData, STEPS[step].fields);
      setErrors(found);
      if (Object.keys(found).length === 0) goToStep(step + 1);
      return;
    }

    const found = validate(formData);
    setErrors(found);
    const firstBad = Object.keys(found)[0];
    if (firstBad) {
      if (stepOf(firstBad) !== step) goToStep(stepOf(firstBad));
      return;
    }

    setLoading(true);
    const entering = Boolean(draw && drawEntry);
    const payload = {
      ...buildContactSubmitPayload(formData, formLoadedAt.current, form),
      source: window.location.pathname,
      marketingOptIn,
      ...(entering ? { drawEntry: true, drawName: draw.name } : {}),
      ...(event ? { kioskKey: event.key, eventName: event.name } : {}),
    };
    const succeed = () => {
      trackContactForm(entering ? 'prize_draw_entry' : event ? 'register_interest_event' : 'register_interest');
      setEnteredDraw(entering);
      setSubmitted(true);
      setFormData(EMPTY);
      setDrawEntry(false);
      setMarketingOptIn(false);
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
      <Confirmation
        enteredDraw={enteredDraw}
        onDone={startNextPerson}
        status={event && <EventStatus event={event} pending={pending} onExit={exitEventMode} />}
      />
    );
  }

  const renderField = (field) => {
    const common = {
      id: `register-${field.name}`,
      className: 'inp',
      name: field.name,
      value: formData[field.name],
      onChange: handleChange,
      'aria-invalid': errors[field.name] ? 'true' : undefined,
      'aria-describedby': errors[field.name] ? `register-${field.name}-error` : undefined,
      style: { borderColor: errors[field.name] ? '#E53E3E' : undefined },
    };
    return (
      <div key={field.name} style={field.wide ? { marginBottom: '14px' } : undefined}>
        <label htmlFor={`register-${field.name}`} style={lbl}>
          {field.label} *
        </label>
        {field.select ? (
          <select {...common} style={{ ...common.style, color: formData[field.name] ? undefined : '#A0AEC0' }}>
            <option value="" disabled>
              {field.select.placeholder}
            </option>
            {field.select.options.map((option) => (
              <option key={option.value} value={option.value} style={{ color: '#111C28' }}>
                {option.text}
              </option>
            ))}
          </select>
        ) : (
          <input {...common} type={field.type || 'text'} placeholder={field.placeholder} autoComplete={field.autoComplete} />
        )}
        {errors[field.name] && (
          <p id={`register-${field.name}-error`} style={errorText}>
            {errors[field.name]}
          </p>
        )}
      </div>
    );
  };

  const stepFields = FIELDS.filter((f) => STEPS[step].fields.includes(f.name));
  const paired = stepFields.filter((f) => !f.wide);
  const wide = stepFields.filter((f) => f.wide);
  const isLast = step === LAST_STEP;

  return (
    <form onSubmit={handleSubmit} noValidate style={{ maxWidth: '720px', margin: '0 auto' }}>
      <StepHeader step={step} />

      <div key={step} ref={stepRef} className={`register-step register-step-${direction}`}>
        {Array.from({ length: Math.ceil(paired.length / 2) }, (_, i) => (
          <div key={i} style={{ marginBottom: '14px' }} className="two-col two-col-form">
            {paired.slice(i * 2, i * 2 + 2).map(renderField)}
          </div>
        ))}
        {wide.map(renderField)}

        {isLast && draw && (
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
            Enter me into the prize draw. I&apos;ve read and accept the{' '}
            <Link href="/win/terms" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>
              draw terms
            </Link>
            .
          </span>
        </label>
      )}

        {isLast && (
          <>
            <MarketingOptIn id="register-marketingOptIn" checked={marketingOptIn} onChange={setMarketingOptIn} />
            <p style={{ fontSize: '0.75rem', color: '#718096', margin: '4px 0 18px' }}>
              We&apos;ll use these details to follow up on your enquiry. See our{' '}
              {/* New tab, so following it doesn't lose what the visitor has typed. */}
              <Link href="/privacy-policy" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>
                privacy policy
              </Link>{' '}
              for how we look after them.
            </p>
          </>
        )}
      </div>

      <ContactFormHoneypot value={formData.companyWebsite} onChange={handleChange} />
      {isLast && !event && <TurnstileWidget />}

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginTop: isLast ? 0 : '8px' }}>
        <button type="submit" className="btn-primary" disabled={loading} style={{ justifyContent: 'center', padding: '15px 32px' }}>
          {loading ? (
            <>
              <span className="register-spinner" aria-hidden="true" /> Sending…
            </>
          ) : (
            <>
              {isLast ? 'Submit' : 'Next'} <Arr />
            </>
          )}
        </button>
        {step > 0 && (
          <button
            type="button"
            onClick={() => goToStep(step - 1)}
            disabled={loading}
            style={{ fontSize: '0.9rem', fontWeight: 600, color: '#4A5568' }}
          >
            ← Back
          </button>
        )}
      </div>

      {submitError && (
        <p role="alert" style={{ ...errorText, fontSize: '0.85rem', marginTop: '12px' }}>
          {submitError}
        </p>
      )}

      {event && <EventStatus event={event} pending={pending} onExit={exitEventMode} />}
    </form>
  );
}

// "Step 1 of 2 · Your business" with a two-part progress bar.
function StepHeader({ step }) {
  return (
    <div style={{ marginBottom: '22px' }}>
      <p style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#0096B7' }}>
        Step {step + 1} of {STEPS.length}
        <span style={{ color: '#718096', fontWeight: 600 }}> · {STEPS[step].title}</span>
      </p>
      <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }} aria-hidden="true">
        {STEPS.map((s, i) => (
          <div key={s.title} style={{ flex: 1, height: '4px', borderRadius: '2px', background: '#E2E8EF', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                background: '#00B4D8',
                transform: `scaleX(${i <= step ? 1 : 0})`,
                transformOrigin: 'left',
                transition: 'transform 350ms ease',
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// Full-screen confirmation, so it doesn't compete with the page title. A bar
// counts down to the fresh form; tapping "Done" skips the wait.
function Confirmation({ enteredDraw, onDone, status }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center text-center px-6"
      style={{ background: '#FDFEFE' }}
    >
      <div
        className="flex items-center justify-center rounded-full mb-6"
        style={{ width: '88px', height: '88px', background: '#E6F7FB' }}
        aria-hidden="true"
      >
        <svg width="44" height="44" fill="none" stroke="#00B4D8" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </div>
      <h2 className="font-gilroy font-semibold text-4xl md:text-5xl" style={{ color: '#111C28' }}>
        {enteredDraw ? "You're in the draw!" : "You're registered!"}
      </h2>
      <p className="text-lg md:text-xl mt-4" style={{ color: '#4A5568' }}>
        {enteredDraw ? "Good luck. We'll be in touch soon." : "Thanks for your interest. We'll be in touch soon."}
      </p>

      <div className="mt-10 w-48 h-1 rounded-full overflow-hidden" style={{ background: '#E2E8EF' }} aria-hidden="true">
        <div
          className="h-full origin-left"
          style={{ background: '#00B4D8', animation: `register-countdown ${CONFIRMATION_MS}ms linear forwards` }}
        />
      </div>
      <button type="button" onClick={onDone} className="mt-5 text-sm underline" style={{ color: '#718096' }}>
        Done
      </button>
      {status}
    </div>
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
