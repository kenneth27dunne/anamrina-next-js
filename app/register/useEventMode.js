'use client';

import { useCallback, useEffect, useState } from 'react';

// Event mode for a staff iPad at a roadshow stand.
//
// Staff open /register?kiosk=<EVENT_KIOSK_KEY>&event=<Event name> once. The key
// and name are kept in this browser's storage and removed from the address bar,
// so visitors can't see the key. Sign-ups that can't be sent (no Wi-Fi, server
// error) are queued on the device and retried every 30 seconds and whenever
// the connection comes back.

const EVENT_KEY = 'anamrina-event-mode';
const QUEUE_KEY = 'anamrina-register-queue';
const RETRY_MS = 30000;

let flushing = false;

function readJson(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export async function postRegistration(payload) {
  const res = await fetch('/api/register-interest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok && body.success, error: body.error };
}

/** Worth retrying later: no connection, rate limited, or the server couldn't save it. */
export function isRetryable(result) {
  return !result || result.status === 429 || result.status >= 500;
}

export function useEventMode() {
  const [event, setEvent] = useState(null);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const key = params.get('kiosk');
    if (key) {
      const next = { key, name: (params.get('event') || '').slice(0, 80) };
      writeJson(EVENT_KEY, next);
      setEvent(next);
      params.delete('kiosk');
      params.delete('event');
      const query = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
    } else {
      setEvent(readJson(EVENT_KEY, null));
    }
    setPending(readJson(QUEUE_KEY, []).length);
  }, []);

  const flush = useCallback(async () => {
    if (flushing) return;
    flushing = true;
    try {
      // Re-read each time: a new sign-up may be queued while one is sending.
      for (;;) {
        const queue = readJson(QUEUE_KEY, []);
        if (!queue.length) break;
        let result = null;
        try {
          result = await postRegistration(queue[0]);
        } catch {
          result = null;
        }
        if (isRetryable(result)) break;
        const rest = readJson(QUEUE_KEY, []).slice(1);
        writeJson(QUEUE_KEY, rest);
        setPending(rest.length);
      }
    } finally {
      flushing = false;
    }
  }, []);

  useEffect(() => {
    if (!event) return undefined;
    flush();
    const timer = setInterval(flush, RETRY_MS);
    window.addEventListener('online', flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', flush);
    };
  }, [event, flush]);

  /** Keeps a sign-up on the device to send later. Returns false if storage isn't available. */
  const enqueue = useCallback((payload) => {
    const queue = readJson(QUEUE_KEY, []);
    queue.push(payload);
    const saved = writeJson(QUEUE_KEY, queue);
    if (saved) setPending(queue.length);
    return saved;
  }, []);

  const exitEventMode = useCallback(() => {
    writeJson(EVENT_KEY, null);
    setEvent(null);
  }, []);

  return { event, pending, enqueue, flush, exitEventMode };
}
