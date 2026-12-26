MEMBER PORTAL (PWA): GRACEFIELDS CHAPEL CMS

GOAL
One simple phone app where a member can check in, see what is coming up, serve, give, ask for prayer, talk to their group and keep their record correct.
A person with a basic Android phone, little data and low confidence with technology must be able to use it without help.
This document brings together all member features from the earlier instructions. Where they differ, follow this one for member screens. The privacy rules in Prayer and pastoral care always win.

==================================================
STEP 0: AUDIT FIRST, NO CODING YET
==================================================
List every member facing screen, component and route that already exists. Mark each: keep, change, merge or remove. List any member feature built twice. Check whether the app has a manifest, service worker and offline page. Wait for my approval.

==================================================
PART 1: DESIGN
==================================================
Same brand and components as the rest of the system: page #F4F6FA, #1B2A4E, #2B4373, #A6CE39 (dark text on lemon green), our current font, Lucide icons, white cards with 1px solid #DDE0E6 and 16px radius. On phones use 16px padding, 16px between cards and 16px side margins.

RULES
1. One main action per screen. Labels of 1 to 3 words. No paragraphs.
2. Body text at least 16px. Buttons at least 48px high. Works from 360px wide and at 200% text size.
3. Check in, confirm a duty and send a prayer request must each take 3 taps or fewer after sign in.
4. Plain, warm words: "You are checked in", not "Attendance recorded".
5. No admin tables, charts with many lines, or dense filters.
6. Members never see build phases or "Soon". Hide what is not ready or is switched off for their branch.
7. No ranks, streaks, points or giving comparisons.

NAVIGATION
Phone: bottom bar with 5 items: Home | Services | Check in (centre, lemon green) | Chat | Me.
If chat is off for the branch, replace Chat with Updates.
Top of each main tab: page title, notification bell. Inner pages: back button and title.
Desktop: the same dark blue sidebar with these items, content centred, maximum 960px wide.
Only the content scrolls. Leave room for the phone's bottom safe area.

==================================================
PART 2: GETTING IN
==================================================

L1. WELCOME
  Church name and logo, "Continue with phone", "I am new here", "Need help?", "I need help now" (emergency contacts, no sign in needed).
  Links: privacy notice, service times.

L2. PHONE SIGN IN
  Phone number (Ghana default, +233, accept 024 000 0000) > 6 digit code by SMS > create a PIN > done.
  Code: expires in 5 minutes, one use, 5 wrong attempts, resend after 60 seconds, daily limit per phone and device.
  Let the phone fill the code in automatically. Allow paste. Use one input field, not six.
  SMS: "Your Gracefields code is 123456. Do not share it." The last line is the domain and code in the standard autofill format.
  Before the code is verified, always show the same message, so nobody can test whether a number belongs to a member.

L3. FIRST TIME CHECK
  A phone number alone is not proof of who someone is, because families share phones and numbers are reused.
  On first sign in, confirm one more detail: date of birth, membership number, or an invitation from the church office.
  After 3 failures, send a request to the Church Secretary. Never show which detail was wrong.

L4. SHARED PHONE
  If several adults use one number, ask "Who is signing in?" using first names only, and only after the code is verified.
  Each adult has their own PIN and first time check. One family member must never open another adult's giving, prayer or messages.

L5. NEW OR NOT FOUND
  Offer: "I am visiting" (short visitor form), "I am a member" (ask the office to link my record), "Try another number".
  Never create a second person record without the duplicate check.

L6. RETURNING
  6 digit PIN, or fingerprint or face through the phone's passkey if supported.
  Forgot PIN: new code plus the first time check.
  Keep members signed in for 30 days on a trusted phone. Ask for the PIN after 5 minutes away.
  Changing phone number: verify the new number, alert the old one, and wait 24 hours before giving and statements open.
  "My devices": see and sign out other phones.

L7. FIRST SETUP (skip allowed, under 1 minute)
  Privacy notice and consent > message choices > check my details > notifications.
  Do not pre tick optional consent.

L8. WHO CAN USE IT
  Member: everything below.
  Visitor: services, check in, events, prayer request, own class progress, contact.
  Ages 13 to 17: only with parent or guardian consent. No giving, no direct messages with adults, no private location.
  Under 13: no login. The parent or guardian manages them.
  Leaders and staff: same portal plus "Switch to work view" in Me. Work view needs their staff sign in and two factor step.

