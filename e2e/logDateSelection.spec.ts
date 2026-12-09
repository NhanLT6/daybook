import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 }, headless: true });

test('Auto-select today lets you save a log without picking a date', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 4, 6, 10));
  await page.goto('/setting');

  const toggle = page.getByRole('checkbox', { name: 'Auto-select today' });
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.getByRole('link', { name: 'Home', exact: true }).click();

  const dateChips = page.locator('.calendar-date-field .v-chip');
  await expect(dateChips).toHaveText(['May 6']);
  const project = page.getByRole('combobox', { name: 'Project', exact: true });
  await project.fill('Auto-select test');
  await project.press('Tab');
  await page.getByRole('button', { name: '+1h', exact: true }).click();
  await page.getByRole('button', { name: 'Save 1 Logs', exact: true }).click();

  await expect(page.locator('.log-list [id="2026-05-06"]')).toContainText('1h');
  await expect(dateChips).toHaveText(['May 6']);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Plan 1 Logs', exact: true })).toBeVisible();

  await page.reload();
  await expect(dateChips).toHaveText(['May 6']);
});

test('a remembered date takes priority until it expires', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 4, 6, 23, 58) });
  await page.addInitScript(() => {
    localStorage.setItem('autoSelectToday', 'true');
    localStorage.setItem('rememberLastSelectedDate', 'true');
    localStorage.setItem('lastSelectedDate', JSON.stringify({ date: new Date(2026, 4, 5), savedAt: Date.now() }));
  });
  await page.goto('/');

  const dateChips = page.locator('.calendar-date-field .v-chip');
  await expect(dateChips).toHaveText(['May 5']);
  await page.clock.fastForward(3 * 60_000);
  await expect(dateChips).toHaveText(['May 7']);
});
