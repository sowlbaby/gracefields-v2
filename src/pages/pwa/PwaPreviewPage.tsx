import { ReactNode, useState } from 'react';
import { CalendarDays, Church, EyeOff, HeartHandshake, Home, MessageCircle, Phone, ScanLine, ShieldCheck, User, UserRound, Users } from 'lucide-react';
import {
  ART_INFO,
  ART_NAMES,
  ActionBar,
  AppHeader,
  BottomBar,
  BottomSheet,
  Button,
  ChoiceCard,
  DateBlock,
  DayStrip,
  EmptyState,
  FeatureTile,
  FieldPattern,
  HeroCard,
  IconButton,
  Illustration,
  InnerHeader,
  OfflineBar,
  PersonRow,
  ProgressCard,
  Section,
  Sheet,
  Skeleton,
  StatusPill,
  SuccessScreen,
  TextField,
  TimelineRow,
  gutter,
} from '../../components/pwa';

/**
 * Step 2 preview: tokens, field pattern, the 16 drawings and every shared component with its states,
 * on one page for approval. Sample content only.
 */
const COLOURS: [string, string, string][] = [
  ['p-navy', '#1B2A4E', 'Main'],
  ['p-blue', '#2B4373', 'Second'],
  ['p-lemon', '#A6CE39', 'Action (navy text only)'],
  ['p-page', '#F4F6FA', 'Page'],
  ['p-card', '#FFFFFF', 'Card'],
  ['p-line', '#DDE0E6', 'Border'],
  ['p-text', '#363F48', 'Text'],
  ['p-quiet', '#5C636B', 'Quiet text'],
  ['p-on-navy-quiet', '#C9D3E8', 'Quiet text on navy'],
  ['p-soft-blue', '#E8ECF5', 'Services, attendance'],
  ['p-soft-lemon', '#F1F8E0', 'Check in, groups'],
  ['p-soft-teal', '#E1F3F1', 'Journey, classes'],
  ['p-soft-amber', '#FDF2E4', 'Events, duties'],
  ['p-soft-rose', '#FBEBEF', 'Prayer, care'],
  ['p-soft-purple', '#ECEBF9', 'Family, children'],
];

const Block = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="space-y-3 border-t border-p-line pt-7" aria-label={title} data-preview={title}>
    <h2 className="text-p-title font-bold text-p-navy">{title}</h2>
    {note && <p className="text-p-body text-p-quiet">{note}</p>}
    {children}
  </section>
);
const Tag = ({ children }: { children: ReactNode }) => <p className="text-p-label font-medium text-p-quiet">{children}</p>;

