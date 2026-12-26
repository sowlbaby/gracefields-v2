import { DemoUser } from '../settings/types';
import { careFor, CareCtx } from './access';
import { CareStore } from './types';
import { journalOf } from './journal';

/** Personal counts for dashboards: only records this person may open, never names or content. */
export function myCareCounts(user: DemoUser, store: CareStore, ctx: CareCtx) {
  const mine = careFor(user, store, ctx);
  const day = ctx.now.slice(0, 10);
  const openRequests = mine.requests.filter((r) => r.status !== 'Closed' && r.status !== 'Answered' && r.personId !== user.personId);
  const openCases = mine.caseContent.filter((c) => c.status !== 'Closed');
  const due = [...openRequests, ...openCases].filter((x) => !x.nextDate || x.nextDate <= day).length;
  // The journal is the owner's own: a count of their Pray today list is shown only to them.
  return { requests: openRequests.length, cases: openCases.length, due, prayToday: journalOf(user, store).filter((j) => j.prayToday).length };
}
