import { buildViewer } from '../analytics/access';
import { attendanceSeries } from '../analytics/explore';
import { DEFAULT_FILTERS } from '../analytics/filters';
import { buildReport } from '../analytics/reports';
import { finalOf, keyOfDoc, ReportStore } from '../analytics/reportStore';
import { AnalyticsSettings, Ctx } from '../analytics/service';
import { Index } from '../analytics/summaries';
import { getSetting } from '../settings/resolver';
import { SEED_STATE } from '../settings/seed';
import { DemoUser } from '../settings/types';
import { Directory } from './directory';
import { DeliveryEnv } from './reportDelivery';

/**
 * Finance months approved so far (sample data). Later months are drafts and are never emailed.
 * SERVER: read from the finance approval records.
 */
export const FINANCE_APPROVED_THROUGH = '2026-11-30';

export interface ReportEnvInput {
  idx: Index;
  state: typeof SEED_STATE;
  settings: AnalyticsSettings;
  finance: Ctx['finance'];
  reportStore: ReportStore;
  users: Record<string, DemoUser>;
  dir: Directory;
  now: string;
}

/** Everything report delivery needs, with each recipient's copy built under their own access. */
export function makeDeliveryEnv(i: ReportEnvInput): DeliveryEnv {
  const ctxFor = (user: DemoUser, branch: Ctx['filters']['branch'], period: Ctx['filters']['period']): Ctx => ({ idx: i.idx, state: i.state, viewer: buildViewer(i.state, user), filters: { ...DEFAULT_FILTERS, branch, period }, settings: i.settings, finance: i.finance });
  const church = Object.values(i.users).find((u) => u.assignments.some((a) => a.roleId === 'general-overseer'))!;
  return {
    now: i.now,
    users: i.users,
    dir: i.dir,
    build: (reportId, user, branch, period) => buildReport(reportId, ctxFor(user, branch, period), { periodChosen: true }),
    missing: (doc) => {
      // Only attendance figures can be incomplete in a way that changes the report.
      if (doc.def.tab !== 'attendance') return [];
      const pts = attendanceSeries(ctxFor(church, 'all', 'last-week'), doc.branches, doc.period.from, doc.period.to, 'sunday');
      return [...new Set(pts.flatMap((p) => p.missing))];
    },
    isApproved: (doc) => (doc.def.chain ? !!finalOf(i.reportStore, keyOfDoc(doc)) : doc.def.tab === 'finance' ? doc.period.to <= FINANCE_APPROVED_THROUGH : true),
    allowAttach: Boolean(getSetting(i.state, 'comm.allowConfidentialAttach').value),
    linkDays: Number(getSetting(i.state, 'comm.linkDays').value),
    testMode: Boolean(getSetting(i.state, 'comm.testMode').value),
    replyTo: String(getSetting(i.state, 'comm.replyTo').value),
  };
}
