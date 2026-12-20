// ?lang=de loads locales/de.json and fills every [data-i18n] element.
const lang = new URLSearchParams(location.search).get("lang") || "en";
const strings = await (await fetch(`locales/${lang}.json`)).json();
export const t = (key) => strings[key] ?? key;
document.documentElement.lang = lang;
for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
