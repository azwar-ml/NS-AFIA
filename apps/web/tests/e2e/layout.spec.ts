import { expect, test } from '@playwright/test';
import { publicContent } from '../../src/components/public-site/content';

const paths = ['', ...Object.keys(publicContent), 'no-such-page', 'login', 'register', 'verify-email', 'forgot-password', 'reset-password', 'passwordless'];

for (const width of [360, 390, 768, 1024, 1280, 1440, 1910]) {
  for (const theme of ['dark', 'light']) {
    test(`no page scrolls sideways at ${width}px ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(value => localStorage.setItem('nsafia-site-theme', value), theme);
      const tooWide: string[] = [];
      for (const path of paths) {
        await page.goto(`/${path}`);
        const extra = await page.evaluate(() => {
          const header = document.querySelector('.site-nav');
          return Math.max(document.documentElement.scrollWidth - innerWidth, header ? header.scrollWidth - header.clientWidth : 0);
        });
        if (extra > 0) tooWide.push(`/${path} by ${extra}px`);
      }
      expect(tooWide).toEqual([]);
    });
  }
}
