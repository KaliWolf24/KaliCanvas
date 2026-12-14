# KaliCanvas

A safe-for-work marketplace where creators sell AI art, AI videos and AI content, with livestreams.

The live site is [https://kaliwolf24.github.io/KaliCanvas/](https://kaliwolf24.github.io/KaliCanvas/).

KaliCanvas is run by Katie Schley. Buyers pay creators directly with PayPal, Venmo, or Chime. The site does not process payments, does not hold the money, and does not use a database. Creator and listing records are JSON files in this repo. GitHub Pages hosts the site for free, and a GitHub Actions workflow publishes it on every push to `main`.

## Pages

- Home, with the market, who is live, and a way to apply
- Browse, with search and filters for type, tag, and price
- A page for each creator and each listing
- Live, with a YouTube player when the link has a video, or a link out to X
- Become a creator, which opens an email application to ktbug2024@gmail.com
- Rules, FAQ, terms, privacy, contact, and a missing-page screen

The market starts empty. That is intentional. Approved creators are added by editing the data files. See [docs/ADDING-CREATORS.md](docs/ADDING-CREATORS.md).

## Publish

Push to `main`. The **Publish site** workflow builds the pages and deploys them to GitHub Pages.

GitHub Pages has to use **GitHub Actions** as the source:

1. Open [the Pages setting](https://github.com/KaliWolf24/KaliCanvas/settings/pages).
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. If Actions are turned off, open **Settings → Actions → General**, choose **Allow all actions and reusable workflows**, and save.
4. Open the **Actions** tab, choose **Publish site**, and run it if the push did not already do that.

## On your computer

Node.js 20 or newer is enough. There are no packages to install.

```bash
node scripts/build.js
node scripts/check.js
node scripts/preview.js
```

Then open http://127.0.0.1:4173/KaliCanvas/

If Chrome is installed, `node scripts/smoke.js` opens the pages, checks the empty market, adds a temporary creator, and removes that creator again.

`scripts/check.js` builds nothing by itself. Run the build first. The check reads `dist/` and also builds a temporary creator in a temp folder to confirm payments, livestreams, and escaping. That temporary creator is deleted before the check finishes and is never written into `data/`.

## Fonts

Syne and Outfit are shipped in `src/fonts/` under the SIL Open Font License. The license texts are in `src/licenses/` and are copied into the published site.
