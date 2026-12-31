import { expect, test } from '@playwright/test';

// Approved appearance. Update only for an intended design change: npm run test:e2e -- --update-snapshots
for (const [name, path] of [['home', '/'], ['pricing', '/pricing'], ['login', '/login']]) {
  for (const width of [390, 1440]) {
    for (const theme of ['dark', 'light']) {
      test(`${name} ${width}px ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        // Start on a marketing page: its header applies the saved theme, which login then inherits.
        await page.addInitScript(value => localStorage.setItem('nsafia-site-theme', value), theme);
        await page.goto(name === 'login' ? '/pricing' : path);
        await page.waitForLoadState('networkidle');
        if (name === 'login') {
          if (width < 960) await page.getByRole('button', { name: 'Open menu' }).click();
          await page.getByRole('link', { name: 'Sign in' }).filter({ visible: true }).click();
          await expect(page.getByRole('heading', { name: 'Sign in to NS-AFIA' })).toBeVisible();
          await page.waitForLoadState('networkidle');
        }
        if (theme === 'light') await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'light');
        // Lazy images load only when scrolled into view.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 50)); }
          scrollTo(0, 0);
          await Promise.all([...document.images].filter(i => i.currentSrc).map(i => i.decode().catch(() => undefined)));
        });
        // The line under the stock table carries the time of the reading, which is new with every build. It is covered so the picture does not depend on the clock.
        await expect(page).toHaveScreenshot(`${name}-${width}-${theme}.png`, { fullPage: true, mask: [page.locator('.top-stocks-source')], maskColor: '#7f8f87' });
      });
    }
  }
}
