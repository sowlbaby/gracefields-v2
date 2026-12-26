import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { readComms, useComms } from '../../comms/store';
import { confirmRead, hasConfirmed, isCurrent, keyOf, sortForFeed, visibleTo } from '../../comms/announcements';
import { getDirectory } from '../../comms/directory';
import { USER_BY_ID } from '../../settings/people';
import {
  CalendarCheck,
  CheckCircle2,
  HeartHandshake,
  ArrowLeft,
  Bell,
  ChevronRight,
  Home,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  User,
  Wallet,
} from 'lucide-react';
import { MobilePreviewFrame } from '../../components/mobile/MobilePreviewFrame';
import { MyGivingCard, useMyGiving } from '../../components/finance/MyGivingCard';
import { usePeople } from '../../context/PeopleContext';
import { fmtGhsShort } from '../../data/financeData';
import {
  FormField,
  ProgressRing,
  StatusPill,
  inputBaseClasses,
} from '../../components/ui';
import { useSettingValue } from '../../settings/useProcessRules';
import { useSettings } from '../../context/SettingsContext';
import { accessOf } from '../../settings/access';
import { DemoUser } from '../../settings/types';
import { otherName, unreadTotal, viewerKey } from '../../comms/chat';
import { ChatPage } from '../communication/ChatPage';
import { CurrentPage } from '../communication/AnnouncementsPages';
import { PreferencesPage } from '../communication/PreferencesPages';
import { CompactContext } from '../communication/compact';
import { MemberPrayer } from '../care/MemberPrayer';
import { useAuthRole } from '../../context/AuthRoleContext';

type MemberTab = 'home' | 'chat' | 'news' | 'prayer' | 'me' | 'attendance' | 'giving' | 'details' | 'preferences';
/** Sections opened from Me; Back returns there. */
const UNDER_ME: MemberTab[] = ['attendance', 'giving', 'details', 'preferences'];


