// Writes the site to dist/. Needs nothing but Node.js.
//
//   dist/index.html, dist/en/index.html    the start page in German and English
//   dist/funktionen.html, dist/en/features.html          what it can do
//   dist/bilder.html, dist/en/pictures.html              what it looks like
//   dist/datenschutz.html, dist/nutzungsbedingungen.html, dist/en/privacy.html, dist/en/terms.html
//   dist/site/                             everything they load; the names contain a hash, so they can be cached for good
//   dist/404.html, robots.txt, sitemap.xml, llms.txt, favicon.ico
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gallery, llms, software } from './src/machines.mjs';
import { FEATURES, HOME, PICTURES, PRIVACY, TERMS, features, legal, missing, page, pictures } from './src/page.mjs';

const src = fileURLToPath(new URL('src/', import.meta.url));
const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Escapes a text, or every text in a list or an object. */
const safe = (value) => typeof value === 'string' ? escape(value) : Array.isArray(value) ? value.map(safe) : Object.fromEntries(Object.entries(value).map(([key, one]) => [key, safe(one)]));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Checks the links before one of them ends up dead on the page. */
export function settings(raw) {
  const names = ['address', 'source', 'releases', 'documentation', 'why', 'hosting', 'image', 'imprint'];
  for (const name of Object.keys(raw)) if (!names.includes(name)) throw new Error(`config.json: unknown value ${name}`);
  const config = {};
  for (const name of names) {
    const value = (raw[name] ?? '').trim();
    if (!(URL.canParse(value) && new URL(value).protocol === 'https:')) throw new Error(`config.json: ${name} must start with https://`);
    config[name] = escape(value);
  }
  if (new URL(config.address).pathname !== '/' || config.address.endsWith('/')) throw new Error('config.json: address must be like https://example.org');
  return config;
}

/** Width and height of a WebP file, so that the page does not jump while pictures load. */
function dimensions(data) {
  const kind = data.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  throw new Error('a WebP file of an unknown kind');
}

export function build(dist, raw) {
  const config = settings(raw);
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(join(dist, 'site'), { recursive: true });
  mkdirSync(join(dist, 'en'));

  const files = new Map([['site.css', 'site.css'], ['logo.svg', 'logo.svg'], ...readdirSync(join(src, 'pictures')).map((name) => [name, join('pictures', name)])]
    .map(([name, path]) => {
      const data = readFileSync(join(src, path));
      const { name: stem, ext } = parse(name);
      return [name, { data, path: `/site/${stem}.${createHash('sha256').update(data).digest('hex').slice(0, 12)}${ext}` }];
    }));
  const file = (name) => files.get(name) ?? (() => { throw new Error(`there is no ${name}`); })();
  for (const { data, path } of files.values()) writeFileSync(join(dist, path), data);

  const asset = (name) => file(name).path;
  const size = (name) => { const [width, height] = dimensions(file(name).data); return `width="${width}" height="${height}"`; };
  for (const language of ['de', 'en']) {
    const texts = json(join(src, `${language}.json`));
    const t = new Proxy(texts, { get: (all, key) => { if (!all[key]) throw new Error(`${language}.json: no text for ${String(key)}`); return safe(all[key]); } });
    writeFileSync(join(dist, HOME[language], 'index.html'), page({ language, t, config, asset, size, data: software({ language, texts, config: raw, image: asset('card.jpg') }) }));
    writeFileSync(join(dist, `${FEATURES[language]}.html`), features({ language, t, config, asset, size }));
    const shown = (name) => asset([`show-${name}-light.webp`, `show-${name}-${language}-light.webp`, `show-${name}-${language}.webp`, `${name}-light.webp`].find((one) => files.has(one)));
    writeFileSync(join(dist, `${PICTURES[language]}.html`), pictures({ language, t, config, asset, size, data: gallery({ language, texts, config: raw, image: shown }) }));
    if (language === 'en') writeFileSync(join(dist, 'llms.txt'), llms({ texts, config: raw }));
    for (const [kind, paths] of Object.entries({ privacy: PRIVACY, terms: TERMS })) {
      const text = readFileSync(join(src, 'legal', `${kind}.${language}.html`), 'utf8');
      writeFileSync(join(dist, `${paths[language]}.html`), legal({ language, t, config, asset, kind, text }));
    }
  }
  writeFileSync(join(dist, '404.html'), missing({ asset }));
  copyFileSync(join(src, 'favicon.ico'), join(dist, 'favicon.ico'));
  // the app on the same host has pages that are nobody else's business; /site/ is what the page needs to be drawn
  const allowed = ['/$', '/en/', `${FEATURES.de}$`, `${PICTURES.de}$`, `${PRIVACY.de}$`, `${TERMS.de}$`, '/examples', '/site/', '/llms.txt$'];
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\n${allowed.map((path) => `Allow: ${path}\n`).join('')}Disallow: /\n\nSitemap: ${raw.address}/sitemap.xml\n`);
  const alternates = (paths) => Object.entries({ ...paths, 'x-default': paths.en }).map(([language, path]) => `<xhtml:link rel="alternate" hreflang="${language}" href="${config.address}${path}"/>`).join('');
  const entries = [...[HOME, FEATURES, PICTURES, PRIVACY, TERMS].flatMap((paths) => [paths.de, paths.en].map((path) => [path, alternates(paths)])), ['/examples', '']];
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map(([path, others]) => `  <url><loc>${config.address}${path}</loc>${others}</url>`).join('\n')}
</urlset>
`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  build(fileURLToPath(new URL('dist', import.meta.url)), json(fileURLToPath(new URL('config.json', import.meta.url))));
}
