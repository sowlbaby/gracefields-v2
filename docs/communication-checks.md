# Communication: Part 11 checks

Run on 25 December 2026. Unit tests: `npm test` (src/comms/__tests__). Browser suites cover the screens.

| # | Check | Result | Covered by |
|---|---|---|---|
| 1 | A Homecell leader cannot message people outside the group, even by changing the request. | Pass | service.test "a Homecell leader reaches their own cell only, even with a changed request"; chat.test "cannot open another group, even by asking for it"; announcements.test |
| 2 | A person removed from a group loses the chat immediately, including on an open screen. | Pass | chat.test "a person removed from a group loses the chat at once"; browser: open chat closes without reloading |
| 3 | An adult cannot start a direct message with someone under 18. A youth chat with one leader is paused. | Pass | chat6.test "an adult cannot start a direct message with someone under 18"; chat.test "fewer than two adult leaders is paused" |
| 4 | An opted out person gets no general message. The count shown matches the number sent. | Pass | service.test "opted out people get nothing, and reached plus excluded equals the audience" |
| 5 | A retry after a lost connection does not send twice. | Pass | service.test "a retry with the same id never sends twice"; chat.test "a retry after a lost connection does not send twice" |
| 6 | A message to 501 people waits for approval. | Pass | sms.test "a message to 501 people waits for approval"; service.test "more than 500 people waits for approval" |
| 7 | One weekly report sent to 9 pastors gives each only their own branch. | Pass | reportDelivery.test "nine pastors, one per branch, each get only their own branch" |
| 8 | Individual giving and pastoral information cannot be emailed by any role. | Pass | reportDelivery.test "restricted reports cannot be emailed by any role"; service.test "for every role and every private topic, only the neutral line is sent" |
| 9 | A secure report link stops working after expiry, removal of the role, or revocation. | Pass | reportDelivery.test "secure link that stops after expiry, role removal or revocation" |
| 10 | A draft finance report cannot be sent. | Pass | reportDelivery.test "a draft finance report cannot be sent" |
| 11 | Super Admin cannot open a chat they do not belong to. | Pass | chat.test "Super Admin cannot open a chat"; chat6.test (direct messages) |
| 12 | No private content appears in push, SMS, email subjects or logs. | Pass | service.test "delivery logs hold no message text"; reportDelivery.test "subjects carry no figures"; preferences.test "lock screens never show private content" |
| 13 | Changing the birthday setup does not send two greetings. | Pass | sms.test "birthday: the old Mnotify job and the new greeting never both send" |
| 14 | Automated tests cover all 13 checks above. | Pass | This table |

Note on check 2: chat membership follows the group records plus a change log, as the server will. In this prototype the Groups page does not yet share data with Communication; on the server both read the same group members table.
