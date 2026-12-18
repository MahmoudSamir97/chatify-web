import { useLayoutEffect, useState, useRef, Fragment } from 'react';
import type { Message } from '@/entities/message';
import type { Conversation } from '@/entities/conversation';
import { MessageStatus } from './message-status';
import { useVisibleReads, type MarkRead } from './visible-reads';
import { Avatar } from '@/shared/ui';

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
function day(date: string) {
  const value = new Date(date);
  return value.toDateString() === new Date().toDateString()
    ? 'Today'
    : value.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
export function Timeline({
  messages,
  members,
  markRead,
  userId,
  group,
  peer,
}: {
  members: Conversation['users'];
  markRead: MarkRead;
  peer: string;
  messages: Message[];
  userId: string;
  group: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  useVisibleReads(list, markRead);
  const pinned = useRef(true);
  const anchor = useRef<{ element: Element; top: number } | null>(null);
  const [first, setFirst] = useState(() => Math.max(0, messages.length - 60));
  const [away, setAway] = useState(false);

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (anchor.current) {
      el.scrollTop += anchor.current.element.getBoundingClientRect().top - anchor.current.top;
      anchor.current = null;
    } else if (pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages, first]);
  function older() {
    const element = list.current?.querySelector('article');
    if (element) anchor.current = { element, top: element.getBoundingClientRect().top };
    setFirst((current) => Math.max(0, current - 60));
  }
  return (
    <div className="timeline">
      <div
        ref={list}
        className="history"
        role="log"
        aria-label="Messages"
        tabIndex={0}
        onScroll={(event) => {
          const el = event.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 56;
          setAway(!pinned.current);
        }}
      >
        {first > 0 && (
          <button className="chip older" onClick={older}>
            Show older messages
          </button>
        )}
        {!messages.length && <p className="empty">No messages yet. Say hello!</p>}
        {messages.slice(first).map((m, index) => {
          const prior = messages[first + index - 1];
          const next = messages[first + index + 1];
          const mine = m.sender._id === userId;
          const unread = !mine && m.receipts?.some((r) => r.userId === userId && !r.readAt);
          const newDay = !index || !prior || day(m.createdAt) !== day(prior.createdAt);
          const starts = newDay || prior?.sender._id !== m.sender._id;
          const ends =
            next?.sender._id !== m.sender._id || day(m.createdAt) !== day(next.createdAt);
          return (
            <Fragment key={m._id}>
              {newDay && (
                <div className="day">
                  <span>{day(m.createdAt)}</span>
                </div>
              )}
              <article
                className={'message ' + (mine ? 'mine ' : '') + (starts ? 'starts' : '')}
              >
                {!mine && (
                  <span className="sender">
                    {ends && (
                      <Avatar
                        name={group ? m.sender.username : peer}
                        photo={m.sender.profileImage?.secure_url}
                      />
                    )}
                  </span>
                )}
                <div className="bubble">
                  {group && !mine && starts && <strong>{m.sender.username}</strong>}
                  <p>{m.content}</p>
                  <div className="message-meta">
                    <time
                      data-chat={m.chat._id}
                      data-unread={unread ? m._id : undefined}
                      dateTime={m.createdAt}
                    >
                      {clock.format(new Date(m.createdAt))}
                    </time>
                    {mine && <MessageStatus message={m} members={members} />}
                  </div>
                </div>
              </article>
            </Fragment>
          );
        })}
      </div>
      {away && (
        <button
          className="chip latest"
          onClick={() => {
            if (list.current) list.current.scrollTop = list.current.scrollHeight;
          }}
        >
          Jump to latest
        </button>
      )}
    </div>
  );
}
