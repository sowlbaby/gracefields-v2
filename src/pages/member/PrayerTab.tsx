import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Briefcase, ChevronLeft, ChevronRight, EyeOff, FileText, HandHeart, HeartPulse, Home, LifeBuoy, Lock, LucideIcon, MessageCircle, Phone, UserCheck, Users, Wallet } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useSettingValue } from '../../settings/useProcessRules';
import { DEMO_USERS } from '../../settings/people';
import { addUpdate, askSupport, askVisit, markAnsweredByMember, memberStatus, myRecordRequest, myRequests, requestMyRecord, withdrawRequest } from '../../care/portal';
import { branchPastors, createRequest, homeBranch, levelFromSetting, MAX_TEXT } from '../../care/requests';
import { readCare, useCare, writeCare } from '../../care/store';
import { PRAYER_CATEGORIES, PRIVACY_LABEL, PRIVACY_LINE, PrayerCategory, PrayerRequest, PrivacyLevel } from '../../care/types';
import { WELFARE_NEEDS } from '../../care/welfare';
import { fmtDay } from '../care/careStyles';
import { TestimonyPrompt } from '../care/TestimonyPrompt';
import { BottomSheet, Button, ChoiceCard, EmptyState, Illustration, StatusPill, SuccessScreen } from '../../components/pwa';
import { ErrorText, Note, Secondary, TextButton, card, field, label, segBox, segBtn } from '../../components/member/memberUi';

const now = () => new Date().toISOString();
const CAT_ICON: Record<PrayerCategory, LucideIcon> = { Health: HeartPulse, Family: Users, Finance: Wallet, Career: Briefcase, Spiritual: BookOpen, Other: MessageCircle };
const LEVEL_ICON: Record<PrivacyLevel, LucideIcon> = { team: Users, pastors: UserCheck, private: Lock, anonymous: EyeOff };
/** P1 asks "one pastor", not "Private". */
const LEVEL_TITLE: Record<PrivacyLevel, string> = { team: PRIVACY_LABEL.team, pastors: PRIVACY_LABEL.pastors, private: 'One pastor', anonymous: PRIVACY_LABEL.anonymous };
const TIMES = ['Morning', 'Afternoon', 'Evening', 'Weekend'];

/** Step dots for the two page prayer form. */
function Dots({ n }: { n: number }) {
  return (
    <div className="flex items-center gap-1.5" role="img" aria-label={`Step ${n} of 2`} data-progress={`${n}/2`}>
      {[1, 2].map((i) => <span key={i} className={`h-2 rounded-full ${i <= n ? 'w-6 bg-p-navy' : 'w-2 bg-p-line'}`} />)}
    </div>
  );
}

/**
 * P1, T5: what it is about, then who may see it and "Would you like a call?".
 * The call answer sends, so a request takes 3 taps from Home: Prayer, a topic, the answer.
 */
