// The start page, the pages of the features and of the pictures, the legal pages and the 404 page as functions of texts and links. Everything inserted with ${} is
// written in this repository; build.mjs escapes the texts and the links before they get here.

/** Where each page is, by language. */
export const HOME = { de: '/', en: '/en/' };
export const FEATURES = { de: '/funktionen', en: '/en/features' };
export const PICTURES = { de: '/bilder', en: '/en/pictures' };
export const PRIVACY = { de: '/datenschutz', en: '/en/privacy' };
export const TERMS = { de: '/nutzungsbedingungen', en: '/en/terms' };
const LICENCE = 'https://www.apache.org/licenses/LICENSE-2.0';

/** A 3D picture exists for light and dark; paper stays white. */
const model = (asset, size, name, alt, extra = '') => `<picture>
      <source srcset="${asset(`${name}-dark.webp`)}" media="(prefers-color-scheme: dark)">
      <img src="${asset(`${name}-light.webp`)}" ${size(`${name}-light.webp`)} alt="${alt}"${extra}>
    </picture>`;

/** The same picture with a part of its own for phones. */
const phone = (asset, size, name, picture) => picture.replace('<picture>', `<picture>${[['dark', ' and (prefers-color-scheme: dark)'], ['light', '']].map(([theme, dark]) => `
      <source srcset="${asset(`${name}-narrow-${theme}.webp`)}" ${size(`${name}-narrow-${theme}.webp`)} media="(max-width: 620px)${dark}">`).join('')}`);

/** The plan of the planning page has words in it and a part of its own for phones, where the whole floor would be too small. */
const planning = (asset, size, language, alt) => {
  const source = (part, theme, media) => `<source srcset="${asset(`planning${part}-${language}-${theme}.webp`)}" ${size(`planning${part}-${language}-${theme}.webp`)} media="${media}">`;
  const phone = '(max-width: 620px)', dark = '(prefers-color-scheme: dark)';
  return `<picture>${source('-narrow', 'dark', `${phone} and ${dark}`)}${source('-narrow', 'light', phone)}${source('', 'dark', dark)}<img src="${asset(`planning-${language}-light.webp`)}" ${size(`planning-${language}-light.webp`)} alt="${alt}" loading="lazy"></picture>`;
};

const lazy = ' loading="lazy"';
const link = (href, text, attributes = '') => `<a href="${href}"${attributes}>${text}</a>`;

/** What all pages have around their content. paths: this page in both languages, data: what it says about itself to search engines. */
function frame({ language, t, config, asset, paths, title, description, data }, content) {
  const other = language === 'de' ? 'en' : 'de';
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title} · Nosquare</title>
<meta name="description" content="${description}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${config.address}${paths[language]}">
<link rel="alternate" hreflang="de" href="${config.address}${paths.de}">
<link rel="alternate" hreflang="en" href="${config.address}${paths.en}">
<link rel="alternate" hreflang="x-default" href="${config.address}${paths.en}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Nosquare">
<meta property="og:locale" content="${language === 'de' ? 'de_DE' : 'en_GB'}">
<meta property="og:locale:alternate" content="${language === 'de' ? 'en_GB' : 'de_DE'}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${config.address}${paths[language]}">
<meta property="og:image" content="${config.address}${asset('card.jpg')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${t.house_alt}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${asset('logo.svg')}">
<link rel="stylesheet" href="${asset('site.css')}">
${data ? `<script type="application/ld+json">${data}</script>\n` : ''}</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="bar">
  <a class="brand" href="${HOME[language]}"><img src="${asset('logo.svg')}" alt="" width="24" height="24"><span>Nosquare</span></a>
  <nav aria-label="${t.nav}">
    <a href="${FEATURES[language]}"${paths === FEATURES ? ' aria-current="page"' : ''}>${t.features_link}</a>
    <a href="${PICTURES[language]}"${paths === PICTURES ? ' aria-current="page"' : ''}>${t.pictures_link}</a>
    <a href="/examples" class="spare">${t.examples}</a>
    ${link(config.documentation, t.documentation, ' class="spare"')}
    ${link(config.source, t.source, ' class="spare"')}
    <a href="${paths[other]}" hreflang="${other}" lang="${other}" aria-label="${t.other}">${other.toUpperCase()}</a>
    <a class="btn" href="/sign-in">${t.sign_in}</a>
  </nav>
</header>
${content}<footer class="foot">
  ${link(PRIVACY[language], t.privacy)}
  ${link(TERMS[language], t.terms)}
  ${link(config.imprint, t.imprint)}
  ${link(LICENCE, t.licence)}
</footer>
</body>
</html>
`;
}

export function page({ language, t, config, asset, size, data }) {
  const paper = (name, alt) => `<img src="${asset(`${name}-${language}.webp`)}" ${size(`${name}-${language}.webp`)} alt="${alt}" loading="lazy">`;
  return frame({ language, t, config, asset, paths: HOME, title: t.title, description: t.description, data }, `<main id="main">

