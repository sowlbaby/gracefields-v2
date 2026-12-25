ANALYTICS AND REPORTS: GRACEFIELDS CHAPEL CMS

GOAL
Help church leaders decide what to do next. Every page must answer four questions: What happened? Why? Who needs attention? What should we do?
Analytics is for exploring and understanding. Reports are fixed documents to read, submit, print and file. Both must use the same calculations, so the same number never differs between them.

==================================================
STEP 0: AUDIT FIRST, NO CODING YET
==================================================
List every metric shown in the app today: name, screen, how it is calculated, data source, and any place where two screens calculate it differently. List data that Part 3 needs but we do not capture. Wait for my approval.

==================================================
PART 1: LAYOUT
==================================================
Follow the approved app style: same shell, components, font, colours, white cards with 1px solid #DDE0E6, 16px radius, 24px padding and gaps.
Use the Settings navigation pattern: categories as tabs in the top bar, a sub menu at the side for the selected category, and only the content area scrolls.
Tabs: Summary | People | Attendance | Visitors & pathway | Groups & serving | Services & events | Finance | Care | Branches | Reports

FILTER BAR under the page title, same on every page: period, branch, compare with (previous period, same period last year, target), service type, group, category, status, More filters, Save view. Filters stay when the user changes tabs and are kept in the page address.

EVERY ANALYTICS PAGE HAS THIS ORDER
1. Key message: one sentence in plain words.
2. Maximum 4 KPI cards: value, change, comparison, target.
3. One main chart, full width.
4. Two to four supporting charts that explain the main one.
5. "What this means" panel (Part 4).
6. "Who needs attention" list with action buttons.
7. Detail table at the bottom.
Maximum 6 charts per page.

CHART RULES
Line for change over time. Horizontal bars for comparing branches or categories. Stacked bars for parts over time. Funnel for the pathway. Grid with shading for cohorts. Donut only for 5 parts or fewer.
Bars start at zero. No 3D, no two different scales on one chart. Direct labels where possible. Never use colour alone to show meaning. Mark special days (Easter, Koinonia, Camp, Christmas, Watch Night) on time charts.
Each chart has: a title that states the finding, unit, period, tooltip, "View as table", "Download", and "How is this calculated?".
Clicking a number or bar opens the exact records behind it, if the user may see them.

==================================================
PART 2: TRUSTWORTHY NUMBERS
==================================================
1. One metric registry. Each metric has: key, name, plain definition, formula, unit, data source, good direction, minimum data needed, who may see it, target, release, owner. Dashboard, analytics, reports and exports all read from it.
2. Rates always show the count behind them: "62% (31 of 50)".
3. If there are fewer than 20 people in a rate, show counts and "Too few to compare".
4. Do not show aggregated sensitive figures (giving, care, children) for groups under 5 people. Also prevent working them out by subtracting totals or changing filters.
5. Missing is not zero. If attendance was not recorded, show "Not recorded" and leave a gap in the line.
6. Completeness label on every page: "Attendance recorded for 32 of 36 services". Below 80%, show a warning and do not draw conclusions.
7. Keep individual attendance and headcount separate. Total attendance may use both. Unique people, frequency and absentees may use individual records only. Never add both for the same session.
8. A person who attends Bible study and the main service is counted in each session but only once in unique people for that day.
9. Use the branch, group and status a person had on that date, not today's.
10. Compare like with like: same service type, equal number of weeks, first Sunday with first Sunday. Unfinished periods are marked "So far".
11. Judge cohorts only after enough time has passed. A visitor from last week cannot count as "did not return".
12. Money: reversals reduce the original amount, transfers between branches and HQ are excluded from church totals, and draft figures are marked "Not approved".
13. All dates use Africa/Accra. Show "Updated at" on every page.

==================================================
PART 3: METRICS AND PAGES
==================================================

A1. SUMMARY (leadership)
KPIs: average Sunday attendance, active members, visitors who returned, follow up on time. Net income appears only for permitted roles.
Main chart: attendance over 12 months with special days marked.
Scorecard: one row per goal (Reach, Connect, Grow, Serve, Give, Care) with result, target, direction and data completeness. No single overall "church health score".
Top 3 good news, top 3 concerns, decisions waiting for the user.

A2. PEOPLE
Metrics:
  Total members, by branch, gender, age band, marital status
  Net growth = joined + transferred in + returned, minus left, transferred out, relocated, deceased
  Activity status now, and movement between Active, At risk and Inactive
  First year retention = members admitted 12 months ago who are still Active, divided by all admitted that month (exclude relocated and deceased, and show them separately)
  Members not in any group
  Complete profiles, duplicates
