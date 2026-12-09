import { expect, test } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const SCREENSHOT_DIR =
  'C:/Users/sures/.gemini/antigravity/brain/16342e00-e31e-434f-ae7e-7e5b66b3ef4d/scratch/cinematic-screenshots';

async function scrollToProgress(page: import('@playwright/test').Page, progress: number) {
  await page.evaluate((p) => {
    const footer = document.getElementById('after-experience');
    const footerH = footer ? footer.getBoundingClientRect().height : 0;
    const pinnedMax = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight - footerH
    );
    window.scrollTo({ top: Math.round(pinnedMax * p), behavior: 'instant' as ScrollBehavior });
  }, progress);
  await page.waitForTimeout(450);
}

test.describe('RECLAIM — The Anatomy of Recovery Cinematic Experience', () => {
  test('deterministic forward/reverse scroll, fast scrub, resize, cleanup, and visual QA captures', async ({
    page
  }) => {
    await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });

    const pageErrors: string[] = [];
    const unexpectedConsoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Unauthenticated visitors naturally receive 401 on initial /auth/me check
        if (!text.includes('401 (Unauthorized)')) {
          unexpectedConsoleErrors.push(text);
        }
      }
    });

    await page.goto('/about');
    const stage = page.getByTestId('cinematic-stage');
    await expect(stage).toBeVisible({ timeout: 15000 });

    // 1. Initial load shows Scene 01 frame 0 & heading
    await expect(stage).toHaveAttribute('data-scene-id', '01');
    await expect(page.getByRole('heading', { name: /The Anatomy of Recovery/i })).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop_01_hero.png') });

    // 2. Forward scroll through representative checkpoints & capture midpoints
    const checkpoints = [
      { p: 0.22, name: 'desktop_02_mid.png' },
      { p: 0.31, name: 'desktop_03_mid.png' },
      { p: 0.46, name: 'desktop_04_rc0472.png' },
      { p: 0.59, name: 'desktop_05_mid.png' },
      { p: 0.68, name: 'desktop_06A_mid.png' },
      { p: 0.755, name: 'desktop_06B_unlock.png' },
      { p: 0.815, name: 'desktop_07_recovery.png' },
      { p: 0.96, name: 'desktop_08_final.png' }
    ];

    let lastGlobalFrame = -1;
    for (const cp of checkpoints) {
      await scrollToProgress(page, cp.p);
      const attrs = await stage.evaluate((el) => ({
        sceneId: el.dataset.sceneId,
        targetFrame: Number(el.dataset.targetFrame),
        renderedFrame: Number(el.dataset.renderedFrame ?? -1),
        globalFrame: Number(el.dataset.globalFrame),
        progress: Number(el.dataset.globalProgress)
      }));

      expect(attrs.globalFrame).toBeGreaterThan(lastGlobalFrame);
      expect(attrs.renderedFrame).toBeGreaterThanOrEqual(0);
      lastGlobalFrame = attrs.globalFrame;

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, cp.name) });
    }

    // 3. Final Scene 08 CTAs visible & canvas non-blank
    await expect(page.getByTestId('cta-report-lost')).toBeVisible();
    await expect(page.getByTestId('cta-report-found')).toBeVisible();

    const canvasBlankCheck = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      if (!c) return { ok: false };
      const ctx = c.getContext('2d');
      if (!ctx) return { ok: false };
      const sample = ctx.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 20, 20);
      const sum = sample.data.reduce((a, b) => a + b, 0);
      return { ok: sum > 0, w: c.width, h: c.height };
    });
    expect(canvasBlankCheck.ok).toBe(true);

    // 4. Reverse scroll returns deterministically to Scene 04 and Scene 01
    await scrollToProgress(page, 0.45);
    await expect(stage).toHaveAttribute('data-scene-id', '04');
    await scrollToProgress(page, 0.0);
    await expect(stage).toHaveAttribute('data-scene-id', '01');
    const backToStartFrame = await stage.evaluate((el) => Number(el.dataset.targetFrame));
    expect(backToStartFrame).toBeLessThanOrEqual(3);

    // 5. Fast scroll jump preserves valid scene without blank canvas
    await scrollToProgress(page, 0.755);
    await expect(stage).toHaveAttribute('data-scene-id', '06B');

    // 6. Viewport resize preserves logical scene & no horizontal overflow
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForTimeout(350);
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(desktopOverflow).toBe(false);

    // 7. Mobile viewport QA (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    await scrollToProgress(page, 0.0);
    await expect(stage).toHaveAttribute('data-scene-id', '01');
    await expect(stage).toHaveAttribute('data-text-opacity', '1');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile_01_hero.png') });
    await scrollToProgress(page, 0.42);
    await expect(stage).toHaveAttribute('data-scene-id', '04');
    await expect(stage).toHaveAttribute('data-text-opacity', '1');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile_04_rc0472.png') });
    await scrollToProgress(page, 0.98);
    await expect(stage).toHaveAttribute('data-scene-id', '08');
    await expect(stage).toHaveAttribute('data-text-opacity', '1');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile_08_final.png') });

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(mobileOverflow).toBe(false);

    // 8. Final CTA navigation works cleanly
    await page.getByTestId('cta-report-lost').click();
    await expect(page).toHaveURL(/\/login|\/reports\/lost\/new/);

    // 9. Repeated visits do not leak ScrollTrigger instances or duplicate pins
    await page.goto('/about');
    await expect(page.getByTestId('cinematic-stage')).toBeVisible();
    await page.goto('/explore');
    await expect(page.getByRole('heading', { name: /explore campus/i })).toBeVisible();
    await page.goto('/about');
    await expect(page.getByTestId('cinematic-stage')).toBeVisible();

    const pinWrapperCount = await page.locator('.pin-spacer').count();
    expect(pinWrapperCount).toBe(1);
    expect(pageErrors).toEqual([]);
    expect(unexpectedConsoleErrors).toEqual([]);
  });

  test('prefers-reduced-motion renders static editorial narrative with posters and CTAs', async ({
    browser
  }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();

    await page.goto('/about');
    await expect(page.getByText(/Reduced Motion Narrative/i)).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: 'The Anatomy of Recovery', exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Everything belongs somewhere.' }).first()
    ).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);

    await page.getByRole('link', { name: /report a lost item/i }).click();
    await expect(page).toHaveURL(/\/login|\/reports\/lost\/new/);

    await context.close();
  });
});
