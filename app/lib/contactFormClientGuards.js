/**
 * Adds the spam-check fields to a form's data before it is sent. Pass the
 * <form> element so the Cloudflare Turnstile token (if the check is on) is included.
 */
export function buildContactSubmitPayload(formData, formLoadedAt, formElement) {
  const turnstileToken =
    formElement?.querySelector?.('input[name="cf-turnstile-response"]')?.value || "";
  return {
    ...formData,
    _formLoadedAt: formLoadedAt,
    companyWebsite: formData.companyWebsite ?? "",
    turnstileToken,
  };
}

/** Turnstile tokens work once: get a fresh one after each submit attempt. */
export function resetBotCheck(formElement) {
  const box = formElement?.querySelector?.("[data-turnstile-widget]");
  if (box && typeof window !== "undefined") {
    window.turnstile?.reset(box.dataset.turnstileWidget);
  }
}
