"use strict";

const fs = require("fs");
const path = require("path");
const { ROOT, SITE, pagePath, publicPath, absolute } = require("./lib/config");
const { loadModel } = require("./lib/validate");
const { renderPages } = require("./lib/render");

const ASSET_FILES = ["og.png", "icon-32.png", "icon-180.png", "icon-512.png"];

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name === ".gitkeep") continue;
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else if (entry.isFile()) copyFile(src, dest);
  }
}

function pageUrl(rel) {
  if (rel === "404.html") return null;
  if (rel === "index.html") return absolute(pagePath(""));
  if (rel.endsWith("/index.html")) return absolute(pagePath(rel.slice(0, -"/index.html".length)));
  return null;
}

function build(root = ROOT, out = path.join(root, "dist")) {
  for (const file of ASSET_FILES) {
    const asset = path.join(root, "src", "assets", file);
    if (!fs.existsSync(asset)) {
      const error = new Error(`Missing src/assets/${file}. The site needs its real images before it can build.`);
      error.isDataError = true;
      throw error;
    }
  }

  const model = loadModel(root);
  const { files } = renderPages(model);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  for (const [rel, html] of files) {
    const dest = path.join(out, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, html);
  }

  copyFile(path.join(root, "src", "styles.css"), path.join(out, "assets", "styles.css"));
  copyFile(path.join(root, "src", "site.js"), path.join(out, "assets", "site.js"));
  copyFile(path.join(root, "src", "favicon.svg"), path.join(out, "assets", "favicon.svg"));
  copyDir(path.join(root, "src", "fonts"), path.join(out, "assets", "fonts"));
  copyDir(path.join(root, "src", "assets"), path.join(out, "assets"));
  copyDir(path.join(root, "src", "licenses"), path.join(out, "licenses"));
  copyDir(path.join(root, "media"), path.join(out, "media"));

  const urls = [];
  for (const rel of files.keys()) {
    const url = pageUrl(rel);
    if (url) urls.push(url);
  }
  const sitemap = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
    `</urlset>`,
    ``,
  ].join("\n");
  fs.writeFileSync(path.join(out, "sitemap.xml"), sitemap);
  fs.writeFileSync(
    path.join(out, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${absolute(publicPath("sitemap.xml"))}\n`
  );
  fs.writeFileSync(path.join(out, ".nojekyll"), "");
  fs.writeFileSync(
    path.join(out, "manifest.webmanifest"),
    `${JSON.stringify(
      {
        name: SITE.name,
        short_name: SITE.name,
        description: "Safe-for-work marketplace for AI art and video.",
        start_url: `${SITE.basePath}/`,
        scope: `${SITE.basePath}/`,
        display: "standalone",
        background_color: "#07060d",
        theme_color: "#07060d",
        lang: "en",
        icons: [
          {
            src: publicPath("assets/favicon.svg"),
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
          {
            src: publicPath("assets/icon-180.png"),
            sizes: "180x180",
            type: "image/png",
            purpose: "any",
          },
          {
            src: publicPath("assets/icon-512.png"),
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      null,
      2
    )}\n`
  );

  return files.size;
}

if (require.main === module) {
  try {
    const count = build();
    console.log(`Built ${count} pages into dist/`);
  } catch (error) {
    console.error(error.isDataError ? error.message : error);
    process.exit(1);
  }
}

module.exports = { build };
