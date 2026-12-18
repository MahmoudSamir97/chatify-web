import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/http';

const receipt = z.object({
  userId: z.string().min(1),
  deliveredAt: z.iso.datetime().optional(),
  readAt: z.iso.datetime().optional(),
});
type Receipt = z.infer<typeof receipt>;
export const receiptEvent = z.object({
  chatId: z.string().min(1),
  updates: z
    .array(receipt.extend({ messageId: z.string().min(1), deliveredAt: z.iso.datetime() }))
    .max(100),
});
type ReceiptEvent = z.infer<typeof receiptEvent>;

export const message = z.object({
  _id: z.string().min(1),
  chat: z.object({ _id: z.string().min(1) }),
  sender: z.object({
    _id: z.string().min(1),
    username: z.string(),
    profileImage: z.object({ secure_url: z.string() }).optional(),
  }),
  content: z.string(),
  receipts: z.array(receipt).optional(),
  createdAt: z.iso.datetime(),
});
export type Message = z.infer<typeof message>;
const key = (userId: string, chatId: string) => ['messages', userId, chatId];
function earliest(a?: string, b?: string) {
  return a && b ? (a < b ? a : b) : (a ?? b);
}
// Receipt timestamps can only advance a message's state, even on stale snapshots.
function mergeReceipts(current: Receipt[], updates: Receipt[]) {
  const changes = new Map(updates.map((r) => [r.userId, r]));
  return current.map((r) => {
    const next = changes.get(r.userId);
    if (!next) return r;
    return {
      userId: r.userId,
      deliveredAt: earliest(r.deliveredAt, next.deliveredAt),
      readAt: earliest(r.readAt, next.readAt),
    };
  });
}

export function applyReceipts(client: QueryClient, userId: string, event: ReceiptEvent) {
  const changes = new Map(event.updates.map((update) => [update.messageId, update]));
  const queryKey = key(userId, event.chatId);
  const cached = client.getQueryData<Message[]>(queryKey);
  if (
    client.isFetching({ queryKey }) &&
    !event.updates.every((r) => cached?.some((m) => m._id === r.messageId))
  ) {
    // A first history snapshot can predate a receipt for a still-uncached row.
    void client
      .cancelQueries({ queryKey }, { revert: false })
      .then(() => client.invalidateQueries({ queryKey }));
  }
  client.setQueryData<Message[]>(queryKey, (previous) =>
    previous?.map((item) => {
      const change = changes.get(item._id);
      if (!change || !item.receipts) return item;
      return { ...item, receipts: mergeReceipts(item.receipts, [change]) };
    }),
  );
}

export function reconcile(previous: Message[], incoming: Message[]) {
  const byId = new Map(previous.map((m) => [m._id, m]));
  for (const item of incoming) {
    const prior = byId.get(item._id)?.receipts;
    byId.set(
      item._id,
      prior ? { ...item, receipts: mergeReceipts(prior, item.receipts ?? []) } : item,
    );
  }
  return Array.from(byId.values()).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id),
  );
}
export const history = (userId: string, chatId: string) =>
  queryOptions({
    queryKey: key(userId, chatId),
    queryFn: async ({ signal, client }) => {
      const { messages } = await request(
        z.object({ messages: z.array(message.refine((m) => m.chat._id === chatId)) }),
        { url: '/message/' + encodeURIComponent(chatId), signal },
      );
      // A response snapshot can predate events received while it was in flight.
      return reconcile(client.getQueryData<Message[]>(key(userId, chatId)) ?? [], messages);
    },
  });
export function receive(client: QueryClient, userId: string, item: Message) {
  client.setQueryData<Message[]>(key(userId, item.chat._id), (previous) =>
    reconcile(previous ?? [], [item]),
  );
}
export async function send(chatId: string, content: string, clientId: string) {
  const { newMessage } = await request(
    z.object({ newMessage: message.refine((m) => m.chat._id === chatId) }),
    { method: 'post', url: '/message', data: { chatId, content, clientId } },
  );
  return newMessage;
}

export function acknowledge(
  chatId: string,
  messageIds: string[],
  status: 'read' | 'delivered',
  signal: AbortSignal,
) {
  return request(
    receiptEvent.refine((event) => event.chatId === chatId),
    {
      method: 'post',
      url: '/message/' + encodeURIComponent(chatId) + '/receipts',
      data: { messageIds, status },
      signal,
    },
  );
}

export function pending(signal: AbortSignal) {
  return request(
    z.object({
      messages: z
        .array(
          z.object({ _id: z.string().min(1), chat: z.string().min(1), content: z.string() }),
        )
        .max(100),
    }),
    { url: '/message/pending', signal },
  );
}
