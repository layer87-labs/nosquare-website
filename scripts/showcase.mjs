// Takes the pictures of the page "So sieht's aus" (/bilder, /en/pictures) from invented buildings, with the program itself.
//
//   PROGRAM=../engine/nosquare ENGINE=../engine npm run showcase            only some: npm run showcase hero bath
//
// Names: hero, rafters, ui, room, bath, pipes, steps, terrace, section, plan, walls, list, timber. Those of the solar panels and of the
// office are taken by scripts/pictures.mjs (roof, campus).
//
// ENGINE is a checkout of a released version, PROGRAM the command line program built from it with the viewer inside (its
// CONTRIBUTING.md says how). Also needed: pdftoppm (poppler) and the browser of Playwright, or another Chromium in BROWSER.
// TIMBER=<directory> is the timber-framed house of the picture `timber`, which is left out without it. It is invented too, but
// not in a release yet: examples/timber-farmhouse, see issue #252 of Nosquare.
// KEEP=<directory> keeps the building of the pictures there. Look at the result before you commit it.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const engine = resolve(process.env.ENGINE ?? '../engine');
const program = resolve(process.env.PROGRAM ?? join(engine, 'nosquare'));
const names = process.argv.slice(2);
const wanted = (name) => names.length === 0 || names.includes(name);
const out = resolve('src/pictures');
const tmp = mkdtempSync(join(tmpdir(), 'showcase-'));
const house = join(process.env.KEEP ? resolve(process.env.KEEP) : tmp, 'house');
const run = (...args) => String(execFileSync(program, args, { cwd: house, stdio: ['ignore', 'pipe', 'inherit'] }));

const save = async (name, image, options) => {
  const { width, height, size } = await image.webp({ effort: 6, ...options }).toFile(join(out, `${name}.webp`));
  console.log(`${name}.webp ${width} x ${height}, ${Math.round(size / 1024)} kB`);
};

// The house ------------------------------------------------------------------------------------------------------------------

/** The detached house of the examples with what the pictures show: more furniture, a study some steps down, a bathroom with a double washbasin and a shower screen, a door of glass and a roof over the terrace. */
function build() {
  rmSync(house, { recursive: true, force: true });
  mkdirSync(house, { recursive: true });
  cpSync(join(engine, 'examples/detached-house'), house, { recursive: true });
  const edit = (file, change) => {
    const path = join(house, file), before = readFileSync(path, 'utf8'), after = change(before);
    if (after === before) throw new Error(`${file} of the example is another one now`);
    writeFileSync(path, after);
  };
  // Labels of found lines would stand in the rooms, and the apple tree in front of the terrace.
  rmSync(join(house, 'model/found.yaml'));
  edit('model/plot.yaml', (text) => text.replace(/ {2}- id: "e-apple"\n(?: {4}.*\n)*/, ''));
  for (const file of readdirSync(join(house, 'observations'))) {
    const path = join(house, 'observations', file);
    writeFileSync(path, readFileSync(path, 'utf8').split('\n').filter((line) => !line.includes('"target": "e-apple"')).join('\n'));
  }

  const told = ['--source', 'statement', '--date', '2026-12-20'];
  const put = (what, room, wall, distance, { set = {}, ...more } = {}) => run('object', 'add', ...told, '--room', `r-${room}`, '--wall', wall, '--from-corner', wall[0], '--distance', String(distance),
    ...Object.entries(more).flatMap(([name, value]) => [`--${name}`, String(value)]), ...(Object.keys(set).length ? ['--set', Object.entries(set).map((pair) => pair.join('=')).join(',')] : []), what);

  put('table', 'living', '1-2', 3350, { out: 1250, set: { width: 1700, depth: 800 } });
  for (const distance of [3500, 4400]) {
    put('chair', 'living', '1-2', distance, { out: 780, turn: 180 });
    put('chair', 'living', '1-2', distance, { out: 2020 });
  }
  put('chest-of-drawers', 'living', '1-2', 1650, { set: { width: 1600, depth: 420, height: 850, columns: 3, drawers: 3 } });
  put('table', 'living', '4-1', 1350, { out: 1350, set: { width: 1100, depth: 600, height: 400 } });
  put('plant', 'living', '1-2', 100, { out: 100, set: { height: 1500 } });
  put('terrace-roof', 'living', '3-4', 400, { out: -360, turn: 180, set: { width: 5500, depth: 3300 } }); // 360: the wall
  run('prop', 'set', '--date', '2026-12-20', 'op-living-door', 'core.door_glass=full');
  run('prop', 'set', '--date', '2026-12-20', 'n-basin-bath', 'plumb.bowls=2', 'plumb.taps=2');
  put('shower-screen', 'bath', '4-5', 2420, { set: { depth: 900 } });

  // The study lies three steps below the hall.
  edit('observations/assumed.jsonl', (text) => text.replace(/.*"room": "r-study", "surface": "floor".*\n/, ''));
  writeFileSync(join(house, 'observations/2026-12-20-showcase.jsonl'), [
    { kind: 'constraint', relation: 'level', target: { room: 'r-study', surface: 'floor' }, sigma: 5 },
    { kind: 'level_transfer', from: 's-ground', to: 'p-study-1', value: -540, sigma: 5 },
    { kind: 'dimension', target: 'n-basin-bath', param: 'width', value: 1300, sigma: 5 },
  ].map((row, i) => `${JSON.stringify({ id: `o-2026-12-20-showcase-00${i + 1}`, ...row, source: 'statement', time: '2026-12-20' })}\n`).join(''));
  run('derive');
  put('steps', 'study', '2-3', 2900, { set: { width: 1100, depth: 1500, height: 540, risers: 3 } });
  put('desk', 'study', '4-1', 500);
  run('derive');
  try { console.log(run('check')); } catch (error) { console.log(String(error.stdout)); }
}

