import type { QueryClient } from '@tanstack/react-query';
import { acknowledge, applyReceipts, history, pending, receiptEvent } from '@/entities/message';
import { chats } from '@/entities/conversation';
import { HttpError } from '@/shared/http';

type Status = 'delivered' | 'read';

// This queue only lives for the authenticated socket's lifetime. MongoDB
// remains the source of truth when a tab closes before a request completes.
export function syncReceipts(client: QueryClient, userId: string, expire: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const queue = new Map<string, Map<string, Status>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let refresh: ReturnType<typeof setTimeout> | undefined;
  let syncing = false;

  function update(raw: unknown) {
    const event = receiptEvent.safeParse(raw);
    if (signal.aborted || !event.success) return;
    applyReceipts(client, userId, event.data);
    if (event.data.updates.some((r) => r.userId === userId && r.readAt)) refreshChats();
  }
  function refreshChats() {
    if (refresh) return;
    refresh = setTimeout(() => {
      refresh = undefined;
      void client.invalidateQueries({ queryKey: chats(userId).queryKey });
    }, 80);
  }
  function enqueue(chatId: string, id: string, status: Status) {
    if (signal.aborted) return;
    const batch = queue.get(chatId) ?? new Map<string, Status>();
    if (batch.get(id) !== 'read') batch.set(id, status);
    queue.set(chatId, batch);
    if (!timer) timer = setTimeout(flush, 100);
  }
  function retryable(error: unknown) {
    if (signal.aborted) return false;
    if (error instanceof HttpError) {
      if (error.status === 401) expire();
      if (error.status >= 400 && error.status < 500 && error.status !== 429) return false;
    }
    return true;
  }
  async function flush() {
    timer = undefined;
    const batches = Array.from(queue);
    queue.clear();
    for (const [chatId, entries] of batches) {
      for (const status of ['read', 'delivered'] as const) {
        const ids = Array.from(entries)
          .filter(([, value]) => value === status)
          .map(([id]) => id);
        for (let start = 0; start < ids.length; start += 100) {
          if (signal.aborted) return;
          const chunk = ids.slice(start, start + 100);
          try {
            update(await acknowledge(chatId, chunk, status, signal));
          } catch (error) {
            if (!retryable(error)) continue;
            if (!timer) timer = setTimeout(flush, 10000);
            for (const id of chunk) enqueue(chatId, id, status);
          }
        }
      }
    }
  }
  async function catchUp() {
    if (syncing || signal.aborted || !navigator.onLine) return;
    syncing = true;
    try {
      // Bound recovery work per pass, including when another device is draining.
      for (let page = 0; page < 10; page++) {
        const { messages } = await pending(signal);
        if (!messages.length || signal.aborted) break;
        const batches = new Map<string, string[]>();
        for (const { _id, chat } of messages) {
          const ids = batches.get(chat) ?? [];
          ids.push(_id);
          batches.set(chat, ids);
        }
        refreshChats();
        for (const [chatId, ids] of batches) {
          if (signal.aborted) return;
          void client.invalidateQueries({ queryKey: history(userId, chatId).queryKey });
          update(await acknowledge(chatId, ids, 'delivered', signal));
        }
        if (messages.length < 100) break;
      }
    } catch (error) {
      // The next reconnect or periodic pass rechecks undelivered records.
      retryable(error);
    } finally {
      syncing = false;
    }
  }
  const interval = setInterval(catchUp, 60000);
  return {
    update,
    enqueue,
    catchUp,
    refreshChats,
    dispose() {
      controller.abort();
      clearInterval(interval);
      clearTimeout(timer);
      clearTimeout(refresh);
      queue.clear();
    },
  };
}
