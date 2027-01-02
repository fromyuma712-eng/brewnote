# BrewNote

[![test](https://github.com/fromyuma712-eng/brewnote/actions/workflows/test.yml/badge.svg)](https://github.com/fromyuma712-eng/brewnote/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![platform: web](https://img.shields.io/badge/platform-web-lightgrey.svg)

[日本語](README.md) | English

A small notebook for the coffee you actually drink: pick a product, rate the cup, note how it tasted. It runs from a single HTML file, keeps everything on your device and makes no network requests. The interface is in Japanese.

![Phone screen with sample records](docs/screen.png)

## Features

- Pick a brand and product from a built-in list (10 Japanese brands, 107 products), or type your own
- Rating out of 5, four taste axes, impression tags and notes
- "One more cup" copies the previous entry
- Trends: rating distribution, cups per form and month, taste outline, average per brand
- JSON export and import; records from the older brew-log version carry over
- Works offline and can be added to the home screen

## Requirements

A current browser to use it. Python 3 to build, and Node.js 22+ with Google Chrome to run the tests. No package dependencies.

## Getting started

```bash
git clone https://github.com/fromyuma712-eng/brewnote.git
cd brewnote
python3 build.py
```

Serve `public/` from any static host, or open `public/index.html` directly.

## Development

```bash
python3 build.py
node tests/interact.mjs
```

Set `CHROME` to point at a Chrome binary.

## Catalogue data

Sizes, prices and taste scores are facts copied from each maker's own pages (collected 4–5 November 2026). Check the official page before buying.

## The older version

Until December 2026 this repository held a brew log (dose, water temperature, TDS, extraction yield). It is kept under the tag [`v1.0.0`](https://github.com/fromyuma712-eng/brewnote/tree/v1.0.0).

## License

Code: MIT ([LICENSE](LICENSE)). The CSS base is Astro Structural (MIT) and the numeral typeface is Archivo (OFL 1.1); see `third_party/`. Product names belong to their owners; no affiliation.

Most of the code and tests were written with an AI assistant (Anthropic's Claude).
