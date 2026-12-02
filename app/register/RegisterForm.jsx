'use client';

import { useRef, useState } from 'react';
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

export default function RegisterForm() {
  const formLoadedAt = useRef(Date.now());
  const [formData, setFormData] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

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
    try {
      const res = await fetch('/api/register-interest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildContactSubmitPayload(formData, formLoadedAt.current, form)),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.success) {
        setSubmitError(body.error || 'Something went wrong. Please try again.');
        return;
      }
      trackContactForm('register_interest');
      setSubmitted(true);
      setFormData(EMPTY);
    } catch {
      setSubmitError(
        "Could not reach the server. Check your connection and try again, or email us at info@anamrinarecruitment.com."
      );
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
        <p className="text-sm text-gray-500">We&apos;ll be in touch with you soon.</p>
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
      <TurnstileWidget />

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
    </form>
  );
}
