import type { DeliveryStore, ExternalRecipient, Schedule } from './reportDelivery';

/** Suggested schedules and the approved outside recipient every new store starts with. */
export const SUGGESTED_SCHEDULES: Schedule[] = [
  { id: 'sch-monday', name: 'Monday branch summary', reportId: 'monday-summary', when: 'Every Monday, 7:00 AM', to: 'Each Resident Pastor', audience: 'resident-pastors', period: 'last-week', ownerId: 'u-badu', on: true },
  { id: 'sch-absentees', name: 'Absentee list ready', reportId: 'absentees', when: 'Every Monday, 8:00 AM', to: 'Group leaders, link only', audience: 'group-leaders', period: 'last-week', ownerId: 'u-badu', on: true, linkOnly: true },
  { id: 'sch-late-finance', name: 'Late finance reports', reportId: 'reconciliation', when: 'Every Tuesday, 8:00 AM', to: 'Head of Administration and Church Treasurer', audience: 'finance-leads', period: 'last-month', ownerId: 'u-badu', on: true },
  { id: 'sch-monthly', name: 'Monthly branch report', reportId: 'monthly-branch', when: 'Day 3 of each month, 8:00 AM', to: 'Each Resident Pastor', audience: 'resident-pastors', period: 'last-month', ownerId: 'u-badu', on: true },
  { id: 'sch-gem', name: 'Consolidated finance report', reportId: 'branch-finance', when: 'After the month is approved', to: 'GEM oversight accountant (outside address)', audience: 'gem', period: 'last-month', ownerId: 'u-badu', on: true },
  { id: 'sch-event', name: 'Event summary', reportId: 'event-performance', when: 'After each event', to: 'Event coordinator and leadership', audience: 'leadership', period: 'this-year', ownerId: 'u-badu', on: true },
];

export const SEED_EXTERNAL: ExternalRecipient[] = [
  { id: 'ext-gem', name: 'GEM oversight accountant', email: 'gem.oversight@example.org', phone: '020 000 0190', purpose: 'Monthly consolidated finance report for oversight', until: '2027-12-31', reports: ['branch-finance'], status: 'Approved', requestedBy: 'Mrs. Joyce Badu', approvedBy: 'Rev. Kwabena Asante' },
];

export const EMPTY_DELIVERY: DeliveryStore = { deliveries: [], links: [], external: SEED_EXTERNAL, schedules: SUGGESTED_SCHEDULES, alerts: [] };
