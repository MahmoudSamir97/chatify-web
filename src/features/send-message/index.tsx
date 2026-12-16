import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { receive, send } from '@/entities/message';
import { chats } from '@/entities/conversation';
import { ErrorText } from '@/shared/ui';

type Props = {
  userId: string;
  chatId: string;
  online: boolean;
  typing: (active: boolean) => void;
};
export function Composer({ userId, chatId, online, typing }: Props) {
  const [draft, setDraft] = useState('');
  const client = useQueryClient();
  const post = useMutation({
    mutationFn: (text: string) => send(chatId, text),
    onSuccess: (item) => {
      receive(client, userId, item);
      setDraft('');
      void client.invalidateQueries({ queryKey: chats(userId).queryKey });
    },
  });
  const canSend = online && !!draft.trim() && !post.isPending;
  return (
    <div className="composer">
      <ErrorText error={post.error} />
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSend) {
            typing(false);
            post.mutate(draft.trim());
          }
        }}
      >
        <input
          aria-label="Message"
          placeholder="Write a message…"
          disabled={post.isPending}
          maxLength={5000}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            typing(!!event.target.value);
          }}
          onBlur={() => typing(false)}
        />
        <button
          className="icon send"
          type="submit"
          aria-label="Send message"
          disabled={!canSend}
        >
          <Send />
        </button>
      </form>
    </div>
  );
}
