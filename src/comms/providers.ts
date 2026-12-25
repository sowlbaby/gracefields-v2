import { Channel, Delivery, Recipient } from './types';

/**
 * Providers sit behind adapters so one can be replaced. Keys stay on the server.
 * The prototype only has the test adapter: it records the send and reaches nobody.
 */
export interface Provider {
  id: Delivery['provider'];
  send(to: Recipient, channel: Channel, text: { subject?: string; body: string }): { ok: true } | { ok: false; error: string };
}

export const TEST_PROVIDER: Provider = {
  id: 'test',
  send: (to, channel) => {
    if ((channel === 'sms' || channel === 'whatsapp') && to.phoneBad) return { ok: false, error: 'Number not reachable' };
    if (channel === 'email' && to.emailBad) return { ok: false, error: 'Email bounced' };
    return { ok: true };
  },
};

/** SERVER: Mnotify for SMS, the church mail domain for email, web push for push. */
export const LIVE_PROVIDERS: Partial<Record<Channel, Provider['id']>> = { sms: 'mnotify', whatsapp: 'mnotify', email: 'email', push: 'push', 'in-app': 'in-app' };
