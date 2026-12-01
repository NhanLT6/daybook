import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { deskLayout } from '../src/components/garden/layouts/desk';

test.use({ viewport: { width: 1440, height: 1000 }, headless: true });

const expectOnePlant = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('garden') || '{}').plants?.filter(Boolean).length))
    .toBe(1);

test('Garden is opt-in, has its own page, and keeps plants when hidden', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gardenDayPart', 'dusk'));
  await page.goto('/setting');
  const toggle = page.getByRole('checkbox', { name: 'Enable Garden' });
  await expect(toggle).not.toBeChecked();
  await expect(page.getByRole('link', { name: 'Garden', exact: true })).toHaveCount(0);
  await page.goto('/garden');
  await expect(page.locator('.garden-canvas')).toHaveCount(0);
  await page.getByRole('link', { name: 'Go to Settings' }).click();
  await toggle.check();
  await expect(page.getByRole('button', { name: /^(One plant|Coffee corner|Desk corner)$/i })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open garden' }).click();
  const canvas = page.locator('.garden-canvas');
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  expect(box.x).toBe(88);
  expect(box.y).toBe(122);
  expect(box.width).toBe(1344);
  expect(box.height).toBe(756);
  const wallFill = await page.locator('.garden').evaluate((garden) => {
    const fill = getComputedStyle(garden, '::before');
    return { source: fill.borderImageSource, height: parseFloat(fill.borderImageWidth) };
  });
  expect(wallFill.source).toContain('desk-corner');
  expect(wallFill.height).toBeGreaterThan(114);
  await expect(page.locator('.garden-backdrop')).toHaveJSProperty('complete', true);
  expect(
    await canvas.evaluate((element: HTMLCanvasElement) => element.getContext('2d')!.getImageData(0, 0, 1, 1).data[3]),
  ).toBe(0);
  await expect(page.locator('.garden-drop-count')).toHaveText('1');
  await page.screenshot({ path: test.info().outputPath('garden-layout-desktop.png') });
  await expect(page.locator('.garden-heading, .garden-footer, .garden-caption')).toHaveCount(0);
  const fullscreen = (await page.getByRole('button', { name: 'Fullscreen', exact: true }).boundingBox())!;
  expect(fullscreen.y).toBe(24);
  expect(fullscreen.x + fullscreen.width).toBe(box.x + box.width - 16);
  await expect(page.getByRole('button', { name: /^Add plant to slot / })).toHaveCount(9);
  await page.getByRole('button', { name: 'Add plant to slot 1' }).click();
  await page.getByRole('button', { name: 'Monstera', exact: true }).click();
  await expectOnePlant(page);
  const slot = deskLayout.slots(box.width, box.height)[0];
  await canvas.click({ position: { x: slot.x, y: slot.soilY } });
  await expect(page.locator('.garden-drop-count')).toHaveText('0');
  await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
  await expect(page.locator('.app-rail-shell')).toHaveCount(0);
  await expect(page.locator('.garden-page--focus')).toBeVisible();
  await expect.poll(async () => Math.round((await canvas.boundingBox())!.width)).toBe(1440);
  expect(Math.round((await canvas.boundingBox())!.height)).toBe(810);
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await toggle.uncheck();
  await toggle.check();
  await page.getByRole('link', { name: 'Open garden' }).click();
  await expectOnePlant(page);
  await page.reload();
  await expectOnePlant(page);
});

