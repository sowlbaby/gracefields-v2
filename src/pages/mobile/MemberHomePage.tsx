import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { readComms, useComms } from '../../comms/store';
import { confirmRead, hasConfirmed, isCurrent, keyOf, sortForFeed, visibleTo } from '../../comms/announcements';
import { getDirectory } from '../../comms/directory';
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
} from 'lucide-react';
import { MyGivingCard } from '../../components/finance/MyGivingCard';
import { usePeople } from '../../context/PeopleContext';
import { useSettingValue } from '../../settings/useProcessRules';
import { useSettings } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { ChatPage } from '../communication/ChatPage';
import { CurrentPage } from '../communication/AnnouncementsPages';
import { PreferencesPage } from '../communication/PreferencesPages';
import { CompactContext } from '../communication/compact';
import { MemberPrayer } from '../care/MemberPrayer';
import { useChatOn, useMemberAccount } from '../../member/useMemberApp';
import { showPhone } from '../../member/signin';
import { InstallApp } from '../../components/member/InstallApp';
import { SignOutSheet } from '../../components/member/SignOutSheet';
import { t } from '../../member/i18n';
import { HomeTab } from '../member/HomeTab';
import { Button as PwaButton, Illustration, Section as PwaSection, StatusPill } from '../../components/pwa';
import { CheckInTab } from '../member/CheckInTab';
import { MyCard } from '../member/MyCard';
import { ServiceDetail, ServicesTab } from '../member/ServicesTab';
import { HelpTab } from '../member/HelpTab';
import { ProfileTab } from '../member/ProfileTab';
import { FamilyTab } from '../member/FamilyTab';
import { GroupsTab } from '../member/GroupsTab';
import { AttendanceTab } from '../member/AttendanceTab';
import { PrivacyTab } from '../member/PrivacyTab';
import { SecurityTab } from '../member/SecurityTab';
import { moneyOpensAt, profileOf, useRecords } from '../../member/records';
import { card } from '../../components/member/memberUi';

type MemberTab = 'home' | 'services' | 'service' | 'duties' | 'checkin' | 'card' | 'chat' | 'news' | 'prayer' | 'me' | 'profile' | 'family' | 'groups' | 'attendance' | 'giving' | 'details' | 'preferences' | 'privacy' | 'security' | 'install' | 'help';
const TABS: MemberTab[] = ['home', 'services', 'service', 'duties', 'checkin', 'card', 'chat', 'news', 'prayer', 'me', 'profile', 'family', 'groups', 'attendance', 'giving', 'details', 'preferences', 'privacy', 'security', 'install', 'help'];
/** Visitors have services, check in, events, prayer, their class and contact only. */
const NOT_FOR_VISITORS: MemberTab[] = ['family', 'groups', 'attendance', 'giving'];

