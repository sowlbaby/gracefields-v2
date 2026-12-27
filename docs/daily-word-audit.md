# Daily Word: Phase 0 audit (27 December 2026)

This is the Step 0 audit for the Daily Word spec (devotional, memory verse and Bible reading). The original audit from the first session was not saved in the repo, so this one is written after the fact against the code as it stands now. Phases 1 and 2 arrived in commit acc18b2 and Phase 3 is in the working tree. Each row says what already exists, whether Daily Word reuses it, and what is still missing. The rule from the spec holds throughout: no second versions of anything the app already has.

## 1. What to reuse

| Area | Where it lives | How Daily Word uses it | Status |
|---|---|---|---|
| Feature switches | `settings/features.ts`, `settings/resolver.ts` `isFeatureOn` | `dailyWord` plus `.twi`, `.audio`, `.together`, `.questions`, all off by default, per branch. The member tabs `bible`, `word`, `devotional` and `verse` go through `TAB_FEATURE` in `member/useMemberApp.ts`, so switching off hides the card, the tile and the addresses. | Used. `dailyWord` and `.twi` changed from release `phase2` to `now` in Phase 3; before that they could not be switched on at all. `.audio`, `.together` and `.questions` stay unbuilt until Phases 6 and 7. |
| Member Home | `pages/member/HomeTab.tsx` | The Today's Word card goes under the hero (lazy, only when on). There is a Word tile in My church, and visitors get it too. Home keeps six tiles at most, so with Word on, My card drops off Home; it is still under Me. | Used (Phase 3). |
| Bottom bar | `components/member/MemberShell.tsx` | No sixth item. Word pages sit under Home: the Home item stays highlighted, and Back returns to Home or to the Today page. | Used. |
| PWA components | `components/pwa` (`Button`, `Section`, `StatusPill`, `BottomSheet`, `FieldPattern`, `FeatureTile`, `ChoiceCard`, `EmptyState`) and the tokens in `pwa/tokens.css` | Every Word screen is built from these. Soft teal `--color-p-soft-teal` is #E1F3F1, the colour the spec asks for. There are no gradients, stock photos or emoji. | Used. |
| Language files | `member/i18n` (`t()`, `en.ts`) | Shell titles use the language files: `title.bible`, `title.word`, `title.devotional`, `title.verse`. | Partly. The labels inside the Word screens are still written in English in the code. They need moving into `en.ts` before Twi (Phase 6). There is no Twi language file yet. |
| Approval chains | `settings/approvals.ts` | There are chains for `devotional-publish` (Resident Pastor, then General Overseer), `devotional-twi` and `reading-plan`. `word/management.ts` blocks writers approving their own work (`hasExternalApproval`). | Used (Phase 2). The editor step in the spec's Draft > Editor > Pastor flow is not a separate step in the chain yet. |
| Announcements | `comms/announcements.ts` | For "announce a new plan or fast once". Daily reminders must not go through announcements. | Not wired yet (Phase 4 and 5). |
| Notifications and push | `comms/notifications.ts` (bell), `public/sw.js` (push), `comms/preferences.ts` (quiet hours) | W10 reminders: push or in app only. The member's own quiet hours exist, and the spec allows a chosen reminder time inside them. | Not wired yet (Phase 5). There is no per-feature daily reminder yet. |
| Chat share cards | `comms/chat.ts` `CardKind` (`service`, `event`, `duty`, `report`, `announcement`) | W8 and W9: share one question to a group chat as a card. | Missing a card kind. It needs `devotional` and `verse` adding (Phase 7). |
| Groups | `context/GroupsContext.tsx`, `member/groups.ts` `myGroupsOf` | W8 Together: read with the groups a member already belongs to. | Ready to reuse (Phase 7). |
| Prayer and care | `care/requests.ts`, the member Prayer tab | "Ask for prayer" on the devotional opens the existing Prayer tab, with its privacy rules. Questions with personal needs (M7) move here. | Used for Ask for prayer (Phase 3). |
| Safeguarding | `care/safeguarding.ts` | M7: safety concerns from questions follow Safeguarding. | Ready to reuse (Phase 7). |
| Under 18 rules | Member accounts (`member/accounts.ts`) and the chat rules in Phase 8 of the member portal | W11: ages 13 to 17 get no public comments and no name sharing, and chat rules apply. Under 13 goes through a parent's Family account. | To apply in Phase 7. Phase 3 has no comments and shares nothing personal. |
| Bible reader | `pages/member/BibleTab.tsx`, `word/store.ts` | The devotional's "Read the chapter" and the Today page's reading open this reader at the right chapter (`recordChapterVisit`). | Used. |
| Media | No media library exists. `word/management.ts` keeps `MediaRights` (source and permission) on each audio file and picture. | Spec rule 6: record the source and permission for every item. | Partly. Permission is recorded per item, but there is no shared media store. Audio comes in Phase 6. |
| Documents | `pages/admin/AdminDocumentsPage.tsx` (Admin, from the new commit) | Part 6: signed permissions and scripts belong in Documents. | Ready to reuse. Not linked yet. |
| Services | `data/servicesData.ts` (order of service has a Sermon segment) | Part 6: "Sunday's message" links to the week's series. | There is no sermon title or series on a service yet. That needs a field before the link can be made. |
| Assimilation | `member/accounts.ts` `journey` (New Members Class lessons) | Part 6: a reading plan linked to each lesson. Opening it does not count as attendance. | Ready to reuse (Phase 4). |
| Analytics | `src/analytics` | M8: totals only, with figures under 5 hidden. Reading data must never reach the activity rule (`settings/processes.ts` `activityRule`), absentee lists or follow up. | Kept apart. No analytics, comms or care file imports `word/`; this is checked by grep. Insights come in Phase 7, as totals only. |

