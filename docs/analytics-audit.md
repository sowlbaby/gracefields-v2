# Analytics and Reports: Phase 0 audit

Audit date: 24 Dec 2026. No code was changed. Spec: `docs/analytics-spec.md`.

## 1. Summary

- **No shared calculations.** Every screen works out its own numbers. There is no metric registry, no analytics service, and no shared definition of any metric.
- **Two kinds of numbers.**
  - **Calculated from records:** Finance (5,716 ledger entries), Groups reports (25 groups), Absentees (the absentee list with the Settings limits), visitor follow up status (Phase 5 rules), and People activity status (Phase 5 rules).
  - **Typed in by hand:** Dashboard, Attendance overview and reports, Assimilation pathway, the dashboard Care and Data quality cards, and the main Reports page. Some are scaled by branch share or a guessed period factor, for example a quarter = 2.95 × a month.
- **Hand-typed numbers disagree with each other and with the records.** The worst cases:
  - Last Sunday attendance has different values on the dashboard and on Attendance.
  - Monthly income on the dashboard is about a third of what the ledger shows.
  - The dashboard reports 86 groups; the Groups module has 25.
  - Members are given as 2,840, but only 20 person records exist.
- **Trend labels are fixed text.** For example "+5.8%" or "+4.2%". They do not change when the period or branch changes.
- **Three report libraries exist:** `/reports` (static cards), `/finance/library` (real, from the ledger), plus separate Attendance and Groups report pages. Two of them use made-up figures.
- **Not enough history.** Most data covers Oct to Dec 2026 (12 weeks). The spec needs 18 months.

## 2. Metric inventory

Source key:
- **R** = calculated from records.
- **F** = fixed numbers typed into a data file.
- **F×** = fixed numbers multiplied by branch share or a period factor.
- **T** = typed straight into the component.

### 2.1 Leadership dashboard (`/`, LeadershipDashboardPage and dashboard zones)

| Metric | Zone | How it is worked out | Source |
|---|---|---|---|
| Members | Today | Sum of `BRANCH_PERFORMANCE.members` (2,840) | F |
| Avg attendance | Today | Sum of branch `avgSunday` (1,965) | F |
| First time visitors | Today | Sum of branch `firstTimeVisitors` (215) × period factor (week 0.26, quarter 1.08, YTD 3.8) | F× |
| Income this month, Total income, Total expenses, Net balance | Today | Sum of branch monthly income or expenses × period factor (0.25, 2.95, 11.4) | F× |
| Reports submitted | Today | Branches whose `BRANCH_PERFORMANCE.reportStatus` is 'Submitted' | F |
| Trend chips (+4.2%, +5.8%, +8.4%, +3.6%, +6.1%) | Today | Fixed text | T |
| Attendance trend (worship, small groups) | Overview | `BASE_ATTENDANCE_TREND` × branch share × segment share (Men 29%, Women 42%, Youth 16%, Children 13%) | F× |
| Avg worship, Avg groups, Peak service | Overview | From the trend above | F× |
| Needs attention | Overview | `NEEDS_ATTENTION_ITEMS` list | F |
| Pathway funnel and stalled | Growth | `GROWTH_FUNNEL_BASE` (215 → 38) × branch share. Stalled for all branches is a fixed 14 | F×, T |
| New members, Passed out, Department placements this month | Growth | 65, 22 and 18 × branch share | T |
| Key targets: Follow up 72h, Sunday check in, Finance on time, Active members | Growth | All branches: fixed 81%, 92%, 67%, 74%. One branch: average of branch fields. **For one branch, Sunday check in = active rate + 15** | T, F |
| Activity status donut | People | `ACTIVITY_STATUS_SLICES` (Active 74%, Irregular 13%, Inactive 9%, New 4%) | F |
| Demographics, Recently joined, Consecutive absentees | People | `AGE_GROUP_STATS`, `RECENTLY_JOINED`, `CONSECUTIVE_ABSENTEES` (5 rows) | F |
| Homecells (cells, meetings held/expected, avg attendance) | Ministry | `HOMECELLS_SUMMARY` (28 cells, 23 of 28, 14) | F |
| Groups and departments, Sunday volunteers | Ministry | `TOP_GROUPS`, `SUNDAY_VOLUNTEERS` | F |
| Income vs expenses chart | Finance | `BASE_FINANCE_SERIES` (Jul to Dec) × branch share | F× |
| Giving breakdown | Finance | `BASE_GIVING_BREAKDOWN` and `GIVING_PERCENT_BREAKDOWN` × share | F× |
| Pledges and campaigns, Branch reports | Finance | `PLEDGES_CAMPAIGNS`, `BRANCH_PERFORMANCE.reportStatus` | F |
| Prayer requests, Pastoral care, Messages | Care | `PRAYER_SUMMARY` (19 new, 7 private), `PASTORAL_CARE_CASES`, `MESSAGES_SUMMARY` | F |
| Branch comparison and ranking (Attendance, Growth, Follow up, Giving) | Branches | `BRANCH_PERFORMANCE` fields, sorted into a ranking | F |
| Data quality (missing phones 38, duplicates 14, missing birth dates 92, unassigned Homecells 27) | Admin | `DATA_QUALITY_ITEMS` | F |
| Services this week, celebrations, upcoming | This week | `thisWeekData` lists | F |
| Sparklines for members, attendance, visitors and income | Header | `*_SPARKLINE` arrays | F |