// The 3D view ----------------------------------------------------------------------------------------------------------------

// One light and one direction: from the south-west, down on it. wide: the whole width of the page, with a part of its own for
// phones; half: one of two. cam: camera and target in mm.
const WHOLE = 'cam=-12500,-32500,20000,6500,-3900,300';
const RAFTERS = 'cover=0&cam=-6500,-15500,13500,5200,2800,3300';
const LIVING = 'storey=s-ground&room=r-living&cam=-700,-7000,8900,3600,1900,350';
const BATH = 'storey=s-upper&room=r-bath&cam=4100,-1800,8900,8700,5900,3400';
const VIEWS = [
  { name: 'hero', view: WHOLE, narrow: 'cam=-15500,-37500,23500,6300,-3100,300' },
  { name: 'rafters', view: RAFTERS, narrow: RAFTERS },
  { name: 'room', view: LIVING, narrow: LIVING },
  { name: 'terrace', view: 'cam=-2500,-11500,5200,4200,-900,1500' },
  { name: 'steps', view: 'storey=s-ground&room=r-study&cam=-3300,-700,7400,2150,5950,-150' },
  { name: 'bath', view: BATH },
  { name: 'pipes', view: `${BATH}&mode=xray&layers=plumb:cold_water,plumb:hot_water,plumb:waste_water` },
];
const TIMBER = { name: 'timber', view: 'labels=0&cam=-14600,-15300,6600,6900,2700,5300', narrow: 'labels=0&cam=-17900,-16900,6600,5300,3900,5000', closed: ['op-front-door', 'op-yard-door'] };
const SIZES = { wide: { width: 1240, height: 700, scale: 1.4 }, narrow: { width: 390, height: 330, scale: 2 }, half: { width: 600, height: 460, scale: 1.7 } };

