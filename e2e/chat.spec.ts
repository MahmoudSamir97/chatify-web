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
    await Promise.all([thread(a, 'Leo Brooks'), thread(b, 'Maya Chen')]);
    await send(a, 'Are we ready?');
    await expect(log(b).getByText('Are we ready?', { exact: true })).toHaveCount(1);
    await expect(log(a).getByRole('button', { name: 'Message info, Read' })).toBeVisible();
    await send(b, 'Ready to go');
    await expect(log(b).getByRole('button', { name: 'Message info, Read' })).toBeVisible();
    await expect(log(a).getByText('Ready to go', { exact: true })).toHaveCount(1);
    for (const [page, peer] of [
      [a, 'Leo Brooks'],
      [b, 'Maya Chen'],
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

test('typing, two tabs, rapid switch, unread, reconnect and isolation', async ({ browser }) => {
  const context = await browser.newContext(),
    a = await browser.newPage(),
    b = await context.newPage();
  try {
    await Promise.all([login(a, 1), login(b, 2)]);
    await Promise.all([thread(a, 'Leo Brooks'), thread(b, 'Maya Chen')]);
    await expect(a.getByText('Online', { exact: true })).toBeVisible();
    const tab = await b.context().newPage();
    await tab.goto('/');
    await expect(tab.getByText('Chats', { exact: true })).toBeVisible();
    await expect(tab.getByText('Reconnecting…')).toHaveCount(0);
    await tab.close();
    await b.getByRole('textbox', { name: 'Message', exact: true }).pressSequentially('typing');
    await expect(a.getByText('Typing…')).toBeVisible();
    await expect(a.getByText('Online', { exact: true })).toBeVisible();
    await thread(a, 'Nora Diaz');
    await thread(a, 'Leo Brooks');
    await thread(a, 'Amir Khalil');
    await send(b, 'Only for Maya');
    await expect(a.getByRole('button', { name: 'Notifications, 1 unread' })).toBeVisible();
    await expect(log(a).getByText('Only for Maya')).toHaveCount(0);
    await thread(a, 'Leo Brooks');
    await expect(log(a).getByText('Only for Maya')).toHaveCount(1);
    await a.context().setOffline(true);
    await expect(a.getByText('Reconnecting…')).toBeVisible();
    await send(b, 'While offline');
    await a.context().setOffline(false);
    await expect(log(a).getByText('While offline')).toHaveCount(1);
    await expect(a.getByText('Reconnecting…')).toHaveCount(0);
    await b
      .getByRole('textbox', { name: 'Message', exact: true })
      .pressSequentially('typing again');
    await expect(a.getByText('Typing…')).toBeVisible();
    await send(a, 'Back online');
    await expect(log(b).getByText('Back online')).toHaveCount(1);
    await b.reload();
    await thread(b, 'Maya Chen');
    await expect(log(b).getByText('Back online')).toHaveCount(1);
    await thread(a, 'Sign out');
    await expect(a.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(b.getByText('Offline', { exact: true })).toBeVisible();
    await a.getByLabel('Email', { exact: true }).fill('user3@example.com');
    await a.getByLabel('Password', { exact: true }).fill('Password1@');
    await thread(a, 'Sign in');
    await expect(a.getByRole('heading', { name: 'Chats' })).toBeVisible();
    await expect(a.getByRole('button', { name: 'Maya Chen', exact: true })).toBeVisible();
    await expect(a.getByText('Back online')).toHaveCount(0);
    await expect(a.getByRole('button', { name: 'Leo Brooks' })).toHaveCount(0);
  } finally {
    await a.close();
    await context.close();
  }
});

test('real failed login and rejected send preserve user input', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email', { exact: true }).fill('user1@example.com');
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await thread(page, 'Sign in');
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
  await login(page, 1);
  await thread(page, 'Leo Brooks');
  await page.route(
    '**/api/message',
    (route) =>
      route.continue({
        postData: JSON.stringify({ chatId: 'invalid', content: 'will be rejected' }),
      }),
    { times: 1 },
  );
  const field = page.getByRole('textbox', { name: 'Message', exact: true });
  await thread(page, 'Send message');
  await expect(field).toHaveAccessibleDescription('Write a message before sending.');
  await field.fill('Keep this draft');
  await thread(page, 'Send message');
  await expect(page.getByRole('alert')).toContainText('valid chat id');
  await expect(field).toHaveValue('Keep this draft');
  await expect(log(page).getByText('Keep this draft')).toHaveCount(0);
});

test('group roles, add, remove, leave, rename and delete', async ({ browser }) => {
  const a = await browser.newPage(),
    b = await browser.newPage();
  try {
    await a.route('https://example.invalid/**', (route) => route.abort());
    await b.route('https://example.invalid/**', (route) => route.abort());
    await login(a, 1);
    await thread(a, 'New group');
    await thread(a, 'Create group');
    await expect(a.getByRole('alert')).toHaveCount(2);
    await expect(a.getByLabel('Group name')).toHaveAccessibleDescription('Enter a group name.');
    await expect(a.getByLabel('Find people')).toHaveAccessibleDescription(
      'Select at least two other people.',
    );
    await a.getByLabel('Group name').fill('Book club');
    await a.getByLabel('Group photo (optional)').setInputFiles('public/chat.png');
    for (const id of [2, 3]) {
      await a.getByLabel('Find people').fill('user' + id + '@example.com');
      await a.locator('.results button').click();
    }
    await thread(a, 'Create group');
    await expect(a.getByRole('heading', { name: 'Book club' })).toBeVisible();
    await login(b, 2);
    await thread(b, 'Book club');
    await send(b, 'First group message');
    await expect(log(a).getByText('First group message')).toHaveCount(1);
    await expect(log(b).getByRole('button', { name: 'Message info, Read 1/2' })).toBeVisible();
    await thread(b, 'Message info, Read 1/2');
    const info = b.getByRole('dialog');
    await expect(info.getByText('Maya Chen')).toBeVisible();
    await expect(info.getByText('Nora Diaz')).toBeVisible();
    await expect(info.getByText('Waiting for delivery')).toHaveCount(1);
    await expect(info.getByText('1 of 2 read · 1 of 2 delivered')).toBeVisible();
    if (process.env.CAPTURE_RECEIPTS) await b.screenshot({ path: 'docs/message-status.png' });
    await b.keyboard.press('Escape');
    await expect(log(b).getByRole('button', { name: 'Message info, Read 1/2' })).toBeFocused();
    await thread(a, 'Group details');
    const updated = a.waitForResponse(
      (response) =>
        response.url().endsWith('/api/chat/update-image') &&
        response.request().method() === 'PATCH',
    );
    await a.getByLabel('Change group photo').setInputFiles('public/chat.png');
    expect((await updated).status()).toBe(200);
    await a.getByLabel('Group name').fill('');
    await thread(a, 'Rename group');
    await expect(a.getByLabel('Group name')).toHaveAccessibleDescription('Enter a group name.');
    await a.getByLabel('Group name').fill('Reading circle');
    await thread(a, 'Rename group');
    await expect(
      a.getByRole('heading', { name: 'Reading circle', includeHidden: true }),
    ).toBeAttached();
    await a.getByLabel('Find people').fill('user4@example.com');
    await a.locator('.results button').click();
    await expect(a.getByText('Members (4)')).toBeVisible();
    await thread(a, 'Remove amirkhalil4');
    await expect(a.getByText('Members (3)')).toBeVisible();
    await thread(b, 'Group details');
    await expect(b.getByRole('button', { name: 'Delete group' })).toHaveCount(0);
    await thread(b, 'Leave group');
    await thread(b, 'Confirm leave group');
    await expect(b.getByRole('dialog')).toHaveCount(0);
    await thread(a, 'Delete group');
    await thread(a, 'Confirm delete group');
    await expect(a.getByRole('button', { name: 'Reading circle' })).toHaveCount(0);
  } finally {
    await a.close();
    await b.close();
  }
});

test('registration, email confirmation, reset, profile and photo boundaries', async ({
  page,
  request,
}) => {
  const username = 'tester99' + test.info().repeatEachIndex;
  const mail = username + '@example.com';
  await page.goto('/signup');
  await page.getByLabel('Full name').fill('Dalia King');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(mail);
  await page.getByLabel('Password', { exact: true }).fill('Password1@');
  await page.getByLabel('Confirm password', { exact: true }).fill('Password1@');
  await thread(page, 'Create account');
  await expect(page.getByText(/Check your inbox/)).toBeVisible();
  const url = async () => (await request.get('http://127.0.0.1:4174/mail/' + mail)).text();
  await page.goto(await url());
  await expect(page.getByText(/Email (already )?verified/)).toBeVisible();
  await page.goto('/forget-password');
  await page.getByLabel('Email').fill(mail);
  await thread(page, 'Send reset link');
  await expect(page.getByText(/If this email/)).toBeVisible();
  await page.goto(await url());
  await page.getByLabel('New password', { exact: true }).fill('Updated1@');
  await page.getByLabel('Confirm new password', { exact: true }).fill('Updated1@');
  await thread(page, 'Update password');
  await expect(page.getByText(/password was updated/)).toBeVisible();
  await page.getByText('Back to sign in').click();
  await page.getByLabel('Email').fill(mail);
  await page.getByLabel('Password', { exact: true }).fill('Updated1@');
  await thread(page, 'Sign in');
  await page.route('https://example.invalid/**', (route) => route.abort());
  await thread(page, 'Your profile');
  await page.getByLabel('Full name').clear();
  await page.getByLabel('Username').clear();
  await thread(page, 'Save changes');
  await expect(page.getByRole('alert')).toHaveCount(2);
  await page.getByLabel('Full name').fill('Dalia King');
  await page.getByLabel('Username').fill(username);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByLabel('Bio').fill('Hello, world');
  await page.getByLabel('Change photo').setInputFiles('public/chat.png');
  await thread(page, 'Remove photo');
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(0);
  await thread(page, 'Save changes');
  await thread(page, 'Your profile');
  await expect(page.getByLabel('Bio')).toHaveValue('Hello, world');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Your profile' })).toBeFocused();
  await thread(page, 'New chat');
  await page.getByLabel('Find people').fill('user1@example.com');
  await page.locator('.results button').click();
  await expect(page.getByRole('heading', { name: 'Maya Chen' })).toBeVisible();
});

test('history keeps the reading position, including during live arrivals', async ({
  page,
  browser,
}) => {
  const other = await browser.newPage();
  try {
    await login(page, 1);
    await thread(page, 'Sam Rivera');
    await expect(log(page).getByRole('article')).toHaveCount(60);
    const button = page.getByRole('button', { name: 'Show older messages' });
    await button.scrollIntoViewIfNeeded();
    const marker = log(page).getByRole('article').first();
    const text = await marker.locator('p').innerText();
    const before = await marker.evaluate((el) => el.getBoundingClientRect().top);
    await button.click();
    await expect(log(page).getByRole('article')).toHaveCount(111);
    const position = () =>
      log(page)
        .getByText(text, { exact: true })
        .evaluate(
          (el, top) =>
            Math.abs((el.closest('article')?.getBoundingClientRect().top ?? Infinity) - top),
          before,
        );
    await expect.poll(position).toBeLessThanOrEqual(1);
    await login(other, 6);
    await thread(other, 'Maya Chen');
    await send(other, 'New arrival');
    await expect(log(page).getByText('New arrival')).toHaveCount(1);
    expect(await position()).toBeLessThanOrEqual(1);
    await expect(
      log(other).getByRole('button', { name: 'Message info, Delivered' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Notifications, [1-9]/ })).toBeVisible();
    await thread(page, 'Jump to latest');
    await expect(log(other).getByRole('button', { name: 'Message info, Read' })).toBeVisible();
    await expect(log(page).getByText('New arrival')).toBeInViewport();
  } finally {
    await other.close();
  }
});

test('desktop, tablet and phone keep long messages inside the panel', async ({
  page,
  browser,
}) => {
  const peer = await browser.newPage();
  try {
    await page.setViewportSize({ width: 1366, height: 850 });
    await Promise.all([login(page, 1), login(peer, 5)]);
    await Promise.all([thread(page, 'June Park'), thread(peer, 'Maya Chen')]);
    for (const [sender, content] of [
      [page, 'I loved the courtyard idea. Shall we meet there before the show?'],
      [peer, 'Yes! The light is best around five.'],
      [peer, 'I’ll bring the prints and a couple of frames.'],
      [page, 'Perfect. I can pick up coffee on the way ☕'],
      [peer, 'You read my mind. See you there!'],
    ] as const) {
      await send(sender, content);
      await expect(
        log(sender === page ? peer : page).getByText(content, { exact: true }),
      ).toHaveCount(1);
    }
    await expect(page.getByText('Online', { exact: true })).toBeVisible();
    await page.getByRole('heading', { name: 'June Park' }).click();
    for (const [size, width, height] of [
      ['desktop', 1366, 850],
      ['tablet', 820, 1050],
      ['mobile', 390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(page.getByRole('button', { name: 'Send message' })).toBeInViewport();
      await expect(log(page).getByText('You read my mind. See you there!')).toBeInViewport();
      if (process.env.CAPTURE_UI)
        await page.screenshot({ path: 'docs/' + size + '.jpg', quality: 90 });
    }
    await send(page, 'x'.repeat(480));
    expect(await log(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await thread(page, 'Back to chats');
    await expect(page.getByRole('heading', { name: 'Chats' })).toBeVisible();
    const create = page.getByRole('button', { name: 'New chat', exact: true });
    await create.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(create).toBeFocused();
  } finally {
    await peer.close();
  }
});

test('cookie expiry ends the session and an idle tab follows logout', async ({
  page,
  context,
}) => {
  await login(page, 1);
  const second = await context.newPage();
  await second.goto('/');
  await thread(second, 'Leo Brooks');
  await expect(log(second)).toBeVisible();
  await thread(page, 'Sign out');
  await expect(second.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(log(second)).toHaveCount(0);
  await second.close();
  await login(page, 1);
  await thread(page, 'Nora Diaz');
  await expect(log(page)).toBeVisible();
  await context.clearCookies();
  await thread(page, 'Refresh conversations');
  await expect(page.getByText(/Session ended/)).toBeVisible();
  await expect(log(page)).toHaveCount(0);
});

test('offline delivery survives closing the inbox and a read clears every tab', async ({
  browser,
}) => {
  const sender = await browser.newPage();
  const context = await browser.newContext();
  try {
    await login(sender, 1);
    await thread(sender, 'Aria Bennett');
    await send(sender, 'The updated design is ready.');
    const status = log(sender).getByRole('button', { name: /Message info/ });
    await expect(status).toHaveText('Sent');
    const receiver = await context.newPage();
    await login(receiver, 7);
    await expect(status).toHaveText('Delivered');
    const badge = (page: Page, count: number) =>
      page.getByRole('button', { name: 'Notifications, ' + count + ' unread' });
    await expect(badge(receiver, 1)).toBeVisible();
    await receiver.close();
    await sender.reload();
    await thread(sender, 'Aria Bennett');
    await expect(status).toHaveText('Delivered');
    const inbox = await context.newPage();
    await inbox.goto('/');
    await expect(badge(inbox, 1)).toBeVisible();
    const reader = await context.newPage();
    await reader.goto('/');
    await thread(reader, 'Maya Chen');
    await expect(status).toHaveText('Read');
    await expect(badge(inbox, 0)).toBeVisible();
    await expect(badge(reader, 0)).toBeVisible();
    await inbox.reload();
    await expect(badge(inbox, 0)).toBeVisible();
    await sender.setViewportSize({ width: 390, height: 844 });
    await status.click();
    const info = sender.getByRole('dialog');
    await expect(info.getByText('Aria Bennett')).toBeVisible();
    await expect(info.getByText('1 of 1 read · 1 of 1 delivered')).toBeVisible();
    expect(await info.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  } finally {
    await sender.close();
    await context.close();
  }
});

test('retrying a lost send response reuses the original message', async ({ page }) => {
  await login(page, 1);
  await thread(page, 'Nora Diaz');
  await page.route(
    '**/api/message',
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await route.abort('failed');
    },
    { times: 1 },
  );
  const text = 'One invitation only';
  await send(page, text);
  const replay = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/message') && response.request().method() === 'POST',
  );
  await thread(page, 'Retry send');
  expect((await replay).status()).toBe(200);
  await expect(page.getByRole('textbox', { name: 'Message', exact: true })).toHaveValue('');
  await page.reload();
  await thread(page, 'Nora Diaz');
  await expect(log(page).getByText(text)).toHaveCount(1);
});
