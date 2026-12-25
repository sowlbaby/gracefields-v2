COMMUNICATION: GRACEFIELDS CHAPEL CMS

GOAL
One place to reach the right people through the right channel, talk inside the church's teams, and send reports by email. Members should get fewer, clearer messages. Leaders should always know what was sent, to whom, and whether it arrived.

==================================================
STEP 0: AUDIT FIRST, NO CODING YET
==================================================
List every place that sends or shows a message today: notifications, SMS, WhatsApp buttons, templates, report sharing, roster alerts, birthday messages, event messages. For each: trigger, recipient, channel, wording, and whether it is real or mock. Flag duplicates and anything that shows private information. Wait for my approval.

==================================================
PART 1: LAYOUT
==================================================
Follow the approved style: same shell, font and components, page #F4F6FA, colours #1B2A4E, #2B4373, #A6CE39 (dark text on lemon green). Every component is its own white card: 1px solid #DDE0E6, 16px radius, 24px padding, 24px gaps. No section frames, accent strips or nested boxes.
Use the same navigation as Settings: tabs in the top bar, a side menu for the selected tab, and only the content area scrolls.

TABS AND SIDE MENUS
  Chat: the conversation list takes the place of the side menu
  Announcements: Published, Scheduled, Drafts, Needs approval
  SMS and email: New message, Sent, Scheduled, Needs approval, Audiences
  Report delivery: Send a report, Schedules, Delivery log
  Automatic messages: Active, Paused, Templates
  History: All messages, Failed, Opt outs, Usage and cost
Members see only Chat and Announcements. Hide everything a user cannot open.
Unbuilt items show "Soon". Never show build phases.
Keep text short. One main button per screen.

==================================================
PART 2: SHARED RULES
==================================================
1. CHOOSE THE RIGHT CHANNEL
   Announcement: church or group news, no reply needed.
   Chat: conversation and team coordination.
   SMS: urgent or for people who do not use the app. It costs money.
   Email: documents, reports and longer messages.
   In app and push: tasks, approvals and reminders.
   WhatsApp: keep the existing "Open in WhatsApp" links. Do not copy WhatsApp chats into the system.
2. AUDIENCE LIMITS, enforced on the server
   General Overseer, Head of Administration: whole church.
   Church Secretary, Resident Pastor: own branch.
   HOD, Homecell leader, group leader: own group only.
   Church Treasurer: finance teams. Branch Treasurer: own branch finance team and HQ treasury.
   Outreach, Sherfields, Protons & Assimilation: people assigned to them in own branch.
   Event coordinator: registrants of that event.
   Member: groups they belong to and leaders who allow direct messages.
   A sender can only pick people they may already see.
3. CONSENT
   Keep a choice per person for each channel (SMS, email, WhatsApp, push) and each purpose (service news, events, giving, birthday).
   Opted out people are removed automatically. Show how many were removed.
   Login codes, safety alerts and messages about something the person requested are "essential" and always sent. Senders cannot mark ordinary news as essential.
4. NEVER SEND
   Prayer requests, pastoral, welfare or safeguarding details, or another person's giving, in any channel including chat. For these, send only "You have a new item in Gracefields CMS."
   Never send passwords. Login codes go only by SMS or authenticator app.
5. QUIET HOURS: 9:00 PM to 7:00 AM, Africa/Accra. Non urgent messages wait. International branches use their own time zone.
6. LIMITS: warn when a person would get more than 3 general messages in a week. Join repeated alerts into one summary.
7. SAFE SENDING: send each person their own message. Never show other recipients. If one phone number belongs to several people, send once.
   Stop all messages to deceased members. Respect a pause set by a pastor without saying why.
8. One notification service sends everything. Modules ask it to send. They never call Mnotify or email directly.

==================================================
PART 3: CHAT
==================================================

CHAT TYPES
  Church channel: whole church. Only approved senders post. Members can react, not reply.
  Branch channel: same rules, for one branch.
  Group chat: created for each Homecell, department, ministry or committee. Members join and leave automatically with the group.
  Leaders chat: a group's leaders only, or all Resident Pastors, all HODs in a branch, all Treasurers.
  Leader to team: a leader posts to their team. Setting: "Everyone can post" or "Only leaders can post".
  Duty chat: people rostered for one service. Closes 2 days after it.
  Event chat: event team or registrants. Closes 7 days after it.
  Direct message: two people, following the rules below.
  Custom group: created by a leader within their own audience limit, with at least 2 admins.

