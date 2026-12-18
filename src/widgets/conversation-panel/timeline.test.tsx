import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Timeline } from './timeline';
it('renders sixty messages initially and reveals earlier content on demand', async () => {
  const messages = Array.from({ length: 65 }, (_, i) => ({
    _id: String(i),
    sender: { _id: 'someone', username: 'guest' },
    chat: { _id: 'thread' },
    createdAt: '2026-01-01T00:00:00.000Z',
    content: 'Row ' + i,
  }));
  render(
    <Timeline
      markRead={() => undefined}
      members={[]}
      messages={messages}
      peer="Guest"
      userId="me"
      group={false}
    />,
  );
  expect(screen.getAllByRole('article')).toHaveLength(60);
  await userEvent.click(screen.getByRole('button', { name: 'Show older messages' }));
  expect(screen.getAllByRole('article')).toHaveLength(65);
  expect(screen.getByText('Row 0')).toBeVisible();
});

it('requires continuous visibility and focus and pauses reads behind a dialog', () => {
  vi.useFakeTimers();
  const markRead = vi.fn();
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  let intersect: ((seen: boolean) => void) | undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private callback: (
          entries: { isIntersecting: boolean; intersectionRatio: number; target: Element }[],
        ) => void,
      ) {}
      observe(target: Element) {
        intersect = (seen: boolean) =>
          this.callback([{ target, isIntersecting: seen, intersectionRatio: seen ? 1 : 0 }]);
      }
      disconnect() {}
    },
  );
  const message = {
    _id: 'm',
    chat: { _id: 'chat' },
    sender: { _id: 'peer', username: 't' },
    content: 'hello',
    receipts: [{ userId: 'me' }],
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  const view = render(
    <Timeline
      messages={[message]}
      markRead={markRead}
      members={[]}
      peer="Guest"
      userId="me"
      group={false}
    />,
  );
  try {
    intersect?.(true);
    vi.advanceTimersByTime(500);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(200);
    intersect?.(false);
    vi.advanceTimersByTime(500);
    focus.mockReturnValue(false);
    intersect?.(true);
    vi.advanceTimersByTime(500);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    view.container.appendChild(dialog);
    focus.mockReturnValue(true);
    window.dispatchEvent(new Event('focus'));
    vi.advanceTimersByTime(500);
    expect(markRead).not.toHaveBeenCalled();
    dialog.remove();
    document.dispatchEvent(new Event('focusin'));
    vi.advanceTimersByTime(400);
    expect(markRead).toHaveBeenCalledExactlyOnceWith('chat', 'm');
  } finally {
    view.unmount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
