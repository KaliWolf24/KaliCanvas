"use strict";

const { SITE, pagePath, publicPath, absolute } = require("./config");
const { esc, clip, paragraphs, formatUsd, initials, mailto } = require("./text");

const TYPE_LABELS = {
  art: "Art",
  video: "Video",
  pack: "Pack",
  other: "Other",
};

const SOCIALS = [
  ["website", "Website"],
  ["youtube", "YouTube"],
  ["x", "X"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["snapchat", "Snapchat"],
  ["telegram", "Telegram"],
];

function typeLabel(type) {
  return TYPE_LABELS[type] || type;
}

function videoMime(file) {
  return String(file).toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4";
}

function avatarHtml(creator, extra) {
  const classes = extra ? `avatar ${extra}` : "avatar";
  if (creator.avatar) {
    return `<img class="${classes}" src="${esc(publicPath(creator.avatar))}" alt="" width="96" height="96">`;
  }
  return `<span class="${classes} monogram" aria-hidden="true">${esc(initials(creator.displayName))}</span>`;
}

function navLinks(current, className, label) {
  const items = [
    ["browse", "Browse", "browse"],
    ["live", "Live", "live"],
    ["rules", "Rules", "rules"],
    ["faq", "FAQ", "faq"],
  ];
  const links = items
    .map(([rel, text, key]) => {
      const currentAttr = key === current ? ' aria-current="page"' : "";
      return `<a href="${esc(pagePath(rel))}"${currentAttr}>${text}</a>`;
    })
    .join("");
  return `<nav class="${className}" aria-label="${label}">${links}</nav>`;
}

function header(current) {
  const becomeCurrent = current === "become" ? ' aria-current="page"' : "";
  return `<a class="skip" href="#content">Skip to content</a>
<header class="site-header">
  <div class="wrap bar">
    <a class="logo" href="${esc(pagePath(""))}">
      <img src="${esc(publicPath("assets/favicon.svg"))}" width="36" height="36" alt="">
      <span class="logo-word">KaliCanvas</span>
    </a>
    <div class="bar-actions">
      ${navLinks(current, "nav-desktop", "Primary")}
      <a class="btn btn-small" href="${esc(pagePath("become-a-creator"))}"${becomeCurrent}>
        <span class="wide">Become a creator</span>
        <span class="narrow">Apply</span>
      </a>
      <details class="menu">
        <summary>
          <span class="burger" aria-hidden="true"><span></span><span></span><span></span></span>
          <span class="sr-only">Menu</span>
        </summary>
        ${navLinks(current, "nav-pop", "Menu")}
      </details>
    </div>
  </div>
</header>`;
}

function footer() {
  const report = mailto({
    email: SITE.email,
    subject: SITE.reportSubject,
    body: "Page:\n\nWhat is wrong:\n",
  });
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="logo-word">KaliCanvas</p>
      <p>A safe-for-work marketplace for AI art and video. Run by ${esc(SITE.owner)}. You pay the creator directly. KaliCanvas does not hold the money.</p>
    </div>
    <nav aria-label="Explore">
      <a href="${esc(pagePath("browse"))}">Browse</a>
      <a href="${esc(pagePath("live"))}">Live</a>
      <a href="${esc(pagePath("become-a-creator"))}">Become a creator</a>
      <a href="${esc(pagePath("rules"))}">Rules</a>
      <a href="${esc(pagePath("faq"))}">FAQ</a>
    </nav>
    <nav aria-label="Policies">
      <a href="${esc(pagePath("terms"))}">Terms</a>
      <a href="${esc(pagePath("privacy"))}">Privacy</a>
      <a href="${esc(pagePath("contact"))}">Contact</a>
      <a href="${esc(report)}">Report</a>
    </nav>
  </div>
  <div class="wrap footer-meta">
    <p>© 2026 ${esc(SITE.owner)}</p>
    <p>Type set in Syne and Outfit, under the SIL Open Font License.</p>
  </div>
</footer>`;
}

function contentSecurityPolicy(allowYouTube) {
  const frame = allowYouTube ? "https://www.youtube-nocookie.com" : "'none'";
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    `frame-src ${frame}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action mailto:",
    "manifest-src 'self'",
    "worker-src 'none'",
  ].join("; ");
}