WHO CAN START A DIRECT MESSAGE
  Staff and leaders can message each other.
  A leader can message adults in their own group.
  A member can message their own leaders. Other members only if both share a group and accept.
  Everyone can turn off member messages, block a member, or report a message. Blocking does not stop duty or safety messages.

UNDER 18 (locked in every branch)
  No direct messages between an adult and anyone under 18, except linked parents or guardians.
  A youth chat needs at least 2 approved adult leaders. If it drops below 2, pause posting and alert the safeguarding lead.
  Ages 13 to 17 need parent or guardian consent. Children under 13 have no login. Message their parents.
  Youth chats close from 9:00 PM to 7:00 AM.
  Block unknown ages from youth chats and direct messages until the birth date is confirmed.

C1. CHAT SCREEN
  Desktop: conversation list 320px, messages in the centre, details panel opened by a button. Each area scrolls on its own.
  Mobile: list first, then full screen conversation with a back button.
  List: search, filters (All, Unread, Groups, Leaders, Direct), pinned chats first. Row: photo or icon, name, last message, time, unread count, muted icon.
  Header: name, type, member count, search, details.

C2. MESSAGES
  Text, photo, document, voice note, reply to a message, reactions, @mention, link preview, pinned message.
  States shown with icon and text: Sending, Sent, Delivered, Read, Failed with Retry.
  Groups show "Read by 12". Names appear only to leaders for messages marked Important.
  Edit for 15 minutes, marked "Edited". Delete leaves "Message removed".
  @everyone is for leaders only, once a day per chat.
  Share cards: service, event, roster duty, report, announcement. A card opens only for people with access.
  Turn a message into: follow up task, event reminder, or "Tell a pastor". The last one sends the concern privately and leaves nothing in the chat.
  Files: PDF, Office and images up to 10 MB, checked for viruses, never a public link.

C3. CHAT DETAILS
  Purpose, members and roles, shared files, pinned items, mute (1 hour, 1 day, always), who can post, leave, report.
  People cannot leave an official group chat while they are in the group. They can mute it.
  When someone is removed from a group, access ends immediately.
  New members see messages from their joining date only.

C4. SAFETY AND MODERATION
  Chat admins can remove a message, pause a person, or make the chat read only.
  Reports go to the branch moderator. Anything about a child or harm goes to the safeguarding lead.
  Be honest about privacy. Show once: "Messages are private to this chat. If a message is reported, a moderator may review it."
  Do not claim end to end encryption unless we build it.
  A moderator sees only the reported message and the 10 before and after. Wider access needs a reason, a second approver and a log entry.
  Nobody, including Super Admin, can browse chats freely.
  If a message seems to include prayer, health or giving details, remind the sender before sending: "This looks private. Send it to a pastor instead?" Check this on the device with simple rules.

==================================================
PART 4: ANNOUNCEMENTS
==================================================
N1. LIST: cards with title, audience, date, author, pinned, read rate for the author.
N2. CREATE: title (60 characters), short message, optional image or document, audience, one button link (register, view service, give, open form), publish time, expiry date.
  Options: Pin, Important, Ask people to confirm they have read it.
  "Also send by": push, SMS, email. Show the cost before sending.
  Preview for phone and email.
N3. APPROVAL: whole church and branch announcements follow the approval chain in Settings.
N4. RESULT: reached, read, confirmed, not read. Button: "Remind those who have not read". Allow one reminder.
Show current announcements on the Dashboard and member portal. Remove them at expiry.
URGENT NOTICE: for cancelled services, venue changes or safety. Only approved roles can send it. It ignores quiet hours, uses push and SMS, needs a second confirmation, and is logged.

==================================================
PART 5: SMS AND EMAIL
==================================================
M1. NEW MESSAGE in 4 steps: Who > Message > Check > Send.
  WHO: branch, category, group, pathway stage, activity status, event, birthday, saved audience, or chosen people. Show the number of people, and how many are excluded with the reason (opted out, no phone, wrong number, duplicate).
  MESSAGE: channel, template or new, fields such as {first_name}, {branch}, {service}, {date}. Warn about empty fields and set a fallback.
  CHECK: phone or email preview with a real sample person, send a test to myself, cost, credit left, time.
  SEND: now or later. More than 500 recipients needs approval. Allow Undo for 30 seconds.