test('Garden fits mobile, hides the top bar in fullscreen, and exits with its button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/setting');
  await page.getByRole('checkbox', { name: 'Enable Garden' }).check();
  await page.getByRole('link', { name: 'Open garden' }).click();
  await expect(page.locator('.garden-canvas')).toBeVisible();
  const normal = (await page.locator('.garden-canvas').boundingBox())!;
  expect(normal.width).toBe(780);
  expect(normal.height).toBeCloseTo(439, 0);
  await expect(page.locator('.garden-drop-count')).toBeInViewport();
  await page.getByRole('button', { name: 'Add plant to slot 2' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Add plant to slot 2' })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('garden-layout-mobile.png') });
  await expect(page.locator('.chat-bar-spacer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
  await expect(page.locator('.v-app-bar')).toHaveCount(0);
  await expect.poll(async () => Math.round((await page.locator('.garden-canvas').boundingBox())!.width)).toBe(780);
  await page.getByRole('button', { name: 'Exit fullscreen' }).click();
  await expect(page.locator('.v-app-bar')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('a saved one-plant preference opens the desk and preserves every saved plant', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
  await page.addInitScript(() => {
    localStorage.setItem('gardenEnabled', 'true');
    localStorage.setItem('notificationGreetingLastShownAt', String(Date.now()));
    localStorage.setItem('gardenLayout', 'one');
    const species = [
      'monstera',
      'lanhodiep',
      'senda',
      'luoiho',
      'tocien',
      'duongxi',
      'hoagiay',
      'hongmon',
      'trauba',
      'nasturtium',
      'string-of-pearls',
    ];
    localStorage.setItem(
      'garden',
      JSON.stringify({
        plants: species.map((species) => ({ species, stage: 4, seed: 123 })),
        drops: 3,
        earnedToday: 3,
        earnedDay: '2026-11-04',
      }),
    );
  });
  await page.goto('/garden');
  await expect(page.locator('.garden-canvas')).toBeVisible();
  await expect(page.locator('.garden-backdrop')).toBeVisible();
  await expect(page.locator('.garden-pot-shadow')).toHaveCount(9);
  await expect(page.getByRole('button', { name: /^Add plant to slot / })).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem('garden')!).plants.filter((p: { stage: number }) => p.stage === 4),
    ),
  ).toHaveLength(11);
  await page.screenshot({ path: test.info().outputPath('desk-grown-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => Math.round((await page.locator('.garden-canvas').boundingBox())!.width)).toBe(780);
  await page.screenshot({ path: test.info().outputPath('desk-grown-mobile.png') });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
  await expect.poll(async () => Math.round((await page.locator('.garden-canvas').boundingBox())!.width)).toBe(1920);
  await page.screenshot({ path: test.info().outputPath('desk-grown-fullscreen.png') });
  expect(errors).toEqual([]);
});

test.describe('plant actions on a touchscreen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('tapping foliage waters a growing plant and double-clicking a grown plant replaces it', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('gardenEnabled', 'true');
      localStorage.setItem('notificationGreetingLastShownAt', String(Date.now()));
      const plants = Array(11).fill(null);
      plants[4] = { species: 'luoiho', stage: 3, seed: 123 };
      plants[5] = { species: 'hacam', stage: 4, seed: 456 };
      localStorage.setItem('garden', JSON.stringify({ plants, drops: 2, earnedToday: 0, earnedDay: '' }));
    });

    await page.goto('/garden');
    const canvas = page.locator('.garden-canvas');
    const count = page.locator('.garden-drop-count');
    await expect(count).toHaveText('3');
    const box = (await canvas.boundingBox())!;
    const slots = deskLayout.slots(box.width, box.height);

    // Find an opaque foliage pixel well above where the old pot-only hit target ended.
    const findFoliage = (index: number) => {
      const slot = slots[index];
      return canvas.evaluate(
        (element: HTMLCanvasElement, { x, soilY }) => {
          const context = element.getContext('2d')!;
          const ratio = element.width / element.clientWidth;
          const left = Math.round((x - 25) * ratio);
          const top = Math.round((soilY - 110) * ratio);
          const image = context.getImageData(left, top, Math.round(50 * ratio), Math.round(58 * ratio));
          for (let py = 2; py < image.height - 2; py++) {
            for (let px = 2; px < image.width - 2; px++) {
              if (image.data[(py * image.width + px) * 4 + 3] >= 245)
                return { x: (left + px) / ratio, y: (top + py) / ratio };
            }
          }
          return null;
        },
        { x: slot.x, soilY: slot.soilY },
      );
    };
    const foliagePoint = async (index: number) => {
      await expect.poll(() => findFoliage(index)).not.toBeNull();
      const leaf = (await findFoliage(index))!;
      return [box.x + leaf.x, box.y + leaf.y] as const;
    };
    const foliageTap = async (index: number) => page.touchscreen.tap(...(await foliagePoint(index)));

    await foliageTap(4);
    await expect(count).toHaveText('2');
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).plants[4].care.growthDays))
      .toBeGreaterThan(0);

    await foliageTap(5);
    await expect(page.getByText(/Double-click to plant something new/)).toBeVisible();
    await expect(page.getByText('Pick a plant', { exact: true })).toBeHidden();
    const plantAtSlot = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).plants[5]?.species ?? null);
    expect(await plantAtSlot()).toBe('hacam');

    await page.mouse.dblclick(...(await foliagePoint(5)));
    await expect(page.getByText('Pick a plant', { exact: true })).toBeVisible();
    expect(await plantAtSlot()).toBeNull();
    await page.getByRole('button', { name: 'Rose', exact: true }).tap();
    await expect.poll(plantAtSlot).toBe('rose');
    await expect(count).toHaveText('2');
  });
});
