// Takes pictures of the finished pages: node scripts/look.mjs <address> <directory>
// Between the widths of the pictures it only looks whether everything fits. It ends with an error when something does not.
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [address, out] = process.argv.slice(2);
const PICTURES = [390, 1440], WIDTHS = [320, 390, 640, 768, 1440];
const bad = (...words) => { console.log('BAD', ...words); process.exitCode = 1; };
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
for (const [name, path] of [['de', '/'], ['en', '/en/'], ['features-de', '/funktionen'], ['features-en', '/en/features'], ['pictures-de', '/bilder'], ['pictures-en', '/en/pictures'], ['privacy-de', '/datenschutz'], ['privacy-en', '/en/privacy'], ['terms-de', '/nutzungsbedingungen'], ['terms-en', '/en/terms']])
  for (const colorScheme of ['light', 'dark'])
    for (const width of colorScheme === 'light' ? WIDTHS : PICTURES) {
      const page = await browser.newPage({ viewport: { width, height: width < 768 ? 844 : 900 }, colorScheme, javaScriptEnabled: true });
      let bytes = 0;
      page.on('response', async (r) => { bytes += Number(r.headers()['content-length'] ?? 0); if (r.status() >= 400 || !r.url().startsWith(address)) bad(r.status(), r.url()); });
      page.on('console', (m) => console.log('CONSOLE', m.text()));
      await page.goto(address + path);
      await page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode(); } });
      const { wide, logo, room } = await page.evaluate(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect();
        return { wide: document.documentElement.scrollWidth - innerWidth, logo: box('.brand img').width, room: box('.bar nav').left - box('.brand').right };
      });
      if (wide > 0) bad(name, colorScheme, width, `too wide by ${wide}`);
      if (logo < 24 || room < 0) bad(name, colorScheme, width, `the bar does not fit: logo ${logo}, ${Math.round(room)} between it and the links`);
      if (PICTURES.includes(width)) await page.screenshot({ path: join(out, `${name}-${colorScheme}-${width}.png`), fullPage: true });
      console.log(name, colorScheme, width, `${Math.round(bytes / 1000)} kB`);
      await page.close();
    }
await browser.close();
