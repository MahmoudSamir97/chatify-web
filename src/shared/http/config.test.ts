import { expect, it } from 'vitest';
import { parseConfig } from './config';
const base = {
  VITE_API_URL: 'https://example.org/api/',
  VITE_SOCKET_URL: 'https://example.org/',
};
it('normalizes HTTP and socket paths independently', () =>
  expect(parseConfig(base)).toEqual({
    api: 'https://example.org/api',
    socket: 'https://example.org',
  }));
it.each([
  'javascript:alert(1)',
  'https://example.org/api',
  'https://user@example.org',
  'http://example.org',
  'https://example.org/?token=1',
])('rejects unsafe socket origin %s', (url) =>
  expect(() => parseConfig({ ...base, VITE_SOCKET_URL: url })).toThrow(),
);
it('requires an API path', () =>
  expect(() => parseConfig({ ...base, VITE_API_URL: 'https://example.org' })).toThrow());
