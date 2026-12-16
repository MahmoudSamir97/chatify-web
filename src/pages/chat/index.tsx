import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Account } from '@/entities/session';
import { chats, details } from '@/entities/conversation';
import { Button, ErrorText } from '@/shared/ui';
import { Panel } from '@/widgets/conversation-panel';
import { useInbox } from './model/selection';
import { useLive } from './model/live';
export function Chat({
  user,
  expire,
  logout,
}: {
  user: Account;
  expire: () => void;
  logout: () => void;
}) {
  const inbox = useInbox();
  const list = useQuery(chats(user._id));
  const selected = list.data?.find((chat) => chat._id === inbox.selected);
  const live = useLive(user._id, selected?._id ?? null, expire);
  useEffect(() => () => useInbox.setState(useInbox.getInitialState()), []);
  return (
    <main className="workspace">
      <aside>
        <h1>Chats</h1>
        <Button onClick={logout}>Sign out</Button>
        {list.isPending && <p>Loading chats…</p>}
        <ErrorText error={list.error} />
        {list.data?.map((chat) => (
          <button key={chat._id} onClick={() => inbox.select(chat._id)}>
            {details(chat, user._id).name}
          </button>
        ))}
      </aside>
      {!live.online && <p role="status">Reconnecting…</p>}
      {selected ? (
        <Panel key={selected._id} userId={user._id} chat={selected} {...live} />
      ) : (
        <p>Select a conversation</p>
      )}
    </main>
  );
}
