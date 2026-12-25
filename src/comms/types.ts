import type { EmailBlock } from './email';
import { BranchId } from '../settings/types';

/**
 * Communication (comms spec Part 2). Everything that reaches a person goes through one
 * notification service (service.ts). Modules ask it to send; they never call Mnotify or email.
 */

export type Channel = 'in-app' | 'push' | 'sms' | 'email' | 'whatsapp';
export const CHANNEL_LABEL: Record<Channel, string> = { 'in-app': 'In the app', push: 'Push', sms: 'SMS', email: 'Email', whatsapp: 'WhatsApp' };
/** Channels a person can switch off. In the app is always on: it only shows inside the app. */
export const CONSENT_CHANNELS = ['sms', 'email', 'whatsapp', 'push'] as const;
export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];

export type Purpose = 'service' | 'events' | 'giving' | 'birthday';
export const PURPOSES: Purpose[] = ['service', 'events', 'giving', 'birthday'];
export const PURPOSE_LABEL: Record<Purpose, string> = { service: 'Service news', events: 'Events', giving: 'Giving', birthday: 'Birthdays' };

/**
 * general: news and reminders; follows consent, quiet hours and weekly limits.
 * task: an item for the person to act on (follow up, approval).
 * essential: login codes, safety alerts and things the person asked for. Always sent.
 * urgent: cancelled service, venue change, safety. Ignores quiet hours; approved roles only.
 */
export type Kind = 'general' | 'task' | 'essential' | 'urgent';

/** Never sent in any channel. Only a neutral "new item" notice goes out. */
export type PrivateTopic = 'prayer' | 'pastoral' | 'welfare' | 'safeguarding' | 'giving';
export const NEUTRAL_TEXT = 'You have a new item in Gracefields CMS.';

export type Consent = Record<ConsentChannel, Record<Purpose, boolean>>;

/** Anyone the service can reach: a person in the church records, or a staff user. */
export interface Recipient {
  key: string;
  name: string;
  firstName: string;
  branchId: BranchId | 'hq';
  /** Null when the birth date is not confirmed. */
  age: number | null;
  phone: string | null;
  /** The number is on file but known not to work. */
  phoneBad?: boolean;
  email: string | null;
  emailBad?: boolean;
  hasApp: boolean;
  deceased: boolean;
  /** Messages paused by a pastor. The reason is never shown. */
  paused: boolean;
  groups: string[];
  /** Visitor or member, for audiences. */
  kind: 'member' | 'visitor' | 'staff';
  /** Visitor follow up owner, by name. */
  owner?: string;
  /** MM-DD, when the birth date is known. */
  birthday?: string;
  /** Furthest pathway stage reached, for visitors and new members. */
  stage?: string;
  /** Activity status today (members only). */
  status?: 'Active' | 'At risk' | 'Inactive' | 'Exempt';
  userId?: string;
}

export type Audience =
  | { kind: 'church' }
  | { kind: 'branch'; branchId: BranchId }
  | { kind: 'group'; groupId: string }
  | { kind: 'finance-team' }
  | { kind: 'assigned' }
  | { kind: 'people'; keys: string[] }
  | { kind: 'filter'; filter: AudienceFilter }
  | { kind: 'saved'; id: string; name: string; filter: AudienceFilter };

/** A list that updates by itself: everyone in the sender's reach who matches today. */
export interface AudienceFilter {
  branch?: BranchId;
  groupId?: string;
  category?: 'member' | 'visitor';
  stage?: string;
  status?: 'Active' | 'At risk' | 'Inactive';
  birthday?: 'today' | 'week';
}

export type Exclusion = 'opted-out' | 'no-phone' | 'no-email' | 'wrong-number' | 'wrong-email' | 'duplicate' | 'deceased' | 'paused' | 'no-app';
export const EXCLUSION_LABEL: Record<Exclusion, string> = {
  'opted-out': 'Opted out',
  'no-phone': 'No phone number',
  'no-email': 'No email address',
  'wrong-number': 'Wrong number',
  'wrong-email': 'Email bounced',
  duplicate: 'Shares a phone number (sent once)',
  deceased: 'Deceased',
  // A pastor's pause is never explained.
  paused: 'Not receiving messages',
  'no-app': 'Does not use the app',
};

export type DeliveryStatus = 'Sent' | 'Delivered' | 'Failed' | 'Waiting' | 'Scheduled' | 'Needs approval' | 'Cancelled';

export interface SendRequest {
  /** Unique per send. With the recipient and channel it makes the delivery key, so a retry never sends twice. */
  id: string;
  /** A user id, or 'system' for automatic messages. */
  senderId: string;
  kind: Kind;
  purpose: Purpose;
  /** Set when the content is private: only the neutral notice goes out. */
  topic?: PrivateTopic;
  channels: Channel[];
  audience: Audience;
  subject?: string;
  body: string;
  /** Where the notice opens in the app. */
  link?: string;
  /** Essential sub-type. Only the system may send essential messages. */
  essential?: 'login-code' | 'safety' | 'requested';
  /** Send later: an ISO time. */
  sendAt?: string;
  /** Values for {service}, {date} and other message-wide fields, with fallbacks for empty ones. */
  fields?: Record<string, string>;
  fallback?: Record<string, string>;
  /** The branch whose approval chain and sender ID apply. */
  branchId?: BranchId;
  templateId?: string;
  /** Email built from blocks; body then holds the plain text version. */
  blocks?: EmailBlock[];
}

export interface ApprovalState {
  steps: { position: string; people: string[]; skipped?: string; blocked?: string }[];
  /** Index of the step waiting for a decision. */
  at: number;
  decisions: { by: string; at: string; decision: 'Approved' | 'Rejected'; note?: string }[];
}

export interface Delivery {
  key: string;
  campaignId: string;
  recipientKey: string;
  channel: Channel;
  status: DeliveryStatus;
  at: string;
  /** When it goes out: after quiet hours, or at the scheduled time (ISO). */
  sendAt?: string;
  /** SMS parts for this person's message (credits used). */
  parts?: number;
  provider: 'test' | 'mnotify' | 'email' | 'push' | 'in-app';
  error?: string;
  attempts: number;
}

/** What was sent. Message text lives here, never in the delivery log. */
export interface Campaign {
  id: string;
  senderId: string;
  senderName: string;
  kind: Kind;
  purpose: Purpose;
  channels: Channel[];
  audienceLabel: string;
  subject?: string;
  body: string;
  createdAt: string;
  status: 'Sent' | 'Waiting' | 'Scheduled' | 'Needs approval' | 'Rejected' | 'Cancelled';
  sendAt?: string;
  fields?: Record<string, string>;
  fallback?: Record<string, string>;
  approval?: ApprovalState;
  senderIdName?: string;
  /** SMS credits used or held. */
  credits: number;
  costGhs: number;
  branchId?: BranchId;
  templateId?: string;
  blocks?: EmailBlock[];
  /** Email from name and reply to address. */
  fromName?: string;
  replyTo?: string;
  recipients: number;
  excluded: Partial<Record<Exclusion, number>>;
  test: boolean;
}

export interface SendResult {
  ok: boolean;
  /** Why the whole request was refused. */
  error?: string;
  campaign?: Campaign;
  deliveries: Delivery[];
  /** People reached on at least one channel. */
  reached: number;
  excluded: Partial<Record<Exclusion, number>>;
  warnings: string[];
}
