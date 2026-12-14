"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");

const dist = path.join(__dirname, "..", "dist");
const port = Number(process.env.PORT || 4173);
const prefix = "/KaliCanvas";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".json": "application/json; charset=utf-8",
};

function contentType(file) {
  return types[path.extname(file).toLowerCase()] || "application/octet-stream";
}

function safeFile(rel) {
  const cleaned = rel.split("?")[0].split("#")[0];
  const decoded = decodeURIComponent(cleaned);
  const target = path.normalize(path.join(dist, decoded));
  if (target !== dist && !target.startsWith(`${dist}${path.sep}`)) return null;
  return target;
}

function sendFile(req, res, file) {
  const stat = fs.statSync(file);
  const type = contentType(file);
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
      res.end();
      return;
    }
    const start = match[1] === "" ? 0 : Number(match[1]);
    const end = match[2] === "" ? stat.size - 1 : Number(match[2]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= stat.size) {
      res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      "Content-Type": type,
      "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  if (req.method === "HEAD") res.end();
  else fs.createReadStream(file).pipe(res);
}

function sendMissing(res) {
  const file = path.join(dist, "404.html");
  const page = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.from("That page is not on KaliCanvas.");
  res.writeHead(404, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(page);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  if (url.pathname === "/") {
    res.writeHead(302, { Location: `${prefix}/` });
    res.end();
    return;
  }
  if (url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) {
    sendMissing(res);
    return;
  }
  let rel = url.pathname.slice(prefix.length);
  if (!rel || rel.endsWith("/")) rel = `${rel}index.html`;
  const file = safeFile(rel);
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    sendMissing(res);
    return;
  }
  sendFile(req, res, file);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`KaliCanvas is at http://127.0.0.1:${port}${prefix}/`);
});
