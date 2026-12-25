SETTINGS AND CONFIGURATION: GRACEFIELDS CHAPEL CMS (REPLACES THE CURRENT SETTINGS UI)

GOAL
Rebuild Settings as the control centre of the system. An administrator must be able to decide, for each branch: which features it has, which roles it uses, what each role can do, and how work gets approved there. Every setting must change real behaviour in the screens we have already built. No decorative settings.

==================================================
STEP 0: AUDIT FIRST, NO CODING YET
==================================================
Read the codebase and give me a table: Module | Hardcoded value or rule found | File | Setting that should control it.
Look for: roles and permission checks, sidebar items, thresholds, deadlines, categories, statuses, pathway stages, approval steps, service types, templates, branch names.
Also list settings on the current page that control nothing.
Wait for my approval before building.

==================================================
PART 1: DESIGN
==================================================
Keep the approved look: same app shell, page background #F4F6FA, white cards with 1px solid #DDE0E6, 16px radius, 24px padding and gaps, colours #1B2A4E, #2B4373, #A6CE39 (dark text on lemon green), our current font and Lucide icons. Reuse existing components. Do not create a second design style.

WHY THE CURRENT PAGE FAILS: it is a generic list of categories and forms that could belong to any app. Fix this by:
1. Making branches the centre of the page, not a menu item.
2. Using our real words: Akwaaba, Outreach, Sherfields, Protons & Assimilation, Threshingfield, Encounter, Homecell, GEM, Koinonia.
3. Showing rules as readable sentences with editable values: "Flag a member after [2] missed Sundays and tell the [Homecell leader]".
4. Showing processes as connected steps with people on them, not dropdown lists.
5. Showing the effect of a change before it is saved.

LAYOUT ON EVERY SETTINGS PAGE (12 column grid)
Left, 3 columns: sticky settings menu in one card, grouped as in Part 3.
Right, 9 columns: page title, scope switcher, then content cards.
Forms: label and one line of help on the left third, control on the right two thirds. All controls 44px high and aligned to the same edges. Maximum 6 fields per card.
Do not use: rows of identical icon tiles, nested frames, accent strips, gradients, or forms that stretch the full page width.
Mobile: the menu becomes a searchable list, one page at a time.

==================================================
PART 2: HOW CONFIGURATION WORKS (the core logic)
==================================================
1. THREE LEVELS
   Church default > Branch override > Effective value (what the system uses).
   Departments and groups keep their own settings on their own pages, within what the branch allows.
2. SCOPE SWITCHER at the top of every page that supports it: "Church default" or a branch (Ahodwo (Main), Branch 1 to 8). HQ Central appears for finance settings only.
3. INHERITANCE IS VISIBLE. In branch scope, each setting shows one state:
   Inherited: muted value with "From church".
   Customised: normal value with a "Customised" chip and "Reset to church".
   Locked: lock icon with "Set by HQ". Branches cannot change it.
   HQ decides which settings are open to branches with an "Allow branches to change" toggle.
   Changing a church default updates every branch that inherits it and leaves customised branches alone.
4. ALWAYS LOCKED, for every branch: two factor rules, audit logging, prayer and pastoral confidentiality, giving privacy, children's records protection, consent rules, retention periods.
5. DRAFT, REVIEW, PUBLISH
   Simple edits (address, phone, service time): Save.
   High impact edits (features, roles, approval chains, activity rules, finance rules): Save draft > Review changes > Publish.
   Review shows old value, new value, branches affected, people affected, effective date (now or scheduled), and a required reason.
   Every publish creates a version with Compare and Restore. Restore creates a new version and never deletes history.
6. SAFE CHANGES
   Turning a feature off hides it and stops new records. It never deletes data. Turning it on again restores everything.
   Items already in an approval chain finish on the version they started with.
   Category, stage and role changes never rewrite old records. Archive used items instead of deleting them.
7. LIVE EFFECT: after publishing, menus, buttons, forms, rules and approvals update everywhere without code changes.

==================================================
PART 3: SETTINGS MENU
==================================================
Overview
BRANCHES AND PEOPLE: Branches | Branch templates | Roles and access | Users | Positions
PROCESSES: Approvals | Assimilation pathway | Follow up | Activity status
MODULES: People | Attendance | Groups | Services and events | Prayer and care | Finance | Communication | Member portal
CHURCH: Profile and branding | Words and lists | Targets
SYSTEM: Integrations | Security | Privacy and data | Import and export | Change history
Show only the pages a user may open. Branch Admins see only their branch and only unlocked settings.

==================================================
PART 4: SCREENS
==================================================

