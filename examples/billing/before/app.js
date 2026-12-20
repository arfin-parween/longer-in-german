// Tiny i18n: ?lang=de loads locales/de.json, every [data-i18n] element gets its string.
const lang = new URLSearchParams(location.search).get("lang") || "en";
const strings = await (await fetch(`locales/${lang}.json`)).json();
const t = (key) => strings[key] ?? key;

document.documentElement.lang = lang;
for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);

const seatsLeft = 3;
document.getElementById("seats").textContent = t("you_have") + " " + seatsLeft + " " + t("seats_left");
