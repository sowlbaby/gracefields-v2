import { useEffect, useState } from 'react';

/**
 * Daily Word Phase 7, M7: "Ask a pastor a question". Questions go to a named team, never to public comments.
 * The asker chooses: private, or "may be answered for everyone without my name".
 * Personal needs move to Prayer and care; safety concerns go to Safeguarding.
 */

export const QUESTIONS_KEY = 'gf_word_questions_v1';
export const MAX_QUESTION = 600;

/** The named team that receives questions. SERVER: a setting, with each person's own account. */
export const QUESTION_TEAM = { name: 'Pastoral questions team', members: ['Rev. Daniel Mensah', 'Pastor Grace Osei'] };

export type QuestionVisibility = 'private' | 'everyone';
export type QuestionStatus = 'New' | 'Answered' | 'Moved to care' | 'Safeguarding';

export interface WordQuestion {
  id: string;
  askerId: string;
  askerName: string;
  askerPersonId?: string;
  branchId: string;
  text: string;
  visibility: QuestionVisibility;
  status: QuestionStatus;
  at: string;
  /** The devotional it was asked from, if any. */
  about?: { id: string; title: string };
  answer?: string;
  answeredBy?: string;
  answeredAt?: string;
  /** Answered for everyone, without the asker's name. Only when the asker allowed it. */
  forEveryone?: boolean;
  /** Where a moved question went, as a reference only. */
  movedRef?: string;
}

export function askQuestion(list: WordQuestion[], input: Pick<WordQuestion, 'askerId' | 'askerName' | 'askerPersonId' | 'branchId' | 'text' | 'visibility' | 'about'>, now: string): { ok: true; list: WordQuestion[]; question: WordQuestion } | { ok: false; error: string } {
  const text = input.text.trim();
  if (!text) return { ok: false, error: 'Write your question.' };
  if (text.length > MAX_QUESTION) return { ok: false, error: `Keep it under ${MAX_QUESTION} characters.` };
  const question: WordQuestion = { ...input, text, id: `q-${now.replace(/\D/g, '').slice(0, 14)}-${list.length + 1}`, status: 'New', at: now };
  return { ok: true, list: [...list, question], question };
}

/** Answer a question. "For everyone" is only possible when the asker allowed it. */
export function answerQuestion(q: WordQuestion, by: string, answer: string, forEveryone: boolean, now: string): { ok: true; question: WordQuestion } | { ok: false; error: string } {
  if (!answer.trim()) return { ok: false, error: 'Write the answer.' };
  if (q.status === 'Moved to care' || q.status === 'Safeguarding') return { ok: false, error: 'This question has moved and is handled there.' };
  if (forEveryone && q.visibility !== 'everyone') return { ok: false, error: 'The person asked for a private answer.' };
  return { ok: true, question: { ...q, status: 'Answered', answer: answer.trim(), answeredBy: by, answeredAt: now, forEveryone } };
}

export function moveQuestion(q: WordQuestion, to: 'Moved to care' | 'Safeguarding', ref: string): WordQuestion {
  return { ...q, status: to, movedRef: ref, forEveryone: false };
}

/** Answers everyone may read: the question and answer only. No name, id, branch or date of asking. */
export function publicAnswers(list: WordQuestion[]): { id: string; question: string; answer: string; about?: string }[] {
  return list
    .filter((q) => q.status === 'Answered' && q.forEveryone && q.visibility === 'everyone' && q.answer)
    .sort((a, b) => (b.answeredAt ?? '').localeCompare(a.answeredAt ?? ''))
    .map((q) => ({ id: q.id, question: q.text, answer: q.answer!, about: q.about?.title }));
}

export const myQuestions = (list: WordQuestion[], userId: string) => list.filter((q) => q.askerId === userId).sort((a, b) => b.at.localeCompare(a.at));

/** A hint for the team only, never shown to the asker and never stored as a label. */
export function mayNeedSafeguarding(text: string): boolean {
  return /\b(abuse|abused|hurt me|hit me|unsafe|afraid at home|touch(ed)? me|suicide|kill myself|end my life)\b/i.test(text);
}

const SAMPLE: WordQuestion[] = [
  { id: 'q-sample-1', askerId: 'u-agyemang', askerName: 'Kofi Agyemang', askerPersonId: 'm-0412', branchId: 'ahodwo', text: 'What does it mean that the Lord restores my soul?', visibility: 'everyone', status: 'Answered', at: '2026-12-21T07:10:00Z', about: { id: 'dev-p6', title: 'Guided Beside Still Waters' }, answer: 'To restore is to bring back to life and strength. Psalm 23 pictures a shepherd leading a tired sheep to rest and water. God does this for our inner life when we come to Him.', answeredBy: 'Rev. Daniel Mensah', answeredAt: '2026-12-22T09:00:00Z', forEveryone: true },
  { id: 'q-sample-2', askerId: 'u-m-abena', askerName: 'Abena Owusu', askerPersonId: 'pm-abena', branchId: 'ahodwo', text: 'How do I start praying when I do not know what to say?', visibility: 'private', status: 'New', at: '2026-12-26T19:40:00Z' },
  { id: 'q-sample-3', askerId: 'u-m-yaw', askerName: 'Yaw Mensah', askerPersonId: 'pm-yaw', branchId: 'ahodwo', text: 'Is it wrong to read the Bible only on my phone?', visibility: 'everyone', status: 'New', at: '2026-12-27T06:15:00Z' },
];

export function getQuestions(): WordQuestion[] {
  try {
    const raw = localStorage.getItem(QUESTIONS_KEY);
    return raw ? (JSON.parse(raw) as WordQuestion[]) : SAMPLE;
  } catch {
    return SAMPLE;
  }
}

const listeners = new Set<() => void>();
export function saveQuestions(next: WordQuestion[]) {
  try {
    localStorage.setItem(QUESTIONS_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: keep working in memory.
  }
  listeners.forEach((l) => l());
}

export function useWordQuestions() {
  const [list, setList] = useState(getQuestions);
  useEffect(() => {
    const l = () => setList(getQuestions());
    listeners.add(l);
    window.addEventListener('storage', l);
    return () => {
      listeners.delete(l);
      window.removeEventListener('storage', l);
    };
  }, []);
  const update = (fn: (cur: WordQuestion[]) => WordQuestion[]) => saveQuestions(fn(getQuestions()));
  return { list, update };
}