async function views(house, all) {
  const list = all.filter(({ name }) => wanted(name)), ui = all === VIEWS && wanted('ui');
  if (list.length === 0 && !ui) return;
  const child = spawn(program, ['view', '--no-browser', house], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((done, fail) => {
    let said = '';
    child.stderr.on('data', (data) => { said += data; const found = /http:\/\/[\d.:]+\//.exec(said); if (found) done(found[0]); });
    child.once('error', fail).once('exit', () => fail(new Error(said)));
  });
  const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async ({ width, height, scale }, theme, view, more = '') => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
    await page.goto(`${address}?building=building&theme=${theme}${more}#${view}`);
    const viewer = await page.waitForFunction(() => [...document.querySelectorAll('*')].find((e) => e.shadowRoot && e.stats?.frames > 0), null, { timeout: 120_000 });
    return { page, viewer };
  };
  try {
    for (const { name, view, narrow, closed = [] } of list)
      for (const theme of ['light', 'dark'])
        for (const [suffix, size, what] of narrow ? [['', SIZES.wide, view], ['-narrow', SIZES.narrow, narrow]] : [['', SIZES.half, view]]) {
          const { page, viewer } = await open(size, theme, what, '&embed');
          await viewer.evaluate((element, closed) => {
            for (const id of closed) element.setElementState(id, { open: false });
            const style = document.createElement('style');
            style.textContent = '.root > :not(.stage), .stage > :not(canvas) { visibility: hidden !important; }';
            element.shadowRoot.append(style);
          }, closed);
          await page.waitForTimeout(800);
          await save(`show-${name}${suffix}-${theme}`, sharp(await page.screenshot()), { quality: 78 });
          await page.close();
        }
    // The view as people use it: the ground floor with its garden, on a phone with the card that says what is shown.
    if (ui)
      for (const language of ['de', 'en'])
        for (const theme of ['light', 'dark'])
          for (const [suffix, size] of [['', { width: 1240, height: 760, scale: 1.4 }], ['-narrow', { width: 390, height: 780, scale: 1.8 }]]) {
            const { page } = await open(size, theme, `storey=s-ground&garden=1${suffix ? '&labels=0' : '&cam=-3200,-19000,27000,5900,1700,0'}`, `&lang=${language}`);
            if (suffix) await page.getByRole('button', { name: language === 'de' ? /^Zeigen/ : /^Show/ }).click();
            await page.waitForTimeout(1200);
            await save(`show-ui${suffix}-${language}-${theme}`, sharp(await page.screenshot()), { quality: 72 });
            await page.close();
          }
  } finally {
    await browser.close();
    child.kill();
  }
}

// Paper ----------------------------------------------------------------------------------------------------------------------

/** A part of the first page of a PDF, as x, y, width and height in points from the top left, on white paper of the size of all others. */
async function paper(name, pdf, [left, top, width, height], colour) {
  const file = join(tmp, 'page'), scale = 3;
  execFileSync('pdftoppm', ['-r', String(72 * scale), '-f', '1', '-l', '1', '-png', '-singlefile', pdf, file]);
  const part = await sharp(`${file}.png`).extract({ left: left * scale, top: top * scale, width: width * scale, height: height * scale }).png().toBuffer();
  const image = sharp(await sharp(part).trim({ threshold: 20 }).toBuffer()).resize({ width: 1060, height: 800, fit: 'contain', background: '#fff' }).extend({ top: 30, bottom: 30, left: 30, right: 30, background: '#fff' });
  await save(name, colour ? image : image.grayscale(), { quality: 50 });
}

async function drawings(language) {
  const target = join(tmp, language);
  const draw = (...args) => run('draw', '--lang', language, '--out', target, ...args);
  if (wanted('section')) draw('--type', 'section');
  if (wanted('plan')) draw('--type', 'plan', '--furniture');
  if (wanted('walls')) draw('--room', 'r-bath');
  if (wanted('list')) run('quantities', '--lang', language, '--format', 'pdf', '--type', 'window,door', '--output', join(target, 'list.pdf'));
  for (const [name, file, box, colour] of [
    ['section', 'section-a.pdf', [70, 45, 1085, 512]], ['plan', 'plan-ground.pdf', [200, 155, 800, 885]],
    ['walls', 'room-bath.pdf', [85, 45, 1035, 960], true], ['list', 'list.pdf', [20, 15, 555, 420]],
  ]) if (wanted(name)) await paper(`show-${name}-${language}`, join(target, file), box, colour);
}

try {
  build();
  await views(house, VIEWS);
  if (process.env.TIMBER) await views(resolve(process.env.TIMBER), [TIMBER]);
  else if (wanted('timber')) console.log('timber: left out, TIMBER is not set');
  for (const language of ['de', 'en']) {
    mkdirSync(join(tmp, language));
    await drawings(language);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
