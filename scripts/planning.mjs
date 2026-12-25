// Takes the pictures of the planning page (whole and cut for phones) and of the page of the solar panels, in both languages,
// light and dark, and the one of a room with furniture that an AI client gets from the server.
//
//   ENGINE=../engine PROGRAM=../engine/nosquare SERVER=http://localhost:8080 MAILBOX=http://localhost:8025 node scripts/planning.mjs
//
// SERVER is a new, empty instance on this machine only for this (one address gets few sign-in mails in a row): deploy/compose of the engine with the profile "try", which
// brings the MAILBOX, and in .env NOSQUARE_MCP_REGISTRATION=true, so that the script may connect like an AI client. It signs in as you@example.org, uploads the invented detached house with one planned cable
// and takes the plan after "Show" was pressed for its only hint. src/*.json quote that hint in planning_hint, and in ai_2 and
// ai_4 what the server says about the furniture; the script stops when either is no longer true.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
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

/** Connects to the server as an AI client that may only read, and returns how to call a tool. */
async function client(page, building) {
  const back = 'http://127.0.0.1:9/back', verifier = randomBytes(32).toString('base64url'), resource = `${server}/mcp`;
  const json = async (path, body, headers = {}) => {
    const response = await fetch(`${server}${path}`, { method: 'POST', headers, body });
    if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
    return response.json();
  };
  const { client_id } = await json('/oauth/register', JSON.stringify({ client_name: 'Pictures', redirect_uris: [back], token_endpoint_auth_method: 'none' }), { 'content-type': 'application/json' });
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  await page.goto(`${server}/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id, redirect_uri: back, code_challenge: challenge, code_challenge_method: 'S256', state: 'pictures', resource, scope: 'buildings:read' })}`);
  await page.check(`input[name=building][value="${building}"]`);
  // The answer sends the browser on to the AI client. It is read here and kept from the browser, which would drop it on the way.
  const pages = `${server}/oauth/**`;
  const answer = new Promise((done, failed) => page.route(pages, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const text = await route.fetch({ maxRedirects: 0 }).then((response) => response.text()).catch(failed);
    await route.fulfill({ status: 204 });
    done(text);
  }));
  await page.locator('button[value=allow]').click();
  const code = /[?&;]code=([^&"]+)/.exec(await answer)[1];
  await page.unroute(pages);
  const { access_token: token } = await json('/oauth/token', new URLSearchParams({ grant_type: 'authorization_code', client_id, code, redirect_uri: back, code_verifier: verifier, resource }));
  return async (name, args) => {
    const response = await fetch(resource, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' } });
    const text = await response.text();
    const { result } = JSON.parse(text.startsWith('{') ? text : text.split('\n').find((line) => line.startsWith('data:')).slice(5));
    if (!result || result.isError) throw new Error(text);
    return result;
  };
}

// Template, name, width, depth and height in cm, place of the middle in mm, turn. The wardrobe hides the switch beside the door;
// between the bed and the wall there is room, so that no socket is behind it.
const FURNITURE = [
  ['bed', { de: 'Bett', en: 'Bed' }, [120, 208, 90], 950, 1040, 0], ['wardrobe', { de: 'Schrank', en: 'Wardrobe' }, [150, 60, 200], 2700, 1800, 90],
  ['desk', { de: 'Schreibtisch', en: 'Desk' }, [120, 60, 74], 1500, 3700, 180], ['chair', { de: 'Stuhl', en: 'Chair' }, [45, 50, 85], 1500, 3150, 0],
];

/** The study of the detached house with a bed, a wardrobe, a desk and a chair, tried and not stored. */
async function room(page, building, language) {
  const call = await client(page, building);
  const attempt = (further) => call('try_arrangement', { building_id: building, room: 'r-study', pieces: FURNITURE.map(([template, names, sizes, x, y, turn]) =>
    ({ template, name: names[language], x, y: template === 'wardrobe' ? y + further : y, turn, sizes: Object.fromEntries(['width', 'depth', 'height'].map((side, i) => [side, `${sizes[i]}cm`])) })) });
  // Everything the server says about the furniture except how wide the ways are: the conversation has to mention all of it.
  const problems = ({ structuredContent: { result } }) => result.facts.filter(({ kind }) => kind !== 'passage').map(({ kind, objects }) => `${kind} ${objects.join(' ')}`).join(', ');
  const first = await attempt(0), said = [problems(first), problems(await attempt(200))];
  if (!/^behind e-wardrobe-\d+ n-button-study$/.test(said[0]) || said[1] !== '') throw new Error(`the conversation on the page is no longer true: the server says "${said[0]}", and with the wardrobe 20 cm further "${said[1]}"`);
  const picture = Buffer.from(first.content.find(({ type }) => type === 'image').data, 'base64');
  const { size } = await sharp(picture).extract({ left: 262, top: 26, width: 436, height: 594 }).webp({ quality: 75, effort: 6 }).toFile(resolve(`src/pictures/room-${language}.webp`));
  console.log('room', language, `${Math.round(size / 1024)} kB`);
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
    const address = /^.*\/buildings\/[0-9a-f-]{36}/.exec(page.url())[0];
    await room(page, address.slice(-36), language);
    await page.goto(`${address}/planning`);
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
