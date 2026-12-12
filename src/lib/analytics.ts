declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type AnalyticsEvent =
  | { name: 'chat_uploaded'; params: { file_format: 'txt' | 'zip' } }
  | { name: 'wrapped_generated'; params: { chat_type: 'individual' | 'group' } }
  | {
      name: 'card_exported';
      params: {
        export_mode: 'card' | 'summary' | 'leaderboard' | 'awards';
        outcome: 'shared' | 'downloaded';
      };
    };

const DEFAULT_GA_MEASUREMENT_ID = 'G-FC7SZTVKWX';

let initialized = false;

function getMeasurementId(): string | null {
  const envId = import.meta.env.VITE_GA_MEASUREMENT_ID;
  const candidate = envId === undefined ? DEFAULT_GA_MEASUREMENT_ID : envId;
  if (typeof candidate !== 'string') {
    return null;
  }
  const trimmed = candidate.trim();
  return /^G-[A-Z0-9]+$/i.test(trimmed) ? trimmed : null;
}

export function initAnalytics(): boolean {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const measurementId = getMeasurementId();
  if (!measurementId) {
    return false;
  }

  initialized = true;
  window.dataLayer = window.dataLayer ?? [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // gtag.js requires the native Arguments object rather than a rest Array
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }

  const existingScript = document.querySelector(
    'script[src*="googletagmanager.com/gtag/js"]',
  );

  if (!existingScript) {
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { anonymize_ip: true });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }

  return true;
}

export function trackEvent<E extends AnalyticsEvent>(
  name: E['name'],
  params: E['params'],
): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return;
  }
  window.gtag('event', name, params);
}
