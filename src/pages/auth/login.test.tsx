import { MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, vi, expect, afterAll, beforeAll } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { Login } from './login';

const server = setupServer(
  http.post('http://localhost:5000/api/auth/login', () =>
    HttpResponse.json({ message: 'Invalid email or password' }, { status: 401 }),
  ),
);
beforeAll(() => server.listen());
afterAll(() => server.close());
it('keeps failed logins on the form without recording credentials', async () => {
  const user = userEvent.setup();
  const success = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Login onLogin={success} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await user.type(screen.getByLabelText('Email'), 'synthetic@example.com');
  await user.type(screen.getByLabelText('Password'), 'incorrect');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  expect(success).not.toHaveBeenCalled();
  expect(localStorage.length).toBe(0);
});

it('validates untouched inputs on submit and corrects each error while editing', async () => {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Login onLogin={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findAllByRole('alert')).toHaveLength(2);
  const email = screen.getByLabelText('Email');
  expect(email).toHaveFocus();
  expect(email).toHaveAccessibleDescription('Enter your email address.');
  await user.type(email, 'person@example.com');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter your password.');
  expect(email).toHaveAttribute('aria-invalid', 'false');
});
