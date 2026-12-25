import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, FileText, Image as ImageIcon, Mail, Pin, Smartphone, Star } from 'lucide-react';
import { SCard } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { getDirectory } from '../../comms/directory';
import { audienceOptions } from '../../comms/audience';
import {
  Announcement,
  AnnouncementInput,
  announcementPath,
  BODY_MAX,
  canDecideAnnouncement,
  confirmRead,
  copyPreview,
  decideAnnouncement,
  hasConfirmed,
  hasRead,
  isCurrent,
  keyOf,
  LINK_LABEL,
  LinkKind,
  markRead,
  needsApproval,
  remind,
  results,
  sendUrgent,
  sortForFeed,
  submit,
  TITLE_MAX,
  visibleTo,
} from '../../comms/announcements';
import { record } from '../../comms/service';
import { readComms, useComms } from '../../comms/store';
import { Audience, Channel, SendResult } from '../../comms/types';

const fmt = (n: number) => n.toLocaleString('en-GH');
const ghs = (n: number) => `GHS ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Accra' });
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
const field = 'h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const primary = 'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] disabled:opacity-50';
const ghost = 'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#D3D8E0] bg-white px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50';
/** Accra is UTC+0, so the local picker value is read as UTC. */
const fromPicker = (v: string) => (v ? new Date(`${v}${v.length === 10 ? 'T23:59' : ''}:00Z`).toISOString() : undefined);
const toPicker = (iso?: string, dateOnly = false) => (iso ? iso.slice(0, dateOnly ? 10 : 16) : '');

const Label = ({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-bold text-[#363F48]">
    {children}
  </label>
);

function Warn({ children, tone = 'amber' }: { children: React.ReactNode; tone?: 'amber' | 'red' }) {
  return (
    <p role={tone === 'red' ? 'alert' : undefined} className={`flex items-start gap-2 rounded-[12px] px-3 py-2 text-[13px] font-semibold ${tone === 'red' ? 'bg-[#FDECEA] text-[#A23B2C]' : 'bg-[#FFF6E5] text-[#8A5A00]'}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="text-[13.5px] font-semibold text-[#2B4373]">
    {children}
  </p>
);

/** Save the changed announcements, and any copies the service sent. */
function saveAll(write: (s: ReturnType<typeof readComms>) => void, next: Announcement, result?: SendResult) {
  const s = readComms();
  const has = s.announcements.some((a) => a.id === next.id);
  write({ ...s, announcements: has ? s.announcements.map((a) => (a.id === next.id ? next : a)) : [next, ...s.announcements], log: result ? record(s.log, result) : s.log });
}

function Chips({ a }: { a: Announcement }) {
  return (
    <span className="flex flex-wrap gap-1">
      {a.urgent && <span className="inline-flex items-center rounded-full bg-[#FDECEA] px-2.5 py-0.5 text-[12px] font-bold text-[#A23B2C]">Urgent</span>}
      {a.pinned && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#1B2A4E] px-2.5 py-0.5 text-[12px] font-bold text-[#A6CE39]">
          <Pin className="h-3 w-3" aria-hidden="true" /> Pinned
        </span>
      )}
      {a.important && !a.urgent && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6E5] px-2.5 py-0.5 text-[12px] font-bold text-[#8A5A00]">
          <Star className="h-3 w-3" aria-hidden="true" /> Important
        </span>
      )}
    </span>
  );
}

