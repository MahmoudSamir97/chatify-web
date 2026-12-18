import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Settings2 } from 'lucide-react';
import { history } from '@/entities/message';
import { type Conversation, details } from '@/entities/conversation';
import { Composer } from '@/features/send-message';
import { ManageGroup } from '@/features/manage-group';
import { IconButton, Avatar, Button, ErrorText } from '@/shared/ui';
import type { MarkRead } from './visible-reads';
import { Timeline } from './timeline';

type Props = {
  markRead: MarkRead;
  chat: Conversation;
  userId: string;
  online: boolean;
  typing: (active: boolean) => void;
  isTyping: boolean;
  present: string[];
  back: () => void;
};
export function Panel({
  markRead,
  chat,
  userId,
  online,
  typing,
  isTyping,
  present,
  back,
}: Props) {
  const messages = useQuery(history(userId, chat._id));
  const [manage, setManage] = useState(false);
  const { name, photo, id } = details(chat, userId);
  const active = id && present.includes(id);
  return (
    <section className="panel" aria-label="Conversation">
      <header className="row">
        <IconButton className="icon back" label="Back to chats" onClick={back}>
          <ArrowLeft />
        </IconButton>
        <Avatar name={name} photo={photo} />
        <div className="min-w-0">
          <h2 className="truncate">{name}</h2>
          <p className={active ? 'online' : ''} role="status">
            {isTyping
              ? 'Typing…'
              : chat.isGroupChat
                ? chat.users.length + ' members'
                : active
                  ? 'Online'
                  : 'Offline'}
          </p>
        </div>
        {chat.isGroupChat && (
          <IconButton
            className="icon ml-auto"
            label="Group details"
            onClick={() => setManage(true)}
          >
            <Settings2 />
          </IconButton>
        )}
      </header>
      {messages.isPending ? (
        <p role="status" className="empty">
          Loading messages…
        </p>
      ) : messages.isError ? (
        <div className="empty">
          <ErrorText error={messages.error} />
          <Button onClick={() => void messages.refetch()}>Retry</Button>
        </div>
      ) : (
        <Timeline
          markRead={markRead}
          members={chat.users}
          peer={name}
          messages={messages.data}
          userId={userId}
          group={chat.isGroupChat}
        />
      )}
      <Composer
        userId={userId}
        chatId={chat._id}
        online={online && !messages.isError}
        typing={typing}
      />
      {manage && (
        <ManageGroup userId={userId} chat={chat} close={() => setManage(false)} leave={back} />
      )}
    </section>
  );
}
