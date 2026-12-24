// Takes the pictures of the planning page (whole and cut for phones) and of the page of the solar panels, in both languages,
// light and dark.
//
//   ENGINE=../engine PROGRAM=../engine/nosquare SERVER=http://localhost:8080 MAILBOX=http://localhost:8025 node scripts/planning.mjs
//
// SERVER is a new, empty instance on this machine only for this (one address gets few sign-in mails in a row): deploy/compose of the engine with the profile "try", which
// brings the MAILBOX. The script signs in as you@example.org, uploads the invented detached house with one planned cable
// and takes the plan after "Show" was pressed for its only hint. src/*.json quote that hint in planning_hint.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const engine = resolve(process.env.ENGINE ?? '../engine');
const program = resolve(process.env.PROGRAM ?? join(engine, 'nosquare'));
const { SERVER: server = 'http://localhost:8080', MAILBOX: mailbox = 'http://localhost:8025' } = process.env;
const tmp = mkdtempSync(join(tmpdir(), 'planning-'));
const NAMES = { de: 'Geschirrspüler', en: 'Dishwasher' };

const place = (x, y) => ({ storey: 's-ground', x, y, height: 300 });
/** The house with a cable from a socket in the kitchen along two walls to a new one, as a zip. */
function house(language) {
  const directory = join(tmp, language);
  cpSync(join(engine, 'examples/detached-house'), directory, { recursive: true });
  const line = { type: 'elec:cable', size: 2.5, name: NAMES[language], from: { node: 'n-so-kitchen-4' }, via: [place(10360, 3360), place(10360, 400)], to: { type: 'elec:socket', ...place(9300, 360) } };
  writeFileSync(join(tmp, 'change.json'), JSON.stringify({ line }));
  execFileSync(program, ['planned', 'apply', join(tmp, 'change.json'), directory]);
  execFileSync('python3', ['-m', 'zipfile', '-c', `${directory}.zip`, 'nosquare.yaml', 'findings.yaml', 'model', 'observations'], { cwd: directory });
  return `${directory}.zip`;
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await fetch(`${mailbox}/api/v1/messages`, { method: 'DELETE' }); // an older link no longer works
  await page.goto(`${server}/sign-in`);
  await page.fill('input[type=email]', 'you@example.org');
  await page.locator('form.stack button').click();
  let mail;
  for (let i = 0; i < 20 && !mail; i++) {
    await page.waitForTimeout(500);
    mail = (await (await fetch(`${mailbox}/api/v1/messages`)).json()).messages[0];
  }
  const { Text: text } = await (await fetch(`${mailbox}/api/v1/message/${mail.ID}`)).json();
  await page.goto(text.split(/\s+/).find((word) => word.startsWith(`${server}/`)));
  await page.locator('main button').first().click();
  await page.waitForURL(/\/buildings/);
  for (const language of ['de', 'en']) {
    await page.goto(`${server}/account`);
    await page.locator('form[action="/language"] button', { hasText: { de: 'Deutsch', en: 'English' }[language] }).first().click();
    await page.goto(`${server}/buildings/new`);
    await page.setInputFiles('input[type=file]', house(language));
    await page.locator('form:has(input[type=file]) button').last().click();
    await page.waitForURL(/\/buildings\/[0-9a-f-]{36}/, { timeout: 60_000 });
    await page.goto(`${/^.*\/buildings\/[0-9a-f-]{36}/.exec(page.url())[0]}/planning`);
    const hint = await page.locator('#planning ~ * li:has([data-show]) .grow, .pile li:has([data-show]) .grow').first().innerText();
    const quoted = JSON.parse(readFileSync(resolve(`src/${language}.json`), 'utf8')).planning_hint;
    if (hint !== quoted) throw new Error(`the page quotes "${quoted}", the program says "${hint}"`);
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      await page.locator('button[data-show]').first().click();
      await page.waitForTimeout(300);
      // The place of the hint is in the middle now. Drag the plan until it is where the cuts below expect it.
      const middle = async () => {
        const { x, y, width, height } = await page.locator('svg.plan circle.marked').boundingBox();
        return [x + width / 2, y + height / 2];
      };
      const { x, y, width, height } = await page.locator('svg.plan').boundingBox();
      const [fromX, fromY] = await middle();
      await page.mouse.move(x + 60, fromY);
      await page.mouse.down();
      await page.mouse.move(x + 60 + (x + 806 - fromX), y + 590, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(300);
      const [toX, toY] = await middle();
      if (Math.abs(toX - x - 806) > 3 || Math.abs(toY - y - 590) > 3) throw new Error(`the plan is elsewhere: ${toX - x}, ${toY - y}`);
      const png = await page.screenshot({ clip: { x: x + 1, y: y + 1, width: width - 2, height: height - 2 } });
      const cut = async (name, [left, top, w, h], to) => {
        const { size } = await sharp(png).extract({ left: left * 2, top: top * 2, width: w * 2, height: h * 2 }).resize({ width: to }).webp({ quality: 60, effort: 6 }).toFile(resolve(`src/pictures/${name}-${language}-${theme}.webp`));
        console.log(name, language, theme, `${Math.round(size / 1024)} kB`);
      };
      await cut('planning', [30, 235, 832, 397], 1400);
      await cut('planning-narrow', [490, 235, 372, 397], 744);
    }
    // The page of the solar panels as a phone shows it: from the number of panels to the end of the drawing.
    await page.goto(page.url().replace('/planning', '/solar'));
    await page.setViewportSize({ width: 430, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      const first = await page.locator('.big').first().boundingBox();
      const drawing = await page.locator('svg.roofside').first().boundingBox();
      const png = await page.screenshot({ fullPage: true, clip: { x: drawing.x - 12, y: first.y - 12, width: drawing.width + 24, height: drawing.y + drawing.height - first.y + 24 } });
      const { size } = await sharp(png).webp({ quality: 60, effort: 6 }).toFile(resolve(`src/pictures/solar-${language}-${theme}.webp`));
      console.log('solar', language, theme, `${Math.round(size / 1024)} kB`);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
