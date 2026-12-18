import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/http';

const image = z.object({ secure_url: z.string() });
const person = z.object({
  _id: z.string().min(1),
  username: z.string(),
  fullname: z.string().optional(),
  profileImage: image.optional(),
});
export const conversation = z.object({
  _id: z.string().min(1),
  chatName: z.string(),
  unreadCount: z.number().int().nonnegative().optional(),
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
        name: peer?.fullname ?? peer?.username ?? 'Unknown user',
        photo: peer?.profileImage?.secure_url,
        id: peer?._id,
      };
}

export async function openPrivate(userId: string) {
  return (
    await request(z.object({ newChatWithPopulated: conversation }), {
      method: 'post',
      url: '/chat',
      data: { userId },
    })
  ).newChatWithPopulated;
}
export function createGroup(input: { groupName: string; users: string[]; photo?: File }) {
  const data = new FormData();
  data.append('groupName', input.groupName);
  data.append('users', input.users.join(','));
  if (input.photo) data.append('groupImage', input.photo);
  return request(conversation, { method: 'post', url: '/chat/create-group', data });
}
export type Change =
  | { action: 'rename-group'; chatName: string }
  | { action: 'add-user' | 'remove-user'; userId: string }
  | { action: 'update-image'; photo: File }
  | { action: 'delete-group' };
export async function changeGroup(chatId: string, change: Change) {
  const url = '/chat/' + change.action;
  if (change.action === 'delete-group') {
    await request(z.object({ message: z.string() }), { url, method: 'post', data: { chatId } });
    return;
  }
  const image = new FormData();
  if (change.action === 'update-image') {
    image.append('chatId', chatId);
    image.append('chatImage', change.photo);
  }
  const data =
    change.action === 'update-image'
      ? image
      : change.action === 'rename-group'
        ? { chatId, chatName: change.chatName }
        : { chatId, userId: change.userId };
  await request(z.object({ updatedChat: z.object({ _id: z.literal(chatId) }) }), {
    method: 'patch',
    url,
    data,
  });
}
