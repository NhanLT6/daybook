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
  await page.screenshot({ path: test.info().outputPath('garden-layout-desktop.png') });
  await expect(page.locator('.garden-heading, .garden-footer, .garden-caption')).toHaveCount(0);
  const fullscreen = (await page.getByRole('button', { name: 'Fullscreen', exact: true }).boundingBox())!;
  expect(fullscreen.y).toBe(24);
  expect(fullscreen.x + fullscreen.width).toBe(box.x + box.width - 16);
  await expect(page.getByRole('button', { name: /^Add plant to slot / })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add plant', exact: true }).click();
  await page.getByRole('button', { name: 'Monstera', exact: true }).click();
  await expect(page.getByText('Pick a plant', { exact: true })).toBeHidden();
  await page.mouse.move(box.x + 0.714 * box.width, box.y + 0.3 * box.height);
  await expect(page.locator('.garden-placement-marker')).toBeVisible();
  await page.mouse.click(box.x + 0.714 * box.width, box.y + 0.3 * box.height);
  await expectOnePlant(page);
  const slot = deskLayout.slots(box.width, box.height)[0];
  await canvas.click({ position: { x: slot.x, y: slot.soilY } });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).plants[0].stage)).toBe(2);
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
  await expect(page.getByRole('button', { name: 'Arrange plants' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Add plant', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Ceiling light 3' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Ceiling light 3' })).toBeInViewport();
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
    const growth = () => page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).plants[4].care.growthDays);
    await expect.poll(growth).toBe(16);
    await expect
      .poll(async () => {
        await foliageTap(4);
        return growth();
      })
      .toBe(17);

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
  });
});

test('Edit snaps a pot to a shelf, permits free placement on the desk, and saves its position', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gardenEnabled', 'true'));
  await page.goto('/garden');
  await page.getByRole('button', { name: 'Add plant', exact: true }).click();
  await page.getByRole('button', { name: 'Monstera', exact: true }).click();
  await expect(page.getByText('Pick a plant', { exact: true })).toBeHidden();
  const canvas = (await page.locator('.garden-canvas').boundingBox())!;
  await page.mouse.move(canvas.x + 0.784 * canvas.width, canvas.y + 0.47 * canvas.height);
  await expect(page.locator('.garden-placement-marker')).toBeVisible();
  await page.getByRole('button', { name: 'Place plant', exact: true }).click();
  await page.getByRole('button', { name: 'Arrange plants' }).click();
  const pot = page.getByRole('button', { name: 'Move Monstera' });
  const move = async (x: number, y: number, oldFoot: number) => {
    const box = (await pot.boundingBox())!;
    const grabY = box.y + box.height / 2;
    const offset = canvas.y + oldFoot * canvas.height - grabY;
    await page.mouse.move(box.x + box.width / 2, grabY);
    await page.mouse.down();
    await page.mouse.move(canvas.x + x * canvas.width, canvas.y + y * canvas.height - offset, { steps: 12 });
    await page.mouse.up();
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).positions[0]);
  await move(0.84, 0.47, 0.456);
  await expect.poll(saved).toMatchObject({ y: 0.456 });
  expect((await saved()).x).toBeCloseTo(0.84, 2);
  await move(0.055, 0.88, 0.456);
  await expect.poll(async () => (await saved()).y).toBeCloseTo(0.88, 2);
  await page.keyboard.press('Escape');
  await expect(pot).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Arrange plants' }).click();
  await expect(pot).toBeVisible();
  expect((await saved()).x).toBeCloseTo(0.055, 2);
});

test('touch placement previews a free desk position before saving', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ hasTouch: true, baseURL, viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(() => {
      localStorage.setItem('gardenEnabled', 'true');
      localStorage.setItem('notificationGreetingFirstSeenAt', '1');
    });
    await page.goto('/garden');
    await page.getByRole('button', { name: 'Add plant', exact: true }).tap();
    await page.getByRole('button', { name: 'Monstera', exact: true }).tap();
    await expect(page.getByText('Pick a plant', { exact: true })).toBeHidden();
    const canvas = (await page.locator('.garden-canvas').boundingBox())!;
    const place = page.getByRole('button', { name: 'Place plant', exact: true });
    await page.touchscreen.tap(canvas.x + 0.2 * canvas.width, canvas.y + 0.5 * canvas.height);
    await expect(place).toBeDisabled();
    await page.touchscreen.tap(canvas.x + 0.09 * canvas.width, canvas.y + 0.87 * canvas.height);
    await expect(page.locator('.garden-placement-marker')).toBeVisible();
    expect(await page.locator('.garden-pot-shadow').count()).toBe(0);
    await place.tap();
    await expectOnePlant(page);
  } finally {
    await page.close();
  }
});

