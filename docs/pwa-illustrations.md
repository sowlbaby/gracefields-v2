# Phone app illustrations

The 16 illustrations come from the church's vector set in `public/vector images/` (PNG, 1536×1024). The app does not load those large files. It loads small copies made from them:

- `public/illustrations/<name>-320.webp` for tiles and rows
- `public/illustrations/<name>-640.webp` as well, on sharp screens, for hero cards, result screens and news

Both copies are trimmed to the drawing. They load only when they come into view, and the offline worker keeps them once seen. Screens use `<Illustration name="…" />` (`src/components/pwa/Illustration.tsx`).

**To replace one:** put the new PNG in `public/vector images/`, make the two WebP copies again (same name), and change `CACHE` in `public/sw.js` so phones fetch the new files.

| # | Name | Source file | What it shows | Where it is used | 320 / 640 |
|---|------|-------------|---------------|------------------|-----------|
| 1 | `welcome` | welcome.png | An usher with a sash welcoming a woman at the open church door. | Welcome screen, Home hero before service, visitor first steps | 22 KB / 50 KB |
| 2 | `homecell` | homecell.png | Six people talking in a Homecell circle, Bible on a low table. | Groups tile, Join a group, Homecell pages | 23 KB / 55 KB |
| 3 | `praying` | praying hands.png | Praying hands, palms together, white cuffs. | Prayer tile, prayer request sent, care pages | 12 KB / 28 KB |
| 4 | `choir` | choir.png | Choir singer in a white robe and green stole, singing from a folder. | Choir and music team, rehearsals, ministry tiles | 9 KB / 21 KB |
| 5 | `family` | family.png | Mother, father, daughter and son holding hands. | My family, household requests | 28 KB / 68 KB |
| 6 | `children` | children's ministry.png | Children's class: teacher at the board, three children on stools. | Children's ministry, child check in, teachers | 26 KB / 65 KB |
| 7 | `usher` | usher.png | Usher with a green sash showing the way. | My duties, usher hero, desks | 10 KB / 23 KB |
| 8 | `visit` | home visit.png | Home visit: a visitor holding an elder’s hands on her sofa. | Visits, outreach, pastoral care follow up | 22 KB / 55 KB |
| 9 | `bible` | bible.png | Open Bible with a cross and a green ribbon. | Classes, journey, Bible study, devotions | 9 KB / 21 KB |
| 10 | `calendar` | calendar.png | Desk calendar with one day ticked. | Attendance, empty states for events and services | 14 KB / 32 KB |
| 11 | `offering` | offering.png | Navy offering bag with a cross and wooden handles. Light or lemon backgrounds only (navy parts). | Give tile, Ways to give, giving history | 9 KB / 19 KB |
| 12 | `checkin` | checkin.png | Phone with a check in tick and a QR code. | Check in, success, My card | 9 KB / 20 KB |
| 13 | `certificate` | certificate.png | Certificate with a cross and a gold seal. | Certificates, class completed, baptism | 5 KB / 12 KB |
| 14 | `camp` | camping.png | Camp tent with a green flag. | Events tile, camps and retreats | 12 KB / 28 KB |
| 15 | `chat` | chat.png | Two speech bubbles, navy and green. Light or lemon backgrounds only (navy parts). | Chat, announcements, empty inbox | 7 KB / 15 KB |
| 16 | `church` | church building.png | Church building with a green cross, arched door and steps. | Services, branches, splash, about the church | 11 KB / 25 KB |

The curved field rows behind headers and hero cards are drawn in code: `src/components/pwa/FieldPattern.tsx`.
