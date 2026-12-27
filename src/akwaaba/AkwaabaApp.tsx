import { ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronRight, Church, Home, LogOut, Monitor, ScanLine, Tablet, UserPlus, UserRound, Users, WifiOff } from 'lucide-react';
import { endSession } from '../settings/session';
import { useSettings } from '../context/SettingsContext';
import { NotificationBell } from '../components/layout/NotificationBell';
import { PreviewRolePicker } from '../components/member/PreviewRolePicker';
import {
  AppHeader, BarItem, BottomBar, BottomSheet, Button, ChoiceCard, EmptyState, FeatureTile, HeroCard, InnerHeader, OfflineBar, PersonRow, Section, Sheet, StatusPill, focusDark, focusLight,
} from '../components/pwa';
import { WORK, WorkRole } from '../work/roles';
import { VisitorsList } from '../work/AkwaabaScreens';
import { ShowQr } from './ShowQr';
import { DESK_KEY, TabletDesk } from './TabletDesk';
import { UsherDesk } from '../work/UsherDesk';
import { AkRecord, attention, clock, greeting, time12, todayLine } from './core';
import { t } from './i18n';
import { AK_BRANCH, AK_NEXT, USHERS } from './sample';
import { Register } from './Register';
import { AkwaabaProvider, useAkwaaba } from './store';

export const AK_TABS: BarItem[] = [
  { id: 'home', label: t('nav.home'), icon: Home },
  { id: 'visitors', label: t('nav.visitors'), icon: Users },
  { id: 'register', label: t('nav.register'), icon: UserPlus, centre: true },
  { id: 'desk', label: t('nav.desk'), icon: ScanLine },
  { id: 'me', label: t('nav.me'), icon: UserRound },
];

const SampleTag = () => <span className="inline-flex shrink-0 whitespace-nowrap rounded-full bg-p-soft-blue px-3 py-1 text-p-label font-bold text-p-navy">{t('sample')}</span>;

/**
 * Akwaaba on the phone: its own shell with Home, Visitors, Register, Usher desk and Me. Registration
 * hides the bar and keeps one button at the bottom. Sign in, two factor and role switching stay with
 * the work view around it.
 */
export function AkwaabaApp(props: { tab: string; go: (tab: string) => void; mine: WorkRole[]; onRole: (r: WorkRole) => void }) {
  return (
    <AkwaabaProvider>
      <Shell {...props} />
    </AkwaabaProvider>
  );
}