test('lights toggle independently and the canvas cursor indicates interactive plants', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('gardenEnabled', 'true');
    localStorage.setItem('app-theme', 'dark');
    localStorage.setItem(
      'garden',
      JSON.stringify({
        plants: [{ species: 'monstera', stage: 4, seed: 123 }],
      }),
    );
  });
  await page.goto('/garden');
  const canvas = page.locator('.garden-canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4);
  await expect(canvas).toHaveCSS('cursor', 'default');
  await page.mouse.move(box.x + box.width * 0.714, box.y + box.height * 0.272);
  await expect(canvas).toHaveCSS('cursor', 'pointer');
  const ceiling = page.getByRole('button', { name: 'Ceiling light 1' });
  const desk = page.getByRole('button', { name: 'Desk lamp' });
  await expect(desk).toHaveCSS('cursor', 'pointer');
  await ceiling.click();
  await expect(ceiling).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.garden-ceiling-wash')).toHaveCount(2);
  await expect(desk).toHaveAttribute('aria-pressed', 'true');
  await desk.click();
  await expect(desk).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.garden-desk-bulb')).toHaveCount(0);
  await ceiling.click();
  await expect(page.locator('.garden-ceiling-wash')).toHaveCount(3);
});

test('shelf decorations and the desk lamp move independently and keep their positions', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('gardenEnabled', 'true');
    localStorage.setItem('app-theme', 'dark');
  });
  await page.goto('/garden');
  await page.getByRole('button', { name: 'Arrange plants' }).click();
  const scene = (await page.locator('.garden-canvas').boundingBox())!;
  const dragDecor = async (name: string, from: [number, number], to: [number, number]) => {
    const button = (await page.getByRole('button', { name: `Move ${name}` }).boundingBox())!;
    const grab =
      name === 'Desk lamp'
        ? { x: button.x + button.width * 0.64, y: button.y + button.height * 0.94 }
        : { x: button.x + button.width / 2, y: button.y + button.height / 2 };
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x + (to[0] - from[0]) * scene.width, grab.y + (to[1] - from[1]) * scene.height, {
      steps: 12,
    });
    await page.mouse.up();
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).decor);
  await dragDecor('Ceramic jar', [1182 / 1672, 430 / 941], [0.81, 0.47]);
  await expect.poll(async () => (await saved())?.jar?.y).toBe(0.456);
  const originalSwitch = (await page.getByRole('button', { name: 'Desk lamp', exact: true }).boundingBox())!;
  await dragDecor('Desk lamp', [1498 / 1672, 762 / 941], [0.81, 0.885]);
  await expect.poll(async () => (await saved())?.lamp?.y).toBeCloseTo(0.885, 2);
  await page.getByRole('button', { name: 'Done arranging' }).click();
  const lamp = page.getByRole('button', { name: 'Desk lamp' });
  const movedSwitch = (await lamp.boundingBox())!;
  expect(movedSwitch.x).toBeLessThan(originalSwitch.x);
  expect(movedSwitch.y).toBeGreaterThan(originalSwitch.y);
  await lamp.click();
  await expect(lamp).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  expect((await saved()).jar.x).toBeCloseTo(0.81, 2);
  expect((await saved()).lamp.y).toBeCloseTo(0.885, 2);
});