### 2.2 Pastor view (`/pastor`)

| Metric | How it is worked out | Source |
|---|---|---|
| Consecutive absentees | `INITIAL_ABSENTEES` from pastorData (5 rows) | F |
| My follow ups, Overdue, Done, Today | Counts of `INITIAL_PASTOR_FOLLOWUPS` | R (5 rows) |
| Open prayer requests | `INITIAL_PRAYER_REQUESTS` (4 rows) | R |
| Early warnings (`activity.alertMonths`) | People records with Phase 5 activity rules | R |

### 2.3 Attendance

| Metric | Screen | How it is worked out | Source |
|---|---|---|---|
| Last Sunday 1,965 (+5.8%), Average this quarter 1,884, Check in rate 92%, Absentees flagged 48 | `/attendance` | `ATTENDANCE_KPIS` text. **48** is the constant `ABSENTEES_FLAGGED`, not the absentee list | F |
| Attendance trend by series and breakdown | `/attendance` | `ATTENDANCE_WEEKS` (12 weeks) with `trendValue` shares | F× |
| Recent services (present, expected, visitors, method mix) | `/attendance` | `RECENT_SERVICES` | F |
| By service, by branch, by group, by demographic | `/attendance/reports` | Average worship × branch factor × `SERVICE_TYPE_SHARE` and `CATEGORY_SHARE` | F× |
| Participation scores (75%+, 50 to 74, 25 to 49, under 25) | `/attendance/reports` | **2840 × branch factor × fixed shares 52/27/13/8%** | T |
| Visitor attendance (first time, returning) | `/attendance/reports` | worship × 4% × branch factor, first-time share 55 to 64% by week index | T |
| Check in method mix | `/attendance/reports` | Weighted from `RECENT_SERVICES.mix` | F |
| Absentee report, Absentees page (open, contacted, resolved, by group) | `/attendance/reports`, `/attendance/absentees` | `ABSENTEES` list filtered by the Settings absence limits | R |
| Headcounts | `/attendance/headcount` | `RECENT_HEADCOUNTS` | R |
| Per-person attendance rate, last 12 weeks | Profile | `attendanceRate`, `last12Weeks` stored on each person, not calculated | F |

### 2.4 People

| Metric | Screen | How it is worked out | Source |
|---|---|---|---|
| Directory total "2,840 total" | `/people` | `TOTAL_DIRECTORY_SAMPLE_COUNT` constant. The list shows 20 records | T |
| Members, Leaders, Visitors, At risk chips | `/people` | Counts of the 20 records | R |
| Activity status | People and profile | Phase 5 rules from attendance history (Active, At risk, Inactive, Exempt) | R |
| Duplicates | `/people/duplicates` | Matching on records (match strength 45) | R |
| Children | `/people/children` | Records with category Child | R |
| Audience sizes (All members 2,840) | `/communication` | Typed in | T |

### 2.5 Visitors and pathway

| Metric | Screen | How it is worked out | Source |
|---|---|---|---|
| Visitors list and SLA status (Overdue, Due today, On track) | `/visitors` | 6 visitor records, Phase 5 follow-up rules | R |
| Follow up tasks (overdue, escalation) | `/visitors/tasks`, outreach board | 8 tasks, Phase 5 rules | R |
| Pathway KPIs (first time 78, regular 29, in NMC 38, passed out 11) and funnel by Month, Quarter, Year | `/assimilation` | `FUNNEL_METRICS_BY_PERIOD` | F |
| Branch comparison (visitors, conversion, avg days, follow up on time) | `/assimilation` | `BRANCH_COMPARISON` | F |
| Pathway board cards, stage progress | `/assimilation` | `INITIAL_ASSIM_PEOPLE`, `getStageProgressSummary` | R |

### 2.6 Groups and serving

