// i18n for the whole app. ?lang=de loads locales/de.json. t("key", {vars}) fills {placeholders};
// for plurals, add key_one / key_other (and other CLDR forms) and pass {count}.
const lang = new URLSearchParams(location.search).get("lang") || "en";
const strings = await (await fetch(`locales/${lang}.json`)).json();
const plural = new Intl.PluralRules(lang === "xx" ? "en" : lang);
export const t = (key, vars = {}) => {
  const s = strings[key + "_" + plural.select(vars.count ?? 1)] ?? strings[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
};
document.documentElement.lang = lang;
for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);

export const members = [
  { name: "Asha Verma", email: "asha@lumen.example", role: "owner" },
  { name: "Daniel Krüger", email: "daniel@lumen.example", role: "admin" },
  { name: "Mei Tanaka", email: "mei@lumen.example", role: "member" },
];
