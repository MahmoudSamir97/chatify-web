import { test, expect } from 'vitest';
import { registration, resetForm } from './api';
const sample = {
  fullname: 'Test Person',
  username: 'tester1',
  email: 'test@example.com',
  password: 'Password1@',
  confirmPassword: 'Password1@',
};
test('accepts the API format for a signup', () =>
  expect(registration.parse(sample)).toEqual(sample));
test.each([
  { fullname: 'short' },
  { username: 'abc1' },
  { email: 'invalid' },
  { confirmPassword: 'different' },
  { password: 'Password0@', confirmPassword: 'Password0@' },
])('rejects incompatible registration values', (patch) => {
  expect(registration.safeParse({ ...sample, ...patch }).success).toBe(false);
});
test('reset confirmation uses the API field names', () => {
  expect(
    resetForm.safeParse({ newPassword: sample.password, confirmNewPassword: 'another' })
      .success,
  ).toBe(false);
});