function AskForPrayer({ onMine, onPage }: { onMine: () => void; onPage: (page: 1 | 2) => void }) {
  const { user } = useSettings();
  const branch = homeBranch(user);
  const defaultLevel = levelFromSetting(useSettingValue<string>('prayer.defaultVisibility'));
  const pastors = useMemo(() => branchPastors(DEMO_USERS, branch), [branch]);
  const [page, setPageState] = useState<1 | 2>(1);
  const setPage = (n: 1 | 2) => {
    setPageState(n);
    onPage(n);
  };
  const [category, setCategory] = useState<PrayerCategory | null>(null);
  const [text, setText] = useState('');
  const [level, setLevel] = useState<PrivacyLevel>(defaultLevel);
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState<PrayerRequest | null>(null);
  const anonymous = level === 'anonymous';

  const send = (contact: boolean) => {
    if (!category) return setError('Choose what the request is about.');
    if (level === 'private' && !sentTo) return setError('Choose the pastor.');
    // Anonymous requests carry no account, name or phone. SERVER: send them through a route that keeps no device or IP address.
    const res = createRequest(
      user,
      { anonymous, personId: anonymous ? undefined : user.personId, personName: anonymous ? undefined : user.name, category, text, privacy: level, sentTo: level === 'private' ? sentTo : undefined, wantsContact: !anonymous && contact, contactBy: 'Call', source: 'Member portal', branchId: branch },
      readCare(),
      now(),
    );
    if (!res.ok) return setError(res.why);
    writeCare(res.store);
    setSent(res.value);
    onPage(1);
  };
  const again = () => {
    setSent(null);
    setPage(1);
    setCategory(null);
    setText('');
    setLevel(defaultLevel);
    setError('');
  };

  if (sent)
    return (
      <div data-request-sent>
        <SuccessScreen
          still
          fill={false}
          title="Sent. Pastor will see it."
          detail={sent.privacy === 'anonymous' ? 'Nobody knows who sent it, so we cannot reply.' : sent.wantsContact ? 'A pastor will call you.' : 'A pastor will pray for this.'}
          action={sent.privacy === 'anonymous' ? <Button onClick={again}>Done</Button> : <Button onClick={onMine}>My requests</Button>}
        >
          {sent.privacy !== 'anonymous' && <Button tone="ghost" className="mt-2 text-p-on-navy" onClick={again}>Ask again</Button>}
        </SuccessScreen>
      </div>
    );

  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-5" data-request-form noValidate>
      <div className="flex items-center justify-between gap-3">
        {page === 2 ? (
          <TextButton className="-ml-3" onClick={() => setPage(1)} data-prayer-back><ChevronLeft className="mr-1 h-5 w-5" aria-hidden="true" />{category}</TextButton>
        ) : (
          <h2 className="text-p-title font-bold text-p-navy">What is it about?</h2>
        )}
        <Dots n={page} />
      </div>

      {page === 1 ? (
        <fieldset className="grid min-w-0 grid-cols-2 gap-3">
          <legend className="sr-only">What is it about?</legend>
          {PRAYER_CATEGORIES.map((c) => {
            const Icon = CAT_ICON[c];
            const on = category === c;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setCategory(c);
                  setError('');
                  setPage(2);
                }}
                className={`p-press flex min-h-24 flex-col items-start justify-between gap-2 rounded-p-card border-2 p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${on ? 'border-p-navy bg-p-soft-rose' : 'border-p-line bg-p-card'}`}
                data-category={c}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-p-ctl bg-p-soft-rose text-p-navy"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="text-p-lead font-semibold text-p-navy">{c}</span>
              </button>
            );
          })}
        </fieldset>
      ) : (
        <>
          <div>
            <label htmlFor="pr-text" className={label}>A few words</label>
            <textarea id="pr-text" rows={3} maxLength={MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} className={`${field} py-3`} />
          </div>
          <fieldset className="min-w-0 space-y-3">
            <legend className="mb-3 text-p-lead font-semibold text-p-navy">Who may see it?</legend>
            {(['team', 'pastors', 'private', 'anonymous'] as const).map((l) => (
              <ChoiceCard key={l} name="pr-level" value={l} icon={LEVEL_ICON[l]} title={LEVEL_TITLE[l]} detail={l === 'anonymous' ? 'We cannot reply because we will not know who you are.' : PRIVACY_LINE[l]} checked={level === l} onChange={() => { setLevel(l); setError(''); }} data-level={l} />
            ))}
          </fieldset>
          {level === 'private' && (
            <div>
              <label htmlFor="pr-pastor" className={label}>Which pastor?</label>
              <select id="pr-pastor" value={sentTo} onChange={(e) => setSentTo(e.target.value)} className={field}>
                <option value="">Choose a pastor</option>
                {pastors.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          {anonymous && <p className="rounded-p-ctl bg-p-soft-rose px-4 py-3 text-p-body text-p-navy" data-who-note>We cannot reply because we will not know who you are.</p>}
          <ErrorText>{error}</ErrorText>
          {/* The answer is the last tap: it sends. Kept at the bottom, in thumb reach. */}
          <div className="sticky bottom-0 -mx-4 border-t border-p-line bg-p-page px-4 pb-3 pt-3 p-sm:-mx-5 p-sm:px-5" data-prayer-actions>
            {anonymous ? (
              <Button onClick={() => send(false)} data-send-request>Send</Button>
            ) : (
              <>
                <p className="mb-2 text-p-lead font-semibold text-p-navy">Would you like a call?</p>
                <div className="grid grid-cols-2 gap-3">
                  <Button tone="white" className="border border-p-line" onClick={() => send(true)} data-contact="yes">Yes, call me</Button>
                  <Button onClick={() => send(false)} data-contact="no" data-send-request>No, just pray</Button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </form>
  );
}

/** P2: one of my named requests. Status and my own updates only, never notes or who did what. */
function MyRequest({ r }: { r: PrayerRequest }) {
  const { user } = useSettings();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [message, setMessage] = useState('');
  const cur = () => readCare().requests.find((x) => x.id === r.id)!;
  const run = (res: ReturnType<typeof addUpdate>, done: string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setText('');
    setMessage(done);
  };
  const status = memberStatus(r);
  const active = r.status !== 'Closed' && r.status !== 'Answered';
  return (
    <li className={`${card} overflow-hidden`} data-my-request={r.ref}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="p-press flex min-h-18 w-full items-center gap-3 p-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-p-navy">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-rose text-p-navy">
          {r.support ? <HandHeart className="h-5 w-5" aria-hidden="true" /> : (() => { const I = CAT_ICON[r.category]; return <I className="h-5 w-5" aria-hidden="true" />; })()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-p-lead font-semibold text-p-navy">{r.support ? `Support: ${r.support.need}` : r.category}</span>
          <span className="mt-1 block"><StatusPill tone={status === 'Answered' ? 'ok' : status === 'Withdrawn' || status === 'Closed' ? 'info' : 'wait'}><span data-my-status>{status}</span></StatusPill></span>
        </span>
        <ChevronRight className={`h-5 w-5 shrink-0 text-p-quiet transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-3 border-t border-p-line p-4">
          <p className="text-p-label font-medium text-p-quiet">Sent {fmtDay(r.createdAt)}</p>
          <p className="text-p-body text-p-text">{r.text}</p>
          {(r.updates ?? []).map((u) => (
            <p key={u.at} className="rounded-p-ctl bg-p-page p-3 text-p-body text-p-text">
              <span className="block text-p-label font-bold text-p-quiet">Your update · {fmtDay(u.at)}</span>
              {u.text}
            </p>
          ))}
          {active && (
            <>
              <div>
                <label htmlFor={`upd-${r.id}`} className={label}>Add an update</label>
                <textarea id={`upd-${r.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={500} className={`${field} py-3`} data-my-update />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Secondary onClick={() => run(addUpdate(user, cur(), text, readCare(), now()), 'Update sent to your pastor.')} data-my-update-send>Send update</Secondary>
                <Secondary onClick={() => run(markAnsweredByMember(user, cur(), readCare(), now()), 'Praise God. Marked answered.')} data-my-answered>It was answered</Secondary>
              </div>
              {confirmWithdraw ? (
                <div className="space-y-2 rounded-p-ctl bg-p-page p-3" data-my-withdraw-confirm>
                  <p className="text-p-body font-bold text-p-navy">Withdraw this request?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Secondary onClick={() => run(withdrawRequest(user, cur(), readCare(), now()), 'Withdrawn. It is off every prayer list.')} data-my-withdraw-yes>Yes, withdraw</Secondary>
                    <Secondary onClick={() => setConfirmWithdraw(false)}>Keep it</Secondary>
                  </div>
                </div>
              ) : (
                <TextButton className="-ml-3" onClick={() => setConfirmWithdraw(true)} data-my-withdraw>Withdraw request</TextButton>
              )}
            </>
          )}
          {r.status === 'Answered' && <TestimonyPrompt request={r} member />}
          {message && <p className="text-p-body font-bold text-p-navy" role="status">{message}</p>}
        </div>
      )}
    </li>
  );
}

/** P3: a call or visit, for me or someone else, at a preferred time. */
function VisitSheet({ personName, onClose, onSent }: { personName: string; onClose: () => void; onSent: (msg: string) => void }) {
  const { user } = useSettings();
  const [how, setHow] = useState<'Call' | 'Visit'>('Visit');
  const [forWhom, setForWhom] = useState<'me' | 'other'>('me');
  const [other, setOther] = useState('');
  const [when, setWhen] = useState('');
  const [error, setError] = useState('');
  const send = (e: FormEvent) => {
    e.preventDefault();
    const res = askVisit(user, { how, other: forWhom === 'other' ? other : undefined, when: when || undefined }, readCare(), now(), homeBranch(user), personName);
    if (!res.ok) return setError(res.why);
    writeCare(res.store);
    onSent(how === 'Call' ? 'Sent. A pastor will call.' : 'Sent. A pastor will arrange a visit.');
  };
  return (
    <BottomSheet open title="Ask for a visit or call" onClose={onClose}>
      <form onSubmit={send} className="space-y-4" noValidate data-visit-form>
        <fieldset className="min-w-0 space-y-3">
          <legend className="sr-only">Visit or call</legend>
          <ChoiceCard name="v-how" value="Visit" icon={Home} title="A visit" checked={how === 'Visit'} onChange={() => setHow('Visit')} data-visit-how="Visit" />
          <ChoiceCard name="v-how" value="Call" icon={Phone} title="A call" checked={how === 'Call'} onChange={() => setHow('Call')} data-visit-how="Call" />
        </fieldset>
        <fieldset className="min-w-0">
          <legend className={label}>Who is it for?</legend>
          <div className={segBox}>
            <button type="button" aria-pressed={forWhom === 'me'} className={segBtn(forWhom === 'me')} onClick={() => setForWhom('me')} data-visit-for="me">Me</button>
            <button type="button" aria-pressed={forWhom === 'other'} className={segBtn(forWhom === 'other')} onClick={() => setForWhom('other')} data-visit-for="other">Someone else</button>
          </div>
        </fieldset>
        {forWhom === 'other' && (
          <div>
            <label htmlFor="v-other" className={label}>Their name</label>
            <input id="v-other" value={other} onChange={(e) => setOther(e.target.value)} className={field} autoComplete="off" />
          </div>
        )}
        <fieldset className="min-w-0">
          <legend className={label}>Best time (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {TIMES.map((t) => (
              <button key={t} type="button" aria-pressed={when === t} onClick={() => setWhen(when === t ? '' : t)} className={`p-press min-h-11 rounded-full border-2 px-4 text-p-body font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${when === t ? 'border-p-navy bg-p-navy text-p-on-navy' : 'border-p-line bg-p-card text-p-navy'}`} data-visit-when={t}>{t}</button>
            ))}
          </div>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" data-visit-send>Send</Button>
      </form>
    </BottomSheet>
  );
}

/** P4: ask for practical support. Only the pastors see it; they raise the welfare request with you. */
function SupportSheet({ personName, onClose, onSent }: { personName: string; onClose: () => void; onSent: (msg: string) => void }) {
  const { user } = useSettings();
  const [need, setNeed] = useState('');
  const [reason, setReason] = useState('');
  const [doc, setDoc] = useState('');
  const [error, setError] = useState('');
  const send = (e: FormEvent) => {
    e.preventDefault();
    const res = askSupport(user, { need, reason, document: doc || undefined }, readCare(), now(), homeBranch(user), personName);
    if (!res.ok) return setError(res.why);
    writeCare(res.store);
    onSent('Sent. Only the pastors will see it.');
  };
  return (
    <BottomSheet open title="Ask for support" onClose={onClose}>
      <form onSubmit={send} className="space-y-4" noValidate data-support-form>
        <fieldset className="min-w-0">
          <legend className={label}>What do you need?</legend>
          <div className="flex flex-wrap gap-2">
            {WELFARE_NEEDS.map((n) => (
              <button key={n} type="button" aria-pressed={need === n} onClick={() => setNeed(n)} className={`p-press min-h-11 rounded-full border-2 px-4 text-p-body font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${need === n ? 'border-p-navy bg-p-navy text-p-on-navy' : 'border-p-line bg-p-card text-p-navy'}`} data-support-need={n}>{n}</button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="s-reason" className={label}>Why, in a few words</label>
          <textarea id="s-reason" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} className={`${field} py-3`} data-support-reason />
        </div>
        <div>
          <label htmlFor="s-doc" className={label}>Document (optional)</label>
          {/* SERVER: upload to private storage. The prototype keeps only the file name. */}
          <label htmlFor="s-doc" className="p-press flex min-h-13 cursor-pointer items-center gap-3 rounded-p-ctl border-2 border-dashed border-p-field px-4 text-p-body font-semibold text-p-navy has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-p-navy">
            <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{doc || 'Add a photo or file'}</span>
            <input id="s-doc" type="file" accept="image/*,.pdf" className="sr-only" onChange={(e) => setDoc(e.target.files?.[0]?.name ?? '')} />
          </label>
        </div>
        <p className="text-p-label font-medium text-p-quiet">Only the pastors see this. You can follow it in My requests.</p>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" data-support-send>Send</Button>
      </form>
    </BottomSheet>
  );
}

/** The member portal's Prayer and care section (P1 to P5). Calm, no movement, nothing private kept in the browser. */
export function PrayerTab({ personName }: { personName: string }) {
  const { user } = useSettings();
  const { store } = useCare();
  const [view, setView] = useState<'send' | 'mine'>('send');
  const [sheet, setSheet] = useState<'visit' | 'support' | null>(null);
  const [formPage, setFormPage] = useState<1 | 2>(1);
  const [message, setMessage] = useState('');
  const mine = myRequests(user, store);
  const record = myRecordRequest(user, store);
  const sent = (msg: string) => {
    setSheet(null);
    setMessage(msg);
  };
  const help = (id: string, Icon: LucideIcon, text: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="p-press flex min-h-16 w-full items-center gap-3 px-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-p-navy" data-care-help={id} {...{ [`data-${id}`]: '' }}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-rose text-p-navy"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <span className="flex-1 text-p-body font-semibold text-p-navy">{text}</span>
      <ChevronRight className="h-5 w-5 text-p-quiet" aria-hidden="true" />
    </button>
  );

  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-prayer>
      {/* Soft rose opening with praying hands. */}
      <div className="flex items-end justify-between gap-3 overflow-hidden rounded-p-hero bg-p-soft-rose px-5 pt-5">
        <p className="pb-5 text-p-title font-bold text-p-navy">How can we pray for you?</p>
        <Illustration name="praying" large className="h-[104px] w-auto max-w-[40%]" />
      </div>
      <div role="tablist" aria-label="Prayer" className={segBox}>
        <button type="button" role="tab" aria-selected={view === 'send'} onClick={() => setView('send')} className={segBtn(view === 'send')} data-member-view="send">Ask</button>
        <button type="button" role="tab" aria-selected={view === 'mine'} onClick={() => setView('mine')} className={segBtn(view === 'mine')} data-member-view="mine">My requests{mine.length ? ` · ${mine.length}` : ''}</button>
      </div>
      {message && <Note>{message}</Note>}

      {view === 'send' ? (
        <AskForPrayer onMine={() => setView('mine')} onPage={setFormPage} />
      ) : mine.length ? (
        <ul className="space-y-3">{mine.map((r) => <MyRequest key={r.id} r={r} />)}</ul>
      ) : (
        <EmptyState title="No requests yet" detail="Requests you send with your name show here. Anonymous ones never do." />
      )}

      {!(view === 'send' && formPage === 2) && <section className="space-y-3" aria-label="More help">
        <h2 className="text-p-title font-bold text-p-navy">More help</h2>
        <div className={`${card} divide-y divide-p-line overflow-hidden`}>
          {help('ask-visit', Home, 'Ask for a visit or call', () => setSheet('visit'))}
          {help('ask-support', HandHeart, 'Ask for support', () => setSheet('support'))}
          {record && record.status !== 'Reviewed' ? (
            <p className="flex min-h-16 items-center gap-3 px-4 text-p-body text-p-navy" data-record-status>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-page text-p-navy"><FileText className="h-5 w-5" aria-hidden="true" /></span>
              Record asked {fmtDay(record.at)} · {record.status}
            </p>
          ) : (
            help('record-ask', FileText, 'See what the church holds about me', () => {
              const res = requestMyRecord(user, personName, homeBranch(user), readCare(), now());
              if (!res.ok) return setMessage(res.why);
              writeCare(res.store);
              setMessage('Sent. Administration will pass it to your pastor to go through with you.');
            })
          )}
        </div>
        {record?.status === 'Reviewed' && <p className="text-p-label font-medium text-p-quiet">Your last record request was reviewed on {fmtDay(record.doneAt)}.</p>}
      </section>}

      {/* P5: always on this section. */}
      <Link to="/help-now" className="p-press flex min-h-13 w-full items-center justify-center gap-2 rounded-p-ctl bg-p-stop px-5 text-p-body font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-help-now-link>
        <LifeBuoy className="h-5 w-5" aria-hidden="true" /> I need help now
      </Link>

      {sheet === 'visit' && <VisitSheet personName={personName} onClose={() => setSheet(null)} onSent={sent} />}
      {sheet === 'support' && <SupportSheet personName={personName} onClose={() => setSheet(null)} onSent={sent} />}
    </div>
  );
}