function Shell({ tab, go, mine, onRole }: { tab: string; go: (tab: string) => void; mine: WorkRole[]; onRole: (r: WorkRole) => void }) {
  const ak = useAkwaaba();
  const [picking, setPicking] = useState(false);
  const [desk, setDesk] = useState(() => {
    try {
      return sessionStorage.getItem(DESK_KEY) === '1';
    } catch {
      return false;
    }
  });
  const startDesk = () => {
    try {
      sessionStorage.setItem(DESK_KEY, '1');
    } catch {
      /* the desk still runs until reload */
    }
    setDesk(true);
  };
  // Two sessions open and none chosen today: ask once, before anyone is registered.
  const mustPick = ak.open.length > 1 && !ak.session && (tab === 'home' || tab === 'register');
  useEffect(() => {
    if (mustPick) setPicking(true);
  }, [mustPick]);

  const sheet = (
    <BottomSheet open={picking} title={t('service.pickTitle')} onClose={() => setPicking(false)}>
      <p className="-mt-2 mb-4 text-p-body text-p-quiet">{t('service.pickDetail')}</p>
      <div className="space-y-3 pb-2" data-ak-pick>
        {ak.open.map((s) => (
          <ChoiceCard key={s.id} name="ak-session" value={s.id} icon={/bible/i.test(s.name) ? BookOpen : Church} title={s.name} detail={`${time12(s.start)} to ${time12(s.closes)}`}
            checked={ak.session?.id === s.id} onChange={() => { ak.pickSession(s.id); setPicking(false); }} data-ak-session={s.id} />
        ))}
      </div>
    </BottomSheet>
  );

  // AK9: once started, the desk holds the screen whatever tab the address asks for.
  if (desk && ak.session) return <TabletDesk sessionId={ak.session.id} onLeave={() => setDesk(false)} />;
  if (tab === 'qr') return <ShowQr onClose={() => go('home')} />;

  if (tab === 'register' && ak.session)
    return (
      <>
        <Register onExit={() => go('home')} onDesk={() => go('desk')} onChangeService={() => setPicking(true)} />
        {sheet}
      </>
    );

  const offline = !ak.online && <OfflineBar updated={ak.packAt ? clock(ak.packAt) : undefined} />;
  const bar = <BottomBar items={AK_TABS} active={tab === 'qr' ? 'home' : tab === 'register' ? 'home' : tab} onPick={go} />;

  if (tab === 'home' || tab === 'register')
    return (
      <div className="min-h-dvh bg-p-navy" data-ak-shell="home">
        <HomeScreen go={go} onPick={() => setPicking(true)} offline={offline} />
        {bar}
        {sheet}
      </div>
    );

  const inner: Record<string, { title: string; body: ReactNode }> = {
    visitors: { title: t('nav.visitors'), body: <VisitorsList /> },
    desk: { title: t('nav.desk'), body: <UsherDesk /> },
    me: { title: t('me.title'), body: <MeScreen mine={mine} onRole={onRole} onDesk={ak.session ? startDesk : undefined} /> },
  };
  const screen = inner[tab] ?? inner.visitors;
  return (
    <div className="min-h-dvh bg-p-page" data-ak-shell={tab}>
      <InnerHeader title={screen.title} />
      {offline}
      <Sheet overlap={false}>
        <ServiceLine onPick={() => setPicking(true)} />
        <div>{screen.body}</div>
      </Sheet>
      {bar}
      {sheet}
    </div>
  );
}

/** The chosen service, shown at the top of every screen, with Change when there is a choice. */
function ServiceLine({ onPick, dark = false }: { onPick: () => void; dark?: boolean }) {
  const ak = useAkwaaba();
  const s = ak.session;
  const words = s ? t('service.at', { name: s.name, time: time12(s.start) }) : ak.open.length ? t('service.pickTitle') : t('service.closedTitle');
  return (
    <div className={`flex min-h-12 items-center gap-2 rounded-full pl-4 pr-1 ${dark ? 'bg-p-blue text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`} data-ak-service-line={s?.id ?? 'none'}>
      <Church className={`h-5 w-5 shrink-0 ${dark ? 'text-p-lemon' : 'text-p-navy'}`} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-p-label font-semibold">{words}</span>
      {ak.open.length > 1 && (
        <button type="button" onClick={onPick} className={`min-h-11 rounded-full px-3 text-p-label font-bold underline underline-offset-4 ${dark ? focusDark : focusLight}`} data-ak-change-service>{t('service.change')}</button>
      )}
    </div>
  );
}

/* ---------------- AK1 Home ---------------- */

