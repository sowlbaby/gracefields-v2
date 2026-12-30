import { Campaign, Pledge, fmtDate, fmtGhs } from '../data/financeData';
import { pledgeStanding, resolveId, submissionsOf } from './rules';
import { GivingState } from './types';

/**
 * Messages to members about their giving: payment received for checking, confirmed, more details needed,
 * not confirmed; pledge made, reminder, completed. In the app first. A phone or SMS notice never shows an
 * amount or a reason: only that there is something to see.
 * SERVER: the notification service sends these through Communication when each event happens.
 */
export type GivingMessageKind = 'received' | 'confirmed' | 'details' | 'not-confirmed' | 'pledge-made' | 'pledge-reminder' | 'pledge-completed' | 'pledge-change';

export interface GivingMessage {
  id: string;
  kind: GivingMessageKind;
  at: string;
  title: string;
  /** In the app, behind the giving PIN: may name amounts and finance's words. */
  body: string;
  /** Where it opens in the member app. */
  path: string;
  /** Needs the member to do something. */
  action?: boolean;
}

/** What an SMS or phone notice says: never the amount, the reason or the project. */
export const NOTICE_TEXT: Record<GivingMessageKind, string> = {
  received: 'Gracefields Chapel: we received your payment details. Finance will check them.',
  confirmed: 'Gracefields Chapel: a payment you logged has been confirmed. Thank you.',
  details: 'Gracefields Chapel: finance needs a little more detail about a payment. Please open the app.',
  'not-confirmed': 'Gracefields Chapel: there is an update on a payment you logged. Please open the app.',
  'pledge-made': 'Gracefields Chapel: thank you for your pledge.',
  'pledge-reminder': 'Gracefields Chapel: a gentle reminder about your pledge. God bless you.',
  'pledge-completed': 'Gracefields Chapel: your pledge is complete. Thank you for your faithful giving.',
  'pledge-change': 'Gracefields Chapel: finance has answered your pledge request. Please open the app.',
};

export function givingMessages(s: GivingState, memberId: string, ctx: { pledges: Pledge[]; campaigns: Campaign[] }, today: string): GivingMessage[] {
  const out: GivingMessage[] = [];
  for (const sub of submissionsOf(s, memberId)) {
    const open = `/mobile/member?tab=ledger&open=${sub.id}`;
    for (const [i, h] of sub.history.entries()) {
      const id = `gm-${sub.id}-${i}`;
      if (h.action === 'Sent') out.push({ id, kind: 'received', at: h.at, title: 'Payment received for checking', body: `${fmtGhs(sub.total)} paid on ${fmtDate(sub.datePaid)}. It shows as Waiting until finance confirms it.`, path: open });
      else if (h.action === 'Confirmed') out.push({ id, kind: 'confirmed', at: h.at, title: 'Payment confirmed', body: `${fmtGhs(sub.total)} is now in your ledger. Thank you.`, path: open });
      else if (h.action === 'Asked for details' && sub.status === 'Need more details') out.push({ id, kind: 'details', at: h.at, title: 'More details needed', body: h.message ?? 'Finance needs a little more about this payment.', path: open, action: true });
      else if (h.action === 'Not confirmed') out.push({ id, kind: 'not-confirmed', at: h.at, title: 'Payment not confirmed', body: h.message ?? 'Finance could not confirm this payment.', path: open });
    }
  }
  const mine = ctx.pledges.filter((p) => resolveId(s, p.personId) === resolveId(s, memberId));
  for (const p of mine) {
    const name = ctx.campaigns.find((c) => c.id === p.campaignId)?.name ?? 'the project';
    const open = `/mobile/member?tab=pledges&pledge=${p.id}`;
    out.push({ id: `gm-${p.id}-made`, kind: 'pledge-made', at: p.createdAt, title: 'Thank you for your pledge', body: `${fmtGhs(p.amount)} to ${name}.`, path: open });
    if (p.lastReminder) out.push({ id: `gm-${p.id}-remind-${p.lastReminder}`, kind: 'pledge-reminder', at: p.lastReminder, title: 'A gentle reminder', body: `Your pledge to ${name}. Give when you are ready, then log the payment.`, path: open });
    const st = pledgeStanding(s, p, today);
    if (st.status === 'Completed') {
      const last = s.ledger.filter((l) => l.pledgeId === p.id).map((l) => l.datePosted).sort().pop();
      if (last) out.push({ id: `gm-${p.id}-done`, kind: 'pledge-completed', at: `${last}T12:00:00.000Z`, title: 'Pledge completed', body: `You have given all you pledged to ${name}. Thank you.`, path: open });
    }
  }
  for (const c of s.pledgeChanges.filter((x) => (x.status === 'Agreed' || x.status === 'Declined') && x.kind !== 'increase' && mine.some((p) => p.id === x.pledgeId)))
    out.push({ id: `gm-${c.id}`, kind: 'pledge-change', at: c.at, title: c.status === 'Agreed' ? 'Pledge change agreed' : 'Pledge kept as it was', body: c.status === 'Agreed' ? (c.to === 0 ? 'Your pledge is cancelled, as you asked.' : `Your pledge is now ${fmtGhs(c.to)}.`) : `Your pledge stays at ${fmtGhs(c.from)}. Please speak to the finance team if you need to.`, path: `/mobile/member?tab=pledges&pledge=${c.pledgeId}` });
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/** The phone or SMS notice for a message, only where Settings allows SMS. Never an amount. */
export const noticeFor = (m: GivingMessage, smsAllowed: boolean): string | null => (smsAllowed ? NOTICE_TEXT[m.kind] : null);
