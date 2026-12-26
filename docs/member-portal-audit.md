# Member portal (PWA): Phase 0 audit

Date: 26 December 2026. No code changed. Checked in the code and in the browser as the Member persona (Kofi Agyemang). "Part 13" refers to the checks in docs/member-portal-spec.md.

## Urgent: staff pages open to members

Typing an address opens staff pages for the Member persona. This is live now.

| Address | What a member sees | Breaks |
|---|---|---|
| `/attendance/absentees` | Absentee names, flags, follow up status, all branches | Part 13 check 8; Prayer and care rule 6 |
| `/pastor` | Consecutive absentees by name, "At risk" early warnings, follow ups | Part 13 check 8 |
| `/visitors` | Visitor list, follow ups, lead board | Part 11 rule 2 |
| `/attendance` | Staff dashboard: counts, absentees flagged, usher desk, roll call | Part 13 check 8 |
| `/groups` | Admin groups dashboard for every branch, New group, Import | Part 11 rule 2 |

Finance, Analytics and Settings already refuse the member ("not open to your role"). They should show the normal "Page not found" instead.

## Member facing screens and routes

| # | Screen or route | What it does today | Mark | Notes |
|---|---|---|---|---|
| 1 | Member portal `/mobile/member` (MemberHomePage) | One page with sections in `?tab=`: home, chat, news, prayer, me, attendance, giving, details, preferences | Change | Becomes the app shell: Home, Services, Check in, Chat, Me |
| 2 | Portal Home: check in card | "Self check in" button only flips the screen to "Checked in". Nothing reaches Attendance | Change | Duplicate of row 7. Replace with the real check in (K1 to K4) |
| 3 | Portal Home: shortcuts (attendance, giving, prayer, details) | Tiles into the sections | Change | H3 shortcuts: Give, Prayer, Groups, Events, My attendance, My card |
| 4 | Portal Attendance section | Recent services list | Change | M6: month view, Bible study separate, "9 of the last 12 Sundays", "This looks wrong" |
| 5 | Portal Giving (MyGivingCard) | Own giving, totals shown at once | Change | M7: PIN each time, amounts hidden until Show, statement PDF, hidden for ages 13 to 17 |
| 6 | Portal Details (edit contact) | Member edits phone, email and address directly | Change | M2: phone through the secure flow; name, date of birth and branch need approval |
| 7 | Self check in `/check-in/:serviceId` (SelfCheckInPage) | QR link, phone then code, tips, expired code, too far, offline states | Keep, merge | The best check in logic we have. Merge into the portal Check in tab |
| 8 | Portal Prayer (MemberPrayer) | Send, My requests, update, answered, withdraw, testimony, call or visit, see my record, I need help now | Keep, change | Add: "one pastor" choice, visit for someone else, preferred time, ask for support (P4) |
| 9 | Portal Chat, News, Preferences | Compact versions of the Communication pages | Keep | Reused, not copies. Chat stays until Phase 8 checks |
| 10 | Portal Me menu | List into sections, plus "More" opening the staff sidebar | Change | M1 menu; remove the staff sidebar link |
| 11 | Phone bottom bar for members (MobileBottomNav) | Home, Chat, News, Prayer, Me | Change | Home, Services, Check in (centre, green), Chat or Updates, Me |
| 12 | Portal desktop bottom bar (inside MemberHomePage) | Same five items on wide screens | Merge | Duplicate of row 11. Desktop gets the sidebar instead |
| 13 | Phone frame on desktop (MobilePreviewFrame) | Shows the portal inside a phone outline | Change | Spec: desktop sidebar, content centred, 960px wide |
| 14 | My duties `/services/my-duties` | Member's duties with confirm or decline, inside the staff shell | Merge | Into portal Services (E4). Keep the roster connection |
| 15 | Events list `/services/events` | Staff events list | Change | Member cards with date, place, price, spaces left (E2) |
| 16 | Event registration `/services/events/:id/register` | Who is going, form, review, pay; knows the member | Keep, change | Restyle inside the portal; add the E2 states and My registrations (E3) |
| 17 | Groups `/groups`, `/groups/join` | Staff pages; Join requests has "Find a group and ask to join" | Remove for members, merge | Find a group and requests move into portal Me > Groups (M4) |
| 18 | Communication `/communication/*` | Staff shell with member chat, announcements and preferences | Merge | Duplicate of row 9. Members are sent to the portal versions |
| 19 | People `/people`, `/people/:id` | Member sees their own record in the staff People screens | Remove for members | Portal Profile and Family replace it |
| 20 | Care `/care` | Already sends members to portal Prayer | Keep | |
| 21 | I need help now `/help-now` | Emergency contacts from Settings, no sign in | Keep | Add to the new Welcome screen (L1) |
| 22 | Sign in `/login` | Staff sign in: phone or email, password, two factor | Keep for staff | Members get a new Welcome and phone code sign in (L1, L2) |
| 23 | Install guidance (in PreferencesPages) | Android prompt and iPhone steps | Change | Offer after the first check in; always in Me as "Install app" |
| 24 | Staff sidebar for the Member persona | Home, Prayer, Services, Groups, Communication | Change | Replace with the member items only |

