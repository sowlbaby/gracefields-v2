import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  CircleHelp,
  CalendarCheck,
  ChevronRight,
  Download,
  LogOut,
  Home,
  Lock,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  IdCard,
  GraduationCap,
  FileText,
  Gauge,
} from 'lucide-react';
import { usePeople } from '../../context/PeopleContext';
import { useSettingValue } from '../../settings/useProcessRules';
import { scopeName } from '../../settings/branches';
import { CompactContext } from '../communication/compact';
import { PinGate } from '../../components/member/PinGate';
import { GivingDrafts } from '../member/GivingDrafts';
import { showsGiving, useChatOn, useMemberAccount, useTabOn } from '../../member/useMemberApp';
import { showPhone } from '../../member/signin';
import { InstallApp } from '../../components/member/InstallApp';
import { SignOutSheet } from '../../components/member/SignOutSheet';
import { t } from '../../member/i18n';
import { HomeTab } from '../member/HomeTab';
import { Button as PwaButton, FieldPattern, Illustration } from '../../components/pwa';
import { moneyOpensAt, profileOf, useRecords } from '../../member/records';
import { card } from '../../components/member/memberUi';
import { workPreviewRole, workVerified } from '../../work/roles';
import { useAfterFirstScreen } from '../../member/afterFirstScreen';
import { isLowData, useLowData } from '../../member/lowData';
import { DataUseTab } from '../member/DataUseTab';

// Home loads with the app; other sections load when first opened.
// Church news needs the comms store, so it follows the first screen.
const MemberNews = lazy(() => import('../member/MemberNews').then((m) => ({ default: m.MemberNews })));
const ChatPage = lazy(() => import('../communication/ChatPage').then((m) => ({ default: m.ChatPage })));
const CurrentPage = lazy(() => import('../communication/AnnouncementsPages').then((m) => ({ default: m.CurrentPage })));
const PreferencesPage = lazy(() => import('../communication/PreferencesPages').then((m) => ({ default: m.PreferencesPage })));
const PrayerTab = lazy(() => import('../member/PrayerTab').then((m) => ({ default: m.PrayerTab })));
const JourneyTab = lazy(() => import('../member/JourneyTab').then((m) => ({ default: m.JourneyTab })));
const GivingTab = lazy(() => import('../member/GivingTab').then((m) => ({ default: m.GivingTab })));
const DocumentsTab = lazy(() => import('../member/DocumentsTab').then((m) => ({ default: m.DocumentsTab })));
const WaysToGiveTab = lazy(() => import('../member/WaysToGiveTab').then((m) => ({ default: m.WaysToGiveTab })));
const LogPayment = lazy(() => import('../member/LogPayment').then((m) => ({ default: m.LogPayment })));
const LedgerTab = lazy(() => import('../member/LedgerTab').then((m) => ({ default: m.LedgerTab })));
const PledgesTab = lazy(() => import('../member/PledgesTab').then((m) => ({ default: m.PledgesTab })));
const DuesTab = lazy(() => import('../member/DuesTab').then((m) => ({ default: m.DuesTab })));
const GivingMessagesTab = lazy(() => import('../member/GivingMessagesTab').then((m) => ({ default: m.GivingMessagesTab })));
const MakePledge = lazy(() => import('../member/MakePledge').then((m) => ({ default: m.MakePledge })));
const EventsTab = lazy(() => import('../member/EventsTab').then((m) => ({ default: m.EventsTab })));
const EventDetail = lazy(() => import('../member/EventDetail').then((m) => ({ default: m.EventDetail })));
const EventRegister = lazy(() => import('../member/EventRegister').then((m) => ({ default: m.EventRegister })));
const ChildrenTab = lazy(() => import('../member/ChildrenTab').then((m) => ({ default: m.ChildrenTab })));
const HelpTab = lazy(() => import('../member/HelpTab').then((m) => ({ default: m.HelpTab })));
const ProfileTab = lazy(() => import('../member/ProfileTab').then((m) => ({ default: m.ProfileTab })));
const FamilyTab = lazy(() => import('../member/FamilyTab').then((m) => ({ default: m.FamilyTab })));
const GroupsTab = lazy(() => import('../member/GroupsTab').then((m) => ({ default: m.GroupsTab })));
const AttendanceTab = lazy(() => import('../member/AttendanceTab').then((m) => ({ default: m.AttendanceTab })));
const PrivacyTab = lazy(() => import('../member/PrivacyTab').then((m) => ({ default: m.PrivacyTab })));
const SecurityTab = lazy(() => import('../member/SecurityTab').then((m) => ({ default: m.SecurityTab })));
const ServicesTab = lazy(() => import('../member/ServicesTab').then((m) => ({ default: m.ServicesTab })));
const ServiceDetail = lazy(() => import('../member/ServicesTab').then((m) => ({ default: m.ServiceDetail })));
const BibleTab = lazy(() => import('../member/BibleTab').then((m) => ({ default: m.BibleTab })));
const WordToday = lazy(() => import('../member/WordPages').then((m) => ({ default: m.WordToday })));
const WordDevotional = lazy(() => import('../member/WordPages').then((m) => ({ default: m.WordDevotional })));
const WordVerse = lazy(() => import('../member/WordPages').then((m) => ({ default: m.WordVerse })));
const WordPlans = lazy(() => import('../member/WordPlans').then((m) => ({ default: m.WordPlans })));
const WordJournal = lazy(() => import('../member/WordPrivate').then((m) => ({ default: m.WordJournal })));
const WordMyVerses = lazy(() => import('../member/WordPrivate').then((m) => ({ default: m.WordMyVerses })));
const WordReminder = lazy(() => import('../member/WordPrivate').then((m) => ({ default: m.WordReminder })));
const WordTogether = lazy(() => import('../member/WordGroup').then((m) => ({ default: m.WordTogether })));
const WordAsk = lazy(() => import('../member/WordGroup').then((m) => ({ default: m.WordAsk })));
const CheckInTab = lazy(() => import('../member/CheckInTab').then((m) => ({ default: m.CheckInTab })));
const MyCard = lazy(() => import('../member/MyCard').then((m) => ({ default: m.MyCard })));