function HomeScreen({ go, onPick, offline }: { go: (tab: string) => void; onPick: () => void; offline: ReactNode }) {
  const navigate = useNavigate();
  const { user } = useSettings();
  const ak = useAkwaaba();
  const [duty, setDuty] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [list, setList] = useState<{ title: string; id: string } | null>(null);
  const opened = ak.records.find((r) => r.key === openKey) ?? null;
  const LIST_OF: Record<string, (r: AkRecord) => boolean> = {
    waiting: (r) => r.status === 'waiting',
    check: (r) => !!r.toCheck,
    repeat: (r) => !!r.repeat,
    owner: (r) => r.status !== 'waiting' && !r.owner,
    pastor: (r) => !!r.seePastor,
    sms: (r) => r.sms === 'failed',
  };
  const rows = ak.records;
  const need = attention(ak.records);
  const mine = USHERS.find((u) => u.name === user.name) ?? USHERS[0];
  const first = user.name.replace(/^(Rev\.|Mr\.|Mrs\.|Ms\.|Sis\.|Bro\.|Dr\.)\s+/, '').split(' ')[0];
  const lines = [
    need.waiting && { tone: 'wait' as const, text: need.waiting === 1 ? t('home.waitingOne') : t('home.waiting', { n: need.waiting }), id: 'waiting' },
    need.toCheck && { tone: 'wait' as const, text: t('home.toCheck', { n: need.toCheck }), id: 'check' },
    need.repeats && { tone: 'info' as const, text: t('home.repeats', { n: need.repeats }), id: 'repeat' },
    need.noOwner && { tone: 'stop' as const, text: need.noOwner === 1 ? t('home.noOwnerOne') : t('home.noOwner', { n: need.noOwner }), id: 'owner' },
    need.pastor && { tone: 'info' as const, text: t('home.pastor', { n: need.pastor }), id: 'pastor' },
    need.smsFailed && { tone: 'stop' as const, text: need.smsFailed === 1 ? t('home.smsFailedOne') : t('home.smsFailed', { n: need.smsFailed }), id: 'sms' },
  ].filter(Boolean) as { tone: 'wait' | 'stop' | 'info'; text: string; id: string }[];
  const live = todayLine(rows.map((r) => ({ visitCount: r.visit })));

  return (
    <>
      {/* Above the header: the sheet below overlaps the header's foot and would hide it. */}
      {offline}
      <AppHeader greeting={`${greeting()},`} name={first} branch={AK_BRANCH} initials={user.initials} page={t('home.page')}
        right={<div className="flex items-center gap-1"><PreviewRolePicker /><NotificationBell phone /></div>}>
        <div className="mt-5 px-4 p-sm:px-5"><ServiceLine dark onPick={onPick} /></div>
      </AppHeader>
      <Sheet>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-p-body font-semibold text-p-navy" data-ak-live>{live || t('home.empty')}</p>
          <SampleTag />
        </div>

        {ak.session ? (
          <HeroCard tone="navy" title={t('home.heroTitle')} detail={t('home.heroDetail')} art="usher"
            action={<Button block={false} icon={UserPlus} onClick={() => go('register')} data-ak-hero-register>{t('home.register')}</Button>} />
        ) : ak.open.length ? (
          <HeroCard tone="navy" title={t('service.pickTitle')} detail={t('service.pickDetail')} art="church" action={<Button block={false} onClick={onPick}>{t('service.choose')}</Button>} />
        ) : (
          <HeroCard tone="navy" title={t('service.closedTitle')} detail={t('service.next', { name: AK_NEXT.name, day: AK_NEXT.day, time: time12(AK_NEXT.start) })} art="calendar" />
        )}

        {lines.length > 0 && (
          <Section title={t('home.attention')}>
            <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-ak-attention>
              {lines.map((l) => (
                <li key={l.id}>
                  <button type="button" onClick={() => setList({ title: l.text, id: l.id })} className={`p-press flex min-h-13 w-full items-center justify-between gap-2 py-2 text-left ${focusLight}`} data-ak-attention-row={l.id}>
                    <StatusPill tone={l.tone}>{l.text}</StatusPill>
                    <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <div className="grid grid-cols-2 gap-3">
          <FeatureTile label={t('home.tileReturning')} art="visit" soft="blue" onClick={() => go('register')} data-ak-tile="returning" />
          <FeatureTile label={t('home.tileQr')} art="checkin" soft="lemon" onClick={() => go('qr')} data-ak-tile="qr" />
          <FeatureTile label={t('home.tileDesk')} art="usher" soft="lemon" onClick={() => go('desk')} data-ak-tile="desk" />
          <FeatureTile label={t('home.tileToday')} art="family" soft="blue" count={rows.length} onClick={() => go('visitors')} data-ak-tile="today" />
          <FeatureTile label={t('home.tileHeadcount')} art="church" soft="amber" onClick={() => navigate('/attendance/headcount')} data-ak-tile="headcount" />
          <FeatureTile label={t('home.tileDuty')} art="calendar" soft="amber" onClick={() => setDuty(true)} data-ak-tile="duty" />
        </div>

        {!ak.session && !ak.open.length && <DutyCard post={mine.post} from={mine.from} to={mine.to} />}

        {rows.length > 0 && (
          <Section title={t('home.justArrived')}>
            <div className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
              {[...rows].reverse().slice(0, 3).map((r) => <VisitorButton key={r.key} r={r} onOpen={() => setOpenKey(r.key)} />)}
            </div>
          </Section>
        )}
        {!rows.length && <EmptyState art="welcome" title={t('home.empty')} />}
      </Sheet>

      <BottomSheet open={!!list} title={list?.title ?? ''} onClose={() => setList(null)}>
        <div className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4 mb-2" data-ak-list={list?.id}>
          {list && ak.records.filter(LIST_OF[list.id]).map((r) => <VisitorButton key={r.key} r={r} onOpen={() => { setList(null); setOpenKey(r.key); }} />)}
        </div>
      </BottomSheet>

      <BottomSheet open={!!opened} title={opened ? `${opened.first} ${opened.last}`.trim() : ''} onClose={() => setOpenKey(null)}>
        {opened && <StepsCard r={opened} />}
      </BottomSheet>

      <BottomSheet open={duty} title={t('home.duty')} onClose={() => setDuty(false)}>
        <div className="pb-2"><DutyCard post={mine.post} from={mine.from} to={mine.to} /></div>
      </BottomSheet>
    </>
  );
}

function VisitorButton({ r, onOpen }: { r: AkRecord; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={`block w-full text-left ${focusLight}`} data-ak-visitor={r.key}>
      <PersonRow name={`${r.first} ${r.last}`.trim()} detail={`${r.visit > 1 ? `Visit ${r.visit}` : 'First visit'}${r.area ? ` · ${r.area}` : ''}`}
        action={r.status === 'waiting' ? <StatusPill tone="wait">Waiting</StatusPill> : <ChevronRight className="h-5 w-5 text-p-quiet" aria-hidden="true" />} />
    </button>
  );
}

/**
 * What happens after a save (Part 4): the owner, the follow up task and its escalation, the welcome
 * message (delivery shown to leads only), and what a new regular visitor is offered. No follow up notes.
 */
function StepsCard({ r }: { r: AkRecord }) {
  const ak = useAkwaaba();
  const s = ak.stepsFor(r);
  // Within the week, so a weekday reads best: "Tuesday 9:12 AM".
  const date = (iso: string) => `${new Date(iso).toLocaleDateString('en-GB', { weekday: 'long' })} ${clock(iso)}`;
  const msg = s.message.state;
  const msgText = msg === 'none' ? (r.visit > 1 ? t('msg.noneFirst') : r.contact === 'no' ? t('msg.noneNo') : t('msg.none')) : msg === 'held' ? t('msg.held', { time: s.message.at ? clock(s.message.at) : '7:00 AM' }) : t(`msg.${msg}`);
  const tone = msg === 'failed' ? 'stop' : msg === 'sent' ? 'ok' : msg === 'none' ? 'info' : 'wait';
  const row = 'py-3';
  return (
    <div className="mb-2 divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-ak-steps={r.key}>
      <div className={row}>
        <p className="text-p-label font-bold text-p-quiet">{t('next.owner')}</p>
        <p className="text-p-body font-semibold text-p-navy" data-ak-step="owner">{s.owner || t('next.ownerPending')}</p>
      </div>
      <div className={row}>
        <p className="text-p-label font-bold text-p-quiet">{t('next.followUp')}</p>
        {s.task ? (
          <div data-ak-step="task">
            <p className="text-p-body text-p-navy">{t('next.followUpLine', { n: s.task.attempts, call: date(s.task.callBy), due: date(s.task.dueAt) })}</p>
            {s.task.to === 'parent' && <p className="text-p-label font-medium text-p-quiet">{t('next.toParent')}</p>}
            {s.task.to === 'inviter' && <p className="text-p-label font-medium text-p-quiet">{t('next.toInviter', { name: r.invitedBy })}</p>}
            <p className="text-p-label font-medium text-p-quiet">{t('next.chain', { a: s.task.chain[1], b: s.task.chain[2] })}</p>
          </div>
        ) : (
          <p className="text-p-body text-p-navy" data-ak-step="no-task">{r.ageGroup === 'child' ? t('next.childTask') : t('next.noTask')}</p>
        )}
      </div>
      {ak.isLead && (
        <div className={row} data-ak-step="message">
          <p className="mb-1 text-p-label font-bold text-p-quiet">{t('next.message')}</p>
          <StatusPill tone={tone}>{msgText}</StatusPill>
        </div>
      )}
      {s.pathway && (
        <div className={row} data-ak-step="pathway">
          <p className="mb-1 text-p-label font-bold text-p-quiet">{t('next.pathway')}</p>
          <ul className="space-y-1">{s.pathway.map((p) => <li key={p} className="text-p-body text-p-navy">{p}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

function DutyCard({ post, from, to }: { post: string; from: string; to: string }) {
  return (
    <div className="rounded-p-card border border-p-line bg-p-card px-4" data-ak-duty>
      <PersonRow name={t('home.duty')} detail={t('home.dutyLine', { post, from: time12(from), to: time12(to) })} />
    </div>
  );
}

/* ---------------- Me ---------------- */

function MeScreen({ mine, onRole, onDesk }: { mine: WorkRole[]; onRole: (r: WorkRole) => void; onDesk?: () => void }) {
  const navigate = useNavigate();
  const { user } = useSettings();
  const ak = useAkwaaba();
  const [out, setOut] = useState(false);
  const waiting = ak.records.filter((r) => r.status === 'waiting' && !r.sample).length;
  const signOut = () => {
    endSession();
    try {
      sessionStorage.removeItem('gfc_work_2fa');
    } catch {
      /* nothing to clear */
    }
    navigate('/login', { replace: true });
  };
  return (
    <div className="space-y-7" data-ak-me>
      <div className="rounded-p-card border border-p-line bg-p-card px-4"><PersonRow name={user.name} detail={user.title} /></div>
      {mine.length > 1 && (
        <Section title={t('me.roles')}>
          <div className="space-y-3">
            {mine.map((r) => <ChoiceCard key={r} name="ak-role" value={r} icon={WORK[r].icon} title={WORK[r].label} checked={r === 'akwaaba'} onChange={() => onRole(r)} data-ak-role={r} />)}
          </div>
        </Section>
      )}
      <Section title={t('me.offline')}>
        <div className="flex items-center gap-3 rounded-p-card border border-p-line bg-p-card px-4 py-4" data-ak-offline-pack={ak.packAt ? 'ready' : 'none'}>
          <p className="min-w-0 flex-1 text-p-body text-p-text">{ak.packAt ? t('me.offlineAt', { time: clock(ak.packAt) }) : t('me.offlineNone')}</p>
          {ak.packAt ? <StatusPill tone="ok">{t('me.ready')}</StatusPill> : <WifiOff className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />}
        </div>
      </Section>
      {onDesk && (
        <Section title={t('desk.start')}>
          <p className="-mt-1 mb-3 text-p-body text-p-quiet">{t('desk.startLine')}</p>
          <Button tone="white" icon={Tablet} onClick={onDesk} data-ak-desk-start>{t('desk.start')}</Button>
        </Section>
      )}
      <Button tone="white" icon={Monitor} onClick={() => navigate('/')}>{t('me.full')}</Button>
      <Button tone="white" icon={LogOut} onClick={() => setOut(true)} data-ak-signout>{t('me.signOut')}</Button>

      {/* Part 5.7: never sign out with records waiting without a clear warning. They stay sealed on the phone. */}
      <BottomSheet open={out} title={t('me.signOutTitle')} onClose={() => setOut(false)}>
        <div className="space-y-3 pb-2" data-ak-signout-sheet>
          {waiting > 0 ? (
            <p role="alert" className="rounded-p-ctl bg-p-wait-soft px-4 py-3 text-p-body font-semibold text-p-wait" data-ak-signout-waiting>
              {waiting === 1 ? t('me.signOutWaitingOne') : t('me.signOutWaiting', { n: waiting })}
            </p>
          ) : (
            <p className="text-p-body text-p-text">{t('me.signOutPlain')}</p>
          )}
          <Button onClick={() => setOut(false)} data-ak-stay>{t('me.stay')}</Button>
          <Button tone="white" onClick={signOut} data-ak-signout-confirm>{waiting > 0 ? t('me.signOutAnyway') : t('me.signOutConfirm')}</Button>
        </div>
      </BottomSheet>
    </div>
  );
}
