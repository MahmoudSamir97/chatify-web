import { StrictMode } from 'react';
import { act, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, vi, expect, afterAll, beforeAll, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { Router } from './router';

const wire = vi.hoisted(() => {
  const events = new Map<string, (payload: unknown) => void>();
  const socket = {
    connected: true,
    on: vi.fn((event: string, callback: (data: unknown) => void) =>
      events.set(event, callback),
    ),
    connect: vi.fn(() => events.get('connect')?.(null)),
    disconnect: vi.fn(),
    removeAllListeners: vi.fn(() => events.clear()),
    emit: vi.fn(),
  };
  return { events, socket };
});
vi.mock('socket.io-client', () => ({ io: () => wire.socket }));
const url = 'http://localhost:5000/api';
const user = {
  _id: 'me',
  username: 'owner1',
  fullname: 'Test Owner',
  email: 'test@example.com',
};
const peer = { _id: 'peer', username: 'example1', fullname: 'Example Person' };
const chat = {
  _id: 'room',
  chatName: 'sender',
  isGroupChat: false,
  users: [user, peer],
  updatedAt: '2026-01-01T07:00:00.000Z',
};
const message = {
  _id: 'abc',
  chat,
  sender: peer,
  content: '<img src=x onerror=alert(1)>',
  createdAt: chat.updatedAt,
};
const server = setupServer(
  http.get(url + '/user/profile', () => HttpResponse.json({ user })),
  http.get(url + '/chat', () => HttpResponse.json({ populatedChats: [chat] })),
  http.get(url + '/message/pending', () => HttpResponse.json({ messages: [] })),
  http.get(url + '/message/room', () => HttpResponse.json({ messages: [] })),
  http.post(url + '/auth/logout', () => HttpResponse.json({ message: 'Goodbye' })),
);
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  vi.clearAllMocks();
});
afterAll(() => server.close());
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <StrictMode>
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <Router />
        </QueryClientProvider>
      </MemoryRouter>
    </StrictMode>,
  );
  return userEvent.setup();
}
it('restores only from a cookie-backed profile and cleans up after logout', async () => {
  const keyboard = mount();
  await keyboard.click(await screen.findByRole('button', { name: 'Example Person' }));
  const log = await screen.findByRole('log');
  expect(wire.socket.emit).toHaveBeenCalledWith('join chat', 'room');
  await keyboard.click(screen.getByRole('button', { name: 'Mute sounds' }));
  act(() => {
    const receive = wire.events.get('message received');
    receive?.(message);
    receive?.(message);
    receive?.({ content: 'broken' });
    wire.events.get('typing')?.('different');
  });
  expect(await within(log).findAllByText(message.content)).toHaveLength(1);
  expect(log.querySelector('img')).toBeNull();
  expect(screen.queryByText('Typing…')).toBeNull();
  act(() => wire.events.get('typing')?.('room'));
  expect(screen.getByText('Typing…')).toBeVisible();
  act(() => wire.events.get('stop typing')?.('room'));
  expect(screen.queryByText('Typing…')).toBeNull();
  await keyboard.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(wire.events.size).toBe(0);
  expect(wire.socket.disconnect).toHaveBeenCalled();
  expect(screen.queryByRole('log')).toBeNull();
});
it('clears the active thread when a protected request expires', async () => {
  server.use(
    http.get(url + '/message/room', () =>
      HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
    ),
  );
  const keyboard = mount();
  await keyboard.click(await screen.findByRole('button', { name: 'Example Person' }));
  expect(await screen.findByText(/Session ended/)).toBeVisible();
  expect(wire.events.size).toBe(0);
});
it('uses the server count across duplicates and selection until read on another device', async () => {
  let unreadCount = 0;
  server.use(
    http.get(url + '/chat', () =>
      HttpResponse.json({ populatedChats: [{ ...chat, unreadCount }] }),
    ),
  );
  const keyboard = mount();
  const thread = await screen.findByRole('button', { name: 'Example Person' });
  await keyboard.click(screen.getByRole('button', { name: 'Mute sounds' }));
  unreadCount = 1;
  act(() => {
    wire.events.get('message received')?.(message);
    wire.events.get('message received')?.(message);
  });
  await keyboard.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
  const modal = await screen.findByRole('dialog');
  await keyboard.click(within(modal).getByText('Example Person'));
  await waitFor(() => expect(thread).toHaveAttribute('aria-current', 'true'));
  expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeVisible();
  unreadCount = 0;
  act(() =>
    wire.events.get('message receipts')?.({
      chatId: chat._id,
      updates: [
        {
          userId: user._id,
          messageId: message._id,
          deliveredAt: chat.updatedAt,
          readAt: chat.updatedAt,
        },
      ],
    }),
  );
  expect(await screen.findByRole('button', { name: 'Notifications, 0 unread' })).toBeVisible();
});
it('ignores obsolete local storage when the profile returns 401', async () => {
  localStorage.setItem('auth-user', JSON.stringify(user));
  server.use(
    http.get(url + '/user/profile', () =>
      HttpResponse.json({ message: 'No session' }, { status: 401 }),
    ),
  );
  mount();
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(wire.socket.connect).not.toHaveBeenCalled();
  localStorage.clear();
});
