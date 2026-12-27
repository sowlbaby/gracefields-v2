# Step 7 review: phone screens (2026-12-27)

Checks from both specs: the redesign spec Part 9 (quality) and Part 10 (design check), and the member portal spec Part 13.

How each column was checked:
- **Part 9 (sizes)**: automated sweep of every screen at 360x740, 390x844, 412x915, 820x1180 and 390x844 with 200% text. It looks for sideways scroll, cut off text, tap targets under 44px, and text contrast under 4.5 to 1 (3 to 1 for large text). All 49 screens: 0 issues.
- **Part 10 (design)**: each screen looked at at 390px against the 8 questions.

## Member app

| Screen | Template | Part 9 sizes | Part 10 design |
|---|---|---|---|
| Home | T1 | Pass | Pass |
| Services | T2 | Pass | Pass (banner added 27 Dec) |
| Service detail | T4 | Pass | Pass |
| My duties | T2 | Pass | Pass |
| Check in | T6 | Pass | Pass |
| Check in success | T8 | Pass | Pass |
| My card | T4 | Pass | Pass |
| Chat list | T7 | Pass | Pass (redone 27 Dec) |
| Chat conversation | T7 | Pass | Pass (navy header 27 Dec) |
| Updates (church news) | T3 | Pass | Pass |
| Prayer | T5 | Pass | Pass |
| Journey | T4 | Pass | Pass |
| Me | T3 | Pass | Pass |
| Profile | T4 | Pass | Pass |
| Family | T4 | Pass | Pass |
| Groups | T4 | Pass | Pass (redone 27 Dec) |
| Attendance | T3 | Pass | Pass |
| Giving | T9 | Pass | Pass |
| Ways to give | T3 | Pass | Pass |
| Documents | T9 | Pass | Pass |
| Events | T3 | Pass | Pass |
| My registrations | T3 | Pass | Pass |
| Event detail | T4 | Pass | Pass |
| Event registration | T5 | Pass | Pass |
| Children (pickup codes) | T4 | Pass | Pass |
| Notifications (preferences) | T3 | Pass | Pass |
| Privacy | T9 | Pass | Pass |
| Security | T9 | Pass | Pass |
| Install app | T4 | Pass | Pass |
| Help | T3 | Pass | Pass (one grouped card 27 Dec) |
| Welcome | T1 | Pass | Pass |
| Sign in | T5 | Pass | Pass |

## Work view

| Screen | Template | Part 9 sizes | Part 10 design |
|---|---|---|---|
| Akwaaba home | T1 | Pass | Pass |
| Register visitor | T5 | Pass | Pass |
| Today's visitors | T3 | Pass | Pass |
| Show QR | T8 | Pass | Pass |
| Usher desk | T6 | Pass | Pass |
| Outreach: my calls | T1 | Pass | Pass |
| Outreach: visitors | T3 | Pass | Pass |
| Outreach: team board | T3 | Pass | Pass |
| My class | T1 | Pass | Pass |
| Class roll call | T6 | Pass | Pass (one grouped card 27 Dec) |
| My group | T1 | Pass | Pass |
| Group roll call | T6 | Pass | Pass (one grouped card 27 Dec) |
| Group members | T3 | Pass | Pass |
| Children's church check in | T6 | Pass | Pass |
| Children's pickup | T6 | Pass | Pass (code boxes fixed 27 Dec) |
| Event desk | T6 | Pass | Pass |
| Event registrations | T3 | Pass | Pass |
| Counting: today | T1 | Pass | Pass |
| Collection sheet | T6 | Pass | Pass |
| Pastoral care | T1 | Pass | Pass |
| Leadership summary | T1 | Pass | Pass |
| Approvals | T3 and T4 | Pass | Pass (one grouped card 27 Dec) |
| Best on a computer | T8 | Pass | Pass |

## Part 9 items that apply to the whole app

| Item | Result |
|---|---|
| 1. Sizes and 200% text | Pass (sweep above) |
| 2. Contrast | Pass for text (sweep). Input borders use p-field #8C939C, 3 to 1. Status pills use icon and words, not colour alone. |
| 3. Under 4 s on 3G, core pages under 300 KB | **Pass (27 Dec, second pass).** First screen downloads, gzip with CSS, measured in Chrome at 390px: Member Home 288 KB, Check in 294 KB, My card 297 KB, work view 298 KB, sign in 271 KB, Welcome 270 KB (it was 341, 335 and 308). What changed: the shared file no longer carries the comms store, chat rules and sample chats (the bell reads its read list straight from storage, the chat badge has its own file); Check in, My card, Groups, Services and Duties load when opened; Church news and the chat badge load just after the first screen. About a quarter of the shared file is still sample data the server will send, so real pages will be smaller. Drawings load lazily. |
| 4. Main actions in the lower half | Pass on forms, roll calls and desks (fixed bottom button). Hero buttons sit in the upper half on T1 screens, as the spec's own Home layout shows. |
| 5. Loading, empty, error, offline, no permission states | Empty states on every list. A loading spinner shows while a section downloads. Offline page and offline bar. Locked features hide their tab and address. |
| 6. Long names, no photo, no groups, no internet, sunlight | Long names clip with an ellipsis (sweep). No photo shows initials. No groups shows an empty state. No internet is covered by the offline checks. **Bright sunlight not tested** (needs a real phone outdoors). |
| 7. Keyboard and screen reader | Labels on icon buttons, focus rings, live counts. Not tested with a real screen reader. |
| 8. Desktop screens unchanged | Pass. Phone changes sit behind the member app (compact) or the work view. Desktop suites pass. |

## Member portal spec Part 13

| Check | Result | Where |
|---|---|---|
| 1 | Pass | smp1, smp2 |
| 2 Shared phone | Pass | sp13, sign in unit tests |
| 3 No private data in addresses | Pass | sp13, mleak |
| 4 | Pass | smp1 |
| 5 | Pass | smp2 |
| 6 | Pass | smp2 |
| 7 | Pass | care unit tests, smp5 |
| 8 | Pass | smp4, smp5 |
| 9 | Pass | smp1, smp6, smp8 |
| 10 Storage and caches | Pass | smp1, smp6, sp13 |
| 11 Feature off for a branch | Pass | sp13 |
| 12 Real Android and iPhone | **Not tested** (needs real phones) | none |
| 13 360px and 200% text | Pass | every suite plus the sweep above |
| 14 | Pass | automated |

## Test run, 27 Dec

- Unit tests: 464 pass, 0 fail.
- Build: OK.
- Browser suites: all 46 pass. Four suites were updated during the run because they expected the old member page or the desktop page on a phone (smp1 check 4, sta8 check 13, st1, st7). The st7 update found one real gap, now fixed: the "Edit own contact details" setting was ignored by the new Profile page.