function shell({
  title,
  description,
  path,
  current,
  body,
  youtube = false,
  image,
  imageAlt,
  robots = "index,follow",
  extraHead = "",
  canonical = true,
}) {
  const page = path ? pagePath(path) : pagePath("");
  const url = absolute(page);
  const desc = clip(description, 200);
  const ogImage = image || absolute(publicPath("assets/og.png"));
  const ogAlt = imageAlt || "KaliCanvas. AI art and video, paid straight to the maker.";
  const size = image
    ? ""
    : `<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`;
  const canonicalTag = canonical ? `<link rel="canonical" href="${esc(url)}">` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${esc(robots)}">
${canonicalTag}
<meta name="theme-color" content="#07060d">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta property="og:site_name" content="KaliCanvas">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:alt" content="${esc(ogAlt)}">
${size}
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<meta name="twitter:image:alt" content="${esc(ogAlt)}">
${extraHead}
<meta http-equiv="Content-Security-Policy" content="${esc(contentSecurityPolicy(youtube))}">
<link rel="icon" href="${esc(publicPath("assets/favicon.svg"))}" type="image/svg+xml">
<link rel="icon" href="${esc(publicPath("assets/icon-32.png"))}" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="${esc(publicPath("assets/icon-180.png"))}">
<link rel="manifest" href="${esc(publicPath("manifest.webmanifest"))}">
<link rel="preload" href="${esc(publicPath("assets/fonts/syne-latin-wght-normal.woff2"))}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${esc(publicPath("assets/fonts/outfit-latin-wght-normal.woff2"))}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${esc(publicPath("assets/styles.css"))}">
</head>
<body>
${header(current)}
<main id="content" class="wrap">
${body}
</main>
${footer()}
<script src="${esc(publicPath("assets/site.js"))}" defer></script>
</body>
</html>
`;
}

function listingCard(listing, order) {
  const media =
    listing.previewKind === "video"
      ? `<video muted preload="metadata" playsinline tabindex="-1" aria-hidden="true"><source src="${esc(publicPath(listing.preview))}" type="${videoMime(listing.preview)}"></video>`
      : `<img src="${esc(publicPath(listing.preview))}" alt="">`;
  const search = [listing.title, listing.description, listing.creator.displayName, listing.type, ...listing.tags]
    .join(" ")
    .toLowerCase();
  return `<a class="card" href="${esc(pagePath(`listing/${listing.id}`))}" data-listing data-type="${esc(listing.type)}" data-price="${esc(String(listing.price))}" data-tags="${esc(listing.tags.join("|"))}" data-title="${esc(listing.title)}" data-search="${esc(search)}" data-order="${order}">
  <div class="card-media">${media}<span class="badge" data-type="${esc(listing.type)}">${esc(typeLabel(listing.type))}</span></div>
  <div class="card-body">
    <h3>${esc(listing.title)}</h3>
    <p class="byline">${avatarHtml(listing.creator, "mini")}<span>${esc(listing.creator.displayName)}</span></p>
    <p class="price">${esc(formatUsd(listing.price))}</p>
  </div>
</a>`;
}

function emptyMarket(level) {
  const tag = level === 2 ? "h2" : "h3";
  return `<div class="empty-panel">
  <${tag}>No listings yet.</${tag}>
  <p>Be one of the first creators.</p>
  <a class="btn" href="${esc(pagePath("become-a-creator"))}">Apply to sell</a>
</div>`;
}

function liveStrip(model) {
  const head = `<div class="section-head"><h2 id="live-heading">Live now</h2><a class="text-link" href="${esc(pagePath("live"))}">Live page</a></div>`;
  if (!model.liveCreators.length) {
    return `<section class="section" aria-labelledby="live-heading">${head}<p>No one is live right now.</p></section>`;
  }
  const chips = model.liveCreators
    .map((creator) => {
      const where = creator.live.kind === "x" ? "On X" : "On YouTube";
      return `<a class="live-chip" href="${esc(pagePath("live"))}">
        <span class="kicker"><span class="dot" aria-hidden="true"></span> Live</span>
        <strong>${esc(creator.displayName)}</strong>
        <span>${esc(creator.live.title)}</span>
        <span class="fine">${where}</span>
      </a>`;
    })
    .join("");
  return `<section class="section" aria-labelledby="live-heading">${head}<div class="live-strip">${chips}</div></section>`;
}

function heroBoard(model) {
  if (!model.listings.length) return "";
  const rows = model.listings
    .slice(0, 3)
    .map(
      (listing) => `<a class="board-row" href="${esc(pagePath(`listing/${listing.id}`))}">
        <span>${esc(listing.title)}</span>
        <strong>${esc(formatUsd(listing.price))}</strong>
      </a>`
    )
    .join("");
  return `<aside class="board" aria-label="On the market">
    <p class="kicker"><span class="mark" aria-hidden="true"></span> On the market</p>
    <div class="board-rows">${rows}</div>
    <a class="text-link" href="${esc(pagePath("browse"))}">Browse all listings</a>
  </aside>`;
}

function homePage(model) {
  const board = heroBoard(model);
  const market = model.listings.length
    ? `<div class="grid">${model.listings
        .slice(0, 6)
        .map((listing, index) => listingCard(listing, index))
        .join("")}</div>
      <p class="section-more"><a class="text-link" href="${esc(pagePath("browse"))}">Browse all listings</a></p>`
    : emptyMarket();
  const bandTitle = model.listings.length
    ? "Sell AI art and video on KaliCanvas."
    : "Be one of the first creators.";
  const body = `<section class="hero${board ? " has-board" : ""}">
  <div class="hero-copy">
    <p class="kicker"><span class="mark" aria-hidden="true"></span> Safe for work</p>
    <h1>AI art and video, paid straight to the maker.</h1>
    <p class="lede">KaliCanvas lists safe-for-work AI art and AI video from independent creators. You pay the creator with PayPal, Venmo, or Chime. The creator sends the file. KaliCanvas does not hold the money.</p>
    <div class="hero-actions">
      <a class="btn" href="${esc(pagePath("browse"))}">Browse listings</a>
      <a class="btn btn-ghost" href="${esc(pagePath("become-a-creator"))}">Become a creator</a>
    </div>
    <p class="fine"><a class="text-link" href="${esc(pagePath("rules"))}">Read the rules</a>. Creators must be 18 or older.</p>
  </div>
  ${board}
</section>
${liveStrip(model)}
<section class="section" aria-labelledby="market-heading">
  <div class="section-head"><h2 id="market-heading">On the market</h2></div>
  ${market}
</section>
<section class="section" aria-labelledby="buy-heading">
  <h2 id="buy-heading">How buying works</h2>
  <ol class="steps">
    <li><h3>Pick a listing</h3><p>Read the title, the preview, the price in USD, and who made it.</p></li>
    <li><h3>Pay that creator</h3><p>Use the PayPal, Venmo, or Chime button on the listing. The payment goes to that creator.</p></li>
    <li><h3>Get the file from the creator</h3><p>The creator delivers after payment. KaliCanvas does not store or send the sold files.</p></li>
  </ol>
</section>
<section class="band">
  <h2>${bandTitle}</h2>
  <p>If you make safe-for-work AI art or video and you are 18 or older, apply. Buyers pay you directly. KaliCanvas lists you after you are approved.</p>
  <div class="hero-actions">
    <a class="btn" href="${esc(pagePath("become-a-creator"))}">Apply to sell</a>
    <a class="btn btn-ghost" href="${esc(pagePath("rules"))}">Read the rules</a>
  </div>
</section>`;
  return shell({
    title: "KaliCanvas — AI art and video from independent creators",
    description:
      "KaliCanvas is a safe-for-work marketplace for AI-generated art and video. Creators set the price. You pay the creator directly with PayPal, Venmo, or Chime.",
    path: "",
    current: "home",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function filters(model) {
  const typeOptions = Object.entries(TYPE_LABELS)
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join("");
  const tagOptions = model.tags.map((tag) => `<option value="${esc(tag)}">${esc(tag)}</option>`).join("");
  return `<div class="filters" role="search">
  <label class="field"><span>Search</span><input id="q" type="search" autocomplete="off"></label>
  <div class="filter-row">
    <label class="field"><span>Type</span><select id="type"><option value="">All types</option>${typeOptions}</select></label>
    <label class="field"><span>Tag</span><select id="tag"><option value="">All tags</option>${tagOptions}</select></label>
    <label class="field"><span>Sort</span><select id="sort">
      <option value="listed">Listed order</option>
      <option value="price-asc">Price, low to high</option>
      <option value="price-desc">Price, high to low</option>
      <option value="name">Name</option>
    </select></label>
  </div>
  <div class="filter-row">
    <label class="field"><span>Minimum price (USD)</span><input id="min" type="number" min="0" max="100000" step="0.01" inputmode="decimal"></label>
    <label class="field"><span>Maximum price (USD)</span><input id="max" type="number" min="0" max="100000" step="0.01" inputmode="decimal"></label>
    <button type="button" class="btn btn-ghost" id="clear-filters">Clear</button>
  </div>
</div>
<p class="result-count" data-result-count aria-live="polite"></p>
<noscript><p class="fine">Filters run in the browser. With JavaScript off, every listing is shown.</p></noscript>`;
}

function browsePage(model) {
  const cards = model.listings.map((listing, index) => listingCard(listing, index)).join("");
  const results = model.listings.length
    ? `<div id="market" class="grid" data-market>${cards}</div>
       <p class="empty" data-empty-filter hidden>No listings match this search.</p>`
    : emptyMarket(2);
  const body = `<header class="page-intro">
  <p class="kicker"><span class="mark" aria-hidden="true"></span> Marketplace</p>
  <h1>Browse listings</h1>
  <p class="lede">AI-generated art, video, packs, and other work from KaliCanvas creators. You pay the creator directly.</p>
</header>
${filters(model)}
${results}`;
  return shell({
    title: "Browse listings — KaliCanvas",
    description: "Browse AI-generated art, video, packs, and other work listed on KaliCanvas. Filter by type, tag, and price.",
    path: "browse",
    current: "browse",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function livePlayer(creator) {
  const title = creator.live.title;
  if (creator.live.kind === "youtube" && creator.live.videoId) {
    const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(creator.live.videoId)}?rel=0`;
    return {
      youtube: true,
      html: `<div class="frame"><iframe src="${esc(src)}" title="${esc(`${title} by ${creator.displayName}`)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`,
    };
  }
  const onX = creator.live.kind === "x";
  const label = onX ? "Watch on X" : "Watch on YouTube";
  const detail = onX ? "Opens this livestream on X." : "Opens this livestream on YouTube.";
  return {
    youtube: false,
    html: `<a class="watch-card" href="${esc(creator.live.url)}" rel="noopener noreferrer" target="_blank"><span class="watch-kicker">${esc(label)}</span><span>${esc(detail)}<span class="sr-only"> Opens in a new tab.</span></span></a>`,
  };
}