==================================================
PART 3: HOME
==================================================

H1. TODAY CARD (top, changes with the moment). Show only the most important one:
  1. Check in is open: service, time, "Check in"
  2. You are serving: role, time, "Confirm"
  3. You are checked in: "You are checked in. Welcome."
  4. Next service: day, time, place, "Add to calendar"
H2. FOR YOU: up to 3 items needing action, such as confirm duty, pay event balance, finish profile, class lesson tomorrow.
H3. SHORTCUTS (6 at most): Give, Prayer, Groups, Events, My attendance, My card.
H4. UPDATES: latest 3 announcements, then "See all".
H5. MY GROUPS: next meeting for each group.
H6. MY JOURNEY: shown only while in a class or pathway.
H7. On a birthday, one simple greeting. No giving figures on Home.
Pause celebration content when a pastor has set a pause. Do not explain why on screen.

==================================================
PART 4: CHECK IN
==================================================

K1. FLOW
  Tap Check in > the open service appears > confirm > success.
  Or scan the QR code at church. If the phone's own camera opens the link, sign in and return to the same check in.
  If Bible study and the main service are both available, show two separate choices. Each is its own check in.
K2. STATES (icon and text)
  Open, opens at 8:00 AM, closed, already checked in, QR expired ("Scan the new code"), too far from the venue, wrong branch, no service today, no internet.
  Every failed state gives a next step: "Ask an usher to check you in."
K3. LOCATION: ask only when that service requires it, explain why, use it once, and do not save the coordinates. If the person refuses, send them to an usher.
K4. NO INTERNET
  Save the check in with the scanned code and time. Show "Waiting to send", never "Checked in", until the server accepts it.
  Send it when the connection returns. If the server rejects it, explain and offer help. Prevent duplicates.
K5. CHILDREN: a parent or approved guardian picks children to check in, gets a pickup code, and shows it at collection. The code works once. Medical details stay hidden except from children's workers with access.
K6. MY CARD: name, photo, membership number and a QR code for the usher desk. The code changes regularly and contains no personal details. Keep the screen bright while it is open.
K7. HOW TO CHECK IN: 3 short picture steps or a video under 60 seconds. Never auto play video.

==================================================
PART 5: SERVICES, EVENTS AND SERVING
==================================================

E1. SERVICES: list by date. Filters: My branch, All, Online. Detail: time, place, map, sessions, Join online, add to calendar, share.
  Show the public programme only, not internal notes or approvals.
E2. EVENTS: cards with date, place, price, spaces left. Detail and registration:
  Who is going (me, family, someone else) > questions > guardian consent if under 18 > review > payment choice > confirmation with QR code.
  States: opens soon, open, waitlist, full, awaiting approval, awaiting payment, confirmed, cancelled.
E3. MY REGISTRATIONS: QR, balance, room, team, programme, what to bring, change or cancel, refund status.
E4. MY DUTIES: role, date, arrival time, team, Confirm or Decline with an optional reason, request a swap, days I am away.
E5. After an event: short feedback, certificate when available.

==================================================
PART 6: ME
==================================================

M1. ME (menu page)
  Photo, name, membership number, branch.
  My record: Profile, Family, Groups, Journey, Attendance, Giving, Documents
  App: Notifications, Privacy, Security, Help, Sign out
  Leaders also see "Switch to work view".

M2. PROFILE
  The member can change directly: photo, WhatsApp, email, occupation, emergency contact, message choices.
  Needs approval: name, date of birth, marital status, baptism, branch.
  Phone number uses the secure flow in L6.
  Show each request as Sent, Approved or Not approved with a reason. The old value stays until approval.
  Show a short "Finish your profile" list, not a score.

M3. FAMILY
  See household members, relationship and basic contact only. Request to add or remove someone. The other adult must agree.
  Parents see their children's profile, classes, check in and pickup people.
  Never show another adult's attendance, giving, prayer or messages.

M4. GROUPS
  My groups: leader, day, place, next meeting, open chat.
  Find a group: by type and area, "Request to join", status Pending, Approved or Not approved. Request to leave or move.
  If the branch allows one Homecell only, explain that a new one replaces the current one.

