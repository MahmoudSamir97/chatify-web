import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/http';

const image = z.object({ secure_url: z.string() });
const person = z.object({
  _id: z.string().min(1),
  username: z.string(),
  profileImage: image.optional(),
});
export const conversation = z.object({
  _id: z.string().min(1),
  chatName: z.string(),
  isGroupChat: z.boolean(),
  users: z.array(person),
  groupAdmin: person.nullish(),
  chatImage: image.optional(),
  latestMessage: z
    .object({
      _id: z.string(),
      sender: person,
      content: z.string(),
      createdAt: z.iso.datetime(),
    })
    .nullish(),
  updatedAt: z.iso.datetime(),
});
export type Conversation = z.infer<typeof conversation>;
export const chats = (userId: string) =>
  queryOptions({
    queryKey: ['chats', userId],
    queryFn: async ({ signal }) =>
      (
        await request(z.object({ populatedChats: z.array(conversation) }), {
          url: '/chat',
          signal,
        })
      ).populatedChats,
    refetchInterval: 60000,
  });
export function details(chat: Conversation, userId: string) {
  const peer = chat.users.find((person) => person._id !== userId);
  return chat.isGroupChat
    ? { name: chat.chatName, photo: chat.chatImage?.secure_url }
    : {
        name: peer?.username ?? 'Unknown user',
        photo: peer?.profileImage?.secure_url,
        id: peer?._id,
      };
}
