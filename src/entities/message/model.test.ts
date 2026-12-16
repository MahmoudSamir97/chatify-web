import { expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { message, receive, reconcile, history } from './messages';
const sample = {
  _id: 'one',
  sender: { username: 'Test', _id: 's' },
  chat: { _id: 'chat' },
  content: 'hello',
  createdAt: '2026-01-01T00:01:00.000Z',
};
it('keeps a single ordered item for duplicate socket and HTTP deliveries', () => {
  const older = { ...sample, _id: 'two', createdAt: '2026-01-01T00:00:00.000Z' };
  expect(reconcile([sample], [older, sample, sample])).toEqual([older, sample]);
});
it('isolates cache keys by account and thread', () => {
  const client = new QueryClient();
  receive(client, 'a', sample);
  receive(client, 'a', sample);
  expect(client.getQueryData(history('a', 'chat').queryKey)).toEqual([sample]);
  expect(client.getQueryData(history('b', 'chat').queryKey)).toBeUndefined();
  expect(client.getQueryData(history('a', 'other').queryKey)).toBeUndefined();
});
it('rejects malformed socket events', () => {
  expect(message.safeParse({ ...sample, sender: null }).success).toBe(false);
});
