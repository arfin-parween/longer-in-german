#!/usr/bin/env node
// Render a page in English and in a longer language, at phone and desktop size, and list every place the
// longer text doesn't fit: clipped, cut off with "…", spilling out of its box, overlapping other text,
// pushing the page sideways. With a pseudo-locale (scripts/pseudo.mjs) it also lists text that never went
// through translation and sentences glued together from pieces.
//
//   node textcheck.mjs ./site/settings.html                         # rewrites the page's text in the browser
//   node textcheck.mjs ./site/settings.html --variant "?lang=xx"    # your app's pseudo-locale
//   node textcheck.mjs http://localhost:3000/en/billing --variant http://localhost:3000/de/billing
//
// Options:
//   --variant <url | ?query>   the translated page. Default: the page itself with every text node made
//                              30-60% longer and accented in the browser (layout problems only).
//   --viewport 390x844 --viewport 1280x800   (default: both)
//   --wait 800      ms to wait after load before measuring (for text rendered by JavaScript)
//   --json out.json
//   --shots dir     save a full-page screenshot of each version at each size
//
// Exit 1 when the variant has problems the English page doesn't. Needs Node 22+ and Chrome, Chromium or Edge.
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, rmSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, extname, dirname, basename, normalize, sep } from "node:path";
import { ACCENT, stretch, pseudoText } from "./pseudo.mjs";

const args = process.argv.slice(2);
function take(flag, many = false) {
  const out = [];
  for (let i = args.indexOf(flag); i >= 0; i = args.indexOf(flag)) out.push(args.splice(i, 2)[1]);
  return many ? out : out.at(-1);
}
const variantArg = take("--variant");
const viewportArgs = take("--viewport", true);
const wait = Number(take("--wait") ?? 800);
const jsonOut = take("--json");
const shotsDir = take("--shots");
const target0arg = args[0];
if (!target0arg) {
  console.error('usage: node textcheck.mjs <folder | file.html | url> [--variant "?lang=xx" | url] [--viewport WxH]');
  process.exit(2);
}
const [target, targetQuery = ""] = /^https?:\/\//i.test(target0arg) ? [target0arg, ""] : target0arg.split(/(?=\?)/);
// ---------------------------------------------------------------- serve a folder
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif",
  ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ttf": "font/ttf", ".ico": "image/x-icon", ".txt": "text/plain" };
let server = null;
let url = target;
if (!/^https?:\/\//i.test(target)) {
  const full = resolve(target);
  if (!existsSync(full)) { console.error("not found: " + target); process.exit(2); }
  const isDir = statSync(full).isDirectory();
  const root = isDir ? full : dirname(full);
  const page = isDir ? "index.html" : basename(full);
  server = createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html";
    const file = normalize(join(root, p));
    if (!file.startsWith(root + sep) && file !== root) { res.writeHead(403); return res.end(); }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-store" });
      res.end(body);
    } catch { res.writeHead(404); res.end("not found"); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/${page}${targetQuery}`;
}

// ---------------------------------------------------------------- browser
function findBrowser() {
  if (process.env.CHROME) return process.env.CHROME;
  const paths = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ];
  for (const p of paths) if (existsSync(p)) return p;
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"]) {
    try { return execSync(`command -v ${name}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch {}
  }
  return null;
}
const browserPath = findBrowser();
if (!browserPath) { console.error("textcheck: no Chrome, Chromium or Edge found. Set CHROME=/path/to/browser."); process.exit(2); }
const port = 9300 + Math.floor(Math.random() * 600);
const profile = mkdtempSync(join(tmpdir(), "longer-in-german-"));
const proc = spawn(browserPath, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function finish(code) {
  try { proc.kill(); } catch {}
  if (server) server.close();
  setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch {} ; process.exit(code); }, 400);
}

let target0;
for (let i = 0; i < 75 && !target0; i++) {
  try { target0 = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {}
  if (!target0) await sleep(200);
}
if (!target0) { console.error("textcheck: the browser did not start"); finish(2); }

const ws = new WebSocket(target0.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let nextId = 0;
const pending = new Map();
const listeners = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) for (const l of listeners) l(m);
};
const send = (method, params = {}) => new Promise((r) => { const id = ++nextId; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });

// ---------------------------------------------------------------- in-page code
const REWRITE = `(() => {
  const ACCENT = ${JSON.stringify(ACCENT)};
  ${stretch.toString()}
  ${pseudoText.toString()}
  const skip = (el) => !el || el.closest("script,style,noscript,template,svg,code,pre");
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  for (let n; (n = w.nextNode());) if (n.nodeValue.trim() && !skip(n.parentElement)) nodes.push(n);
  for (const n of nodes) n.nodeValue = pseudoText(n.nodeValue);
  for (const el of document.querySelectorAll("[placeholder]")) el.placeholder = pseudoText(el.placeholder);
  for (const el of document.querySelectorAll("input[type=submit], input[type=button]")) el.value = pseudoText(el.value);
})()`;

