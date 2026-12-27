import type { NewRequest } from '../care/requests';
import type { BranchId } from '../settings/types';
import type { Draft } from './core';

/**
 * AK6 prayer handover. The visitor types on the usher's phone, chooses who may see it, and gives the phone
 * back. The text goes straight to Prayer and care and is never kept in Akwaaba: the draft and the visitor
 * record only know that a request was sent.
 */

export type PrayerChoice = 'pastors' | 'team' | 'anonymous';
export const PRAYER_CHOICES: PrayerChoice[] = ['pastors', 'team', 'anonymous'];

export interface Handover {
  text: string;
  privacy: PrayerChoice;
  seePastor: boolean;
}

/** The request as Prayer and care receives it. The usher who held the phone gets no access to it. */
export function prayerInput(h: Handover, who: { first: string; last: string }, o: { branchId: BranchId; serviceId?: string }): NewRequest | null {
  if (!h.text.trim()) return null;
  const anonymous = h.privacy === 'anonymous';
  return {
    anonymous,
    personName: anonymous ? undefined : `${who.first} ${who.last}`.trim() || 'Visitor',
    category: 'Other',
    text: h.text.trim(),
    privacy: h.privacy,
    wantsContact: !anonymous,
    contactBy: anonymous ? undefined : 'Call',
    source: 'Visitor form',
    serviceId: o.serviceId,
    branchId: o.branchId,
  };
}

/** "I would like to see a pastor today": the pastor on duty gets the name and where they are, nothing more. */
export function pastorAlert(who: { first: string; last: string }, place: string, to: string) {
  return { to, text: `${`${who.first} ${who.last}`.trim() || 'A visitor'} would like to see a pastor today. ${place}.` };
}

/** What the draft keeps after the phone comes back: that it was sent, never what was written. */
export function afterHandover(h: Handover, sent: boolean): Partial<Draft> {
  return { prayer: true, prayerSent: sent, seePastor: h.seePastor };
}
