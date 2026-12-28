import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Segment } from '../../data/servicesData';
import { INITIAL_INSTANCES } from '../../data/servicesData';
import {
  addComment, buildReport, canKeepTime, emptyRun, endService, fmtClock, fmtDiff, isRunning, lateText, nextItem,
  reportText, resetItem, resetService, runningId, SAMPLE_SERVICE_ID, sampleRun, setItemComment, startItem, stopItem, usedMs, verdict,
} from '../timekeeping';

const MIN = 60_000;
const seg = (id: string, minutes: number): Segment => ({ id, name: id, person: null, minutes, session: 's1' });
const order = [seg('a', 10), seg('b', 5), seg('c', 20)];
const service = { id: 'x', name: 'Test service', date: '2026-12-23', branch: 'Ahodwo (Main)' as const, start: '08:30', end: '09:05', order };
const T = 1_000_000;

describe('service timekeeping', () => {
  it('starting an item starts the service and only one item runs at a time', () => {
    let r = startItem(emptyRun('x'), 'a', T);
    assert.equal(r.startedAt, T);
    r = startItem(r, 'b', T + 3 * MIN);
    assert.equal(runningId(r), 'b');
    assert.equal(isRunning(r.items.a), false);
    assert.equal(usedMs(r.items.a, T + 99 * MIN), 3 * MIN);
  });

  it('logs over, under and on time against the plan, with a minute of grace', () => {
    assert.equal(verdict(10, { spans: [{ start: 0, stop: 10.9 * MIN }] }, 0).kind, 'On time');
    const over = verdict(10, { spans: [{ start: 0, stop: 12.5 * MIN }] }, 0);
    assert.deepEqual([over.kind, over.diff], ['Over', 2.5 * MIN]);
    assert.equal(verdict(10, { spans: [{ start: 0, stop: 7 * MIN }] }, 0).kind, 'Under');
    assert.equal(verdict(10, undefined, 0).kind, 'Skipped');
  });

  it('a running item counts up to now, and a restart carries on from where it stopped', () => {
    let r = startItem(emptyRun('x'), 'a', T);
    assert.equal(usedMs(r.items.a, T + 4 * MIN), 4 * MIN);
    r = stopItem(r, T + 4 * MIN);
    r = startItem(r, 'a', T + 6 * MIN);
    assert.equal(usedMs(r.items.a, T + 9 * MIN), 7 * MIN);
  });

  it('next stops the current item and starts the next untimed one', () => {
    let r = nextItem(emptyRun('x'), order, T);
    assert.equal(runningId(r), 'a');
    r = nextItem(r, order, T + 10 * MIN);
    assert.equal(runningId(r), 'b');
    r = nextItem(nextItem(r, order, T + 15 * MIN), order, T + 35 * MIN);
    assert.equal(runningId(r), null);
  });

  it('reset clears a mistaken item or the whole clock, keeping comments', () => {
    let r = setItemComment(startItem(emptyRun('x'), 'a', T), 'a', 'Late start');
    r = resetItem(stopItem(r, T + MIN), 'a');
    assert.equal(r.items.a.spans.length, 0);
    assert.equal(r.items.a.comment, 'Late start');
    assert.equal(verdict(10, r.items.a, T).kind, 'Skipped');
    r = resetService(endService(startItem(r, 'b', T), T + 2 * MIN));
    assert.equal(r.startedAt, undefined);
    assert.equal(r.endedAt, undefined);
    assert.equal(runningId(r), null);
    assert.equal(r.items.a.comment, 'Late start');
  });

  it('ending the service stops the running item and records the end', () => {
    const r = endService(startItem(emptyRun('x'), 'a', T), T + 5 * MIN);
    assert.equal(r.endedAt, T + 5 * MIN);
    assert.equal(runningId(r), null);
  });

  it('builds a report with counts, the biggest overrun and grouped comments', () => {
    let r = startItem(emptyRun('x'), 'a', T);
    r = startItem(r, 'b', T + 14 * MIN);
    r = endService(r, T + 17 * MIN);
    r = setItemComment(r, 'a', 'Sound failed');
    r = addComment(r, 'Recommendation', 'Sound check earlier', 'Admin', T);
    const rep = buildReport(service, r, T + 20 * MIN);
    assert.deepEqual(rep.counts, { 'On time': 0, Over: 1, Under: 1, Skipped: 1 });
    assert.equal(rep.worst?.seg.id, 'a');
    assert.equal(rep.actualMs, 17 * MIN);
    assert.equal(rep.comments.Recommendation.length, 1);
    const text = reportText(service, rep);
    assert.match(text, /a: 14:00 of 10:00 \(\+4:00\) · Sound failed/);
    assert.match(text, /\*Recommendations\*\n• Sound check earlier/);
  });

  it('formats clocks and differences', () => {
    assert.equal(fmtClock(754_000), '12:34');
    assert.equal(fmtClock(3_754_000), '1:02:34');
    assert.equal(fmtDiff(-90_000), '−1:30');
    assert.equal(lateText(3, 'Started'), 'Started on time');
    assert.equal(lateText(7, 'Started'), 'Started 7 min late');
    assert.equal(lateText(-119, 'Ended'), 'Ended 1 h 59 min early');
  });

  it('only the people who run services keep time, for their own branch', () => {
    assert.equal(canKeepTime('admin', 'Ahodwo (Main)', service), true);
    assert.equal(canKeepTime('admin', 'Branch 2', service), false);
    assert.equal(canKeepTime('member', undefined, service), false);
  });

  it('last Sunday at Ahodwo has a finished sample log for every item', () => {
    const s = INITIAL_INSTANCES.find((x) => x.id === SAMPLE_SERVICE_ID)!;
    assert.ok(s, 'sample service exists');
    const r = sampleRun(s);
    assert.ok(r.endedAt && s.order.every((o) => r.items[o.id]?.spans.length === 1));
  });
});