const DETECT = String.raw`(() => {
  const vw = window.__textcheck.width;
  const out = { issues: [], hardcoded: [], pieced: [], sideways: Math.max(0, document.documentElement.scrollWidth - vw) };
  const part = (e) => {
    let s = e.tagName.toLowerCase();
    if (e.id) return s + "#" + e.id;
    const c = [...e.classList].slice(0, 2);
    return c.length ? s + "." + c.join(".") : s;
  };
  const desc = (el) => (el.id || !el.parentElement || el.parentElement === document.body) ? part(el) : part(el.parentElement) + " > " + part(el);
  const path = (el) => { const p = []; for (let e = el; e && e !== document.body && e.parentElement; e = e.parentElement) p.unshift(e.tagName + ":" + [...e.parentElement.children].indexOf(e)); return p.join("/"); };
  const short = (t) => { t = t.replace(/\s+/g, " ").trim(); return t.length > 42 ? t.slice(0, 41) + "…" : t; };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const skip = (el) => !el || el.closest("script,style,noscript,template,svg,code,pre,[aria-hidden=true]");
  const add = (el, kind, detail, text) => out.issues.push({ key: path(el) + "|" + kind, el: desc(el), kind, detail, text: short(text ?? el.textContent) });

  // elements that hold text themselves
  const els = [], own = new Map();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    if (!n.nodeValue.trim() || skip(n.parentElement)) continue;
    const el = n.parentElement;
    if (!own.has(el)) { own.set(el, []); if (visible(el)) els.push(el); }
    own.get(el).push(n);
  }

  const textBox = (el) => {
    const r = document.createRange(); r.selectNodeContents(el);
    const rs = [...r.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
    if (!rs.length) return null;
    return { left: Math.min(...rs.map((x) => x.left)), right: Math.max(...rs.map((x) => x.right)),
             top: Math.min(...rs.map((x) => x.top)), bottom: Math.max(...rs.map((x) => x.bottom)) };
  };
  const inner = (a) => { const r = a.getBoundingClientRect(); return { left: r.left + a.clientLeft, right: r.left + a.clientLeft + a.clientWidth, top: r.top + a.clientTop, bottom: r.top + a.clientTop + a.clientHeight }; };

  for (const el of els) {
    const cs = getComputedStyle(el);
    const tb = textBox(el);
    if (!tb) continue;
    let flagged = false;
    if (cs.display !== "inline") {
      const ow = el.scrollWidth - el.clientWidth, oh = el.scrollHeight - el.clientHeight;
      const hidX = /hidden|clip/.test(cs.overflowX), hidY = /hidden|clip/.test(cs.overflowY);
      if (ow > 1 && hidX) { add(el, cs.textOverflow === "ellipsis" ? "truncated" : "clipped", "needs " + el.scrollWidth + " px, has " + el.clientWidth + " px"); flagged = true; }
      else if (oh > 1 && hidY) { add(el, cs.webkitLineClamp && cs.webkitLineClamp !== "none" ? "truncated" : "clipped", "needs " + el.scrollHeight + " px of height, has " + el.clientHeight + " px"); flagged = true; }
      else if (ow > 1 && cs.overflowX === "visible") { add(el, "spills out", "text runs " + ow + " px past its box"); flagged = true; }
      else if (oh > 1 && cs.overflowY === "visible") { add(el, "spills out", "text runs " + oh + " px below its box (fixed height " + el.clientHeight + " px)"); flagged = true; }
    }
    let scrolls = false;
    if (!flagged) {
      for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (/auto|scroll/.test(acs.overflowX) || /auto|scroll/.test(acs.overflowY)) { scrolls = a !== document.body; break; }
        if (/hidden|clip/.test(acs.overflowX) || /hidden|clip/.test(acs.overflowY)) {
          const ib = inner(a);
          const hid = Math.round(Math.max(tb.right - ib.right, ib.left - tb.left, /hidden|clip/.test(acs.overflowY) ? tb.bottom - ib.bottom : 0));
          if (hid > 1) { add(el, "clipped", "cut off by " + desc(a) + " (overflow: hidden), " + hid + " px hidden"); flagged = true; }
          break;
        }
      }
    }
    if (!flagged && !scrolls && (tb.right > vw + 1 || tb.left < -1)) add(el, "off screen", "ends " + Math.round(tb.right > vw ? tb.right - vw : -tb.left) + " px past the edge of the screen");
  }

  // form controls: placeholder, button value, selected option
  const canvas = document.createElement("canvas").getContext("2d");
  for (const el of document.querySelectorAll("input, textarea, select")) {
    if (!visible(el) || skip(el)) continue;
    const isBtn = /^(submit|button|reset)$/.test(el.type);
    const text = el.tagName === "SELECT" ? (el.selectedOptions[0]?.text || "") : isBtn ? el.value : (!el.value && el.placeholder) || "";
    if (!text.trim()) continue;
    const cs = getComputedStyle(el);
    canvas.font = cs.font;
    const need = Math.ceil(canvas.measureText(text).width);
    const has = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (el.tagName === "SELECT" ? 20 : 0);
    if (need > has + 1) add(el, "clipped", (el.tagName === "SELECT" ? "selected option" : isBtn ? "button text" : "placeholder") + " needs " + need + " px, has " + Math.round(has) + " px", text);
  }

  // overlapping text (own text lines of two unrelated elements)
  // only the visible part of each line counts: clip it by every ancestor with overflow other than visible
  const clipBox = (el) => {
    let c = { left: -1e9, right: 1e9, top: -1e9, bottom: 1e9 };
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const acs = getComputedStyle(a);
      if (acs.overflowX !== "visible" || acs.overflowY !== "visible") {
        const ib = inner(a);
        c = { left: Math.max(c.left, ib.left), right: Math.min(c.right, ib.right), top: Math.max(c.top, ib.top), bottom: Math.min(c.bottom, ib.bottom) };
      }
    }
    return c;
  };
  const lines = els.map((el) => {
    const rs = [], c = clipBox(el);
    for (const n of own.get(el)) {
      const r = document.createRange(); r.selectNodeContents(n);
      for (const x of r.getClientRects()) {
        const v = { left: Math.max(x.left, c.left), right: Math.min(x.right, c.right), top: Math.max(x.top, c.top), bottom: Math.min(x.bottom, c.bottom) };
        if (v.right - v.left > 0 && v.bottom - v.top > 0) rs.push(v);
      }
    }
    return { el, rs };
  });
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const A = lines[i], B = lines[j];
    if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
    let hit = false;
    for (const a of A.rs) { for (const b of B.rs) {
      const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ix > 2 && iy > 2) { hit = true; break; }
    } if (hit) break; }
    if (hit) add(A.el, "overlaps", "overlaps " + desc(B.el) + ' "' + short(B.el.textContent).slice(0, 24) + '"');
  }

  // with a pseudo-locale: text that never went through translation, and sentences built from pieces
  if (!window.__textcheck.rewritten && document.body.textContent.includes("⟦")) {
    let depth = 0;
    const w2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w2.nextNode());) {
      if (skip(n.parentElement)) continue;
      let outside = "";
      for (const ch of n.nodeValue) {
        if (ch === "⟦") depth++;
        else if (ch === "⟧") depth = Math.max(0, depth - 1);
        else if (!depth) outside += ch;
      }
      if (/[A-Za-z]{2,}/.test(outside) && visible(n.parentElement)) out.hardcoded.push({ el: desc(n.parentElement), text: short(outside) });
    }
    for (const el of document.querySelectorAll("[placeholder], input[type=submit], input[type=button], [title], [aria-label], img[alt]")) {
      for (const at of ["placeholder", "value", "title", "aria-label", "alt"]) {
        const v = el.getAttribute(at);
        if (v && /[A-Za-z]{2,}/.test(v) && !v.includes("⟦") && (at !== "value" || /submit|button/.test(el.type)))
          out.hardcoded.push({ el: desc(el) + " [" + at + "]", text: short(v) });
      }
    }
    const inlineOnly = (el) => [...el.querySelectorAll("*")].every((c) => /^inline/.test(getComputedStyle(c).display));
    for (const el of document.body.querySelectorAll("*")) {
      if (skip(el) || !visible(el)) continue;
      const k = (el.textContent.match(/⟦/g) || []).length;
      if (k >= 2 && inlineOnly(el) && !/^inline/.test(getComputedStyle(el).display))
        out.pieced.push({ el: desc(el), text: short(el.textContent), pieces: k });
    }
  }
  return JSON.stringify(out);
})()`;

