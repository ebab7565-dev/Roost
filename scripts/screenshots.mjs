#!/usr/bin/env node
/**
 * Visual verification screenshots without Playwright/Puppeteer downloads:
 * drives a locally installed Chrome/Chromium over the DevTools Protocol
 * (Node >= 20 global WebSocket + fetch, zero dependencies).
 *
 * Playwright was deliberately not added: its browser download is ~150 MB+
 * and CI has no browser-install step, so it would bloat the repo and still
 * not run in CI. API-level integration tests cover the flows in CI; this
 * script covers desktop/mobile rendering locally.
 *
 * Usage:
 *   NESTEGG_ALLOW_DEV_MODERATION=1 npm run dev   # in another terminal
 *   CHROME_BIN=/path/to/chrome node scripts/screenshots.mjs [outDir] [baseUrl]
 * No Chrome installed? Fetch a headless shell outside the repo, e.g.
 *   npx -y @puppeteer/browsers install chrome-headless-shell@stable --path /tmp/nestegg-browsers
 * then point CHROME_BIN at the printed binary.
 * Defaults: outDir=./screenshots baseUrl=http://localhost:3000
 * Reports horizontal overflow per page/viewport and exits non-zero on any.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = process.argv[2] ?? "screenshots";
const baseUrl = (process.argv[3] ?? "http://localhost:3000").replace(/\/$/, "");
const chromeBin = process.env.CHROME_BIN ??
  ["/usr/bin/chromium", "/usr/bin/chromium-browser",
   "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find(p => existsSync(p));
if (!chromeBin) {
  console.error("No Chrome/Chromium found. Set CHROME_BIN=/path/to/chrome.");
  process.exit(2);
}
const PAGES = [
  ["home", "/"], ["search", "/search?illustrative=1"], ["post", "/post"],
  ["moderate", "/moderate"], ["wanted", "/wanted"], ["shortlist", "/shortlist"], ["compare", "/compare"],
  ["capture", "/capture"], ["site-details", "/site-details"],
];
const VIEWPORTS = [
  ["desktop", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }],
  ["mobile", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }],
];

const port = 9333;
const chrome = spawn(chromeBin, [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars",
  // Sandboxed VMs may only reach the internet (e.g. Wikimedia photos) via a
  // proxy; real browsers load the same URLs directly.
  ...(process.env.CHROME_PROXY ? [`--proxy-server=${process.env.CHROME_PROXY}`,
    "--proxy-bypass-list=localhost;127.0.0.1"] : []),
  `--user-data-dir=/tmp/nestegg-screenshots-profile-${process.pid}`,
  `--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1",
  "about:blank",
], { stdio: "ignore" });

async function waitForDebugger() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await r.json();
      const page = targets.find(t => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error("Chrome DevTools endpoint did not come up");
}

let msgId = 0;
const pending = new Map();
function cdp(ws, method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

try {
  const wsUrl = await waitForDebugger();
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  };
  await cdp(ws, "Page.enable");
  await cdp(ws, "Runtime.enable");
  mkdirSync(outDir, { recursive: true });
  let failures = 0;
  for (const [vpName, vp] of VIEWPORTS) {
    await cdp(ws, "Emulation.setDeviceMetricsOverride", vp);
    for (const [name, path] of PAGES) {
      await cdp(ws, "Page.navigate", { url: `${baseUrl}${path}` });
      if (name === "shortlist" || name === "compare") {
        await new Promise(r => setTimeout(r, 600));
        await cdp(ws, "Runtime.evaluate", { expression:
          `localStorage.setItem("nestegg-shortlist", JSON.stringify(["seed-clayton-room","seed-huntingdale-sublet","seed-oakleigh-transfer"]));
           localStorage.setItem("nestegg-compare", JSON.stringify(["seed-clayton-room","seed-huntingdale-sublet"]));
           location.reload()`, returnByValue: true });
      }
      await new Promise(r => setTimeout(r, 1800)); // hydration + data fetch
      const metrics = await cdp(ws, "Runtime.evaluate", {
        expression: `({ innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth,
                       title: document.title, h1: document.querySelector('h1')?.textContent ?? '' })`,
        returnByValue: true,
      });
      const m = metrics.result.value;
      const overflow = m.scrollWidth > vp.width + 1 || m.innerWidth > vp.width + 1;
      if (overflow) failures++;
      const shot = await cdp(ws, "Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      const file = join(outDir, `${name}-${vpName}.png`);
      writeFileSync(file, Buffer.from(shot.data, "base64"));
      console.log(`${file}  ${vp.width}x${vp.height}  scrollWidth=${m.scrollWidth} innerWidth=${m.innerWidth}` +
        `${overflow ? "  OVERFLOW" : ""}  h1="${m.h1}"`);
    }
  }
  ws.close();
  if (failures) { console.error(`${failures} page/viewport(s) overflow horizontally`); process.exit(1); }
  console.log("No horizontal overflow on any page/viewport.");
} finally {
  chrome.kill();
}
