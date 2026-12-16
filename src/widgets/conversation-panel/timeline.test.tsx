import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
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
  render(<Timeline messages={messages} peer="Guest" userId="me" group={false} />);
  expect(screen.getAllByRole('article')).toHaveLength(60);
  await userEvent.click(screen.getByRole('button', { name: 'Show older messages' }));
  expect(screen.getAllByRole('article')).toHaveLength(65);
  expect(screen.getByText('Row 0')).toBeVisible();
});