test('a dragged pot holds its last clear position across another pot, then resumes', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('gardenEnabled', 'true');
    localStorage.setItem(
      'garden',
      JSON.stringify({
        plants: [
          { species: 'monstera', stage: 4, seed: 123 },
          { species: 'rose', stage: 4, seed: 456 },
        ],
        positions: { 0: { x: 0.763, y: 0.456 }, 1: { x: 0.85, y: 0.456 } },
      }),
    );
  });
  await page.goto('/garden');
  await page.getByRole('button', { name: 'Arrange plants' }).click();
  const pot = page.getByRole('button', { name: 'Move Monstera' });
  const other = page.getByRole('button', { name: 'Move Rose' });
  const scene = (await page.locator('.garden-canvas').boundingBox())!;
  const first = (await pot.boundingBox())!;
  const fixed = (await other.boundingBox())!;
  const y = first.y + first.height / 2;
  const toX = (x: number) => scene.x + x * scene.width;
  await page.mouse.move(toX(0.763), y);
  await page.mouse.down();
  await page.mouse.move(toX(0.795), y);
  const outline = page.locator('.garden-pot-outline');
  await expect(outline).toBeVisible();
  await expect(outline).toHaveCSS('filter', /drop-shadow/);
  await expect(pot).toHaveCSS('opacity', '0');
  await expect.poll(async () => (await pot.boundingBox())!.x).toBeGreaterThan(first.x + 10);
  const snapshot = () =>
    outline.evaluate((node) => {
      const element = node as HTMLCanvasElement;
      const pixels = element.getContext('2d')!.getImageData(0, 0, element.width, element.height).data;
      let opaque = 0;
      for (let index = 3; index < pixels.length; index += 4) if (pixels[index]) opaque++;
      return { width: element.width, height: element.height, opaque };
    });
  const cutout = await snapshot();
  expect(cutout.opaque).toBeGreaterThan(0);
  expect(cutout.width).toBeLessThan(scene.width);
  const clear = (await pot.boundingBox())!.x;

  await page.mouse.move(toX(0.85), y);
  await expect(page.locator('.garden')).toHaveClass(/garden--blocked/);
  expect((await pot.boundingBox())!.x).toBeCloseTo(clear, 0);
  expect((await other.boundingBox())!.x).toBeCloseTo(fixed.x, 0);

  await page.mouse.move(toX(0.914), y);
  await expect(page.locator('.garden')).not.toHaveClass(/garden--blocked/);
  await expect.poll(async () => (await pot.boundingBox())!.x).toBeGreaterThan(clear + 20);
  expect(await snapshot()).toEqual(cutout);
  await page.mouse.up();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).positions[0].x)).toBeCloseTo(0.914, 2);
  await expect(page.locator('.garden-pot-outline')).toBeHidden();
});

test('a decoration keeps its position while blocked and shows a contour highlight', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gardenEnabled', 'true'));
  await page.goto('/garden');
  await page.getByRole('button', { name: 'Arrange plants' }).click();
  const jar = page.getByRole('button', { name: 'Move Ceramic jar' });
  const scene = (await page.locator('.garden-canvas').boundingBox())!;
  const box = (await jar.boundingBox())!;
  const y = box.y + box.height / 2;
  const x = box.x + box.width / 2;
  const to = (at: number) => x + (at - 1182 / 1672) * scene.width;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(to(0.754), y);
  const active = page.locator('.garden-decoration--dragged .garden-decoration-figure');
  await expect(active).toHaveCSS('filter', /drop-shadow/);
  await expect.poll(async () => (await jar.boundingBox())!.x).toBeGreaterThan(box.x + 20);
  const clear = (await jar.boundingBox())!.x;
  await page.mouse.move(to(1100 / 1672), y);
  await expect(page.locator('.garden')).toHaveClass(/garden--blocked/);
  expect((await jar.boundingBox())!.x).toBeCloseTo(clear, 0);
  await page.mouse.up();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).decor.jar.x)).toBeCloseTo(0.754, 2);
});
test.describe('arranging plants with touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('drag starts on the plant itself', async ({ page, context }) => {
    await page.addInitScript(() => {
      localStorage.setItem('gardenEnabled', 'true');
      localStorage.setItem(
        'garden',
        JSON.stringify({
          plants: [{ species: 'monstera', stage: 4, seed: 123 }],
          positions: { 0: { x: 0.1, y: 0.88 } },
        }),
      );
    });
    await page.goto('/garden');
    await page.getByRole('button', { name: 'Arrange plants' }).tap();
    const plant = page.getByRole('button', { name: 'Move Monstera' });
    await expect(plant).toHaveCSS('pointer-events', 'none');
    const box = (await plant.boundingBox())!;
    const canvas = (await page.locator('.garden-canvas').boundingBox())!;
    const start = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    const end = { x: Math.round(start.x + canvas.width * 0.09), y: start.y };
    const client = await context.newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
    await expect(page.locator('.garden-pot-outline')).toBeVisible();
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('garden')!).positions[0].x))
      .toBeCloseTo(0.19, 2);
  });
});