## Member features built twice

1. **Check in**: the portal Home button (not saved anywhere) and the QR self check in page.
2. **Chat, announcements and preferences**: in the portal and in the staff Communication shell.
3. **Bottom bar**: the app's member bar on phones and a second bar inside the portal on desktop.
4. **Duties and events**: staff Services pages, opened by members as well as staff.

## Manifest, service worker and offline page

| Item | Today | Needed |
|---|---|---|
| Manifest | Yes. Name "Gracefields Chapel", short name "Gracefields", standalone, theme #1B2A4E, icons 192, 512, maskable and Apple | Shortcuts point to staff Communication pages; point them to the portal |
| Service worker | Yes. Caches the app shell and built files; push shows the neutral line for private items | Updates install at once with no "New version ready" prompt; needs one |
| Offline page | No. Falls back to the cached home page | An offline page, the "Offline" bar and "Last updated" |
| Offline check in | The self check in page shows an offline state, but nothing is queued | Queue with "Waiting to send", counted once (K4) |
| Browser storage | Self check in keeps only a "tips seen" flag. Giving and prayer are not stored | Keep it that way (Part 13 check 10) |

## Not built yet

Phone code sign in, first time check, shared phone "Who is signing in?", PIN and passkey, 30 day session, My devices, first setup, age rules for 13 to 17, visitor access, My card with a changing QR, children's check in with pickup codes, services list (E1), Help, Privacy, Security, Family, Journey, Documents, statements, translation files for Twi, low data mode.

## Sample data needed

Today there is one Member persona. Its People record (p-5) says Branch 2, while its account says Ahodwo (Main). The portal header shows Branch 2, but prayer requests use Ahodwo.

The spec asks for: a member in two groups, a new member at lesson 4 of 7, a visitor, two adults sharing a phone, a parent with two children, a 16 year old, a Homecell leader with work view, and a member who has just changed branch.

## What I cannot do in this prototype (rule 13)

1. **Real SMS codes, passkeys, HttpOnly cookies and server checks.** There is no server, so codes and PINs are samples checked in the browser.
2. **Load test** of 1,500 check ins in 30 minutes. This needs the server.
3. **Real phones (Part 13 check 12).** Install, sign in, QR scan and notifications on a basic Android phone and a real iPhone must be tried by someone on those phones. I can test in Chrome at phone sizes.
4. **Speed on 3G.** I can measure bundle size and simulate a slow network, but not a real 3G phone.

## Decisions I need from you

1. **Close the leak now.** Block members from `/attendance`, `/pastor`, `/visitors`, `/groups` and `/people` with "Page not found", before Phase 1. Recommend yes, as a small fix pushed on its own.
2. **One branch for Kofi.** Use Ahodwo (Main) everywhere. Recommend yes.
3. **Desktop layout.** Drop the phone frame and use the sidebar with content up to 960px, as the spec says. Recommend yes.
4. **One place for members.** Send members from the staff Services, Groups and Communication pages into the portal versions. Recommend yes.
5. **Sample people.** Pick them on the new sign in screen with test phone numbers (for example a shared phone showing two adults), instead of adding nine personas to the role switcher. Recommend yes.
