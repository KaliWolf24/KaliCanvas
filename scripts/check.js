"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { ROOT } = require("./lib/config");
const { validate } = require("./lib/validate");
const { renderPages } = require("./lib/render");

const dist = path.join(ROOT, "dist");
const TEXT_EXT = new Set([".html", ".css", ".js", ".xml", ".txt", ".webmanifest", ".svg", ".json"]);
const FORBIDDEN = [/\bdemo\b/i, /\blorem\b/i, /\bexample\b/i, /\bplaceholder\b/i, /tiktok/i];

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function expectThrow(fn, label) {
  let threw = false;
  try {
    fn();
  } catch (error) {
    threw = Boolean(error && error.isDataError);
  }
  assert(threw, label);
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function read(rel) {
  const file = path.join(dist, rel);
  assert(fs.existsSync(file), `Missing built file ${rel}`);
  return fs.readFileSync(file, "utf8");
}

function localTarget(raw) {
  const value = raw.replace(/&amp;/g, "&").trim();
  if (!value || value.startsWith("#")) return null;
  if (value.startsWith("mailto:") || value.startsWith("https:") || value.startsWith("http:")) return null;
  if (value.startsWith("javascript:") || value.startsWith("data:")) fail(`Unsafe link in the built site: ${value}`);
  if (!value.startsWith("/KaliCanvas/") && value !== "/KaliCanvas") {
    fail(`Link is not on this site: ${value}`);
  }
  const pathOnly = value.split("#")[0].split("?")[0];
  let rel = decodeURIComponent(pathOnly.replace(/^\/KaliCanvas\/?/, ""));
  if (rel.includes("..")) fail(`Unsafe path: ${value}`);
  if (!rel) return "index.html";
  if (rel.endsWith("/")) return `${rel}index.html`;
  return rel;
}

function checkLinks(html, from) {
  const attrs = html.matchAll(/\s(?:href|src)="([^"]*)"/g);
  for (const match of attrs) {
    const rel = localTarget(match[1]);
    if (!rel) continue;
    const file = path.join(dist, rel);
    assert(fs.existsSync(file), `${from} links to missing ${match[1]}`);
  }
}

function checkCss() {
  const cssPath = path.join(dist, "assets", "styles.css");
  const css = fs.readFileSync(cssPath, "utf8");
  const dir = path.dirname(cssPath);
  for (const match of css.matchAll(/url\("([^"]+)"\)/g)) {
    const file = path.resolve(dir, match[1]);
    assert(fs.existsSync(file), `Stylesheet is missing ${match[1]}`);
  }
}

function checkPhrases() {
  const creators = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "creators.json"), "utf8"));
  const listings = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "listings.json"), "utf8"));
  const home = read("index.html");
  const rules = read("rules/index.html");
  const become = read("become-a-creator/index.html");
  const live = read("live/index.html");
  const browse = read("browse/index.html");
  assert(home.includes("KaliCanvas does not hold the money."), "Home is missing the direct-pay note.");
  assert(home.includes("PayPal") && home.includes("Venmo") && home.includes("Chime"), "Home is missing payment names.");
  assert(become.includes('data-subject="KaliCanvas creator application"'), "Application subject is wrong.");
  assert(become.includes("subject=KaliCanvas%20creator%20application"), "Application email subject is wrong.");
  assert(become.includes("ktbug2024@gmail.com"), "Application email is missing.");
  assert(become.includes("I am 18 or older."), "Age confirmation is missing.");
  for (const phrase of [
    "AI-generated content only",
    "No nudity or sexual content",
    "without consent",
    "No deepfakes",
    "copyrighted characters",
    "18 or older",
    "ktbug2024@gmail.com",
  ]) {
    assert(rules.includes(phrase), `Rules page is missing: ${phrase}`);
  }
  if (listings.length === 0) {
    assert(home.includes("No listings yet."), "Empty market message is missing.");
    assert(home.includes("Be one of the first creators."), "First-creator line is missing.");
    assert(browse.includes("No listings yet."), "Browse empty state is missing.");
    assert(!fs.existsSync(path.join(dist, "listing")), "Empty data still built listing pages.");
  } else {
    for (const listing of listings) {
      assert(fs.existsSync(path.join(dist, "listing", listing.id, "index.html")), `Missing listing page ${listing.id}`);
    }
  }
  if (creators.length === 0) {
    assert(!fs.existsSync(path.join(dist, "creator")), "Empty data still built creator pages.");
  }
  const liveCreators = creators.filter((creator) => creator.live && creator.live.isLive);
  if (liveCreators.length === 0) {
    assert(home.includes("No one is live right now."), "Home live empty state is missing.");
    assert(live.includes("No one is live right now."), "Live page empty state is missing.");
  }
  for (const rel of ["faq/index.html", "terms/index.html", "privacy/index.html", "contact/index.html", "404.html"]) {
    const html = read(rel);
    assert(html.includes("<title>"), `${rel} has no title`);
    assert(html.includes('property="og:image"'), `${rel} has no share image`);
  }
  assert(read("404.html").includes("That page is not on KaliCanvas."), "404 copy is missing.");
  assert(read("contact/index.html").includes("ktbug2024@gmail.com"), "Contact email is missing.");
}

