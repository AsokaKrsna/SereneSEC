# SereneSec and SereneAI Web

The responsive web app is the supported SereneSec experience. The Android app and its specifications are obsolete and retained as historical reference.

| Route | Library |
| --- | --- |
| `/` | SereneSec, cybersecurity news, advisories, and research |
| `/ai` | SereneAI, AI news, lab updates, research, and practical guides |

The header links switch libraries. Both routes use the same React reader, search, sorting, topic filters, and source manager. Each library stores its sources, saved articles, favorites, and reading history in its own IndexedDB database. Appearance, density, sort order, and Inbox read visibility also persist by library. Reader font settings are shared.

The sun-and-moon switch in the header and the `t` shortcut change appearance. The page reveal uses the browser’s View Transition API. Browsers without the API and readers who prefer reduced motion still get an immediate theme change.

## Feeds

- SereneSec’s defaults live in [sources_default.json](src/assets/sources_default.json).
- SereneAI’s catalog lives in [sources_ai.json](src/assets/sources_ai.json). Open **Sources → Publications** for 23 editorial, research, and policy feeds. Ten are enabled by default. Google DeepMind and Hugging Face Blog are available there as optional subscriptions. **Sources → Release notes** lists 64 optional GitHub Atom feeds.
- SereneAI imports the 15 newest dated articles from the past 60 days per built-in feed. Previously imported items outside that limit move into Archive and remain in Saved or Favorites if you kept them there. You can move an archived article back to Inbox. Your own feeds keep their normal import behavior.
- With the development server running on port 3000, run `python3 scripts/check-ai-feeds.py` from `web` to verify that each configured AI feed responds and returns entries. Use a stable ID, a brief description, and an appropriate topic. Keep high-volume sources optional by default.
- Use **Sources → Import / export** to move subscriptions with OPML. Restoring defaults keeps custom subscriptions.

## Local development

    npm ci
    npm run dev
    npm run build

The Vite development server exposes `/`, `/ai`, and the development feed proxy at `/api/feed`. `npm run preview` serves the built UI. A deployed edge handler or development server is needed for live feed requests.

## Deployment

Production is hosted on Netlify and tracks the GitHub repository’s `main` branch. Use `web` as the base directory. The [Netlify config](netlify.toml) runs `npm run build`, publishes `dist`, routes `/api/feed` to the edge function, and serves the app on direct visits to either library. The `serenesec-reading-refresh` branch is configured for preview deployments.

The repository also includes feed handlers for Cloudflare Pages and Vercel. Set the project root to `web`, the build command to `npm run build`, and the output directory to `dist`.

After deployment, check that Netlify reports the intended commit as published. Open both production routes directly, check the library and theme switches, and refresh a feed to verify the edge handler. [SereneSec](https://serenesec.netlify.app/) · [SereneAI](https://serenesec.netlify.app/ai)

## Screenshots and contributions

See the [project README](../README.md) for desktop and mobile screenshots and contribution guidance. The web app is distributed under the [MIT License](../LICENSE).
