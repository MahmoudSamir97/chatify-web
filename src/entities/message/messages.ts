import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/http';

export const message = z.object({
  _id: z.string().min(1),
  chat: z.object({ _id: z.string().min(1) }),
  sender: z.object({
    _id: z.string().min(1),
    username: z.string(),
    profileImage: z.object({ secure_url: z.string() }).optional(),
  }),
  content: z.string(),
  createdAt: z.iso.datetime(),
});
export type Message = z.infer<typeof message>;
const key = (userId: string, chatId: string) => ['messages', userId, chatId];
export function reconcile(previous: Message[], incoming: Message[]) {
  const byId = new Map(previous.map((m) => [m._id, m]));
  for (const item of incoming) byId.set(item._id, item);
  return Array.from(byId.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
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
export async function send(chatId: string, content: string) {
  const { newMessage } = await request(
    z.object({ newMessage: message.refine((m) => m.chat._id === chatId) }),
    { method: 'post', url: '/message', data: { chatId, content } },
  );
  return newMessage;
}
