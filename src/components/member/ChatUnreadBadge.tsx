import { useMemo } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { useComms } from '../../comms/store';
import { getDirectory } from '../../comms/directory';
import { unreadTotal } from '../../comms/chat';
import { accessOf } from '../../settings/access';
import { DemoUser } from '../../settings/types';

/** Unread chats, shown on the Chat tab. Its own file so the shell does not download the chat rules up front. */
export function ChatUnreadBadge() {
  const { state, user } = useSettings();
  const { store } = useComms();
  const unread = useMemo(() => {
    const users = Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>;
    return unreadTotal(user, { dir: getDirectory(), users, store: store.chat }).total;
  }, [state, user, store.chat]);
  if (unread <= 0) return null;
  return (
    <span className="absolute right-[16%] top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-p-lemon px-1 text-p-label font-bold text-p-navy" aria-label={`${unread} unread`} data-chat-unread>
      {unread > 99 ? '99+' : unread}
    </span>
  );
}
