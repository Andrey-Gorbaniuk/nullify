import { expect, test } from '@playwright/test';

test('guest can open upload page and navigate to registration', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('link', { name: '[null]ify' })).toBeVisible();
  await expect(page.getByText('[null]ify your photos!')).toBeVisible();

  await page.getByRole('button', { name: 'Try out for free!' }).click();
  await expect(page).toHaveURL(/\/auth\?mode=register/);
  await expect(page.locator('form').getByRole('button', { name: 'Register' })).toBeVisible();
});

test('session token restores dashboard identity', async ({ page }) => {
  const payload = Buffer.from(JSON.stringify({ sub: 'owner@example.com' })).toString('base64url');
  await page.addInitScript((token) => {
    window.localStorage.setItem('nullify_access_token', token);
  }, `header.${payload}.signature`);

  await page.goto('/dashboard');

  await expect(page.getByText('owner@example.com').first()).toBeVisible();
});

test('admin token can open admin route', async ({ page }) => {
  const payload = Buffer.from(JSON.stringify({ sub: 'admin@example.com', role: 'admin' })).toString('base64url');
  await page.addInitScript((token) => {
    window.localStorage.setItem('nullify_access_token', token);
  }, `header.${payload}.signature`);

  await page.goto('/admin');

  await expect(page.getByText('Role management')).toBeVisible();
});
