import { z } from 'zod';

export function parseConfig(env: Record<string, unknown>) {
  const endpoint = (path: string) =>
    z
      .string()
      .url()
      .transform((value) => new URL(value))
      .refine(
        (url) =>
          ['https:', 'http:'].includes(url.protocol) &&
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash &&
          url.pathname.replace(/\/$/, '') === path &&
          (url.protocol === 'https:' ||
            ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)),
      )
      .transform((url) => url.origin + path);
  const parsed = z
    .object({ VITE_API_URL: endpoint('/api'), VITE_SOCKET_URL: endpoint('') })
    .safeParse(env);
  if (!parsed.success)
    throw new Error(
      'Check VITE_API_URL (/api) and VITE_SOCKET_URL (origin) in your environment.',
    );
  return { api: parsed.data.VITE_API_URL, socket: parsed.data.VITE_SOCKET_URL };
}
export const config = () => parseConfig(import.meta.env);
