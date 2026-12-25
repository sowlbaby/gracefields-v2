# Communication audit (Phase 0)

Date: 25 Dec 2026. Scope: every place the prototype sends a message, offers to send one, or shows message-like content. No code has changed.

**Real or mock.** Nothing is real today. No code calls Mnotify, an email service or a push service. Every "send" either writes a log line or audit entry, shows a toast, or opens a `wa.me` / `tel:` link on the user's own phone. Sends go through no shared service; each page sends its own way.

## 1. Inventory

| # | Where (file) | Trigger | Recipient | Channel | Wording | Real / mock |
|---|---|---|---|---|---|---|
| 1 | SMS page `/communication` (`pages/CommunicationPage.tsx`) | Secretary/leader composes and presses Send | Fixed audiences: All members 2,840, a branch, Absentees 146, First-time visitors 38, NMC 64 (counts hardcoded) | SMS (Mnotify) | Free text or 4 templates: Welcome visitor, Follow up reminder, Duty roster, Birthday greeting; `{{first_name}}` | Mock: adds a "Delivered" row to local history. It does check that Mnotify is connected and reads `comm.bulkApproval` and quiet hours |
| 2 | Group page, Message group (`components/groups/MessageGroupModal.tsx`) | Leader presses Message | All members, Leaders only, or Absent at last meeting | SMS or **WhatsApp broadcast** | Free text | Mock: toast only. Says "opted out are skipped" but checks nothing |
| 3 | People list row / card / profile (`PeopleTable`, `PersonCard`, `MemberProfilePage`, `PeoplePage`) | Send SMS action | One person, or selected people (bulk) | SMS | Free text | Mock: audit entry "Sent SMS" plus toast. Checks `canSendSms`, `consentSms`, not deceased |
| 4 | Same screens, plus Absentees, Leader view, Group members, Children (guardians), Visitors, Visitor profile, Follow up hub, Outreach task (mobile), Akwaaba (`toWhatsAppHref`, `tel:`) | WhatsApp or Call button | One person | WhatsApp link / phone call on the user's device | None (opens the chat) | Real link, nothing is sent by the system. Follow up hub and Visitors log a "WhatsApp / Reached" attempt when tapped |
| 5 | Order of service, Service page (`orderOfService.tsx`, `ServiceInstancePage`) | Share to WhatsApp | Whoever the user picks | `wa.me/?text=` | Full order of service text | Real link |
| 6 | Event registration page (`EventRegisterPage`) | Share | Whoever the user picks | `wa.me/?text=` | Event name and link | Real link |
| 7 | Event registrations (`EventRegContext`, `eventRegistrations.tsx`, `EventDashboardPage`) | Registration, waitlist, payment, waitlist promotion, cancel; Message registrants; Payments outstanding | Registrant(s) | SMS | Templates from the event wizard (`comms.confirmation/reminders/payment/waitlist`), e.g. "we received GHS 50 for Youth Camp. Receipt … Balance GHS 30" | Mock: event SMS log only |
| 8 | Event wizard (`EventWizardPage`) | Reminders 7 days / 1 day / morning of | Registrants | SMS | Event-set wording | Mock: setting only, nothing runs |
| 9 | Akwaaba / visitor capture (`AkwaabaMobileForm`, `AssimilationPage`, `PeopleContext`) | New visitor saved | The visitor | SMS | "Welcome SMS sent" (no wording stored) | Mock: label on the timeline only |
| 10 | Roster planner (`RosterPlannerPage`) | Publish roster | Everyone rostered, not declined | In app + SMS "where consented" | Confirm or decline duty | Mock: toast "N people notified" |
| 11 | Pledges (`PledgesPage`, `FinanceContext.remindPledgers`) | Send pledge reminders | Pledgers behind schedule | SMS | None stored | Mock: sets `lastReminder`, audit entry |
| 12 | Receipts (`ReceiptsPage`, `financeData.fillSms`) | Gift recorded | The giver | SMS | "Dear {first_name}, thank you for your {category} of GHS {amount} on {date}. Ref {ref}" | Mock: template plus preview only |
| 13 | Dashboard, Celebrations (`ThisWeekZone`) | "Send wish" on a birthday row | One person | SMS | None | Mock: toast "SMS wish sent" |
| 14 | Settings, Features: `communication.birthday` (`settings/features.ts`) | Automatic birthday and anniversary SMS (the existing Mnotify setup) | Members | SMS | Not stored here | Mock: switch only. The real job lives in Mnotify outside the app |
| 15 | Settings, Features: `communication.reminders` | Service, duty and event reminders | Not defined | SMS | None | Mock: switch only |
| 16 | Weekly finance reports (`ReportsInboxPage`, `WeeklyReportPage`) | Monday 08:00 and Tuesday 08:00; "prepared" | Branch treasurers; Church Treasurer | Not stated | Text on the page says reminders go out | Mock: text only, nothing runs |
| 17 | Absentees (`AbsenteesPage`, setting `attendance.notify`) | Absence threshold reached | Homecell leader / HOD / named role | Not stated | Shows "alert goes to …" | Mock: label only |
| 18 | Analytics report schedules and sharing (`analytics/savedStore.ts`, `BuilderPages.tsx`) | Schedule time or Send now | Chosen users; access checked at send time | Email, SMS, WhatsApp, in app | Report name plus link for SMS/WhatsApp. Email: findings and link | Mock: delivery log with Sent / No access / Failed / Stopped |
| 19 | Top bar bell (`TopBar.tsx`, `mockData.SAMPLE_NOTIFICATIONS`) | Static | Everyone | In app | 3 fixed items | Mock: same 3 for every role |
| 20 | Dashboard, Announcements card (`CareZone`, `operationsData.CHURCH_ANNOUNCEMENTS`) | Static | Everyone | In app | Christmas, Watch Night, New Year services | Mock: fixed list, no create, no expiry |
| 21 | Dashboard, SMS credit card (`CareZone`, `MESSAGES_SUMMARY`) | Static | Admins | In app | "420 credits, low" | Mock |
| 22 | Command palette (`CommandPalette`) | Search | User | Shortcuts | "Send SMS", "SMS credit", "Birthdays: Celebrations & SMS wishes" | Links only |
| 23 | Approvals centre (`leadershipData`) | Static | GO | In app | "Bulk SMS campaign (620 recipients) … above 500 threshold" | Mock |
| 24 | Login (`LoginPage`) | Sign in | The user | SMS code | "Enter the 6-digit code sent to your phone" | Mock: any 6 digits work |
| 25 | Users, invite (`settings/UsersPage`) | Send invite | New user | Not stated | Step "Send invite" | Mock |
| 26 | Mark deceased (`ProfileWorkflowModals`, `PeopleContext`) | Status set to Deceased | n/a | Stops SMS and WhatsApp | "automatically stops all SMS, WhatsApp, and call messages" | Real in data: consent flags set to false |
| 27 | Consent (`PersonProfileTabs`, `PersonRecord.consentSms / consentWhatsapp`) | Profile | n/a | SMS, WhatsApp only | "SMS: On / Opted out" | Data only. No email, push or purpose-level consent |
| 28 | Settings, Communication (`settings/registry.ts`) | n/a | n/a | n/a | `comm.lowCredit` 2000, `comm.bulkApproval` 500, `comm.quietStart` 21:00, `comm.quietEnd` 07:00; Mnotify integration key | Real settings; only #1 reads them |