M5. JOURNEY
  Friendly step line: New Members Class, Encounter, Passing out, Department, Threshingfield.
  Current class: lessons done (4 of 7), next lesson, make up lesson, teacher contact.
  Never show "Stalled", staff notes or reasons for delays.

M6. ATTENDANCE
  Month view and list by service, with Bible study and main service separate. Simple summary: "9 of the last 12 Sundays."
  "This looks wrong" sends a correction request.
  Never show Active, At risk or Inactive, absentee flags or follow up tasks.

M7. GIVING (ask for the PIN each time)
  Own giving only. Amounts hidden until "Show" is tapped.
  Year total, list by date, category and method, pledges with paid and balance.
  Statement by year as PDF with church header, period and reference. "Ask about a record" goes to the Treasurer.
  Joint giving is shown only if both people agreed.
  Hide from ages 13 to 17.

M8. GIVE (hidden until online giving is approved and live)
  Amount > category > MoMo network or card > review with any fee > approve on the payment provider's page > receipt.
  The app never asks for a MoMo PIN and never stores card details.
  States: waiting, successful, failed, cancelled, still checking. Trust only the provider's confirmation to the server. A second tap must not charge twice.
  Until then, show the church's approved ways to give, set by Treasury in Settings.

M9. DOCUMENTS: my statements, certificates, transfer letter, consent forms. Open after the PIN. Links expire.

==================================================
PART 7: PRAYER AND CARE
==================================================

P1. ASK FOR PRAYER
  What (type and short text) > who may see it: Prayer team, Pastors only, one pastor, or Anonymous > "Would you like a call?" > Send.
  For anonymous, say: "We cannot reply because we will not know who you are."
  Send anonymous requests through a separate route that does not attach the account, phone, device or IP address. They do not appear in "My requests".
P2. MY REQUESTS: named requests, status, add an update, mark as answered, withdraw. Offer to share a testimony, with No as the default.
P3. ASK FOR A VISIT OR CALL: for me or someone else, preferred time.
P4. ASK FOR SUPPORT (welfare): need, short reason, document, status. Only the approved welfare team sees it.
P5. "I NEED HELP NOW" is visible on every page in this section. Contacts come from Settings.
Members never see pastoral notes or whether a care case exists.

==================================================
PART 8: UPDATES, CHAT AND NOTIFICATIONS
==================================================

C1. UPDATES: church, branch and group announcements. Pinned first. Confirm reading when asked.
C2. CHAT: member's groups, leaders and allowed direct messages. Send text, photo, document and voice note. Mute, report, block. Follow every rule in the Communication instructions, including the under 18 rules.
C3. NOTIFICATIONS: Needs action and Updates. Each opens the exact page. If the user must sign in first, return them there afterwards.
C4. CHOICES: topics by channel (push, SMS, email), quiet hours, WhatsApp consent.
Lock screen text never shows prayer, care, giving or chat content.

==================================================
PART 9: HELP, PRIVACY AND SECURITY
==================================================
Help: search, short guides with pictures, videos under 90 seconds with captions and size shown, contact my branch, report a problem.
Privacy: consent history, change choices, ask for a copy of my data, ask for a correction, ask to close my account. Explain in one line what the church must keep.
Security: change PIN, phone number, devices, recent sign ins, "I lost my phone" to sign out everywhere.
Language: English first. Keep all wording in translation files so Twi can be added without code changes.

==================================================
PART 10: PWA
==================================================

INSTALL
  Offer after a useful moment, such as the first check in. Never on the first screen. If dismissed, wait 30 days. Always keep "Install app" in Me.
  Android: use the install prompt when the browser provides it.
  iPhone: show picture steps for Share > Add to Home Screen. Tell users to install before turning on notifications, and that they may need to sign in once more in the installed app.
  Manifest: name "Gracefields Chapel", short name "Gracefields", standalone display, brand colours, proper icons for Android and iPhone.

OFFLINE
  Available: app shell, next services, my card (last valid code), my duties, event QR, updates already opened.
  Waiting to send: check in, duty reply, chat text.
  Not available and not stored: giving, prayer, documents, family details, medical details.
  Show a small "Offline" bar and "Last updated 9:10 AM".

