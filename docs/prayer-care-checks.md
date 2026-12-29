# Prayer and Pastoral Care: Phase 8 checks

Date: 26 December 2026. Results of every Part 9 check in docs/prayer-care-spec.md, run against the frontend prototype. There is no server yet: care data lives in browser memory and resets on reload.

Automated tests: `npm test` (unit tests in `src/care/__tests__`) and the browser suites stp1 to stp8.

## Part 9 checks

| # | Check | Result | Covered by |
|---|---|---|---|
| 1 | A minister sees only assigned items, even when typing another page address | Pass | access.test (minister sees only assigned or covered items); stp1 check 1; stp8 check 1 (9 addresses typed) |
| 2 | The Resident Pastor cannot see a request private to another pastor, including in totals or search | Pass | access.test (lists, counts, search); phase7.test (team overview, reports); part9.test (profile); stp2 check 5; stp8 check 2 (list, address, team overview, top search) |
| 3 | An anonymous request has no name, phone, account, device or IP address anywhere | Pass | access.test and requests.test (nothing kept even if passed in); part9.test (nothing in the store links back); stp2 check 4; stp8 check 3 (store, browser storage, page address, view log) |
| 4 | A Treasurer pays a welfare request without seeing the reason | Pass | cases.test (Finance sees reference, amount, payee, method, ledger only); stp6 check 4 (pays through Record expense); stp8 check 4 |
| 5 | A person cannot approve welfare for themselves or a relative | Pass | cases.test (requester, recipient and relative blocked); stp6 check 2; stp8 check 5 |
| 6 | Someone named in a safeguarding concern cannot see it or receive an alert | Pass | safeguarding.test; access.test; part9.test (no notice for the named person); stp4 check 6; stp8 check 6 |
| 7 | Super Admin cannot open a journal or read a case note | Pass | access.test; phase3.test; cases.test. Unit tests only: there is no Super Admin persona to switch to in the browser |
| 8 | SMS and push messages contain no private information | Pass | part9.test (every care notice is "You have a new item in Gracefields CMS."); Communication suites stc1 to stc9 (neutral text on every channel). Care sends nothing outside the in-app bell |
| 9 | Removing a carer ends access immediately, including open tabs | Pass, with a limit | cases.test; stp5 check 4; stp8 check 9 (an open case screen switches to "Your access to this case has ended"). See limit 3 below |
| 10 | Every sensitive view is in the log, without the content | Pass | access.test (log line is kind, reference and device); stp2 check 7; stp4 check 4; stp5 check 3; stp8 check 10 (request, case, welfare and safeguarding views) |
| 11 | A request in under 60 seconds and a visit logged in 3 taps on a 390px phone | Pass | stp2 checks 2 and 3; stp8 check 11 (member request in 4 actions; a visit logged in 2 taps: result, then Save) |
| 12 | Automated tests cover rules 1 to 10 | Pass | The tests above. Each check has at least one unit test and one browser check, apart from check 7 |

## What the prototype cannot enforce (rule 13)

These need the server. Each place is marked `SERVER:` in the code.

1. **Server checks.** canViewCare runs in the browser. The API must run the same function on every read, list, count and search.
2. **Encryption and separate tables.** Request text, notes and safeguarding records are not encrypted, and the journal and safeguarding are not in separate tables.
3. **Other tabs and devices.** Removing access closes the screen in the same browser tab at once. Another tab or device keeps its own copy until the server pushes the change.
4. **Device and IP.** The log records the browser and system name only. The server must add the device id and never store an IP address for anonymous requests.
5. **Safety check timer.** The "visit not finished" alert runs while a care page is open. On the server it is a scheduled job.
6. **Screen lock PIN.** The PIN is a sample (1234), checked in the browser.
7. **Drafts.** Kept in memory only, never in browser storage. The server will autosave them encrypted.
8. **Alerts.** Care alerts appear only in the in-app bell. No SMS, email or push is sent.
9. **Profile links.** Sample care records use their own person ids, so the profile Care card also matches by name. The server must link by person id only.

## Decisions to note

- **Single case export (rule 12).** Built 29 Dec 2026 (`src/care/caseExport.ts`, the Export one copy card on a case's Summary). Someone named on the case asks with a reason; a senior pastor named on the case or the lead carer approves, never the person who asked; the approval lasts 24 hours and opens one watermarked copy for printing or saving as PDF. Asking, deciding and the copy are logged on the case and the copy in the view log, without content. The copy is never saved in the browser. Temporary access (cover, emergency) cannot export. Marriage and family notes are left out, since each person's notes are kept apart. There is still no bulk export. Tests: `caseExport.test.ts`. SERVER: checks all of this again and makes the file itself.
- **Journal views are not logged.** Only the owner can ever open their journal, so their own reads are not added to the audit log.
- **Media.** Approved testimonies go to the Head of Media (set in care config). There is no Media persona, so this is unit tested only.
- **Emergency numbers.** The default Ghana numbers in Settings (Police 191, Ambulance 193, Fire 192) need confirming by the church.