function checkFiles() {
  const files = walk(dist);
  assert(files.length > 0, "dist/ is empty. Run node scripts/build.js first.");
  for (const file of files) {
    if (!TEXT_EXT.has(path.extname(file).toLowerCase())) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const pattern of FORBIDDEN) {
      assert(!pattern.test(text), `${path.relative(dist, file)} contains forbidden text ${pattern}`);
    }
  }
  for (const rel of [
    "index.html",
    "browse/index.html",
    "live/index.html",
    "become-a-creator/index.html",
    "rules/index.html",
    "faq/index.html",
    "terms/index.html",
    "privacy/index.html",
    "contact/index.html",
    "404.html",
    "assets/styles.css",
    "assets/site.js",
    "assets/og.png",
    "assets/favicon.svg",
    "sitemap.xml",
    "robots.txt",
    "manifest.webmanifest",
    ".nojekyll",
  ]) {
    assert(fs.existsSync(path.join(dist, rel)), `Missing ${rel}`);
  }
  const htmlFiles = files.filter((file) => file.endsWith(".html"));
  for (const file of htmlFiles) checkLinks(fs.readFileSync(file, "utf8"), path.relative(dist, file));
  checkCss();
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert(manifest.start_url === "/KaliCanvas/", "Manifest start URL is wrong.");
  for (const icon of manifest.icons) {
    const rel = localTarget(icon.src);
    assert(rel && fs.existsSync(path.join(dist, rel)), `Manifest icon is missing: ${icon.src}`);
  }
  const sitemap = read("sitemap.xml");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert(locs.includes("https://kaliwolf24.github.io/KaliCanvas/"), "Sitemap is missing the home page.");
  assert(!locs.some((loc) => loc.includes("404")), "Sitemap includes the missing page.");
  for (const loc of locs) {
    const tail = loc.replace("https://kaliwolf24.github.io/KaliCanvas/", "");
    const rel = tail ? `${tail.replace(/\/$/, "")}/index.html` : "index.html";
    assert(fs.existsSync(path.join(dist, rel)), `Sitemap points at missing ${loc}`);
  }
  assert(read("robots.txt").includes("Sitemap: https://kaliwolf24.github.io/KaliCanvas/sitemap.xml"), "robots.txt sitemap is wrong.");
}

function writeBytes(file, b64) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
}

function checkFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "kalicanvas-"));
  const png =
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAABAAAAAQBPJcTWAAAAEUlEQVR4nGNQFjfHihiGlgQABW0cQZL+VBIAAAAASUVORK5CYII=";
  const webm =
    "GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJBEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggIr7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiEBpAAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYgj0uMGNazWP5yBACK1nIN1bmSIgQCGhVZfVlA5g4EBI+ODhAJiWgDgibCBQLqBJJqBAhJUw2dAgHNzoGPAgGfImkWjh0VOQ09ERVJEh41MYXZmNjAuMTYuMTAwc3PaY8CLY8WII9LjBjWs1j9nyKVFo4dFTkNPREVSRIeYTGF2YzYwLjMxLjEwMiBsaWJ2cHgtdnA5Z8ihRaOIRFVSQVRJT05Eh5MwMDowMDowMC4yMDAwMDAwMDAAH0O2dUCB54EAo6iBAACAgkmDQgAD8AI2ADgkHBhCAAAwYAAAHN///oMDAAI////xrAAAo5OBACgAhgBAkpwASUAAAyAAAFRwo5OBAFAAhgBAkpwATKAAAyAAAFRwo5OBAHgAhgBAkpwASmAAAyAAAFRwo5OBAKAAhgBAkpwASUAAAyAAAFRwHFO7a5G7j7OBALeK94EB8YIBpPCBAw==";
  writeBytes(path.join(root, "media", "quill", "night.png"), png);
  writeBytes(path.join(root, "media", "quill", "avatar.png"), png);
  writeBytes(path.join(root, "media", "moss", "avatar.png"), png);
  writeBytes(path.join(root, "media", "moss", "loop.webm"), webm);
  writeBytes(path.join(root, "media", "sable", "pack.png"), png);
  writeBytes(path.join(root, "media", "ada", "cut.png"), png);

  const creators = [
    {
      id: "quill-north",
      displayName: "Quill North",
      bio: "Paints with light.",
      avatar: "media/quill/avatar.png",
      payments: { paypal: "https://paypal.me/quillnorth", venmo: "@quillnorth", chime: "$QuillNorth" },
      socials: { x: "https://x.com/quillnorth" },
      live: { isLive: true, url: "https://www.youtube.com/watch?v=abcdefghijk", title: "Painting night" },
    },
    {
      id: "moss-quinn",
      displayName: "Moss Quinn",
      bio: "",
      avatar: "media/moss/avatar.png",
      payments: {},
      socials: {},
      live: { isLive: true, url: "https://x.com/i/broadcasts/abc123", title: "Desk session" },
    },
    {
      id: "sable-reed",
      displayName: "Sable Reed",
      bio: "Packs of stills.",
      payments: { venmo: "sablereed" },
      live: { isLive: false, url: "", title: "" },
    },
    {
      id: "ivo-lane",
      displayName: "Ivo Lane",
      bio: "",
      live: { isLive: true, url: "https://www.youtube.com/@ivolane/live", title: "Channel live" },
    },
    {
      id: "ada-bee",
      displayName: 'Ada "Bee" <North>',
      bio: "Line one\n\n<script>alert(1)</script>",
      avatar: "",
      payments: { paypal: "adabee" },
    },
  ];
  const listings = [
    {
      id: "glass-orchard",
      creatorId: "quill-north",
      title: "Glass orchard",
      type: "art",
      price: 18,
      preview: "media/quill/night.png",
      description: "A night window in glass.",
      tags: ["neon", "night"],
    },
    {
      id: "desk-loop",
      creatorId: "moss-quinn",
      title: "Desk loop",
      type: "video",
      price: 40,
      preview: "media/moss/loop.webm",
      description: "A short loop from the desk.",
      tags: ["loop"],
    },
    {
      id: "still-pack",
      creatorId: "sable-reed",
      title: "Still pack",
      type: "pack",
      price: 9.5,
      preview: "media/sable/pack.png",
      description: "A pack of stills.",
      tags: ["neon"],
    },
    {
      id: "signal-cut",
      creatorId: "ada-bee",
      title: "Signal cut",
      type: "other",
      price: 0,
      preview: "media/ada/cut.png",
      description: '"><img src=x onerror=alert(1)>',
      tags: [],
    },
  ];

  const model = validate(creators, listings, root);
  const { files } = renderPages(model);
  const listing = files.get("listing/glass-orchard/index.html");
  const creator = files.get("creator/quill-north/index.html");
  const moss = files.get("creator/moss-quinn/index.html");
  const sable = files.get("creator/sable-reed/index.html");
  const ada = files.get("creator/ada-bee/index.html");
  const live = files.get("live/index.html");
  const browse = files.get("browse/index.html");
  const signal = files.get("listing/signal-cut/index.html");
  assert(listing.includes("https://paypal.me/quillnorth/18.00USD"), "PayPal amount link is wrong.");
  assert(listing.includes("https://venmo.com/u/quillnorth"), "Venmo link is wrong.");
  assert(listing.includes("Copy $QuillNorth"), "Chime copy button is missing.");
  assert(listing.includes("Chime is pay-a-person."), "Chime note is missing.");
  assert(listing.includes("Report this listing"), "Listing report link is missing.");
  assert(listing.includes("mailto:ktbug2024@gmail.com"), "Report email is missing.");
  assert(creator.includes("https://paypal.me/quillnorth"), "Creator PayPal link is missing.");
  assert(!creator.includes("18.00USD"), "Creator profile should not prefill a listing price.");
  assert(moss.includes("has not added PayPal, Venmo, or Chime yet."), "Missing-payment note is wrong.");
  assert(sable.includes(">SR<"), "Monogram is wrong.");
  assert(live.includes("https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0"), "YouTube player is missing.");
  assert(live.includes("Watch on X"), "X live card is missing.");
  assert(live.includes("Watch on YouTube"), "YouTube link card is missing.");
  assert((live.match(/<iframe/g) || []).length === 1, "Live page should embed only the YouTube video that has an id.");
  assert(!live.includes("Sable Reed"), "An offline creator is on the live page.");
  assert(browse.includes('data-type="art"') && browse.includes('data-type="video"') && browse.includes('data-type="pack"'), "Browse filters are missing types.");
  assert(browse.includes('data-price="9.5"'), "Price data is missing.");
  assert(browse.includes('value="other"'), "Other type filter is missing.");
  assert(ada.includes("Ada &quot;Bee&quot; &lt;North&gt;"), "Creator name was not escaped.");
  assert(ada.includes("&lt;script&gt;"), "Bio was not escaped.");
  assert(!ada.includes("<script>"), "Bio contains a raw script tag.");
  assert(
    signal.includes("&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"),
    "Listing description was not escaped."
  );
  assert(files.get("index.html").includes("Glass orchard"), "Home should list real fixture work.");

  expectThrow(() => validate([{ ...creators[0], payments: { paypal: "bad handle!" } }], [], root), "Bad PayPal handle should fail.");
  expectThrow(
    () => validate([{ ...creators[1], id: "moss-two", socials: { website: "https://www.tiktok.com/@moss" } }], [], root),
    "A blocked social link should fail."
  );
  expectThrow(() => validate(creators, [{ ...listings[0], id: "glass-orchard" }, listings[0]], root), "Duplicate listing ids should fail.");
  const empty = validate([], [], root);
  assert(empty.listings.length === 0 && empty.liveCreators.length === 0, "Empty data should stay empty.");
  const emptyHome = renderPages(empty).files.get("index.html");
  assert(emptyHome.includes("Be one of the first creators."), "Empty render lost the first-creator line.");
  fs.rmSync(root, { recursive: true, force: true });
}

function main() {
  if (!fs.existsSync(path.join(dist, "index.html"))) {
    fail("dist/index.html is missing. Run node scripts/build.js first.");
  }
  checkFiles();
  checkPhrases();
  checkFixture();
  const built = walk(dist)
    .filter((file) => file.endsWith(".html"))
    .map((file) => fs.readFileSync(file, "utf8"))
    .join("\n");
  assert(!built.includes("Quill North"), "A check-only creator leaked into dist/.");
  assert(!built.includes("abcdefghijk"), "A check-only stream leaked into dist/.");
  console.log("KaliCanvas checks passed.");
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
