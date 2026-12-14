"use strict";

const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { build } = require("./build");

const ROOT = path.join(__dirname, "..");
const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}/KaliCanvas`;
const SHOTS = "/tmp/kalicanvas-shots";
const failures = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL ${message}`);
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        res.resume();
        resolve(res.statusCode);
      })
      .on("error", reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    } else if (message.method) {
      for (const listener of listeners) listener(message);
    }
  });
  function send(method, params = {}) {
    const msgId = ++id;
    return new Promise((resolve, reject) => {
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }
  return {
    send,
    on: (listener) => listeners.push(listener),
    close: () => ws.close(),
  };
}

function ignored(text, url) {
  const blob = `${text || ""} ${url || ""}`;
  return /mailto:|favicon\.ico|youtube\.com|googlevideo|gstatic|ytimg|no-such-page/i.test(blob);
}

async function openBrowser() {
  fs.rmSync("/tmp/kc-chrome", { recursive: true, force: true });
  const chrome = spawn(
    "google-chrome",
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--remote-debugging-port=9333",
      "--user-data-dir=/tmp/kc-chrome",
      "about:blank",
    ],
    { stdio: "ignore" }
  );
  let version;
  for (let i = 0; i < 40; i += 1) {
    try {
      version = await new Promise((resolve, reject) => {
        http
          .get("http://127.0.0.1:9333/json/version", (res) => {
            let body = "";
            res.on("data", (chunk) => {
              body += chunk;
            });
            res.on("end", () => resolve(JSON.parse(body)));
          })
          .on("error", reject);
      });
      break;
    } catch (error) {
      await sleep(150);
    }
  }
  if (!version) throw new Error("Chrome did not start.");
  const client = await connect(version.webSocketDebuggerUrl);
  await client.send("Target.setDiscoverTargets", { discover: true });
  const { targetId } = await client.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await client.send("Target.attachToTarget", { targetId, flatten: true });
  function send(method, params = {}) {
    return client.send("Target.sendMessageToTarget", {
      sessionId,
      message: JSON.stringify({ id: method, method, params }),
    });
  }
  return { chrome, browser: client, sessionId, targetId };
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const preview = spawn("node", ["scripts/preview.js"], { cwd: ROOT, stdio: "ignore" });
  let chrome;
  const errors = [];
  try {
    for (let i = 0; i < 40; i += 1) {
      try {
        if ((await httpGet(`${BASE}/`)) === 200) break;
      } catch (error) {
        await sleep(100);
      }
    }
    if ((await httpGet(`${BASE}/`)) !== 200) throw new Error("Preview server did not start.");
    if ((await httpGet(`${BASE}/no-such-page`)) !== 404) fail("Missing pages should return 404.");
    if ((await httpGet(`${BASE}/assets/styles.css`)) !== 200) fail("Stylesheet did not load.");

    const launched = await openBrowser();
    chrome = launched.chrome;
    const browser = launched.browser;
    const sessionId = launched.sessionId;

    function send(method, params = {}) {
      return browser.send("Target.sendMessageToTarget", {
        sessionId,
        message: JSON.stringify({ id: 1, method, params }),
      });
    }

    // Target.sendMessageToTarget does not return the inner result. Use a flat session via the page websocket instead.
    const list = await new Promise((resolve, reject) => {
      http
        .get("http://127.0.0.1:9333/json/list", (res) => {
          let body = "";
          res.on("data", (chunk) => {
            body += chunk;
          });
          res.on("end", () => resolve(JSON.parse(body)));
        })
        .on("error", reject);
    });
    const page = list.find((item) => item.type === "page" && item.webSocketDebuggerUrl);
    if (!page) throw new Error("No Chrome page target.");
    const client = await connect(page.webSocketDebuggerUrl);
    client.on((message) => {
      if (message.method === "Runtime.exceptionThrown") {
        const details = message.params.exceptionDetails || {};
        const text = (details.exception && details.exception.description) || details.text || "exception";
        if (!ignored(text, details.url)) errors.push(text);
      }
      if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
        const text = message.params.args.map((arg) => arg.value || arg.description || "").join(" ");
        if (!ignored(text, "")) errors.push(text);
      }
      if (message.method === "Log.entryAdded" && message.params.entry.level === "error") {
        const entry = message.params.entry;
        if (!ignored(entry.text, entry.url)) errors.push(`${entry.url || ""} :: ${entry.text}`);
      }
    });
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    await client.send("Log.enable");

    async function evaluate(expression) {
      const result = await client.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) {
        throw new Error(JSON.stringify(result.exceptionDetails));
      }
      return result.result.value;
    }

    async function go(urlPath) {
      const loaded = new Promise((resolve) => {
        const listener = (message) => {
          if (message.method === "Page.loadEventFired") {
            resolve();
          }
        };
        client.on(listener);
        setTimeout(resolve, 8000);
      });
      await client.send("Page.navigate", { url: `${BASE}${urlPath}` });
      await loaded;
      await sleep(250);
    }

    async function shot(name) {
      const result = await client.send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(SHOTS, name), Buffer.from(result.data, "base64"));
    }

    async function metrics(label) {
      const info = await evaluate(`(() => ({
        title: document.title,
        text: document.body.innerText,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        width: window.innerWidth
      }))()`);
      if (!info.title) fail(`${label} has an empty title.`);
      if (info.overflow > 1) fail(`${label} overflows by ${info.overflow}px at ${info.width}px.`);
      if (/tiktok/i.test(info.text)) fail(`${label} mentions TikTok.`);
      return info;
    }

    async function setSize(width, height, mobile) {
      await client.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
    }

    const pages = ["/", "/browse/", "/live/", "/become-a-creator/", "/rules/", "/faq/", "/terms/", "/privacy/", "/contact/", "/no-such-page"];
    await setSize(390, 844, true);
    for (const urlPath of pages) {
      await go(urlPath);
      const info = await metrics(`mobile ${urlPath}`);
      if (urlPath === "/") {
        if (!info.text.includes("No listings yet.")) fail("Home is missing the empty market.");
        if (!info.text.includes("Be one of the first creators.")) fail("Home is missing the first-creator line.");
        if (!info.text.includes("No one is live right now.")) fail("Home is missing the empty live line.");
        if (!info.text.includes("KaliCanvas does not hold the money.")) fail("Home is missing the money note.");
        await shot("home-mobile.png");
        const opened = await evaluate(`(() => {
          const menu = document.querySelector("details.menu");
          menu.open = true;
          const link = menu.querySelector("a");
          return { open: menu.open, text: link ? link.textContent : "" };
        })()`);
        if (!opened.open || !opened.text.includes("Browse")) fail("Mobile menu did not open.");
        await shot("menu-mobile.png");
      }
      if (urlPath === "/browse/") await shot("browse-mobile.png");
      if (urlPath === "/live/") await shot("live-mobile.png");
      if (urlPath === "/become-a-creator/") await shot("become-mobile.png");
      if (urlPath === "/rules/") await shot("rules-mobile.png");
      if (urlPath === "/no-such-page") {
        if (!info.text.includes("That page is not on KaliCanvas.")) fail("404 copy is missing.");
        await shot("missing-mobile.png");
      }
    }

    await setSize(1280, 900, false);
    await go("/");
    await metrics("desktop home");
    await shot("home-desktop.png");
    await go("/rules/");
    await shot("rules-desktop.png");
    await go("/faq/");
    const faq = await evaluate(`(() => {
      const item = document.querySelector(".faq details");
      item.open = true;
      return item.innerText.slice(0, 80);
    })()`);
    if (!faq.includes("How do I buy something?")) fail("FAQ did not open.");

    await go("/become-a-creator/");
    const draft = await evaluate(`(() => {
      const set = (id, value) => { document.getElementById(id).value = value; };
      set("name", "Nia Vale");
      set("email", "nia.vale@kalicanvas.test");
      set("paypal", "niavale");
      set("venmo", "niavale");
      set("chime", "NiaVale");
      set("youtube", "https://www.youtube.com/@niavale");
      set("x", "https://x.com/niavale");
      set("work", "https://kalicanvas.test/work");
      set("about", "Night paintings made with AI.");
      document.getElementById("age-ok").checked = true;
      document.getElementById("rules-ok").checked = true;
      document.getElementById("apply").requestSubmit();
      return true;
    })()`);
    if (!draft) fail("Application form did not submit.");
    await sleep(120);
    const application = await evaluate(`(() => {
      const text = document.getElementById("apply-text");
      const ready = document.getElementById("apply-ready");
      return { hidden: ready.hidden, value: text ? text.value : "" };
    })()`);
    if (!application || application.hidden) fail("Application draft stayed hidden.");
    if (!application.value.includes("Subject: KaliCanvas creator application")) fail("Application subject is wrong.");
    if (!application.value.includes("Name: Nia Vale")) fail("Application name is missing.");
    if (!application.value.includes("I confirm I am 18 or older.")) fail("Application age line is missing.");
    if (!application.value.includes("I agree to the KaliCanvas rules.")) fail("Application rules line is missing.");
    await shot("apply-ready-desktop.png");

    const creatorsPath = path.join(ROOT, "data", "creators.json");
    const listingsPath = path.join(ROOT, "data", "listings.json");
    const originalCreators = fs.readFileSync(creatorsPath);
    const originalListings = fs.readFileSync(listingsPath);
    const mediaDir = path.join(ROOT, "media", "nia-vale");
    try {
      fs.mkdirSync(mediaDir, { recursive: true });
      fs.copyFileSync("/tmp/tiny.png", path.join(mediaDir, "avatar.png"));
      fs.copyFileSync("/tmp/tiny.png", path.join(mediaDir, "night.png"));
      fs.copyFileSync("/tmp/tiny.webm", path.join(mediaDir, "loop.webm"));
      fs.writeFileSync(
        creatorsPath,
        `${JSON.stringify(
          [
            {
              id: "nia-vale",
              displayName: "Nia Vale",
              bio: "Local check only. Remove before publish.",
              avatar: "media/nia-vale/avatar.png",
              payments: { paypal: "niavale", venmo: "niavale", chime: "NiaVale" },
              socials: { x: "https://x.com/niavale" },
              live: {
                isLive: true,
                url: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
                title: "Studio night",
              },
            },
          ],
          null,
          2
        )}\n`
      );
      fs.writeFileSync(
        listingsPath,
        `${JSON.stringify(
          [
            {
              id: "night-window",
              creatorId: "nia-vale",
              title: "Night window",
              type: "art",
              price: 18,
              preview: "media/nia-vale/night.png",
              description: "A quiet window, generated with AI.",
              tags: ["neon", "night"],
            },
            {
              id: "desk-loop",
              creatorId: "nia-vale",
              title: "Desk loop",
              type: "video",
              price: 40,
              preview: "media/nia-vale/loop.webm",
              description: "A short generated loop.",
              tags: ["loop"],
            },
          ],
          null,
          2
        )}\n`
      );
      build();
      await setSize(1280, 900, false);
      await go("/");
      const home = await metrics("fixture home");
      if (!home.text.includes("Night window")) fail("Home did not show the temporary listing.");
      if (home.text.includes("No listings yet.")) fail("Home still shows the empty market after a listing was added.");
      await shot("home-with-listing.png");
      await go("/browse/");
      const filtered = await evaluate(`(() => {
        document.getElementById("type").value = "video";
        document.getElementById("type").dispatchEvent(new Event("change", { bubbles: true }));
        const cards = [...document.querySelectorAll("[data-listing]")];
        return cards.map((card) => ({ hidden: card.hidden, title: card.getAttribute("data-title") }));
      })()`);
      const visible = filtered.filter((card) => !card.hidden).map((card) => card.title);
      if (visible.length !== 1 || visible[0] !== "Desk loop") fail(`Type filter returned ${JSON.stringify(visible)}`);
      await shot("browse-filtered.png");
      await go("/listing/night-window/");
      const pay = await evaluate(`(() => ({
        paypal: document.querySelector('a[href*="paypal.me"]')?.href || "",
        venmo: document.querySelector('a[href*="venmo.com"]')?.href || "",
        chime: document.querySelector(".chime-tag")?.textContent || "",
        report: document.querySelector(".report a")?.href || ""
      }))()`);
      if (pay.paypal !== "https://paypal.me/niavale/18.00USD") fail(`PayPal link was ${pay.paypal}`);
      if (pay.venmo !== "https://venmo.com/u/niavale") fail(`Venmo link was ${pay.venmo}`);
      if (pay.chime !== "$NiaVale") fail(`Chime handle was ${pay.chime}`);
      if (!pay.report.startsWith("mailto:ktbug2024@gmail.com")) fail("Listing report link is wrong.");
      await metrics("listing");
      await shot("listing-desktop.png");
      await go("/creator/nia-vale/");
      await metrics("creator");
      await shot("creator-desktop.png");
      await go("/live/");
      const frame = await evaluate(`document.querySelector("iframe")?.src || ""`);
      if (frame !== "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?rel=0") fail(`Player src was ${frame}`);
      await metrics("live with player");
      await shot("live-with-player.png");
      await setSize(390, 844, true);
      await go("/listing/night-window/");
      await metrics("mobile listing");
      await shot("listing-mobile.png");
    } finally {
      fs.writeFileSync(creatorsPath, originalCreators);
      fs.writeFileSync(listingsPath, originalListings);
      fs.rmSync(mediaDir, { recursive: true, force: true });
      build();
    }

    await setSize(1280, 900, false);
    await go("/");
    const restored = await metrics("restored home");
    if (!restored.text.includes("No listings yet.")) fail("Empty market did not return after the temporary creator was removed.");
    if (restored.text.includes("Nia Vale")) fail("Temporary creator is still on the home page.");

    const realErrors = errors.filter((item) => !ignored(item, ""));
    for (const item of realErrors) fail(`Console: ${item}`);
  } finally {
    if (chrome) chrome.kill();
    preview.kill();
  }

  if (failures.length) {
    console.error(`${failures.length} smoke check(s) failed.`);
    process.exit(1);
  }
  console.log("Browser smoke passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
