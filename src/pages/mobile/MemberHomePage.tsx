import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { readComms, useComms } from '../../comms/store';
import { confirmRead, hasConfirmed, isCurrent, keyOf, sortForFeed, visibleTo } from '../../comms/announcements';
import { getDirectory } from '../../comms/directory';
import {
  Bell,
  Briefcase,
  CalendarCheck,
  ChevronRight,
  Download,
  LogOut,
  Pencil,
  Wallet,
} from 'lucide-react';
import { MyGivingCard } from '../../components/finance/MyGivingCard';
import { usePeople } from '../../context/PeopleContext';
import { FormField, StatusPill, inputBaseClasses } from '../../components/ui';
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
import { CheckInTab } from '../member/CheckInTab';
import { MyCard } from '../member/MyCard';

type MemberTab = 'home' | 'checkin' | 'card' | 'chat' | 'news' | 'prayer' | 'me' | 'attendance' | 'giving' | 'details' | 'preferences' | 'install';
const TABS: MemberTab[] = ['home', 'checkin', 'card', 'chat', 'news', 'prayer', 'me', 'attendance', 'giving', 'details', 'preferences', 'install'];

/** Kofi's sample attendance. Other sample people have none yet. */
const KOFI_ATTENDANCE = [
  { d: '20 Dec', s: 'Multiplied Grace', st: 'Present' },
  { d: '16 Dec', s: 'Ayeduase Cell', st: 'Present' },
  { d: '13 Dec', s: 'Multiplied Grace', st: 'Present' },
  { d: '06 Dec', s: 'Koinonia Service', st: 'Excused' },
];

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
  const { people, updatePerson } = usePeople();
  // Kofi has a People record (p-5); the other sample people use their account details.
  const record = isKofi ? people.find((p) => p.id === 'p-5') : undefined;
  const me = record ?? { id: account.personId, fullName: account.fullName, membershipNo: account.membershipNo ?? '', phone: showPhone(account.phone), branchId: account.branchId, branchName: scopeName(account.branchId) };
  const branchName = scopeName(account.branchId);
  // What the member can see and do comes from Settings > Member portal for their branch.
  // Ages 13 to 17 and visitors never see giving.
  const showGiving = useSettingValue<boolean>('portal.giving', branchName) && account.kind === 'member';
  const allowEdit = useSettingValue<boolean>('portal.editContact', branchName) && !!record;
  const allowPrayer = useSettingValue<boolean>('portal.prayer', branchName);
  const [editing, setEditing] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [addressDraft, setAddressDraft] = useState('');
  const [detailsSaved, setDetailsSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const startEdit = () => {
    setPhoneDraft(record?.phone ?? me.phone);
    setEmailDraft(record?.email ?? '');
    setAddressDraft(record?.address ?? '');
    setDetailsSaved(false);
    setEditing(true);
  };
  const saveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !phoneDraft.trim()) return;
    updatePerson(record.id, { phone: phoneDraft.trim(), email: emailDraft.trim(), address: addressDraft.trim() }, record.fullName, 'Updated own contact details in the member app');
    setEditing(false);
    setDetailsSaved(true);
  };

  // A switched off section does not open from its address either.
  if (tab === 'chat' && !chatOn) return <Navigate to="/mobile/member?tab=news" replace />;
  if ((tab === 'giving' && !showGiving) || (tab === 'prayer' && !allowPrayer)) return <Navigate to="/mobile/member" replace />;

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
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[18px] font-bold text-[#A6CE39]">{account.initials}</span>
            <div className="min-w-0">
              <p className="truncate text-[18px] font-bold text-[#1B2A4E]">{account.fullName}</p>
              <p className="text-[15px] text-[#5C636B]">{account.kind === 'visitor' ? 'Visitor' : account.membershipNo} · {branchName}</p>
            </div>
          </div>
          <div className="gf-card divide-y divide-[#E3E7EE] p-2">
            {row('attendance', t('title.attendance'), CalendarCheck, () => setTab('attendance'))}
            {showGiving && row('giving', t('title.giving'), Wallet, () => setTab('giving'))}
            {row('details', t('title.details'), Pencil, () => setTab('details'))}
          </div>
          <div className="gf-card divide-y divide-[#E3E7EE] p-2">
            {row('preferences', t('title.preferences'), Bell, () => setTab('preferences'))}
            {row('install', t('me.install'), Download, () => setTab('install'))}
            {account.workRoleUserId && row('work', t('me.workView'), Briefcase, () => navigate('/login?work=leader'))}
            {row('signout', t('me.signOut'), LogOut, () => setSigningOut(true))}
          </div>
        </div>
      )}

      {tab === 'home' && <HomeTab news={<MemberNews onAll={() => setTab('news')} />} />}

      {tab === 'attendance' && (
        <div className="gf-card space-y-3 p-5">
          {isKofi ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-[18px] font-bold text-[#1B2A4E]">Last 4 weeks</h3>
                <StatusPill label="88%" variant="active" />
              </div>
              {KOFI_ATTENDANCE.map((r) => (
                <div key={r.d} className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3 text-[15px]">
                  <div>
                    <p className="font-bold text-[#1B2A4E]">{r.s}</p>
                    <p className="text-[14px] text-[#5C636B]">{r.d}</p>
                  </div>
                  <StatusPill label={r.st} variant={r.st === 'Present' ? 'active' : 'warning'} />
                </div>
              ))}
            </>
          ) : (
            <p className="text-[16px] text-[#5C636B]" data-empty>No services yet. Your check ins will show here.</p>
          )}
        </div>
      )}

      {tab === 'giving' && showGiving && <MyGivingCard person={me} />}

      {tab === 'details' && (
        <div className="gf-card space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[18px] font-bold text-[#1B2A4E]">Contact</h3>
            {allowEdit && !editing && (
              <button type="button" onClick={startEdit} className="min-h-[44px] rounded-full bg-[#F2F4F8] px-4 text-[15px] font-bold text-[#1B2A4E]">
                Edit
              </button>
            )}
          </div>
          {detailsSaved && <p role="status" className="rounded-[12px] bg-[#3BA776]/12 px-3.5 py-2.5 text-[15px] font-semibold text-[#246E4C]">Saved. Your branch office can see the change.</p>}
          {editing ? (
            <form onSubmit={saveDetails} className="space-y-3">
              <FormField id="mem-phone" label="Phone" required>
                <input id="mem-phone" value={phoneDraft} onChange={(e) => setPhoneDraft(e.target.value)} className={inputBaseClasses} />
              </FormField>
              <FormField id="mem-email" label="Email">
                <input id="mem-email" type="email" value={emailDraft} onChange={(e) => setEmailDraft(e.target.value)} className={inputBaseClasses} />
              </FormField>
              <FormField id="mem-address" label="Address">
                <input id="mem-address" value={addressDraft} onChange={(e) => setAddressDraft(e.target.value)} className={inputBaseClasses} />
              </FormField>
              <div className="flex gap-2">
                <button type="submit" className="min-h-[48px] flex-1 rounded-full bg-[#A6CE39] text-[16px] font-bold text-[#1B2A4E]">Save</button>
                <button type="button" onClick={() => setEditing(false)} className="min-h-[48px] rounded-full bg-[#F2F4F8] px-5 text-[16px] font-bold text-[#1B2A4E]">Cancel</button>
              </div>
            </form>
          ) : (
            <dl className="space-y-2.5 text-[16px]">
              {[
                ['Phone', record?.phone ?? me.phone],
                ['Email', record?.email || 'Not given'],
                ['Address', record?.address || 'Not given'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-[#5C636B]">{k}</dt>
                  <dd className="text-right font-semibold text-[#1B2A4E]">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {!allowEdit && <p className="text-[15px] text-[#5C636B]">To change these, ask your branch office.</p>}
        </div>
      )}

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
  return (
    <div className="gf-card space-y-3 p-5" data-member-news>
      <div className="flex items-center justify-between">
        <h3 className="text-[16px] font-bold text-[#1B2A4E]">Announcements</h3>
        <button type="button" onClick={onAll} className="inline-flex h-11 items-center text-[13px] font-bold text-[#2B4373] underline" data-member-news-all>
          See all
        </button>
      </div>
      <ul className="divide-y divide-[#E3E7EE]">
        {list.map((a) => (
          <li key={a.id} className="py-3">
            {(a.pinned || a.important) && <p className="text-[11px] font-bold text-[#8A5A00]">{a.urgent ? 'Urgent' : a.important ? 'Important' : 'Pinned'}</p>}
            <p className="text-[14px] font-bold text-[#1B2A4E]">{a.title}</p>
            <p className="mt-0.5 text-[13px] text-[#363F48]">{a.body}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {a.link && <span className="inline-flex h-11 items-center rounded-full bg-[#1B2A4E] px-4 text-[12.5px] font-bold text-white">{a.link.label}</span>}
              {a.confirm &&
                (hasConfirmed(a, me) ? (
                  <span className="inline-flex h-11 items-center text-[12.5px] font-semibold text-[#3E5A0E]">Confirmed</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const s = readComms();
                      write({ ...s, announcements: s.announcements.map((x) => (x.id === a.id ? confirmRead(x, me, new Date().toISOString()) : x)) });
                    }}
                    className="inline-flex h-11 items-center rounded-full border border-[#D3D8E0] px-4 text-[12.5px] font-bold text-[#1B2A4E]"
                  >
                    I have read this
                  </button>
                ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
