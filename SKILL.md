---
name: longer-in-german
description: Make UIs survive translation. Use when building or reviewing any user interface that is or will be translated (i18n, l10n, localization, multilingual, i18next, react-intl, vue-i18n, next-intl, Angular i18n, Flutter ARB, gettext), when adding a new language, when writing buttons, tabs, labels, badges or table headers with fixed widths, and on "the German version looks broken", "text is cut off in French", "buttons overflow after translation", "some strings never got translated", or "the plural is wrong". Renders the page in English and in a pseudo-locale or real translation at phone and desktop size, and lists every label that is clipped, truncated, spilling out, overlapping or pushing the page sideways, plus strings that skip translation and sentences glued from pieces, before and after the fix.
---

# longer-in-german

English is short. German runs about 30% longer on average, and short labels much more: "Save" becomes "Speichern", "Notifications" becomes "Benachrichtigungen", one 18-letter word that can't wrap. French, Finnish, Russian and Portuguese are long too. A UI designed and checked in English has fixed-width tabs, buttons and labels that fit English exactly. Translated, the text gets clipped, spills into the next tab, or pushes the page sideways on a phone. Nobody on the team reads German, so nobody notices.

Two other bugs hide in English: strings that never went through the translation function (they stay English in every language), and sentences built by joining pieces (`t("you_have") + " " + n + " " + t("seats_left")`), which can't be translated because word order and plural forms differ between languages.

Scripts (Node 22+, no dependencies; `textcheck.mjs` needs Chrome, Chromium or Edge):
- `scripts/pseudo.mjs` makes a pseudo-locale from your English file: every string 30-60% longer, accented, in ⟦ ⟧.
- `scripts/textcheck.mjs` renders English and the longer version at 390x844 and 1280x800 and lists what breaks.

## Workflow

### 1. Measure

Quickest, any page (rewrites the text in the browser, layout problems only):

```bash
node scripts/textcheck.mjs ./site/billing.html
node scripts/textcheck.mjs http://localhost:3000/settings
```

With the app's own i18n (also finds untranslated strings and glued sentences):

```bash
node scripts/pseudo.mjs locales/en.json > locales/xx.json      # register "xx" as a locale in dev
node scripts/textcheck.mjs http://localhost:3000/settings --variant "http://localhost:3000/settings?lang=xx"
node scripts/textcheck.mjs ./dist/index.html --variant "?lang=xx"
```

And with a real translation if you have one: `--variant "?lang=de"` (or `/de/settings`). Add `--shots dir` to save screenshots of both versions at both sizes; look at them.

Problems, each only when English doesn't already have it:

| kind | meaning |
|---|---|
| `clipped` | text is wider or taller than its box and the overflow is hidden; part of it is simply missing |
| `truncated` | cut off with "…" (`text-overflow: ellipsis`, `line-clamp`) |
| `spills out` | text runs past its box (fixed width or height) into whatever is next to it |
| `overlaps` | visible text of two elements on top of each other |
| `off screen` / `page scrolls sideways` | text past the screen edge, the page wider than the phone |
| `not translated` | visible text, placeholder, `title`, `aria-label` or `alt` that isn't from the locale file (pseudo-locale only) |
| `glued from pieces` | one sentence made of two or more messages (pseudo-locale only) |

Run every page template. Run it on the pages with the most chrome first: navigation, settings, checkout, pricing, dialogs.

### 2. Fix the layout, not the text

| problem | fix |
|---|---|
| fixed `width` on tabs, buttons, badges, labels | `min-width` and padding; let the content set the width |
| row of buttons or tabs that can't fit | `flex-wrap: wrap`; or for tabs, a row that scrolls sideways (`overflow-x: auto`) |
| label column of fixed width | grid with `max-content` label column on wide screens, labels above inputs on narrow ones |
| fixed `height` on headings, cards, table headers | remove it, or `min-height` |
| absolutely positioned badge next to a title | put both in a flex row with `flex-wrap` and `gap` |
| long compound words in narrow columns | allow breaking: `overflow-wrap: break-word` (with `hyphens: auto` and the right `lang` attribute) as a last resort |
| icons or images with text baked in | real text |

Truncation with "…" is acceptable only for user content (a file name, a long title) with the full text available on hover or focus, never for a button, tab or label: "Änderungen …" doesn't tell anyone what the button does.

### 3. Fix the strings

- Every visible string through the translation function: text, placeholders, `title`, `aria-label`, `alt`, `<title>`, error messages, emails, toasts, dates and numbers (`Intl.DateTimeFormat`, `Intl.NumberFormat`).
- Whole sentences as one message with placeholders: `"seats_left": "You have {count} seats left"`. Never concatenate translated pieces.
- Plurals with the library's plural support (ICU `{count, plural, one {…} other {…}}`, i18next `_one`/`_other`, `Intl.PluralRules`). Many languages have more than two forms.
- Don't build strings from fragments in CSS (`content:`) or reuse a word in different contexts ("Open" the verb and "Open" the status need two keys).

Details per framework and language (RTL, CJK line breaking, German/Finnish/Russian expansion figures, pseudo-locale setup in i18next, react-intl, vue-i18n, next-intl, Angular, Rails, Django, Flutter) are in [references/i18n-layout.md](references/i18n-layout.md).

**Don't** call these fixes: `text-overflow: ellipsis` on buttons, tabs and labels (no overlap, nothing readable), a smaller `font-size` for German, asking translators for shorter words (they can't shorten "Benachrichtigungen" and shouldn't have to), or checking only the desktop width.

### 4. Run it again

Same commands, pseudo-locale and real translations, both sizes. Expect 0 problems, and look at the screenshots: the text must fit and the page must still look right.

### 5. Report

```
                         before                       first fix (ellipsis)          after
pseudo-locale, phone     8 (incl. sideways scroll)    7 truncated                   0
real German, phone       5 clipped/spilled/overlap    4 truncated "Änderungen …"    0
not translated           5                            5                             0
glued sentences          1                            1                             0
```

## Writing new UI

No fixed widths or heights on anything that holds translatable text; rows of controls wrap; every string through `t()` as a whole sentence. Run textcheck with the pseudo-locale before calling the page done.

## Scope

- Renders one page per run with Chrome; text rendered after `--wait` ms (default 800) is included. Pages behind a login: point it at a dev URL with a session, or at a static export.
- Layout checks work on any page. "Not translated" and "glued" need the app to render a pseudo-locale (step 1).
- RTL (Arabic, Hebrew) is a separate check: set `dir="rtl"` and look at the screenshots; the reference covers what to look for.