ST1. OVERVIEW
A. Search: "Search settings". Results open the exact field and highlight it. It must find "tithe", "homecell" and "absent".
B. Church map (main card, full width): HQ Central at the top, connected to the 9 branches below. Each branch shows name, code, Resident Pastor, features on (9 of 12), number of customised settings, and setup status: Ready, Needs attention, Not set up. Click to open its workspace. Provide a list view for mobile and screen readers.
C. Setup issues: real problems with a Fix button. Examples: "Branch 4 has no Treasurer", "Branch 6 approval step has nobody assigned", "3 users without two factor", "SMS credit low".
D. To confirm: decisions the church has not made (Part 7), each with the temporary value in use and an owner.
E. Recent changes: who, what, branch, when.

ST2. BRANCHES
Table or cards: name, code, type (Main, Branch, Church plant, International), pastor, template, features on, customised count, status.
Actions: Open, Copy settings to another branch, Compare, Deactivate.
Compare: choose 2 or 3 branches and see only the settings that differ, side by side.

ST3. BRANCH WORKSPACE (the most important screen)
Header: branch name, code, location, pastor, status, template, setup progress, buttons "Preview as" and "Review changes".
Tabs:
1. Profile: name, code, type, address, GhanaPost address, GPS, phone, date opened, venues and capacity, status.
2. Features: see ST4.
3. Team: positions as an organisation chart: Resident Pastor, Associate Pastor, Church Secretary, Treasurer, HODs, Homecell leaders. Vacant positions are clearly marked. Assign a person, start date, end date, and an optional acting person during leave.
4. Roles: the roles this branch uses and who holds them. Switch unused roles off.
5. Approvals: this branch's approval chains (ST7).
6. Services: service types it runs, days, times, Bible study sessions and classes.
7. Rules: this branch's follow up, attendance and absentee values with inheritance states.
8. Finance: accounts (last 4 digits only), payment methods, report deadline, approval limit, remittance rule.
9. History: changes for this branch only.

ST4. BRANCH FEATURES
Feature rows grouped as People, Ministry, Finance, Engagement. Each row: icon, name, one line of what it does, toggle, state (Inherited, Customised, Locked), who uses it, and an expandable list of sub features.
Always on: People, Users and roles, Audit log.
Can be switched per branch, with sub features:
  Visitors: QR registration, paper entry, Homecell hand off
  Assimilation: New Members Class, Encounter, Passing out, Threshingfield
  Attendance: self check in, leader roll call, usher desk, headcount, rotating QR, location check
  Groups: Homecells, departments, ministries, prayer groups, committees
  Services: order of service, rosters, sessions, Bible study classes
  Events: registration, fees, waitlist, accommodation, teams, event check in
  Prayer: public, pastoral only, private and anonymous requests
  Pastoral care (Phase 2)
  Finance: collection sheets, tithe entry, expenses, weekly report, pledges, requisitions, reconciliation, transfers to HQ
  Communication: bulk SMS, birthday messages, reminders
  Member portal: own attendance, own giving, join group, prayer request
Unbuilt features show a "Phase 2" or "Phase 3" chip and cannot be switched on.
DEPENDENCIES: enforce and explain them. Assimilation needs Visitors and Services. Self check in needs Member portal and Attendance. Event fees need Finance. Homecell hand off needs Homecells. Offer "Turn on both".
TURNING OFF: show the impact first, for example "14 leaders lose Homecells. 32 groups are hidden, not deleted. 6 open tasks need a new owner." Require the open tasks to be reassigned.

ST5. BRANCH TEMPLATES
Reusable starting setups: Main church (everything), Standard branch, Small branch (people, attendance, visitors, basic finance), Church plant (people and attendance), International (own currency and time zone).
Each template holds features, roles, approval chains and rules. Admins can create and edit them.
Applying a template to an existing branch shows a comparison and lets the admin accept or skip each change.
Template updates never change branches silently. Offer "Update available".

ST6. ROLES AND ACCESS
Left: role list grouped by level with number of holders. Right: the selected role.
Church level: Super Admin, General Overseer, Head of Administration, Church Treasurer, HQ Finance Officer, GEM oversight accountant (read only), Data Steward.
Branch level: Resident Pastor, Associate Pastor, Minister, Deacon, Church Secretary / Branch Admin, Branch Treasurer, Finance Officer, Counter, Usher.
Ministry level: HOD, Assistant HOD, Homecell leader, Bible study teacher, Akwaaba, Outreach lead, Outreach member, Sherfields coordinator, Protons & Assimilation coordinator, Event coordinator.
Member: own records only.

