import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build, settings } from './build.mjs';

const address = 'https://example.org';
const links = Object.fromEntries(['source', 'releases', 'documentation', 'why', 'hosting', 'image', 'imprint'].map((name) => [name, `${address}/${name}`]));
const made = (config = {}) => {
  const dist = mkdtempSync(join(tmpdir(), 'site-'));
  build(dist, { address, ...links, ...config });
  return { dist, read: (name) => readFileSync(join(dist, name), 'utf8') };
};
const PAGES = ['index.html', 'en/index.html'];
const FEATURES = ['funktionen.html', 'en/features.html'];
const PICTURES = ['bilder.html', 'en/pictures.html'];
const LEGAL = ['datenschutz.html', 'en/privacy.html', 'nutzungsbedingungen.html', 'en/terms.html'];
const addresses = (name) => [...name.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
const refs = (html) => [...html.matchAll(/(?:href|src|srcset)="([^"]*)"/g)].map((m) => m[1]);

test('both languages have the same texts, and the page uses all of them', () => {
  const [de, en] = ['de', 'en'].map((l) => JSON.parse(readFileSync(new URL(`src/${l}.json`, import.meta.url), 'utf8')));
  assert.deepEqual(Object.keys(de), Object.keys(en));
  const shape = ({ features }) => features.map(({ id, items }) => [id, ...items.map(({ limit, link }) => [Boolean(limit), link?.[0]])]);
  assert.deepEqual(shape(de), shape(en)); // the same entries, with a limit and a link at the same ones
  const shown = ({ pictures }) => pictures.map(({ id, limit, items }) => [id, Boolean(limit), ...items.map(({ name, limit }) => [name, Boolean(limit)])]);
  assert.deepEqual(shown(de), shown(en));
  const source = readFileSync(new URL('src/page.mjs', import.meta.url), 'utf8');
  for (const key of Object.keys(de).filter((k) => !/^(step_\d(_text)?|(privacy|terms)_(title|description))$/.test(k))) assert.match(source, new RegExp(`t\\.${key}\\b`), key);
});

test('every link leads somewhere', () => {
  const { dist, read } = made();
  const app = ['/sign-in', '/examples']; // answered by the app on the same host
  const pages = ['/', '/en/', '/funktionen', '/en/features', '/bilder', '/en/pictures', '/datenschutz', '/en/privacy', '/nutzungsbedingungen', '/en/terms'];
  const own = [...pages, ...pages.map((path) => address + path), '/nutzungsbedingungen#planning', '/en/terms#planning', 'mailto:kontakt@layer87.de', 'https://www.datenschutz.rlp.de', 'https://www.apache.org/licenses/LICENSE-2.0', ...Object.values(links)];
  for (const name of [...PAGES, ...FEATURES, ...PICTURES, ...LEGAL, '404.html'])
    for (const ref of refs(read(name))) {
      if (ref.startsWith('/site/')) assert.ok(statSync(join(dist, ref)).size > 0, ref);
      else if (ref.startsWith('#')) assert.ok(addresses(read(name)).includes(ref.slice(1)), `${name}: ${ref}`);
      else assert.ok([...app, ...own].includes(ref), `${name}: ${ref}`);
    }
});

test('links from the configuration appear where people look for them', () => {
  const { read } = made({ source: 'https://example.org/code?a=1&b=2' });
  const count = (name) => Object.fromEntries(Object.entries(Object.groupBy(refs(read(name)), (r) => r)).map(([ref, all]) => [ref, all.length]));
  for (const name of [...PAGES, ...FEATURES]) {
    const found = count(name), start = PAGES.includes(name);
    assert.equal(found['https://example.org/code?a=1&amp;b=2'], 2, name); // bar and page
    assert.equal(found['https://example.org/documentation'], 2, name); // bar and end of the page, because phones have no room for it in the bar
    for (const one of ['releases', 'hosting', 'imprint']) assert.equal(found[`https://example.org/${one}`], 1, `${name}: ${one}`);
    assert.equal(found['https://example.org/why'], start ? undefined : 1, name);
  }
  assert.ok(PAGES.every((name) => count(name)[name.startsWith('en/') ? '/en/features' : '/funktionen'] >= 2)); // bar and below the blocks
  const text = read('llms.txt');
  for (const link of ['code?a=1&b=2', 'documentation', 'releases', 'why', 'hosting', 'image', 'mcp', 'examples']) assert.ok(text.includes(`](https://example.org/${link})`), link);
});

test('a link that would be dead stops the build', () => {
  assert.throws(() => settings({ address, ...links, source: 'example.org/code' }), /source must start/);
  assert.throws(() => settings({ address, ...links, source: 'javascript:alert(1)' }), /source must start/);
  assert.throws(() => settings({ address, ...links, imprint: '' }), /imprint must start/);
  assert.throws(() => settings({ ...links, address: 'https://example.org/' }), /address must be/);
  assert.throws(() => settings({ address, ...links, sources: 'https://example.org' }), /unknown value sources/);
});

test('nothing the strict policy forbids, nothing from another host', () => {
  const { read } = made();
  for (const name of [...PAGES, ...FEATURES, ...PICTURES, ...LEGAL, '404.html']) {
    const [before, data, ...more] = read(name).split(/<script type="application\/ld\+json">([^<]*)<\/script>/); // data, no script
    assert.deepEqual([Boolean(data), more.length], [...PAGES, ...PICTURES].includes(name) ? [true, 1] : [false, 0], name);
    assert.doesNotMatch(before + more.join(''), /<script|<style|<iframe|\sstyle=|\son[a-z]+=/);
    assert.doesNotMatch(read(name), /(?:src|srcset)="(?!\/site\/)/);
  }
  assert.doesNotMatch(readFileSync(new URL('src/site.css', import.meta.url), 'utf8'), /url\(|@import|@font-face/);
});

test('a visitor loads less than 300 kB on any page, and on the page of the pictures before scrolling', () => {
  const { dist, read } = made();
  const size = (path) => statSync(join(dist, path)).size;
  // Of each picture a browser takes one file: here the largest, whatever the theme and the width.
  const load = (name, wanted = () => true) => {
    const body = read(name).split('<body>')[1];
    const pictures = body.replace(/<img[^>]*logo[^>]*>/, '').match(/<picture>[^]*?<\/picture>|<img[^>]*>/g) ?? [];
    return pictures.filter(wanted).reduce((all, one) => all + Math.max(...refs(one).map(size)), 0) + [...read(name).matchAll(/rel="(?:icon|stylesheet)" href="([^"]+)"/g)].reduce((all, [, path]) => all + size(path), 0) + Buffer.byteLength(read(name));
  };
  for (const name of [...PAGES, ...FEATURES, ...LEGAL]) assert.ok(load(name) < 300_000, `${name}: ${load(name)}`);
  for (const name of PICTURES) {
    const first = load(name, (one) => !one.includes('loading="lazy"')), all = load(name);
    assert.ok(first < 120_000, `${name}: ${first} at once`);
    assert.ok(all < 700_000, `${name}: ${all} in all`);
  }
});

test('every picture of the page has its size, a text of its own and one sentence', () => {
  const { read } = made();
  for (const name of PICTURES) {
    const html = read(name), images = html.split('<main')[1].match(/<img[^>]*>/g);
    assert.equal(images.length, html.match(/<figcaption>/g).length);
    for (const one of [...images, ...html.match(/<source[^>]*-narrow[^>]*>/g)]) assert.match(one, / width="\d+" height="\d+"/);
    assert.equal(images.filter((one) => !one.includes('loading="lazy"')).length, 1);
    assert.equal(new Set(images.map((one) => / alt="([^"]+)"/.exec(one)[1])).size, images.length);
    const data = JSON.parse(/ld\+json">([^<]*)</.exec(html)[1]);
    assert.equal(data['@type'], 'ImageGallery');
    assert.equal(data.image.length, images.length);
    for (const { contentUrl } of data.image) assert.ok(html.includes(`src="${contentUrl.replace(address, '')}"`), contentUrl);
  }
});

test('every picture is used', () => {
  const { dist, read } = made();
  const pages = [...PAGES, ...FEATURES, ...PICTURES, '404.html'].map(read).join('');
  for (const file of readdirSync(join(dist, 'site'))) assert.ok(pages.includes(`/site/${file}`), file);
});

test('search engines find a title, a description, one heading and both languages on every page', () => {
  const { read } = made();
  const heads = [...PAGES, ...FEATURES, ...PICTURES, ...LEGAL].map((name) => {
    const html = read(name), one = (pattern) => { const all = [...html.matchAll(pattern)]; assert.equal(all.length, 1, `${name}: ${pattern}`); return all[0][1]; };
    const title = one(/<title>([^<]+)<\/title>/g), description = one(/<meta name="description" content="([^"]+)"/g);
    assert.ok(title.length <= 60, `${name}: title of ${title.length}`);
    assert.ok(description.length <= 160, `${name}: description of ${description.length}`);
    one(/<h1>([^<]+)<\/h1>/g);
    const levels = [...html.matchAll(/<h(\d)/g)].map((m) => Number(m[1]));
    levels.forEach((level, i) => assert.ok(level <= (levels[i - 1] ?? 0) + 1, `${name}: h${level} after h${levels[i - 1]}`));
    for (const image of html.match(/<img[^>]*>/g)) assert.match(image, / alt="[^"]+"|logo/, name);
    const languages = Object.fromEntries([...html.matchAll(/hreflang="(de|en|x-default)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));
    return { title, description, address: one(/<link rel="canonical" href="([^"]+)"/g), languages };
  });
  for (const key of ['title', 'description', 'address']) assert.equal(new Set(heads.map((head) => head[key])).size, heads.length, key);
  for (let i = 0; i < heads.length; i += 2) {
    assert.deepEqual(heads[i].languages, heads[i + 1].languages);
    assert.deepEqual(heads[i].languages, { de: heads[i].address, en: heads[i + 1].address, 'x-default': heads[i + 1].address });
  }
});

test('what the site says to programs is true to its texts', () => {
  const { read } = made({ source: 'https://example.org/code?a=1&b=2' });
  for (const name of PAGES) {
    const data = JSON.parse(/ld\+json">([^<]*)</.exec(read(name))[1]);
    assert.equal(data['@type'], 'SoftwareApplication');
    assert.equal(data.sameAs, 'https://example.org/code?a=1&b=2');
    assert.equal(data.isAccessibleForFree, true);
    for (const invented of ['aggregateRating', 'review', 'offers']) assert.ok(!(invented in data), invented);
  }
  const { features } = JSON.parse(readFileSync(new URL('src/en.json', import.meta.url), 'utf8')), text = read('llms.txt');
  assert.match(text, /^# Nosquare\n\n> .+\n/);
  for (const { id, items } of features) {
    assert.ok(text.includes(`(https://example.org/en/features#${id})`), id);
    assert.ok(addresses(read('en/features.html')).includes(id), id);
    for (const { limit } of items) if (limit) assert.ok(text.includes(limit), limit);
  }
});

test('privacy notice and terms: linked from every page, and complete in both languages', () => {
  const { read } = made();
  for (const name of [...PAGES, ...FEATURES, ...PICTURES, ...LEGAL]) {
    const foot = read(name).split('<footer')[1];
    for (const path of name.startsWith('en/') ? ['/en/privacy', '/en/terms'] : ['/datenschutz', '/nutzungsbedingungen']) assert.ok(foot.includes(`href="${path}"`), `${name}: ${path}`);
    assert.ok(foot.includes('https://example.org/imprint'), name);
  }
  for (const [de, en] of [['datenschutz.html', 'en/privacy.html'], ['nutzungsbedingungen.html', 'en/terms.html']]) {
    assert.deepEqual(addresses(read(de)), addresses(read(en)));
    const items = (name) => read(name).match(/<li>/g)?.length;
    assert.equal(items(de), items(en));
    assert.ok(read(en).includes(`Only the <a href="/${de.replace('.html', '')}" hreflang="de">German version</a> is binding`));
  }
  const text = read('datenschutz.html').split('<div class="text">')[1];
  assert.deepEqual([...read('datenschutz.html').split('</ol>')[0].matchAll(/href="#([a-z]+)"/g)].map((m) => m[1]).filter((id) => id !== 'main'),
    [...text.matchAll(/<h2 id="([a-z]+)"/g)].map((m) => m[1]));
});

test('robots may read the pages and the examples, and the map lists pages that exist', () => {
  const { read } = made();
  assert.equal(read('robots.txt'), 'User-agent: *\nAllow: /$\nAllow: /en/\nAllow: /funktionen$\nAllow: /bilder$\nAllow: /datenschutz$\nAllow: /nutzungsbedingungen$\nAllow: /examples\nAllow: /site/\nAllow: /llms.txt$\nDisallow: /\n\nSitemap: https://example.org/sitemap.xml\n');
  assert.deepEqual([...read('sitemap.xml').matchAll(/<loc>([^<]*)/g)].map((m) => m[1]), ['/', '/en/', '/funktionen', '/en/features', '/bilder', '/en/pictures', '/datenschutz', '/en/privacy', '/nutzungsbedingungen', '/en/terms', '/examples'].map((path) => address + path));
  assert.ok(read('sitemap.xml').includes('<loc>https://example.org/funktionen</loc><xhtml:link rel="alternate" hreflang="de" href="https://example.org/funktionen"/><xhtml:link rel="alternate" hreflang="en" href="https://example.org/en/features"/>'));
});