/** Every drawing made so far, with what it shows and where it goes. Tapping one jumps to it on navy. */
function ArtList() {
  return (
    <div className="[overflow-wrap:anywhere]">
      <h2 className="text-p-lead font-bold text-p-navy">All drawings ({ART_NAMES.length})</h2>
      <p className="mb-3 text-p-label font-medium text-p-quiet">From the church vector set. Files: public/illustrations/&lt;name&gt;-320.webp and -640.webp.</p>
      <ol className="space-y-2">
        {ART_NAMES.map((n, i) => (
          <li key={n}>
            <a href={`#art-${n}`} onClick={(e) => { e.preventDefault(); document.getElementById(`art-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className="flex items-center gap-3 rounded-p-ctl p-1 hover:bg-p-page">
              <span className="w-5 shrink-0 text-right text-p-label font-bold text-p-quiet">{i + 1}</span>
              <span className="shrink-0 rounded-p-ctl bg-p-soft-blue p-1"><Illustration name={n} className="h-[42px] w-[56px]" /></span>
              <span className="min-w-0">
                <span className="block text-p-label font-bold text-p-navy">{n}</span>
                <span className="block text-p-label text-p-text">{ART_INFO[n].shows}</span>
                <span className="block text-p-label text-p-quiet">Use: {ART_INFO[n].use}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

const BAR = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'services', label: 'Services', icon: CalendarDays },
  { id: 'checkin', label: 'Check in', icon: ScanLine, centre: true },
  { id: 'chat', label: 'Chat', icon: MessageCircle, badge: 3 },
  { id: 'me', label: 'Me', icon: User },
];

export function PwaPreviewPage() {
  const [tab, setTab] = useState('home');
  const [day, setDay] = useState('2026-12-27');
  const [who, setWho] = useState('team');
  const [sheet, setSheet] = useState(false);
  const days = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29'].map((iso, i) => ({ iso, busy: [0, 2, 4].includes(i) }));

  return (
    <div className="min-h-screen bg-p-page lg:pr-80" data-pwa-preview>
      <aside aria-label="All drawings" className="fixed inset-y-0 right-0 z-50 hidden w-80 overflow-y-auto border-l border-p-line bg-p-card p-4 lg:block" data-art-list="side">
        <ArtList />
      </aside>
      <AppHeader greeting="Good morning," name="Kofi Agyemang" branch="Ahodwo (Main)" initials="KA" page="Design preview" bell={3} onBell={() => setSheet(true)}>
        <div className={`mt-6 ${gutter}`}>
          <div className="mx-auto max-w-xl">
            <HeroCard tone="lemon" eyebrow="Check in is open" title="Multiplied Grace Service" detail="8:30 AM, Ahodwo" art="welcome" action={<Button tone="navy" icon={ScanLine} block={false}>Check in</Button>} />
          </div>
        </div>
      </AppHeader>

      <Sheet>
        <p className="text-p-body text-p-quiet">Design preview for approval. Sample content. Nothing here is live.</p>

        <Section title="My church">
          <div className="grid grid-cols-2 gap-3">
            <FeatureTile label="Prayer" art="praying" soft="rose" />
            <FeatureTile label="Groups" art="homecell" soft="lemon" count={2} />
            <FeatureTile label="Events" art="camp" soft="amber" />
            <FeatureTile label="Give" art="offering" soft="blue" />
            <FeatureTile label="Attendance" art="calendar" soft="blue" />
            <FeatureTile label="My card" art="checkin" soft="lemon" />
          </div>
        </Section>

        <Section title="Coming up" action={<Button tone="ghost" block={false} className="min-h-12 px-2">See all</Button>}>
          <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
            {[
              ['2026-12-27', 'Multiplied Grace Service', '8:30 AM · Main Auditorium'],
              ['2026-12-30', 'Midweek Service', '6:30 PM · Bible study first'],
              ['2027-01-02', 'Youth Camp 2027', 'Ejisu Camp Grounds · 3 days'],
            ].map(([iso, t, d]) => (
              <li key={iso} className="flex min-h-18 items-center gap-3 py-3">
                <DateBlock iso={iso} />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="text-p-lead font-semibold text-p-navy">{t}</p>
                  <p className="text-p-label font-medium text-p-quiet">{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="My journey">
          <ProgressCard title="New Members Class" done={4} total={7} next="Next: Tomorrow" />
        </Section>

        <Block title="Colours" note="Soft colours are backgrounds only; text on them is always navy. Lemon never carries text or thin icons on white.">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-2">
            {COLOURS.map(([k, hex, use]) => (
              <li key={k} className="flex items-center gap-3 rounded-p-ctl bg-p-card p-2">
                <span className="h-10 w-10 shrink-0 rounded-p-ctl border border-p-line" style={{ background: `var(--color-${k})` }} />
                <span className="min-w-0">
                  <span className="block text-p-label font-bold text-p-navy">{hex}</span>
                  <span className="block text-p-label font-medium text-p-quiet">{use}</span>
                </span>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="Type">
          <div className="space-y-1 rounded-p-card bg-p-card p-4">
            <p className="text-p-hero font-bold text-p-navy">Hero 26 bold</p>
            <p className="text-p-title font-bold text-p-navy">Page title 22 bold</p>
            <p className="text-p-lead font-semibold text-p-navy">Card title 17 semibold</p>
            <p className="text-p-body text-p-text">Body 16 regular, for reading.</p>
            <p className="text-p-label font-medium text-p-quiet">Small label 13 medium, the smallest size</p>
          </div>
        </Block>

        <Block title="Field rows" note="Fixed crops. Only on headers, hero cards, My card, success and splash screens.">
          <div className="grid grid-cols-2 gap-3">
            {(['header', 'hero', 'card', 'full'] as const).flatMap((crop) =>
              (['navy', 'lemon'] as const).map((tone) => (
                <div key={crop + tone}>
                  <div className={`relative h-28 overflow-hidden rounded-p-card ${tone === 'navy' ? 'bg-p-navy' : 'bg-p-lemon'}`}>
                    <FieldPattern tone={tone} crop={crop} />
                  </div>
                  <Tag>{crop} · {tone}</Tag>
                </div>
              )),
            )}
          </div>
        </Block>

        <div className="lg:hidden" data-art-list="inline">
          <Block title="All drawings">
            <ArtList />
          </Block>
        </div>

        {(['navy', 'lemon', 'white'] as const).map((bg) => (
          <Block key={bg} title={`Drawings on ${bg}`} note={bg === 'navy' ? 'All 16 from the church vector set (public/vector images), shown from public/illustrations.' : undefined}>
            <ul className="grid grid-cols-2 gap-3" data-art-set={bg}>
              {ART_NAMES.map((n) => (
                <li key={n} id={bg === 'navy' ? `art-${n}` : undefined} className={`rounded-p-card p-2 ${bg === 'navy' ? 'bg-p-navy' : bg === 'lemon' ? 'bg-p-lemon' : 'border border-p-line bg-p-card'}`}>
                  <Illustration name={n} label={n} large className="h-36 w-full" />
                  <p className={`px-1 text-p-label font-medium ${bg === 'navy' ? 'text-p-on-navy-quiet' : bg === 'lemon' ? 'text-p-navy' : 'text-p-quiet'}`}>{n}</p>
                </li>
              ))}
            </ul>
          </Block>
        ))}

        <Block title="Buttons" note="52px high, 16px corners. One solid lemon button per screen.">
          <div className="space-y-3">
            <Button>Check in</Button>
            <Button tone="white">Add to calendar</Button>
            <Button tone="navy">Confirm</Button>
            <Button tone="ghost">See all</Button>
            <Tag>States</Tag>
            <Button tone="white" className="scale-[0.97] bg-p-page">Pressed</Button>
            <Button tone="white" className="outline-2 outline-offset-2 outline-p-navy">Focus</Button>
            <Button disabled>Disabled</Button>
            <Button loading>Saving</Button>
            <Button tone="white">A much longer button label that wraps onto a second line without being cut off</Button>
            <div className="flex gap-2">
              <IconButton label="Call" icon={Phone} className="border border-p-line" />
              <div className="rounded-full bg-p-navy p-1"><IconButton label="Notifications" icon={HeartHandshake} onDark badge={4} /></div>
            </div>
          </div>
        </Block>

        <Block title="Fields">
          <div className="space-y-4">
            <TextField label="Phone number" placeholder="024 000 0000" inputMode="tel" />
            <TextField label="Email" hint="We only use it for statements." />
            <TextField label="Membership number" defaultValue="GFC-AH" error="That number is not right. Check your card." />
            <TextField label="Branch" defaultValue="Ahodwo (Main)" disabled />
            <TextField label="Your emergency contact's full name, as it appears on their Ghana Card" />
          </div>
        </Block>

        <Block title="Status pills" note="Always an icon and words.">
          <div className="flex flex-wrap gap-2">
            <StatusPill tone="ok">Checked in</StatusPill>
            <StatusPill tone="wait">Waiting to send</StatusPill>
            <StatusPill tone="stop">Code expired</StatusPill>
            <StatusPill tone="info">Opens at 8:00</StatusPill>
            <StatusPill tone="wait">A long status that stays on one line and is cut neatly</StatusPill>
          </div>
        </Block>

        <Block title="Hero cards" note="Navy or lemon, 168 to 200px, art cropped at the right edge.">
          <div className="space-y-3">
            <HeroCard title="You are ushering on Sunday" detail="Arrive by 7:45 AM" art="usher" action={<Button block={false}>Confirm</Button>} />
            <HeroCard title="You are in. Welcome, Kofi." detail="Midweek Service" art="checkin" />
            <HeroCard tone="lemon" title="All Night Prayer and Thanksgiving Service, Main Auditorium" detail="Friday 31 December, 10:00 PM to 5:00 AM, Ahodwo (Main)" art="church" action={<Button tone="navy" block={false}>Add to calendar</Button>} />
          </div>
        </Block>

        <Block title="Tiles">
          <div className="grid grid-cols-2 gap-3">
            <FeatureTile label="Children" art="children" soft="purple" />
            <FeatureTile label="Choir rehearsal and music team" art="choir" soft="teal" />
            <FeatureTile label="Visits" art="visit" soft="rose" count={3} />
            <FeatureTile label="Certificates" art="certificate" soft="amber" disabled />
          </div>
        </Block>

        <Block title="Schedule: day strip and timeline">
          <DayStrip days={days} active={day} onPick={setDay} />
          <div className="space-y-3">
            <TimelineRow time="7:45 AM" title="Ushers arrive" detail="Main Auditorium" soft="amber" />
            <TimelineRow time="8:30 AM" title="Multiplied Grace Service" detail="Check in opens 8:00" soft="blue" onClick={() => undefined} right={<StatusPill tone="ok">On</StatusPill>} />
            <TimelineRow time="1:00 PM" title="New Members Class, Lesson 5: Prayer and the Word" detail="Room 2" soft="teal" />
          </div>
        </Block>

        <Block title="People">
          <div className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
            <PersonRow name="Ama Boateng" detail="Visitor · 2nd visit" action={<IconButton label="Call Ama Boateng" icon={Phone} className="border border-p-line" />} />
            <PersonRow name="Nana Akosua Owusu-Mensah Adjei-Boakye" detail="Youth Ministry · joined December" action={<IconButton label="Call" icon={Phone} className="border border-p-line" />} />
          </div>
        </Block>

        <Block title="Choice cards" note="Large choices in place of small radio buttons.">
          <fieldset className="min-w-0 space-y-3">
            <legend className="sr-only">Who may see your request?</legend>
            <ChoiceCard name="who" value="team" icon={Users} title="Prayer team" detail="The church prayer team" checked={who === 'team'} onChange={() => setWho('team')} />
            <ChoiceCard name="who" value="pastors" icon={ShieldCheck} title="Pastors only" checked={who === 'pastors'} onChange={() => setWho('pastors')} />
            <ChoiceCard name="who" value="one" icon={UserRound} title="One pastor" detail="Choose who" checked={who === 'one'} onChange={() => setWho('one')} />
            <ChoiceCard name="who" value="anon" icon={EyeOff} title="Anonymous" detail="We cannot reply because we will not know who you are." checked={who === 'anon'} onChange={() => setWho('anon')} />
            <ChoiceCard name="who" value="off" icon={Church} title="Whole church" detail="Not available" checked={false} onChange={() => undefined} disabled />
          </fieldset>
        </Block>

        <Block title="Empty, loading and offline">
          <EmptyState art="calendar" title="No events this week" detail="New events show here when they are announced." action={<Button tone="white">See services</Button>} />
          <div className="space-y-2 rounded-p-card bg-p-card p-4" aria-label="Loading">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-22 w-full" />
          </div>
          <div className="overflow-hidden rounded-p-card">
            <OfflineBar updated="9:10 AM" />
          </div>
        </Block>

        <Block title="Bottom sheet">
          <Button tone="white" onClick={() => setSheet(true)}>Open a bottom sheet</Button>
        </Block>

        <Block title="Results">
          <SuccessScreen fill={false} title="You are in" detail="Multiplied Grace Service · 8:34 AM" actionLabel="Show my card" />
          <SuccessScreen fill={false} tone="lemon" tick={false} art="praying" title="Sent. Pastor will see it." actionLabel="Back to Home" />
        </Block>

        <Block title="Inner page header and bottom bar">
          <div className="overflow-hidden rounded-p-card">
            <InnerHeader title="Event details" onBack={() => undefined} />
          </div>
          <div className="overflow-hidden rounded-p-card bg-p-page pt-6">
            <BottomBar fixed={false} items={BAR} active={tab} onPick={setTab} />
          </div>
          <div className="overflow-hidden rounded-p-card">
            <ActionBar fixed={false}>
              <Button>Register</Button>
            </ActionBar>
          </div>
        </Block>
      </Sheet>

      <BottomBar items={BAR} active={tab} onPick={setTab} />
      <BottomSheet open={sheet} title="Log the call" onClose={() => setSheet(false)}>
        <fieldset className="min-w-0 space-y-3">
          <legend className="sr-only">How did it go?</legend>
          <ChoiceCard name="call" value="talked" icon={Phone} title="We talked" checked={who === 'talked'} onChange={() => setWho('talked')} />
          <ChoiceCard name="call" value="no" icon={Phone} title="No answer" checked={who === 'no'} onChange={() => setWho('no')} />
        </fieldset>
        <Button className="mt-4" onClick={() => setSheet(false)}>Save</Button>
      </BottomSheet>
    </div>
  );
}
