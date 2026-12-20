// Tiny i18n: ?lang=de loads locales/de.json. Every visible string comes from the locale file,
// including placeholders, and whole sentences are one message with {placeholders} and plural forms.
const lang = new URLSearchParams(location.search).get("lang") || "en";
const strings = await (await fetch(`locales/${lang}.json`)).json();
const plural = new Intl.PluralRules(lang === "xx" ? "en" : lang);
const t = (key, vars = {}) => {
  let s = strings[key + "_" + plural.select(vars.count ?? 1)] ?? strings[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
};

document.documentElement.lang = lang;
for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
for (const el of document.querySelectorAll("[data-i18n-placeholder]")) el.placeholder = t(el.dataset.i18nPlaceholder);

const seatsLeft = 3;
document.getElementById("seats").textContent = t("seats_left", { count: seatsLeft });
