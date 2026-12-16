import { notice, request } from '@/shared/http';
import { names, password } from '@/entities/session';
import { z } from 'zod';

export const registration = z
  .object({ ...names, email: z.email(), password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
export const resetForm = z
  .object({ newPassword: password, confirmNewPassword: z.string() })
  .refine((v) => v.newPassword === v.confirmNewPassword, {
    message: 'Passwords do not match.',
    path: ['confirmNewPassword'],
  });
export const recovery = z.object({ email: z.email() });
export const signup = (data: z.infer<typeof registration>) =>
  request(notice, { method: 'post', url: '/auth/signup', data });
export const recover = (data: z.infer<typeof recovery>) =>
  request(notice, { method: 'post', url: '/auth/forget-password', data });
export const reset = (id: string, token: string, data: z.infer<typeof resetForm>) =>
  request(notice, {
    method: 'post',
    url: '/auth/reset-password/' + encodeURIComponent(id) + '/' + encodeURIComponent(token),
    data,
  });
export const verify = (id: string, token: string, signal: AbortSignal) =>
  request(notice, {
    url: '/auth/' + encodeURIComponent(id) + '/verify/' + encodeURIComponent(token),
    signal,
  });
