# My Diary · నా డైరీ

A private, responsive 3D diary for the browser. A leather diary sits on a desk under a
lamp. Tap it, and it opens. Every day has its own page. Write with the keyboard or **speak in
English or Telugu** and your words appear on the page in handwriting.

## Run it

```bash
npm install
npm run dev        # opens on http://localhost:5173 (also on your phone via the Network URL)
npm run build      # production build in dist/
npm run preview    # serve the production build
```

Voice typing needs a secure origin (`localhost` or HTTPS). Opening the dev server on a phone via
`http://192.168…` lets you type but the browser blocks the microphone. To test voice on a phone,
deploy the `dist/` folder to any static HTTPS host (Netlify, Vercel, GitHub Pages, Firebase Hosting),
or add `@vitejs/plugin-basic-ssl` to `vite.config.js` for a self-signed local HTTPS server.

## Deployment (automatic)

Every push to `main` is built by GitHub Actions and published to GitHub Pages at
**https://diary.clicksolvertech.com** (`.github/workflows/deploy.yml`). Pull requests are built
too, but not deployed, so a broken change shows up as a failed check before it is merged.
Dependabot opens weekly PRs to keep the actions and npm packages current.

One-time setup:

1. **Turn on Pages:** GitHub repo → *Settings* → *Pages* → *Build and deployment* → Source:
   **GitHub Actions**.
2. **DNS** (wherever `clicksolvertech.com` is managed): add a record
   `CNAME   diary   yaswanthvanama123.github.io`
3. **Custom domain:** *Settings* → *Pages* → *Custom domain* → `diary.clicksolvertech.com` → Save.
   When the DNS check passes, tick **Enforce HTTPS** (needed for the microphone on phones).
4. *Recommended:* verify `clicksolvertech.com` under your GitHub profile → *Settings* → *Pages* →
   *Verified domains*, so nobody else can claim the subdomain.

Deploys can also be started by hand from the *Actions* tab (**Run workflow**). Each build gives
the offline cache a new name, so installed copies pick up the new version on their next visit.

## Features

- **Real-diary feel (Three.js):** leather cover with gold foil, opening animation, pages that
  curl as they turn (multi-page riffle for jumps), ribbon bookmark, fountain pen, cup of chai with
  steam, dust in the lamp light, soft shadows, paper-rustle sounds.
- **Day & night:** a warm night lamp after 6 pm, soft daylight otherwise (toggle at top right).
- **Write anywhere:** the pages are real HTML text areas laid on the 3D paper, so any keyboard
  works, including Telugu keyboards, spellcheck, copy/paste and screen readers.
- **Voice typing:** tap the mic and talk. **EN / తెలుగు** switches both the app language and the
  recognition language (`en-IN` / `te-IN`). Telugu is the default; the chosen tab is remembered. Spoken commands:
  - "new line", "new paragraph", "full stop", "comma", "question mark"
  - "delete that", "next page", "previous page", "stop listening"
  - Telugu: "కొత్త లైన్", "కొత్త పేరా", "ఫుల్ స్టాప్", "కామా", "తీసేయ్", "తర్వాతి పేజీ", "ఆపు"
- **Calendar page:** big date, month calendar with mood dots, monthly page count, writing
  streak and a thought for the day. Tap any day to turn to it.
- **Moods:** five hand-drawn faces on each page.
- **Responsive:** two-page spread on wide screens. On phones, one page fills the screen and the
  calendar button slides the camera to the calendar page. The page shrinks above the on-screen
  keyboard while you type.
- **Private & offline:** entries live only in this browser (`localStorage`). Download or restore
  a JSON backup from the ⋯ menu. Installable as an app (PWA) and works offline after the first visit.
- **Shortcuts:** ← / → turn pages, `Alt/Option + M` toggles the mic, `Esc` stops listening.
  `#2026-12-22` in the URL opens that day directly.

## Browser notes

| Feature | Chrome / Edge | Safari (macOS, iOS) | Firefox |
| --- | --- | --- | --- |
| 3D diary, typing | ✅ | ✅ | ✅ |
| Voice typing English | ✅ | ✅ | ❌ (no Web Speech API) |
| Voice typing Telugu | ✅ | depends on OS speech support | ❌ |

Chrome sends dictated audio to Google's speech service to transcribe it. The text itself is only
stored on the device. Without WebGL the app falls back to a simple flat diary.

## Project layout

```
src/
  main.js            app flow: opening, page turns, saving, voice, HUD
  three/scene.js     renderer, lights, camera framing, CSS3D page overlay, page-turn engine
  three/book.js      covers, page blocks, spine, ribbon
  three/leaf.js      the bending page used for turns
  three/props.js     desk, pen, cup + steam, dust
  three/textures.js  procedural wood / leather / gold foil / paper (no image assets)
  pages/             HTML pages, canvas painter for 3D pages (shared layout), moods
  lib/               storage, i18n (EN/TE), speech, sounds, tweening, dates
```

Fonts are bundled (SIL Open Font License): Caveat and Mallanna for handwriting, Cormorant
Garamond for printed headings.
