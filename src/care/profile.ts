import { DemoUser } from '../settings/types';
import { canViewCare, CareCtx } from './access';
import { CareStore } from './types';

export interface ProfileCareRow {
  kind: 'request' | 'case' | 'help';
  ref: string;
  label: string;
  status: string;
  path: string;
}

/**
 * The Care card on a person's profile: only records about this person that the viewer may open.
 * With none, there is no card at all, so nobody learns that a record exists (rule 6).
 * Sample care records use their own person ids, so the name is matched too. SERVER: link by person id only.
 */
export function careAbout(user: DemoUser, store: CareStore, ctx: CareCtx, person: { id: string; fullName: string }): ProfileCareRow[] {
  const same = (id?: string, name?: string) => id === person.id || (!!name && name.trim().toLowerCase() === person.fullName.trim().toLowerCase());
  return [
    ...store.requests
      .filter((r) => r.privacy !== 'anonymous' && same(r.personId, r.personName) && canViewCare(user, r, ctx))
      .map((r) => ({ kind: 'request' as const, ref: r.ref, label: `Prayer request · ${r.category}`, status: r.status, path: `/care/my-care/request/${r.ref}` })),
    ...store.cases
      .filter((c) => same(c.personId, c.personName) && canViewCare(user, c, ctx))
      .map((c) => ({ kind: 'case' as const, ref: c.ref, label: `Case · ${c.type}`, status: c.status, path: `/care/my-care/case/${c.ref}` })),
    ...store.welfare
      .filter((w) => same(w.recipientPersonId, w.recipientName) && canViewCare(user, w, ctx, 'read', store))
      .map((w) => ({ kind: 'help' as const, ref: w.ref, label: `Welfare · ${w.need}`, status: w.status, path: `/care/welfare/help/${w.ref}` })),
  ];
}