test('a plant outline near the right edge cannot widen the scroll area', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.addInitScript(() => {
    localStorage.setItem('gardenEnabled', 'true');
    localStorage.setItem(
      'garden',
      JSON.stringify({
        plants: [{ species: 'monstera', stage: 4, seed: 123 }],
        positions: { 0: { x: 0.95, y: 0.9 } },
      }),
    );
  });
  await page.goto('/garden');
  const garden = page.locator('.garden');
  // Either axis: with classic scrollbars a vertical one also narrows the scene and brings a horizontal one
  const excess = () =>
    garden.evaluate(
      (element) => element.scrollWidth - element.clientWidth + element.scrollHeight - element.clientHeight,
    );
  await expect.poll(excess).toBe(0);
  await page.getByRole('button', { name: 'Arrange plants' }).click();
  const box = (await page.getByRole('button', { name: 'Move Monstera' }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('.garden-pot-outline')).toBeVisible();
  await expect.poll(excess).toBe(0);
  await page.getByRole('button', { name: 'Done arranging' }).click();
  await expect(page.locator('.garden-pot-outline')).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect.poll(excess).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      garden.evaluate(
        (element) => element.scrollWidth - element.querySelector<HTMLElement>('.garden-stage')!.clientWidth,
      ),
    )
    .toBe(0);
});

test('the window slides horizontally in both directions', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('gardenEnabled', 'true');
    localStorage.setItem('app-theme', 'dark');
  });
  await page.goto('/garden');
  const windowSwitch = page.getByRole('button', { name: 'Sliding window' });
  const sash = page.locator('.window-sash');
  const glazing = sash.locator('.window-glass');
  const fixed = page.locator('.window-fixed .window-glass');
  const scenery = page.locator('img.window-view');
  await expect(scenery).toHaveCount(1);
  await expect(scenery).toHaveAttribute('src', /window-outside-night/);
  await expect(glazing).toHaveCSS('backdrop-filter', /blur/);
  const treatment = await glazing.evaluate((pane) => getComputedStyle(pane).backdropFilter);
  await expect(fixed).toHaveCSS('backdrop-filter', treatment);
  const leftPane = (await fixed.boundingBox())!;
  const outside = (await scenery.boundingBox())!;
  const outsideX = outside.x + outside.width * 0.75;
  const glassRight = async () => {
    const box = (await glazing.boundingBox())!;
    return box.x + box.width;
  };
  expect(await glassRight()).toBeGreaterThan(outsideX);
  const offset = () => sash.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).m41);
  await expect(windowSwitch).toHaveCSS('cursor', 'pointer');
  await expect(windowSwitch).toHaveAttribute('aria-pressed', 'false');
  expect(await offset()).toBe(0);

  await windowSwitch.click();
  await expect(windowSwitch).toHaveAttribute('aria-pressed', 'true');
  const midpoint = await sash.evaluate((element) => {
    const motion = element.getAnimations()[0];
    motion.pause();
    motion.currentTime = 230;
    const middle = new DOMMatrix(getComputedStyle(element).transform).m41;
    motion.finish();
    return middle;
  });
  const open = await offset();
  expect(open).toBeLessThan(-100);
  expect(midpoint).toBeGreaterThan(open);
  expect(midpoint).toBeLessThan(0);
  expect(await glassRight()).toBeLessThan(outsideX);
  const movingPane = (await glazing.boundingBox())!;
  expect(Math.abs(movingPane.x - leftPane.x)).toBeLessThan(10);
  expect(await scenery.boundingBox()).toEqual(outside);
  await page.getByRole('button', { name: 'Light mode', exact: true }).click();
  await expect(scenery).toHaveAttribute('src', /window-outside-day/);
  await expect(windowSwitch).toHaveAttribute('aria-pressed', 'true');

  await windowSwitch.press('Enter');
  await expect(windowSwitch).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(offset).toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(sash).toHaveCSS('transition-duration', '0s');
});
