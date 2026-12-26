PRAYER AND PASTORAL CARE: GRACEFIELDS CHAPEL CMS

GOAL
Replace the pastor's prayer booklet and scattered requests with one private, simple place to receive needs, care for people, and make sure nobody is forgotten.
Every request must have an owner, a next step and a date. Nobody sees more than they need.

==================================================
STEP 0: AUDIT FIRST, NO CODING YET
==================================================
List every place in the app that shows or creates prayer or care information today: dashboard, person profile, visitor form, services, notifications, search, exports, analytics. For each, say what it shows, which roles see it, and whether it breaks Part 2. Wait for my approval.

==================================================
PART 1: LAYOUT
==================================================
Follow the approved style: same shell, font and components, page #F4F6FA, colours #1B2A4E, #2B4373, #A6CE39. Every component is its own white card: 1px solid #DDE0E6, 16px radius, 24px padding, 24px gaps. No large section frames, accent strips or nested boxes.
Use the same navigation as Settings: tabs in the top bar, a side menu for the selected tab, and only the content area scrolls.

TABS AND SIDE MENUS
  My care: Today, My prayer requests, My cases, My visits
  Prayer: All requests, Unassigned, Special Tuesday, Prayer list, Answered
  Cases: Open cases, New case, Closed
  Visits: Calendar, Hospital, Home, Bereavement
  Welfare: Requests, Approvals, Paid
  Safeguarding: visible only to the safeguarding lead and deputy
  My journal: private to the signed in pastor
  Reports: counts only
Show only the tabs a user may open. Most ministers and deacons see only My care.

TONE
Calm and respectful. Short labels, very little text. No confetti, rankings, streaks or scores. Use plain words: "Needs a call", not "SLA breached". Use red only for urgent safety matters.
Never show build phases in the interface. Unbuilt items show "Soon".

PRIVACY IN THE DESIGN
  Every request and case has a clear badge: Prayer team, Pastors only, Private, Anonymous, or Restricted.
  Lists show name, type, owner and next step. Never show the story or notes in a list.
  A "Hide details" button blurs content when others are nearby.
  Lock the screen after 5 minutes without activity. Ask for the PIN or password to continue.

==================================================
PART 2: PRIVACY RULES (these override everything else)
==================================================
1. Access is given per request or case, not by title. Being a pastor, minister or deacon does not open every record.
2. PRAYER LEVELS
   Prayer team: branch prayer team and pastors. Can be read in prayer meetings, without name or details if the person asked for that.
   Pastors only: Resident Pastor and pastors assigned to it.
   Private: only the pastor it was sent to.
   Anonymous: the assigned pastor sees the content. Do not store name, phone, account, device or IP address with it, including in logs.
3. CASE NOTES: only the assigned carers and senior pastors named on that case.
4. Super Admin and developers can configure the module but cannot read content. The General Overseer needs a specific grant. Head of Administration, Church Secretary, Treasurers and group leaders have no access to content.
5. The person sending the request chooses the level. Staff may make it more private. Making it less private needs the person's recorded consent.
6. Without access, a user must not learn that a record exists. Do not show "Restricted case" on a person's profile, in search, counts, timelines or error messages.
7. Every view of a sensitive record is logged: who, when, device. Logs never contain the content.
8. Emergency access: a designated senior pastor may open a record in an urgent situation with a reason. It lasts 24 hours, is logged, and alerts the case owner and reviewer. It must never open a safeguarding record to someone named in it.
9. SMS, WhatsApp, push and email never contain the need, category or notes. Use "You have a new item in Gracefields CMS."
10. Do not send content to any outside AI, analytics or error tracking service.
11. Do not store content for offline use or in the browser cache. Never put names or content in page addresses.
12. No bulk export of notes. Exporting one case needs approval, a reason, a watermark and a log entry.
13. The privacy badge is never decoration. If a rule cannot be enforced yet, tell me.

==================================================
PART 3: DATA
==================================================
PRAYER REQUEST
  Person (or anonymous), category (Health, Family, Finance, Career, Spiritual, Other), request, privacy level, urgent (yes or no), wants contact (yes or no), preferred contact, source, service or event, assigned pastor, helpers, status, next follow up, consent record.
  Status: Open > Praying > Followed up > Answered > Closed. Allow Reopen.
