# longer-in-german

**Day 22 of [30 Days of Claude Skills](https://github.com/arfin-parween/30-days-of-claude-skills)**

![Before and after: a billing settings page that is fine in English had 8 layout problems on a phone in a pseudo-locale, 5 in real German, 5 untranslated strings and a sentence glued from pieces; the usual ellipsis fix turned the German save button into "Änderungen ..."; after a flexible layout and moving every string into the locale files, 0 in every language at every size](assets/before-after.png)

You build the settings page in English. It looks great. Then it's translated:

- "Notifications" becomes **"Benachrichtigungen"**: one 18-letter word in an 88 px tab, spilling into "Sicherheit".
- "GST number" becomes **"Umsatzsteuer-Identifikationsnummer"**: 245 px of text in a 110 px label.
- "Save changes" becomes **"Änderungen speichern"**, clipped by its fixed-width button.

German runs about 30% longer than English, and short labels far more. French, Finnish, Russian and Portuguese are long too. Nobody on the team reads German, so nobody notices.

Two more bugs hide in English, where you can't see them:

- **strings that never go through translation**: they stay English in every language.
- **sentences glued from pieces**: `t("you_have") + " " + 3 + " " + t("seats_left")` can't be translated, because word order and plural forms differ between languages.

`longer-in-german` makes Claude **render the page in English and in a longer language, at phone and desktop size**, and list everything that breaks. Then it fixes the layout and the strings, and renders the page again.

## The demo

A billing settings page ([`before/`](examples/billing/before/index.html)) with a tiny i18n setup: `?lang=de` loads [`locales/de.json`](examples/billing/before/locales/de.json), a real German translation. In English it has no problems at either size.

![German on a phone: before, the tabs overlap and the labels and Save button are cut off; the first fix truncates them with "..."; after, labels go above the inputs and buttons wrap](assets/german-on-a-phone.png)

### 1. A pseudo-locale

[`scripts/pseudo.mjs`](scripts/pseudo.mjs) turns `en.json` into `xx.json`:

- every string 30-60% longer, by making the words longer, so long unbreakable words show up
- accented
- wrapped in ⟦ ⟧

It keeps `{placeholders}`, `{{count}}`, `%s`, `<b>markup</b>` and ICU plurals intact:

```
"Save changes"   ->  "⟦Šààṽéé çĥàààñĝééš⟧"
"Notifications"  ->  "⟦Ñôôţîîƒîîçààţîîôôñš⟧"
```

```
$ node scripts/pseudo.mjs examples/billing/before/locales/en.json > examples/billing/before/locales/xx.json
$ node scripts/textcheck.mjs examples/billing/before/index.html --variant "?lang=xx"

390x844 (mobile):  8 problems in the longer text
  page scrolls sideways   the page is 68 px wider than the screen
  clipped     div.field > label "⟦Ɓîîîļļîîñĝ ééɱààîļ⟧"                      needs 121 px, has 110 px
  clipped     div.field > label "⟦ĜŠŢţţ ñûûûɱƀééŕ⟧"                         needs 131 px, has 110 px
  clipped     div.actions > button.btn.primary "⟦Šààṽéé çĥàààñĝééš⟧"        needs 170 px, has 128 px
  spills out  nav.tabs > a.tab "⟦Ñôôţîîƒîîçààţîîôôñš⟧"                      text runs 49 px past its box
  spills out  nav.tabs > a.tab "⟦Šéééçûûŕîîţýý⟧"                            text runs 14 px past its box
  overlaps    nav.tabs > a.tab "⟦Ñôôţîîƒîîçààţîîôôñš⟧"                      overlaps nav.tabs > a.tab "⟦Šéééçûûŕîîţýý⟧"
  off screen  div.actions > button.btn "⟦Çàààñçééļļ þļàààñ⟧"                ends 53 px past the edge of the screen

1280x800:  6 problems in the longer text
  ...

not translated: 5 (text on the page that isn't from the locale file)
  section.card > p.price             "Pro ·"
  section.card > p.muted             "Changes apply from your next invoice."
  section.card > p.muted             "No invoices yet"
  input#email [placeholder]          "accounts@company.com"
  input#gst [placeholder]            "Optional"

sentences glued from pieces: 1 (word order and plurals can't be translated)
  p#seats                            "⟦Ýýôôû ĥààṽéé⟧ 3 ⟦šéééààţš ļéééƒţ⟧"  (2 pieces)

BROKEN: 20 problems that English doesn't have. Translated users get a broken page.
```

(Output shortened: the desktop list is cut, and the long lines are trimmed.)

Text without brackets never went through translation. Two bracket pairs in one sentence mean it was glued together.

### 2. The real German translation

```
$ node scripts/textcheck.mjs examples/billing/before/index.html --variant "?lang=de"

390x844 (mobile):  5 problems in the longer text
  clipped     div.field > label "Rechnungs-E-Mail-Adresse"                 needs 179 px, has 110 px
  clipped     div.field > label "Umsatzsteuer-Identifikationsnummer"       needs 245 px, has 110 px
  clipped     div.actions > button.btn.primary "Änderungen speichern"      needs 178 px, has 128 px
  spills out  nav.tabs > a.tab "Benachrichtigungen"                        text runs 44 px past its box
  overlaps    nav.tabs > a.tab "Benachrichtigungen"                        overlaps nav.tabs > a.tab "Sicherheit"
```

The pseudo-locale found every one of these before any translator was involved.

### The first fix: ellipsis

[`first-fix/`](examples/billing/first-fix/index.html) adds the usual CSS: `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` on tabs, labels and buttons.

```
390x844 (mobile):  4 problems in the longer text
  truncated   nav.tabs > a.tab "Benachrichtigungen"                        needs 132 px, has 88 px
  truncated   div.field > label "Rechnungs-E-Mail-Adresse"                 needs 179 px, has 110 px
  truncated   div.field > label "Umsatzsteuer-Identifikationsnummer"       needs 245 px, has 110 px
  truncated   div.actions > button.btn.primary "Änderungen speichern"      needs 178 px, has 128 px
```

**Nothing overlaps any more, so it looks fixed in a screenshot.** But the German user now sees a button labelled "Änderungen …" ("Changes …"), a tab called "Benachrich…", and two form fields whose labels end mid-word. The untranslated strings and the glued sentence are still there.

### The fix

[`after/`](examples/billing/after/index.html):

- **tabs** size to their text. On a phone the tab row scrolls sideways instead of cutting tabs off.
- **form labels** sit in a `max-content` column on desktop and above their inputs on a phone.
- **buttons** have `min-width` instead of `width`, and the row wraps.
- **heading and badge** share a flex row that wraps. Fixed heights are gone.
- **every visible string** is in the locale file, including the placeholders and the "Pro" price line.
- **the seats sentence** is one message with plural forms: `"seats_left_other": "You have {count} seats left"`, German `"Noch {count} Plätze frei"`, chosen with `Intl.PluralRules`.

```
$ node scripts/textcheck.mjs examples/billing/after/index.html --variant "?lang=de"
390x844 (mobile):  0 problems in the longer text
1280x800:  0 problems in the longer text
OK: the longer text fits everywhere, at every size.
```

| | before | first fix (ellipsis) | after |
|---|---|---|---|
| pseudo-locale, phone | **8** (incl. page scrolling sideways) | **7** truncated | 0 |
| pseudo-locale, desktop | **6** | **5** truncated | 0 |
| real German, phone / desktop | **5 / 5** clipped, spilled, overlapping | **4 / 4** truncated | 0 / 0 |
| strings not translated | **5** | **5** | 0 |
| sentences glued from pieces | **1** | **1** | 0 |
| English | 0 | 0 | 0 |

Layout is deterministic, so every run gives the same numbers.

Run it yourself (Node 22+ and Chrome, Chromium or Edge; nothing to install):

```bash
git clone https://github.com/arfin-parween/longer-in-german
cd longer-in-german
node scripts/textcheck.mjs examples/billing/before/index.html --variant "?lang=xx"   # or ?lang=de; or first-fix/, after/
node scripts/textcheck.mjs examples/billing/before/index.html                        # no i18n needed: rewrites the text in the browser
node scripts/textcheck.mjs examples/billing/before/index.html --variant "?lang=de" --shots shots/   # screenshots
```

## How it works

[`scripts/textcheck.mjs`](scripts/textcheck.mjs):

1. Serves the folder itself, or opens your dev server's URL.
2. Starts headless Chrome and renders the English page and the longer version at 390x844 and 1280x800, through the DevTools protocol.
3. The longer version is your `--variant` (a pseudo-locale or a real translation). Without one, every text node is rewritten in the browser, which finds layout problems in any page without touching your i18n.
4. Checks each element that holds text:
   - wider or taller than its box with the overflow hidden: **clipped**
   - cut off with an ellipsis or line clamp: **truncated**
   - running past a fixed width or height: **spills out**
   - visible text of two elements on top of each other: **overlaps**
   - past the screen edge outside a scroll area: **off screen**, plus the page scrolling sideways
5. Also checks placeholders, button values and selected options, measured with the element's own font.
6. Reports only what's new in the longer version. Problems English already has are listed separately, and they fail the check too.
7. With a pseudo-locale, follows the ⟦ ⟧ brackets through the document to find visible text, `placeholder`, `title`, `aria-label` and `alt` that skipped translation, and lines of text built from two or more messages.

Claude uses it to measure before touching anything. Then it fixes the layout, not the translations: no fixed widths and heights on text, rows that wrap, labels that move above inputs. Every string goes through `t()` as a whole sentence with plurals. Then it measures again. [The reference](references/i18n-layout.md) covers:

- expansion by string length
- setting up a pseudo-locale in i18next, react-intl, vue-i18n, next-intl, Angular, Rails, Django/gettext, Flutter, iOS and Android
- layout patterns that survive translation
- RTL and fonts

It triggers on UI work in translated apps, adding a language, and *"the German version looks broken"*, *"text is cut off in French"* or *"some strings never got translated"*.

## Install

**Claude Code** (all projects):

```bash
git clone https://github.com/arfin-parween/longer-in-german ~/.claude/skills/longer-in-german
```

For one project only, clone it into `.claude/skills/longer-in-german` inside that project. To update: `git -C ~/.claude/skills/longer-in-german pull`

**Claude.ai**: download the repo as a ZIP (Code → Download ZIP) and upload it under Settings → Capabilities → Skills.

## Requirements and limits

- Node 22+, no npm packages. `textcheck.mjs` needs Chrome, Chromium or Edge (set `CHROME=/path` if it isn't found).
- One page per run. Run it on each template, especially navigation, settings, checkout, pricing and dialogs.
- "Not translated" and "glued" need the app to render the pseudo-locale. The layout checks work on any page.
- It checks what's rendered after `--wait` ms (default 800). Menus, dialogs and hover states must be open in the URL you give it.
- RTL needs a look at the screenshots (`--shots`). The reference lists what to check.

## Contributing

Contributions are welcome, including your first one. [CONTRIBUTING.md](CONTRIBUTING.md) shows how to set up and check a change.

## License

MIT