// ---------------------------------------------------------------- run
async function render(u, w, h, rewrite, shot) {
  await send("Page.navigate", { url: "about:blank" });
  await sleep(100);
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
  let loaded = false;
  const onLoad = (m) => { if (m.method === "Page.loadEventFired") loaded = true; };
  listeners.push(onLoad);
  await send("Page.navigate", { url: u });
  const t0 = Date.now();
  while (!loaded && Date.now() - t0 < 30000) await sleep(50);
  listeners.splice(listeners.indexOf(onLoad), 1);
  await sleep(wait);
  if (rewrite) { await send("Runtime.evaluate", { expression: REWRITE }); await sleep(150); }
  await send("Runtime.evaluate", { expression: `window.__textcheck = { width: ${w}, rewritten: ${!!rewrite} }` });
  if (shot) {
    const m = await send("Page.getLayoutMetrics");
    const cs = m.result.cssContentSize || m.result.contentSize;
    const img = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: Math.max(w, Math.ceil(cs.width)), height: Math.ceil(cs.height), scale: 1 } });
    mkdirSync(shotsDir, { recursive: true });
    writeFileSync(join(shotsDir, shot), Buffer.from(img.result.data, "base64"));
  }
  const r = await send("Runtime.evaluate", { expression: DETECT, returnByValue: true });
  const v = r.result?.result?.value;
  if (typeof v !== "string") throw new Error("could not measure the page: " + JSON.stringify(r.result?.exceptionDetails?.exception?.description || r.result).slice(0, 300));
  return JSON.parse(v);
}