CARE CASE
  Case number, person or household, type, privacy level, lead carer, support carers, urgency, status, next step and date, sessions and visits, actions, referrals, linked prayer request, closure summary, review date.
  Types: Counselling, Hospital visit, Bereavement, Marriage and family, Welfare, Financial assistance.
  Status: New > Assigned > Active > Waiting > Closed. Allow Reopen.
CASE NOTE
  Date, author, type (Fact, What the person said, Carer's view, Action agreed), text. Notes cannot be edited after 24 hours. Add a correction instead.
JOURNAL ENTRY
  Owner, person (optional), note, reminder. Belongs only to its owner.

==================================================
PART 4: SCREENS
==================================================

PC1. TODAY (first screen for every carer, phone first)
  Greeting and one line: "3 people need you today."
  Card "Needs you now": urgent and overdue items.
  Card "Today": visits, calls and sessions by time.
  Card "New to you": items to accept or pass on.
  Card "Coming up": next 7 days.
  Each row: photo or initials, name, type, next step, one button (Call, Visit, Accept, Log).
  Log a contact in 3 taps: what you did > how it went > next date.

PC2. TEAM OVERVIEW (Resident Pastor)
  KPI cards: open requests, waiting for an owner, no contact in 7 days, visits this week.
  Cards: Unassigned, Workload per carer, Overdue, Special Tuesday progress.
  Workload shows numbers only. Private items sent to another pastor are not counted in a way that reveals them.

PC3. PRAYER REQUESTS
  Filters: status, category, privacy, assigned to, age, source, branch.
  Views: list and board by status.
  Actions: assign, mark praying, log follow up, add to prayer list, turn into a case, answered, close.

PC4. NEW PRAYER REQUEST (under 60 seconds)
  Who (search, new person, or anonymous) > what (category and short text) > who may see it (4 clear cards with an icon and one line) > contact me (yes or no) > send.
  For anonymous, say: "We cannot follow up because we will not know who you are."
  For named, say: "Your name helps us follow up with you."
  Entry points: member portal, visitor registration, service page, pastor, ministry head.
  A ministry head can submit a request but cannot read it afterwards unless assigned.

PC5. REQUEST DETAIL
  Left: the request, privacy badge, activity.
  Right: owner, helpers, next step, consent, linked case.
  One main button that changes with status: Accept, Log contact, Mark answered, Close.

PC6. SPECIAL TUESDAY (last Tuesday of each month)
  Automatically collects special requests for the month, with the date and days left.
  Assign requests to pastors, balance the load, open Prayer mode, record completion.
  Unfinished requests move to the next session or to an owner. Never drop them.

PC7. PRAYER LIST AND PRAYER MODE
  Build a list for GEM, All Night Prayer or a service. Only Prayer team requests can be added. Default display is category and first name, or no name if requested.
  Prayer mode: full screen, one request at a time, large text, Next button.
  Printed lists carry an expiry date and the user's name.

PC8. PASTOR'S JOURNAL (replaces the booklet)
  Personal list, quick note, reminders, search, "Pray today" list.
  Nobody else can open it, including the Resident Pastor, General Overseer and Super Admin.
  Buttons to turn an entry into a request or case, choosing what text to copy.
  Clear line at the top: "Only you can see this. Safety concerns must be reported in Safeguarding."
  Moving old booklet records is the pastor's choice.

PC9. FLAG FOR CARE
  Button on a person's profile for pastors: choose Prayer, Visit, Counselling or Welfare, a short reason, urgency, privacy. Creates a private request or case. Homecell leaders can use "Tell a pastor", which sends a concern but gives no access to what follows.

PC10. CASE WORKSPACE
  Header: person, type, privacy badge, status, lead carer, next step.
  Tabs: Summary, Notes, Visits and sessions, Actions, Referrals, People with access, History.
  People with access: names, why, until when, Remove. The lead carer can invite another carer with a reason and end date.
  Note tips: write facts, keep it short, avoid guesses and labels, remember the person may ask to see it.
  Handover: choose the new carer, write a summary, new carer accepts, old access ends.

PC11. FORMS BY CASE TYPE (show only what is needed)
  Counselling: consent to keep notes and limits of confidentiality explained (required), session date, place, who was present, next session, number of sessions planned.
  Hospital visit: hospital, ward, visiting hours, permission to visit and to share, visit log, discharge date, home follow up. Do not record a diagnosis unless the person wants it recorded.
  Bereavement: who died, relationship, family contact, funeral and burial dates, visits, church support, reminders at 1 week, 1 month, 3 months and 1 year. If the person was a member, update the member record with confirmation and stop messages to them.
  Marriage and family: people involved, consent from each person, separate notes for each person. Never show one partner's notes to the other. If there is fear or violence, stop joint sessions and open Safeguarding.
  Welfare and financial assistance: see PC13.

PC12. VISITS
  Calendar and list. Plan a visit: person, place, time, carers, purpose. Suggest a second person for home visits and for visits to a child or vulnerable adult.
  Address appears only to the carers on that visit and only until it is completed.
  Safety check: "Arrived" and "Finished" buttons, with an alert to the lead if a visit is not finished.
  Log result: visited, not home, moved, needs follow up. Then set the next date.

PC13. WELFARE REQUESTS
  Form: need (food, medical, school, rent, funeral, transport, other), amount or items, reason, how urgent, documents, past support, consent.
  Steps: Request > Review > Approve > Pay or give > Confirm received > Follow up.
  Approver and limits come from Settings, by branch and HQ. Above the branch limit, it goes to HQ. The requester, the person receiving help and close relatives cannot approve it.
  Finance receives only: reference, amount, payee, payment method, branch or HQ ledger. It creates a "Welfare" expense. The Treasurer never sees the reason or case notes.
  If a payee's name could reveal a private need, show "Confidential payee" and let the approver release it only for payment.
  Show the welfare budget left. Never publish names of people helped.

PC14. SAFEGUARDING (separate and restricted)
  Use when: a child may be at risk, someone is being abused, someone may harm themselves or others, or there is a concern about a church worker.
  An "I am worried about someone's safety" button appears in every request, case and journal page.
  Form: what was seen or said (in the person's own words), when, who is at risk, immediate danger (yes or no), what has been done.
  If immediate danger is yes, show first: "Get help now" with contacts from Settings. The form comes second.
  It goes to the safeguarding lead at once. If the concern is about that lead, a pastor or the assigned carer, the reporter picks another recipient. The person named is blocked from the record and gets no notification.
  The lead records decisions, reports made to authorities, references and dates.
  The system must never promise total secrecy. Before sensitive conversations show: "I will keep this private unless someone is at risk of harm."
  Do not score risk automatically and do not give clinical advice. People decide.
  Emergency contacts are edited in Settings with a "Last checked" date. Do not hardcode phone numbers.

PC15. TESTIMONIES
  When a request is answered, ask: "Would you like to share this?" Default is No.
  Record consent: where it may be shared, with name or without, until when. Consent can be withdrawn. Withdrawing removes it from the app and alerts Media.
  Needs pastor approval before use.

PC16. MEMBER PORTAL
  Send a request, choose privacy, see own named requests and status, add an update, mark as answered, withdraw. Ask for a pastor to call or visit.
  Members never see pastoral notes in the app. Requests to see their record go to Administration, who pass it to the pastor for review.
  An "I need help now" link opens emergency contacts without signing in.

PC17. REPORTS (counts only)
  Requests by category and status, time to first contact, waiting items, visits, cases by type, special Tuesday completion, welfare total and budget, workload.
  Hide figures under 5 people. No names, quotes or notes. Safeguarding appears only in the safeguarding lead's own report.

==================================================
PART 5: FLOWS
==================================================
F1. Prayer: received > privacy check > goes to the named pastor or Resident Pastor > accept or assign > contact > next date > answered or closed.
F2. No response: unaccepted after 24 hours goes back to the Resident Pastor. Private requests remind the chosen pastor only. After 72 hours, ask the person if they would like another pastor.
F3. Request to case: pastor chooses "Needs ongoing care" > case type > what to carry over > consent > carer accepts.
F4. Hospital: flagged > permission > assign two visitors > visit > next visit > discharge > home follow up > close.
F5. Bereavement: reported > pastor calls the same day > visit > funeral support > welfare if needed > reminders for a year > close.
F6. Counselling: request > choose carer > explain limits > consent > sessions > review > refer or close.
F7. Welfare: request > review > approve > finance pays by reference > received > follow up > close.
F8. Absentee: Attendance flags > leader calls > "Tell a pastor" > pastor opens care. The attendance task shows only "Handled".
F9. Carer unavailable: set away dates > choose cover > owner approves access per case > access ends on return.
F10. Safety concern: report > lead alerted > act now if needed > report to authorities > record > support > review.
F11. Close: reason, short summary, person informed, next check in (optional). Closed records become read only and follow the retention rule.

==================================================
PART 6: CONNECTIONS
==================================================
People: "Flag for care" button. Profile shows a Care tab only to people with access to that exact record.
Visitors: a prayer request on the form creates a request here. Outreach sees only "Prayer request sent".
Attendance and Activity status: at risk members can be passed to a pastor. Care status never changes a member's activity score. An exemption for illness shows "Excused", not the reason.
Services: special prayer sessions and prayer lists link to the service.
Groups: leaders can send concerns only.
Finance: welfare payment by reference only, on the correct branch or HQ ledger.
Dashboard: personal counts only.
Analytics: Care page uses the same count rules.
Communication: neutral messages only. Pause birthday and celebration messages for a bereaved family until a date chosen by the carer.
Settings: categories, response times, special request day, welfare approvers and limits, welfare budget, safeguarding lead and deputy, emergency contacts, consent text, retention.
Branch features: a branch can use Prayer without Care cases. Safeguarding stays on in every branch.

==================================================
PART 7: ROLES
==================================================
General Overseer: counts for the whole church. Content only by grant.
Resident Pastor: branch prayer requests (except those private to another pastor), branch case overview, content of cases where named.
Pastor, Minister, Deacon: assigned items only, plus own journal.
Prayer team: Prayer team requests only.
Safeguarding lead and deputy: safeguarding records only.
Welfare approver: the welfare request, not counselling notes.
Treasurer: payment reference and amount only.
Church Secretary, HOD, Homecell leader: can submit, cannot read later.
Member: own named requests.

==================================================
PART 8: TECHNICAL
==================================================
1. One access function used everywhere: canViewCare(user, record). Deny by default. The server must enforce it when the API is built. Mark each place now.
2. Encrypt request text, notes and safeguarding records at field level. Keep keys outside the database.
3. Keep safeguarding and journal in separate tables with their own access rules.
4. Exclude all content from global search, logs, error reports, notifications and test data.
5. If a user without access opens a link, show the normal "Page not found".
6. Autosave drafts to the server only, encrypted, never to browser storage.
7. Accessibility: WCAG AA, keyboard use, 44px touch targets. Badges use text and icon, not colour alone.
8. States: loading, empty ("No one is waiting"), error, access ended, record closed.

MOCK DATA
Invented names and gentle, short examples only. Never use real church cases. Include: all 4 privacy levels, one anonymous request, one private to another pastor, a hospital visit, a bereavement with reminders, a welfare request above the branch limit, a carer on leave, one reassigned case, and one safeguarding record with no detail. Tag "Sample data".

==================================================
PART 9: DONE WHEN THESE PASS
==================================================
1. A minister sees only assigned items, even when typing another page address.
2. The Resident Pastor cannot see a request private to another pastor, including in totals or search.
3. An anonymous request has no name, phone, account, device or IP address anywhere.
4. A Treasurer pays a welfare request without seeing the reason.
5. A person cannot approve welfare for themselves or a relative.
6. Someone named in a safeguarding concern cannot see it or receive an alert about it.
7. Super Admin cannot open a journal or read a case note.
8. SMS and push messages contain no private information.
9. Removing a carer ends access immediately, including open tabs.
10. Every sensitive view is in the log, without the content.
11. A request can be sent in under 60 seconds and a visit logged in 3 taps on a 390px phone.
12. Automated tests cover rules 1 to 10.

==================================================
BUILD ORDER (stop after each phase and show me)
==================================================
Phase 0: Audit.
Phase 1: Access function, privacy levels, view log, layout, mock data.
Phase 2: New request, request list and detail, Today (PC1, PC3 to PC5).
Phase 3: Journal, Flag for care, Special Tuesday, Prayer list (PC6 to PC9).
Phase 4: Safeguarding, before any care case is built (PC14).
Phase 5: Case workspace, case forms, visits (PC10 to PC12).
Phase 6: Welfare with Finance connection (PC13).
Phase 7: Testimonies, portal, team overview, reports (PC2, PC15 to PC17).
Phase 8: Run all Part 9 checks and report pass or fail for each.

Start with Phase 0 only.