export function MemberHomePage() {
  // The open section lives in the address, so the bottom bar can open it and Back works.
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const raw = (params.get('tab') ?? 'home') as MemberTab;
  const tab: MemberTab = TABS.includes(raw) ? raw : 'home';
  const setTab = (t: MemberTab) => setParams(t === 'home' ? {} : { tab: t });
  const account = useMemberAccount();
  const chatOn = useChatOn();
  const isKofi = account.userId === 'u-agyemang';
  const { people } = usePeople();
  // Kofi has a People record (p-5); the other sample people use their account details.
  const record = isKofi ? people.find((p) => p.id === 'p-5') : undefined;
  const me = record ?? { id: account.personId, fullName: account.fullName, membershipNo: account.membershipNo ?? '', phone: showPhone(account.phone), branchId: account.branchId, branchName: scopeName(account.branchId) };
  const branchName = scopeName(account.branchId);
  // What the member can see and do comes from Settings > Member portal for their branch.
  // Ages 13 to 17 and visitors never see giving.
  const showGiving = useSettingValue<boolean>('portal.giving', branchName) && account.kind === 'member';
  const allowPrayer = useSettingValue<boolean>('portal.prayer', branchName);
  const [signingOut, setSigningOut] = useState(false);
  useRecords();
  const photo = profileOf(account.userId).photo;
  // A switched off section does not open from its address either.
  if (tab === 'chat' && !chatOn) return <Navigate to="/mobile/member?tab=news" replace />;
  if ((tab === 'giving' && !showGiving) || (tab === 'prayer' && !allowPrayer)) return <Navigate to="/mobile/member" replace />;
  if (account.kind === 'visitor' && NOT_FOR_VISITORS.includes(tab)) return <Navigate to="/mobile/member?tab=me" replace />;
  if (tab === 'details') return <Navigate to="/mobile/member?tab=profile" replace />;

  const row = (id: string, label: string, Icon: typeof Bell, onClick: () => void) => (
    <button key={id} type="button" onClick={onClick} className="flex min-h-[56px] w-full items-center gap-3 px-3 text-left" data-me-item={id}>
      <Icon className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />
      <span className="flex-1 text-[16px] font-bold text-[#1B2A4E]">{label}</span>
      <ChevronRight className="h-4 w-4 text-[#8A919A]" aria-hidden="true" />
    </button>
  );

  return (
    <div className="space-y-4 text-[16px]" data-member-portal={tab}>
      {/* Communication lives inside the portal: chats, news and notification choices. */}
      <CompactContext.Provider value>
        {tab === 'chat' && (
          <div data-member-section="chat">
            <ChatPage />
          </div>
        )}
        {tab === 'news' && (
          <div data-member-section="news">
            <CurrentPage />
          </div>
        )}
        {tab === 'preferences' && (
          <div data-member-section="preferences">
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
      {tab === 'install' && (
        <div data-member-section="install">
          <InstallApp />
        </div>
      )}

      {tab === 'me' && (
        <div className="space-y-4" data-member-section="me">
          <div className="gf-card flex items-center gap-3 p-4">
            {photo ? <img src={photo} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[18px] font-bold text-[#A6CE39]">{account.initials}</span>}
            <div className="min-w-0">
              <p className="truncate text-[18px] font-bold text-[#1B2A4E]">{account.fullName}</p>
              <p className="text-[15px] text-[#5C636B]">{account.kind === 'visitor' ? 'Visitor' : account.membershipNo} · {branchName}</p>
            </div>
          </div>
          <section aria-label={t('me.record')}>
            <h2 className="mb-2 px-1 text-[15px] font-bold text-[#5C636B]">{t('me.record')}</h2>
            <div className="gf-card divide-y divide-[#E3E7EE] p-2">
              {row('profile', t('title.profile'), UserRound, () => setTab('profile'))}
              {account.kind !== 'visitor' && row('family', t('title.family'), Home, () => setTab('family'))}
              {account.kind !== 'visitor' && row('groups', t('title.groups'), Users, () => setTab('groups'))}
              {account.kind !== 'visitor' && row('attendance', t('title.attendance'), CalendarCheck, () => setTab('attendance'))}
              {showGiving && row('giving', t('title.giving'), Wallet, () => setTab('giving'))}
            </div>
          </section>
          <section aria-label={t('me.app')}>
            <h2 className="mb-2 px-1 text-[15px] font-bold text-[#5C636B]">{t('me.app')}</h2>
            <div className="gf-card divide-y divide-[#E3E7EE] p-2">
              {row('preferences', t('title.preferences'), Bell, () => setTab('preferences'))}
              {row('privacy', t('title.privacy'), Lock, () => setTab('privacy'))}
              {row('security', t('title.security'), ShieldCheck, () => setTab('security'))}
              {row('install', t('me.install'), Download, () => setTab('install'))}
              {row('help', t('title.help'), CircleHelp, () => setTab('help'))}
              {account.workRoleUserId && row('work', t('me.workView'), Briefcase, () => navigate('/login?work=leader'))}
              {row('signout', t('me.signOut'), LogOut, () => setSigningOut(true))}
            </div>
          </section>
        </div>
      )}

      {tab === 'home' && <HomeTab news={<MemberNews onAll={() => setTab('news')} />} />}

      {(['profile', 'family', 'groups', 'attendance', 'privacy', 'security'] as const).map(
        (k) =>
          tab === k && (
            <div key={k} data-member-section={k}>
              {k === 'profile' ? <ProfileTab /> : k === 'family' ? <FamilyTab /> : k === 'groups' ? <GroupsTab /> : k === 'attendance' ? <AttendanceTab /> : k === 'privacy' ? <PrivacyTab /> : <SecurityTab />}
            </div>
          ),
      )}

      {tab === 'giving' && showGiving && (moneyOpensAt(account.userId) ? (
        <p className={`${card} p-5 text-[16px] text-[#1B2A4E]`} data-giving-hold>Your phone number changed. To keep your giving private, it opens again on {new Date(moneyOpensAt(account.userId)!).toLocaleString('en-GB', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.</p>
      ) : (
        <MyGivingCard person={me} />
      ))}

      {tab === 'prayer' && allowPrayer && (
        <div data-member-section="prayer">
          <CompactContext.Provider value>
            <MemberPrayer personName={me.fullName} />
          </CompactContext.Provider>
        </div>
      )}
      {signingOut && <SignOutSheet onClose={() => setSigningOut(false)} />}
    </div>
  );
}

/** Current announcements for the signed in member. Expired ones drop off. */
function MemberNews({ onAll }: { onAll: () => void }) {
  const { store, write } = useComms();
  const dir = getDirectory();
  const { user: kofi } = useSettings();
  const me = keyOf(kofi, dir);
  const now = new Date().toISOString();
  const list = sortForFeed(visibleTo(store.announcements, kofi, dir).filter((a) => isCurrent(a, now))).slice(0, 3);
  if (!list.length) return null;
  // Home shows one card: the top announcement (pinned and important first). The rest are under See all.
  const a = list[0];
  return (
    <PwaSection title="Church news" action={<PwaButton tone="ghost" block={false} className="min-h-12 px-2" onClick={onAll} data-member-news-all>See all</PwaButton>}>
      <article className="overflow-hidden rounded-p-card border border-p-line bg-p-card" data-member-news>
        <div className="flex h-28 items-center justify-center bg-p-soft-blue">
          <Illustration name="church" large className="h-[96px] w-auto max-w-full" />
        </div>
        <div className="space-y-2 p-4">
          {(a.pinned || a.important) && <StatusPill tone={a.urgent ? 'stop' : a.important ? 'wait' : 'info'}>{a.urgent ? 'Urgent' : a.important ? 'Important' : 'Pinned'}</StatusPill>}
          <h3 className="text-p-lead font-semibold text-p-navy">{a.title}</h3>
          <p className="line-clamp-3 text-p-body text-p-text">{a.body}</p>
          {(a.link || a.confirm) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {a.link && <span className="inline-flex min-h-11 items-center rounded-p-ctl bg-p-navy px-4 text-p-label font-bold text-p-on-navy">{a.link.label}</span>}
              {a.confirm &&
                (hasConfirmed(a, me) ? (
                  <StatusPill tone="ok">Confirmed</StatusPill>
                ) : (
                  <PwaButton
                    tone="white"
                    block={false}
                    className="min-h-11"
                    onClick={() => {
                      const s = readComms();
                      write({ ...s, announcements: s.announcements.map((x) => (x.id === a.id ? confirmRead(x, me, new Date().toISOString()) : x)) });
                    }}
                  >
                    I have read this
                  </PwaButton>
                ))}
            </div>
          )}
        </div>
      </article>
    </PwaSection>
  );
}
