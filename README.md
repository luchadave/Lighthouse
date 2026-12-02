<p align="center">
  <img src="static/lighthouse-transparent.png" alt="Lighthouse logo" width="360">
</p>

# Lighthouse

**A personal home for the Fediverse and RSS.**

Lighthouse is a lightweight, self-hosted web application that brings Fediverse conversations, curated community timelines, photography discovery, international news, RSS reading and Daily Light together in one interface.

I built it primarily for myself, concentrating on the features I use rather than trying to make a comprehensive social networking client or feed reader. I love RSS and feed readers: they're a way to follow the web directly, without having an algorithm choose what matters. Lighthouse puts that reading alongside the Fediverse conversations I follow.

## Video demonstration

A short demonstration of Lighthouse in action.

https://github.com/user-attachments/assets/edb45bc1-a011-4400-af5e-0b875a75c2e6

## Screenshots

### Fediverse home

![Lighthouse home timeline with World Watch sidebar](docs/screenshots/home.jpg)

### Discovery

![Lighthouse Discovery timeline](docs/screenshots/discovery.jpg)

### RSS articles

![Lighthouse RSS article list](docs/screenshots/articles.jpg)

### Fediverse composer

![Lighthouse Fediverse composer](docs/screenshots/compose.jpg)

### Read Later

![Lighthouse Read Later view](docs/screenshots/read-later.jpg)

### Feed subscriptions

![Lighthouse feed subscriptions](docs/screenshots/feeds.jpg)

### Photography

![Lighthouse Photography discovery](docs/screenshots/photography.jpg)

### Daily Light

![Daily Light — Morning and Evening Prayer](docs/screenshots/daily-light.jpg)

## Features

### Fediverse

- Home and list timelines
- Lightweight profile previews when hovering over usernames or avatars in timelines and notifications
- Notifications and follow requests
- Followed hashtag timelines
- Composing posts and interacting with posts
- Images, video, polls and bookmarks
- Basic account search and follow controls
- Compact post cards with relative timestamps and original post links
- Replies, quote posts, favourites, reposts and sanitised link copying

### Discovery