M2. SMS
  Use the church's Mnotify account and approved sender ID (maximum 11 characters).
  Show characters, SMS parts and total cost. Warn when a special character or emoji increases the number of parts.
  Block sending when credit is too low. Alert at the level set in Settings.
  Keep enough credit for login codes and urgent notices.
  Do not promise "Reply STOP" unless two way SMS is confirmed with Mnotify. Use a short opt out link, and let staff record opt outs.
M3. EMAIL
  Block editor: heading, text, image, button, divider, document. One church template with logo, address and contact.
  Works on phones and without images. Include a plain text version.
  From name: "Gracefields Chapel" or "Gracefields Chapel, Branch 3". Replies go to a monitored inbox chosen in Settings.
  General emails include a visible unsubscribe link and one click unsubscribe. Honour it at once.
M4. SAVED AUDIENCES update automatically. Show who is in the list now, before each send.
M5. RESULTS: sent, delivered, failed with reasons, opened (label "Estimate"), clicked, unsubscribed. Fix list for wrong numbers and emails, linked to the person's profile.

==================================================
PART 6: SENDING REPORTS BY EMAIL
==================================================
This replaces the share rules in the Analytics and reports instructions.

R1. SEND A REPORT
  Start from any report ("Send by email") or from this page.
  Choose report, branch, period, format (PDF, Excel, or both), recipients, short message, now or scheduled.
  Preview the exact email and document each recipient will get.