Role editor:
1. Summary in plain words: "Can record income for own branch. Cannot approve reports."
2. Scope: All branches, Selected branches, Own branch, Own groups, Assigned records, Own record.
3. Permission grid grouped by module. Actions: View, Create, Edit, Submit, Approve, Archive, Export. Show only actions that apply. Expand a module for finer actions such as "Reverse an entry" or "Issue membership number". Start collapsed.
4. Sensitive access, in a separate card: prayer requests, pastoral cases, individual giving, addresses, children's records, medical details. These are granted explicitly to a named person with a reason, an optional end date and an approver. They are never included in a role by default and never copied when a role is duplicated.
5. Branch variation: a branch may narrow a role. Only HQ may widen it.
Rules:
  A user may hold several roles in different branches, each with its own scope and dates. Normal permissions add together. Sensitive access does not.
  Nobody can grant access they do not have. Nobody can change their own role.
  The last Super Admin cannot be removed.
  Warn on conflicting duties and block the approval: record and approve the same expense, submit and approve the same report, be both counters on one sheet.
Tools: Duplicate role, Compare roles, "Why can this person see this?" (shows the role, scope and grant behind an access), Preview as (read only, clear banner, never shows sensitive content, logged).

ST6B. USERS
List: name, roles by branch, status, two factor, last active. Invite wizard: choose an existing person record, choose role and scope, review access, send invite. Actions: suspend, sign out everywhere, reset access, end role on a date. When someone leaves a position, prompt to end their access and reassign their open work.
Access review: every quarter, each branch lead confirms or removes each user's access.

ST7. APPROVALS (visual chain builder)
A horizontal chain of step cards: Submit > Step 1 > Step 2 > Done. Drag to reorder and use "+" to add a step.
Each step: approver by position (not by person), rule (anyone in the position, or everyone), time limit, reminder, what happens when late, backup approver, may return with comment (yes or no).
Conditions in plain words: "If amount is above GHS [ ] add [General Overseer]".
Order: one after another, or at the same time.
Preload these chains:
  Weekly service schedule: Resident Pastor > Head of Administration > General Overseer
  Monthly calendar and annual almanac: General Overseer
  Weekly branch finance report: Head of Administration checks > Church Treasurer > General Overseer's office
  Expense above limit, Requisition, Reversal of a locked entry
  Passing out and membership, Membership exception (General Overseer only)
  Branch transfer (receiving branch), Late attendance correction, Activity exemption
  Bulk SMS above 500 recipients, HQ event
  Publishing changes to rules, roles or features
Each chain can use the church default or be customised per branch.
Test panel: enter an example ("Expense, Branch 3, GHS 2,500") and show the exact path with the names of the people.
Block publishing if a step has no holder and no backup, if a person would approve their own work, or if a chain has no end.

ST8. ASSIMILATION PATHWAY
Editable stage chain: First time visitor > Regular visitor > New Members Class > Encounter > Passing out > Member > Department joined > Threshingfield.
Per stage: owner ministry, completion rule, days before stalled, message sent, next action.
Defaults: regular visitor is 3 visits in 8 weeks, New Members Class 5 of 7 lessons, Threshingfield 5 of 6, make up lessons allowed.
Passing out is locked as the gate to membership.
The stages are the same for every branch. Branches may change time limits only.

ST9. FOLLOW UP
Sentence rules: first contact within [72] hours, [3] attempts over [3] weeks, late tasks go to [Outreach lead] then [Resident Pastor] after [48] hours.
Assignment: by locality, in turn, or manual. Edit outcomes and mark which ones close a task.

ST10. ACTIVITY STATUS
Rule builder: "Active when at least [2] of [3] are true": attendance at least [50]%, tithe paid in the period, belongs to a department. Period: [6] months for status, [3] months for alerts.
Show the tithe indicator only as Yes or No.
Simulation is required before publishing: a table by branch of Active, At risk and Inactive now compared with the new rule, plus the number of people who would change.
Exemption reasons: travel, illness, study, other.

ST11. MODULE PAGES (values that drive the built screens)
People: categories, required fields, age bands, membership number format with live preview, duplicate matching, custom fields.
Attendance: methods per service type, check in window (30 minutes before to 60 after), absentee limits (2 worship or 3 small group), correction window (7 days), excuse reasons, score weights.
Groups: types, leader roles, one Homecell per person (yes or no), join approval.
Services and events: service types and recurrence, order of service templates, roster roles, sessions and Bible study classes, whether Bible study counts for absentees, event registration defaults.
Prayer and care: categories, statuses, default visibility, special request day (last Tuesday). Confidentiality levels are locked.
Finance: 7 income and 14 expense categories, payment methods, report week and deadline, two counter rule, approval limits for branch and HQ, period locking, transfers and remittance rule, receipts, event fee category.
Communication: Mnotify sender ID and balance, low credit alert, templates with phone preview, quiet hours, bulk limit, birthday and anniversary messages, notification grid (event by recipient by channel).
Member portal: what members can see, edit and request, by branch.
Every page has a small "Used in" line linking to the screens it controls.

