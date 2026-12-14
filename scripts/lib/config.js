"use strict";

const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");

const SITE = {
  name: "KaliCanvas",
  owner: "Katie Schley",
  email: "ktbug2024@gmail.com",
  basePath: "/KaliCanvas",
  origin: "https://kaliwolf24.github.io",
  applySubject: "KaliCanvas creator application",
  reportSubject: "KaliCanvas report",
};

function pagePath(rel) {
  const clean = String(rel || "").replace(/^\/+|\/+$/g, "");
  return clean ? `${SITE.basePath}/${clean}/` : `${SITE.basePath}/`;
}

function publicPath(rel) {
  const clean = String(rel || "").replace(/^\/+/, "");
  return `${SITE.basePath}/${clean}`;
}

function absolute(sitePath) {
  return `${SITE.origin}${sitePath}`;
}

module.exports = {
  ROOT,
  SITE,
  pagePath,
  publicPath,
  absolute,
};