R2. HOW IT IS SENT depends on the report's level:
  Internal (service attendance totals, event summary): attach the document.
  Confidential (membership lists, contacts, branch finance totals): secure link by default. It opens after sign in and expires in 7 days. An authorised sender may attach the file for a named recipient if Settings allows it, with a password sent separately by SMS and a reason.
  Restricted (individual giving, prayer, pastoral, welfare reasons, safeguarding, children's records): never by email. The person opens it in the app.
  Show the level and the chosen method before sending.
R3. WHO MAY RECEIVE
  People with an account get only what their role and branch allow. If one report goes to 9 pastors, each gets their own branch version.
  Outside addresses need approval, a named purpose and an end date. Example: the GEM oversight accountant receives the monthly consolidated finance report.
  Warn when the address is not already in the system or looks misspelled.
R4. SCHEDULES (suggested, all editable)
  Monday 7:00 AM: branch summary to each Resident Pastor
  Monday: absentee list ready notice to group leaders (link only)
  Tuesday: list of late finance reports to Head of Administration and Church Treasurer
  Day 3 of each month: monthly branch report to Resident Pastors
  After approval: consolidated finance report to the GEM oversight accountant
  After each event: event summary to the coordinator and leadership
  Do not send if data is incomplete. Alert the owner: "Branch 6 attendance is missing. Send anyway or wait?"
  Finance reports go only after approval. Drafts are never emailed.
R5. EMAIL CONTENT
  Subject: "Branch 3 weekly summary, 21 to 27 Dec 2026". No figures or names in the subject.
  Body: greeting, 3 short findings, what needs action, one button "Open report", who to contact.
  File name: GFC_Branch3_WeeklySummary_2026-12-27_v1.pdf
  Document footer: prepared for, date, version, confidentiality level.
R6. AFTER SENDING
  Log: report, version, recipient, method, time, delivered, opened link, downloaded.
  Revoke a link at any time. State clearly that an attached file cannot be taken back.
  If a corrected version is issued, tell the same recipients.
  If a role ends, stop their schedules and cancel their links.
  Retry a failed email 3 times, then alert the sender.

==================================================
PART 7: AUTOMATIC MESSAGES
==================================================
Each one shows: trigger, audience, channel, wording, time, on or off, last run, Test.
  Welcome a first time visitor: immediately, SMS
  Follow up assigned or late: in app, push, SMS if not opened
  Birthday and wedding anniversary: 7:00 AM, SMS (replace the current Mnotify birthday setup and turn the old one off, so nobody gets two)
  Service, class and duty reminders: 48 hours before and that morning
  Event registration, payment and waitlist updates
  Approval waiting: immediately, then a daily summary
  Weekly finance report due: Monday, then Tuesday
  Absentee and at risk summary: Monday 7:00 AM, in app only
  We miss you: after a leader approves the list. Never automatic for bereaved or excused members.
FALLBACK: try in app and push first. Send SMS only for important items not opened within the time set. Never send the same message through every channel by default.
Changing a trigger or wording for the whole church needs approval and creates a new version.

==================================================
PART 8: NOTIFICATIONS AND PREFERENCES
==================================================
P1. NOTIFICATION CENTRE (bell): Needs action, Updates, Mentions. Mark all as read. Each item opens the exact record.
P2. MY PREFERENCES: a simple grid of topics by channel, quiet hours, daily summary, language. Locked items explain why.
P3. PUSH
  Ask for permission only after the user taps "Turn on notifications", with one line on the benefit.
  On iPhone, first guide the user to add the app to the Home Screen, because push does not work otherwise. If push is unavailable, use in app and SMS for important items.
  Lock screen text never shows private content.

==================================================
PART 9: CONNECTIONS
==================================================
People: consent, contact details, message history (only messages the viewer may see, never private chats). Buttons: Chat, SMS, Email, WhatsApp.
Groups: creates and updates group chats and leaders chats.
Visitors and pathway: welcome, follow up and class messages.
Services and events: rosters, duty chats, reminders, event chats, urgent changes.
Attendance: absentee summaries.
Finance: report deadlines, report delivery after approval, SMS and email cost as an expense.
Prayer and care: neutral alerts and message pauses only. "Tell a pastor" from chat.
Reports: Send by email.
Settings: Mnotify, email domain, sender names, reply inbox, quiet hours, limits, approval chains, templates, chat rules, retention, moderators.
Branch features: SMS, email, chat and member direct messages can be switched on per branch. Under 18 rules cannot be changed.

==================================================
PART 10: TECHNICAL
==================================================
1. Tables: conversations, conversation_members, messages, message_receipts, attachments, message_reports, announcements, audiences, templates, campaigns, deliveries, schedules, consents, opt_outs, notification_preferences, push_devices.
2. Send through a queue with retries and a unique key per recipient, so a retry never sends twice.
3. Keep Mnotify and the email service behind adapters so a provider can be replaced. Keys stay on the server.
4. Email: send from the church's own domain, never from a Gmail address. Set up SPF, DKIM and DMARC. Separate report emails from general news by subdomain. Handle bounces and complaints. Show domain health in Settings and block bulk email until it passes.
5. Chat: live connection with reconnect, messages in server order, no duplicates, older messages loaded as the user scrolls. Queue unsent text on the device and clear it at sign out.
6. Check permission on every message, file, search and live connection, not only when the page opens.
7. Rate limits on sending, uploads, login codes and direct messages. Clean all text and email content to prevent script injection.
8. Encrypt in transit and at rest. Never put message content in logs, analytics or error reports.
9. Retention from Settings. Keep reported messages until the review ends.
10. Use test mode with no real sending in development and staging.
11. WCAG AA, keyboard use, 44px touch targets, new messages announced politely to screen readers.
12. States: loading, no messages, offline, failed, no permission, chat closed.

MOCK DATA
HQ and 9 branches, church and branch channels, Choir, Ushers, Media and Homecell chats, a Resident Pastors chat, a youth chat with 2 leaders and one with only 1 (paused), a direct message request, a reported message, a failed SMS batch, low credit, a bounced email, one report per confidentiality level, a schedule stopped by missing data. Use invented people and test numbers. Tag "Sample data".

==================================================
PART 11: DONE WHEN THESE PASS
==================================================
1. A Homecell leader cannot message people outside the group, even by changing the request.
2. A person removed from a group loses the chat immediately, including on an open screen.
3. An adult cannot start a direct message with someone under 18. A youth chat with one leader is paused.
4. An opted out person gets no general message. The count shown matches the number sent.
5. A retry after a lost connection does not send twice.
6. A message to 501 people waits for approval.
7. One weekly report sent to 9 pastors gives each only their own branch.
8. Individual giving and pastoral information cannot be emailed by any role.
9. A secure report link stops working after expiry, removal of the role, or revocation.
10. A draft finance report cannot be sent.
11. Super Admin cannot open a chat they do not belong to.
12. No private content appears in push, SMS, email subjects or logs.
13. Changing the birthday setup does not send two greetings.
14. Automated tests cover all 13 checks above.

==================================================
BUILD ORDER (stop after each phase and show me)
==================================================
Phase 0: Audit.
Phase 1: Notification service, audience rules, consent, test mode, layout, notification centre.
Phase 2: SMS and templates with Mnotify, automatic messages.
Phase 3: Announcements and approvals.
Phase 4: Email setup, new email, report delivery and schedules.
Phase 5: Group, leaders and channel chat with under 18 rules and reporting.
Phase 6: Direct messages, duty and event chats, moderation.
Phase 7: History, cost, preferences, push.
Phase 8: Run all Part 11 checks and report pass or fail for each.

Start with Phase 0 only.
