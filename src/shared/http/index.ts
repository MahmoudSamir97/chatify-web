import axios, { type AxiosRequestConfig } from 'axios';
import { z } from 'zod';
import { config } from './config';
export { config, parseConfig } from './config';

const client = axios.create({ withCredentials: true, timeout: 15000 });
const errorBody = z.object({
  message: z.string().optional(),
  errors: z.array(z.object({ message: z.string() })).optional(),
});
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export const notice = z.object({ message: z.string() });
export async function request<T>(schema: z.ZodType<T>, options: AxiosRequestConfig) {
  try {
    const { data } = await client.request<unknown>({ baseURL: config().api, ...options });
    const result = schema.safeParse(data);
    if (!result.success)
      throw new HttpError(502, 'Unexpected response from the server. Please refresh.');
    return result.data;
  } catch (error) {
    if (!axios.isAxiosError<unknown>(error) || axios.isCancel(error)) throw error;
    const body = errorBody.safeParse(error.response?.data).data;
    throw new HttpError(
      error.response?.status ?? 0,
      body?.message ??
        body?.errors?.[0]?.message ??
        'Unable to reach Chatify. Check your connection.',
    );
  }
}
export const retryRead = (count: number, error: Error) =>
  count < 1 && error instanceof HttpError && (!error.status || error.status >= 500);
