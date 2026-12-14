"use strict";

const fs = require("fs");
const path = require("path");

const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const VIDEO_EXT = new Set([".mp4", ".webm"]);
const LISTING_TYPES = new Set(["art", "video", "pack", "other"]);
const YT_ID = /^[A-Za-z0-9_-]{11}$/;

const SOCIAL_KEYS = ["website", "youtube", "x", "instagram", "facebook", "snapchat", "telegram"];

const SOCIAL_HOSTS = {
  youtube: ["youtube.com", "youtu.be", "youtube-nocookie.com"],
  x: ["x.com", "twitter.com"],
  instagram: ["instagram.com"],
  facebook: ["facebook.com", "fb.com"],
  snapchat: ["snapchat.com"],
  telegram: ["t.me", "telegram.me", "telegram.org"],
};

const CREATOR_KEYS = new Set(["id", "displayName", "bio", "avatar", "payments", "socials", "live"]);
const LISTING_KEYS = new Set(["id", "creatorId", "title", "type", "price", "preview", "description", "tags"]);
const PAYMENT_KEYS = new Set(["paypal", "venmo", "chime"]);
const LIVE_KEYS = new Set(["isLive", "url", "title"]);

function fail(message) {
  const error = new Error(message);
  error.isDataError = true;
  throw error;
}

function readJson(root, rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) fail(`Missing ${rel}`);
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    fail(`${rel} is not valid JSON. ${error.message}`);
  }
  if (!Array.isArray(parsed)) fail(`${rel} must be a list.`);
  return parsed;
}

function assertObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object.`);
}

function unknownKeys(value, allowed, label) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      if (key.toLowerCase() === "tiktok") fail("TikTok links are not allowed on KaliCanvas.");
      fail(`${label} has an unknown field "${key}".`);
    }
  }
}

function cleanText(value, label, { min = 0, max = 4000, allowEmpty = false } = {}) {
  if (typeof value !== "string") fail(`${label} must be text.`);
  const normalized = value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(normalized)) {
    fail(`${label} contains a hidden character.`);
  }
  const trimmed = normalized.trim();
  if (!allowEmpty && trimmed.length < Math.max(min, 1)) fail(`${label} is required.`);
  if (trimmed.length > max) fail(`${label} is too long. Keep it to ${max} characters.`);
  return trimmed;
}

function assertId(id, label) {
  if (typeof id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length < 2 || id.length > 40) {
    fail(
      `${label} must be 2 to 40 characters: lowercase letters, numbers, and hyphens, and it cannot start or end with a hyphen.`
    );
  }
}

function hostName(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    fail(`This link is not a valid web address: ${raw}`);
  }
  if (url.protocol !== "https:") fail(`Links must start with https:// (${raw})`);
  if (url.username || url.password) fail(`Remove the username from this link: ${raw}`);
  return url.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
}

function hostIs(hostname, allowed) {
  return allowed.some((item) => hostname === item || hostname.endsWith(`.${item}`));
}

function assertPublicHttps(raw, label) {
  const text = cleanText(raw, label, { max: 300 });
  const hostname = hostName(text);
  if (hostname === "tiktok.com" || hostname.endsWith(".tiktok.com")) {
    fail("TikTok links are not allowed on KaliCanvas.");
  }
  return text;
}

function youtubeId(raw) {
  const url = new URL(raw);
  const host = url.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "").replace(/^m\./, "");
  if (host === "youtu.be") {
    const id = (url.pathname.split("/").filter(Boolean)[0] || "").split("?")[0];
    return YT_ID.test(id) ? id : "";
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const watch = url.searchParams.get("v") || "";
    if (YT_ID.test(watch)) return watch;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && ["live", "embed", "shorts", "v"].includes(parts[0]) && YT_ID.test(parts[1])) {
      return parts[1];
    }
  }
  return "";
}

function classifyLiveUrl(raw) {
  const hostname = hostName(raw);
  if (hostIs(hostname, SOCIAL_HOSTS.youtube)) {
    return { kind: "youtube", videoId: youtubeId(raw) };
  }
  if (hostIs(hostname, SOCIAL_HOSTS.x)) {
    return { kind: "x", videoId: "" };
  }
  fail("A live link must be a YouTube Live link or an X live link.");
}

