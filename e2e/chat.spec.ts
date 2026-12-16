import { test, expect, type Page } from '@playwright/test';

async function login(page: Page, id: number) {
  await page.goto('/');
  await page.getByLabel('Email', { exact: true }).fill('user' + id + '@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Password1@');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Chats', exact: true })).toBeVisible();
  await expect(page.getByText('Reconnecting…')).toHaveCount(0);
  const cookie = (await page.context().cookies()).find((c) => c.name === 'token');
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe('Lax');
}
const thread = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();
const log = (page: Page) => page.getByRole('log');
async function send(page: Page, content: string) {
  await page.getByRole('textbox', { name: 'Message', exact: true }).fill(content);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(log(page).getByText(content, { exact: true })).toHaveCount(1);
}
test('two cookie sessions exchange messages once and restore their history', async ({
  browser,
}) => {
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  try {
    await Promise.all([login(a, 1), login(b, 2)]);
    await Promise.all([thread(a, 'LeoStudio2'), thread(b, 'MayaStudio1')]);
    await send(a, 'Are we ready?');
    await expect(log(b).getByText('Are we ready?', { exact: true })).toHaveCount(1);
    await send(b, 'Ready to go');
    await expect(log(a).getByText('Ready to go', { exact: true })).toHaveCount(1);
    for (const [page, peer] of [
      [a, 'LeoStudio2'],
      [b, 'MayaStudio1'],
    ] as const) {
      await page.reload();
      await thread(page, peer);
      await expect(log(page).getByText('Are we ready?', { exact: true })).toHaveCount(1);
      await expect(log(page).getByText('Ready to go', { exact: true })).toHaveCount(1);
    }
  } finally {
    await a.close();
    await b.close();
  }
});
