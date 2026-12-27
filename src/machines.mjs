// What the site says to programs: structured data for search engines and llms.txt for language models. Both take their
// words from the texts of the pages, so that they cannot say something else.
import { FEATURES, HOME, PICTURES, TERMS } from './page.mjs';

const LICENCE = 'https://www.apache.org/licenses/LICENSE-2.0';

/** schema.org data of the program. A block of data: no browser runs it. */
export function software({ language, texts, config, image }) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${config.address}/#software`,
    name: 'Nosquare',
    description: texts.description,
    url: `${config.address}${HOME[language]}`,
    image: `${config.address}${image}`,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Web, Linux, macOS, Windows',
    isAccessibleForFree: true,
    license: LICENCE,
    inLanguage: ['de', 'en'],
    featureList: texts.features.map(({ title }) => title),
    downloadUrl: config.releases,
    softwareHelp: { '@type': 'CreativeWork', url: config.documentation },
    sameAs: config.source,
  }).replaceAll('<', '\\u003c');
}

/** schema.org data of the page of the pictures. image: the address of a picture by its name. */
export function gallery({ language, texts, config, image }) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name: texts.pictures_headline,
    description: texts.pictures_description,
    url: `${config.address}${PICTURES[language]}`,
    inLanguage: language,
    about: { '@id': `${config.address}/#software` },
    image: texts.pictures.flatMap(({ items }) => items.map(({ name, text, alt }) => ({ '@type': 'ImageObject', contentUrl: `${config.address}${image(name)}`, caption: text, description: alt }))),
  }).replaceAll('<', '\\u003c');
}

/** A question mark before a colon or a semicolon is one mark too many. */
const plain = (name) => name.replace(/\?$/, '');

/** The format is described at https://llmstxt.org. */
export function llms({ texts, config }) {
  const page = `${config.address}${FEATURES.en}`;
  const limits = texts.features.flatMap(({ items }) => items.filter(({ limit }) => limit).map(({ name, limit }) => `- ${plain(name)}: ${limit}`));
  return `# Nosquare

> ${texts.description}

${texts.status_test} The web app, the program and the drawings are in German and English.

## Start

- [Start page](${config.address}${HOME.en}): what it is, in short. Also in [German](${config.address}${HOME.de}).
- [Pictures](${config.address}${PICTURES.en}): what it looks like, in ${texts.pictures.flatMap(({ items }) => items).length} pictures of invented buildings, each with one sentence.
- [Examples](${config.address}/examples): invented buildings as 3D models in the browser, without an account.
- [Sign in](${config.address}/sign-in): anyone can sign up, an e-mail address is enough, and it is free.

## Features

${texts.features.map(({ id, title, items }) => `- [${title}](${page}#${id}): ${items.map(({ name }) => plain(name)).join('; ')}.`).join('\n')}

## Connecting an AI over MCP

- [MCP server](${config.address}/mcp): streamable HTTP, sign-in with OAuth. The person chooses which buildings the AI may read and whether it may change them.
- [Why there is no built-in chat](${config.why}): the AI enters values, and Nosquare computes.

## Documentation and source

- [Documentation](${config.documentation}): survey method, data model, server and more.
- [Self-hosting](${config.hosting}): how to run it as a server.
- [Source code](${config.source}): Go and TypeScript, under the [Apache License 2.0](${LICENCE}).
- [Releases](${config.releases}): the program for Linux, macOS and Windows, a single file.
- [Container image](${config.image}): for the server.

## Limits

- ${texts.status_accuracy}
- ${texts.status_missing}
${limits.join('\n')}
- [Terms of use](${config.address}${TERMS.en}): for the web app, with advice before drilling and digging.
`;
}