Charts: growth bridge (start, gains, losses, end), status movement, retention grid by joining month, age and gender by branch.
Questions answered: Are we growing because people join or because fewer leave? When do new members drift away?

A3. ATTENDANCE
Metrics:
  Attendance per service, average, highest, lowest
  Unique people in the period
  Average visits per person = total individual attendances / unique people
  Attendance rate = present / expected, excluding excused
  Regular = attended at least 50% of services in 12 weeks
  First time, returning, lapsed (none in 8 weeks), returned after lapse
  Bible study only, main service only, both
  Consecutive absentees by weeks missed
  Services recorded / services scheduled
  Check in method mix, late arrivals
Charts: trend by service, frequency groups (every week, 2 to 3 times a month, monthly, less), service by branch grid, Bible study and main service overlap.
Explain a change by separating it into: number of different people, and how often each one comes.

A4. VISITORS AND PATHWAY
Metrics:
  First time visitors, by source and by who invited them
  Contacted within 72 hours = contacted in time / visitors whose 72 hours have passed
  Average time to first contact
  Second visit rate = returned within 6 weeks / visitors with 6 full weeks passed. Also third visit rate
  Regular visitor rate, class enrolment, class completion, passed out, joined a department, completed Threshingfield
  Median days in each stage, stalled people by stage and owner
  Follow up attempts and outcomes
Charts: funnel by visitor month (follow the same people through stages), time in stage, source by return rate, contact speed compared with return rate.
Label the last one "linked, not proven cause".

A5. GROUPS AND SERVING
Metrics: members in a group, group attendance, active groups, groups with no meeting in 4 weeks, Homecell coverage by locality, members per leader, people serving, new servers, duties filled, confirmed, declined and missed, people serving 4 or more times a month (possible overload), leadership vacancies.
Charts: group size against attendance rate, serving load, locality coverage.

A6. SERVICES AND EVENTS
Metrics: schedules approved on time, roster filled, planned against actual time by segment (Phase 2), event registered, paid, attended, no show, attendance by session, fees collected and outstanding, cost per attendee, visitors from the event who joined the pathway, feedback score.
Charts: registration curve, registration to attendance, session attendance, event compared with last edition.

A7. FINANCE (restricted)
Metrics:
  Income by category, method, branch, service
  Expenses by the 14 categories, net, change
  Income per attendance = service income / attendance at the same services
  Named givers, regular givers, new givers, lapsed givers (Treasury only, counts)
  Share of named giving from the top 10% of givers (Church Treasurer and General Overseer by grant)
  Months of cash cover = available cash / average monthly expenses (only if balances are recorded)
  Weekly reports on time, returned, missing receipts, reversals
  Remittance expected, sent, confirmed
  Reconciliation progress, pledges promised and paid (Phase 2), budget against actual (Phase 3)
Charts: income and expenses by month, category change, method mix, report timeliness by branch.
Never list or rank givers by amount. Never use giving to judge a person's commitment.

A8. CARE (counts only)
Metrics: open requests and cases by type, new and closed, median days to first response, waiting more than 7 days, load per pastor, absentees contacted, at risk members who became active again.
No names, notes or content. Anonymous requests appear in totals only. Links to records work only for people already allowed to see them.

A9. BRANCHES
Compare branches fairly: show size, trend against the branch's own past, rates, and data completeness. Group branches by size.
Views: comparison table, small line chart per branch on the same scale, and a branch page with strengths, concerns and suggested support.
Do not use "best" and "worst" league tables. Use "Needs support" and "Ideas to share".

A10. DATA QUALITY AND SYSTEM USE (Administration)
Metrics from the PRD: complete profiles (target 90%), duplicates (under 1%), services with attendance (95%), visitors contacted in 72 hours (90%), visitors with an owner (100%), finance reports on time (100%), assigned users active weekly (80%).
Each has a list of what to fix and who owns it. Mark all targets "Proposed" until the church approves them.

==================================================
PART 4: THE ANALYSIS ENGINE ("What this means")
==================================================
Build insights with clear rules in code. Do not send member data to an outside AI service.

