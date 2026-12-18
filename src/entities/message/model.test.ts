import { expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { applyReceipts, receiptEvent, message, receive, reconcile, history } from './messages';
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

it('keeps the earliest read and delivery when stale HTTP or socket data arrives', () => {
  const client = new QueryClient();
  const outgoing = { ...sample, receipts: [{ userId: 'one' }, { userId: 'two' }] };
  receive(client, 's', outgoing);
  const deliveredAt = sample.createdAt,
    readAt = '2026-01-01T00:02:00.000Z';
  const change = { messageId: sample._id, userId: 'two', deliveredAt };
  applyReceipts(client, 's', { chatId: 'chat', updates: [{ ...change, readAt }] });
  applyReceipts(client, 's', { chatId: 'chat', updates: [{ ...change, deliveredAt: readAt }] });
  receive(client, 's', outgoing);
  const stored = client.getQueryData(history('s', 'chat').queryKey)?.[0];
  expect(stored?.receipts).toEqual([{ userId: 'one' }, { userId: 'two', deliveredAt, readAt }]);
});
it('rejects receipt events with missing identities or malformed timestamps', () => {
  expect(
    receiptEvent.safeParse({
      chatId: 'chat',
      updates: [{ messageId: 'msg', deliveredAt: sample.createdAt }],
    }).success,
  ).toBe(false);
  expect(
    receiptEvent.safeParse({
      chatId: 'chat',
      updates: [{ userId: 'r', messageId: 'msg', deliveredAt: 'invalid' }],
    }).success,
  ).toBe(false);
});