ST12. CHURCH
Profile and branding: name, logo, colours with contrast check, report header preview.
Words and lists: rename church terms once and update every label. Lists for titles, marital status, employment, localities and referral sources. Archive used values, never delete.
Targets: follow up on time, reports on time, check in rate. These feed the dashboard rings.

ST13. SYSTEM
Integrations: Mnotify, Zoom, payment gateway (Phase 3), accounting export (Phase 2). Show status, last sync, Test connection. Keys are entered once, masked, stored on the server and never shown again.
Security: password rules, two factor required for Super Admin, General Overseer, Head of Administration, Resident Pastors, Treasurers and anyone who can export (locked on), 30 minute idle limit, 12 hour maximum session, lockout after 5 failed logins, active devices.
Privacy and data: consent text with versions, retention per data type, member data requests, sensitive view log, backup status (read only), Ghana data protection registration status.
Import and export: import wizard with history, export permissions, export log, download or restore the configuration.
Change history: who, what, old value, new value, branch, reason, device, time. Filter and export. Nobody can edit or delete entries.

==================================================
PART 5: KEY FLOWS
==================================================
F1. Add a branch: details > choose template > adjust features > assign team > services > finance > check for issues > review > go live. Can be saved and resumed. Cannot go live without a Resident Pastor, an Admin and valid approval chains.
F2. Turn off a feature: impact > reassign open work > reason > publish > menus update for that branch only.
F3. Change a church default: see which branches inherit and which are customised > publish > inheriting branches update.
F4. Create a role: duplicate or start new > scope > permissions > conflict check > preview > publish > assign.
F5. Replace a treasurer: end appointment > assign new person > access moves > pending approvals move > both notified.
F6. Change an approval chain: edit > test > publish > items in progress keep the old chain.
F7. Undo: open history > compare > restore as a new version.

==================================================
PART 6: TECHNICAL REQUIREMENTS
==================================================
1. One typed settings registry. Each setting has: key, module, type, default, validation, allowed scopes, lockable, risk level, dependencies, release, help text, usedIn. Build pages from it where practical, with custom components for features, roles, approvals and pathway.
2. One resolver used by every module: getSetting(key, branchId) returns the value and its source. One feature check: isFeatureOn(feature, branchId). One permission check: can(user, action, resource, branchId).
   Order: feature on > permission > scope > sensitive grant > record state. Deny by default.
3. Replace the hardcoded values approved in Step 0 with these functions.
4. While we use mock data, keep the store behind a service layer that can become an API. Interface checks are for display only. Mark where the server must enforce the same rule.
5. Suggested tables: settings, setting_overrides, setting_versions, features, branch_features, branch_templates, roles, permissions, role_assignments, sensitive_grants, workflows, workflow_versions, workflow_steps, audit_log.
6. Handle two admins editing at once: warn and show the newer version instead of overwriting.
7. Accessibility: WCAG AA, full keyboard use, a non drag option for every drag action, states never shown by colour alone.
8. Tests for the resolver, permission checks, dependencies and approval routing.

==================================================
PART 7: MARK AS "TO CONFIRM" (use the default, do not treat as final)
==================================================
Access matrix, activity formula, branch specific activity rules, regular visitor rule, class pass marks, Homecells in every branch, check in methods, absentee limits, who sees individual giving, requisition limits, approval order for schedules, remittance basis, retention periods, membership number format.

==================================================
PART 8: DONE WHEN THESE PASS
==================================================
1. Turn Homecells off for Branch 4: they disappear from Branch 4's menu, dashboard and forms, stay in other branches, and return with their data when turned on again.
2. Change the church follow up limit to 48 hours: inheriting branches change, a customised branch does not.
3. A Branch 3 Treasurer cannot see Branch 5 or HQ Central, even by typing the page address.
4. A Head of Administration cannot open private prayer requests or individual giving without a grant.
5. A treasurer cannot approve their own report.
6. An expense above the limit follows the extra approval step shown in the test panel.
7. Every published change appears in history and can be restored.
8. Every setting on screen has a working "Used in" link.

==================================================
BUILD ORDER (stop after each phase and show me)
==================================================
Phase 0: Audit (Step 0).
Phase 1: Registry, resolver, settings layout, Overview (ST1).
Phase 2: Branches, workspace, features, templates (ST2 to ST5).
Phase 3: Roles, access, users (ST6, ST6B).
Phase 4: Approvals (ST7).
Phase 5: Pathway, follow up, activity status (ST8 to ST10).
Phase 6: Module pages, connected to the existing screens (ST11).
Phase 7: Church and system pages (ST12, ST13).
Phase 8: Run all Part 8 checks and report pass or fail for each.

Start with Phase 0 only.