| Metric | Screen | How it is worked out | Source |
|---|---|---|---|
| Members, Leaders, Avg attendance, Members in groups, Not in any group, Inactive groups, Group growth, Membership by type | `/groups/reports` | From the 25 groups and 20 people. "Group growth" is rebuilt backwards from `newThisQuarter` | R (growth estimated) |
| Homecells, Without a Homecell, Avg attendance, Zones | `/groups/homecells` | From group records | R |
| Group meeting trend | Group detail | `meetingTrend(g)` from meetings | R |
| Group totals (86 groups, 32 Homecells, 71% in a group) | Exported, not shown | `GROUP_TOTALS` | F |
| Duty roster status | Services | `INITIAL_DUTY_ROSTER` (Confirmed and similar) | R |

### 2.7 Services and events

| Metric | Screen | How it is worked out | Source |
|---|---|---|---|
| Registered of capacity, checked in, waitlist, amount collected, payments outstanding, by branch, by gender and age, by ticket, registrations over time, session attendance | `/services/events/:id` | Registration records (`paidOf`, `balanceOf`, `holdsPlace`) | R |
| Volunteers filled | Event dashboard | `VOLUNTEERS_FILLED` | F |
| Expected attendance per service type | Services | `EXPECTED` map (for example MGS 2,200) | T |

### 2.8 Finance

All finance figures are calculated from the ledger (`INITIAL_ENTRIES`, transfers, reports, reconciliations, pledges, budgets) through FinanceContext. This is the only module that already works the way the spec wants.

| Metric | Screen |
|---|---|
| Income this week and month, expenses this week, net, total income for all locations, income by category, method and location, income vs expenses | `/finance` |
| Late reports, returned, missing receipts, unsigned collection sheets, reversals waiting, remittances, transfers, accounts to reconcile | `/finance` |
| Weekly report figures, monthly consolidated report (transfers removed) | `/finance/reports/...`, `/finance/monthly` |
| Tithe summary, expenses by category and other library reports | `/finance/library` |
| Pledge progress, budget against actual | `/finance/pledges`, `/finance/budgets` |

### 2.9 Care

| Metric | Screen | Source |
|---|---|---|
| Open requests, pastoral cases, active care cases, testimonies | `/prayer` | R (4 requests, 4 cases) |
| Dashboard Care zone (19 new this week, 7 private) | `/` | F |

### 2.10 Reports page (`/reports`)

Thirteen report cards: Membership register, Worship attendance, Small group attendance, Absentees and trends, First-time visitors, Follow up completion, Assimilation pipeline, Branch income and expenditure, Pastoral summary counts, Reconciliation status, and others. Each card has fixed text and figures (`REPORT_LIBRARY` in the page). "Export" shows a message only and produces no file. None of these reads the module data.

## 3. Places where screens disagree