- Browse public local timelines from five curated Fediverse servers:
  - [The Canadian](https://thecanadian.social)
  - [Mastodon Australia](https://mastodon.au)
  - [Fosstodon](https://fosstodon.org)
  - [InfoSec Exchange](https://infosec.exchange)
  - [Bookstodon](https://bookstodon.com)
- Independent server timelines with remembered server selection
- Manual refresh, automatic refresh and pagination
- Federated profile previews and follow controls through Hollo
- Replies, quote posts, favourites, reposts and bookmarks
- Persistent interaction states
- Content warnings and sensitive media controls
- Sanitised post link copying
- Server-side timeline caching

### RSS

- Subscribe to RSS and Atom feeds
- Import subscriptions from OPML
- Browse articles and read them in a dedicated reader
- Save articles for later
- Remove subscriptions while retaining saved articles

### Photography

- Discover featured photographs from across the Fediverse, curated by Vernissage
- View photographs in a lightbox
- Preview photographer profiles and follow accounts through Hollo
- Favourite and repost photographs
- Save photographs to Read Later

### World Watch

A compact news sidebar covering geopolitics, conflict and defence, and cybersecurity.

- Eight selected RSS sources: BBC World, Defense One, The Record, BleepingComputer, International Crisis Group, OCCRP, Krebs on Security and CBC World
- Three headlines, with one selected from each coverage category
- Server-side caching with a 15-minute refresh interval
- Cached headline fallback when individual feeds are unavailable
- Direct article links, sanitised link copying and sharing to the Fediverse composer

### Daily Light

A dedicated, distraction-free Scripture reading page based on the
**1979 Book of Common Prayer Daily Office Lectionary**.

- Two-year lectionary cycle (Year One and Year Two)
- Automatic calculation of the liturgical calendar, including Advent,
  Christmas, Epiphany, Lent, Easter, Pentecost and Ordinary Time
- Morning and Evening Prayer with appointed Psalms and Scripture lessons
- Previous and next-day navigation
- Separate Morning and Evening lessons for special observances
- Scripture retrieval through [Nehr](https://github.com/luchadave/nehr),
  using the Christian Standard Bible (CSB)
- On-demand Scripture reading in a dedicated panel
- Source Serif 4 typography for Scripture
- A separate sidebar section with its own purple accent

The underlying lectionary retains the Prayer Book's Proper numbering,
although the interface displays these as weeks of Ordinary Time.

Only readings from the 66-book Protestant canon are displayed.
Apocryphal readings are omitted rather than replaced with alternatives.

#### Scripture limitations

Nehr supports a maximum of **25 verses per embedded passage** and
**5 verses per popup**. Daily Light therefore enables *Read passage*
only for supported single-chapter references within that limit.

Full-chapter Psalms without explicit verse ranges, longer readings,
cross-chapter passages and compound references remain visible as
references without automatic Scripture expansion.

Readings are retrieved on demand, not automatically loaded or silently
truncated. This also helps conserve API.Bible's request allowance.

Scripture text is provided through Nehr and
[API.Bible](https://api.bible). The interface displays the returned CSB
copyright and attribution and reports visible passage views using
API.Bible's FUMS mechanism.

Christian Standard Bible® and CSB® are federally registered trademarks
of Holman Bible Publishers. All rights reserved. bhpublishinggroup.com

The lectionary data is derived from
[Reuben Lillie's Daily Office project](https://github.com/reubenlillie/daily-office),
distributed under the MIT License. Its licence and attribution are
retained in `src/lib/data/lectionary/`.

### Together

- One responsive interface for the Fediverse, community discovery, photography and RSS
- A shared Read Later view for Fediverse bookmarks, RSS articles and photographs
- Live Read Later sidebar updates when bookmarking Discovery posts or removing saved items
- Consistent post card layouts across Fediverse and Discovery timelines

## Article sharing and link sanitization

Lighthouse lets you share RSS articles directly to the Fediverse.

The Share button in the article reader opens the existing composer with a prefilled Markdown link:

`🔗 [Article Title | Feed Name](https://example.com/article)`

You can edit the draft before publishing. Nothing is posted automatically.

### Clean links

Lighthouse automatically removes common tracking parameters from URLs when:

- Sharing an RSS article to the Fediverse composer.
- Copying a post link from the Fediverse or Discovery timelines.

The sanitizer removes known tracking identifiers such as `utm_*`, `fbclid`, `gclid`, and `msclkid`, while preserving other query parameters that may be necessary for the link to work.

The original RSS article URL remains unchanged. This is a conservative tracking-parameter cleaner rather than a comprehensive privacy-filtering service.

## Appearance

Lighthouse uses my **Noctiluna colour scheme**: near-black backgrounds, dark surfaces, off-white text, and distinct accents for each section—pink for the Fediverse, muted sage green for Discovery, purple for Photography, muted gold for RSS, cyan for Read Later, and soft purple for Daily Light.

- [Noctiluna colour scheme](https://github.com/luchadave/noctiluna-colourscheme)

The interface uses Manrope for UI text, Source Serif 4 for articles, and IBM Plex Mono for code.

## Requirements

- Node.js 24 and npm for local development
- A Hollo instance with an OAuth application registered for Lighthouse
- Persistent storage for the session and RSS SQLite databases

Lighthouse has been developed and tested with **Hollo**. Compatibility with other Fediverse backends has not been verified.

## Local development

Clone the Lighthouse repository, then install dependencies:

```bash
npm ci
```

Create a `.env.local` file with your Hollo OAuth settings:

```dotenv
HOLLO_BASE_URL=https://your-hollo-instance.example
HOLLO_CLIENT_ID=your-client-id
HOLLO_CLIENT_SECRET=your-client-secret
HOLLO_REDIRECT_URI=http://localhost:5174/auth/callback
HOLLO_SESSION_SECRET=replace-with-a-long-random-secret
LIGHTHOUSE_DATABASE_PATH=./data/lighthouse-sessions.db
LIGHTHOUSE_RSS_DATABASE_PATH=./data/lighthouse-rss.db
```

The redirect URI must match the value registered with your Hollo instance.

```bash
npm run dev
```

Open `http://localhost:5174`. To validate or build:

```bash
npm run check
npm run build
```

## Container deployment

The project includes a multi-stage `Dockerfile` and `compose.yaml`. For production, create an untracked `.env.production` with your OAuth configuration and database paths pointing into the persistent `/data` directory:

```dotenv
LIGHTHOUSE_DATABASE_PATH=/data/lighthouse-sessions.db
LIGHTHOUSE_RSS_DATABASE_PATH=/data/lighthouse-rss.db
```

Also configure `HOLLO_BASE_URL`, `HOLLO_CLIENT_ID`, `HOLLO_CLIENT_SECRET`, `HOLLO_REDIRECT_URI` and `HOLLO_SESSION_SECRET` for the deployed instance. Register the production callback URL with Hollo.

The supplied Compose configuration expects an existing external Docker network named `hollo_default`, shared with a reverse proxy. Adapt this for your own deployment. The Compose file also expects `.env.production` to be present.

Do not commit environment files containing secrets, database files, or tokens.

## Scope and limitations

Lighthouse is a personal project with a deliberately limited feature set. It isn't intended to replace a fully featured Fediverse client or dedicated RSS reader. Some features are basic or incomplete, and it has only been tested against Hollo.

I'm not planning ongoing feature development beyond my own needs. If Lighthouse suits you too, you're welcome to use it, adapt it, or fork it.

## License

Lighthouse is released under the [MIT License](LICENSE).
