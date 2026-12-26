import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_INSTANCES } from '../../data/servicesData';
import { arrivalFor, awayOf, clearAway, memberServices, myDuties, safeNext, setAway } from '../services';

describe('member services and duties', () => {
  it('lists coming services by date with only public fields; filters work', () => {
    const mine = memberServices(INITIAL_INSTANCES, 'mine', 'Ahodwo (Main)');
    assert.ok(mine.length > 0);
    assert.ok(mine.every((s, i) => i === 0 || mine[i - 1].date <= s.date));
    assert.ok(mine.every((s) => s.branch === 'Ahodwo (Main)' || s.branch === 'Church wide'));
    const keys = Object.keys(mine[0]).sort();
    for (const hidden of ['notes', 'approval', 'roster', 'expected', 'present', 'order', 'attendanceId']) assert.ok(!keys.includes(hidden), hidden);
    const online = memberServices(INITIAL_INSTANCES, 'online', 'Ahodwo (Main)');
    assert.ok(online.every((s) => s.online || s.venue === 'Online'));
    assert.ok(memberServices(INITIAL_INSTANCES, 'all', 'Ahodwo (Main)').length >= mine.length);
  });

  it('duties show arrival time and team; Kofi has his own', () => {
    assert.equal(arrivalFor('Ushers', '08:30'), '07:45');
    assert.equal(arrivalFor('MC', '08:30'), '08:00');
    const d = myDuties(INITIAL_INSTANCES, 'Kofi Agyemang');
    assert.ok(d.upcoming.length > 0);
    assert.ok(d.upcoming.every((x) => x.duty.person === 'Kofi Agyemang'));
  });

  it('days away are saved and can be cleared', () => {
    assert.equal(setAway('Test Person', '2027-01-10', '2027-01-05').ok, false);
    assert.ok(setAway('Test Person', '2027-01-05', '2027-01-10').ok);
    assert.match(awayOf('Test Person') ?? '', /Away 2027-01-05/);
    clearAway('Test Person');
    assert.equal(awayOf('Test Person'), null);
  });

  it('returns only to member app addresses after sign in', () => {
    assert.equal(safeNext('/mobile/member?tab=duties'), '/mobile/member?tab=duties');
    assert.equal(safeNext('https://evil.example'), null);
    assert.equal(safeNext('/settings'), null);
  });
});