function livePage(model) {
  let youtube = false;
  let list;
  if (!model.liveCreators.length) {
    list = `<div class="empty-panel"><h2>No one is live right now.</h2><p>When a creator is live on YouTube or X, the stream shows up here.</p></div>`;
  } else {
    list = model.liveCreators
      .map((creator) => {
        const player = livePlayer(creator);
        if (player.youtube) youtube = true;
        return `<article class="live-card">
          <p class="kicker"><span class="dot" aria-hidden="true"></span> Live now</p>
          <h2>${esc(creator.live.title)}</h2>
          <p class="byline">${avatarHtml(creator, "mini")}<a class="text-link" href="${esc(pagePath(`creator/${creator.id}`))}">${esc(creator.displayName)}</a></p>
          ${player.html}
        </article>`;
      })
      .join("");
  }
  const body = `<header class="page-intro">
  <p class="kicker"><span class="mark" aria-hidden="true"></span> Livestreams</p>
  <h1>Live</h1>
  <p class="lede">Creators who are live right now. A YouTube link with a video plays on this page. An X link opens on X.</p>
</header>
<div class="live-list">${list}</div>`;
  return shell({
    title: "Live — KaliCanvas",
    description: "Watch KaliCanvas creators who are live on YouTube or X.",
    path: "live",
    current: "live",
    body,
    youtube,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function paymentBlock(creator, price) {
  const buttons = [];
  if (creator.payments.paypal) {
    let href = `https://paypal.me/${encodeURIComponent(creator.payments.paypal)}`;
    if (typeof price === "number" && price > 0) href += `/${price.toFixed(2)}USD`;
    buttons.push(
      `<a class="btn" href="${esc(href)}" rel="noopener noreferrer" target="_blank">Pay with PayPal<span class="sr-only"> (opens in a new tab)</span></a>`
    );
  }
  if (creator.payments.venmo) {
    const href = `https://venmo.com/u/${encodeURIComponent(creator.payments.venmo)}`;
    buttons.push(
      `<a class="btn btn-ghost" href="${esc(href)}" rel="noopener noreferrer" target="_blank">Pay with Venmo<span class="sr-only"> (opens in a new tab)</span></a>`
    );
  }
  const chime = creator.payments.chime
    ? `<div class="chime">
        <p class="chime-label">Chime</p>
        <p class="chime-tag">$${esc(creator.payments.chime)}</p>
        <button type="button" class="btn btn-ghost" data-copy="$${esc(creator.payments.chime)}" data-copied="Copied">Copy $${esc(creator.payments.chime)}</button>
        <p class="fine">Chime is pay-a-person. Open the Chime app and send money to this handle. KaliCanvas does not process the payment.</p>
      </div>`
    : "";
  const any = buttons.length > 0 || chime;
  const priceHtml = typeof price === "number" ? `<p class="price-lg">${esc(formatUsd(price))}</p>` : "";
  const missing = any
    ? `<div class="pay-actions">${buttons.join("")}</div>${chime}`
    : `<p>This creator has not added PayPal, Venmo, or Chime yet.</p>`;
  return `<section class="pay" aria-label="Pay the creator">
    ${priceHtml}
    <p>You pay ${esc(creator.displayName)} directly. KaliCanvas does not hold the money. The creator delivers the file after payment.</p>
    ${missing}
    <p class="fine">Check the name in the payment app before you send money. KaliCanvas cannot reverse a payment.</p>
  </section>`;
}

function socialList(creator) {
  const links = SOCIALS.filter(([key]) => creator.socials[key]).map(([key, label]) => {
    return `<a href="${esc(creator.socials[key])}" rel="noopener noreferrer" target="_blank">${esc(label)}<span class="sr-only"> (opens in a new tab)</span></a>`;
  });
  if (!links.length) return "";
  return `<nav class="socials" aria-label="Social links">${links.join("")}</nav>`;
}

function reportLink(label, lines) {
  const href = mailto({
    email: SITE.email,
    subject: SITE.reportSubject,
    body: `${lines.join("\n")}\n\nWhat is wrong:\n`,
  });
  return `<p class="report"><a href="${esc(href)}">${esc(label)}</a></p>`;
}

function shareRow(url, title) {
  return `<div class="share-row">
    <button type="button" class="btn btn-ghost" data-copy="${esc(url)}" data-copied="Link copied">Copy link</button>
    <button type="button" class="btn btn-ghost" hidden data-share data-share-title="${esc(title)}" data-share-url="${esc(url)}">Share</button>
    <span class="sr-only" data-share-status role="status"></span>
  </div>`;
}

function creatorPage(creator, model) {
  const listings = model.listings.filter((listing) => listing.creatorId === creator.id);
  const cards = listings.length
    ? `<div class="grid">${listings.map((listing, index) => listingCard(listing, index)).join("")}</div>`
    : `<p>No listings from this creator yet.</p>`;
  const player = creator.live.isLive ? livePlayer(creator) : { html: "", youtube: false };
  const live = creator.live.isLive
    ? `<section class="live-card" aria-label="Livestream">
        <p class="kicker"><span class="dot" aria-hidden="true"></span> Live now</p>
        <h2>${esc(creator.live.title)}</h2>
        ${player.html}
      </section>`
    : "";
  const bio = creator.bio ? `<div class="prose">${paragraphs(creator.bio)}</div>` : `<p>This creator has not added a bio yet.</p>`;
  const page = `creator/${creator.id}`;
  const url = absolute(pagePath(page));
  const image = creator.avatar ? absolute(publicPath(creator.avatar)) : undefined;
  const body = `<header class="profile">
  ${avatarHtml(creator)}
  <div>
    <p class="kicker">Creator</p>
    <h1>${esc(creator.displayName)}</h1>
    ${bio}
    ${socialList(creator)}
  </div>
</header>
${live}
${paymentBlock(creator)}
<section class="section" aria-labelledby="creator-listings">
  <h2 id="creator-listings">Listings</h2>
  ${cards}
</section>
${shareRow(url, `${creator.displayName} — KaliCanvas`)}
${reportLink("Report this creator", [`Creator: ${creator.displayName}`, `Page: ${url}`, `Id: ${creator.id}`])}`;
  return shell({
    title: `${creator.displayName} — KaliCanvas`,
    description: creator.bio
      ? clip(creator.bio, 180)
      : `${creator.displayName} on KaliCanvas. Pay this creator directly for AI-generated work.`,
    path: page,
    current: "creator",
    body,
    youtube: player.youtube,
    image,
    imageAlt: creator.avatar ? `${creator.displayName} on KaliCanvas` : undefined,
  });
}

function listingPage(listing, model) {
  const creator = listing.creator;
  const page = `listing/${listing.id}`;
  const url = absolute(pagePath(page));
  const media =
    listing.previewKind === "video"
      ? `<video controls preload="metadata" playsinline aria-label="${esc(`Preview of ${listing.title} by ${creator.displayName}`)}"><source src="${esc(publicPath(listing.preview))}" type="${videoMime(listing.preview)}"></video>`
      : `<img src="${esc(publicPath(listing.preview))}" alt="${esc(`Preview of ${listing.title} by ${creator.displayName}`)}">`;
  const tags = listing.tags.length
    ? `<ul class="tags">${listing.tags
        .map(
          (tag) =>
            `<li><a href="${esc(`${pagePath("browse")}?tag=${encodeURIComponent(tag)}`)}">${esc(tag)}</a></li>`
        )
        .join("")}</ul>`
    : "";
  const more = model.listings.filter((item) => item.creatorId === creator.id && item.id !== listing.id);
  const moreHtml = more.length
    ? `<section class="section" aria-labelledby="more-heading"><h2 id="more-heading">More from ${esc(creator.displayName)}</h2><div class="grid">${more
        .map((item, index) => listingCard(item, index))
        .join("")}</div></section>`
    : "";
  const image = listing.previewKind === "image" ? absolute(publicPath(listing.preview)) : undefined;
  const videoMeta =
    listing.previewKind === "video"
      ? `<meta property="og:video" content="${esc(absolute(publicPath(listing.preview)))}">
<meta property="og:video:secure_url" content="${esc(absolute(publicPath(listing.preview)))}">
<meta property="og:video:type" content="${videoMime(listing.preview)}">`
      : "";
  const priceMeta = `<meta property="product:price:amount" content="${listing.price.toFixed(2)}">
<meta property="product:price:currency" content="USD">`;
  const body = `<nav class="crumbs" aria-label="Breadcrumb">
  <a href="${esc(pagePath("browse"))}">Browse</a>
  <span aria-hidden="true">/</span>
  <a href="${esc(`${pagePath("browse")}?type=${listing.type}`)}">${esc(typeLabel(listing.type))}</a>
  <span aria-hidden="true">/</span>
  <span aria-current="page">${esc(listing.title)}</span>
</nav>
<article class="listing">
  <div class="listing-media">${media}</div>
  <div class="listing-title">
    <p class="kicker">${esc(typeLabel(listing.type))}</p>
    <h1>${esc(listing.title)}</h1>
    <p class="byline">${avatarHtml(creator, "mini")}<a class="text-link" href="${esc(pagePath(`creator/${creator.id}`))}">${esc(creator.displayName)}</a></p>
  </div>
  <div class="listing-pay">
    ${paymentBlock(creator, listing.price)}
    ${shareRow(url, `${listing.title} — KaliCanvas`)}
  </div>
  <div class="listing-copy prose">
    ${paragraphs(listing.description)}
    ${tags}
    ${reportLink("Report this listing", [
      `Listing: ${listing.title}`,
      `Creator: ${creator.displayName}`,
      `Page: ${url}`,
      `Id: ${listing.id}`,
    ])}
  </div>
</article>
${moreHtml}`;
  return shell({
    title: `${listing.title} — KaliCanvas`,
    description: clip(listing.description, 180),
    path: page,
    current: "listing",
    body,
    image,
    imageAlt: `Preview of ${listing.title} by ${creator.displayName}`,
    extraHead: `${priceMeta}${videoMeta}`,
  });
}

function becomePage() {
  const action = `mailto:${SITE.email}?subject=${encodeURIComponent(SITE.applySubject)}`;
  const body = `<header class="page-intro">
  <p class="kicker"><span class="mark" aria-hidden="true"></span> Creators</p>
  <h1>Become a creator</h1>
  <p class="lede">Apply to sell AI-generated art and video on KaliCanvas. You must be 18 or older, and your work must follow the rules. This form opens an email to ${esc(SITE.email)}. KaliCanvas does not store the form on a server.</p>
</header>
<noscript>
  <p class="empty-panel">JavaScript is off, so the form cannot fill the email for you. Email <a href="${esc(action)}">${esc(SITE.email)}</a> with the subject “${esc(SITE.applySubject)}”.</p>
</noscript>
<form id="apply" class="apply" action="${esc(action)}" method="post" enctype="text/plain" data-email="${esc(SITE.email)}" data-subject="${esc(SITE.applySubject)}">
  <label class="field"><span>Your name</span><input id="name" name="name" type="text" autocomplete="name" maxlength="80" required></label>
  <label class="field"><span>Email</span><input id="email" name="email" type="email" autocomplete="email" maxlength="120" required></label>
  <label class="field"><span>PayPal.me name</span><input id="paypal" name="paypal" type="text" autocomplete="off" maxlength="50" spellcheck="false"></label>
  <label class="field"><span>Venmo username</span><input id="venmo" name="venmo" type="text" autocomplete="off" maxlength="50" spellcheck="false"></label>
  <label class="field"><span>Chime $Cashtag</span><input id="chime" name="chime" type="text" autocomplete="off" maxlength="40" spellcheck="false"></label>
  <label class="field"><span>YouTube link</span><input id="youtube" name="youtube" type="url" maxlength="200" spellcheck="false"></label>
  <label class="field"><span>X link</span><input id="x" name="x" type="url" maxlength="200" spellcheck="false"></label>
  <label class="field"><span>Other website or social link</span><input id="other" name="other" type="url" maxlength="200" spellcheck="false"></label>
  <label class="field"><span>Links to AI work you have made</span><textarea id="work" name="work" maxlength="400" required></textarea></label>
  <label class="field"><span>About the work you want to sell</span><textarea id="about" name="about" maxlength="400"></textarea></label>
  <div class="check"><input id="age-ok" name="age" type="checkbox" required><label for="age-ok">I am 18 or older.</label></div>
  <div class="check"><input id="rules-ok" name="rules" type="checkbox" required><label for="rules-ok">I have read the rules and I agree to follow them.</label></div>
  <p class="fine"><a class="text-link" href="${esc(pagePath("rules"))}">Read the rules</a></p>
  <button class="btn" type="submit">Email your application</button>
</form>
<div id="apply-ready" class="apply-ready" hidden>
  <h2>Your email draft is ready.</h2>
  <p>Send it to finish the application. Nothing is delivered until you send the email.</p>
  <p><a id="apply-mail" class="btn" href="${esc(action)}">Open the email draft</a></p>
  <label class="field"><span>Application text</span><textarea id="apply-text" readonly></textarea></label>
  <button type="button" class="btn btn-ghost" id="copy-application" data-copy="" data-copied="Copied">Copy application</button>
</div>`;
  return shell({
    title: "Become a creator — KaliCanvas",
    description: "Apply to sell AI-generated art and video on KaliCanvas. You must be 18 or older and follow the rules.",
    path: "become-a-creator",
    current: "become",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function rulesPage() {
  const report = mailto({
    email: SITE.email,
    subject: SITE.reportSubject,
    body: "Page:\n\nWhat is wrong:\n",
  });
  const body = `<header class="page-intro">
  <p class="kicker"><span class="mark" aria-hidden="true"></span> Safe for work</p>
  <h1>Rules</h1>
  <p class="lede">KaliCanvas is a safe-for-work marketplace for AI-generated work. Listings, profile images, bios, and livestreams all follow these rules. Katie Schley can remove work that breaks them.</p>
</header>
<div class="prose rules">
  <section>
    <h2>AI-generated content only</h2>
    <p>Sell work you made with AI tools. Do not list a photograph, scan, or recording that was not generated with AI. Your previews, titles, and livestreams count as the work.</p>
  </section>
  <section>
    <h2>No nudity or sexual content</h2>
    <p>No nudity. No sexual content. No content that is not safe for work. This covers art, video, packs, profile images, bios, and livestreams.</p>
  </section>
  <section>
    <h2>No real people without consent</h2>
    <p>Do not depict a real person unless that person has agreed. Do not publish a look-alike that a viewer could take as a real individual who did not consent.</p>
  </section>
  <section>
    <h2>No deepfakes</h2>
    <p>Do not publish deepfakes. Do not publish AI media that puts a real person's face or voice into a scene they did not take part in.</p>
  </section>
  <section>
    <h2>No copyrighted characters or brands</h2>
    <p>Do not use copyrighted characters, logos, or brands. Do not present someone else's name as if their work is yours. Prompts, titles, and previews must follow this rule.</p>
  </section>
  <section>
    <h2>Creators must be 18 or older</h2>
    <p>You must be 18 or older to sell on KaliCanvas. The application asks you to confirm that, and to agree to these rules.</p>
  </section>
  <section>
    <h2>Payments and files</h2>
    <p>KaliCanvas does not process payments and does not hold the money. Buyers pay the creator with PayPal, Venmo, or Chime. The creator delivers the file after payment. KaliCanvas does not store the sold files.</p>
  </section>
  <section>
    <h2>Livestreams</h2>
    <p>A livestream must follow the same rules. The live link can be YouTube Live or a live link on X.</p>
  </section>
  <section>
    <h2>How to report</h2>
    <p>On a listing, use Report this listing. You can also email <a href="${esc(report)}">${esc(SITE.email)}</a> with the page link and what is wrong.</p>
  </section>
</div>`;
  return shell({
    title: "Rules — KaliCanvas",
    description:
      "Rules for KaliCanvas: AI-generated content only, safe for work, no deepfakes, and no copyrighted characters or brands. Creators must be 18 or older.",
    path: "rules",
    current: "rules",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function faqPage() {
  const items = [
    [
      "How do I buy something?",
      "<p>Open a listing, read the description and the price, then pay the creator with the PayPal, Venmo, or Chime button on that page. The money goes to the creator. KaliCanvas does not take a fee, because it never handles the payment.</p>",
    ],
    [
      "When do I get the file?",
      "<p>The creator delivers the file after you pay. KaliCanvas does not store the sold files and cannot send them for the creator. Say how you want the file delivered in the note you send with the payment.</p>",
    ],
    [
      "Which payment buttons are on a listing?",
      "<p>Only the ones that creator added: PayPal, Venmo, Chime, or a mix of those. If a button is missing, that creator did not add that handle.</p>",
    ],
    [
      "How does Chime work here?",
      "<p>Chime is pay-a-person. KaliCanvas shows the creator's $Cashtag and a copy button. You open the Chime app and send the money yourself. KaliCanvas does not process the payment.</p>",
    ],
    [
      "Does KaliCanvas hold my money?",
      "<p>No. You pay the creator directly. KaliCanvas does not hold the money, does not offer refunds, and does not run a checkout.</p>",
    ],
    [
      "How do livestreams work?",
      `<p>A creator can list a YouTube Live link or an X live link. The <a href="${esc(pagePath("live"))}">Live page</a> shows creators who are marked live. YouTube streams play on the page when the link includes a video. X streams open on X.</p>`,
    ],
    [
      "How do I become a creator?",
      `<p>You must be 18 or older. Read the <a href="${esc(pagePath("rules"))}">rules</a>, then use <a href="${esc(pagePath("become-a-creator"))}">Become a creator</a>. That page opens an email to ${esc(SITE.email)}. Nothing is sent until you send the email. If you are approved, your profile and listings are added to the site.</p>`,
    ],
    [
      "How do I report a listing?",
      `<p>Use the report link on the listing, or email <a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a> with the page link and what is wrong.</p>`,
    ],
    [
      "What if the market looks empty?",
      `<p>KaliCanvas publishes only approved creators. If you do not see listings, none have been added yet. If you make safe-for-work AI art or video, you can <a href="${esc(pagePath("become-a-creator"))}">apply</a>.</p>`,
    ],
  ];
  const blocks = items
    .map(
      ([question, answer]) => `<details>
      <summary>${esc(question)}</summary>
      <div class="prose">${answer}</div>
    </details>`
    )
    .join("");
  const body = `<header class="page-intro">
  <p class="kicker"><span class="mark" aria-hidden="true"></span> Answers</p>
  <h1>FAQ</h1>
  <p class="lede">Buying, paying a creator, livestreams, and applications.</p>
</header>
<div class="faq">${blocks}</div>`;
  return shell({
    title: "FAQ — KaliCanvas",
    description: "Answers about buying, paying a creator, livestreams, and applying to sell on KaliCanvas.",
    path: "faq",
    current: "faq",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function termsPage() {
  const body = `<header class="page-intro">
  <p class="kicker">Effective December 14, 2026</p>
  <h1>Terms</h1>
  <p class="lede">These terms cover the website at ${esc(absolute(pagePath("")))} operated by ${esc(SITE.owner)}.</p>
</header>
<div class="prose">
  <h2>What KaliCanvas is</h2>
  <p>KaliCanvas is a directory. Creators list AI-generated work. Buyers pay creators directly through PayPal, Venmo, or Chime. KaliCanvas is not the seller, does not process the payment, does not hold the money, and does not deliver files.</p>
  <h2>Creators and buyers</h2>
  <p>Creators are responsible for their listings, their livestreams, their prices, and for sending files after payment. Buyers are responsible for reading the listing and for sending money only to the creator they mean to pay. Check the name in the payment app before you send money. KaliCanvas cannot reverse a payment.</p>
  <h2>Rules</h2>
  <p>Content on the site must follow the <a href="${esc(pagePath("rules"))}">rules</a>. ${esc(SITE.owner)} may remove a creator or a listing that breaks the rules, or for another reason, by updating the site.</p>
  <h2>No warranty</h2>
  <p>The site is provided as it is. To the extent the law allows, KaliCanvas is not liable for a creator's work, a missed delivery, a payment dispute, or a livestream.</p>
  <h2>Payment apps</h2>
  <p>PayPal, Venmo, and Chime have their own terms. Those terms are between you and that service.</p>
  <h2>Changes</h2>
  <p>These terms can be updated by publishing a new version on this page. The date at the top is the version you are reading.</p>
  <h2>Contact</h2>
  <p>Email <a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a>.</p>
</div>`;
  return shell({
    title: "Terms — KaliCanvas",
    description: "Terms for using KaliCanvas, run by Katie Schley. Buyers pay creators directly. KaliCanvas does not hold the money.",
    path: "terms",
    current: "terms",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function privacyPage() {
  const body = `<header class="page-intro">
  <p class="kicker">Effective December 14, 2026</p>
  <h1>Privacy</h1>
  <p class="lede">KaliCanvas does not ask you to create an account. It does not run a database of buyers, it does not use advertising trackers, and it does not set cookies.</p>
</header>
<div class="prose">
  <h2>Hosting</h2>
  <p>This is a static website hosted on GitHub Pages. GitHub may keep technical logs of requests to the site under <a href="https://docs.github.com/en/site-policy/privacy-policies/github-privacy-statement" rel="noopener noreferrer">GitHub's privacy statement</a>.</p>
  <h2>Creator applications</h2>
  <p>If you apply, you send an email to ${esc(SITE.email)}. ${esc(SITE.owner)} reads it. The email includes what you put in the form: your name, email address, payment handles, social links, and links to your work. It is used to decide whether to list you and, if you are approved, to add your public profile. Email ${esc(SITE.email)} if you want an application deleted before you are listed, or if you want a public profile taken down.</p>
  <h2>What is public</h2>
  <p>Approved profiles show the creator's name, bio, payment handles, social links, livestream link when they are live, and listings. Do not send a payment handle you do not want buyers to see. Creator email addresses are not published.</p>
  <h2>Payments</h2>
  <p>KaliCanvas never collects card numbers, bank logins, or payment details. If you pay a creator, you do that on PayPal, on Venmo, or in the Chime app, under that service's own privacy policy.</p>
  <h2>Livestreams</h2>
  <p>The Live page may embed a YouTube player when a creator's live link is a YouTube video. That player is loaded from YouTube and is covered by <a href="https://policies.google.com/privacy" rel="noopener noreferrer">YouTube's privacy policy</a>. X livestreams are links only. KaliCanvas does not embed X.</p>
  <h2>Reports</h2>
  <p>A report is an email to ${esc(SITE.email)}. It is read so the listing or creator can be reviewed.</p>
  <h2>Contact</h2>
  <p>Questions about privacy go to <a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a>.</p>
</div>`;
  return shell({
    title: "Privacy — KaliCanvas",
    description: "KaliCanvas does not run buyer accounts or a payment system. Read how creator applications and hosting work.",
    path: "privacy",
    current: "privacy",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function contactPage() {
  const general = mailto({
    email: SITE.email,
    subject: "KaliCanvas",
    body: "",
  });
  const report = mailto({
    email: SITE.email,
    subject: SITE.reportSubject,
    body: "Page:\n\nWhat is wrong:\n",
  });
  const apply = `mailto:${SITE.email}?subject=${encodeURIComponent(SITE.applySubject)}`;
  const body = `<header class="page-intro">
  <p class="kicker"><span class="mark" aria-hidden="true"></span> Email</p>
  <h1>Contact</h1>
  <p class="lede">${esc(SITE.owner)} reads mail for KaliCanvas. There is no phone line and no chat account.</p>
</header>
<div class="contact-grid">
  <article class="info-card">
    <h2>General</h2>
    <p>Questions about the site.</p>
    <a class="btn" href="${esc(general)}">Email ${esc(SITE.email)}</a>
  </article>
  <article class="info-card">
    <h2>Creator applications</h2>
    <p>Use the application page so the subject line is filled in, or email with the subject “${esc(SITE.applySubject)}”.</p>
    <a class="btn btn-ghost" href="${esc(pagePath("become-a-creator"))}">Become a creator</a>
    <p class="fine"><a href="${esc(apply)}">Open a blank application email</a></p>
  </article>
  <article class="info-card">
    <h2>Reports</h2>
    <p>Send the page link and what is wrong. Listing pages also have a report link.</p>
    <a class="btn btn-ghost" href="${esc(report)}">Report a problem</a>
  </article>
</div>`;
  return shell({
    title: "Contact — KaliCanvas",
    description: `Email ${SITE.owner} at ${SITE.email} about KaliCanvas.`,
    path: "contact",
    current: "contact",
    body,
    imageWidth: 1200,
    imageHeight: 630,
  });
}

function notFoundPage() {
  const body = `<header class="page-intro">
  <p class="kicker">404</p>
  <h1>That page is not on KaliCanvas.</h1>
  <p class="lede">The link may be mistyped, or the listing may have been removed.</p>
  <div class="hero-actions">
    <a class="btn" href="${esc(pagePath(""))}">Home</a>
    <a class="btn btn-ghost" href="${esc(pagePath("browse"))}">Browse listings</a>
    <a class="btn btn-ghost" href="${esc(pagePath("live"))}">Live</a>
  </div>
</header>`;
  return shell({
    title: "Page not found — KaliCanvas",
    description: "That page is not on KaliCanvas.",
    path: "",
    current: "missing",
    body,
    robots: "noindex",
    canonical: false,
  });
}

function renderPages(model) {
  const files = new Map();
  files.set("index.html", homePage(model));
  files.set("browse/index.html", browsePage(model));
  files.set("live/index.html", livePage(model));
  files.set("become-a-creator/index.html", becomePage());
  files.set("rules/index.html", rulesPage());
  files.set("faq/index.html", faqPage());
  files.set("terms/index.html", termsPage());
  files.set("privacy/index.html", privacyPage());
  files.set("contact/index.html", contactPage());
  files.set("404.html", notFoundPage());
  for (const creator of model.creators) {
    files.set(`creator/${creator.id}/index.html`, creatorPage(creator, model));
  }
  for (const listing of model.listings) {
    files.set(`listing/${listing.id}/index.html`, listingPage(listing, model));
  }
  return { files };
}

module.exports = { renderPages };
