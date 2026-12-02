"use client";

import { useEffect, useRef } from "react";

// Cloudflare Turnstile security check. Renders nothing unless
// NEXT_PUBLIC_TURNSTILE_SITE_KEY is set (it must be set at build time).
// Turnstile puts its token in a hidden input named "cf-turnstile-response"
// inside this box; buildContactSubmitPayload reads it from the form.

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise;
function loadTurnstile() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => {
        scriptPromise = undefined;
        reject(new Error("Turnstile failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export default function TurnstileWidget() {
  const boxRef = useRef(null);

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let widgetId;
    let cancelled = false;

    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !boxRef.current) return;
        widgetId = turnstile.render(boxRef.current, {
          sitekey: SITE_KEY,
          theme: "light",
          size: "flexible",
        });
        boxRef.current.dataset.turnstileWidget = widgetId;
      })
      .catch(() => {
        // Blocked or offline: the form still submits; the server files it under Spam.
      });

    return () => {
      cancelled = true;
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }, []);

  if (!SITE_KEY) return null;
  return <div ref={boxRef} style={{ margin: "8px 0 14px", maxWidth: "400px" }} />;
}
