import { useQuery } from '@tanstack/react-query';
import { history } from '@/entities/message';
import { type Conversation, details } from '@/entities/conversation';
import { Composer } from '@/features/send-message';
import { Button, ErrorText } from '@/shared/ui';
type Props = {
  chat: Conversation;
  userId: string;
  online: boolean;
  typing: (active: boolean) => void;
  isTyping: boolean;
  present: string[];
};
export function Panel({ chat, userId, online, typing, isTyping }: Props) {
  const messages = useQuery(history(userId, chat._id));
  return (
    <section className="panel">
      <h2>{details(chat, userId).name}</h2>
      {messages.isPending && <p role="status">Loading messages…</p>}
      <ErrorText error={messages.error} />
      {messages.isError && <Button onClick={() => void messages.refetch()}>Retry</Button>}
      <div role="log" aria-label="Messages">
        {messages.data?.map((m) => (
          <p key={m._id}>{m.content}</p>
        ))}
      </div>
      {isTyping && <span>Typing…</span>}
      <Composer userId={userId} chatId={chat._id} online={online} typing={typing} />
    </section>
  );
}