function paymentHandle(raw, kind, label) {
  if (raw == null) return "";
  if (typeof raw !== "string") fail(`${label} must be text.`);
  let value = raw.trim();
  if (!value) return "";
  value = value.replace(/^@+/, "");
  if (kind === "chime") value = value.replace(/^\$+/, "");
  const lowered = value.toLowerCase();
  if (
    lowered.startsWith("http://") ||
    lowered.startsWith("https://") ||
    lowered.includes("paypal.me/") ||
    lowered.includes("venmo.com/")
  ) {
    value = value.replace(/^https?:\/\/(www\.)?/i, "");
    if (kind === "paypal") value = value.replace(/^paypal\.me\//i, "");
    if (kind === "venmo") value = value.replace(/^(account\.)?venmo\.com\/(?:u\/)?/i, "");
    value = value.split(/[/?#]/)[0];
  }
  value = value.replace(/^@+/, "");
  if (kind === "chime") value = value.replace(/^\$+/, "");
  const pattern = kind === "chime" ? /^[A-Za-z0-9]{2,40}$/ : /^[A-Za-z0-9._-]{2,50}$/;
  if (!pattern.test(value)) {
    fail(`${label} should be the handle only, without a web address or spaces.`);
  }
  return value;
}

function mediaFile(root, rel, label, allowed) {
  if (typeof rel !== "string" || !rel.startsWith("media/") || rel.includes("..") || rel.includes("\\") || rel.includes("\0")) {
    fail(`${label} must be a file path inside media/, such as media/your-id/photo.png.`);
  }
  const ext = path.extname(rel).toLowerCase();
  if (!allowed.has(ext)) {
    const kinds = [...allowed].join(", ");
    fail(`${label} must use one of these file types: ${kinds}.`);
  }
  const abs = path.resolve(root, rel);
  const mediaRoot = path.resolve(root, "media");
  if (abs !== mediaRoot && !abs.startsWith(`${mediaRoot}${path.sep}`)) {
    fail(`${label} must stay inside the media folder.`);
  }
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) fail(`${label} file is missing: ${rel}`);
  if (fs.statSync(abs).size <= 0) fail(`${label} file is empty: ${rel}`);
  return rel;
}

function normalizeCreator(raw, index, root, seenIds) {
  const label = `Creator ${index + 1}`;
  assertObject(raw, label);
  unknownKeys(raw, CREATOR_KEYS, label);
  assertId(raw.id, `${label} id`);
  if (seenIds.has(raw.id)) fail(`Two creators use the id "${raw.id}".`);
  seenIds.add(raw.id);
  const displayName = cleanText(raw.displayName, `${label} display name`, { max: 80 });
  if (!/[\p{L}\p{N}]/u.test(displayName)) fail(`${label} display name needs a letter or a number.`);
  const bio = raw.bio == null ? "" : cleanText(raw.bio, `${label} bio`, { max: 1500, allowEmpty: true });
  let avatar = "";
  if (raw.avatar) avatar = mediaFile(root, raw.avatar, `${label} avatar`, IMAGE_EXT);

  const payments = { paypal: "", venmo: "", chime: "" };
  if (raw.payments != null) {
    assertObject(raw.payments, `${label} payments`);
    unknownKeys(raw.payments, PAYMENT_KEYS, `${label} payments`);
    payments.paypal = paymentHandle(raw.payments.paypal, "paypal", `${label} PayPal handle`);
    payments.venmo = paymentHandle(raw.payments.venmo, "venmo", `${label} Venmo handle`);
    payments.chime = paymentHandle(raw.payments.chime, "chime", `${label} Chime handle`);
  }

  const socials = {};
  if (raw.socials != null) {
    assertObject(raw.socials, `${label} socials`);
    unknownKeys(raw.socials, new Set(SOCIAL_KEYS), `${label} socials`);
    for (const key of SOCIAL_KEYS) {
      if (raw.socials[key] == null || raw.socials[key] === "") continue;
      const link = assertPublicHttps(raw.socials[key], `${label} ${key} link`);
      const hostname = hostName(link);
      if (key !== "website" && !hostIs(hostname, SOCIAL_HOSTS[key])) {
        fail(`${label} ${key} link must point at ${key === "x" ? "X" : key}.`);
      }
      socials[key] = link;
    }
  }

  const live = { isLive: false, url: "", title: "", kind: "", videoId: "" };
  if (raw.live != null) {
    assertObject(raw.live, `${label} live`);
    unknownKeys(raw.live, LIVE_KEYS, `${label} live`);
    if (typeof raw.live.isLive !== "boolean") fail(`${label} live.isLive must be true or false.`);
    live.isLive = raw.live.isLive;
    live.title = raw.live.title == null ? "" : cleanText(raw.live.title, `${label} live title`, { max: 140, allowEmpty: true });
    if (raw.live.url) {
      live.url = assertPublicHttps(raw.live.url, `${label} live link`);
      const classified = classifyLiveUrl(live.url);
      live.kind = classified.kind;
      live.videoId = classified.videoId;
    }
    if (live.isLive && !live.url) fail(`${label} is marked live but has no live link.`);
    if (live.isLive && !live.title) fail(`${label} is marked live but has no live title.`);
  }

  return { id: raw.id, displayName, bio, avatar, payments, socials, live };
}

function normalizeListing(raw, index, root, creatorsById, seenIds) {
  const label = `Listing ${index + 1}`;
  assertObject(raw, label);
  unknownKeys(raw, LISTING_KEYS, label);
  assertId(raw.id, `${label} id`);
  if (seenIds.has(raw.id)) fail(`Two listings use the id "${raw.id}".`);
  seenIds.add(raw.id);
  assertId(raw.creatorId, `${label} creatorId`);
  const creator = creatorsById.get(raw.creatorId);
  if (!creator) fail(`${label} points at creator "${raw.creatorId}", and that creator is not in creators.json.`);
  const title = cleanText(raw.title, `${label} title`, { max: 120 });
  if (typeof raw.type !== "string" || !LISTING_TYPES.has(raw.type)) {
    fail(`${label} type must be art, video, pack, or other.`);
  }
  if (typeof raw.price !== "number" || !Number.isFinite(raw.price)) {
    fail(`${label} price must be a number in USD, without a dollar sign and without quotes.`);
  }
  if (raw.price < 0 || raw.price > 100000) fail(`${label} price must be from 0 to 100000.`);
  const cents = Math.round(raw.price * 100);
  if (Math.abs(raw.price * 100 - cents) > 1e-6) fail(`${label} price must be in dollars and cents.`);
  const preview = mediaFile(root, raw.preview, `${label} preview`, new Set([...IMAGE_EXT, ...VIDEO_EXT]));
  const previewKind = VIDEO_EXT.has(path.extname(preview).toLowerCase()) ? "video" : "image";
  const description = cleanText(raw.description, `${label} description`, { max: 4000 });
  if (!Array.isArray(raw.tags)) fail(`${label} tags must be a list.`);
  if (raw.tags.length > 8) fail(`${label} can have up to 8 tags.`);
  const tags = [];
  const seenTags = new Set();
  raw.tags.forEach((tag, tagIndex) => {
    const text = cleanText(tag, `${label} tag ${tagIndex + 1}`, { max: 30 });
    if (!/^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(text)) {
      fail(`${label} tag "${text}" should be a short word or phrase.`);
    }
    const key = text.toLowerCase();
    if (seenTags.has(key)) fail(`${label} repeats the tag "${text}".`);
    seenTags.add(key);
    tags.push(text);
  });
  return {
    id: raw.id,
    creatorId: raw.creatorId,
    title,
    type: raw.type,
    price: cents / 100,
    preview,
    previewKind,
    description,
    tags,
    creator,
  };
}

function validate(creatorsRaw, listingsRaw, root) {
  const seenCreatorIds = new Set();
  const creators = creatorsRaw.map((creator, index) => normalizeCreator(creator, index, root, seenCreatorIds));
  const creatorsById = new Map(creators.map((creator) => [creator.id, creator]));
  const seenListingIds = new Set();
  const listings = listingsRaw.map((listing, index) =>
    normalizeListing(listing, index, root, creatorsById, seenListingIds)
  );
  const tagMap = new Map();
  for (const listing of listings) {
    for (const tag of listing.tags) {
      const key = tag.toLowerCase();
      if (!tagMap.has(key)) tagMap.set(key, tag);
    }
  }
  const tags = [...tagMap.values()].sort((a, b) => a.localeCompare(b));
  const liveCreators = creators.filter((creator) => creator.live.isLive);
  return { creators, listings, tags, liveCreators };
}

function loadModel(root) {
  return validate(readJson(root, "data/creators.json"), readJson(root, "data/listings.json"), root);
}

module.exports = {
  validate,
  loadModel,
  LISTING_TYPES,
  SOCIAL_KEYS,
};