| # | Metric | Screen A | Screen B | Difference |
|---|---|---|---|---|
| 1 | Sunday attendance, 20 Dec | Dashboard trend: **2,065** | Attendance "Last Sunday": **1,965** | Every one of the 12 weeks differs. Dashboard: 1,790 … 2,065. Attendance: 1,812 … 1,965 |
| 2 | Meaning of 1,965 | Dashboard "Avg attendance" (sum of branch averages) | Attendance "Last Sunday" | The same number is used for two different measures |
| 3 | Small group attendance, 20 Dec | Dashboard 1,028 | Attendance 1,194 | |
| 4 | Monthly income, November | Dashboard **GHS 181,300** | Ledger **GHS 590,359** (all locations, transfers excluded) | Dashboard is about 31% of the ledger. Ahodwo: GHS 68,400 vs GHS 229,871 |
| 5 | Weekly report status, week 51 | Dashboard: Ahodwo Submitted, Branch 4 Overdue, Branch 2 Pending | Finance: Ahodwo Draft, Branch 4 Draft, Branch 2 Returned | Separate status lists |
| 6 | Finance on time | Dashboard target card: fixed 67% | Finance late-reports count from report records | |
| 7 | Members | 2,840 (dashboard, People total, Communication, attendance reports) | 20 person records behind every list, filter and profile | |
| 8 | Activity status names | Dashboard: Active, Irregular, Inactive, New (74/13/9/4%) | People: Active, At risk, Inactive, Exempt (Phase 5 rules) | Different categories. The spec uses Active, At risk, Inactive |
| 9 | Active members | Dashboard 74% fixed, or branch `activeRate` | People records with Phase 5 rules | |
| 10 | First time visitors by branch | Dashboard: Ahodwo 64, B2 31, B8 12 (total 215) | Assimilation: Ahodwo 74, B2 24, B8 10 (total 215) | Same total, different split. Assimilation "this month" is 78 |
| 11 | Pathway funnel | Dashboard Growth: 215 → 38, stalled 4 at the first stage | Dashboard Overview: same counts, stalled **18** at the first stage. Assimilation: 78 first time | Two funnels on one page with different stalled counts |
| 12 | Follow up on time by branch | Dashboard: Ahodwo 92, B2 74, B8 79 | Assimilation: Ahodwo 94, B2 84, B8 74 | Visitor records use a third method (Phase 5 rules) |
| 13 | Absentees | Attendance KPI **48** (constant) | Absentees page and Attendance reports: list filtered by Settings limits. Pastor view **5** (pastorData). Dashboard People zone **5** (another list) | Four sources |
| 14 | Check in rate | Attendance KPI 92% | Dashboard: 92% for all, **active rate + 15** for one branch | |
| 15 | Groups | `GROUP_TOTALS`: 86 groups, 32 Homecells, 71% in a group | Groups module: 25 groups (822 memberships). Dashboard Homecells: 28 cells | |
| 16 | Members without a Homecell | Dashboard data quality: 27 | `UNPLACED_MEMBERS` list, and "Not in any group" on Groups reports (from 20 people) | |
| 17 | Duplicates | Dashboard data quality: 14 | Duplicates page: from records | |
| 18 | Prayer requests | Dashboard: 19 new, 7 private | Prayer and Care: 4 requests | |
| 19 | Period totals | Dashboard: month × 0.25, 2.95 or 11.4 | Finance: real date ranges | A dashboard quarter is not a sum of real weeks |
| 20 | Demographic groups | Dashboard segments: Men, Women, Youth, Children (fixed shares) | Attendance: All, Men, Women, Youth, Children, Visitors. People age bands: Child, Teen, Youth, Young adult, Adult, Senior. Events: Under 13, 13 to 17, 18 to 24, 25 to 39, 40 to 59, 60+ | Four different breakdowns |

**Duplicate reference lists that will cause drift:**
- Branch lists: `BRANCH_PERFORMANCE`, `mockData.BRANCHES`, `servicesData.BRANCHES`, alongside `BRANCH_REGISTRY` (Settings).
- Income categories: both `mockData` and `financeData` have their own list.
- Localities: three separate lists (`peopleData`, `akwaabaData`, `groupsData`).

## 4. Data Part 3 needs that the app does not capture

| Needed for | Missing data | Today |
|---|---|---|
| All trends, cohorts and retention (Part 2, A2 to A4) | **18 months of history** | Finance and attendance cover 4 Oct to 23 Dec 2026. Dashboard series cover 6 to 12 points |
| Unique people, frequency, regulars, lapsed, Bible study and main service overlap (A3, Part 2.7–2.8) | **Individual attendance records** (person, session, date, method, time) for the whole church | Each of the 20 people has a short `attendanceHistory` array. Services store totals only (`present`) |
| Services recorded vs scheduled, gaps instead of zero (Part 2.5–2.6) | A **scheduled services list per branch and date**, with "recorded / not recorded" | `SERVICE_INSTANCES` has 6 items. There is no list of expected services |
| Headcount kept apart from individual counts (Part 2.7) | Headcount linked to a specific session, marked as headcount | `RECENT_HEADCOUNTS` (4) is not linked to sessions |
| Late arrivals | Check in time compared with service start | Only the live session has times |
| Net growth, retention (A2) | **Membership events with dates**: joined, transferred in or out, returned, left, relocated, deceased | Current status only. Transfers list (`INITIAL_TRANSFERS`) has no dates on joins or exits |
| Branch and status on a date (Part 2.9) | Dated status history and branch history | `branchHistory` uses month text ("Jan 2018"). `activityHistory` exists but is mostly empty |
| Age band by date | Date of birth for all members | Only the 20 records |
| Contacted within 72 hours, time to first contact (A4) | **First contact timestamp** per visitor | Visitor `contacts` arrays are empty. Follow up tasks have `openedAt` and attempts but no contact time |
| Second and third visit rate (A4, Part 2.11) | **Each visit date** per visitor | `visitsCount` and `firstVisitDate` only |
| Median days in stage, bottleneck (A4, Part 4.6) | **Date entered for each pathway stage** | Person `pathway` uses month text. Assimilation cards show the current stage only |
| Group attendance, groups with no meeting in 4 weeks (A5) | Meeting records for every group across 18 months | 25 groups, a few meetings each |
| Serving: confirmed, declined, missed, load (A5) | **Roster history** with outcome per duty | `INITIAL_DUTY_ROSTER` covers one service |
| Leadership vacancies | Required positions per group | Only filled leaders are recorded |
| Schedules approved on time (A6) | Due date and approval time per schedule | Plan approvals have a status only |
| Planned vs actual time by segment (A6, Phase 2) | Actual segment times | Not captured |
| Event cost per attendee, feedback score, visitors from events (A6) | Event expenses, feedback, link from registration to visitor record | Not captured |
| Income per attendance (A7) | Income linked to a service, and attendance for the same service | Entries have a `service` field. Attendance per service is not stored |
| Named givers, regular, new and lapsed givers, top-10% share (A7) | **Giver id on named income entries** | No entry has a person id (0 of 5,716). The tithe summary works from separate bulk tithe data |
| Months of cash cover | Recorded balances | `OPENING_BALANCE` and reconciliations exist, so this can be calculated for Oct to Dec |
| Care: time to first response, waiting over 7 days, load per pastor (A8) | Opened date, first response date and closed date on requests and cases | Display dates such as "21 Dec", with no times or response record |
| At-risk members who became active again | Dated activity status changes | See status history above |
| Users active weekly (A10) | Sign-in history per user | Only the current session (Phase 7 `gf_session`) |
| Special days on charts (Part 1) | **Special days calendar** (Easter, Koinonia, Camp, Christmas, Watch Night) with dates | Comments in the data and almanac events, but no structured list analytics can use |
| Targets (A1, A10) | Targets for Reach, Connect, Grow, Serve, Give, Care and the 7 PRD data-quality targets | Settings has only 4 targets: follow-up, check-in, reports on time, active members |
| Insight rules (Part 4.1) | Settings for the change threshold (10%) and the minimum number of people (20) | Not in Settings |
| Saved views, dismissed insights, decisions from meeting mode | Storage for these | None |
| PDF and Excel (R7) | A4 PDF with repeated headers, Excel workbook with sheets | Finance has CSV and print-to-HTML only (`exportUtils.ts`). No xlsx or pdf library is installed. `recharts` is available for charts |

