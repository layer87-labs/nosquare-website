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
const LEGAL = ['datenschutz.html', 'en/privacy.html', 'nutzungsbedingungen.html', 'en/terms.html'];
const addresses = (name) => [...name.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
const refs = (html) => [...html.matchAll(/(?:href|src|srcset)="([^"]*)"/g)].map((m) => m[1]);

test('both languages have the same texts, and the page uses all of them', () => {
  const [de, en] = ['de', 'en'].map((l) => JSON.parse(readFileSync(new URL(`src/${l}.json`, import.meta.url), 'utf8')));
  assert.deepEqual(Object.keys(de), Object.keys(en));
  const source = readFileSync(new URL('src/page.mjs', import.meta.url), 'utf8');
  for (const key of Object.keys(de).filter((k) => !/^(ai_(\d|you|it)|step_\d(_text)?|(privacy|terms)_(title|description))$/.test(k))) assert.match(source, new RegExp(`t\\.${key}\\b`), key);
});

test('every link leads somewhere', () => {
  const { dist, read } = made();
  const app = ['/sign-in', '/examples']; // answered by the app on the same host
  const pages = ['/', '/en/', '/datenschutz', '/en/privacy', '/nutzungsbedingungen', '/en/terms'];
  const own = [...pages, ...pages.map((path) => address + path), '/nutzungsbedingungen#planning', '/en/terms#planning', 'mailto:kontakt@layer87.de', 'https://www.datenschutz.rlp.de', 'https://www.apache.org/licenses/LICENSE-2.0', ...Object.values(links)];
  for (const name of [...PAGES, ...LEGAL, '404.html'])
    for (const ref of refs(read(name))) {
      if (ref.startsWith('/site/')) assert.ok(statSync(join(dist, ref)).size > 0, ref);
      else if (ref.startsWith('#')) assert.ok(addresses(read(name)).includes(ref.slice(1)), `${name}: ${ref}`);
      else assert.ok([...app, ...own].includes(ref), `${name}: ${ref}`);
    }
});

test('links from the configuration appear where people look for them', () => {
  const { read } = made({ source: 'https://example.org/code?a=1&b=2' });
  for (const name of PAGES) {
    const count = Object.fromEntries(Object.entries(Object.groupBy(refs(read(name)), (r) => r)).map(([ref, all]) => [ref, all.length]));
    assert.equal(count['https://example.org/code?a=1&amp;b=2'], 2); // bar and section
    assert.equal(count['https://example.org/documentation'], 2);
    assert.equal(count['https://example.org/releases'], 2); // first step and section
    for (const one of ['why', 'hosting', 'image', 'imprint']) assert.equal(count[`https://example.org/${one}`], 1, one);
    assert.match(read(name), /<code>example\.org\/image<\/code>/);
  }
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
  for (const name of [...PAGES, ...LEGAL, '404.html']) {
    assert.doesNotMatch(read(name), /<script|<style|<iframe|\sstyle=|\son[a-z]+=/);
    assert.doesNotMatch(read(name), /(?:src|srcset)="(?!\/site\/)/);
  }
  assert.doesNotMatch(readFileSync(new URL('src/site.css', import.meta.url), 'utf8'), /url\(|@import|@font-face/);
});

test('a visitor loads less than 500 kB', () => {
  const { dist } = made();
  const size = (pattern) => readdirSync(join(dist, 'site')).filter((f) => pattern.test(f)).reduce((sum, f) => sum + statSync(join(dist, 'site', f)).size, 0);
  for (const language of ['de', 'en'])
    for (const theme of ['light', 'dark']) assert.ok(size(new RegExp(`^(logo|site|\\w+-${theme}|[\\w-]+-${language})\\.`)) < 480_000);
});

test('privacy notice and terms: linked from every page, and complete in both languages', () => {
  const { read } = made();
  for (const name of [...PAGES, ...LEGAL]) {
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
  assert.equal(read('robots.txt'), 'User-agent: *\nAllow: /$\nAllow: /en/\nAllow: /datenschutz$\nAllow: /nutzungsbedingungen$\nAllow: /examples\nAllow: /site/\nDisallow: /\n\nSitemap: https://example.org/sitemap.xml\n');
  assert.deepEqual([...read('sitemap.xml').matchAll(/<loc>([^<]*)/g)].map((m) => m[1]), ['/', '/en/', '/datenschutz', '/en/privacy', '/nutzungsbedingungen', '/en/terms', '/examples'].map((path) => address + path));
});
