# Phone screen audit (member portal + PWA redesign)

Date: 26 December 2026. One audit for both instructions: `docs/member-portal-spec.md` (features, flows, privacy, permissions, offline) and `docs/pwa-redesign-spec.md` (how phone screens look). Found by reading every route in `src/App.tsx`, the care and communication menus (`src/care/menu.ts`, `src/comms/menu.ts`), role checks, member portal sections (`?tab=`), QR links, notification links, modals and the existing mobile pages. Code at commit "Before PWA redesign" (1aad748).

## 1. Member portal progress

| Phase | Screen or item | Status |
|---|---|---|
| 0 | Audit and decisions | Finished |
| – | Staff page leak fix (pushed 48367a6) | Finished |
| 1 | Welcome, phone code sign in, first time check, shared phone "Who is signing in?", PIN, 5 minute lock, 30 day session, sign out, first setup, work view sign in | Finished |
| 1 | Member bottom bar, desktop sidebar, offline bar and page, update prompt, install offer, manifest, service worker, wording file | Finished |
| 1 | Fingerprint or face (passkey): Security > turn on, lock screen offers it above the PIN (28 Dec 2026) | Finished |
| 2 | Home, Check in (live attendance, Bible study separate, location), offline check in, My card | Finished |
| 3 | Services list and detail, My duties (confirm, decline, swap, days away), Updates, notifications (return after sign in), Help | Finished |
| 3 | Help videos under 90 seconds | Waiting for videos |
| 4 | Me, Profile, Family, Groups (join, leave, move), Attendance, Privacy, Security, Church Secretary request panel | Finished |
| 5 | Prayer and care: "one pastor" choice, visit for someone else, preferred time, ask for support (P1 to P5) | Finished (3f886e4) |
| 5 | Journey screen | Finished (3f886e4) |
| 5 | Joining groups | Finished (done in Phase 4) |
| 6 | Giving history, PIN each time and Show | Finished (ec218db) |
| 6 | Statements by year, Documents, "Ask about a record" | Finished (ec218db) |
| 6 | Ways to give (until online giving is live) | Finished (ec218db) |
| 7 | Events list and registration, My registrations, feedback and certificate | Finished (483cc99). Bookings matched on person records only (29 Dec 2026) |
| 7 | Children's check in and pickup codes in the member app | Finished (483cc99) |
| 8 | Chat in the portal, Phase 8 checks and under 18 rules | Finished (6f2cfda) |
| 9 | Giving ledger (replaces the simulated online Give, 29 Dec 2026): members log tithes, welfare dues and pledge payments as claims that finance confirms; My giving, Log a payment (split, offline draft) and My ledger. Branch payment accounts with second person approval are the official payment details. A real provider plugs into `postVerified` (src/ledger/rules.ts) once the server exists | Done: all 6 steps pushed (reconciliation of each account's statement against logged payments, with possible matches checked by a person and unlogged lines linked or left unidentified; statements for a year or dates, confirmed only, every download recorded; member giving reports that agree with the main finance figures, to Excel and PDF; giving messages in the app, phone notices with no amounts; Finance settings for what members can log, screenshots, flag days, reminders, texts and the statement signatory; payment details published only by a second person; welfare dues: member month grid with paying for past or future months; finance plan, dated rate changes, members by branch, private exemptions; finance: Payments to confirm, Member ledgers, logged tithes matched in Record income and Bulk tithe; every reversal approved by a second person; Pledge projects with statuses, totals from the ledger and pledges recorded in church; member Pledges: make, raise, ask to lower or cancel, reminders) |
| 9 | Twi (all wording is in the wording file) | Waiting for translations |
| 10 | Part 13 checks and full regression: 13 pass, check 12 needs real phones (`docs/member-portal-checks.md`, 29 Dec 2026) | Finished |
| – | Low data mode (Part 10): Me > Data use; follows Data Saver or 2G, or always on or off (28 Dec 2026) | Finished |

Status updated 29 December 2026: Phases 1 to 8 and 10 are pushed. What is left waits on the server (online giving going live), the church (Twi, help videos) or real phones (check 12).

## 2. Every phone screen

In PWA: **Yes** = full phone design. **Simple** = a cut down phone version of a staff page. **Desktop only** = on a phone it shows "Best on a computer" with a link to copy. Templates are from Part 5 of the redesign.

Problems seen on almost every existing phone screen (not repeated in each row): same white outlined boxes everywhere; navy gradient hero (`gf-hero-gradient`); labels of 10 to 12px; `#8A919A` text; no drawings or church character; staff phone pages sit inside the desktop shell with a top bar and no bottom bar.

### Members and visitors

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Welcome | /welcome | Anyone signed out | Start sign in, help now | Yes | Yes | T8 | Plain white list of buttons, no character |
| Sign in steps (phone, code, who, check, PIN, office, not found) | /welcome/sign-in | Members, visitors | Sign in | Yes | Yes | T5 | No progress dots; role picker sits on the screen |
| I am new here (visitor form) | /welcome/new | Visitors | Ask to join or visit | Yes | Yes | T5 | All fields on one page |
| First setup | /welcome/setup | New members | Consent, choices, details | Yes | Yes | T5 | Small checkboxes, not choice cards |
| PIN lock | overlay | Members | Unlock after 5 minutes | Yes | Yes | T9 | Plain form |
| I need help now | /help-now | Anyone | Emergency contacts | Yes | Yes | T9 | Desktop style page |
| Offline page | /offline.html | Anyone | Explain offline | Yes | Yes | T8 | Plain text page |
| Update banner, install offer | components | Members | Refresh, install | Yes | Yes | BottomSheet | Banner style, not the new sheet |
| Home | /mobile/member | Members, visitors | One thing to do now | Yes | Yes | T1 | Gradient banner; boxes all alike; no Coming up with date blocks; 3 news cards |
| Check in | /mobile/member?tab=checkin | Members, visitors | Check in in 3 taps | Yes | Yes | T6 | List of white cards, no big round button, no Scan QR |
| Check in success | (state on Check in) | Members | Confirm checked in | Yes | Yes | T8 | Small card, no tick animation |
| QR self check in (signed out) | /check-in/:serviceId | Anyone scanning | Check in without the app | Yes | Yes | T6 | Gradient, tiny labels |
| My card | /mobile/member?tab=card | Members | Show code at the desk | Yes | Yes | T8 (navy card) | White card, no field rows |
| Services | /mobile/member?tab=services | Members, visitors | See coming services | Yes | Yes | T2 | List by date, no day strip or date blocks |
| Service detail | /mobile/member?tab=service | Members, visitors | Time, place, join, calendar | Yes | Yes | T4 | No solid top, buttons stacked |
| My duties | /mobile/member?tab=duties | Members who serve | Confirm, decline, swap, days away | Yes | Yes | T2 | Long stacked cards |
| Events list | /services/events | Members | Find an event | Yes | Yes | T3 | Staff page shown to members |
| Event detail | not built for members | Members | Facts, spaces, Register | Yes | Yes | T4 | Missing |
| Event registration | /services/events/:id/register | Members | Register household, pay | Yes | Yes | T5 | Staff styled, 28 tiny labels |
| My registrations | not built | Members | QR, balance, cancel | Yes | Yes | T3 + T4 | Missing |
| Groups | /mobile/member?tab=groups | Members | My groups, find, join | Yes | Yes | T3, detail T4 | No group detail page; tabs in a box |
| Journey | not built (Home card) | Members in a class | Lessons done, next lesson | Yes | Yes | T4 with ProgressCard | Missing |
| Attendance | /mobile/member?tab=attendance | Members | Own record, correction | Yes | Yes | T2 | White cards per row |
| Giving | /mobile/member?tab=giving | Members (not teens) | Own giving after PIN | Sometimes | Yes | T9 | Totals show at once, no PIN each time |
| Give / Ways to give | hidden | Members | Give or see approved ways | Sometimes | Yes | T5 | Missing |
| Documents and statements | not built | Members | Statements, certificates | No | Yes | T9 | Missing |
| Prayer and care | /mobile/member?tab=prayer, /care for members | Members, visitors | Ask for prayer, my requests | Sometimes | Yes | T5, list T9 | Settings-row look; small radio buttons |
| Profile | /mobile/member?tab=profile | Members | Change details, ask approval | No | Yes | T4, forms T5 | Long page of boxes |
| Family | /mobile/member?tab=family | Members | Household, children | Sometimes | Yes | T3 | Plain rows, no photos |
| Chat | /mobile/member?tab=chat | Members | Group chats | Yes | Yes | T7 | Compact staff chat, not the T7 bubbles |
| Updates | /mobile/member?tab=news | Members | Church news | Yes | Yes | T3 | Same boxes as everything else |
| Notifications | bell panel | Everyone | Needs action, Updates | Yes | Yes | BottomSheet + T3 | Desktop dropdown |
| Notification choices | /mobile/member?tab=preferences | Members | Topics, channels, quiet hours | No | Yes | T3 | Compact staff page |
| Me | /mobile/member?tab=me | Members | Menu | Yes | Yes | T1 without hero | White header card |
| Privacy | /mobile/member?tab=privacy | Members | Consent, requests | No | Yes | T9 | Fine content, old look |
| Security | /mobile/member?tab=security | Members | PIN, phone, devices | No | Yes | T9 | Fine content, old look |
| Help | /mobile/member?tab=help | Members | Guides, contact | Sometimes | Yes | T3 | Old look |
| Install app | /mobile/member?tab=install | Members | Install steps | No | Yes | T4 | Old look |
| Sign out | sheet | Members | Sign out | No | Yes | BottomSheet | Old look |

### Akwaaba and ushers

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Akwaaba quick capture | /mobile/akwaaba | Akwaaba team | Register a visitor fast | Yes | Yes | T1 home + T5 | One long form, no home with tiles or live count |
| Register visitor (full) | /visitors/register | Akwaaba lead | Full visitor form | Yes | Simple (merged into T5 above) | T5 | 16 tiny labels, desktop form |
| Show visitor QR | /visitors/qr | Akwaaba | Visitors self register | Yes | Yes | T6 | Gradient |
| Paper form | /visitors/paper | Akwaaba lead | Print a form | No | Desktop only | – | Print page |
| Today's visitors | /visitors | Akwaaba, outreach | See and find visitors | Yes | Simple | T3 | Desktop table |
| Returning visitor | inside /visitors and /mobile/akwaaba search | Akwaaba | Mark a returning visitor | Yes | Yes | T3 | No dedicated flow |
| Usher desk | /attendance/usher | Ushers | Check people in, look up | Yes | Yes | T6 | Small text, no big result state |
| Headcount | /attendance/headcount | Ushers | Count the room | Yes | Yes | T6 | Small text |
| Service QR on screen | /attendance/qr/:id | Media on the projector | Show rotating QR | No (big screen) | Desktop only | – | Not a phone screen; keep |

### Outreach

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Outreach home / my follow ups | /mobile/outreach | Outreach members | Call, WhatsApp, log result | Yes | Yes | T1 + BottomSheet | Gradient, no "3 people to call today" hero |
| Follow up tasks | /visitors/tasks | Outreach | Task list | Yes | Simple (merged into home) | T3 | Desktop |
| Visitor detail | /visitors/:id | Outreach, Akwaaba lead | History, log contact | Yes | Simple | T4 | Desktop |
| Team board | /visitors/board | Outreach lead | Who is calling whom | Sometimes | Simple | T3 | Desktop board |
| Homecell hand off | /visitors/hand-off | Outreach lead | Pass to a Homecell | No | Simple | T3 | Desktop |

### Homecell leaders, HODs, teachers, assimilation, children

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Homecell roll call | /mobile/rollcall | Homecell leaders | Mark the meeting | Yes | Yes | T6 | Gradient, small buttons |
| My group (leader view) | /groups/leader | Leaders, HODs | Members, next meeting, absentees | Yes | Yes | T1 | 20 tiny labels, gradient |
| Group detail (members, absentees, roster) | /groups/:id | Leaders, HODs | Manage one group | Sometimes | Simple | T4 | Desktop tabs |
| Join requests (review) | /groups/join | Leaders | Approve or decline | Sometimes | Yes | T3 + T4 | Desktop cards |
| Groups dashboard, Homecells | /groups, /groups/homecells | Pastors, admins | Overview | No | Simple | T3 | Desktop |
| New group, Skills, Group reports, Import | /groups/new, /groups/skills, /groups/reports, /groups/import | Admins | Set up, report | No | Desktop only | – | – |
| Class roll call | /attendance/roll-call | Bible study and class teachers | Mark a class | Yes | Yes | T6 | 10 tiny labels |
| My class (teacher home) | not built | Teachers | Next lesson, lesson strip | Yes | Yes | T1 / T4 | Missing |
| Assimilation (cohorts, lessons, journeys, placement) | /assimilation | Sherfields, Protons, Assimilation | Cohorts and lesson attendance | Sometimes | Simple | T3, lessons T6, person T4 | Desktop only today |
| Children's check in and pickup | /attendance/children | Children's workers | Check children in and out | Yes | Yes | T6 | 19 tiny labels |
| Children list | /people/children | Children's lead | Find a child | Sometimes | Simple | T3 | Desktop |

### Event team, counters, treasurers

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Event desk (check in, registrations, payment status) | /services/events/:id | Event team | Check people in at the event | Yes | Simple (desk T6, list T3) | T6 | Desktop dashboard |
| Event wizard, form builder | /services/events/new, /:id/edit, /:id/form | Event lead | Set up | No | Desktop only | – | – |
| Collections | /finance/collections | Counters | Pick today's sheet | Yes | Yes | T3 | Desktop |
| Collection sheet and sign off | /finance/collections/:id | Counters | Count, two person sign off | Yes | Yes | T6 | Desktop table |
| Record income or expense | /finance/income, /finance/expenses | Branch Treasurer | Add one entry | Sometimes | Simple (entry form only) | T5 | Ledger is desktop |
| Weekly report submit | /finance/reports/:ledger/:week | Branch Treasurer | Check and submit | Sometimes | Simple | T4 | Desktop |
| Reports inbox | /finance/reports | Treasurers | See status | No | Simple | T3 | Desktop |
| Requisitions | /finance/requisitions | Requesters, approvers | Ask, approve | No | Simple (approve only) | T3 + T4 | Desktop |
| Finance home, bulk tithe, transfers, remittances, periods, reversals, pledges, reconcile, receipts, budgets, projects, monthly, library | /finance/... | Finance | Accounting | No | Desktop only | – | – |

### Pastors, ministers, deacons

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Pastor home | /pastor | Pastors | Who needs me today | Yes | Yes | T9 | Desktop dashboard with charts |
| My care: Today | /care/my-care/today | Pastors, ministers, deacons, prayer team | Today's people and next steps | Yes | Yes | T9 | Full screen desktop layout |
| Prayer requests | /care/prayer/... | Pastors, prayer team | Read, assign, pray | Yes | Yes | T3 inside T9 | Desktop |
| Prayer mode | /care (prayer mode) | Prayer team | Pray through a list | Yes | Yes | T6 inside T9 | Desktop |
| Cases | /care/cases/... | Pastors | Ongoing care | Sometimes | Simple | T3 + T4 (T9) | Desktop |
| Visits | /care/visits/... | Pastors | Plan and log visits | Yes | Yes | T2 | Desktop calendar |
| Welfare request and approval | /care/welfare/... | Carers, Resident Pastor, GO | Ask for and approve help | Sometimes | Yes | T5, approve T3 + T4 | Desktop |
| Safety concern | /care/safeguarding, /care/worried | Anyone worried, safeguarding lead | Report a concern | Yes | Yes | T5 (T9) | Desktop |
| Journal | /care/journal/... | Pastors, ministers | Private notes | Yes | Yes | T9 | Desktop |
| Testimonies, record requests | /care/testimonies, /care/records | Media, prayer team | Review | No | Simple | T3 | Desktop |
| Care reports | /care/reports | Pastors | Counts | No | Desktop only | – | – |

### Leadership and approvals

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Leadership home | / | Resident Pastor, Head of Admin, GO | 3 numbers, decisions | Sometimes | Yes | T1 | Desktop dashboard, small charts |
| Approvals centre | /services/approvals | Approvers | Approve or return | Sometimes | Yes | T3 + T4 | Desktop |
| Attendance corrections | /attendance/corrections | Church Secretary | Approve corrections | No | Simple | T3 + T4 | Desktop |
| Member app requests | panel on /people | Church Secretary | Approve profile, family, privacy | No | Simple | T3 + T4 | Desktop panel |
| Urgent notice | /communication/announcements (urgent) | Approved leaders | Send urgent notice | Sometimes | Yes | T5 | Desktop form |

### Other staff pages

| Screen | Route | Who uses it | Main task | Phone at church? | In PWA | Template | Current problems |
|---|---|---|---|---|---|---|---|
| Staff sign in | /login | Staff | Sign in with two factor | Yes | Yes | T5 | Desktop card |
| People list, person profile | /people, /people/:id | Staff | Look someone up | Sometimes | Simple | T3, T4 | Desktop |
| Person form, households, transfers, duplicates, import | /people/new, /people/households, /people/transfers, /people/duplicates, /people/import | Office | Records | No | Desktop only | – | – |
| Attendance home | /attendance | Attendance team | Overview | Sometimes | Simple | T1 | Desktop |
| Live service attendance | /attendance/services/:id | Attendance team, pastors | Live count | Yes | Simple | T6 | Desktop |
| Absentees | /attendance/absentees | Leaders, pastors | Follow up | Sometimes | Simple | T3 | Desktop |
| Attendance import and reports | /attendance/import, /attendance/reports | Office | Import, report | No | Desktop only | – | – |
| Services home, calendar, types, planning, roster planner, service page | /services, /services/calendar, /services/types, /services/planning, /services/roster, /services/s/:id | Planners | Plan services | No | Desktop only (service page: Simple, T4, for the MC on the day) | – | – |
| Staff My duties | /services/my-duties | Staff who serve | Same as member duties | Yes | Yes | T2 | Old page; members already use the portal version |
| Chat (staff) | /communication/chat | Staff | Chat | Yes | Yes | T7 | Desktop chat |
| Announcements (read), new announcement, SMS | /communication/announcements, /communication/messages | Staff | Read, write | Sometimes | Simple | T3, T5 | Desktop |
| Moderation | /communication/chat/moderation | Moderators | Review reports | Sometimes | Simple | T3 + T4 | Desktop |
| Automatic messages, report delivery, history | /communication/... | Admins | Set up | No | Desktop only | – | – |
| Analytics and reports | /analytics/... | Leaders | Reports | No | Desktop only | – | – |
| Settings (all pages) | /settings/... | Admins | Set up | No | Desktop only | – | – |

## 3. Questions for you

1. **Give tile on Home.** The redesign puts Give in "My church". Online giving is not approved yet, so the member spec says to show the church's approved ways to give. I suggest the tile opens a "Ways to give" page (MoMo number, bank, at church), set by Treasury in Settings. OK?
2. **Visitor Home tiles.** Visitors have no Groups, Attendance or Give. I suggest: Services, Events, Prayer, Help. OK?
3. **Switching to work view.** The redesign says switch from Me or the role name in the header and remember the last role. The member spec says work view needs the staff sign in with two factor. I suggest: two factor once per session, then switch freely between your roles, and the app remembers the last one. OK?
4. **Pages that don't fit a template.** I suggest: Welcome = T8, PIN lock = T9, My card = T8 (navy card on a navy screen), Me = T1 without a hero. OK?
5. **Simple versions before Step 6.** Until Step 6, staff pages marked Simple keep today's phone layout, and only Desktop only pages get "Best on a computer". OK?
6. **Member portal on a computer.** You chose a sidebar and 960px content for members on desktop. The redesign says not to change desktop screens. I suggest the member portal on a computer uses the new cards and colours, but keeps the sidebar and has no bottom bar. OK?
7. **Photos.** No church photos have been supplied. Until they are, event, news and group cards use the drawings, never stock photos. Can you send real photos (events, pastors, building) later?
8. **Drawings.** I will draw the 16 original drawings in SVG. If one looks weak when you review the set, I will replace it with a large icon, as the redesign allows.

## 4. What I cannot do in this prototype

1. Real SMS codes, passkeys, HttpOnly cookies and server checks. There is no server, so codes and PINs are samples checked in the browser.
2. A load test of 1,500 check ins in 30 minutes. This needs the server.
3. Real phones. Install, sign in, QR scanning and notifications must be tried on a basic Android phone and a real iPhone. I test in Chrome at phone sizes.
4. Speed on 3G. I can measure bundle size and simulate a slow network, not a real 3G phone.
