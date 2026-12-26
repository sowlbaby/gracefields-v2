import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Search } from 'lucide-react';
import { SCard, SoonChip } from '../../components/settings/settingsUi';
import { ApprovalPage, NewMessagePage, ScheduledPage, SentPage } from './MessagesPages';
import { AutomationsPage, TemplatesPage } from './AutomaticPages';
import { DeliveryLogPage, OutsidePage, SchedulesPage, SendReportPage } from './ReportDeliveryPages';
import { ChatPage, ModerationPage } from './ChatPage';
import { PreferencesPage, UsagePage } from './PreferencesPages';
import { AnnApprovalPage, AnnScheduledPage, CurrentPage, DraftsPage, NewAnnouncementPage, UrgentPage } from './AnnouncementsPages';
import { useSettings } from '../../context/SettingsContext';
import { accessOf, isLive } from '../../settings/access';
import { scopeName } from '../../settings/branches';
import { DemoUser } from '../../settings/types';
import { getDirectory } from '../../comms/directory';
import { audienceOptions, reachable, resolveAudience } from '../../comms/audience';
import { CommsPageDef, CommsTabDef } from '../../comms/menu';
import { preview } from '../../comms/service';
import { OptOut, useComms } from '../../comms/store';
import { Channel, CHANNEL_LABEL, CONSENT_CHANNELS, ConsentChannel, EXCLUSION_LABEL, Exclusion, Purpose, PURPOSE_LABEL, PURPOSES, Recipient } from '../../comms/types';

const SOON: Record<string, string> = {
  'automatic/active': 'Welcome, follow up, birthday and reminder messages that are on.',
  'automatic/paused': 'Automatic messages that are switched off.',
  'automatic/templates': 'Wording for automatic messages.',
};

const CHURCH_WIDE = ['general-overseer', 'head-admin'];
const fmt = (n: number) => n.toLocaleString('en-GH');
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
/** Names of children under 13 are never listed here. */
const nameOf = (r: Recipient) => (r.age !== null && r.age < 13 ? 'Child (name not shown)' : r.name);
const branchLabel = (b: Recipient['branchId']) => (b === 'hq' ? 'HQ Central' : scopeName(b));

function useUsers() {
  const { state } = useSettings();
  return useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
}

