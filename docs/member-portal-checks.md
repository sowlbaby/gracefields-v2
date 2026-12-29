# Member portal: Phase 10, Part 13 checks

Date: 29 December 2026. Every check in `docs/member-portal-spec.md` Part 13, run on the current code (after fingerprint or face unlock and low data mode were added). The 27 Dec review (`docs/pwa-step7-review.md`) relied partly on browser runs that were not saved in the project; this run replaces those with tests in the project wherever a check can be automated.

| # | Check | Result | How it was checked |
|---|---|---|---|
| 1 | New user signs in and checks in within 2 minutes; returning user checks in with 3 taps | **Pass** | In Chrome at 390px. Returning: Check in → choose service → Check in = 3 taps to "You are in" (2 when only one service is open). New user (Abena): phone, code, date of birth, PIN twice = 5 fields and 4 taps, Skip setup = 1 tap, then the same 3 taps. Steps were counted, not timed with a real person. |
| 2 | Two adults sharing a phone cannot open each other's giving, prayer or messages | **Pass** | `part13.test.ts` (Yaw and Efua: prayer, giving, direct messages); `signin.test.ts` (first names only after the code, own PIN each) |
| 3 | Changing an id never returns another person's data | **Pass** | `part13.test.ts` (event registrations and documents follow the signed in person; document links expire). Addresses only carry ids of public things (services, events); private records are chosen by the session. |
| 4 | Same response for known and unknown numbers | **Pass** | `signin.test.ts` |
| 5 | Offline check in shows "Waiting to send" and is counted once | **Pass** | `checkin.test.ts` |
| 6 | Bible study and the main service are separate check ins | **Pass** | `checkin.test.ts`, `records.test.ts`; seen in Chrome ("Which one?") |
| 7 | An anonymous request cannot be linked to the sender | **Pass** | care `access.test.ts`, `requests.test.ts`, `part9.test.ts` check 3 |
| 8 | A member never sees activity status, staff notes, follow up tasks or care cases | **Pass** | `part13.test.ts` (member role refused for people, visitors, pathway, care, prayer, reports; journey words; member pages import no staff data) |
| 9 | A 16 year old sees no giving and cannot message an adult directly | **Pass** | `part13.test.ts` (no giving, no statement, no direct message either way); `appChat.test.ts` |
| 10 | Giving and prayer are not in browser storage or offline cache | **Pass** | `part13.test.ts` (care and finance never write to storage; the session saves only who is signed in; the offline cache holds only the shell, built files, icons, drawings and logo) |
| 11 | A feature off for a branch disappears and its address does not open | **Pass** | `part13.test.ts` (Prayer off for Ahodwo hides the member Prayer page; it comes back when turned on). The page redirects when its feature is off (`MemberHomePage`). |
| 12 | Install, sign in, QR scan and notifications on a basic Android phone and a real iPhone | **Not tested** | Needs real phones. Fingerprint or face unlock also needs a real phone with a sensor. |
| 13 | All pages at 360px and 200% text, no sideways scrolling | **Pass** | Chrome sweep of 38 member pages (all sections, a service, Welcome and Sign in) at 360px, at normal and 200% text: 76 page views, none scroll sideways. Text sizes are in rem, so 200% doubles them. |
| 14 | Automated tests cover checks 2 to 11 | **Pass** | All in `npm test`: `src/member/__tests__/part13.test.ts` (2, 3, 8, 9, 10, 11), `signin.test.ts` (2, 4), `checkin.test.ts` (5, 6), care tests (7). |

## Changes made for this run

- `memberTabOn` and `showsGiving` moved out of the screens into `src/member/useMemberApp.ts`, so the rules behind checks 9 and 11 are tested directly. Home and the Me menu use the same giving rule.
- New `src/member/__tests__/part13.test.ts`: 14 tests.

## Seen while checking (not failures)

- Event registrations matched on the name of whoever booked (`myRegs`), so two people with the same full name could see each other's bookings. **Fixed:** bookings made in the member app now carry the booker's person record (`bookedById`), and `myRegs` matches on person records only (test in `part13.test.ts`).
- Chat messages are saved in the browser (`gf_comms_v1`). With no server, that one store holds every user's messages for the whole demo, staff and members alike, so member sign out does not clear it. Check 10 covers giving and prayer only, so this does not fail it. Once there is a server, chat should live there, and only text waiting to send should stay on the phone (Part 10). Not changed without a server: this store plays the server's part for everyone, so clearing it at sign out would wipe every user's messages. The chat rules already stop the next person on the phone from opening them (check 2).
