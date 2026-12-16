import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Bell,
  LogOut,
  MessageCircleMore,
  RefreshCw,
  Search,
  SquarePen,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type Conversation, details, openPrivate } from '@/entities/conversation';
import { type Account } from '@/entities/session';
import { FindUser } from '@/entities/user';
import { EditProfile } from '@/features/edit-profile';
import { CreateGroup } from '@/features/create-group';
import { Avatar, Button, ErrorText, Modal } from '@/shared/ui';
type Props = {
  user: Account;
  items: Conversation[];
  loading: boolean;
  error: Error | null;
  refresh: () => void;
  selected?: string;
  present: string[];
  unread: Record<string, number>;
  sounds: boolean;
  toggleSound: () => void;
  select: (id: string) => void;
  open: (chat: Conversation) => void;
  logout: () => void;
  saved: (user: Account) => void;
};
type View = 'profile' | 'private' | 'group' | 'alerts';
export function Sidebar({
  user,
  items,
  loading,
  error,
  refresh,
  selected,
  present,
  unread,
  sounds,
  toggleSound,
  select,
  open,
  logout,
  saved,
}: Props) {
  const [view, setView] = useState<View>();
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState('All');
  const close = () => setView(undefined);
  function show(chat: Conversation) {
    close();
    setTerm('');
    setFilter('All');
    open(chat);
  }
  const start = useMutation({ mutationFn: openPrivate, onSuccess: show });
  const alerts = items.filter((chat) => unread[chat._id]);
  const count = alerts.reduce((total, chat) => total + (unread[chat._id] ?? 0), 0);
  const filtered = items.filter(
    (chat) =>
      (filter === 'All' || (filter === 'Groups' ? chat.isGroupChat : unread[chat._id])) &&
      details(chat, user._id).name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const soundLabel = sounds ? 'Mute sounds' : 'Enable sounds';
  return (
    <>
      <nav aria-label="Your account" className="rail">
        <div className="logo" title="Chatify">
          <MessageCircleMore />
        </div>
        <button
          className="icon relative"
          title="Notifications"
          aria-label={'Notifications, ' + count + ' unread'}
          onClick={() => setView('alerts')}
        >
          <Bell />
          {count > 0 && <span className="badge">{count}</span>}
        </button>
        <button
          className="icon"
          title={soundLabel}
          aria-label={soundLabel}
          onClick={toggleSound}
        >
          {sounds ? <Volume2 /> : <VolumeX />}
        </button>
        <button
          className="profile"
          title="Your profile"
          aria-label="Your profile"
          onClick={() => setView('profile')}
        >
          <Avatar name={user.fullname} photo={user.profileImage?.secure_url} />
        </button>
        <button className="icon" title="Sign out" aria-label="Sign out" onClick={logout}>
          <LogOut />
        </button>
      </nav>
      <aside className="sidebar">
        <div className="side-head stack">
          <div className="row">
            <h1>Chats</h1>
            <button
              className="icon ml-auto"
              aria-label="Refresh conversations"
              title="Refresh conversations"
              onClick={refresh}
            >
              <RefreshCw size={17} />
            </button>
            <button
              className="icon"
              aria-label="New group"
              title="New group"
              onClick={() => setView('group')}
            >
              <Users />
            </button>
            <button
              className="icon primary"
              aria-label="New chat"
              title="New chat"
              onClick={() => {
                start.reset();
                setView('private');
              }}
            >
              <SquarePen />
            </button>
          </div>
          <div className="search">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search chats"
              placeholder="Search chats"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
            />
          </div>
          <div className="row filters">
            {['All', 'Unread', 'Groups'].map((item) => (
              <button
                key={item}
                className="chip"
                aria-pressed={item === filter}
                onClick={() => setFilter(item)}
              >
                {item}
                {item === 'Unread' && count > 0 ? ' ' + count : ''}
              </button>
            ))}
          </div>
        </div>
        <div className="threads">
          {loading ? (
            <p role="status">Loading chats…</p>
          ) : error ? (
            <>
              <ErrorText error={error} />
              <Button onClick={refresh}>Retry</Button>
            </>
          ) : !filtered.length ? (
            <div className="empty">
              <p>{!items.length ? 'Start your first chat' : 'No matching chats'}</p>
              <button className="link" onClick={() => setView('private')}>
                Find someone
              </button>
            </div>
          ) : (
            filtered.map((chat) => {
              const { id, name, photo } = details(chat, user._id);
              const latest = chat.latestMessage;
              const total = unread[chat._id] ?? 0;
              return (
                <button
                  key={chat._id}
                  className="thread"
                  aria-label={name}
                  aria-current={selected === chat._id}
                  onClick={() => select(chat._id)}
                >
                  <span className="relative">
                    <Avatar name={name} photo={photo} />
                    {id && present.includes(id) && <span className="dot" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="truncate">{name}</strong>
                    <span className="preview truncate">
                      {latest
                        ? (latest.sender._id === user._id
                            ? 'You: '
                            : chat.isGroupChat
                              ? latest.sender.username + ': '
                              : '') + latest.content
                        : 'No messages yet'}
                    </span>
                  </span>
                  <span className="meta">
                    {latest && (
                      <time>
                        {new Date(latest.createdAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </time>
                    )}
                    {total > 0 && <span className="badge">{total}</span>}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>
      {view === 'profile' && <EditProfile user={user} saved={saved} close={close} />}
      {view === 'group' && <CreateGroup open={show} close={close} />}
      {view === 'private' && (
        <Modal title="New chat" close={close}>
          <FindUser disabled={start.isPending} choose={(person) => start.mutate(person._id)} />
          <ErrorText error={start.error} />
        </Modal>
      )}
      {view === 'alerts' && (
        <Modal title="Notifications" close={close}>
          {alerts.length ? (
            alerts.map((chat) => (
              <button
                className="row person"
                key={chat._id}
                onClick={() => {
                  close();
                  select(chat._id);
                }}
              >
                {details(chat, user._id).name}
                <span className="badge">{unread[chat._id]}</span>
              </button>
            ))
          ) : (
            <p>You’re all caught up.</p>
          )}
        </Modal>
      )}
    </>
  );
}