DATA AND SPEED
  First load under 4 seconds on 3G. Later pages under 2 seconds. Core pages under 300 KB. Check in reply under 1.5 seconds.
  Compress photos before upload. Load images only when needed. Use a low data mode without previews.
  Load admin code only in work view, never in the member bundle.

UPDATES
  Show "New version ready" and let the user refresh. Never reload during check in, payment or a form. Do not deploy on Sundays from 6 AM to 2 PM.

SIGN OUT clears stored data, waiting items after a warning, and push registration for that phone.

==================================================
PART 11: ACCESS AND TECHNICAL RULES
==================================================
1. The server takes the person from the signed in session, never from an ID in the address or request.
2. Allow access to own records, children under guardianship and own groups only. Check this on every request, file and live connection.
3. Send only fields the member may see. Do not send hidden staff fields and hide them on screen.
4. Reuse existing services for attendance, events, groups, finance, prayer and communication. Do not create member copies of the data.
5. Read features, rules and wording from Settings by branch.
6. Keep sign in tokens in secure, HttpOnly cookies, not browser storage. Protect forms against cross site requests.
7. After a branch transfer, change the branch, services and groups on the effective date. After a death is confirmed, close the account and stop all messages.
8. Never log codes, PINs, prayer text or giving figures.
9. Test with 1,500 check ins in 30 minutes. If the service slows down, keep check in working first and pause heavy features.
10. WCAG AA, screen reader labels, visible focus, no meaning by colour alone, reduced motion.
11. Every screen has loading, empty, error, offline and no access states.

==================================================
PART 12: CONNECTIONS
==================================================
Check in > Attendance, activity rules, visitor count
Profile change > People approval queue for the Church Secretary
Join request > group leader
Duty reply > roster and roster gaps
Event registration and payment > Events and Finance
Giving question > Treasurer
Prayer, visit, support > Prayer and care, with its privacy rules
Correction request > Attendance approver
Message choices > Communication consent
Transfer request > receiving branch approval

MOCK DATA
Members: one active in two groups, one new member at lesson 4 of 7, one visitor, two adults sharing a phone, a parent with two children, a 16 year old, one Homecell leader with work view, one member who has just changed branch. Include an open check in, a declined duty, an unpaid camp balance, a pending profile change and a saved offline check in. Use invented names and test numbers. Tag "Sample data".

==================================================
PART 13: DONE WHEN THESE PASS
==================================================
1. A new user signs in and checks in within 2 minutes. A returning user checks in with 3 taps.
2. Two adults sharing a phone cannot open each other's giving, prayer or messages.
3. Changing an ID in a request never returns another person's data.
4. Sign in gives the same response for known and unknown numbers.
5. An offline check in shows "Waiting to send" and is counted once after reconnecting.
6. Bible study and the main service are saved as separate check ins.
7. An anonymous request cannot be linked to the sender in the database, logs or notifications.
8. A member never sees activity status, staff notes, follow up tasks or care cases.
9. A 16 year old sees no giving and cannot message an adult directly.
10. Giving and prayer are not in browser storage or offline cache.
11. A feature turned off for a branch disappears for its members, and its address does not open.
12. Install, sign in, QR scan and notifications are tested on a basic Android phone and a real iPhone.
13. All pages work at 360px wide and 200% text size, with no sideways scrolling.
14. Automated tests cover checks 2 to 11.

==================================================
BUILD ORDER (stop after each phase and show me)
==================================================
Phase 0: Audit.
Phase 1: Shell, navigation, sign in, shared phones, session, manifest and offline page.
Phase 2: Home, Check in, My card, offline check in.
Phase 3: Services, duties, Updates, notifications, Help.
Phase 4: Profile, Family, Groups, Attendance, Privacy and Security.
Phase 5: Prayer and care requests, Journey, joining groups.
Phase 6: Giving history, statements, documents.
Phase 7: Event registration and children's check in.
Phase 8: Chat, once the Communication rules pass their checks.
Phase 9: Online giving and Twi, only after church approval.
Phase 10: Run all Part 13 checks and report pass or fail for each.

Start with Phase 0 only.
