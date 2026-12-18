import { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Send, Smile } from 'lucide-react';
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
  const input = useRef<HTMLTextAreaElement>(null);
  const [emoji, setEmoji] = useState(false);
  const client = useQueryClient();
  const post = useMutation({
    mutationFn: ({ text, id }: { text: string; id: string }) => send(chatId, text, id),
    onSuccess: (item) => {
      receive(client, userId, item);
      setDraft('');
      void client.invalidateQueries({ queryKey: chats(userId).queryKey });
    },
  });
  const canSend = online && !!draft.trim() && !post.isPending;
  return (
    <div className="composer">
      {post.isPending && <p role="status">Sending…</p>}
      <ErrorText error={post.error} />
      {post.isError && post.variables.text === draft.trim() && (
        <button className="chip" disabled={!online} onClick={() => post.mutate(post.variables)}>
          Retry send
        </button>
      )}
      {emoji && (
        <div className="emojis" role="group" aria-label="Emoji">
          {Array.from('😀😂🥰😎😅🤔🥳👋👍🙌👏💚✨🔥🎉🚀').map((symbol) => (
            <button
              key={symbol}
              onClick={() => {
                if (draft.length + symbol.length <= 5000) setDraft(draft + symbol);
                setEmoji(false);
                input.current?.focus();
              }}
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSend) {
            typing(false);
            setEmoji(false);
            const text = draft.trim();
            const id =
              post.isError && post.variables.text === text
                ? post.variables.id
                : crypto.randomUUID();
            post.mutate({ text, id });
            input.current?.focus();
          }
        }}
      >
        <button
          className="icon"
          aria-label="Choose emoji"
          aria-expanded={emoji}
          disabled={post.isPending}
          type="button"
          onClick={() => setEmoji(!emoji)}
        >
          <Smile />
        </button>
        <textarea
          ref={input}
          aria-label="Message"
          placeholder="Write a message…"
          rows={1}
          readOnly={post.isPending}
          maxLength={5000}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            typing(!!event.target.value);
          }}
          onBlur={() => typing(false)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
            if (event.key === 'Escape') setEmoji(false);
          }}
        />
        <button
          className="icon primary"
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
