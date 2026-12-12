import { afterEach, describe, expect, it, vi } from 'vitest';
import { initAnalytics, trackEvent } from '@/lib/analytics';

describe('analytics', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete window.gtag;
    delete window.dataLayer;
  });

  it('does not inject GA script when VITE_GA_MEASUREMENT_ID is unset', () => {
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', '');
    const beforeScripts = document.head.querySelectorAll('script').length;

    expect(initAnalytics()).toBe(false);
    expect(document.head.querySelectorAll('script').length).toBe(beforeScripts);
  });

  it('sends only aggregate non-PII event payloads when gtag is available', () => {
    const gtagMock = vi.fn();
    window.gtag = gtagMock;

    trackEvent('wrapped_generated', { chat_type: 'group' });
    trackEvent('card_exported', { export_mode: 'summary', outcome: 'downloaded' });

    expect(gtagMock).toHaveBeenNthCalledWith(1, 'event', 'wrapped_generated', {
      chat_type: 'group',
    });
    expect(gtagMock).toHaveBeenNthCalledWith(2, 'event', 'card_exported', {
      export_mode: 'summary',
      outcome: 'downloaded',
    });
  });
});