<section class="first">
  <div class="words">
    <h1>${t.headline}</h1>
    <p class="lead">${t.intro}</p>
    <p class="actions"><a class="btn primary" href="/sign-in">${t.start}</a> <a class="btn" href="/examples">${t.look}</a></p>
    <p class="small">${t.start_hint}</p>
  </div>
  <figure>
    ${model(asset, size, 'house', t.house_alt, ' fetchpriority="high"')}
    <figcaption>${t.house_caption}</figcaption>
  </figure>
</section>

<div class="blocks">
<section class="block" aria-labelledby="check">
  <div class="words"><h2 id="check">${t.check}</h2><p>${t.check_text}</p><p class="found">${t.check_quote}</p></div>
  <figure class="paper"><picture><source srcset="${asset(`sheet-narrow-${language}.webp`)}" ${size(`sheet-narrow-${language}.webp`)} media="(max-width: 620px)">${paper('sheet', t.sheet_alt)}</picture><figcaption>${t.sheet_caption}</figcaption></figure>
</section>

<section class="block" aria-labelledby="view">
  <div class="words"><h2 id="view">${t.view}</h2><p>${t.view_text}</p><p>${t.view_began}</p></div>
  <figure class="scene">${model(asset, size, 'garden', t.garden_alt, lazy)}<figcaption>${t.garden_caption}</figcaption></figure>
</section>

<section class="block" aria-labelledby="planning">
  <div class="words"><h2 id="planning">${t.planning}</h2><p>${t.planning_text}</p><p class="hint">${t.planning_hint}</p>
    <p>${t.planning_limit} ${link(`${TERMS[language]}#planning`, t.planning_terms)}</p></div>
  <figure class="scene">${planning(asset, size, language, t.planning_alt)}<figcaption>${t.planning_caption}</figcaption></figure>
</section>

<section class="block" aria-labelledby="ai">
  <div class="words"><h2 id="ai">${t.ai}</h2><p>${t.ai_text}</p><p>${t.ai_rules}</p></div>
  <figure class="talk">
    <dl>
      <div class="you"><dt>${t.ai_you}</dt><dd>${t.ai_1}</dd></div>
      <div class="it"><dt>${t.ai_it}</dt><dd>${t.ai_2}${paper('room', t.room_alt)}</dd></div>
    </dl>
    <figcaption>${t.ai_caption}</figcaption>
  </figure>
</section>

<p class="more">${t.more} ${link(FEATURES[language], t.more_link)} · ${link(PICTURES[language], t.more_pictures)}</p>
</div>

<section aria-labelledby="steps">
  <h2 id="steps">${t.steps}</h2>
  <ol class="steps">
    ${[1, 2, 3].map((n) => `<li><h3>${t[`step_${n}`]}</h3><p>${t[`step_${n}_text`]}</p></li>`).join('\n    ')}
  </ol>
  <p class="actions"><a class="btn primary" href="/sign-in">${t.start}</a></p>
</section>

<div class="last">
<section aria-labelledby="status">
  <h2 id="status">${t.status}</h2>
  <p>${t.status_test}</p>
  <p>${t.status_accuracy}</p>
  <p>${t.status_drawings} ${t.status_missing}</p>
</section>

<section aria-labelledby="open">
  <h2 id="open">${t.open}</h2>
  <p>${t.open_text}</p>
  <ul class="links">
    ${[['releases', t.open_releases], ['hosting', t.open_hosting], ['source', t.open_source], ['documentation', t.open_documentation]].map(([to, text]) => `<li>${link(config[to], text)}</li>`).join('\n    ')}
  </ul>
</section>
</div>

