// The start page, the legal pages and the 404 page as functions of texts and links. Everything inserted with ${} is
// written in this repository; build.mjs escapes the texts and the links before they get here.

/** Where each page is, by language. */
export const HOME = { de: '/', en: '/en/' };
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

const link = (href, text, attributes = '') => `<a href="${href}"${attributes}>${text}</a>`;

/** What all pages have around their content. paths: this page in both languages. */
function frame({ language, t, config, asset, paths, title, description }, content) {
  const other = language === 'de' ? 'en' : 'de';
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title} · Nosquare</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${config.address}${paths[language]}">
<link rel="alternate" hreflang="de" href="${config.address}${paths.de}">
<link rel="alternate" hreflang="en" href="${config.address}${paths.en}">
<link rel="alternate" hreflang="x-default" href="${config.address}${paths.en}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Nosquare">
<meta property="og:locale" content="${language === 'de' ? 'de_DE' : 'en_GB'}">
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
</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="bar">
  <a class="brand" href="${HOME[language]}"><img src="${asset('logo.svg')}" alt="" width="24" height="24">Nosquare</a>
  <nav aria-label="${t.nav}">
    <a href="/examples">${t.examples}</a>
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

export function page({ language, t, config, asset, size }) {
  const paper = (name, alt) => `<img src="${asset(`${name}-${language}.webp`)}" ${size(`${name}-${language}.webp`)} alt="${alt}" loading="lazy">`;
  const lazy = ' loading="lazy"';
  return frame({ language, t, config, asset, paths: HOME, title: t.title, description: t.description }, `<main id="main">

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

<section class="why" aria-labelledby="found">
  <h2 id="found">${t.found}</h2>
  <p>${t.found_text}</p>
</section>

<section aria-labelledby="does">
  <h2 id="does">${t.does}</h2>

  <div class="row two">
    <div class="words"><h3>${t.room}</h3><p>${t.room_text}</p><p>${t.room_store}</p><p>${t.room_limit}</p></div>
    <figure class="talk">
      <dl>
        ${[['you', 1], ['it', 2], ['you', 3], ['it', 4]].map(([who, n]) => `<div class="${who}"><dt>${t[`ai_${who}`]}</dt><dd>${t[`ai_${n}`]}${n === 2 ? paper('room', t.room_alt) : ''}</dd></div>`).join('\n        ')}
      </dl>
      <figcaption>${t.ai_caption}</figcaption>
    </figure>
    <div class="words"><h3>${t.ai}</h3><p>${t.ai_text}</p><p>${t.ai_rules} ${link(config.why, t.ai_why)}</p></div>
  </div>

  <div class="row sheet">
    <figure class="paper"><picture><source srcset="${asset(`sheet-narrow-${language}.webp`)}" ${size(`sheet-narrow-${language}.webp`)} media="(max-width: 620px)">${paper('sheet', t.sheet_alt)}</picture><figcaption>${t.sheet_caption}</figcaption></figure>
    <div class="pair">
      <div><h3>${t.measure}</h3><p>${t.measure_text}</p>
        <h3 class="next">${t.plans}</h3><p>${t.plans_text}</p>
        <p>${t.plans_open}</p>
        <p>${t.plans_private}</p></div>
      <div><h3>${t.check}</h3><p>${t.check_text}</p><p class="found">${t.check_quote}</p><p>${t.check_after}</p></div>
    </div>
  </div>

  <div class="row grounds">
    <div class="words"><h3>${t.view}</h3><p>${t.view_text}</p><p>${t.view_more}</p></div>
    <figure class="campus">${model(asset, size, 'campus', t.campus_alt, lazy)}<figcaption>${t.campus_caption}</figcaption></figure>
  </div>

  <div class="row outside">
    <div class="words"><h3>${t.board}</h3><p>${t.board_text}</p><p>${t.board_print}</p><p>${t.board_limit}</p></div>
    <figure class="paper">${paper('board', t.board_alt)}<figcaption>${t.board_caption}</figcaption></figure>
    <div><h3>${t.garden}</h3><p>${t.garden_text}</p>
      <p>${t.garden_slope}</p>
      <p>${t.garden_dig}</p>
      <figure class="scene">${model(asset, size, 'garden', t.garden_alt, lazy)}<figcaption>${t.garden_caption}</figcaption></figure></div>
  </div>

  <div class="row drawings">
    <figure class="paper plan">${paper('plan', t.plan_alt)}<figcaption>${t.plan_caption}</figcaption></figure>
    <div class="words"><h3>${t.draw}</h3><p>${t.draw_text}</p><p>${t.draw_shutters}</p></div>
    <div class="planning"><h3>${t.planning}</h3><p>${t.planning_text}</p><p>${t.planning_near}</p>
      <p class="hint">${t.planning_hint}</p>
      <figure class="scene">${planning(asset, size, language, t.planning_alt)}<figcaption>${t.planning_caption}</figcaption></figure>
      <p>${t.planning_radio}</p>
      <p>${t.planning_limit} ${link(`${TERMS[language]}#planning`, t.planning_terms)}</p></div>
  </div>

  <div class="row solar">
    <div class="words"><h3>${t.solar}</h3><p>${t.solar_roof}</p><p>${t.solar_text}</p></div>
    <div class="roof"><figure>${phone(asset, size, 'roof', model(asset, size, 'roof', t.solar_roof_alt, lazy))}<figcaption>${t.solar_roof_caption}</figcaption></figure>
      <p>${t.solar_shade}</p><p>${t.solar_limit}</p></div>
    <figure class="scene">${model(asset, size, `solar-${language}`, t.solar_alt, lazy)}<figcaption>${t.solar_caption}</figcaption></figure>
  </div>

  <div class="row pair">
    <div><h3>${t.heat}</h3><p>${t.heat_text}</p></div>
    <div><p>${t.heat_limit}</p></div>
  </div>
</section>

<section aria-labelledby="steps">
  <h2 id="steps">${t.steps}</h2>
  <ol class="steps">
    ${[1, 2, 3].map((n) => `<li><h3>${t[`step_${n}`]}</h3><p>${t[`step_${n}_text`]}${n === 1 ? ` ${link(config.releases, t.open_releases)}` : ''}</p></li>`).join('\n    ')}
  </ol>
</section>

<div class="last">
<section aria-labelledby="status">
  <h2 id="status">${t.status}</h2>
  <p>${t.status_test} <a href="/sign-in">${t.start}</a></p>
  <p>${t.status_drawings}</p>
  <p>${t.status_accuracy}</p>
  <p>${t.status_missing}</p>
</section>

<section aria-labelledby="open">
  <h2 id="open">${t.open}</h2>
  <p>${t.open_yes} ${link(config.source, t.open_source)}</p>
  <h3>${t.open_own}</h3>
  <p>${t.open_own_text} ${link(config.releases, t.open_releases)}</p>
  <p>${t.open_own_live}</p>
  <h3>${t.open_server}</h3>
  <p>${t.open_server_text} <a href="${config.image}"><code>${config.image.replace('https://', '')}</code></a>. ${link(config.hosting, t.open_hosting)}</p>
  <p>${link(config.documentation, t.open_documentation)}</p>
</section>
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