## 2. Privacy boundaries (rules 1 and 2)

A member's own progress is in `word/me.ts`, under storage key `gfc_member_word_v1`, keyed by person. The `gfc_member_` prefix means sign out clears it on shared phones, through the existing `member/session.ts` clean up. Staff screens never read this key; only the member's Word screens use it. Reader preferences are in `word/store.ts` and management content is in `word/management.ts`. Both are separate keys with their own notes, never shared with pastor care notes in `care/journal.ts`. On the server these become owner-only tables (`user_progress`, `journal_entries` and others), encrypted, and with no staff API route.

## 3. What is missing

The spec asks for these and nothing in the code provides them yet.

1. **Daily Word settings keys.** Registry entries for publish time, Bible versions, verse frequency, approvers, reserve minimum and questions on or off, page by page in `settings/registry.ts`. The 4:00 AM publish time is fixed in `word/today.ts` for now.
2. **Daily Word roles.** Writer, Editor, Translator, Content lead and Media exist only as names in the spec. `settings/roles.ts` needs them so writers see only their own drafts (M4).
3. **Withdrawn status and versions.** `DevotionalStatus` has no Withdrawn state, and there is no `devotional_versions` history for corrections after publishing (M3).
4. **Mock data from the spec.** There are 13 sample devotionals (spec: 30), 2 reserve (spec: 10), 2 memory verses (spec: 5) and no reading plans (spec: 4). The missing day, the withdrawn item and the Twi item that is not ready are also not there yet.
5. **The whole Bible text.** Only 7 sample KJV chapters are bundled. Importing the full BSB, KJV and Open Twi files from the official sources is needed for Part 8 check 2. Phase 1 chose KJV as the reader's default; the spec says BSB.
6. **Chat card kinds** for a devotional and a verse (Phase 7).
7. **A sermon series field on services**, for the "Sunday's message" link.
8. **A Twi language file** for member labels, and moving the Word screen labels into `en.ts`.

## 4. Phases

| Phase | What | State |
|---|---|---|
| 0 | Audit | This document |
| 1 | Bible import, licence table, reader, feature switch | Done (acc18b2). The switch was fixed in Phase 3. |
| 2 | Management calendar, writing, approval, reserve | Done (acc18b2) |
| 3 | Today page, devotional, memory verse, Home card, share | Done (f6e77ca) |
| 4 | Reading plans, progress, missed days, offline | Done (dd31a64) |
| 5 | Reminders, journal, highlights, verse practice | Done (7a768e8) |
| 6 | Twi and audio | Skipped for now, at the church's request |
| 7 | Reading together, questions, insights | Done (c48d7ce) |
| 8 | Run all Part 8 checks | Done: 1 to 12 automated, 13 checked in the browser |

### Part 8 results

| Check | Result | Where |
|---|---|---|
| 1 Whole Bible plan, 1,189 chapters once, both forms, leap year | Pass | phase4.test.ts |
| 2 Scripture letter for letter, English and Twi | Pass | phase8.test.ts |
| 3 Pastor approval, no self approval | Pass | phase2.test.ts, phase3.test.ts |
| 4 Empty day shows a reserve devotional | Pass | phase3.test.ts |
| 5 No role sees journal, highlights, progress or missed days | Pass in the app; the server must enforce it too | phase5.test.ts |
| 6 Reading data never affects activity status or follow up | Pass | phase5.test.ts, phase8.test.ts |
| 7 Ten missed days give three kind choices | Pass | phase4.test.ts |
| 8 Three days offline on two devices sync correctly | Pass (merge rules); real sync needs the server | phase4.test.ts |
| 9 Withdrawn devotional gone within a minute online | Pass | phase8.test.ts, browser |
| 10 No version without a recorded licence can be switched on | Pass | phase8.test.ts |
| 11 Reminders stop when ignored, no SMS | Pass | phase5.test.ts |
| 12 Off for a branch hides it everywhere and keeps members' data | Pass | phase8.test.ts |
| 13 New member finishes today's Word in under 5 minutes | Pass: 7 taps, about 2 minutes | browser walkthrough |
| 14 Automated tests cover 1 to 12 | Pass | phase8.test.ts checks every number has a test |

One thing outside Daily Word affects check 7 (Today page under 200 KB). Every page now loads 272 KB of shared code before any Word screen, mostly because the admin data provider is set around the whole app in `App.tsx`. The Word screens themselves are about 6 KB. That provider needs to load only on admin pages before the 200 KB target can be met.
