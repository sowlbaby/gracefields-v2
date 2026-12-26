# PWA redesign (verbatim from the user, 26 December 2026)

Order of work agreed with it (from the same message):

1. Step 1: screen audit (redesign Step 0) combined with the member portal audit, one document.
2. Step 2: tokens, field pattern, illustrations, shared components. Stop for approval.
3. Step 3: Member Home, Check in, Success, My card. Stop for approval.
4. Step 4: restyle the other finished phone screens. No logic, data or route changes.
5. Step 5: continue the member portal (Phase 5 on) in the new design.
6. Step 6: remaining work view screens: Akwaaba, Outreach, group leaders, teachers, desks, pastors, approvals.
7. Step 7: run the checks at the end of both instructions.

Rules: keep working logic; finish half built logic only if leaving it breaks the app; do not change desktop screens; commit after every step. The member portal spec still controls features, flows, privacy, permissions and offline rules. This document controls how phone screens look and are laid out. Other conflicts: ask.

---

PWA REDESIGN: GRACEFIELDS CHAPEL CMS

GOAL
Redesign every phone screen so the app feels premium, warm and made for Gracefields Chapel. Solid colours, strong shapes, custom illustrations, very little text.
Change the look and layout only. Keep data, permissions, routes and logic working.
For phone screens, this document replaces the visual rules in earlier instructions. Feature and privacy rules stay as they are.

ATTACHED IMAGES
  A. Blue dashboard: solid colour header, white sheet with large rounded top corners, 2 column tile grid.
  B. School app: photo and name in the header, colourful feature tiles, date blocks, day selector, coloured timeline, solid bottom bar with a clear active item.
  C. Course app: one bold hero card with artwork cropped at the edge, progress card, coloured cards, detail page with a large solid header and one big button fixed at the bottom.
  D. Current Gracefields screen: what must be replaced.
Learn from the layout, scale and confidence of A, B and C. Do not copy their artwork, colours, logos, names or text.

==================================================
STEP 0: FIND EVERY PHONE SCREEN, NO CODING YET
==================================================
Search the whole codebase: routes, role checks, menus, modals, forms, QR links, notification links and existing mobile layouts. Do not rely only on the list below. Give me this table:
Screen | Route | Who uses it | Main task | Used on a phone at church? | In PWA: Yes, Simple version, Desktop only | Template (Part 5) | Current problems

EXPECT TO FIND
Members and visitors: sign in, Home, check in, my card, services, events, registration, duties, groups, journey, attendance, giving, prayer, profile, family, chat, updates, help
Akwaaba: register a visitor, returning visitor, show QR, today's visitors, usher desk
Outreach: my follow ups, visitor detail, log a contact, team board for the lead
Homecell leaders and HODs: my group, roll call, members, absentees, roster, join requests
Bible study teachers: my class, roll call
Sherfields, Protons & Assimilation: cohorts, lesson attendance, person's journey, department placement
Children's workers: check in, pickup code
Event team: check in desk, registrations, payment status
Counters and Branch Treasurers: collection sheet, sign off, record income or expense, submit weekly report
Pastors, ministers, deacons: today, visits, prayer requests, cases, journal, safety concern
Resident Pastor, Head of Administration, General Overseer: summary, approvals, urgent notice
DESKTOP ONLY: settings, roles, approval builder, large ledgers, reconciliation, imports, report builder, merging records. On a phone, show "Best on a computer" with a link to copy.
Anything you are unsure of, list as a question. Wait for my approval.

==================================================
PART 1: WHAT IS WRONG NOW (fix all of it)
==================================================
1. Every block is the same white outlined box, so nothing stands out.
2. The banner uses a gradient and says almost nothing.
3. Large empty areas, tiny labels, no person, no place, no church character.
4. "Send prayer request" and "My details" look like settings rows, not invitations.
5. The giving total is visible on Home. Remove it. Giving opens only after the PIN.
6. The round button covers the Announcements card.
7. It could belong to any app.

==================================================
PART 2: THE GRACEFIELDS LOOK
==================================================

