import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { memberMayOpen, memberRedirect } from '../memberRoutes';

describe('member routes', () => {
  it('a member opens only member pages; staff pages are refused', () => {
    for (const p of ['/mobile/member', '/care', '/care/new', '/services/calendar', '/services/my-duties', '/services/events', '/services/events/ev-1/register', '/groups/join', '/', '/groups', '/services', '/communication/chat']) assert.ok(memberMayOpen(p), p);
    for (const p of ['/attendance', '/attendance/absentees', '/pastor', '/visitors', '/visitors/v-1', '/people', '/people/p-5', '/finance', '/analytics', '/settings', '/groups/g-1', '/groups/new', '/services/events/ev-1/edit', '/services/roster', '/services/s/svc-1', '/assimilation', '/mobile/akwaaba', '/mobile/rollcall', '/communication/messages', '/communication/reports'])
      assert.equal(memberMayOpen(p), false, p);
  });

  it('staff Communication, Groups and Home addresses send members into their own pages', () => {
    assert.equal(memberRedirect('/'), '/mobile/member');
    assert.equal(memberRedirect('/groups'), '/mobile/member?tab=groups');
    assert.equal(memberRedirect('/groups/join'), '/mobile/member?tab=groups');
    assert.equal(memberRedirect('/services/my-duties'), '/mobile/member?tab=duties');
    assert.equal(memberRedirect('/services/calendar'), '/mobile/member?tab=services');
    assert.equal(memberRedirect('/communication'), '/mobile/member?tab=chat');
    assert.equal(memberRedirect('/communication/chat/all'), '/mobile/member?tab=chat');
    assert.equal(memberRedirect('/communication/announcements/published'), '/mobile/member?tab=news');
    assert.equal(memberRedirect('/communication/chat/preferences'), '/mobile/member?tab=preferences');
    assert.equal(memberRedirect('/communication/messages'), null);
  });
});