const viewports = (viewportArgs.length ? viewportArgs : ["390x844", "1280x800"]).map((v) => v.split("x").map(Number));
let variantUrl = url, variantName = "pseudo (every text 30-60% longer, rewritten in the browser)";
if (variantArg) {
  variantUrl = variantArg.startsWith("?") ? url.split("?")[0] + variantArg : new URL(variantArg, url).href;
  variantName = variantArg;
}
const ORDER = ["clipped", "truncated", "spills out", "overlaps", "off screen"];

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setCacheDisabled", { cacheDisabled: true });
  console.log(`${target0arg.replace(/\\/g, "/")}  vs  ${variantName}\n`);
  const report = [];
  let total = 0, baseTotal = 0;
  let textFindings = null;
  for (const [w, h] of viewports) {
    const base = await render(url, w, h, false, shotsDir && `${w}x${h}-english.png`);
    const vari = await render(variantUrl, w, h, !variantArg, shotsDir && `${w}x${h}-${variantArg ? variantArg.replace(/[^\w=-]+/g, "") : "pseudo"}.png`);
    const baseKeys = new Set(base.issues.map((x) => x.key));
    const fresh = vari.issues.filter((x) => !baseKeys.has(x.key)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
    const newSide = vari.sideways > base.sideways + 1 ? vari.sideways : 0;
    const n = fresh.length + (newSide ? 1 : 0);
    total += n;
    baseTotal += base.issues.length + (base.sideways ? 1 : 0);
    console.log(`${w}x${h}${w < 700 ? " (mobile)" : ""}:  ${n} problem${n === 1 ? "" : "s"} in the longer text` +
      (base.issues.length || base.sideways ? `  (English already has ${base.issues.length + (base.sideways ? 1 : 0)})` : ""));
    if (newSide) console.log(`  page scrolls sideways   the page is ${newSide} px wider than the screen`);
    for (const x of fresh) console.log(`  ${x.kind.padEnd(11)} ${(x.el + ' "' + x.text + '"').slice(0, 72).padEnd(72)} ${x.detail}`);
    if (base.issues.length || base.sideways) {
      console.log("  already broken in English (fix these too):");
      if (base.sideways) console.log(`    page scrolls sideways   the page is ${base.sideways} px wider than the screen`);
      for (const x of base.issues) console.log(`    ${x.kind.padEnd(11)} ${(x.el + ' "' + x.text + '"').slice(0, 70).padEnd(70)} ${x.detail}`);
    }
    console.log();
    report.push({ viewport: `${w}x${h}`, problems: fresh, sideways: newSide, baseline: base.issues });
    if (vari.hardcoded.length || vari.pieced.length) textFindings = vari;
  }
  if (textFindings) {
    const hc = [...new Map(textFindings.hardcoded.map((x) => [x.el + x.text, x])).values()];
    const pc = [...new Map(textFindings.pieced.map((x) => [x.el + x.text, x])).values()];
    if (hc.length) {
      console.log(`not translated: ${hc.length} (text on the page that isn't from the locale file)`);
      for (const x of hc) console.log(`  ${x.el.padEnd(34)} "${x.text}"`);
      console.log();
    }
    if (pc.length) {
      console.log(`sentences glued from pieces: ${pc.length} (word order and plurals can't be translated)`);
      for (const x of pc) console.log(`  ${x.el.padEnd(34)} "${x.text}"  (${x.pieces} pieces)`);
      console.log();
    }
    total += hc.length + pc.length;
    report.push({ hardcoded: hc, pieced: pc });
  }
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
  const also = baseTotal ? ` (plus ${baseTotal} already broken in English)` : "";
  console.log(total ? `BROKEN: ${total} problems that English doesn't have${also}. Translated users get a broken page.`
    : baseTotal ? `BROKEN: the longer text adds nothing new, but English itself has ${baseTotal} problems.`
    : "OK: the longer text fits everywhere, at every size.");
  finish(total || baseTotal ? 1 : 0);
} catch (err) {
  console.error("textcheck: " + err.message);
  finish(2);
}