## 5. Decisions needed before Phase 1

My recommendation comes first in each item.

1. **One generated data set behind everything.**
   - **Recommended:** a seeded, repeatable generator builds 18 months (Jul 2025 to Dec 2026) of record-level data for the 9 branches and HQ Central: people, membership events, services, individual check-ins and headcounts, visitors and visits, pathway stage dates, group meetings, rosters, care items and income with giver ids.
   - It includes the required stories: Easter and Christmas rises, the Branch 3 fall, missing Branch 6 records, a small branch with under 20 visitors, a late report, the Encounter bottleneck, a reversal and a transfer.
   - It is built in memory when the app starts, not saved in localStorage. Daily summary tables are built from it.
   - The 20 detailed people stay as the hand-written part of the population, so their profiles keep working.
2. **Finance history.**
   - **Recommended:** keep the current Oct to Dec ledger as it is, and generate earlier months in the same entry format, so finance screens and analytics read one ledger.
   - That adds about 25,000 to 30,000 entries. If finance screens slow down, they get summary tables first.
3. **Dashboard reads the analytics service.**
   - **Recommended:** in Phase 1 and 2, every dashboard number moves to the metric registry and the fixed series in `leadershipData`, `growthPeopleData` and `operationsData` are removed. This fixes conflicts 1 to 19.
   - The alternative is to leave the dashboard alone until Phase 9. Check 1 would fail until then.
4. **Activity status names.** **Recommended:** use Active, At risk, Inactive (+ Exempt) everywhere, as in People and the spec. Drop "Irregular" and "New" from the dashboard.
5. **One report library.**
   - **Recommended:** Analytics > Reports becomes the only library, and `/reports` points to it.
   - The Finance library, Attendance reports and Groups reports become entry points that open the same reports, filtered to their module.
6. **Navigation.** **Recommended:** Analytics replaces the current "Reports" menu item and uses the Settings layout (tabs in the hero, side sub menu). The module "Reports" tabs link into it.
7. **PDF and Excel.**
   - **Recommended:** add `jspdf` with `jspdf-autotable` (A4, repeated headers, page numbers) and `exceljs` (sheets, frozen headers, real types) in Phase 6.
   - The alternative is print-to-PDF from HTML and SpreadsheetML written by hand, with no new packages.
8. **New Settings.** **Recommended:** add the goal targets (Reach to Care), the 7 data-quality targets marked "Proposed", and the insight thresholds (10% and 20 people) to Settings > Targets in Phase 1.
9. **Server-side markers.** **Recommended:** the access and small-number checks live in one module. Each check is tagged `// SERVER:` so it can move to the API when that is built.
