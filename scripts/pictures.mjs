// Takes every picture of the site from the invented buildings among the examples of the engine, with the program itself.
//
//   ENGINE=../engine PROGRAM=../engine/nosquare npm run pictures            only some: npm run pictures garden board
//
// Names: house, campus, roof, roof-narrow, garden, sheet, drawings, board, card. The planning pages: scripts/planning.mjs.
//
// ENGINE is a checkout with a built viewer (npm --prefix viewer run build), PROGRAM the command line program built from it.
// Also needed: pdftoppm (poppler) and the browser of Playwright. Look at the result before you commit it.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const engine = resolve(process.env.ENGINE ?? '../engine');
const program = resolve(process.env.PROGRAM ?? join(engine, 'nosquare'));
const example = join(engine, 'examples/terraced-house');
const detached = join(engine, 'examples/detached-house'); // the one with a garden and distribution boards
const names = process.argv.slice(2);
const wanted = (name) => names.length === 0 || names.includes(name);
const out = resolve('src/pictures');
const tmp = mkdtempSync(join(tmpdir(), 'pictures-'));

const save = async (name, image, options = { quality: 82 }) => {
  const { width, height, size } = await image.webp({ effort: 6, ...options }).toFile(join(out, `${name}.webp`));
  console.log(`${name}.webp ${width} x ${height}, ${Math.round(size / 1024)} kB`);
};

const run = (directory, ...args) => execFileSync(program, args, { cwd: directory, stdio: ['ignore', 'pipe', 'inherit'] });

// The house of the first picture ----------------------------------------------------------------------------------------------

let first;

/**
 * The detached house, prepared for the first picture: solar panels that are there, laid by the program around a roof window
 * in their middle, a furnished room, and nothing in the cut that takes a second look to understand.
 */
