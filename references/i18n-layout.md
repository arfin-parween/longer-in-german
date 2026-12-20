# Translation and layout: details

## How much longer?

Rough expansion from English (varies with the text and the translator):

| English length | typical growth |
|---|---|
| 1-10 characters (buttons, tabs) | 100-200% |
| 11-20 | 80-100% |
| 21-30 | 60-80% |
| 31-50 | 40-60% |
| 51-70 | 30-40% |
| 70+ (sentences, paragraphs) | 30% |

German, Finnish, Dutch, Russian, Greek, French, Portuguese and Spanish all run long. German and Finnish also build long compound words that can't wrap at spaces: *Benachrichtigungseinstellungen*, *Umsatzsteuer-Identifikationsnummer*. Chinese, Japanese and Korean are shorter in characters but often need more height (larger glyphs, different line height), and break lines between almost any characters.

`scripts/pseudo.mjs` expands by 60% (up to 10 letters), 45% (up to 20), 35% (up to 50) and 30% after that, by lengthening words rather than adding words, so it reproduces long unbreakable words. Use `--expand 1.0` to test the worst case for very short labels.

## Setting up a pseudo-locale

Generate it from the source file: `node scripts/pseudo.mjs locales/en.json > locales/xx.json`. Then make the app accept `xx` in development only:

- **i18next / react-i18next / next-i18next**: add `xx` to `supportedLngs`, load `locales/xx.json`; plurals use `_one`/`_other` keys, which pseudo.mjs keeps.
- **react-intl / FormatJS**: messages are ICU; pseudo.mjs keeps `{count, plural, ...}` and changes only the case text. FormatJS also has `--pseudo-locale` options in its CLI.
- **vue-i18n**: add `xx` to `messages`; `{name}` and `@:linked` are left alone.
- **next-intl**: add `xx` to the locales list and a `messages/xx.json`.
- **Angular**: `ng extract-i18n`, then translate the XLF with a pseudo tool, or use JSON with `$localize` runtime loading.
- **Rails**: `config/locales/xx.yml` (convert JSON to YAML), `?locale=xx`.
- **Django / gettext**: `msgen` or `podebug` (translate-toolkit has `podebug --rewrite=xxx`, `--rewrite=unicode`).
- **Flutter ARB**: `app_xx.arb` from `app_en.arb`; keys starting with `@` are copied.
- **iOS / Android**: Xcode has "Double-Length Pseudolanguage" and "Accented Pseudolanguage" in the scheme options; Android has `en-XA` (accented, longer) and `ar-XB` (RTL) pseudo-locales when `pseudoLocalesEnabled true`.

Brackets ⟦ ⟧ around each message show three things at once: a missing closing bracket means the end is cut off, text without brackets wasn't translated, and two bracket pairs in one sentence mean it was glued together.

## Layout patterns that survive translation

- **Buttons**: `min-width` plus horizontal padding, never `width`. In a row: `display: flex; flex-wrap: wrap; gap`.
- **Tabs / segmented controls**: let them size to content; on narrow screens a scrollable row (`overflow-x: auto`, with a visible hint that it scrolls) or a select menu. Equal-width tabs only if the longest label in every language fits.
- **Forms**: `grid-template-columns: max-content 1fr` for labels beside inputs; one column below a breakpoint. Never `white-space: nowrap; overflow: hidden` on labels.
- **Cards and headings**: no fixed `height`; `min-height` if you need alignment.
- **Badges, pills, tags**: in the flow (flex with wrap), not absolutely positioned over a title.
- **Tables**: headers may wrap (`white-space: normal`); short codes stay `nowrap`.
- **Navigation**: test the menu with all items in the longest language; collapse to a menu earlier if needed.
- **Truncation**: only for user content, with the full text on hover/focus (`title` or a tooltip) and never on controls.
- **Icons**: put text next to icons, not inside fixed-size icon boxes.
- **Logical properties**: `margin-inline-start`, `padding-inline-end`, `inset-inline-start` instead of left/right, so RTL works without overrides.

## Strings

- One message per sentence, with named placeholders, so translators can reorder: `"{user} invited you to {project}"`.
- Plurals through the library. Polish and Russian have 3-4 forms, Arabic 6. `count === 1 ? "seat" : "seats"` is wrong in most languages.
- Gender and grammatical case: ICU `select`.
- Don't reuse one key for different meanings ("Open" as verb and as status), and don't split a sentence around a link: put the link markup in the message (`"Read the <a>terms</a>"`) with the library's rich text support.
- Numbers, dates, currencies, lists: `Intl.NumberFormat`, `Intl.DateTimeFormat`, `Intl.ListFormat`, `Intl.RelativeTimeFormat`. "₹1,499" is "1.499 ₹" in German.
- Text in images, SVGs, CSS `content:`, PDFs and emails needs translating too.
- Sorting and searching: `Intl.Collator`, not `<`.

## Right-to-left (Arabic, Hebrew, Persian, Urdu)

Set `<html dir="rtl" lang="ar">` and look at the screenshots (`--shots`): layout should mirror. Common breaks: `left`/`right` hard-coded in CSS, directional icons (arrows, chevrons, progress) not mirrored, numbers and Latin product names inside RTL text (use `<bdi>` or `unicode-bidi: isolate`), and text alignment fixed to `left`.

## Fonts

Check that the web font has the characters (German ß ä ö ü, Polish ł ż, Vietnamese stacked diacritics, Cyrillic, Greek). Missing glyphs fall back to another font with different metrics, which changes widths and line heights. Accented capitals (Ṁ, Ŕ in the pseudo-locale) need space above the line: a tight `line-height` with `overflow: hidden` clips them.
