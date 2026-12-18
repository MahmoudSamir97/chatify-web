import { notice, request } from '@/shared/http';
import { names, password } from '@/entities/session';
import { z } from 'zod';

const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .pipe(z.email('Enter a valid email address.'));
export const credentials = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});
const confirmation = z.string().min(1, 'Confirm your password.');
export const registration = z
  .object({ ...names, email, password, confirmPassword: confirmation })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
export const resetForm = z
  .object({ newPassword: password, confirmNewPassword: confirmation })
  .refine((v) => v.newPassword === v.confirmNewPassword, {
    message: 'Passwords do not match.',
    path: ['confirmNewPassword'],
  });
export const recovery = z.object({ email });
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