There is no chat, no email sending outside report schedules (#18), no push, and no member-facing announcements screen. Group chats, duty chats and direct messages do not exist yet.

## 2. Duplicates and overlaps

- **Birthday greetings in three places:** the automatic Mnotify job (#14), the manual "Send wish" button (#13) and the Birthday greeting template (#1). A member can get two or three greetings. The new automatic birthday message must replace all three, and the old Mnotify job must be switched off.
- **SMS composed in five separate places:** #1, #2, #3, #7 and #11. Each has its own cost and segment maths, consent handling and quiet hours (only #1 has quiet hours), and none has dedupe. All of them should go through the one notification service.
- **Two "low SMS credit" thresholds:** the Dashboard card uses 500 (`MESSAGES_SUMMARY.lowThreshold`); Settings uses 2,000 (`comm.lowCredit`).
- **Reminder promises with no sender:** finance report reminders (#16), absentee alerts (#17), event reminders (#8), feature reminders (#15) and the welcome SMS (#9) are described in four different ways.
- **Report delivery** (#18) overlaps with Part 6 of the new spec, which replaces it. The existing schedules, the access check at send time and the delivery log carry over.

## 3. Private information and rule breaks

| Issue | Where | Why it matters |
|---|---|---|
| A group leader can SMS "All members (2,840)" or any branch | #1: the SMS page is open to the leader, assimilation, pastor and admin role groups with no audience limit | Breaks audience limits (Part 2.2); a Homecell leader must be limited to their group |
| WhatsApp broadcast from the system | #2 | The spec keeps only "Open in WhatsApp" links |
| "Opted out are skipped" is not checked | #2, #7, #10, #11 | Opted out people would still be messaged; no excluded count is shown |
| Bulk SMS ignores consent, deceased status and duplicate numbers | #1 (audience counts are fixed numbers) | Part 2.3 and 2.7 |
| A finance amount in the bell for every role | #19: "Branch 1 · GHS 18,450.00 verified" | A branch total shown to members and leaders who may not see finance |
| A gift amount in the receipt SMS | #12 | The person's own giving, so allowed, but it shows on the lock screen. Proposed: keep it (they asked for a receipt), with a per-person choice to receive "Receipt ready" instead |
| An event balance amount in SMS | #7 | Own payment only, so acceptable; same lock-screen note |
| Report schedules can send by SMS or WhatsApp | #18 | Part 6: reports go by email or in the app only; Restricted reports never leave the app |
| Children: WhatsApp to guardians is fine. No under-18 rules exist anywhere | #4 Children page | Needed before any chat (Part 3) |
| Quiet hours apply only to the SMS page, and only on the device's own clock | #1 | Must be checked on the server in Africa/Accra time, or the branch's own time zone |
| No prayer, pastoral or welfare content is sent anywhere today | Prayer and care pages | Good. Keep it this way: only neutral alerts are allowed |

## 4. What carries over and what gets replaced

- **Keep as they are:** every "Open in WhatsApp" and call link (#4, #5, #6), the stop on deceased members (#26), the event comms templates (#7, #8) and the report delivery log and access check (#18).
- **Move onto the notification service:** #1, #2 (SMS only), #3, #7, #9, #10, #11, #12, #16 and #17.
- **Remove:** WhatsApp broadcast (#2), the manual birthday wish (#13) and the hardcoded credit threshold (#21). The bell (#19) and announcements card (#20) are rebuilt on real data.
- **Consent model to extend:** each channel (SMS, email, WhatsApp, push) × each purpose (service news, events, giving, birthday), plus an "essential" type that only the system can set.

## 5. Decisions needed before Phase 1

1. **Navigation.** Communication becomes a top-level module with the six tabs in the spec. The existing sidebar item "SMS" at `/communication` would be renamed "Communication". Members see only Chat and Announcements. Agree?
2. **Receipt and event-payment SMS with amounts** (the person's own money). Keep them, or send "Your receipt is ready" by default?
3. **Report schedules.** Part 6 removes SMS and WhatsApp as report channels. Existing sample schedules that use them would switch to email or in app. Agree?
4. **Login codes.** These stay SMS only (or an authenticator app), never email, as the spec says. The invite (#25) would be sent by email with a sign-in link and no password. Agree?
5. **Mock data.** All new sample people and numbers are invented and tagged "Sample data". Phone numbers use a test range (`020 000 0xxx`). Agree?

## 6. Decisions (approved 25 Dec 2026)

1. **Navigation:** yes. "SMS" becomes "Communication", with the six tabs.
2. **Receipt and payment SMS:** my choice. By default the text says "Your receipt GFC-… is ready" and gives a link, with no amount, because phones are often shared and lock screens show the text. Members can turn on "Include the amount" in My preferences.
3. **Report channels:** all four stay (email, SMS, WhatsApp, in app). Confidentiality levels still apply. SMS and WhatsApp carry only the report name and a sign-in link, never figures. Restricted reports never leave the app on any channel.
4. **Login codes and invites:** both email and SMS. *This changes Part 2.4 of the spec, which says login codes go by SMS or authenticator app only.* Passwords are still never sent.
5. **Sample data:** yes. Invented people, test numbers, tagged "Sample data".
