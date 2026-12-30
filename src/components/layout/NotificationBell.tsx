import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthRole } from '../../context/AuthRoleContext';
import { Bell, Lock } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { agoLabel, NOTICE_TABS, NoticeTab, noticesFor } from '../../comms/notifications';
import { readNoticeIds } from '../../comms/readState';
import { useCare } from '../../care/store';
import { useGivingNotices } from '../../ledger/useGivingNotices';
import { workPathFor, workRolesOf } from '../../work/roles';

/** The bell: Needs action, Updates, Mentions. Each item opens its record. */
/** `phone`: the member app and work view use the darker red, so the white count reads at 4.5 to 1. */
export function NotificationBell({ onOpen, phone = false }: { onOpen?: () => void; phone?: boolean }) {
  const { user } = useSettings();
  const go = useNavigate();
  const { roleId } = useAuthRole();
  // Members stay inside their portal: communication links open its sections. In the work view, links open
  // the phone screen for them when there is one.
  const navigate = (path: string) =>
    go(
      roleId !== 'member'
        ? phone ? workPathFor(path, workRolesOf(user)) : path
        : path.includes('/preferences')
          ? '/mobile/member?tab=preferences'
          : path.startsWith('/communication/chat')
            ? '/mobile/member?tab=chat'
            : path.startsWith('/communication')
              ? '/mobile/member?tab=news'
              : path,
    );
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<NoticeTab>('action');
  const [read, setRead] = useState<string[]>(() => readNoticeIds(user.id));
  useEffect(() => setRead(readNoticeIds(user.id)), [user.id]);
  // Care alerts arrive while the page is open, so the bell listens to the care store too.
  const { store: careStore } = useCare();
  const giving = useGivingNotices(roleId === 'member');
  const notices = useMemo(() => [...giving, ...noticesFor(user).map((n) => (roleId === 'member' && n.tab === 'mention' ? { ...n, tab: 'update' as const } : n))], [giving, user, careStore, roleId]);
  const tabs = roleId === 'member' ? NOTICE_TABS.filter((x) => x.id !== 'mention') : NOTICE_TABS;
  const unread = notices.filter((n) => !read.includes(n.id));
  const shown = notices.filter((n) => n.tab === tab);

  const markRead = (ids: string[]) => {
    const next = [...new Set([...read, ...ids])];
    setRead(next);
    // The full store loads only when something is marked read.
    void import('../../comms/store').then(({ readComms, writeComms }) => {
      const s = readComms();
      writeComms({ ...s, read: { ...s.read, [user.id]: next } });
    });
  };

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          onOpen?.();
        }}
        aria-expanded={open}
        aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ''}`}
        className="gf-soft-shadow relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#1B2A4E] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
      >
        <Bell className="h-5 w-5" />
        {unread.length > 0 && (
          <span className={`absolute -top-0.5 -right-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full ${phone ? 'bg-p-stop' : 'bg-[#E5534B]'} px-1 text-[10.5px] font-extrabold tabular-nums text-white ring-2 ring-[#F4F6FA]`}>
            {unread.length}
          </span>
        )}
      </button>

      {open && (
        <div data-notification-centre className="absolute right-0 z-40 mt-2.5 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] bg-white p-2" style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.14)' }}>
          <div className="flex items-center justify-between px-3 pt-2 pb-2">
            <span className="text-sm font-bold text-[#1B2A4E]">Notifications</span>
            {unread.length > 0 && (
              <button type="button" onClick={() => markRead(notices.map((n) => n.id))} className="min-h-[32px] text-xs font-semibold text-[#2B4373] hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          <div role="tablist" aria-label="Notification types" className="mx-1 mb-2 flex rounded-full bg-[#F2F4F8] p-1">
            {tabs.map((t) => {
              const n = unread.filter((x) => x.tab === t.id).length;
              return (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-full text-[12px] font-bold ${tab === t.id ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}>
                  {t.label}
                  {n > 0 && <span className="rounded-full bg-[#A6CE39] px-1.5 text-[10.5px] text-[#1B2A4E]">{n}</span>}
                </button>
              );
            })}
          </div>
          {shown.length === 0 ? (
            <p className="px-3.5 py-6 text-center text-[13px] text-[#5C636B]">Nothing here.</p>
          ) : (
            <ul className="max-h-[360px] space-y-1 overflow-y-auto">
              {shown.map((item) => {
                const isUnread = !read.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        markRead([item.id]);
                        setOpen(false);
                        navigate(item.path);
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-[14px] px-3.5 py-2.5 text-left transition-colors ${isUnread ? 'bg-[#F1F8E0]/60' : 'hover:bg-[#F2F4F8]'}`}
                    >
                      {item.private && <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2B4373]" aria-label="Private item" />}
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-[#1B2A4E]">{item.title}</span>
                        {item.detail && <span className="mt-0.5 block text-xs text-[#5C636B]">{item.detail}</span>}
                        <span className="mt-0.5 block text-xs text-[#8A919A]">{agoLabel(item.ago)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" onClick={() => { setOpen(false); navigate('/communication/chat/preferences'); }} className="mt-1 flex min-h-[44px] w-full items-center justify-center rounded-[14px] text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F2F4F8]" data-my-preferences>
            My preferences
          </button>
        </div>
      )}
    </div>
  );
}
