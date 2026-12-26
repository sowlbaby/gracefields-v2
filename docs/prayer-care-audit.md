# Prayer and Pastoral Care: Phase 0 audit

Date: 25 December 2026. No code changed. "Breaks" refers to the Part 2 rule numbers in docs/prayer-care-spec.md.

## Where prayer and care appear today

| # | Place | What it shows or creates | Who sees it | Breaks Part 2? |
|---|---|---|---|---|
| 1 | Prayer & Care page (`/prayer`, PrayerCarePage.tsx) | Request cards with name and full request text; Private ones show a "Private request" card; cases with person, type, carer and notes; assign queue; testimonies | Menu: General Overseer / Head of Admin persona, Resident Pastor, Member. Address: anyone who types `#/prayer`; there is no role check, only "feature on" | Yes: 1, 3, 4, 6, 11. Story shown in the list; "Private request" card reveals the record exists; no per record access; Head of Admin and others can open it |
| 2 | Leadership dashboard, Care zone (CareZone.tsx) | Prayer category counts; "Latest" list with names and excerpts ("Strength & recovery for mother"); pastoral case counts by type | General Overseer / Head of Admin persona | Yes: 4, 6. Names and need text on a dashboard; Head of Admin sees content |
| 3 | Pastor dashboard (PastorDashboardPage.tsx) | "Private prayer requests" card: every request with name and text; mark Prayed or Answered with a note; a "Private journal note" box | Resident Pastor persona | Yes: 1, 2. Shows requests private to other pastors; journal note is not private to its owner |
| 4 | Person profile (PersonProfileTabs.tsx) | Only a line saying pastoral notes live in Pastoral care; no care content | Anyone who opens profiles | No. Spec wants a Care tab only for people with access to that record (later phase) |
| 5 | Visitor registration (VisitorRegisterPage.tsx) | Optional "Prayer request" text; says "Prayer request recorded" but nothing reaches Prayer & Care | Akwaaba, Outreach, Secretary | Partly. The request is lost (no owner), which breaks the goal; no privacy choice |
| 6 | Visitor profile (VisitorProfilePage.tsx) | The visitor's full prayer request text and an "Open Prayer & Care" button | Everyone who can see visitors: Outreach, Akwaaba, Protons, Homecell leaders | Yes: 4. Outreach must only see "Prayer request sent" |
| 7 | Outreach task and follow up (OutreachTaskPage.tsx, followUpData.ts) | Outcome "Prayer needed"; escalation to Resident Pastor | Outreach team | No content, but nothing is created in Prayer. Must become a real request (Phase 2) |
| 8 | Member portal (MemberHomePage.tsx) | Prayer form with Private, Pastoral only, Anonymous, Public; on send it only shows "sent"; nothing is saved; no list of own requests | Member | Partly. Levels do not match the spec's four; request is lost |
| 9 | Services, service page "Prayer" tab | A count of prayer requests and a link | Service planners | No content. Count is made up; must later come from requests linked to the service |
| 10 | Notifications (comms/notifications.ts) and all comms channels | Care item shows only "You have a new item in Gracefields CMS." | Pastors | No. Rule 9 already holds and is tested in the Communication checks |
| 11 | Search (CommandPalette.tsx) | Searches feature names only ("Prayer requests") | Everyone | No content. Must stay content free |
| 12 | Analytics, Care pages (CarePages.tsx) | Counts only; under 5 shown as "Fewer than 5" | Roles with care or prayer view | Mostly fine. Branch totals include requests private to another pastor (2, 6) |
| 13 | Analytics exports and report library | Care reports are counts only; no note or request export exists | Report viewers | No. No bulk note export exists |
| 14 | Finance, Record expense (RecordExpenseDrawer.tsx) | Approved welfare cases by reference and amount only; payee shows "Welfare case WEL-…" | Treasurers, Finance officers | No. Already reference only. Welfare cases are a fixed list, not linked to a real request yet |
| 15 | Sensitive view log (useSensitiveViewLog) | Logs opening a private request or case | Audit viewers in Settings | Yes: 7. Log text holds the person's name and need ("Health request from Grace Addo") |
| 16 | Settings, roles (settings/roles.ts) | Permissions per role | Admins | Yes: 1, 4. Super Admin: full prayer view. Head of Admin and Church Secretary: read and edit prayer. Minister: reads all branch prayer. General Overseer: read all, plus a church wide "private prayer" grant |
| 17 | Settings, prayer pages (registry.ts, features.ts) | Default visibility, special day, confidentiality; feature switches Public, Pastoral only, Private and anonymous | Admins | Levels differ from the spec. Safeguarding lead sits only in Communication settings. No emergency contacts, welfare limits or retention yet |
| 18 | Groups, Attendance | Nothing about care; no "Tell a pastor" | Leaders | No. Feature missing |
| 19 | Installed app (sw.js) | Caches the app shell and built files only; data is not cached | Everyone | No today. Care data must never be cached when the server is built (11) |
| 20 | Sample data (pastorData.ts, servicesCareData.ts, operationsData.ts) | Names like Grace Addo with real looking needs; an "Anonymous Member" case | n/a | No "Sample data" tag; anonymous case keeps a person label. Will be replaced in Phase 1 |

## What breaks the rules most

1. Anyone can open `/prayer` by typing the address. Only the feature switch is checked (rule 1, check 1).
2. Access is by role title, not per record. Ministers, the Church Secretary, Head of Administration and Super Admin can read requests (rules 1 and 4).
3. Lists show the full story. A "Private request" placeholder card reveals that the record exists (rules 6 and Part 1).
4. Two dashboards show names and need text (rules 2, 4 and 6).
5. The visitor profile shows the prayer text to Outreach (rule 4).
6. The view log stores the name and need (rule 7).
7. Three entry points (visitor form, outreach "Prayer needed", member portal) say a request was sent, but nothing is saved. So these requests have no owner (goal).
8. The General Overseer and Head of Administration share one persona. The spec gives them very different access, so they must be split.

## What I cannot enforce in this prototype (rule 13)

These need the server and will be marked in code at each place:
- encryption at field level and keys outside the database (Technical 2)
- server checks with canViewCare (Technical 1)
- device and IP logging (rule 7 "device" will be the browser name only)
- no IP stored for anonymous requests (there is no server, so none is stored)
- the 5 minute lock asks for a PIN, which is checked only in the browser
- drafts saved "to the server" will be kept in memory only, never in browser storage

Everything else can be enforced and tested in the prototype.

## Decisions I need from you

1. **Persona split:** add separate personas for Head of Administration (no care content) and for a Minister with assigned items, to prove check 1. Yes or no?
2. **Old screens:** the new module replaces the current Prayer & Care page and the prayer card on the Pastor dashboard. The leadership dashboard card becomes personal counts only. Agree?
3. **Visitor form:** default privacy for a visitor's prayer request. Recommend Pastors only.
4. **Member portal:** the Prayer tab built in the member app becomes PC16 (send, my requests, withdraw). It will be built in Phase 7, but the form starts saving real requests in Phase 2. Agree?