Each insight card has:
  Finding: "Sunday attendance fell 9% in the last 4 weeks (1,965 to 1,788)."
  Where: "Branch 3 and Branch 6 account for 71% of the fall."
  Why, from the data: "Fewer different people came. Those who came attended as often as before."
  Confidence: High, Medium or Low, with the reason
  Suggested action: "Contact 42 people who attended in October but not in the last 4 weeks."
  Buttons: See people, Create follow up tasks, Assign, Dismiss with reason, Add to meeting
  Link: "How we worked this out"

ANALYSIS METHODS
1. Change: last 4 weeks against the previous 12, using comparable services. Flag only if the change is at least 10% AND at least 20 people. Make both editable in Settings.
2. Unusual result: outside the normal range of the last 12 comparable services. Check special days and missing records before flagging.
3. Contribution: how much each branch, service, age band or category added to a change. The parts must add up to the total.
4. Drivers: attendance = people x frequency. Named giving = givers x average gift. Growth = gains minus losses.
5. Cohorts: follow people who joined or visited in the same month.
6. Bottleneck: the pathway stage with the biggest loss or longest wait compared with its own past.
7. Early warning: falling attendance, missed group meetings, stopped serving. Show the reasons, never a hidden score. This is for care, not discipline. Giving is never used here.
8. Forecast (Phase 2): next 4 to 8 weeks as a range, only with 52 weeks of good data. Otherwise show "Not enough history".

HONESTY RULES
Separate fact, possible explanation and suggestion. Use "may" and "linked with". Never claim a cause the data cannot prove.
Say "No significant change" when nothing important happened.
Maximum 5 insights per page, ranked by people affected, urgency and confidence. Do not repeat a dismissed insight unless it gets worse.
Track results: when an action is taken, show what happened 4 weeks later.

==================================================
PART 5: REPORTS
==================================================

R1. REPORT LIBRARY
Sub menu: All, Favourites, Scheduled, Submitted, Recent, then People, Attendance, Visitors, Groups, Services, Finance, Care, Leadership, Data quality.
Each row: name, question it answers, owner, frequency, last run, Open button.

CORE CATALOGUE (from the PRD)
January MVP:
  1. Membership register by branch
  2. Membership growth and status (monthly)
  3. Worship attendance by service and branch (weekly)
  4. Small group and ministry attendance (weekly)
  5. Absentees, consecutive absentees and engagement trends (weekly)
  6. First time and returning visitors (weekly)
  7. Follow up completion and outcomes (weekly)
  8. Membership and assimilation progress (monthly)
  9. Branch income and expenditure (weekly and monthly)
Phase 2:
  10. Church wide consolidated performance (monthly)
  11. Service time adherence (weekly)
  12. Reconciliation status (monthly)
  13. Programme and event performance (per event)
  14. Pastoral follow up summary, counts only (monthly)

ADDITIONAL REPORTS
  People: birthdays and anniversaries, transfers, new members, members not in a group, exemptions, baptism status
  Attendance: Bible study by class and teacher, missing attendance records, corrections
  Visitors: source and invitation, class cohort results, stalled people
  Groups: inactive groups, leadership appointments and vacancies, serving and roster fulfilment
  Finance: tithe summary (Treasury only), expenses by category, missing receipts, reversals, remittances and transfers, late reports
  System: SMS use and delivery, users and access, sensitive record views, exports, data quality

R2. EVERY REPORT HAS
  Church header, title, branch, period, filters used, status (Draft or Final)
  Summary: 3 to 5 plain sentences created by the analysis engine
  Key figures with comparison and target
  Charts, then the full table with totals
  Findings, actions, owners and due dates
  Notes: definitions, missing data, exclusions
  Leader's comment box
  Footer: prepared by, date and time, version, page number, confidentiality level

R3. LEADERSHIP PACKS (one click)
  Monday branch summary for each Resident Pastor: Sunday result, absentees, visitors waiting, open tasks, finance report status. One page.
  Monthly branch report: people, attendance, visitors, groups, finance totals, care counts, actions.
  Monthly church report for the General Overseer: scorecard, branch comparison, insights, decisions needed. Ready in under 10 minutes.
  Quarterly review and Annual report: trends, cohorts, goals, plans.
  Sunday service review: attendance, visitors, time planned against actual, roster gaps.

R4. CREATE A REPORT (Phase 2)
Steps: choose topic > choose fields > filter > group and total > choose table or chart > preview > save.
Show only fields the user may see. Save as private or share with roles. A shared report re checks each viewer's access.

R5. SCHEDULE AND SHARE (Phase 2)
Choose report, branch, frequency, time and recipients. Each recipient gets only the data they may see. Send a secure link in the message, never personal or giving data in SMS or WhatsApp. Log failures and stop sending to people whose access ended.