export function MemberHomePage() {
  // The open section lives in the address, so the bottom bar can open Prayer and Back works.
  const [params, setParams] = useSearchParams();
  const tab = ((params.get('tab') as MemberTab | null) ?? 'home') as MemberTab;
  const setTab = (t: MemberTab) => setParams(t === 'home' ? {} : { tab: t });
  const { setSidebarOpen } = useAuthRole();
  // The member persona is Kofi Agyemang (p-5).
  const { people, updatePerson } = usePeople();
  const record = people.find((p) => p.id === 'p-5');
  const me = record ?? { id: 'p-5', fullName: 'Kofi Agyemang', membershipNo: '', phone: '055 219 4012', branchId: 'branch-2', branchName: 'Branch 2' };
  // What the member can see and do comes from Settings > Member portal for their branch.
  const showGiving = useSettingValue<boolean>('portal.giving', me.branchName);
  const allowCheckIn = useSettingValue<boolean>('portal.checkIn', me.branchName);
  const allowEdit = useSettingValue<boolean>('portal.editContact', me.branchName);
  const allowPrayer = useSettingValue<boolean>('portal.prayer', me.branchName);
  const [editing, setEditing] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [addressDraft, setAddressDraft] = useState('');
  const [detailsSaved, setDetailsSaved] = useState(false);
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
  const giving = useMyGiving(me);
  const [checkedIn, setCheckedIn] = useState(false);


  return (
    <MobilePreviewFrame>
      <div className="flex min-h-[720px] flex-col">
        {/* Top Header */}
        <header className="gf-hero-gradient px-6 pt-8 pb-10 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/75">{me.branchName ?? 'Branch 2'} · Sample data</p>
              <h2 className="mt-0.5 text-[20px] font-bold text-white">
                Hi, Kofi
              </h2>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#A6CE39] text-sm font-bold text-[#1B2A4E]">
              KA
            </span>
          </div>
        </header>

        {/* Scrollable Tab Body */}
        <div className="-mt-5 flex-1 space-y-4 px-4 pb-28 lg:pb-6">
          {UNDER_ME.includes(tab) && (
            <button type="button" onClick={() => setTab('me')} className="gf-card inline-flex min-h-[44px] items-center gap-2 px-4 text-[13px] font-bold text-[#1B2A4E]" data-member-back>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Me
            </button>
          )}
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
          {tab === 'me' && (
            <div className="gf-card divide-y divide-[#E3E7EE] p-2" data-member-section="me">
              {(
                [
                  ['attendance', 'My attendance', CalendarCheck, true],
                  ['giving', 'My giving', Wallet, showGiving],
                  ['details', 'My contact details', Pencil, true],
                  ['preferences', 'Notifications and messages', Bell, true],
                ] as [MemberTab, string, typeof Home, boolean][]
              )
                .filter(([, , , on]) => on)
                .map(([id, label, Icon]) => (
                  <button key={id} type="button" onClick={() => setTab(id)} className="flex min-h-[56px] w-full items-center gap-3 px-3 text-left" data-me-item={id}>
                    <Icon className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />
                    <span className="flex-1 text-[14px] font-bold text-[#1B2A4E]">{label}</span>
                    <ChevronRight className="h-4 w-4 text-[#8A919A]" aria-hidden="true" />
                  </button>
                ))}
              <button type="button" onClick={() => setSidebarOpen(true)} className="flex min-h-[56px] w-full items-center gap-3 px-3 text-left" data-me-item="menu">
                <MoreHorizontal className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />
                <span className="flex-1 text-[14px] font-bold text-[#1B2A4E]">More: services, groups and prayer wall</span>
                <ChevronRight className="h-4 w-4 text-[#8A919A]" aria-hidden="true" />
              </button>
            </div>
          )}
          {tab === 'home' && (
            <>
              {/* Self Check-in Card */}
              <div className="gf-card p-5 text-center">
                <p className="text-xs font-semibold text-[#8A919A]">
                  Multiplied Grace Service · 8:30 AM
                </p>
                {checkedIn ? (
                  <div className="mt-4 flex flex-col items-center gap-2">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#3BA776]/[0.12] text-[#246E4C]">
                      <CheckCircle2 className="h-7 w-7" />
                    </span>
                    <p className="text-[16px] font-bold text-[#1B2A4E]">
                      Checked in
                    </p>
                  </div>
                ) : !allowCheckIn ? (
                  <p className="mt-4 rounded-[14px] bg-[#F4F6FA] px-4 py-3 text-[13px] font-semibold text-[#5C636B]">
                    Check in with an usher or at the welcome desk.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCheckedIn(true)}
                    className="mt-4 min-h-[50px] w-full rounded-full bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E]"
                  >
                    Self check in
                  </button>
                )}
              </div>

              <MemberChats onOpen={() => setTab('chat')} />

              <div className={`grid gap-3 ${showGiving ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <button
                  type="button"
                  onClick={() => setTab('attendance')}
                  className="gf-card flex flex-col items-center gap-2 p-4"
                >
                  <ProgressRing value={88} size={56} strokeWidth={5} progressColor="#A6CE39" />
                  <p className="text-[13px] font-bold text-[#1B2A4E]">
                    Attendance
                  </p>
                </button>

                {showGiving && <button
                  type="button"
                  onClick={() => setTab('giving')}
                  className="gf-card flex flex-col items-center justify-center gap-2 p-4"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E8ECF5] text-[#1B2A4E]">
                    <Wallet className="h-6 w-6" />
                  </span>
                  <p className="text-[13px] font-bold tabular-nums text-[#1B2A4E]">
                    {fmtGhsShort(giving.total)}
                  </p>
                </button>}
              </div>

              {allowPrayer && (
                <button
                  type="button"
                  onClick={() => setTab('prayer')}
                  className="gf-card flex min-h-[56px] w-full items-center justify-between px-5 py-4"
                >
                  <span className="text-[14px] font-bold text-[#1B2A4E]">
                    Send prayer request
                  </span>
                  <HeartHandshake className="h-5 w-5 text-[#2B4373]" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setTab('details')}
                className="gf-card flex min-h-[56px] w-full items-center justify-between px-5 py-4"
              >
                <span className="text-[14px] font-bold text-[#1B2A4E]">
                  My contact details
                </span>
                <Pencil className="h-5 w-5 text-[#2B4373]" />
              </button>
              <MemberNews onAll={() => setTab('news')} />
            </>
          )}

          {tab === 'attendance' && (
            <div className="gf-card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                  My attendance
                </h3>
                <StatusPill label="88%" variant="active" />
              </div>
              {[
                { d: '20 Dec', s: 'Multiplied Grace', st: 'Present' },
                { d: '16 Dec', s: 'Ayeduase Cell', st: 'Present' },
                { d: '13 Dec', s: 'Multiplied Grace', st: 'Present' },
                { d: '06 Dec', s: 'Koinonia Service', st: 'Excused' },
              ].map((row) => (
                <div
                  key={row.d}
                  className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3 text-[13px]"
                >
                  <div>
                    <p className="font-bold text-[#1B2A4E]">{row.s}</p>
                    <p className="text-xs text-[#8A919A]">{row.d}</p>
                  </div>
                  <StatusPill
                    label={row.st}
                    variant={row.st === 'Present' ? 'active' : 'warning'}
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'giving' && showGiving && <MyGivingCard person={me} />}

          {tab === 'details' && (
            <div className="gf-card space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[16px] font-bold text-[#1B2A4E]">My contact details</h3>
                {allowEdit && !editing && (
                  <button type="button" onClick={startEdit} className="min-h-[40px] rounded-full bg-[#F2F4F8] px-4 text-[12.5px] font-bold text-[#1B2A4E]">
                    Edit
                  </button>
                )}
              </div>
              {detailsSaved && <p role="status" className="rounded-[12px] bg-[#3BA776]/12 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#246E4C]">Saved. Your branch office can see the change.</p>}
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
                    <button type="submit" className="min-h-[46px] flex-1 rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]">Save</button>
                    <button type="button" onClick={() => setEditing(false)} className="min-h-[46px] rounded-full bg-[#F2F4F8] px-5 text-[14px] font-bold text-[#1B2A4E]">Cancel</button>
                  </div>
                </form>
              ) : (
                <dl className="space-y-2.5 text-[13.5px]">
                  {[
                    ['Phone', record?.phone ?? me.phone],
                    ['Email', record?.email || 'Not given'],
                    ['Address', record?.address || 'Not given'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3">
                      <dt className="text-[#8A919A]">{k}</dt>
                      <dd className="text-right font-semibold text-[#1B2A4E]">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {!allowEdit && <p className="text-[12.5px] text-[#5C636B]">To change these, ask your branch office.</p>}
            </div>
          )}

          {tab === 'prayer' && allowPrayer && (
            <div data-member-section="prayer">
              <CompactContext.Provider value>
                <MemberPrayer personName={me.fullName} />
              </CompactContext.Provider>
            </div>
          )}
        </div>

        {/* Bottom Tab Bar (44px+ targets). On phones the app's member bar takes its place. */}
        <nav
          aria-label="Member portal tabs"
          className={`hidden lg:grid ${allowPrayer ? 'grid-cols-5' : 'grid-cols-4'} bg-white px-2 py-2`}
          style={{ boxShadow: '0 -6px 20px rgba(27,42,78,0.06)' }}
        >
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'chat', label: 'Chat', icon: MessageCircle },
              { id: 'news', label: 'News', icon: Megaphone },
              { id: 'prayer', label: 'Prayer', icon: HeartHandshake },
              { id: 'me', label: 'Me', icon: User },
            ] as { id: MemberTab; label: string; icon: typeof Home }[]
          ).filter((item) => item.id !== 'prayer' || allowPrayer).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id || (item.id === 'me' && UNDER_ME.includes(tab));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[14px] text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                    : 'text-[#8A919A]'
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </MobilePreviewFrame>
  );
}

/** Current announcements for Kofi, the sample member. Expired ones drop off. */
function MemberNews({ onAll }: { onAll: () => void }) {
  const { store, write } = useComms();
  const dir = getDirectory();
  const kofi = USER_BY_ID['u-agyemang'];
  const me = keyOf(kofi, dir);
  const now = new Date().toISOString();
  const list = sortForFeed(visibleTo(store.announcements, kofi, dir).filter((a) => isCurrent(a, now))).slice(0, 4);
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

/** The member's chats: unread count and the latest message, opening the chat list. */
function MemberChats({ onOpen }: { onOpen: () => void }) {
  const { state } = useSettings();
  const { store } = useComms();
  const dir = getDirectory();
  const kofi = USER_BY_ID['u-agyemang'];
  const users = useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
  const { total, latest } = useMemo(() => unreadTotal(kofi, { dir, users, store: store.chat }), [kofi, dir, users, store.chat]);
  const me = viewerKey(kofi, dir);
  return (
    <button type="button" onClick={onOpen} className="gf-card flex min-h-[72px] w-full items-center gap-3 px-5 py-4 text-left" data-member-chats>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E8ECF5] text-[#2B4373]">
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-bold text-[#1B2A4E]">Chats</span>
          {total > 0 && <span className="rounded-full bg-[#A6CE39] px-2 text-[11.5px] font-bold text-[#1B2A4E]">{total} new</span>}
        </span>
        <span className="block truncate text-[12.5px] text-[#5C636B]">
          {latest ? `${latest.chat.kind === 'direct' ? otherName(latest.chat, me, dir) : latest.chat.name}: ${latest.message.text || latest.message.file?.name || latest.message.card?.title || ''}` : 'Your groups, teams and church news'}
        </span>
      </span>
    </button>
  );
}
