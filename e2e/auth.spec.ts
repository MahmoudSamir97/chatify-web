import { test, expect, type Page } from '@playwright/test';

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const field = (p: Page, name: string) => p.getByLabel(name, { exact: true });
async function flip(p: Page, name: string) {
  const input = field(p, name);
  await expect(input).toHaveAttribute('type', 'password');
  await button(p, 'Show ' + name.toLowerCase()).click();
  await expect(input).toHaveAttribute('type', 'text');
  await button(p, 'Hide ' + name.toLowerCase()).click();
  await expect(input).toHaveAttribute('type', 'password');
}
test('mobile forms keep validation visible and toggles independent in both themes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/login');
  await field(page, 'Email').fill('invalid');
  await button(page, 'Sign in').click();
  await expect(field(page, 'Email')).toBeFocused();
  await expect(page.getByRole('alert')).toHaveCount(2);
  await expect(page.getByRole('alert').first()).toHaveCSS('color', 'rgb(201, 37, 53)');
  await flip(page, 'Password');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await field(page, 'Password').fill('Example1@');
  await field(page, 'Confirm password').fill('Otherpass2@');
  await flip(page, 'Password');
  await flip(page, 'Confirm password');
  await button(page, 'Create account').click();
  await expect(field(page, 'Confirm password')).toHaveAccessibleDescription(
    'Passwords do not match.',
  );
  await field(page, 'Password').fill('Otherpass2@');
  await expect(page.getByText('Passwords do not match.')).toHaveCount(0);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.getByRole('alert').first()).toHaveCSS('color', 'rgb(255, 144, 152)');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await page.goto('/auth/reset-password/broken');
  await page.getByRole('link', { name: 'Request another reset link' }).click();
  await expect(page).toHaveURL(/\/forget-password$/);
  await button(page, 'Send reset link').click();
  await expect(field(page, 'Email')).toHaveAccessibleDescription(
    'Enter a valid email address.',
  );
  await field(page, 'Email').fill('unknown@example.com');
  await button(page, 'Send reset link').click();
  await expect(page.getByText(/If this email/)).toBeVisible();
  await button(page, 'Try another email').click();
  await expect(field(page, 'Email')).toBeVisible();
});

test('recovery ends an active session, rejects a used link and requires the new password', async ({
  page,
  browser,
  request,
}) => {
  const active = await browser.newPage();
  const mail = 'user8@example.com';
  async function login(p: Page, password: string) {
    await expect(button(p, 'Sign in')).toBeVisible();
    await field(p, 'Email').fill(mail);
    await field(p, 'Password').fill(password);
    await button(p, 'Sign in').click();
  }
  try {
    await active.goto('/login');
    await login(active, 'Password1@');
    await expect(button(active, 'Sign out')).toBeVisible();
    await expect(active.getByText('Reconnecting…')).toHaveCount(0);
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(button(page, 'Send reset link')).toBeVisible();
    await field(page, 'Email').fill(mail);
    await button(page, 'Send reset link').click();
    await expect(page.getByText(/If this email/)).toBeVisible();
    const response = await request.get('http://127.0.0.1:4174/mail/' + mail);
    expect(response.ok()).toBe(true);
    const link = await response.text();
    await page.goto(link);
    await flip(page, 'New password');
    await flip(page, 'Confirm new password');
    await field(page, 'New password').fill('Updated2@');
    await field(page, 'Confirm new password').fill('Mismatch3@');
    await button(page, 'Update password').click();
    await expect(page.getByRole('alert')).toHaveText('Passwords do not match.');
    await field(page, 'Confirm new password').fill('Updated2@');
    await button(page, 'Update password').click();
    await expect(page.getByText(/password was updated/)).toBeVisible();
    await expect(button(active, 'Sign in')).toBeVisible();
    await page.goto(link);
    await field(page, 'New password').fill('Updated3@');
    await field(page, 'Confirm new password').fill('Updated3@');
    await button(page, 'Update password').click();
    await expect(page.getByRole('alert')).toHaveText(/invalid or has expired/);
    await page.getByRole('link', { name: 'Request another reset link' }).click();
    await expect(button(page, 'Send reset link')).toBeVisible();
    await page.getByRole('link', { name: 'Back to sign in' }).click();
    await login(page, 'Password1@');
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
    await login(page, 'Updated2@');
    await expect(button(page, 'Sign out')).toBeVisible();
  } finally {
    await active.close();
  }
});