type MemberTab = 'home' | 'services' | 'service' | 'duties' | 'checkin' | 'card' | 'chat' | 'news' | 'prayer' | 'bible' | 'word' | 'devotional' | 'verse' | 'plans' | 'journal' | 'myverses' | 'reminder' | 'together' | 'ask' | 'me' | 'profile' | 'family' | 'groups' | 'attendance' | 'journey' | 'giving' | 'give' | 'log' | 'ledger' | 'pledges' | 'pledge' | 'dues' | 'gmessages' | 'documents' | 'events' | 'event' | 'register' | 'children' | 'details' | 'preferences' | 'privacy' | 'security' | 'install' | 'help' | 'data';
const TABS: MemberTab[] = ['home', 'services', 'service', 'duties', 'checkin', 'card', 'chat', 'news', 'prayer', 'bible', 'word', 'devotional', 'verse', 'plans', 'journal', 'myverses', 'reminder', 'together', 'ask', 'me', 'profile', 'family', 'groups', 'attendance', 'journey', 'giving', 'give', 'log', 'ledger', 'pledges', 'pledge', 'dues', 'gmessages', 'documents', 'events', 'event', 'register', 'children', 'details', 'preferences', 'privacy', 'security', 'install', 'help', 'data'];
/** Visitors have services, check in, events, prayer, their class and contact only. */
const NOT_FOR_VISITORS: MemberTab[] = ['family', 'groups', 'attendance', 'journey', 'giving', 'give', 'log', 'ledger', 'documents', 'children'];

