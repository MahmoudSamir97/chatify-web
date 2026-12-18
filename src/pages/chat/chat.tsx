import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessagesSquare, WifiOff } from 'lucide-react';
import type { Account } from '@/entities/session';
import { chats, type Conversation } from '@/entities/conversation';
import { Panel } from '@/widgets/conversation-panel';
import { Sidebar } from '@/widgets/sidebar';
import { useInbox } from './model/selection';
import { useLive } from './model/live';

type Props = {
  user: Account;
  expire: () => void;
  logout: () => void;
  saved: (user: Account) => void;
};
export function Chat({ user, expire, logout, saved }: Props) {
  const inbox = useInbox();
  const client = useQueryClient();
  const list = useQuery(chats(user._id));
  const selected = list.data?.find((chat) => chat._id === inbox.selected);
  const live = useLive(user._id, selected?._id ?? null, expire);
  useEffect(() => () => useInbox.setState(useInbox.getInitialState()), []);
  function open(chat: Conversation) {
    client.setQueryData(chats(user._id).queryKey, (old) => [
      {
        ...chat,
        unreadCount: chat.unreadCount ?? old?.find((c) => c._id === chat._id)?.unreadCount,
      },
      ...(old ?? []).filter((c) => c._id !== chat._id),
    ]);
    inbox.select(chat._id);
    void list.refetch();
  }
  return (
    <main className={'workspace' + (selected ? ' active' : '')}>
      <Sidebar
        user={user}
        saved={saved}
        logout={logout}
        items={list.data ?? []}
        loading={list.isPending}
        error={list.error}
        refresh={() => void list.refetch()}
        selected={selected?._id}
        present={live.present}
        sounds={inbox.sounds}
        toggleSound={inbox.toggleSound}
        select={inbox.select}
        open={open}
      />
      {!live.online && (
        <p role="status" className="offline">
          <WifiOff size={16} /> Reconnecting…
        </p>
      )}
      {selected ? (
        <Panel
          key={selected._id}
          userId={user._id}
          chat={selected}
          back={() => inbox.select(null)}
          {...live}
        />
      ) : (
        <div className="empty welcome">
          <MessagesSquare size={48} />
          <h2>Welcome, {user.fullname.split(' ')[0]}</h2>
          <p>Choose a conversation or start a new chat.</p>
        </div>
      )}
    </main>
  );
}