</main>
`);
}

/** The page of the features: groups of short entries. A limit stands right below the entry it belongs to. */
export function features({ language, t, config, asset, size }) {
  const paper = (name, alt, caption) => `<figure class="paper"><img src="${asset(`${name}-${language}.webp`)}" ${size(`${name}-${language}.webp`)} alt="${alt}" loading="lazy"><figcaption>${caption}</figcaption></figure>`;
  const pictures = {
    view: () => `<figure>${model(asset, size, 'campus', t.campus_alt, lazy)}<figcaption>${t.campus_caption}</figcaption></figure>`,
    find: () => paper('board', t.board_alt, t.board_caption),
    energy: () => `<figure>${phone(asset, size, 'roof', model(asset, size, 'roof', t.roof_alt, lazy))}<figcaption>${t.roof_caption}</figcaption></figure>`,
    draw: () => paper('plan', t.plan_alt, t.plan_caption),
  };
  const target = (to) => ({ examples: '/examples', planning: `${TERMS[language]}#planning` })[to] ?? config[to] ?? (() => { throw new Error(`a feature links to ${to}`); })();
  const entry = ({ name, text, limit, link: to }) => `<li><h3>${name}</h3><p>${text}</p>${limit ? `<p class="limit">${limit}</p>` : ''}${to ? `<p>${link(target(to[0]), to[1])}</p>` : ''}</li>`;
  return frame({ language, t, config, asset, paths: FEATURES, title: t.features_title, description: t.features_description }, `<main id="main">

<div class="start">
  <h1>${t.features_headline}</h1>
  <p class="lead">${t.features_intro}</p>
  <nav class="topics" aria-label="${t.features_contents}">
    ${t.features.map(({ id, title }) => link(`#${id}`, title)).join('\n    ')}
  </nav>
</div>
${t.features.map(({ id, title, items }) => `
<section class="group" aria-labelledby="${id}">
  <div class="side"><h2 id="${id}">${title}</h2>${pictures[id]?.() ?? ''}</div>
  <ul class="entries">
    ${items.map(entry).join('\n    ')}
  </ul>
</section>
`).join('')}
<div class="end">
  <p class="actions"><a class="btn primary" href="/sign-in">${t.start}</a> <a class="btn" href="/examples">${t.look}</a></p>
  <p>${link(config.documentation, t.open_documentation)}</p>
</div>

</main>
`);
}

// How the pictures of the page of the pictures are laid out: over the whole width, or one of two beside each other.
const HALVES = ['bath', 'pipes', 'steps', 'terrace', 'plan', 'section', 'walls', 'list'];
const PAPER = ['plan', 'section', 'walls', 'list'];

/** Large pictures in the order of what somebody wants to do, each with one sentence. A limit stands right below it,
 * or below the heading when it is about the whole group. */
export function pictures({ language, t, config, asset, size, data }) {
  // The words in the user interface are in one language, a scene has none. The first picture is in view at once, all others load later.
  const image = (name, alt, extra) => {
    if (PAPER.includes(name)) return `<img src="${asset(`show-${name}-${language}.webp`)}" ${size(`show-${name}-${language}.webp`)} alt="${alt}"${extra}>`;
    if (name === 'campus') return model(asset, size, name, alt, extra);
    if (name === 'roof') return phone(asset, size, name, model(asset, size, name, alt, extra));
    const file = (part, theme) => `show-${name}${part}${name === 'ui' ? `-${language}` : ''}-${theme}.webp`;
    const source = (part, theme, media) => `
      <source srcset="${asset(file(part, theme))}" ${size(file(part, theme))} media="${media}">`;
    const narrow = '(max-width: 620px)', dark = '(prefers-color-scheme: dark)';
    return `<picture>${HALVES.includes(name) ? '' : source('-narrow', 'dark', `${narrow} and ${dark}`) + source('-narrow', 'light', narrow)}${source('', 'dark', dark)}
      <img src="${asset(file('', 'light'))}" ${size(file('', 'light'))} alt="${alt}"${extra}>
    </picture>`;
  };
  const shot = ({ name, text, alt, limit }, first) => `<figure class="shot${HALVES.includes(name) ? ' half' : ''}${PAPER.includes(name) ? ' sheet' : ''}">
    ${image(name, alt, first ? ' fetchpriority="high"' : lazy)}
    <figcaption><p>${text}</p>${limit ? `<p class="limit">${limit}</p>` : ''}</figcaption>
  </figure>`;
  return frame({ language, t, config, asset, paths: PICTURES, title: t.pictures_title, description: t.pictures_description, data }, `<main id="main">

<div class="start">
  <h1>${t.pictures_headline}</h1>
  <p class="lead">${t.pictures_intro}</p>
</div>
${t.pictures.map(({ id, title, limit, items }, group) => `
<section class="shots" aria-labelledby="${id}">
  <h2 id="${id}">${title}</h2>${limit ? `\n  <p class="limit">${limit}</p>` : ''}
  ${items.map((one, i) => shot(one, group + i === 0)).join('\n  ')}
</section>
`).join('')}
<div class="end">
  <p class="actions"><a class="btn primary" href="/sign-in">${t.start}</a> <a class="btn" href="/examples">${t.look}</a></p>
  <p>${link(FEATURES[language], t.more_link)}</p>
</div>

</main>
`);
}

/** The contents are the headings of the text; it is HTML written in this repository. */
export function legal({ language, t, config, asset, kind, text }) {
  const paths = { privacy: PRIVACY, terms: TERMS }[kind];
  const entries = [...text.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)].map(([, id, name]) => `<li><a href="#${id}">${name}</a></li>`);
  const contents = kind === 'privacy' ? `<nav class="contents" aria-labelledby="contents">
  <h2 id="contents">${t.contents}</h2>
  <ol>
    ${entries.join('\n    ')}
  </ol>
</nav>
` : '';
  return frame({ language, t, config, asset, paths, title: t[`${kind}_title`], description: t[`${kind}_description`] }, `<main id="main">
<article class="legal${contents ? '' : ' short'}">
<h1>${t[`${kind}_title`]}</h1>
${contents}<div class="text">
${text}</div>
</article>
</main>
`);
}

export const missing = ({ asset }) => `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex">
<title>404 · Nosquare</title>
<link rel="icon" href="${asset('logo.svg')}">
<link rel="stylesheet" href="${asset('site.css')}">
</head>
<body>
<header class="bar"><a class="brand" href="/"><img src="${asset('logo.svg')}" alt="" width="24" height="24">Nosquare</a></header>
<main class="missing">
  <h1>Hier ist nichts</h1>
  <p><a href="/">Zur Startseite</a></p>
  <p lang="en">There is nothing here. <a href="/en/">Go to the start page</a></p>
</main>
</body>
</html>
`;