function firstHouse() {
  if (first) return first;
  const house = join(tmp, 'first');
  cpSync(detached, house, { recursive: true });
  const change = (file, ...changes) => {
    const path = join(house, file);
    let text = readFileSync(path, 'utf8');
    for (const [from, to] of changes) {
      const after = text.replace(from, to);
      if (after === text) throw new Error(`${file} no longer has ${from}`);
      text = after;
    }
    writeFileSync(path, text);
  };
  rmSync(join(house, 'model/elements/around.yaml')); // the house next door
  rmSync(join(house, 'model/found.yaml'));
  change('model/elements/solar.yaml', ['upright: true', 'upright: false'], ['edge: 300', 'edge: 230']);
  change('observations/2026-12-12-roof-windows.jsonl',
    [/("e-window-child-1", "param": "offset", "value": )\d+/, '$1516'], // in the middle of one panel
    [/("e-window-child-1", "param": "sill_height", "value": )\d+/, '$11643'], // between two rows
    [/("e-window-bath", "param": "offset", "value": )\d+/, '$1600']); // away from the cut
  // The view marks shut-off valves through walls. Those inside walls become plain joints here.
  for (const file of ['cold-water', 'hot-water'])
    change(`model/systems/${file}.yaml`, [/(id: "n-(?:(?:hot|cold)-(?:water-valve-[a-z-]+|riser-valve)|tank-valve)"[^]*?type: )"plumb:(?:shut_off|angle)_valve"/g, '$1"plumb:junction"']);
  // The cut would go through the washbasin of the bathroom, and through the toilet and the shower below. The basin hangs on the
  // far wall here, the others stand clear of the cut, all with the ends of their pipes. Of the shower upstairs one would see
  // a strip behind the wall, so it is smaller and stands in the corner.
  const onFarWall = (...ids) => ids.map((id) => [new RegExp(`(id: "${id}"[^]*?edge: )\\["p-bath-1", "p-bath-2"\\](\\}, anchor: )"p-bath-2"`), '$1["p-bath-5", "p-bath-6"]$2"p-bath-5"']);
  change('model/systems/cold-water.yaml', ...onFarWall('n-basin-bath', 'n-cold-water-valve-basin-bath', 'p-cold-water-19-3'),
    [/(id: "n-shower-bath"[^]*?anchor: "p-bath-1"\})/, '$1\n    props: {core.size: [800, 800, 40]}']);
  change('model/systems/hot-water.yaml', ...onFarWall('n-hot-water-valve-basin-bath', 'p-hot-water-10-3'));
  change('model/systems/waste-water.yaml', ...onFarWall('p-waste-water-9-1'));
  // Hot water pipes that end 6 cm beside what they lead to would run at a slant into the wall. Here they are straight.
  const along = {
    'p-hot-water-1-1': 1500, 'p-hot-water-1-3': 1600, 'p-hot-water-4-1': 1600, 'p-hot-water-6-1': 1600, 'p-hot-water-8-1': 1600,
    'p-hot-water-4-3': 1620, 'p-hot-water-8-3': 1620, 'p-hot-water-14-3': 1625,
    'n-hot-riser-valve': 1600, 'p-hot-water-3-1': 1600, 'n-cold-riser-valve': 1100, 'p-cold-water-6-1': 1100,
    'n-basin-bath': 1000, 'p-waste-water-9-1': 1000, 'n-cold-water-valve-basin-bath': 925, 'p-cold-water-19-3': 925,
    'n-hot-water-valve-basin-bath': 1075, 'p-hot-water-10-3': 1075,
    'n-shower-bath': 400, 'p-waste-water-10-1': 400, 'n-cold-water-valve-shower-bath': 475, 'p-cold-water-21-3': 475,
    'n-hot-water-valve-shower-bath': 325, 'p-hot-water-12-3': 325,
    'n-wc-shower': 940, 'p-waste-water-3-1': 940, 'n-cold-water-valve-wc-shower': 940, 'p-cold-water-7-3': 940,
    'n-shower-ground': 1200, 'p-waste-water-5-1': 1200, 'n-cold-water-valve-shower-ground': 1275, 'p-cold-water-11-3': 1275,
    'n-hot-water-valve-shower-ground': 1125, 'p-hot-water-6-3': 1125,
  };
  change('observations/plan.jsonl', ...Object.entries(along).map(([id, value]) =>
    [new RegExp(`("target": "${id}", "along": )\\d+(, "height": -?\\d+, "depth": )-?\\d+`), `$1${value}$20`]),
    [/("at": "p-ridge-purlin-2", "value": \[)10980/, '$19640']); // just behind the cut, which then shows wood and no grey patch
  // Beams inside walls and ceilings have a cut face in the same place as the wall.
  change('model/elements/structure.yaml', [/ {2}- id: "e-(?:wall-plate-south|wall-plate-north|ring-beam)"\n(?: {4}.*\n)*/g, ''], [/ {2}- \{id: "p-(?:wall-plate|ring-beam).*\n/g, '']);
  for (const file of readdirSync(join(house, 'observations'))) {
    const path = join(house, 'observations', file);
    writeFileSync(path, readFileSync(path, 'utf8').split('\n').filter((line) => !/"[ep]-(?:wall-plate|ring-beam)/.test(line)).join('\n'));
  }
  run(house, 'derive');
  const furnish = (what, distance, ...more) =>
    run(house, 'object', 'add', '--room', 'r-child-1', '--wall', '1-2', '--from-corner', '1', '--distance', String(distance), '--source', 'assumption', '--date', '2026-12-12', ...more, what);
  furnish('bed', 2900, '--set', 'width=900');
  furnish('desk', 1350);
  furnish('chair', 1700, '--out', '950', '--turn', '180');
  const built = join(tmp, 'built.json');
  writeFileSync(built, '{"built": ["e-solar-1"]}');
  run(house, 'planned', 'apply', built);
  run(house, 'derive');
  console.log(String(run(house, 'check')));
  return (first = house);
}

// The 3D view, without its controls and on a transparent ground --------------------------------------------------------------

// prepared: the detached house as firstHouse() leaves it. Its lights are left out, their cables would show between the beams.
const CIRCUITS = ['supply', ...['kitchen', 'cooker', 'heat-pump', 'utility', 'north', 'bedrooms', 'living'].map((name) => `circuit-${name}`)].map((name) => `sys-${name}`).join(',');

// shade: only the program itself knows which solar panels lose sun and get a cross, the files of the viewer do not.
// bare: without the shadow on the ground, which would only make the picture wider.
const VIEWS = [
  { name: 'house', bare: true, prepared: true, view: `scope=house&cutv=x,9650,flip&mode=solid&layers=plumb,${CIRCUITS}&cam=26500,-3800,9800,4600,4100,3700`, width: 1000, height: 800 },
  { name: 'campus', building: 'office', view: 'cam=163000,-139000,98000,64000,-11000,0', width: 1100, height: 760, scale: 1.4, quality: 70 },
  { name: 'roof', building: 'detached-house', shade: true, view: 'states=existing,planned&cam=16500,-33500,19000,-500,500,4600', width: 1000, height: 680, scale: 1.4, quality: 60 },
  { name: 'roof-narrow', building: 'detached-house', shade: true, view: 'states=existing,planned&cam=17500,-28000,19000,800,800,5000', width: 600, height: 520, scale: 1.25, quality: 60 },
  { name: 'garden', building: 'detached-house', view: 'ground=clear&mode=xray&group=water,irrigation,power,control&cam=31000,-17500,16500,6500,900,900', width: 1000, height: 640, scale: 1.25, quality: 25 },
];

/** The picture without the shadow on the ground: the only thing in it that is black and almost transparent. */
async function withoutShadow(image) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 96 && Math.max(data[i], data[i + 1], data[i + 2]) < 16) data.fill(0, i, i + 4);
  return sharp(data, { raw: info }).png().toBuffer();
}

/** The 3D view as the program serves it on this machine: its address, and how to end it. */
async function served(building) {
  const child = spawn(program, ['view', '--no-browser', join(engine, 'examples', building)], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((done, fail) => {
    let said = '';
    child.stderr.on('data', (data) => { said += data; const found = /http:\/\/[\d.:]+\//.exec(said); if (found) done(found[0]); });
    child.once('error', fail).once('exit', () => fail(new Error(said)));
  });
  return { address, end: () => child.kill() };
}

async function views() {
  const list = VIEWS.filter(({ name }) => wanted(name));
  if (list.length === 0) return;
  if (list.some(({ prepared }) => prepared)) firstHouse(); // here, so that an error is seen
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://x').pathname;
    try {
      const file = readFileSync(path === '/prepared.json' ? join(firstHouse(), 'derived/geometry.json') : join(engine, 'viewer/dist/app', path === '/' ? 'index.html' : path));
      response.setHeader('content-type', types[extname(path) || '.html'] ?? 'application/octet-stream').end(file);
    } catch {
      response.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  const running = list.some(({ shade }) => shade) ? await served('detached-house') : null;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const { name, building = 'terraced-house', shade, bare, prepared, view, width, height, scale = 1.6, quality = 80 } of list)
      for (const theme of ['light', 'dark']) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
        const sun = shade && page.waitForResponse((response) => response.url().includes('/suns/'), { timeout: 60_000 });
        const [address, id] = shade ? [running.address, 'building'] : [`http://127.0.0.1:${server.address().port}/`, building];
        const what = prepared ? 'src=./prepared.json' : `building=${id}`;
        await page.goto(`${address}?${what}&theme=${theme}&embed#${view}`);
        const viewer = await page.waitForFunction(() => [...document.querySelectorAll('*')].find((e) => e.shadowRoot && e.stats?.frames > 0));
        if (shade) await (await sun).finished();
        await viewer.evaluate((element) => {
          const style = document.createElement('style');
          style.textContent = '.root > :not(.stage), .stage > :not(canvas) { visibility: hidden !important; } :host, .root, .stage { background: none !important; }';
          element.shadowRoot.append(style);
          document.documentElement.style.background = document.body.style.background = 'none';
        });
        await page.waitForTimeout(600);
        const shot = await page.screenshot({ omitBackground: true });
        await save(`${name}-${theme}`, sharp(bare ? await withoutShadow(shot) : shot).trim({ threshold: 4 }), { quality, alphaQuality: quality });
        await page.close();
      }
  } finally {
    await browser.close();
    server.close();
    running?.end();
  }
}

// Paper ----------------------------------------------------------------------------------------------------------------------

/** One page of a PDF as an image, cut to a box in points from the top left. */
async function paper(pdf, page, scale, [x, y, width, height]) {
  const file = join(tmp, 'page');
  execFileSync('pdftoppm', ['-r', String(72 * scale), '-f', String(page), '-l', String(page), '-png', '-singlefile', pdf, file]);
  const box = { left: x, top: y, width, height };
  for (const side in box) box[side] = Math.round(box[side] * scale);
  return sharp(await sharp(`${file}.png`).extract(box).png().toBuffer());
}

// What somebody has filled in, by corner. Two digits of 543,1 are swapped: with all other measurements of the house in
// place, `check` names exactly this value and says it is 93.1 mm off. The page quotes that.
const VALUES = {
  'distance|p-parlour-3|p-parlour-4': 314.4, 'distance|p-parlour-2|p-parlour-3': 434.3,
  'distance|p-parlour-1|p-parlour-2': 318, 'distance|p-parlour-1|p-parlour-4': 424.1,
  'distance|p-parlour-2|p-parlour-4': 522.4, 'distance|p-parlour-1|p-parlour-3': 534.1,
};

/** The measuring sheet of the parlour, before anything was measured, with VALUES typed in. */
async function sheet(language) {
  const house = join(tmp, `sheet-${language}`);
  cpSync(example, house, { recursive: true });
  for (const file of readdirSync(join(house, 'observations'))) if (/^\d/.test(file)) rmSync(join(house, 'observations', file));
  if (language === 'de')
    for (const file of readdirSync(join(house, 'model'), { recursive: true })) { // the sheet prints the first name
      const path = join(house, 'model', file);
      if (statSync(path).isFile()) writeFileSync(path, readFileSync(path, 'utf8').replace(/name: "[^"]*"(,?\s+names: \{de: ("[^"]*"))/g, 'name: $2$1'));
    }
  run(house, 'derive');
  const pdf = join(tmp, `sheet-${language}.pdf`);
  run(house, 'plan', '--lang', language, '--rooms', 'r-parlour', '--date', '2026-01-10', '-o', pdf);

  const scale = 3.6, box = [20, 28, 545, 194];
  const raw = readFileSync(pdf, 'latin1');
  const texts = [];
  for (const [key, value] of Object.entries(VALUES)) {
    const field = raw.split(/endobj/).find((object) => object.includes(`/T (${key})`));
    const [left, bottom] = /\/Rect \[([^\]]*)\]/.exec(field)[1].split(' ').map(Number);
    const text = value.toLocaleString(language === 'de' ? 'de' : 'en', { useGrouping: false });
    texts.push(`<text x="${(left + 8 - box[0]) * scale}" y="${(841.89 - bottom - 8 - box[1]) * scale}">${text}</text>`);
  }
  const ink = `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2] * scale}" height="${box[3] * scale}" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="${12 * scale}" fill="#1d3a8a">${texts.join('')}</svg>`;
  const whole = await (await paper(pdf, 2, scale, box)).composite([{ input: Buffer.from(ink) }]).png().toBuffer();
  await save(`sheet-${language}`, sharp(whole).resize({ width: 1417 }));

  // for phones: title, sketch and the six fields in pairs below each other, as x, y, width and height in points
  const width = 200, parts = [[20, 28, width, 20], [44, 54, 124, 150], [177.6, 61, 188, 40], [365.6, 61, 188, 40], [177.6, 101, 188, 40]];
  let top = 0;
  const pieces = [];
  for (const [x, y, w, h] of parts) {
    const piece = { left: Math.round((x - box[0]) * scale), top: Math.round((y - box[1]) * scale), width: Math.round(w * scale), height: Math.round(h * scale) };
    pieces.push({ input: await sharp(whole).extract(piece).toBuffer(), left: Math.round((width - w) * scale / 2), top });
    top += piece.height;
  }
  await save(`sheet-narrow-${language}`, sharp({ create: { width: Math.round(width * scale), height: top, channels: 3, background: '#fff' } }).composite(pieces));
}

async function drawings(language) {
  const target = join(tmp, `drawings-${language}`);
  run(tmp, 'draw', '--lang', language, '--type', 'plan', '--out', target, example);
  const cut = async (file, box, width) =>
    sharp(await (await paper(join(target, file), 1, 3, box)).trim({ threshold: 20 }).toBuffer()).resize({ width }).grayscale().extend({ top: 24, bottom: 24, left: 24, right: 24, background: '#fff' });
  await save(`plan-${language}`, await cut('plan-ground.pdf', [150, 38, 520, 808], 860), { quality: 60 });
}

// Texts of the boards are free text in one language, the example has them in English.
const GERMAN = { 'KNX lights': 'KNX-Licht', 'Heat pump': 'Wärmepumpe', 'Sub-board upper floor': 'Unterverteiler oben', 'Sub-board garden shed': 'Unterverteiler Gartenhaus' };

/** The sheet for the door of the main distribution board, the whole A4 page. */
async function board(language) {
  const house = join(tmp, `board-${language}`);
  cpSync(detached, house, { recursive: true });
  if (language === 'de') {
    const file = join(house, 'model/boards.yaml');
    let text = readFileSync(file, 'utf8');
    for (const [from, to] of Object.entries(GERMAN)) {
      if (!text.includes(`"${from}"`)) throw new Error(`boards.yaml no longer says ${from}`);
      text = text.replaceAll(`"${from}"`, `"${to}"`);
    }
    writeFileSync(file, text);
  }
  const pdf = join(tmp, `board-${language}.pdf`);
  run(house, 'board', 'print', '--lang', language, '--board', 'n-board', '--output', pdf);
  await save(`board-${language}`, (await paper(pdf, 1, 3, [0, 0, 595, 841])).resize({ width: 1080 }), { quality: 45 });
}

// For links in messengers: the cut house beside the plan of its ground floor -------------------------------------------------

async function card() {
  const target = join(tmp, 'card');
  run(tmp, 'draw', '--lang', 'en', '--type', 'plan', '--out', target, firstHouse());
  const plan = await sharp(await (await paper(join(target, 'plan-ground.pdf'), 1, 3, [70, 78, 800, 682])).trim({ threshold: 20 }).toBuffer()).resize({ width: 540 }).toBuffer();
  const house = await sharp(join(out, 'house-light.webp')).resize({ width: 560 }).toBuffer();
  const [left, right] = await Promise.all([house, plan].map((image) => sharp(image).metadata()));
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#fff' } })
    .composite([{ input: house, left: 30, top: Math.round((630 - left.height) / 2) }, { input: plan, left: 1200 - right.width - 30, top: Math.round((630 - right.height) / 2) }])
    .jpeg({ quality: 80, mozjpeg: true }).toFile(join(out, 'card.jpg'));
}

/** An .ico file is a small header around PNG pictures. */
async function favicon() {
  const png = await sharp(resolve('src/logo.svg'), { density: 384 }).resize(48, 48).png().toBuffer();
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // an icon
  header.writeUInt16LE(1, 4); // one picture
  header.set([48, 48], 6);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  writeFileSync(resolve('src/favicon.ico'), Buffer.concat([header, png]));
}

try {
  await favicon();
  await views();
  for (const language of ['de', 'en']) {
    if (wanted('sheet')) await sheet(language);
    if (wanted('drawings')) await drawings(language);
    if (wanted('board')) await board(language);
  }
  if (wanted('card')) await card();
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
