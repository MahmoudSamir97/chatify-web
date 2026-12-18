import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field } from './field';

it('toggles a password independently with the keyboard without submitting', async () => {
  const user = userEvent.setup();
  render(
    <form>
      <Field type="password" label="Password" autoComplete="new-password" />
      <Field type="password" label="Confirm password" />
    </form>,
  );
  const password = screen.getByLabelText('Password');
  const confirm = screen.getByLabelText('Confirm password');
  await user.type(password, 'Example1@');
  await user.tab();
  const toggle = screen.getByRole('button', { name: 'Show password' });
  expect(toggle).toHaveFocus();
  const tip = screen.getByRole('tooltip');
  expect(tip).toHaveTextContent('Show password');
  expect(toggle).toHaveAttribute('aria-describedby', tip.id);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).toBeNull();
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('type', 'button');
  expect(toggle).toHaveAttribute('aria-controls', password.id);
  await user.keyboard('{Enter}');
  expect(password).toHaveAttribute('type', 'text');
  expect(confirm).toHaveAttribute('type', 'password');
  expect(password).toHaveAttribute('autocomplete', 'new-password');
  await user.keyboard(' ');
  expect(password).toHaveAttribute('type', 'password');
  expect(password).toHaveValue('Example1@');
});

it('associates inline validation with its field and clears the error on correction', () => {
  const view = render(<Field label="Email" error="Enter a valid email address." />);
  const input = screen.getByLabelText('Email');
  expect(input).toHaveAccessibleDescription('Enter a valid email address.');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('alert')).toHaveClass('error');
  view.rerender(<Field label="Email" />);
  expect(input).toHaveAttribute('aria-invalid', 'false');
  expect(input).not.toHaveAttribute('aria-describedby');
  expect(screen.queryByRole('alert')).toBeNull();
});
