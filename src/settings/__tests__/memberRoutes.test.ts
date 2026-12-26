import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { memberMayOpen } from '../memberRoutes';

describe('member routes', () => {
  it('a member opens only member pages; staff pages are refused', () => {
    for (const p of ['/mobile/member', '/care', '/care/new', '/services/calendar', '/services/my-duties', '/services/events', '/services/events/ev-1/register', '/communication/chat', '/groups/join', '/', '/groups']) assert.ok(memberMayOpen(p), p);
    for (const p of ['/attendance', '/attendance/absentees', '/pastor', '/visitors', '/visitors/v-1', '/people', '/people/p-5', '/finance', '/analytics', '/settings', '/groups/g-1', '/groups/new', '/services/events/ev-1/edit', '/services/roster', '/services/s/svc-1', '/assimilation', '/mobile/akwaaba', '/mobile/rollcall'])
      assert.equal(memberMayOpen(p), false, p);
  });
});