/** N1 and N4: one announcement, with results for its author. */
function AnnouncementCard({ a, children }: { a: Announcement; children?: React.ReactNode }) {
  const { user, write, env } = useComms();
  const dir = getDirectory();
  const me = keyOf(user, dir);
  const mine = a.authorId === user.id;
  const reached = a.recipients.includes(me);
  const [msg, setMsg] = useState<string | null>(null);
  const r = results(a);

  // Opening the list counts as reading it.
  useEffect(() => {
    if (reached && a.status === 'Published' && !hasRead(a, me)) saveAll(write, markRead(a, me, new Date().toISOString()));
  }, [reached, a, me, write]);

  return (
    <SCard>
      <article data-announcement={a.id}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[#1B2A4E]">{a.title}</h2>
            <p className="text-[12.5px] text-[#5C636B]">
              {a.audienceLabel} · {a.authorName} · {a.status === 'Scheduled' ? `publishes ${when(a.publishAt)}` : day(a.publishAt)}
              {a.expiresAt ? ` · until ${day(a.expiresAt)}` : ''}
            </p>
          </div>
          <Chips a={a} />
        </div>
        <p className="mt-3 whitespace-pre-wrap text-[14px] text-[#363F48]">{a.body}</p>
        {(a.attachment || a.link) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {a.attachment && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F4F6FA] px-3 text-[12.5px] font-semibold text-[#363F48]">
                {a.attachment.kind === 'image' ? <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> : <FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                {a.attachment.name}
              </span>
            )}
            {a.link && (
              <Link to={a.link.path} className="inline-flex h-11 items-center rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white">
                {a.link.label}
              </Link>
            )}
          </div>
        )}
        {reached && a.confirm && a.status === 'Published' && (
          <div className="mt-3">
            {hasConfirmed(a, me) ? (
              <p className="text-[13px] font-semibold text-[#3E5A0E]">You confirmed you have read this.</p>
            ) : (
              <button type="button" onClick={() => saveAll(write, confirmRead(a, me, new Date().toISOString()))} className={ghost}>
                I have read this
              </button>
            )}
          </div>
        )}
        {mine && a.status === 'Published' && (
          <div className="mt-4 rounded-[14px] bg-[#F4F6FA] p-4" data-results>
            <dl className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              {[
                ['Reached', r.reached],
                ['Read', r.read],
                ['Confirmed', a.confirm ? r.confirmed : null],
                ['Not read', r.notRead],
              ].map(([l, v]) =>
                v === null ? null : (
                  <div key={l as string}>
                    <dt className="font-bold text-[#5C636B]">{l}</dt>
                    <dd className="text-[18px] font-extrabold text-[#1B2A4E]">{fmt(v as number)}</dd>
                  </div>
                ),
              )}
            </dl>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white" aria-hidden="true">
              <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${Math.round(r.rate * 100)}%` }} />
            </div>
            <p className="mt-1 text-[12.5px] text-[#5C636B]">{Math.round(r.rate * 100)}% read</p>
            {isCurrent(a, new Date().toISOString()) && r.notRead > 0 && (
              <button
                type="button"
                disabled={!!a.remindedAt}
                onClick={() => {
                  const out = remind(a, user, env());
                  if (out.ok) saveAll(write, out.announcement, out.result);
                  setMsg(out.ok ? `Reminder sent to ${fmt(out.result.reached)} people in the app.` : out.error);
                }}
                className={`${ghost} mt-3`}
              >
                {a.remindedAt ? `Reminded ${day(a.remindedAt)}` : 'Remind those who have not read'}
              </button>
            )}
          </div>
        )}
        {msg && <div className="mt-2"><Note>{msg}</Note></div>}
        {children}
      </article>
    </SCard>
  );
}

export function CurrentPage() {
  const { store, user } = useComms();
  const dir = getDirectory();
  const now = new Date().toISOString();
  const list = sortForFeed(visibleTo(store.announcements, user, dir).filter((a) => isCurrent(a, now)));
  const ended = visibleTo(store.announcements, user, dir).filter((a) => a.authorId === user.id && a.status === 'Published' && !isCurrent(a, now));
  return (
    <div className="space-y-6" data-current>
      {!list.length && (
        <SCard title="Current">
          <p className="text-[14px] text-[#5C636B]">No announcements right now.</p>
        </SCard>
      )}
      {list.map((a) => (
        <AnnouncementCard key={a.id} a={a} />
      ))}
      {ended.length > 0 && (
        <>
          <h2 className="pt-2 text-[14px] font-bold text-[#5C636B]">Ended</h2>
          {ended.map((a) => (
            <AnnouncementCard key={a.id} a={a} />
          ))}
        </>
      )}
    </div>
  );
}

const CHANNELS: { id: Channel; label: string }[] = [
  { id: 'push', label: 'Push' },
  { id: 'sms', label: 'SMS' },
  { id: 'email', label: 'Email' },
];

/** N2: write, preview, then publish, schedule or send for approval. */
export function NewAnnouncementPage() {
  const { user, env, store, write } = useComms();
  const { state } = useSettings();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const dir = getDirectory();
  const options = useMemo(() => audienceOptions(user, dir), [user, dir]);
  const draft = store.announcements.find((a) => a.id === params.get('id') && a.authorId === user.id && (a.status === 'Draft' || a.status === 'Rejected'));
  const [title, setTitle] = useState(draft?.title ?? '');
  const [body, setBody] = useState(draft?.body ?? '');
  const [pick, setPick] = useState(() => String(Math.max(0, draft ? options.findIndex((o) => JSON.stringify(o.audience) === JSON.stringify(draft.audience)) : 0)));
  const [link, setLink] = useState<LinkKind | ''>(draft?.link?.kind ?? '');
  const [publishAt, setPublishAt] = useState(toPicker(draft?.publishAt && draft.publishAt > new Date().toISOString() ? draft.publishAt : undefined));
  const [expiresAt, setExpiresAt] = useState(toPicker(draft?.expiresAt, true));
  const [pinned, setPinned] = useState(draft?.pinned ?? false);
  const [important, setImportant] = useState(draft?.important ?? false);
  const [confirm, setConfirm] = useState(draft?.confirm ?? false);
  const [attachment, setAttachment] = useState<Announcement['attachment']>(draft?.attachment);
  const [alsoSend, setAlsoSend] = useState<Channel[]>(draft?.alsoSend ?? []);
  const [error, setError] = useState<string | null>(null);

  const audience: Audience | undefined = options[Number(pick)]?.audience;
  const input: AnnouncementInput | null = audience ? { title, body, audience, publishAt: fromPicker(publishAt), expiresAt: fromPicker(expiresAt), pinned, important, confirm, link: link || undefined, attachment, alsoSend } : null;
  const copies = useMemo(() => (input ? copyPreview(input, user, env()) : null), [input?.title, input?.body, JSON.stringify(input?.audience), alsoSend.join(), user, env]); // eslint-disable-line react-hooks/exhaustive-deps
  const approval = audience ? needsApproval(audience) : false;
  const later = !!publishAt && fromPicker(publishAt)! > new Date().toISOString();

  if (!options.length) {
    return (
      <SCard title="New announcement">
        <p className="text-[14px] text-[#5C636B]">Your role does not post announcements.</p>
      </SCard>
    );
  }

  const go = (asDraft: boolean) => {
    if (!input) return;
    const out = submit(input, user, env(), { draft: asDraft, id: draft?.id, path: announcementPath(state) });
    if (!out.ok) return setError(out.error);
    saveAll(write, out.announcement, out.result);
    const s = out.announcement.status;
    navigate(`/communication/announcements${s === 'Draft' ? '/drafts' : s === 'Needs approval' ? '/approval' : s === 'Scheduled' ? '/scheduled' : ''}`);
  };

  const label = approval ? 'Send for approval' : later ? 'Schedule' : 'Publish';
  const shown = { title: title || 'Title', body: body || 'Your message', link: link ? LINK_LABEL[link] : null };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_minmax(0,340px)]">
      <SCard title="New announcement">
        <div className="space-y-4" data-new-announcement>
          <div>
            <Label htmlFor="an-title">Title</Label>
            <input id="an-title" value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} className={field} />
            <p className="mt-1 text-right text-[12px] text-[#5C636B]">
              {title.length}/{TITLE_MAX}
            </p>
          </div>
          <div>
            <Label htmlFor="an-body">Message</Label>
            <textarea id="an-body" rows={4} value={body} maxLength={BODY_MAX} onChange={(e) => setBody(e.target.value)} className="w-full rounded-[12px] border border-[#D3D8E0] bg-white p-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
            <p className="mt-1 text-right text-[12px] text-[#5C636B]">
              {body.length}/{BODY_MAX}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="an-aud">Who</Label>
              <select id="an-aud" value={pick} onChange={(e) => setPick(e.target.value)} className={field}>
                {options.map((o, i) => (
                  <option key={i} value={String(i)}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="an-link">Button</Label>
              <select id="an-link" value={link} onChange={(e) => setLink(e.target.value as LinkKind | '')} className={field}>
                <option value="">No button</option>
                {(Object.keys(LINK_LABEL) as LinkKind[]).map((k) => (
                  <option key={k} value={k}>
                    {LINK_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="an-at">Publish (Accra time)</Label>
              <input id="an-at" type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} className={field} />
              <p className="mt-1 text-[12px] text-[#5C636B]">Leave empty to publish now.</p>
            </div>
            <div>
              <Label htmlFor="an-exp">Expires</Label>
              <input id="an-exp" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={field} />
              <p className="mt-1 text-[12px] text-[#5C636B]">It leaves the Dashboard and member app after this day.</p>
            </div>
          </div>
          <div>
            <Label htmlFor="an-file">Image or document</Label>
            <input
              id="an-file"
              type="file"
              accept="image/*,.pdf,.doc,.docx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setAttachment(f ? { name: f.name, kind: f.type.startsWith('image/') ? 'image' : 'document' } : undefined);
              }}
              className="block w-full text-[13px] text-[#363F48] file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-[#E8ECF5] file:px-4 file:font-bold file:text-[#1B2A4E]"
            />
            {attachment && <p className="mt-1 text-[12.5px] text-[#5C636B]">Attached: {attachment.name}</p>}
          </div>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-bold text-[#363F48]">Options</legend>
            <div className="flex flex-wrap gap-4">
              {(
                [
                  ['Pin', pinned, setPinned],
                  ['Important', important, setImportant],
                  ['Ask people to confirm they have read it', confirm, setConfirm],
                ] as [string, boolean, (v: boolean) => void][]
              ).map(([l, v, set]) => (
                <label key={l} className="inline-flex min-h-[44px] items-center gap-2 text-[13.5px] font-semibold text-[#363F48]">
                  <input type="checkbox" checked={v} onChange={(e) => set(e.target.checked)} className="h-5 w-5 accent-[#2B4373]" />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-bold text-[#363F48]">Also send by</legend>
            <div className="flex flex-wrap items-center gap-4">
              {CHANNELS.map((c) => (
                <label key={c.id} className="inline-flex min-h-[44px] items-center gap-2 text-[13.5px] font-semibold text-[#363F48]">
                  <input type="checkbox" checked={alsoSend.includes(c.id)} onChange={(e) => setAlsoSend(e.target.checked ? [...alsoSend, c.id] : alsoSend.filter((x) => x !== c.id))} className="h-5 w-5 accent-[#2B4373]" />
                  {c.label}
                </label>
              ))}
            </div>
            {copies && (
              <p className="mt-2 text-[13px] text-[#363F48]" data-copy-cost>
                {copies.ok ? `${fmt(copies.reached)} people get a copy${copies.campaign?.credits ? ` · ${fmt(copies.campaign.credits)} SMS credits · ${ghs(copies.campaign.costGhs)}` : ''}.` : copies.error}
              </p>
            )}
            {copies?.ok && copies.warnings.map((w) => <div key={w} className="mt-2"><Warn>{w}</Warn></div>)}
          </fieldset>
          {approval && <p className="text-[13px] text-[#5C636B]">This goes to {audience?.kind === 'church' ? 'the General Overseer' : 'the Resident Pastor'} to approve first, unless that is you.</p>}
          {error && <Warn tone="red">{error}</Warn>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => go(true)} disabled={!title.trim()} className={ghost}>
              Save draft
            </button>
            <button type="button" onClick={() => go(false)} disabled={!title.trim() || !body.trim()} className={primary} data-publish>
              {label}
            </button>
          </div>
        </div>
      </SCard>
      <div className="space-y-6">
        <SCard title="Phone preview">
          <div className="rounded-[24px] border-4 border-[#1B2A4E] bg-[#F4F6FA] p-3" data-phone-preview>
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#5C636B]">
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> Gracefields app
            </p>
            <div className="mt-2 rounded-[16px] bg-white p-3">
              {(pinned || important) && <p className="mb-1 text-[11px] font-bold text-[#8A5A00]">{[pinned && 'Pinned', important && 'Important'].filter(Boolean).join(' · ')}</p>}
              <p className="text-[14px] font-bold text-[#1B2A4E]">{shown.title}</p>
              <p className="mt-1 whitespace-pre-wrap text-[13px] text-[#363F48]">{shown.body}</p>
              {attachment && <p className="mt-2 text-[12px] text-[#5C636B]">📎 {attachment.name}</p>}
              {shown.link && <span className="mt-2 inline-flex h-9 items-center rounded-full bg-[#1B2A4E] px-4 text-[12px] font-bold text-white">{shown.link}</span>}
              {confirm && <span className="mt-2 ml-2 inline-flex h-9 items-center rounded-full border border-[#D3D8E0] px-4 text-[12px] font-bold text-[#1B2A4E]">I have read this</span>}
            </div>
          </div>
        </SCard>
        <SCard title="Email preview">
          <div className="rounded-[14px] border border-[#D3D8E0] bg-white" data-email-preview>
            <p className="flex items-center gap-1.5 border-b border-[#E3E7EE] px-3 py-2 text-[12px] text-[#5C636B]">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" /> {shown.title}
            </p>
            <div className="p-3">
              <p className="text-[12px] font-bold text-[#2B4373]">Gracefields Chapel</p>
              <p className="mt-2 whitespace-pre-wrap text-[13px] text-[#363F48]">{shown.body}</p>
              {shown.link && <span className="mt-3 inline-flex h-9 items-center rounded-full bg-[#A6CE39] px-4 text-[12px] font-bold text-[#1B2A4E]">{shown.link}</span>}
              <p className="mt-3 text-[11px] text-[#8A919A]">Unsubscribe from general news</p>
            </div>
          </div>
        </SCard>
      </div>
    </div>
  );
}

export function AnnScheduledPage() {
  const { store, user, write } = useComms();
  const [msg, setMsg] = useState<string | null>(null);
  const list = store.announcements.filter((a) => a.status === 'Scheduled' && (a.authorId === user.id || visibleTo([a], user, getDirectory()).length));
  return (
    <div className="space-y-6" data-ann-scheduled>
      {msg && <Note>{msg}</Note>}
      {!list.length && (
        <SCard title="Scheduled">
          <p className="text-[14px] text-[#5C636B]">Nothing scheduled.</p>
        </SCard>
      )}
      {list.map((a) => (
        <AnnouncementCard key={a.id} a={a}>
          {a.authorId === user.id && (
            <button
              type="button"
              onClick={() => {
                saveAll(write, { ...a, status: 'Draft' });
                setMsg('Moved back to drafts. It will not publish.');
              }}
              className={`${ghost} mt-3`}
            >
              Stop and move to drafts
            </button>
          )}
        </AnnouncementCard>
      ))}
    </div>
  );
}

export function DraftsPage() {
  const { store, user, write } = useComms();
  const navigate = useNavigate();
  const list = store.announcements.filter((a) => a.authorId === user.id && (a.status === 'Draft' || a.status === 'Rejected'));
  return (
    <div className="space-y-6" data-drafts>
      {!list.length && (
        <SCard title="Drafts">
          <p className="text-[14px] text-[#5C636B]">No drafts.</p>
        </SCard>
      )}
      {list.map((a) => {
        const why = a.approval?.decisions.find((d) => d.decision === 'Rejected');
        return (
          <AnnouncementCard key={a.id} a={a}>
            {why && <div className="mt-3"><Warn>Rejected by {why.by}: {why.note}</Warn></div>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => navigate(`/communication/announcements/new?id=${a.id}`)} className={ghost}>
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  const s = readComms();
                  write({ ...s, announcements: s.announcements.filter((x) => x.id !== a.id) });
                }}
                className={ghost}
              >
                Delete
              </button>
            </div>
          </AnnouncementCard>
        );
      })}
    </div>
  );
}

export function AnnApprovalPage() {
  const { store, user, write, env } = useComms();
  const [reason, setReason] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const list = store.announcements.filter((a) => a.status === 'Needs approval' && (a.authorId === user.id || canDecideAnnouncement(a, user)));
  const act = (a: Announcement, d: 'Approved' | 'Rejected') => {
    const out = decideAnnouncement(a, user, d, env(), reason[a.id]);
    if (!out.ok) return setMsg(out.error);
    saveAll(write, d === 'Rejected' ? { ...out.announcement, status: 'Rejected' } : out.announcement, out.result);
    setMsg(d === 'Rejected' ? 'Rejected. The author sees why in their drafts.' : out.announcement.status === 'Published' ? 'Approved and published.' : out.announcement.status === 'Scheduled' ? 'Approved. It publishes at its time.' : 'Approved. It goes to the next step.');
  };
  return (
    <div className="space-y-6" data-ann-approvals>
      {msg && <Note>{msg}</Note>}
      {!list.length && (
        <SCard title="Needs approval">
          <p className="text-[14px] text-[#5C636B]">Nothing is waiting.</p>
        </SCard>
      )}
      {list.map((a) => (
        <AnnouncementCard key={a.id} a={a}>
          <ol className="mt-3 space-y-1 text-[13px]">
            {a.approval?.steps.map((s, i) => (
              <li key={i} className={s.skipped ? 'text-[#8A919A]' : i === a.approval!.at ? 'font-bold text-[#1B2A4E]' : 'text-[#363F48]'}>
                {i + 1}. {s.position}
                {s.people.length ? `: ${s.people.join(', ')}` : ''}
                {s.skipped ? ` · ${s.skipped}` : i < a.approval!.at ? ' · approved' : i === a.approval!.at ? ' · waiting' : ''}
              </li>
            ))}
          </ol>
          {canDecideAnnouncement(a, user) && (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="min-w-[220px] flex-1">
                <Label htmlFor={`why-${a.id}`}>Reason, if rejecting</Label>
                <input id={`why-${a.id}`} value={reason[a.id] ?? ''} onChange={(e) => setReason({ ...reason, [a.id]: e.target.value })} className={field} />
              </div>
              <button type="button" onClick={() => act(a, 'Rejected')} className={ghost}>
                Reject
              </button>
              <button type="button" onClick={() => act(a, 'Approved')} className={primary}>
                Approve
              </button>
            </div>
          )}
          {a.authorId === user.id && <p className="mt-3 text-[12.5px] text-[#5C636B]">You wrote this. Someone else approves it.</p>}
        </AnnouncementCard>
      ))}
    </div>
  );
}

/** Cancelled services, venue changes, safety. Push and SMS, at any hour. */
export function UrgentPage() {
  const { user, env, write } = useComms();
  const dir = getDirectory();
  const options = useMemo(() => audienceOptions(user, dir).filter((o) => o.audience.kind === 'church' || o.audience.kind === 'branch'), [user, dir]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pick, setPick] = useState('0');
  const [step, setStep] = useState<'write' | 'confirm'>('write');
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const audience = options[Number(pick)]?.audience;

  const fire = () => {
    if (!audience) return;
    const out = sendUrgent({ title, body, audience, confirmation: typed }, user, env());
    if (!out.ok) return setMsg({ ok: false, text: out.error });
    saveAll(write, out.announcement, out.result);
    setMsg({ ok: true, text: `Urgent notice sent to ${fmt(out.result.reached)} people by push and SMS. It is pinned in Current and logged in History.` });
    setStep('write');
    setTitle('');
    setBody('');
    setTyped('');
  };

  return (
    <SCard title="Urgent notice">
      <div className="space-y-4" data-urgent>
        <p className="text-[13.5px] text-[#5C636B]">Only for a cancelled service, a venue change or safety. It goes at once, even at night, by push and SMS.</p>
        {step === 'write' ? (
          <>
            <div>
              <Label htmlFor="ur-title">Title</Label>
              <input id="ur-title" value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} className={field} />
            </div>
            <div>
              <Label htmlFor="ur-body">Message</Label>
              <textarea id="ur-body" rows={3} value={body} maxLength={BODY_MAX} onChange={(e) => setBody(e.target.value)} className="w-full rounded-[12px] border border-[#D3D8E0] bg-white p-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
            </div>
            <div className="max-w-[420px]">
              <Label htmlFor="ur-aud">Who</Label>
              <select id="ur-aud" value={pick} onChange={(e) => setPick(e.target.value)} className={field}>
                {options.map((o, i) => (
                  <option key={i} value={String(i)}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end">
              <button type="button" disabled={!title.trim() || !body.trim() || !audience} onClick={() => setStep('confirm')} className={primary}>
                Next
              </button>
            </div>
          </>
        ) : (
          <>
            <Warn tone="red">
              This sends “{title}” to {options[Number(pick)]?.label} now, by push and SMS. Type SEND to confirm.
            </Warn>
            <div className="max-w-[260px]">
              <Label htmlFor="ur-confirm">Type SEND</Label>
              <input id="ur-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={field} />
            </div>
            <div className="flex flex-wrap justify-between gap-3">
              <button type="button" onClick={() => setStep('write')} className={ghost}>
                Back
              </button>
              <button type="button" disabled={typed.trim().toUpperCase() !== 'SEND'} onClick={fire} className="inline-flex h-11 items-center justify-center rounded-full bg-[#C0392B] px-6 text-[14px] font-bold text-white disabled:opacity-50" data-urgent-send>
                Send urgent notice
              </button>
            </div>
          </>
        )}
        {msg && (msg.ok ? <Note>{msg.text}</Note> : <Warn tone="red">{msg.text}</Warn>)}
      </div>
    </SCard>
  );
}
