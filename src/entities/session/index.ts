import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { HttpError, notice, request } from '@/shared/http';

const account = z.object({
  _id: z.string().min(1),
  username: z.string(),
  fullname: z.string(),
  email: z.string(),
  bio: z.string().optional(),
  phoneNumber: z.string().optional(),
  profileImage: z.object({ secure_url: z.string() }).optional(),
});
const response = z.object({ user: account });
export type Account = z.infer<typeof account>;
export const session = queryOptions({
  queryKey: ['session'],
  queryFn: async ({ signal }) => {
    try {
      return (await request(response, { url: '/user/profile', signal })).user;
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) return null;
      throw e;
    }
  },
  staleTime: 30000,
  refetchOnWindowFocus: 'always',
});
export const signIn = async (data: { email: string; password: string }) =>
  (await request(response, { method: 'post', url: '/auth/login', data })).user;
export const signOut = () => request(notice, { method: 'post', url: '/auth/logout' });
export { names, password, passwordHint } from './validation';
export async function updateAccount(
  data: Pick<Account, 'fullname' | 'username' | 'bio' | 'phoneNumber'>,
) {
  return (
    await request(z.object({ updatedUser: account }), {
      url: '/user/profile',
      method: 'patch',
      data,
    })
  ).updatedUser;
}
export async function updatePhoto(file: File | null) {
  const data = new FormData();
  if (file) data.append('profileImage', file);
  return (
    await request(response, {
      url: '/user/profile-image',
      method: file ? 'post' : 'delete',
      data: file ? data : undefined,
    })
  ).user;
}