/** After the first screen, fetch the other sections quietly so the service worker caches them for offline use. */
function warmSections() {
  const go = () => { void Promise.all([
    import('../communication/AnnouncementsPages'),
    import('../communication/ChatPage'),
    import('../communication/PreferencesPages'),
    import('../member/AttendanceTab'),
    import('../member/CheckInTab'),
    import('../member/ChildrenTab'),
    import('../member/DocumentsTab'),
    import('../member/EventDetail'),
    import('../member/EventRegister'),
    import('../member/EventsTab'),
    import('../member/FamilyTab'),
    import('../member/GivingTab'),
    import('../member/GroupsTab'),
    import('../member/HelpTab'),
    import('../member/JourneyTab'),
    import('../member/MyCard'),
    import('../member/PrayerTab'),
    import('../member/PrivacyTab'),
    import('../member/ProfileTab'),
    import('../member/SecurityTab'),
    import('../member/ServicesTab'),
    import('../member/WaysToGiveTab'),
    import('../member/LogPayment'),
    import('../member/LedgerTab'),
  ]).catch(() => undefined); };
  const idle = (window as Window & { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback;
  if (idle) idle(go); else window.setTimeout(go, 2000);
}
let warmed = false;

export function MemberHomePage() {
  // Low data mode loads each section only when it is opened.
  useEffect(() => { if (!warmed && navigator.onLine && !isLowData()) { warmed = true; warmSections(); } }, []);
  // The open section lives in the address, so the bottom bar can open it and Back works.
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const raw = (params.get('tab') ?? 'home') as MemberTab;
  const tab: MemberTab = TABS.includes(raw) ? raw : 'home';
  const setTab = (t: MemberTab) => setParams(t === 'home' ? {} : { tab: t });
  const account = useMemberAccount();
  const chatOn = useChatOn();
  const afterFirst = useAfterFirstScreen();
  const tabOn = useTabOn();
  const isKofi = account.userId === 'u-agyemang';
  const { people } = usePeople();
  // Kofi has a People record (p-5); the other sample people use their account details.
  const record = isKofi ? people.find((p) => p.id === 'p-5') : undefined;
  const me = record ?? { id: account.personId, fullName: account.fullName, membershipNo: account.membershipNo ?? '', phone: showPhone(account.phone), branchId: account.branchId, branchName: scopeName(account.branchId) };
  const branchName = scopeName(account.branchId);
  // What the member can see and do comes from Settings > Member portal for their branch.
  // Ages 13 to 17 and visitors never see giving.
  const showGiving = showsGiving(account, useSettingValue<boolean>('portal.giving', branchName));
  const allowPrayer = useSettingValue<boolean>('portal.prayer', branchName);
  const onlineGiving = useSettingValue<boolean>('portal.onlineGiving');
  const [signingOut, setSigningOut] = useState(false);
  useRecords();
  const lowData = useLowData().on;
  const photo = lowData ? undefined : profileOf(account.userId).photo;
  // A switched off section does not open from its address either.
  if (tab === 'chat' && !chatOn) return <Navigate to="/mobile/member?tab=news" replace />;
  if (!tabOn(tab)) return <Navigate to="/mobile/member" replace />;
  if (((tab === 'giving' || tab === 'give' || tab === 'log' || tab === 'ledger' || tab === 'pledges' || tab === 'pledge' || tab === 'dues' || tab === 'gmessages') && !showGiving) || (tab === 'prayer' && !allowPrayer)) return <Navigate to="/mobile/member" replace />;
  if (account.kind === 'visitor' && NOT_FOR_VISITORS.includes(tab)) return <Navigate to="/mobile/member?tab=me" replace />;
  if (tab === 'details') return <Navigate to="/mobile/member?tab=profile" replace />;

  const row = (id: string, label: string, Icon: typeof Bell, onClick: () => void, soft = 'bg-p-soft-blue') => (
    <button key={id} type="button" onClick={onClick} className="p-press flex min-h-16 w-full items-center gap-3 px-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-p-navy" data-me-item={id}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl ${soft} text-p-navy`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <span className="flex-1 text-p-lead font-semibold text-p-navy">{label}</span>
      <ChevronRight className="h-5 w-5 text-p-quiet" aria-hidden="true" />
    </button>
  );

  return (
    <div className="space-y-4 text-p-body" data-member-portal={tab}>
      {/* Communication lives inside the portal: chats, news and notification choices. */}
      <CompactContext.Provider value>
        {tab === 'chat' && (
          <div data-member-section="chat">
            <ChatPage />
          </div>
        )}
        {tab === 'news' && (
          <div className="mx-auto max-w-xl space-y-4" data-member-section="news">
            <div className="flex items-end justify-between gap-3 overflow-hidden rounded-p-card bg-p-soft-blue px-4 pt-4">
              <div className="pb-4">
                <p className="text-p-title font-bold text-p-navy">Church news</p>
                <p className="text-p-label font-medium text-p-quiet">What is happening across Gracefields</p>
              </div>
              <Illustration name="church" large className="h-[84px] w-auto max-w-[40%]" />
            </div>
            <CurrentPage />
          </div>
        )}
        {tab === 'preferences' && (
          <div className="mx-auto max-w-xl" data-member-section="preferences">
            <PreferencesPage />
          </div>
        )}
      </CompactContext.Provider>

      {tab === 'checkin' && (
        <div data-member-section="checkin">
          <CheckInTab />
        </div>
      )}
      {(tab === 'services' || tab === 'duties') && (
        <div data-member-section={tab}>
          <ServicesTab view={tab} />
        </div>
      )}
      {tab === 'service' && (
        <div data-member-section="service">
          <ServiceDetail />
        </div>
      )}
      {(['events', 'event', 'register', 'children'] as const).map(
        (k) =>
          tab === k && (
            <div key={k} data-member-section={k}>
              {k === 'events' ? <EventsTab /> : k === 'event' ? <EventDetail /> : k === 'register' ? <EventRegister /> : <ChildrenTab />}
            </div>
          ),
      )}
      {tab === 'help' && (
        <div data-member-section="help">
          <HelpTab />
        </div>
      )}
      {tab === 'card' && (
        <div data-member-section="card">
          <MyCard />
        </div>
      )}
      {tab === 'data' && (
        <div data-member-section="data">
          <DataUseTab />
        </div>
      )}
      {tab === 'install' && (
        <div data-member-section="install">
          <InstallApp />
        </div>
      )}

      {tab === 'me' && (
        <div className="mx-auto max-w-xl space-y-7" data-member-section="me">
          {/* Photo and name on navy, My card first. */}
          <div className="relative isolate overflow-hidden rounded-p-hero bg-p-navy p-5 text-p-on-navy" data-me-card>
            <FieldPattern crop="hero" className="-z-10" />
            <div className="flex items-center gap-4">
              {photo ? <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover ring-4 ring-p-blue" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-p-lemon text-p-title font-bold text-p-navy" aria-hidden="true">{account.initials}</span>}
              <div className="min-w-0">
                <p className="text-p-title font-bold text-p-on-navy [overflow-wrap:anywhere]">{account.fullName}</p>
                <p className="text-p-body text-p-on-navy-quiet">{account.kind === 'visitor' ? 'Visitor' : account.membershipNo} · {branchName}</p>
              </div>
            </div>
            <PwaButton className="mt-4" icon={IdCard} onClick={() => setTab('card')} data-me-item="card">{t('title.card')}</PwaButton>
          </div>
          <section aria-label={t('me.record')}>
            <h2 className="mb-3 text-p-title font-bold text-p-navy">{t('me.record')}</h2>
            <div className="divide-y divide-p-line overflow-hidden rounded-p-card border border-p-line bg-p-card">
              {row('profile', t('title.profile'), UserRound, () => setTab('profile'))}
              {account.kind !== 'visitor' && row('family', t('title.family'), Home, () => setTab('family'), 'bg-p-soft-purple')}
              {account.kind !== 'visitor' && tabOn('groups') && row('groups', t('title.groups'), Users, () => setTab('groups'), 'bg-p-soft-lemon')}
              {account.journey && tabOn('journey') && row('journey', t('title.journey'), GraduationCap, () => setTab('journey'), 'bg-p-soft-teal')}
              {account.kind !== 'visitor' && tabOn('attendance') && row('attendance', t('title.attendance'), CalendarCheck, () => setTab('attendance'), 'bg-p-soft-blue')}
              {showGiving && tabOn('giving') && row('giving', t('title.giving'), Wallet, () => setTab('giving'), 'bg-p-soft-amber')}
              {account.kind !== 'visitor' && row('documents', t('title.documents'), FileText, () => setTab('documents'), 'bg-p-soft-blue')}
            </div>
          </section>
          <section aria-label={t('me.app')}>
            <h2 className="mb-3 text-p-title font-bold text-p-navy">{t('me.app')}</h2>
            <div className="divide-y divide-p-line overflow-hidden rounded-p-card border border-p-line bg-p-card">
              {row('preferences', t('title.preferences'), Bell, () => setTab('preferences'))}
              {row('privacy', t('title.privacy'), Lock, () => setTab('privacy'))}
              {row('security', t('title.security'), ShieldCheck, () => setTab('security'))}
              {row('data', t('title.data'), Gauge, () => setTab('data'))}
              {row('install', t('me.install'), Download, () => setTab('install'))}
              {row('help', t('title.help'), CircleHelp, () => setTab('help'))}
              {account.workRoleUserId && row('work', t('me.workView'), Briefcase, () => navigate(workVerified() ? '/work' : `/login?work=${workPreviewRole(account.workRoleUserId!)}`))}
              {row('signout', t('me.signOut'), LogOut, () => setSigningOut(true), 'bg-p-page')}
            </div>
          </section>
        </div>
      )}

      {tab === 'home' && <HomeTab news={afterFirst ? <Suspense fallback={null}><MemberNews onAll={() => setTab('news')} /></Suspense> : null} />}

      {(['profile', 'family', 'groups', 'attendance', 'journey', 'privacy', 'security'] as const).map(
        (k) =>
          tab === k && (
            <div key={k} data-member-section={k}>
              {k === 'profile' ? <ProfileTab /> : k === 'family' ? <FamilyTab /> : k === 'groups' ? <GroupsTab /> : k === 'attendance' ? <AttendanceTab /> : k === 'journey' ? <JourneyTab /> : k === 'privacy' ? <PrivacyTab /> : <SecurityTab />}
            </div>
          ),
      )}

      {showGiving && account.kind !== 'visitor' && <GivingDrafts person={me} />}
      {tab === 'giving' && showGiving && (moneyOpensAt(account.userId) ? (
        <p className={`${card} p-5 text-p-body text-p-navy`} data-giving-hold>Your phone number changed. To keep your giving private, it opens again on {new Date(moneyOpensAt(account.userId)!).toLocaleString('en-GB', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.</p>
      ) : (
        <PinGate title="My giving" testId="giving" share="money">
          <GivingTab person={me} />
        </PinGate>
      ))}
      {tab === 'give' && showGiving && <WaysToGiveTab />}
      {/* Logging and the ledger use the same PIN as My giving, opened once for a few minutes. */}
      {tab === 'log' && showGiving && !moneyOpensAt(account.userId) && (onlineGiving ? (
        <PinGate title="Log a payment" testId="log" share="money">
          <LogPayment person={me} pledgeId={params.get('pledge')} welfare={params.get('welfare')} onBack={() => (window.history.length > 1 ? navigate(-1) : setTab('giving'))} />
        </PinGate>
      ) : <Navigate to="/mobile/member?tab=give" replace />)}
      {tab === 'ledger' && showGiving && !moneyOpensAt(account.userId) && (
        <PinGate title="My ledger" testId="ledger" share="money">
          <LedgerTab person={me} />
        </PinGate>
      )}
      {tab === 'pledges' && showGiving && !moneyOpensAt(account.userId) && (
        <PinGate title="Pledges" testId="pledges" share="money">
          <PledgesTab person={me} />
        </PinGate>
      )}
      {tab === 'dues' && showGiving && !moneyOpensAt(account.userId) && (
        <PinGate title="Welfare dues" testId="dues" share="money">
          <DuesTab person={me} />
        </PinGate>
      )}
      {tab === 'gmessages' && showGiving && !moneyOpensAt(account.userId) && (
        <PinGate title="Giving messages" testId="gmessages" share="money">
          <GivingMessagesTab person={me} />
        </PinGate>
      )}
      {tab === 'pledge' && showGiving && !moneyOpensAt(account.userId) && (
        <PinGate title="Make a pledge" testId="pledge" share="money">
          <MakePledge person={me} projectId={params.get('project')} onBack={() => (window.history.length > 1 ? navigate(-1) : setTab('pledges'))} />
        </PinGate>
      )}
      {tab === 'documents' && account.kind !== 'visitor' && (
        <div data-member-section="documents">
          {moneyOpensAt(account.userId) ? (
            <p className={`${card} p-5 text-p-body text-p-navy`} data-giving-hold>Your phone number changed. Documents open again after 24 hours.</p>
          ) : (
            <PinGate title="My documents" testId="documents">
              <DocumentsTab person={me} withGiving={showGiving} />
            </PinGate>
          )}
        </div>
      )}

      {tab === 'prayer' && allowPrayer && (
        <div data-member-section="prayer">
          <CompactContext.Provider value>
            <PrayerTab personName={me.fullName} />
          </CompactContext.Provider>
        </div>
      )}
      {tab === 'bible' && (
        <div data-member-section="bible">
          <BibleTab />
        </div>
      )}
      {(['word', 'devotional', 'verse', 'plans', 'journal', 'myverses', 'reminder', 'together', 'ask'] as const).map(
        (k) =>
          tab === k && (
            <div key={k} data-member-section={k}>
              {k === 'word' ? <WordToday /> : k === 'devotional' ? <WordDevotional /> : k === 'verse' ? <WordVerse /> : k === 'plans' ? <WordPlans /> : k === 'journal' ? <WordJournal /> : k === 'myverses' ? <WordMyVerses /> : k === 'reminder' ? <WordReminder /> : k === 'together' ? <WordTogether /> : <WordAsk />}
            </div>
          ),
      )}
      {signingOut && <SignOutSheet onClose={() => setSigningOut(false)} />}
    </div>
  );
}
