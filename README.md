# SereneSec and SereneAI

<p align="center">
  <img src="App_Icon.png" width="96" alt="SereneSec logo">
</p>

Two local-first feed readers with a shared reading interface. Use the names beside the logo to switch between libraries.

| Library | Coverage |
| --- | --- |
| [SereneSec](https://serenesec.netlify.app/) | Cybersecurity news, advisories, and research |
| [SereneAI](https://serenesec.netlify.app/ai) | AI news, lab updates, research, and practical guides |

**The Android app is obsolete.** The browser app is the supported experience on phones and desktops. The Android source and older technical specifications are retained for reference.

## What you can do

- Search, filter by topic, and sort by date, title, or source. Use Compact view for a denser list, hide read articles, or bring unread articles to the top.
- Read in the built-in Reader, adjust the type size, or open the original website. Use the sun-and-moon switch in the header or press `t` to change appearance.
- Keep reading history, saved articles, favorites, and subscriptions separate for each library. Add your own feeds and move subscriptions between browsers with OPML.
- SereneAI starts with ten curated feeds and keeps up to 15 recent stories per built-in feed in the Inbox. More publications and optional developer release feeds are available in **Sources**.

## Screenshots

| SereneSec | SereneAI |
| --- | --- |
| ![SereneSec desktop inbox](images/web-serenesec.webp) | ![SereneAI desktop inbox](images/web-sereneai.webp) |

[SereneAI on mobile](images/web-sereneai-mobile.webp). The screenshots use sample feed data.

## Develop locally

    cd web
    npm ci
    npm run dev

Open `http://localhost:3000/` or `http://localhost:3000/ai`. See the [web documentation](web/README.md) for the feed catalogs, deployment settings, and verification commands.

## Contribute

All kinds of contributions are welcome. Use **Contribute** in the app header to open the repository. For a new source, include the library, publisher name, feed URL, and topic. For bug reports, include the route, browser, and steps to reproduce. [GitHub Issues](https://github.com/AsokaKrsna/SereneSEC/issues)

## License

The project is released under the [MIT License](LICENSE). Third-party dependencies and publisher content retain their respective licenses and terms.
