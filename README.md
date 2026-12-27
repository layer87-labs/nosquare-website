# Nosquare website

The website of [Nosquare](https://github.com/layer87-labs/nosquare), a tool that computes a 3D model and scaled drawings from the measurements of a house. This repository holds the start page, the page of the features, the page of the pictures, `llms.txt`, the privacy notice and the terms of use, in German and English. The program itself, its documentation and its issues are in the other one.

The site is static: no JavaScript that runs, no cookies, no request to another host.

## Build

```sh
npm test                 # needs nothing but Node.js 24
npm run build            # writes dist/
docker build -t nosquare-website .
npm run check -- nosquare-website        # starts the image and asks for every path
docker run --rm --read-only --tmpfs /tmp:uid=65532 --cap-drop ALL -p 8080:8080 nosquare-website
```

## Releases

Actions > upkeep > Run workflow releases what is on `main`: it makes the tag, and `ghcr.io/layer87-labs/nosquare-website` is published for amd64 and arm64, with provenance. The commits decide on the version: `feat` gives a minor version, everything else a patch. The very first one needs its version typed in, because the older tags have no release to count from.

The rest runs by itself. New base images and actions are merged when the check is green, unless it is a new major version. Every day the published image is scanned; if `main` no longer has one of its known problems, a release of everything on `main` follows. If a release has no image, it is published again. An issue says when something that runs by itself has failed, or when a known problem stays. What needs a person has the label `needs a person` and a comment with the reason, among others updates of the npm packages that are only used to take pictures. The rules are [those of Nosquare](https://github.com/layer87-labs/nosquare/blob/main/docs/architecture.md#what-happens-without-a-person).

## Configuration

`config.json`, read when the site is built. All values are links that start with `https://`; a missing one stops the build.

| Value | Meaning |
|---|---|
| `address` | where people open the site, for search engines and link previews |
| `source`, `releases`, `documentation`, `image` | source code, downloads, documentation and container image of Nosquare |
| `why`, `hosting` | the pages "Why it is the way it is" and "Self-hosting" of the documentation |
| `imprint` | link in the footer |

## Running it beside the app

The site is made to share a host name with the Nosquare server. Route exactly these paths to this container and everything else to the server:

| Path | |
|---|---|
| `/`, `/en/` | the start page |
| `/en` | leads to `/en/` |
| `/funktionen`, `/en/features` | what it can do |
| `/bilder`, `/en/pictures` | what it looks like |
| `/datenschutz`, `/en/privacy` | privacy notice |
| `/nutzungsbedingungen`, `/en/terms` | terms of use |
| `/site/*` | pictures and style sheet, names with a hash, cached for a year |
| `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/favicon.ico` | the server has none of them |

The page links to `/sign-in` and `/examples` of the server. It says that everybody can sign up, so the server has to run with open registration. What it describes needs Nosquare 0.15.0 or newer. Because site and server have the same origin, a script on this page could act for people who are signed in there. That is why there is none, and the content security policy forbids it.

The container runs as user 65532 on port 8080 and writes only to `/tmp`. `/healthz` answers health checks.

## Changing it

- **Texts:** `src/de.json` and `src/en.json`, same keys. Say only what is true today. `features` is the list on the page of the features, in groups; `limit` stands below the entry where somebody could act on it, `link` leads to one of the links in `config.json`, to `examples` or to `planning` in the terms. `ai_rules` says what works in the web app without an AI; change it when a version adds something.
- **The page of the pictures:** `pictures` in the texts, in groups: `name` leads to the files in `src/pictures`, `text` is the one sentence below, `alt` says what is seen, `limit` as above. Which ones stand beside each other is in `src/page.mjs`.
- **Search engines and language models:** `src/machines.mjs` makes the structured data and `llms.txt` from the same texts. The structured data is a block of data that no browser runs, so the content security policy stays as it is.
- **Privacy notice and terms:** `src/legal/`, as HTML. The German text is binding, the English one has the same sections. They describe the instance at nosquare.layer87.de; change them together with whatever changes there. If you run your own, write your own.
- **Pictures:** all of them show invented buildings among the examples of Nosquare: a terraced house, a detached one and an office. The timber-framed house is invented too and becomes an example later; the top of `scripts/showcase.mjs` says where it is until then. `scripts/pictures.mjs` takes them again, `scripts/showcase.mjs` those of the page of the pictures (`npm run showcase`, after every release), `scripts/planning.mjs` those of the planning page and the furnished room; how is written at their tops. It needs `npm ci`. Never use a real house.
- **Look at the result:** `npm run look -- http://127.0.0.1:8080 <directory>` takes every page in both languages, light and dark, phone and desktop. It also opens them 320, 640 and 768 px wide, and fails when something is too wide, the bar does not fit or a file is missing.

## Licence

The code is under the [Apache License 2.0](LICENSE). The name Nosquare, the logo and the texts of the page are not covered by it: if you publish a changed version of this site, use your own.
