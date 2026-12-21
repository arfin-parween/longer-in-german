#!/usr/bin/env node
// Make a pseudo-locale from your English strings: every string gets longer (like German), accented (so
// you can see it went through translation) and wrapped in ⟦ ⟧ (so you can see when its end is cut off).
//
//   node pseudo.mjs locales/en.json > locales/xx.json
//   node pseudo.mjs locales/en.json --expand 0.5 > locales/xx.json
//
// Works on nested JSON (i18next, vue-i18n, next-intl, react-intl, Angular JSON, Flutter ARB). Keeps
// placeholders and markup untouched: {name}, {{count}}, %s, %1$d, ${x}, <b>…</b>, and ICU messages
// such as {count, plural, one {# seat} other {# seats}} (only the text inside the cases changes).
// Keys starting with "@" (ARB metadata) are copied as they are.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const ACCENT = {
  a: "à", b: "ƀ", c: "ç", d: "ð", e: "é", f: "ƒ", g: "ĝ", h: "ĥ", i: "î", j: "ĵ", k: "ķ", l: "ļ", m: "ɱ",
  n: "ñ", o: "ô", p: "þ", q: "ǫ", r: "ŕ", s: "š", t: "ţ", u: "û", v: "ṽ", w: "ŵ", x: "ẋ", y: "ý", z: "ž",
  A: "À", B: "Ɓ", C: "Ç", D: "Ð", E: "É", F: "Ƒ", G: "Ĝ", H: "Ĥ", I: "Î", J: "Ĵ", K: "Ķ", L: "Ļ", M: "Ṁ",
  N: "Ñ", O: "Ô", P: "Þ", Q: "Ǫ", R: "Ŕ", S: "Š", T: "Ţ", U: "Û", V: "Ṽ", W: "Ŵ", X: "Ẋ", Y: "Ý", Z: "Ž",
};

// Longer the way translations are longer: short labels grow the most (Save -> Speichern), long sentences ~30%.
// Words get longer rather than more words, so long compound words that can't wrap (Benachrichtigungen) show up.
export function pseudoText(text, expand = null) {
  const s = stretch(text, expand);
  if (s === text) return text;
  const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
  return lead + "⟦" + s.trim() + "⟧" + trail;
}

// accent and lengthen, no brackets
export function stretch(text, expand) {
  const letters = (text.match(/[A-Za-z]/g) || []).length;
  if (!letters) return text;
  const f = expand ?? (letters <= 10 ? 0.6 : letters <= 20 ? 0.45 : letters <= 50 ? 0.35 : 0.3);
  let extra = Math.round(letters * f);
  const words = text.split(/([A-Za-z]+)/);
  const wordIdx = words.map((w, i) => (/^[A-Za-z]+$/.test(w) ? i : -1)).filter((i) => i >= 0);
  const share = wordIdx.map((i) => words[i].length);
  const total = share.reduce((x, y) => x + y, 0);
  wordIdx.forEach((i, n) => {
    const w = words[i];
    let add = n === wordIdx.length - 1 ? extra : Math.round((extra * w.length) / total);
    extra -= add;
    let out = "";
    const vowels = [...w].filter((c) => /[aeiouyAEIOUY]/.test(c)).length;
    for (const c of w) {
      out += ACCENT[c] || c;
      if (vowels && /[aeiouyAEIOUY]/.test(c)) {
        const k = Math.ceil(add / vowels);
        for (let j = 0; j < k && add > 0; j++, add--) out += ACCENT[c.toLowerCase()] || c;
      }
    }
    while (add-- > 0) out += ACCENT[w.at(-1).toLowerCase()] || w.at(-1);
    words[i] = out;
  });
  return words.join("");
}

// Transform only the human text of a message, leaving placeholders, markup and ICU syntax alone.
// The whole message is wrapped in one ⟦ ⟧ pair, so a sentence glued together from two messages shows two.
export function pseudoMessage(msg, expand = null) {
  const body = messageBody(msg, expand);
  if (body === msg) return msg;
  const lead = body.match(/^\s*/)[0], trail = body.match(/\s*$/)[0];
  return lead + "⟦" + body.trim() + "⟧" + trail;
}

function messageBody(msg, expand) {
  const out = [];
  let i = 0, buf = "";
  const flush = () => { if (buf) out.push(stretch(buf, expand)); buf = ""; };
  const simple = /^(\{\{\s*[\w.]+\s*\}\}|%(\d+\$)?[sdif@]|\$\{\w+\}|<\/?[a-zA-Z][^>]*>|&\w+;)/;
  while (i < msg.length) {
    const rest = msg.slice(i);
    const m = rest.match(simple);
    if (m) { flush(); out.push(m[0]); i += m[0].length; continue; }
    if (msg[i] === "{") { flush(); const end = icuEnd(msg, i); out.push(icu(msg.slice(i, end), expand)); i = end; continue; }
    buf += msg[i++];
  }
  flush();
  return out.join("");
}

function icuEnd(s, i) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "{") depth++;
    else if (s[j] === "}" && --depth === 0) return j + 1;
  }
  return s.length;
}

// {name} | {count, plural, one {# seat} other {# seats}} | {gender, select, ...} | {n, number}
function icu(block, expand) {
  const inner = block.slice(1, -1);
  const m = inner.match(/^\s*(\w+)\s*,\s*(plural|select|selectordinal)\s*,([\s\S]*)$/);
  if (!m) return block;
  let rest = m[3], out = `{${m[1]}, ${m[2]},`;
  let i = 0;
  while (i < rest.length) {
    const b = rest.indexOf("{", i);
    if (b < 0) { out += rest.slice(i); break; }
    out += rest.slice(i, b);
    const e = icuEnd(rest, b);
    out += "{" + messageBody(rest.slice(b + 1, e - 1), expand) + "}";
    i = e;
  }
  return out + "}";
}

function walk(v, expand, key = "") {
  if (typeof v === "string") return key.startsWith("@") ? v : pseudoMessage(v, expand);
  if (Array.isArray(v)) return v.map((x) => walk(x, expand));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k.startsWith("@") ? x : walk(x, expand, k)]));
  return v;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const ei = args.indexOf("--expand");
  const expand = ei >= 0 ? Number(args.splice(ei, 2)[1]) : null;
  if (!args[0] || args.includes("--help")) { console.error("usage: node pseudo.mjs en.json [--expand 0.4] > xx.json"); process.exit(args[0] ? 0 : 2); }
  const src = JSON.parse(readFileSync(args[0], "utf8"));
  process.stdout.write(JSON.stringify(walk(src, expand), null, 2) + "\n");
}