export function CommunicationPage({ tab, page }: { tab: CommsTabDef; page: CommsPageDef }) {
  const id = `${tab.id}/${page.id}`;
  if (id === 'chat/all') return <ChatPage />;
  if (id === 'chat/moderation') return <ModerationPage />;
  if (id === 'chat/preferences') return <PreferencesPage />;
  if (id === 'history/usage') return <UsagePage />;
  if (id === 'messages/audiences') return <AudiencesPage />;
  if (id === 'reports/send') return <SendReportPage />;
  if (id === 'reports/schedules') return <SchedulesPage />;
  if (id === 'reports/log') return <DeliveryLogPage />;
  if (id === 'reports/outside') return <OutsidePage />;
  if (id === 'announcements/published') return <CurrentPage />;
  if (id === 'announcements/new') return <NewAnnouncementPage />;
  if (id === 'announcements/scheduled') return <AnnScheduledPage />;
  if (id === 'announcements/drafts') return <DraftsPage />;
  if (id === 'announcements/approval') return <AnnApprovalPage />;
  if (id === 'announcements/urgent') return <UrgentPage />;
  if (id === 'messages/new') return <NewMessagePage />;
  if (id === 'messages/sent') return <SentPage />;
  if (id === 'messages/scheduled') return <ScheduledPage />;
  if (id === 'messages/approval') return <ApprovalPage />;
  if (id === 'automatic/active') return <AutomationsPage on />;
  if (id === 'automatic/paused') return <AutomationsPage on={false} />;
  if (id === 'automatic/templates') return <TemplatesPage />;
  if (id === 'history/all') return <AllMessagesPage />;
  if (id === 'history/failed') return <FailedPage />;
  if (id === 'history/opt-outs') return <OptOutsPage />;
  return (
    <SCard>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[18px] font-bold text-[#1B2A4E]">{tab.id === 'chat' ? 'Chat' : page.label}</h1>
        <SoonChip />
      </div>
      <p className="mt-2 text-[14px] text-[#5C636B]">{SOON[id] ?? 'This page is on its way.'}</p>
    </SCard>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-bold transition-colors ${on ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48] hover:bg-[#F4F6FA]'}`}>
      {children}
    </button>
  );
}

const selectClass = 'h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';

/** M4: who is in a list now, and who is left out and why. */
function AudiencesPage() {
  const { user, env } = useComms();
  const users = useUsers();
  const dir = getDirectory();
  const options = useMemo(() => audienceOptions(user, dir), [user, dir]);
  const [pick, setPick] = useState(0);
  const [channels, setChannels] = useState<Channel[]>(['sms']);
  const [purpose, setPurpose] = useState<Purpose>('service');
  const option = options[Math.min(pick, options.length - 1)];
  const result = useMemo(() => (option && channels.length ? preview({ senderId: user.id, kind: 'general', purpose, channels, audience: option.audience, body: 'Preview' }, env()) : null), [option, channels, purpose, user.id, env]);
  const people = useMemo(() => {
    if (!option) return [];
    const r = resolveAudience(option.audience, user, dir, users);
    return r.ok ? r.recipients : [];
  }, [option, user, dir, users]);
  if (!option) return <SCard title="Audiences"><p className="text-[14px] text-[#5C636B]">There is nobody you can send to.</p></SCard>;
  const excluded = Object.entries(result?.excluded ?? {}).filter(([, v]) => v) as [Exclusion, number][];
  const toggle = (c: Channel) => setChannels((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));

  return (
    <>
      <SCard title="Choose a list">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-[#363F48]">Audience</span>
            <select value={pick} onChange={(e) => setPick(Number(e.target.value))} className={selectClass} data-audience-select>
              {options.map((o, i) => (
                <option key={i} value={i}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-[#363F48]">Purpose</span>
            <select value={purpose} onChange={(e) => setPurpose(e.target.value as Purpose)} className={selectClass}>
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {PURPOSE_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-[13px] font-bold text-[#363F48]">Channels</legend>
          <div className="flex flex-wrap gap-2">
            {(['sms', 'email', 'whatsapp', 'push', 'in-app'] as Channel[]).map((c) => (
              <Chip key={c} on={channels.includes(c)} onClick={() => toggle(c)}>
                {CHANNEL_LABEL[c]}
              </Chip>
            ))}
          </div>
        </fieldset>
      </SCard>

      <div className="grid gap-6 md:grid-cols-2">
        <SCard>
          <p className="text-[13px] font-bold text-[#5C636B]">Will reach</p>
          <p className="mt-1 text-[32px] font-extrabold text-[#1B2A4E]" data-reach>
            {channels.length ? `${fmt(result?.reached ?? 0)} people` : 'Choose a channel'}
          </p>
          <p className="mt-1 text-[13px] text-[#5C636B]">Out of {fmt(people.length)} in the list today. Lists update by themselves.</p>
          {result?.error && (
            <p role="alert" className="mt-3 flex items-start gap-2 rounded-[12px] bg-[#FDECEA] px-3 py-2 text-[13px] font-semibold text-[#A23B2C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {result.error}
            </p>
          )}
          {result?.warnings.map((w) => (
            <p key={w} className="mt-3 flex items-start gap-2 rounded-[12px] bg-[#FFF6E5] px-3 py-2 text-[13px] font-semibold text-[#8A5A00]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {w}
            </p>
          ))}
        </SCard>
        <SCard title="Left out">
          {excluded.length === 0 ? (
            <p className="text-[14px] text-[#5C636B]">Nobody is left out.</p>
          ) : (
            <ul className="space-y-2" data-excluded>
              {excluded.map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 text-[14px]">
                  <span className="text-[#363F48]">{EXCLUSION_LABEL[k]}</span>
                  <span className="font-bold tabular-nums text-[#1B2A4E]">{fmt(v)}</span>
                </li>
              ))}
            </ul>
          )}
        </SCard>
      </div>

      <SCard title="Who is in the list now">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#DDE0E6] text-left text-[#5C636B]">
                <th className="py-2 pr-3 font-bold">Name</th>
                <th className="py-2 pr-3 font-bold">Branch</th>
                <th className="py-2 pr-3 font-bold">Type</th>
                <th className="py-2 font-bold">Can get</th>
              </tr>
            </thead>
            <tbody>
              {people.slice(0, 20).map((r) => (
                <tr key={r.key} className="border-b border-[#EEF0F3]">
                  <td className="py-2 pr-3 font-semibold text-[#1B2A4E]">{nameOf(r)}</td>
                  <td className="py-2 pr-3 text-[#363F48]">{branchLabel(r.branchId)}</td>
                  <td className="py-2 pr-3 text-[#363F48]">{r.kind === 'staff' ? 'Staff' : r.kind === 'visitor' ? 'Visitor' : 'Member'}</td>
                  <td className="py-2 text-[#363F48]">{[r.phone && 'SMS', r.email && 'Email', r.hasApp && 'App'].filter(Boolean).join(', ') || 'Nothing on file'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {people.length > 20 && <p className="mt-3 text-[13px] text-[#5C636B]">Showing 20 of {fmt(people.length)}.</p>}
      </SCard>
    </>
  );
}

function useVisibleCampaigns() {
  const { store, user } = useComms();
  const wide = user.assignments.some((a) => isLive(a) && CHURCH_WIDE.includes(a.roleId));
  return { campaigns: store.log.campaigns.filter((c) => wide || c.senderId === user.id), store, wide };
}

const STATUS_TONE: Record<string, string> = { Sent: 'bg-[#E6F4EA] text-[#2F7D4F]', Waiting: 'bg-[#E8ECF5] text-[#2B4373]', 'Needs approval': 'bg-[#FFF6E5] text-[#8A5A00]', Rejected: 'bg-[#FDECEA] text-[#A23B2C]', Failed: 'bg-[#FDECEA] text-[#A23B2C]' };
const Pill = ({ s }: { s: string }) => <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-bold ${STATUS_TONE[s] ?? 'bg-[#ECEEF2] text-[#363F48]'}`}>{s}</span>;

function AllMessagesPage() {
  const { campaigns, store, wide } = useVisibleCampaigns();
  return (
    <SCard title="All messages">
      <p className="-mt-2 mb-4 text-[13px] text-[#5C636B]">{wide ? 'Every message sent across the church.' : 'Messages you sent.'} Message text is kept with the message, never in the delivery log.</p>
      {campaigns.length === 0 ? (
        <p className="text-[14px] text-[#5C636B]">No messages yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]" data-campaigns>
            <thead>
              <tr className="border-b border-[#DDE0E6] text-left text-[#5C636B]">
                <th className="py-2 pr-3 font-bold">When</th>
                <th className="py-2 pr-3 font-bold">From</th>
                <th className="py-2 pr-3 font-bold">To</th>
                <th className="py-2 pr-3 font-bold">Channels</th>
                <th className="py-2 pr-3 text-right font-bold">Reached</th>
                <th className="py-2 pr-3 text-right font-bold">Left out</th>
                <th className="py-2 pr-3 text-right font-bold">Failed</th>
                <th className="py-2 font-bold">Status</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => {
                const failed = store.log.deliveries.filter((d) => d.campaignId === c.id && d.status === 'Failed').length;
                return (
                  <tr key={c.id} className="border-b border-[#EEF0F3] align-top">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-[#363F48]">{when(c.createdAt)}</td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{c.senderName}</td>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold text-[#1B2A4E]">{c.audienceLabel}</span>
                      <span className="mt-0.5 block max-w-[280px] truncate text-[12px] text-[#5C636B]" title={c.body}>
                        {c.subject ? `${c.subject}: ` : ''}
                        {c.body}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{c.channels.map((ch) => CHANNEL_LABEL[ch]).join(', ')}</td>
                    <td className="py-2.5 pr-3 text-right font-bold tabular-nums text-[#1B2A4E]">{fmt(c.recipients)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-[#363F48]" title={Object.entries(c.excluded).map(([k, v]) => `${EXCLUSION_LABEL[k as Exclusion]}: ${v}`).join('\n')}>
                      {fmt(Object.values(c.excluded).reduce((a, b) => a + (b ?? 0), 0))}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-[#363F48]">{failed ? fmt(failed) : '·'}</td>
                    <td className="py-2.5">
                      <span className="flex flex-wrap gap-1">
                        <Pill s={c.status} />
                        {c.test && <span className="inline-flex rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[12px] font-bold text-[#3E5A0E]">Test</span>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SCard>
  );
}

/** M5 fix list: failed numbers and emails, linked to the person's profile. */
function FailedPage() {
  const { campaigns, store } = useVisibleCampaigns();
  const dir = getDirectory();
  const ids = new Set(campaigns.map((c) => c.id));
  const failed = store.log.deliveries.filter((d) => d.status === 'Failed' && ids.has(d.campaignId));
  return (
    <SCard title="Failed">
      <p className="-mt-2 mb-4 text-[13px] text-[#5C636B]">Fix the number or email on the person’s profile. Until then they are left out of new messages.</p>
      {failed.length === 0 ? (
        <p className="text-[14px] text-[#5C636B]">Nothing failed.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-[13px]" data-failed>
            <thead>
              <tr className="border-b border-[#DDE0E6] text-left text-[#5C636B]">
                <th className="py-2 pr-3 font-bold">When</th>
                <th className="py-2 pr-3 font-bold">Person</th>
                <th className="py-2 pr-3 font-bold">Branch</th>
                <th className="py-2 pr-3 font-bold">Channel</th>
                <th className="py-2 pr-3 font-bold">Reason</th>
                <th className="py-2 font-bold">Fix</th>
              </tr>
            </thead>
            <tbody>
              {failed.map((d) => {
                const r = dir.byKey.get(d.recipientKey);
                return (
                  <tr key={d.key} className="border-b border-[#EEF0F3]">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-[#363F48]">{when(d.at)}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#1B2A4E]">{r ? nameOf(r) : 'Removed'}</td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{r ? branchLabel(r.branchId) : ''}</td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{CHANNEL_LABEL[d.channel]}</td>
                    <td className="py-2.5 pr-3 text-[#A23B2C]">{d.error}</td>
                    <td className="py-2.5">
                      <Link to="/people" className="inline-flex min-h-[44px] items-center font-bold text-[#2B4373] underline-offset-2 hover:underline">
                        Open profile
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SCard>
  );
}

function OptOutsPage() {
  const { store, user, write } = useComms();
  const users = useUsers();
  const dir = getDirectory();
  const allowed = useMemo(() => reachable(user, dir, users), [user, dir, users]);
  const [q, setQ] = useState('');
  const [who, setWho] = useState<Recipient | null>(null);
  const [channel, setChannel] = useState<ConsentChannel>('sms');
  const [purpose, setPurpose] = useState<Purpose | 'all'>('all');
  const [done, setDone] = useState<string | null>(null);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return dir.all.filter((r) => allowed.has(r.key) && (r.age === null || r.age >= 13) && r.name.toLowerCase().includes(t)).slice(0, 8);
  }, [q, dir, allowed]);
  const mine = store.optOuts.filter((o) => allowed.has(o.key));
  // Opted out of at least one purpose, among the people this user can reach.
  const counts = useMemo(() => {
    const c: Record<ConsentChannel, number> = { sms: 0, email: 0, whatsapp: 0, push: 0 };
    const recorded = new Set(store.optOuts.map((o) => `${o.key}:${o.channel}`));
    for (const k of allowed) {
      const cons = dir.consent.get(k);
      for (const ch of CONSENT_CHANNELS) if (recorded.has(`${k}:${ch}`) || (cons && PURPOSES.some((p) => !cons[ch][p]))) c[ch]++;
    }
    return c;
  }, [allowed, dir, store.optOuts]);

  const save = () => {
    if (!who) return;
    const o: OptOut = { id: `oo-${Date.now()}`, key: who.key, channel, purpose, by: user.name, at: new Date().toISOString(), how: 'Recorded by staff' };
    write({ ...store, optOuts: [o, ...store.optOuts] });
    setDone(`${who.name} will get no ${purpose === 'all' ? '' : `${PURPOSE_LABEL[purpose].toLowerCase()} `}${CHANNEL_LABEL[channel]} messages.`);
    setWho(null);
    setQ('');
  };

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4" data-optout-counts>
        {CONSENT_CHANNELS.map((ch) => (
          <SCard key={ch}>
            <p className="text-[13px] font-bold text-[#5C636B]">{CHANNEL_LABEL[ch]}</p>
            <p className="mt-1 text-[28px] font-extrabold text-[#1B2A4E]">{fmt(counts[ch])}</p>
            <p className="text-[12.5px] text-[#5C636B]">opted out of something</p>
          </SCard>
        ))}
      </div>

      <SCard title="Record an opt out">
        <p className="-mt-2 mb-4 text-[13px] text-[#5C636B]">When someone asks in person or by phone. Login codes and safety alerts still reach them.</p>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="relative md:col-span-1">
            <label htmlFor="oo-person" className="mb-1.5 block text-[13px] font-bold text-[#363F48]">
              Person
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" aria-hidden="true" />
              <input
                id="oo-person"
                value={who ? who.name : q}
                onChange={(e) => {
                  setWho(null);
                  setQ(e.target.value);
                  setDone(null);
                }}
                placeholder="Type a name"
                autoComplete="off"
                className={`${selectClass} pl-9`}
              />
            </div>
            {!who && matches.length > 0 && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-[12px] border border-[#D3D8E0] bg-white shadow-lg">
                {matches.map((r) => (
                  <li key={r.key}>
                    <button type="button" onClick={() => setWho(r)} className="flex min-h-[44px] w-full items-center justify-between px-3 text-left text-[13.5px] hover:bg-[#F4F6FA]">
                      <span className="font-semibold text-[#1B2A4E]">{r.name}</span>
                      <span className="text-[12px] text-[#5C636B]">{branchLabel(r.branchId)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-[#363F48]">Channel</span>
            <select value={channel} onChange={(e) => setChannel(e.target.value as ConsentChannel)} className={selectClass}>
              {CONSENT_CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {CHANNEL_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-[#363F48]">For</span>
            <select value={purpose} onChange={(e) => setPurpose(e.target.value as Purpose | 'all')} className={selectClass}>
              <option value="all">Everything</option>
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {PURPOSE_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" disabled={!who} onClick={save} className="inline-flex h-11 items-center rounded-full bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] disabled:opacity-50">
            Record opt out
          </button>
          {done && (
            <p role="status" className="text-[13px] font-semibold text-[#2F7D4F]">
              {done}
            </p>
          )}
        </div>
      </SCard>

      <SCard title="Recorded opt outs">
        {mine.length === 0 ? (
          <p className="text-[14px] text-[#5C636B]">None recorded yet. Opt outs from links and email unsubscribes appear here too.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-[13px]" data-optouts>
              <thead>
                <tr className="border-b border-[#DDE0E6] text-left text-[#5C636B]">
                  <th className="py-2 pr-3 font-bold">Person</th>
                  <th className="py-2 pr-3 font-bold">Channel</th>
                  <th className="py-2 pr-3 font-bold">For</th>
                  <th className="py-2 pr-3 font-bold">How</th>
                  <th className="py-2 pr-3 font-bold">By</th>
                  <th className="py-2 font-bold">When</th>
                </tr>
              </thead>
              <tbody>
                {mine.map((o) => (
                  <tr key={o.id} className="border-b border-[#EEF0F3]">
                    <td className="py-2.5 pr-3 font-semibold text-[#1B2A4E]">{dir.byKey.get(o.key)?.name ?? 'Removed'}</td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{CHANNEL_LABEL[o.channel]}</td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{o.purpose === 'all' ? 'Everything' : PURPOSE_LABEL[o.purpose]}</td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{o.how}</td>
                    <td className="py-2.5 pr-3 text-[#363F48]">{o.by}</td>
                    <td className="py-2.5 whitespace-nowrap text-[#363F48]">{when(o.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SCard>
    </>
  );
}
