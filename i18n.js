// Vertalingen via chrome.i18n (_locales/<taal>/messages.json).
// t(key, ...subs): vertaling opzoeken; ontbreekt hij, dan komt de sleutel terug zodat het gat zichtbaar is.
function t(key, ...subs) {
  const msg = chrome.i18n.getMessage(key, subs.map(String));
  return msg || key;
}

// Vertaalt de pagina aan de hand van data-i18n*-attributen. Alleen textContent/setAttribute, nooit innerHTML.
function applyI18n(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  const attrs = { "data-i18n-placeholder": "placeholder", "data-i18n-title": "title", "data-i18n-aria-label": "aria-label" };
  for (const [data, attr] of Object.entries(attrs)) {
    root.querySelectorAll(`[${data}]`).forEach((el) => { el.setAttribute(attr, t(el.getAttribute(data))); });
  }
}

document.documentElement.lang = chrome.i18n.getUILanguage();
applyI18n();