IDEA: "FIELDS OF GRACE"
The church name gives us our own shape: curved field rows. Draw it as 3 to 5 wide, smooth bands sweeping across a corner, like planted fields seen from a hill.
  On #1B2A4E: bands in #2B4373, with one thin band in #A6CE39.
  On #A6CE39: bands in #B9DA63.
  Use it only on the page header, hero card, my card, success screen and splash screen. Never behind body text. Never on ordinary cards.
  Make one reusable FieldPattern component with a few fixed crops, not random shapes.

SOLID COLOUR ONLY
  No gradients, glass, blur, glow, neon or 3D objects. No emoji as decoration.

COLOURS
  Main: #1B2A4E. Second: #2B4373. Action: #A6CE39. Page: #F4F6FA. Card: #FFFFFF. Border: #DDE0E6. Text: #363F48. Quiet text: #5C636B.
  Text on #1B2A4E or #2B4373: white, quiet text #C9D3E8.
  Text and icons on #A6CE39: #1B2A4E only.
  NEVER use lemon green text or thin lemon icons on white. The contrast is only 1.8 to 1.
  Do not use #8A919A for text. Use #5C636B.
SOFT TILE COLOURS (backgrounds only, text always #1B2A4E)
  Blue #E8ECF5: services, attendance
  Lemon #F1F8E0: check in, groups
  Teal #E1F3F1: journey, classes
  Amber #FDF2E4: events, duties
  Rose #FBEBEF: prayer, care
  Purple #ECEBF9: family, children
  Each feature keeps its colour everywhere. Maximum 4 soft colours on one screen.
BALANCE: about 60% light background, 30% navy, 10% lemon. One solid lemon button per screen.

TYPE (our current font)
  Greeting or hero title 26px bold. Page title 22px bold. Card title 17px semibold. Body 16px. Small label 13px medium, the minimum size.
  Maximum 3 sizes in one card. Hero title maximum 2 lines.

SHAPE AND SPACE
  Side margin 20px (16px below 375px wide). 8px spacing system. 28px between sections, 12px between cards.
  Hero card radius 24px. Cards and tiles 20px. Buttons and inputs 16px. Sheet top corners 28px.
  White cards: 1px solid #DDE0E6, no shadow. Solid colour cards: no border.
  Buttons 52px high. Everything tappable at least 48px, with 8px between.

ILLUSTRATIONS
  Create one set of 16 original SVG drawings in one style: flat solid fills, rounded shapes, no outlines, no gradients. Use only our palette plus natural Ghanaian skin tones.
  People: a warm welcome at the door, Homecell circle, praying hands, choir singer, family, children's class, usher, a visit.
  Objects: open Bible, calendar, offering bag, phone check in, certificate, tent for camp, speech bubbles, church building.
  Show modest church clothing, varied ages and body shapes, and some print fabric using simple shapes.
  Build them from shared parts so heads, hands and colours match. Each under 15 KB.
  Every drawing must match its task. No abstract blobs and no smiling stock characters.
  Show me the full set on one page before using them. If a drawing looks weak, use a large, clear icon instead.
PHOTOS: use real church photos for events, pastors and members when supplied. Never use stock photos or generated people as if they were real members.
ICONS: one Lucide style, 24px, 2px stroke, filled version for the active item. Icons always have a text label, except Back, Search and Close, which need screen reader labels.

==================================================
PART 3: PAGE STRUCTURE
==================================================

MAIN PAGE
+--------------------------------+
| (photo) Good morning,   (bell) |  navy header, field rows
|         Kofi                   |
|         Ahodwo (Main)          |
|  .--------------------------.  |
|  | HERO: one thing to do    |  |  overlaps header and sheet
|  '--------------------------'  |
|--------------------------------|  light sheet, 28px top corners
|  Tiles, lists, cards           |
|                                |
|--------------------------------|
| Home Services CHECK IN Chat Me |  solid navy bar
+--------------------------------+

HEADER: solid #1B2A4E to the top of the screen, including the status bar area. Photo 48px, greeting, name, branch, bell. Scrolls away. A 56px navy bar with the page name stays.
SHEET: #F4F6FA with 28px top corners, pulled up over the header.
INNER PAGE HEADER: navy, back button in a 44px circle, centred title, one action at most.

BOTTOM BAR
  Solid #1B2A4E, full width, 28px top corners, 72px plus the phone's safe area.
  5 items at most, always with labels. Active: lemon pill behind a navy icon, white bold label. Others: #C9D3E8.
  Check in sits inside the bar as a larger lemon circle. It must not float over content.
  Add bottom padding to every page equal to the bar height plus 24px, so nothing is hidden.
  Hide the bar on forms, scanning, roll call and payment. Use one fixed action button there.

SCROLLING: only the content scrolls. Show part of the next card on sideways rows so people know there is more. No sideways row for essential actions.

==================================================
PART 4: SHARED COMPONENTS (build these first)
==================================================
AppHeader, Sheet, BottomBar, FieldPattern, Illustration
HeroCard: navy or lemon, title, one line of detail, one button, artwork cropped at the right edge. 168 to 200px high.
FeatureTile: 2 columns. Soft colour area 88px high with a drawing, label below, optional count.
DateBlock: 56px solid square with day and month, used in all event and service rows.
ProgressCard: solid navy, drawing, title, progress bar, "Lesson 4 of 7".
PersonRow: photo, name, one detail, one action.
DayStrip: 7 days, active day navy, dot on days with something on.
TimelineRow: time on the left, soft coloured block on the right.
ActionBar: fixed button at the bottom with safe area.
ChoiceCard: large selectable card with icon, used instead of small radio buttons.
SuccessScreen, EmptyState, OfflineBar, StatusPill (icon and text), BottomSheet, Skeleton
Every component has default, pressed, focus, disabled, loading and long text states. Put colours, sizes and radius in one token file. No fixed values inside pages.

==================================================
PART 5: PAGE TEMPLATES (every phone screen uses one)
==================================================
T1 HOME: header, hero, up to 6 tiles, one list, one update.
T2 SCHEDULE: day strip, timeline. For services, duties, visits, classes.
T3 LIST: search, up to 4 filter chips, person or date rows. For visitors, members, groups, follow ups, approvals.
T4 DETAIL: solid colour top with photo or drawing, 2 or 3 key facts, content sheet, fixed main button. For events, groups, people, classes.
T5 STEP FORM: one question group per page, progress dots, large choices, fixed Next button. For registration, prayer, visitor, welfare.
T6 QUICK ACTION: full screen, very large targets, live count. For check in, roll call, usher desk, event desk, counting.
T7 CHAT: list and conversation.
T8 RESULT: full navy or lemon screen, drawing, short message, one next step.
T9 PRIVATE: calm, light, no large drawings, no names on the opening screen. For giving, care, journal and safety concerns.
Do not invent a new layout for one page. If a screen does not fit, ask me.

==================================================
PART 6: HOW KEY SCREENS SHOULD LOOK
==================================================

MEMBER HOME
  Hero changes with the moment:
    Check in open: lemon card, "Multiplied Grace Service", "8:30 AM, Ahodwo", button "Check in", welcome at the door drawing
    Serving: navy card, "You are ushering on Sunday", Confirm
    Checked in: navy card, "You are in. Welcome, Kofi."
    Nothing now: next service with Add to calendar
  "For you": only if something needs action. One card, not a list of boxes.
  "My church" tiles: Prayer, Groups, Events, Give, Attendance, My card.
  "Coming up": 3 rows with date blocks.
  "My journey": progress card, only during a class.
  "Church news": one card with a photo, then See all.
  No giving amount. No attendance percentage on Home.

CHECK IN (T6): service name, time, one large round lemon button, Scan QR below. Success (T8): "You are in" with a clear tick.
MY CARD: navy card with field rows, photo, name, number, large QR on white. Fits one screen.
SERVICES (T2) and EVENT DETAIL (T4): banner photo or drawing, date, place, price, spaces left, Register fixed below.
PRAYER (T5): soft rose opening, praying hands, "How can we pray for you?", then 4 large privacy choices.
GIVING (T9): amounts hidden until the PIN and Show. Plain list and Statement button.
GROUPS (T4): group photo or drawing, leader, next meeting, Open chat.
CHAT (T7): own messages navy with white text, others white with a border. Date labels, no wallpaper.
ME: photo and name on navy, then My record and App as two clean lists. My card button at the top.

AKWAABA HOME (T1): hero "Welcome a visitor" with a Register button. Tiles: Returning visitor, Show QR, Usher desk, Today's visitors. A live count of visitors today.
REGISTER VISITOR (T5): 3 short pages: Name and phone > How did you hear > Prayer and consent. Result: "Welcome, Ama" and who will follow up. Under 60 seconds.
OUTREACH HOME: hero "3 people to call today". Rows with Call and WhatsApp. Log result in a bottom sheet with large choices.
ROLL CALL (T6): one person per row, large Present and Absent buttons, sticky count "14 of 18", Save fixed below. Under 1 minute.
USHER AND EVENT DESK (T6): search, Scan, large result card with a clear green, amber or red state plus words. Usable in bright light with one hand.
CLASS TEACHER: next lesson hero, lesson strip, roll call.
COLLECTION SHEET (T6): one category per page, large number pad, running total, two person sign off.
PASTOR HOME (T9): "3 people need you today", schedule, private items without details.
APPROVALS (T3 and T4): what it is, who sent it, key facts, Approve and Return. Never approve by swipe.
LEADERSHIP HOME (T1): 3 key numbers, one trend, items needing a decision. No tiny charts.

WORK VIEW
  People with more than one role switch from Me or from the role name in the header. Show only their roles. Each has its own bottom bar of up to 5 items and the same design.
  Remember the last role. Keep the two factor and access rules.

==================================================
PART 7: WORDS
==================================================
Short, warm, specific. Use church words correctly: Akwaaba, Homecell, Encounter, Threshingfield, Koinonia, GEM.
  "Self check in" becomes "Check in"
  "Send prayer request" becomes "Ask for prayer"
  "My details" becomes "My profile"
  "No data" becomes "No events this week"
  "Submission successful" becomes "Sent. Pastor will see it."
Use the person's first name once per screen at most. Do not invent Bible verses, slogans or Twi phrases. Leave a place for church approved text.

==================================================
PART 8: MOTION AND FEEL
==================================================
Press: 120 ms, slight shrink. Page change: 220 ms. Bottom sheet: 260 ms.
Check in: tick draws once, field rows move gently once, short vibration if supported.
No looping animation, bouncing or confetti. No movement on care, giving or safety pages. Respect reduced motion.

==================================================
PART 9: QUALITY
==================================================
1. Test at 360x740, 390x844, 412x915, tablet, and 200% text. No cut off text, overlap or sideways page scrolling.
2. Text contrast at least 4.5 to 1. Input borders and meaningful icons at least 3 to 1. Never colour alone.
3. First load under 4 seconds on 3G. Core pages under 300 KB. Lazy load drawings and photos.
4. Main actions sit in the lower half where possible.
5. Loading, empty, error, offline and no permission states on every page, in the same style.
6. Test long names, long branch names, no photo, no groups, no internet and bright sunlight.
7. Keyboard and screen reader work. Status bar text stays readable on navy.
8. Do not change the desktop screens.

==================================================
PART 10: DESIGN CHECK (answer honestly for every screen)
==================================================
1. Cover the church name. Can you still tell this is Gracefields?
2. Is there one obvious thing to do?
3. Can a 60 year old usher understand it in 3 seconds?
4. Is any card there only to fill space? Remove it.
5. Are there more than 3 white outlined boxes in a row that look the same? Redesign it.
6. Is there any gradient, blur, emoji, random shape or lemon text on white? Remove it.
7. Does any private information show on Home or a lock screen? Remove it.
8. Put it beside images A, B and C. Is it as confident and polished? If not, improve it before showing me.

==================================================
BUILD ORDER (stop after each phase and send 390px screenshots)
==================================================
Phase 0: Screen audit (Step 0).
Phase 1: Tokens, field pattern, illustration set, all shared components on one preview page.
Phase 2: Member Home in all 4 hero states, Check in, success, My card. This sets the standard for everything else.
Phase 3: Akwaaba home, Register visitor, Roll call, Usher desk.
Phase 4: Services, events, groups, duties, journey.
Phase 5: Prayer, giving, profile, family, attendance, updates, chat.
Phase 6: Outreach, teachers, children's workers, event desk, counters.
Phase 7: Pastor, approvals and leadership screens.
Phase 8: Sign in, onboarding, offline, empty and error screens.
Phase 9: Full review. Give me a table of every screen from Step 0 with its template and pass or fail for Parts 9 and 10.

Start with Phase 0 only. Do not continue until I approve.
