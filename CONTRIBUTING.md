# Contributing

Thanks for helping out! First-time contributors are welcome.

## Pick something to work on

- Look for issues labelled [`good first issue`](https://github.com/arfin-parween/longer-in-german/issues?q=is%3Aopen+label%3A%22good+first+issue%22) or [`help wanted`](https://github.com/arfin-parween/longer-in-german/issues?q=is%3Aopen+label%3A%22help+wanted%22). If there are none, open one with your idea or the bug you found.
- Comment on the issue before you start, so two people don't do the same work.
- For anything bigger than a small fix, wait for an answer before you write the code.

## Set up

You need Node 22 or newer and Chrome or Edge. There's nothing to install. Fork the repo on GitHub, then:

```bash
git clone https://github.com/<your-username>/longer-in-german
cd longer-in-german
git switch -c my-change
```

## Check your change

The example has a broken version and a fixed one. Run the check on both, each time from the top folder of the repo.

The broken version:

```bash
node scripts/textcheck.mjs examples/billing/before/index.html --variant "?lang=de"
```

You should see `BROKEN: 10 problems that English doesn't have`.

The fixed version:

```bash
node scripts/textcheck.mjs examples/billing/after/index.html --variant "?lang=de"
```

You should see `OK: the longer text fits everywhere, at every size`.

Then run `git status` to confirm that only the files you meant to change have changed.

## Open a pull request

- Keep each PR to one fix or feature.
- Write `Fixes #<issue number>` in the description if it closes an issue.
- Say what you changed and paste the last lines of both checks.
- If you change an option or the output, update `SKILL.md` and `README.md` too.

## Guidelines

- `pseudo.mjs` must leave placeholders and markup untouched: `{name}`, `%s`, `<b>`, ICU messages.
- The scripts use only what comes with Node. Please don't add dependencies.
- Keep it working on Windows, macOS and Linux.

## Where things are

| Path | What it is |
|---|---|
| `SKILL.md` | The instructions Claude follows |
| `scripts/textcheck.mjs` | Loads a page with longer text and finds what gets cut off |
| `scripts/pseudo.mjs` | Makes test translations that are longer than English |
| `references/` | Details Claude reads when it needs them |
| `examples/billing` | The demo from the README |
| `evals/` | Test cases for the skill itself |
