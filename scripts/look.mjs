// Takes pictures of the finished pages: node scripts/look.mjs <address> <directory>
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [address, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
for (const [name, path] of [['de', '/'], ['en', '/en/'], ['features-de', '/funktionen'], ['features-en', '/en/features'], ['pictures-de', '/bilder'], ['pictures-en', '/en/pictures'], ['privacy-de', '/datenschutz'], ['privacy-en', '/en/privacy'], ['terms-de', '/nutzungsbedingungen'], ['terms-en', '/en/terms']])
  for (const colorScheme of ['light', 'dark'])
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, colorScheme, javaScriptEnabled: true });
      let bytes = 0;
      page.on('response', async (r) => { bytes += Number(r.headers()['content-length'] ?? 0); if (r.status() >= 400 || !r.url().startsWith(address)) console.log('BAD', r.status(), r.url()); });
      page.on('console', (m) => console.log('CONSOLE', m.text()));
      await page.goto(address + path);
      await page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode(); } });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.screenshot({ path: join(out, `${name}-${colorScheme}-${width}.png`), fullPage: true });
      console.log(name, colorScheme, width, `${Math.round(bytes / 1000)} kB`, wide > 0 ? `TOO WIDE by ${wide}` : '');
      await page.close();
    }
await browser.close();
