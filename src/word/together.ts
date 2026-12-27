import type { ChatMessage } from '../comms/chat';

/**
 * Daily Word Phase 7, W8: reading together in groups the member already belongs to.
 * Joining is optional. Sharing "Read today" is off by default, and only people who share it are ever shown.
 * There is no list of who has not read, and leaders see exactly what everyone else sees.
 */

export interface TogetherPrefs {
  /** Groups this person reads with. They must already belong to each one. */
  groups: string[];
  /** Show "Read today" next to my name in those groups. Off until the member turns it on. */
  shareRead: boolean;
}

export const TOGETHER_OFF: TogetherPrefs = { groups: [], shareRead: false };

/** W11: ages 13 to 17 do not share their name. */
export const canShareName = (age: number) => age >= 18;

export function joinGroup(p: TogetherPrefs, groupId: string, myGroupIds: string[]): TogetherPrefs {
  if (!myGroupIds.includes(groupId) || p.groups.includes(groupId)) return p;
  return { ...p, groups: [...p.groups, groupId] };
}

export function leaveGroup(p: TogetherPrefs, groupId: string): TogetherPrefs {
  return { ...p, groups: p.groups.filter((g) => g !== groupId) };
}

/** A "Read today" mark, sent only by people who chose to share it. */
export interface ReadMark {
  groupId: string;
  date: string;
  name: string;
}

/**
 * Names that show "Read today" in a group. Only for someone who joined the group, only from people who share,
 * and never a count or list of anyone else. The viewer's role makes no difference.
 */
export function readToday(marks: ReadMark[], groupId: string, date: string, viewer: TogetherPrefs): string[] {
  if (!viewer.groups.includes(groupId)) return [];
  return [...new Set(marks.filter((m) => m.groupId === groupId && m.date === date).map((m) => m.name))].sort();
}

/** The member's own mark, only when they share and have read today, and never for ages 13 to 17. */
export function myMark(p: TogetherPrefs, groupId: string, date: string, name: string, readIt: boolean, age: number): ReadMark | null {
  return p.shareRead && readIt && canShareName(age) && p.groups.includes(groupId) ? { groupId, date, name } : null;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** SAMPLE: members who share, standing in for marks the server would send. A few names, changing by day. */
export function sampleMarks(groupId: string, memberNames: string[], date: string): ReadMark[] {
  return memberNames.filter((n) => hash(`${groupId}|${n}|${date}`) % 3 === 0).slice(0, 4).map((name) => ({ groupId, date, name }));
}

/** One question to talk about, as a card in the group's own chat. The path opens that day's devotional. */
export function questionCard(d: { id: string; title: string }, question: string, date: string): NonNullable<ChatMessage['card']> {
  return { kind: 'devotional', title: `${d.title} · ${question}`, path: `/mobile/member?tab=devotional&date=${date}`, ref: d.id };
}

/** For couples and families: one simple question children can answer, fixed text so nothing is AI written. */
export const CHILD_QUESTION = 'What is one thing this verse tells us about God?';
