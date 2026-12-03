# SereneSec and SereneAI

<p align="center">
  <img src="App_Icon.png" width="96" alt="SereneSec logo">
</p>

Two local-first feed readers with the same calm reading interface. Open [SereneSec](https://serenesec.netlify.app/) for cybersecurity or [SereneAI](https://serenesec.netlify.app/ai) for AI news, research, and practical guides. Use the names beside the logo to switch libraries.

**The Android app is obsolete.** The browser app is the supported experience on phones and desktops. The Android source and older technical specifications are retained for reference.

## What you can do

- Browse, search, filter, and sort a curated feed collection. Use Compact view for a denser list and choose whether the Inbox hides read articles or puts unread articles first.
- Read articles in the built-in Reader view, adjust the type size, or open the original website.
- Keep independent read history, saved articles, favorites, and subscriptions for each library in your browser. Add your own feeds and use OPML to import or export subscriptions.
- SereneAI starts with editorial coverage, official lab posts, research explainers, and practical guides. Developer release feeds are available under **Release notes**.

## Screenshots

| SereneSec | SereneAI |
| --- | --- |
| ![SereneSec desktop inbox](images/web-serenesec.webp) | ![SereneAI desktop inbox](images/web-sereneai.webp) |

[SereneAI on mobile](images/web-sereneai-mobile.webp). The SereneAI screenshots use sample feed data.

## Develop locally

    cd web
    npm ci
    npm run dev

Open `http://localhost:3000/` or `http://localhost:3000/ai`. See the [web documentation](web/README.md) for the feed catalogs, deployment settings, and verification commands.

## Contribute

All kinds of contributions are welcome, including feed suggestions, bug reports, accessibility improvements, documentation, and code. For a new source, include the publisher name, feed URL, and topic. [Project repository](https://github.com/AsokaKrsna/SereneSEC) · [Issues](https://github.com/AsokaKrsna/SereneSEC/issues)

Licensed under the [GNU Affero General Public License v3.0](LICENSE).