R6. SUBMIT AND APPROVE
Weekly finance and monthly branch reports use the approval chains in Settings. Final reports are saved as a snapshot, so later corrections do not change them. A correction creates version 2 with a note of what changed.

R7. EXPORT
PDF: A4, church branding, repeated table headers, page numbers, readable in black and white.
Excel: Summary, Data and Definitions sheets, real numbers and dates, filters, frozen headers. Protect against formula injection from text fields.
Add the user's name and time to every export and log it. Large exports run in the background with a notification.

R8. MEETING MODE
Full screen, one topic per slide, large text, arrow keys. Hide all names and individual giving. Record decisions and turn them into tasks with an owner and date.

==================================================
PART 6: WHO SEES WHAT
==================================================
General Overseer, Head of Administration: whole church. Individual giving only by explicit grant.
Resident Pastor: own branch, finance totals only.
Church Treasurer: finance for all branches. Branch Treasurer: own branch finance only.
GEM oversight accountant: monthly consolidated finance, read only.
Church Secretary: own branch people, attendance, visitors and data quality.
Outreach, Sherfields, Protons & Assimilation: visitors and pathway in own branch.
HOD, Homecell leader: own group only.
Member: own attendance and giving in the portal, no analytics.
Apply access to totals, charts, tooltips, drill downs, search, exports, schedules and cached data. Hide pages a role cannot open. If a feature is off for a branch in Settings, leave it out and say "Not used by this branch", not zero.

==================================================
PART 7: CONNECTIONS
==================================================
Dashboard: its KPI cards open the matching analytics page with the same filters and the same value.
Settings: targets, activity rules, thresholds, features, roles and approval chains come from there. When a rule changes, mark the date on the trend.
Follow up: "Create tasks" opens the shared follow up engine and avoids duplicate open tasks.
Finance, Attendance, People, Groups, Services, Events, Care: each has a "View analytics" link.

==================================================
PART 8: TECHNICAL
==================================================
Calculate in one analytics service with typed functions, not inside components.
Enforce access and small number rules on the server when the API is built. Mark these places now.
Prepare daily summary tables for speed and rebuild affected days after a late entry or correction.
Pages show useful content within 2 seconds. Load each card separately, so one failure does not break the page.
States: loading, no data, not enough data, incomplete data, no access, error with retry.
Mobile: key message, KPIs, one chart, attention list. Tables become cards.
Accessibility: WCAG AA, keyboard use, text summary and table for every chart.

MOCK DATA
18 months for HQ Central and 9 branches, with matching totals across modules. Include: a seasonal rise at Easter and Christmas, a real fall in Branch 3, missing attendance in Branch 6, a small branch with under 20 visitors, a late finance report, a pathway bottleneck before Encounter, a reversed entry, and a transfer between branches. Tag "Sample data".

==================================================
PART 9: DONE WHEN THESE PASS
==================================================
1. The same metric, period and branch gives the same value on the dashboard, analytics page, report, PDF and Excel.
2. Branch totals plus HQ equal the church total after transfers are removed.
3. A missing service appears as a gap, not zero.
4. Someone in Bible study and the main service counts once in unique people.
5. Last week's visitors are not in the second visit rate.
6. A Resident Pastor cannot see individual giving anywhere, including exports and page addresses.
7. A figure for fewer than 5 people cannot be found by switching filters.
8. The Branch 3 fall is explained with parts that add up. Branch 6 shows a data warning instead.
9. A final report does not change after a later correction.
10. Formulas, permissions and insight rules have automated tests.

==================================================
BUILD ORDER (stop after each phase and show me)
==================================================
Phase 0: Audit.
Phase 1: Metric registry, analytics service, mock data, layout, filters.
Phase 2: Summary, Attendance, Visitors and pathway (A1, A3, A4).
Phase 3: Analysis engine (Part 4) on those three pages.
Phase 4: People, Groups, Services and events (A2, A5, A6).
Phase 5: Finance, Care, Branches, Data quality (A7 to A10).
Phase 6: Report library, the 9 MVP reports, PDF and Excel (R1, R2, R7).
Phase 7: Leadership packs, submission, meeting mode (R3, R6, R8).
Phase 8: Phase 2 reports, report builder, schedules, forecast.
Phase 9: Run all Part 9 checks and report pass or fail for each.

Start with Phase 0 only.
