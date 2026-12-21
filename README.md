# Gridbase — energy news, analysis & podcasts

A fast, dependency-free static site that brings together the day's energy news and analysis from
leading publications, plus the best energy podcasts. Every story links to its original publisher.
No build step: host it on GitHub Pages / Netlify as-is.

## Pages

| Page | What it shows |
| --- | --- |
| `index.html` | Top analysis story, latest news, more analysis, latest podcast episodes, topics |
| `news.html` | Every story with search, topic chips, a News / Analysis toggle and a source filter (`?cat=solar&type=news&source=Utility%20Dive&q=grid`) |
| `world.html` | Geopolitics & international development (think tanks and outlets listed under "World" in `SOURCES`) |
| `articles.html` | Redirects to `news.html?type=analysis` (analysis now lives on the News page) |
| `podcasts.html` | Latest episodes from the energy podcasts in `assets/data/podcasts.json`, playable through Spotify's embedded player |
| `show.html?id=…` | One show: details and every episode it has published, searchable by word, year and topic |
| `briefing.html` | Today in energy: the 5 biggest developments (ranked by how many publications covered them, recency and topic; no AI), with "also covered by", related stories, a matching podcast episode, today's themes and read progress |
| `search.html` | One search box across every story and podcast episode (every word must match, e.g. "ERCOT battery") |
| `library.html` | Your saved stories and episodes, with notes and Export; saved only in the visitor's browser |
| `about.html` | What the site is, plus live status of every source and the podcast list |

Also: light/dark mode, responsive layout, accessible markup.

## Where the content comes from

**News & analysis** — `scripts/fetch_feeds.py` reads the RSS/Atom feeds listed in `SOURCES` (Utility Dive,
pv magazine, Energy-Storage.news, Carbon Brief, EIA Today in Energy, CTVC by Sightline Climate, Canary Media) and writes `assets/data/feeds.json`. Only the headline, date,
author and a short summary are stored; each links to the full story. Stories are tagged with a topic by keyword.

`.github/workflows/news-feeds.yml` runs it every hour (GitHub may delay or skip scheduled runs) (or on demand: Actions tab → *Update news feeds* →
*Run workflow*), commits the result and republishes the site. If a feed fails, its previous headlines are kept,
and the About page shows which feeds are currently unavailable.

To add or remove a publication, edit `SOURCES` in `scripts/fetch_feeds.py` (`kind` is `news` or `analysis`).

**Podcasts** — the shows are listed in `assets/data/podcasts.json` (Spotify show id, name, publisher, topic,
description). `scripts/fetch_podcasts.py`, part of the same scheduled workflow, finds each show's public RSS feed via
Apple's podcast directory (saved in `feed`; set it yourself to pin one) and updates `latest` with the newest
episode's title, date and cover image. "Play" loads Spotify's player for the show, which starts on its newest
episode. To add a show, add an entry with its `spotifyId` and leave `feed` empty.

**AI episode summaries** — `scripts/summarize_episodes.py` (same workflow) asks Claude (`claude-opus-5-5`) for a
1–2 sentence summary of each new episode, using only its show notes, and saves it in `latest.summary`. Each episode
is summarized once. Needs an `ANTHROPIC_API_KEY` repository secret (Settings → Secrets and variables → Actions);
without it, episodes show no summary.

**Site name, description, topics** — `SITE` and `CATEGORIES` in `assets/js/data.js`.

## Episode archive

`scripts/fetch_podcasts.py` saves **every** episode in each show's feed to `assets/data/episodes/`, one
file per show (`<spotifyId>.json`, one episode per line) plus `index.json` with the counts: title, date,
length, links, audio file, the first 600 characters of the show notes (enough to include most guest names), topics and tags. A show page loads
only its own file, and an update rewrites only the shows that changed.
Each run merges with the previous archive, so episodes stay listed after a feed stops carrying them.
The Podcasts page's "Search all episodes" tab and the site search read this file: every query word must
appear, title matches rank first, and filters for show, topic and year are kept in the URL so searches
can be shared. Episodes with an audio file play right on the page.

## App

Gridbase can be installed to a phone or computer's home screen (`manifest.webmanifest`, icons in `assets/icons/`).
`sw.js` caches pages and data so it opens offline with the last stories loaded; pages and data always try the
network first. Bump `VERSION` in `sw.js` when changing which files it pre-caches.

## Topics, markets and regions

`scripts/taxonomy.py` labels every story and podcast episode by keyword (free, no AI): a main topic
(Markets & Grid Ops, Battery Storage, Solar & Renewables, Data Centers & Demand, Transmission, Nuclear,
Oil/Gas/Coal, Critical Minerals, EVs, Policy & Regulation), every topic it mentions, and market/region tags
(ERCOT, PJM, MISO, CAISO, SPP, NYISO, ISO-NE, Latin America). Keep its keys in step with `CATEGORIES` and
`TAGS` in `assets/js/data.js`. A source can add fixed tags (`"tags"`) or keep only matching stories (`"require"`).

## Update timing

GitHub runs scheduled workflows late or not at all when it is busy, so the two-per-hour schedule in
`.github/workflows/news-feeds.yml` often turns into one update every few hours. For reliable updates,
a free outside scheduler can start the workflow:

1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
   Repository access: only `Energy-news-site`. Permissions: **Actions: Read and write** (nothing else). Pick the
   longest expiry you are comfortable with and copy the token.
2. At [cron-job.org](https://cron-job.org) (free), create a cron job:
   - URL: `https://api.github.com/repos/alfredoisanchez/Energy-news-site/actions/workflows/news-feeds.yml/dispatches`
   - Schedule: every 30 minutes
   - Advanced → Request method **POST**; headers `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`,
     `Content-Type: application/json`; request body `{"ref":"claude/keen-gauss-k1q9lp"}`
3. Save and use "Test run": cron-job.org should report HTTP 204, and a new run appears under the repository's Actions tab.

If the token expires, the updates fall back to GitHub's own schedule; nothing breaks.

## Running locally

```bash
python3 -m http.server 8000      # then open http://localhost:8000
python3 scripts/fetch_feeds.py   # refresh assets/data/feeds.json (needs internet access)
```
