# Phone app drawings

All drawings made for the phone app so far. They are drawn in code (`src/components/pwa/art/scenes.tsx`) and shown with `<Illustration name="…" />`.

They will be redone in Recraft at the end. Keep the same names, so new SVGs (in `/public/illustrations`, under 15 KB each) replace these without screen changes.

Style: flat, solid colours, rounded, no outlines, gradients or shadows. Faces have no features. Palette: #1B2A4E, #2B4373, #A6CE39, #E8ECF5, #F1F8E0, #FDF2E4, white, dark brown skin tones.

Preview: `#/pwa-preview` (list on the side on wide screens).

| # | Name | What it shows | Where it is used | Size |
|---|------|---------------|------------------|------|
| 1 | `welcome` | Church door with an arch; an usher welcoming a visitor in | Welcome screen, Home hero before service, visitor first steps | under 4.5 KB |
| 2 | `homecell` | Five people in a Homecell circle, Bible on a low table | Groups tile, Join a group, Homecell pages | 7.1 KB |
| 3 | `praying` | Praying hands, palms pressed together | Prayer tile, prayer request sent, care pages | under 4.5 KB |
| 4 | `choir` | Choir singer in robe and stole with a music folder, notes | Choir and music team, rehearsals, ministry tiles | under 4.5 KB |
| 5 | `family` | Two parents and two children holding hands | My family, household requests | 6.7 KB |
| 6 | `children` | Children's class: teacher at the board, two children on small chairs | Children's ministry, child check in, teachers | 6.1 KB |
| 7 | `usher` | Usher with sash and badge showing the way, a pew beside | My duties, usher hero, desks | under 4.5 KB |
| 8 | `visit` | Home visit: an elder in her chair, a visitor reading with her | Visits, outreach, pastoral care follow up | 4.5 KB |
| 9 | `bible` | Open Bible with a ribbon | Classes, journey, Bible study, devotions | under 4.5 KB |
| 10 | `calendar` | Calendar page with one day ticked | Attendance, empty states for events and services | under 4.5 KB |
| 11 | `offering` | Church offering bag with a wooden handle | Give tile, Ways to give, giving history | under 4.5 KB |
| 12 | `checkin` | Phone with a check in tick, service QR beside it | Check in, success, My card | under 4.5 KB |
| 13 | `certificate` | Certificate with a seal and ribbons | Certificates, class completed, baptism | under 4.5 KB |
| 14 | `camp` | Camp tent with a flag, trees and ground | Events tile, camps and retreats | under 4.5 KB |
| 15 | `chat` | Two speech bubbles | Chat, announcements, empty inbox | under 4.5 KB |
| 16 | `church` | Church building: hall, tower with a cross, arched door, steps | Services, branches, splash, about the church | under 4.5 KB |

## Building blocks

- `Person` (`art/parts.tsx`): one figure; skin tones 1–4, hair (short, wrap, bun, kid, grey, puff), body (shirt, dress, robe, shorts), cloth print, head wrap, arm angles, sitting, child size, mirrored.
- `Sash`, `Stole`, `SmallBible`: extras worn or held by a figure.
- `FieldPattern` (`components/pwa/FieldPattern.tsx`): the curved field rows behind headers, hero cards, My card and success screens; navy and lemon, in header, hero, card and full crops.

## Known weak spot

- `praying`: the hands read as a shape rather than clearly as hands. First one to redo in Recraft.
