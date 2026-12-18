import { QueryClient } from '@tanstack/react-query';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { acknowledge, pending } from '@/entities/message';
import { HttpError } from '@/shared/http';
import { syncReceipts } from './receipts';

vi.mock(import('@/entities/message'), async (importOriginal) => ({
  ...(await importOriginal()),
  acknowledge: vi.fn(),
  pending: vi.fn(),
}));

const expire = vi.fn();
let sync: ReturnType<typeof syncReceipts>;
beforeEach(() => {
  vi.useFakeTimers();
  sync = syncReceipts(new QueryClient(), 'me', expire);
  vi.mocked(acknowledge).mockResolvedValue({ chatId: 'c', updates: [] });
});
afterEach(() => {
  sync.dispose();
  vi.resetAllMocks();
  vi.useRealTimers();
});

it('coalesces delivery and reads in bounded batches, then cancels work on logout', async () => {
  for (let i = 0; i < 101; i++) {
    sync.enqueue('c', String(i), 'read');
    sync.enqueue('c', String(i), 'delivered');
  }
  await vi.advanceTimersByTimeAsync(110);
  expect(
    vi.mocked(acknowledge).mock.calls.map(([chat, ids, status]) => [chat, ids.length, status]),
  ).toEqual([
    ['c', 100, 'read'],
    ['c', 1, 'read'],
  ]);
  sync.enqueue('c', 'new', 'read');
  sync.dispose();
  await vi.advanceTimersByTimeAsync(60000);
  expect(acknowledge).toHaveBeenCalledTimes(2);
  expect(vi.mocked(acknowledge).mock.calls[0]?.[3].aborted).toBe(true);
  expect(pending).not.toHaveBeenCalled();
});

it('retries a transient failure but ends the session on 401', async () => {
  vi.mocked(acknowledge)
    .mockRejectedValueOnce(new HttpError(503, 'offline'))
    .mockRejectedValueOnce(new HttpError(401, 'expired'));
  sync.enqueue('c', 'm', 'read');
  await vi.advanceTimersByTimeAsync(20100);
  expect(acknowledge).toHaveBeenCalledTimes(2);
  expect(expire).toHaveBeenCalledOnce();
});

it('acknowledges offline content per chat and never marks it read on download', async () => {
  vi.mocked(pending).mockResolvedValue({
    messages: [
      { _id: '1', chat: 'c', content: 'one' },
      { _id: '2', chat: 'd', content: 'two' },
      { _id: '3', chat: 'c', content: 'three' },
    ],
  });
  await sync.catchUp();
  expect(acknowledge).toHaveBeenCalledWith(
    'c',
    ['1', '3'],
    'delivered',
    expect.any(AbortSignal),
  );
  expect(acknowledge).toHaveBeenCalledWith('d', ['2'], 'delivered', expect.any(AbortSignal));
});
