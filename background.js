// TLDR – service worker
// Drie manieren om een samenvatting te starten:
//  1. "tldr/https://site.nl/artikel" in de adresbalk  -> redirect-regel (http://tldr/...)
//  2. Als Chrome dat als zoekopdracht naar Google stuurt -> redirect-regel op google.*/search?q=tldr/...
//  3. "tldr" + spatie/Tab + URL in de adresbalk       -> omnibox-keyword
//  (+ klik op het extensie-icoon = huidige pagina samenvatten)

const summaryUrl = (target) =>
  chrome.runtime.getURL("summary.html") + "?u=" + encodeURIComponent(target);

async function installRules() {
  const base = `chrome-extension://${chrome.runtime.id}/summary.html?u=`;
  const rules = [
    {
      id: 1,
      priority: 1,
      action: { type: "redirect", redirect: { regexSubstitution: base + "\\1" } },
      condition: {
        regexFilter: "^https?://tldr/(.+)$",
        resourceTypes: ["main_frame"]
      }
    },
    {
      id: 2,
      priority: 1,
      action: { type: "redirect", redirect: { regexSubstitution: base + "\\1" } },
      condition: {
        regexFilter: "^https://www\\.google\\.[a-z.]+/search\\?(?:[^#]*&)?q=tldr(?:%2F|/)([^&#]+).*$",
        isUrlFilterCaseSensitive: false,
        resourceTypes: ["main_frame"]
      }
    },
    {
      id: 3,
      priority: 1,
      action: { type: "redirect", redirect: { regexSubstitution: base + "\\1" } },
      condition: {
        regexFilter: "^https://(?:www\\.)?bing\\.com/search\\?(?:[^#]*&)?q=tldr(?:%2F|/)([^&#]+).*$",
        isUrlFilterCaseSensitive: false,
        resourceTypes: ["main_frame"]
      }
    },
    {
      id: 4,
      priority: 1,
      action: { type: "redirect", redirect: { regexSubstitution: base + "\\1" } },
      condition: {
        regexFilter: "^https://duckduckgo\\.com/\\?(?:[^#]*&)?q=tldr(?:%2F|/)([^&#]+).*$",
        isUrlFilterCaseSensitive: false,
        resourceTypes: ["main_frame"]
      }
    }
  ];
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: rules.map((r) => r.id),
    addRules: rules
  });
}

chrome.runtime.onInstalled.addListener(async (details) => {
  await installRules();
  if (details.reason === "install") chrome.runtime.openOptionsPage();
});
chrome.runtime.onStartup.addListener(installRules);

// Omnibox: "tldr" + spatie + URL
chrome.omnibox.setDefaultSuggestion({
  description: chrome.i18n.getMessage("extOmniboxDefault")
});
chrome.omnibox.onInputEntered.addListener((text, disposition) => {
  const url = summaryUrl(text.trim());
  if (disposition === "currentTab") chrome.tabs.update({ url });
  else chrome.tabs.create({ url, active: disposition === "newForegroundTab" });
});

// Klik op icoon: samenvatting als modal over de huidige pagina leggen.
// De tekst wordt direct uit die open tab gelezen (zoals jij hem ziet, na cookies/login).
// Lukt injecteren niet (chrome://, Web Store, PDF-viewer), dan openen we een nieuwe tab ernaast.
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.url || !/^https?:/i.test(tab.url)) return;
  const base = chrome.runtime.getURL("summary.html");
  // let op: "u" moet de laatste parameter blijven (getTargetUrl() leest alles erna)
  const iframeUrl = base + `?modal=1&tab=${tab.id}&u=` + encodeURIComponent(tab.url);
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: showModal, args: [iframeUrl, chrome.i18n.getMessage("modalFrameTitle")] });
  } catch {
    const url = base + `?tab=${tab.id}&u=` + encodeURIComponent(tab.url);
    chrome.tabs.create({ url, index: tab.index + 1 });
  }
});

// ---------- Modal over de huidige pagina ----------
// Deze functie wordt in de pagina uitgevoerd en moet dus op zichzelf staan.
// Tweede klik op het icoon sluit de modal weer.
function showModal(src, frameTitle) {
  const HOST_ID = "tldr-modal-host";
  const bestaand = document.getElementById(HOST_ID);
  if (bestaand) {
    // Netjes sluiten via de vorige aanroep (scroll en focus terugzetten), anders gewoon weghalen
    bestaand.dispatchEvent(new Event("tldr-sluit"));
    bestaand.remove();
    return;
  }

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.style.cssText = "all: initial; position: fixed; inset: 0; z-index: 2147483647;";
  const root = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent =
    ".backdrop { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;" +
    " background: rgba(15,18,24,.42); animation: fade .14s ease-out; }" +
    ".panel { width: min(760px, calc(100vw - 32px)); height: min(86vh, 820px); border-radius: 14px;" +
    " overflow: hidden; background: #fff; color-scheme: light dark;" +
    " box-shadow: 0 1px 3px rgba(0,0,0,.12), 0 16px 48px rgba(0,0,0,.24);" +
    " animation: panel-in .16s cubic-bezier(.2,.7,.3,1); }" +
    "iframe { display: block; width: 100%; height: 100%; border: 0; background: transparent; color-scheme: light dark; }" +
    "@keyframes fade { from { opacity: 0; } to { opacity: 1; } }" +
    "@keyframes panel-in { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: none; } }" +
    "@media (prefers-color-scheme: dark) { .panel { background: #16181d; box-shadow: 0 0 0 1px rgba(255,255,255,.06), 0 16px 48px rgba(0,0,0,.5); } }" +
    "@media (max-width: 520px) { .panel { width: calc(100vw - 12px); height: calc(100vh - 12px); height: calc(100dvh - 12px); border-radius: 12px; } }" +
    "@media (prefers-reduced-motion: reduce) { .backdrop, .panel { animation: none; } }";

  const backdrop = document.createElement("div");
  backdrop.className = "backdrop";
  const panel = document.createElement("div");
  panel.className = "panel";
  const iframe = document.createElement("iframe");
  iframe.src = src;
  iframe.title = frameTitle;
  iframe.allow = "clipboard-write";
  panel.appendChild(iframe);
  backdrop.appendChild(panel);
  root.append(style, backdrop);

  // Scroll van de pagina blokkeren; de oude waarde (incl. !important) exact terugzetten
  const html = document.documentElement;
  const oudOverflow = html.style.getPropertyValue("overflow");
  const oudPrioriteit = html.style.getPropertyPriority("overflow");
  const vorigeFocus = document.activeElement;
  let gereed = false;

  function sluit() {
    clearTimeout(timer);
    host.remove();
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("message", onMessage);
    backdrop.removeEventListener("click", onBackdrop);
    host.removeEventListener("tldr-sluit", sluit);
    if (oudOverflow) html.style.setProperty("overflow", oudOverflow, oudPrioriteit);
    else html.style.removeProperty("overflow");
    if (vorigeFocus && vorigeFocus.isConnected && typeof vorigeFocus.focus === "function") {
      try { vorigeFocus.focus({ preventScroll: true }); } catch { /* niets */ }
    }
  }
  function onKey(e) { if (e.key === "Escape") sluit(); }
  function onMessage(e) {
    if (e.source !== iframe.contentWindow) return;
    if (e.data?.type === "tldr-ready") { gereed = true; clearTimeout(timer); }
    else if (e.data?.type === "tldr-close") sluit();
  }
  function onBackdrop(e) { if (e.target === backdrop) sluit(); } // niet klikken op het paneel zelf

  // CSP-vangnet: blokkeert de site het iframe (frame-src), dan meldt het zich nooit.
  // Dan de modal sluiten en de achtergrond een tab laten openen.
  const timer = setTimeout(() => {
    if (gereed) return;
    sluit();
    try { chrome.runtime.sendMessage({ type: "modalFailed" })?.catch?.(() => {}); } catch { /* geen extensiecontext */ }
  }, 2500);

  iframe.addEventListener("load", () => iframe.focus(), { once: true });
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("message", onMessage);
  backdrop.addEventListener("click", onBackdrop);
  host.addEventListener("tldr-sluit", sluit);
  html.style.setProperty("overflow", "hidden", "important");
  html.appendChild(host);
}

// ---------- Tekst uit een echte (gerenderde) tab halen ----------
// Deze functie wordt in de pagina uitgevoerd en moet dus op zichzelf staan.
function extractFromPage() {
  const clone = document.cloneNode(true);
  clone.querySelectorAll(
    "script,style,noscript,svg,iframe,form,nav,footer,header,aside,button,template," +
    "[role=navigation],[role=banner],[role=contentinfo],[aria-hidden=true]"
  ).forEach((el) => el.remove());
  const root =
    clone.querySelector("article") || clone.querySelector("main") ||
    clone.querySelector("[role=main]") || clone.body;
  const blocks = root
    ? [...root.querySelectorAll("h1,h2,h3,h4,p,li,blockquote,pre,td")]
        .map((el) => el.textContent.replace(/\s+/g, " ").trim())
        .filter((t) => t.length > 1)
    : [];
  const text = blocks.length > 3 ? blocks.join("\n") : (document.body?.innerText || "");
  const title =
    document.querySelector('meta[property="og:title"]')?.content || document.title || location.href;
  return { title: title.trim(), text, url: location.href };
}

async function extractFromTab(tabId) {
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: extractFromPage });
  return res?.result;
}

function waitForLoad(tabId, timeoutMs = 25000) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
      setTimeout(resolve, 1500); // even wachten op JavaScript-content
    };
    const listener = (id, info) => { if (id === tabId && info.status === "complete") done(); };
    const timer = setTimeout(done, timeoutMs);
    chrome.tabs.onUpdated.addListener(listener);
  });
}

// Opent de URL kort in een achtergrondtab (met jouw cookies), leest de tekst en sluit hem.
async function renderAndExtract(url) {
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    await waitForLoad(tab.id);
    return await extractFromTab(tab.id);
  } finally {
    chrome.tabs.remove(tab.id).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Modal kon niet laden (de site blokkeert het iframe via CSP): samenvatting in een tab ernaast.
  // Komt van showModal() in de pagina; de URL nemen we uit sender.tab, nooit uit het bericht.
  if (msg?.type === "modalFailed") {
    if (sender.id !== chrome.runtime.id || !sender.tab) return;
    const tab = sender.tab;
    if (!tab.url || !/^https?:/i.test(tab.url)) return;
    // let op: "u" moet de laatste parameter blijven
    const url = chrome.runtime.getURL("summary.html") + `?tab=${tab.id}&u=` + encodeURIComponent(tab.url);
    chrome.tabs.create({ url, index: tab.index + 1 });
    return;
  }

  // Alleen berichten van onze eigen extensiepagina's accepteren
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(""))) return;
  const job =
    msg.type === "extractTab" ? extractFromTab(msg.tabId) :
    msg.type === "renderAndExtract" ? renderAndExtract(msg.url) : null;
  if (!job) return;
  job.then((r) => sendResponse({ ok: true, page: r }))
     .catch((e) => sendResponse({ ok: false, error: e.message || String(e) }));
  return true; // async antwoord
});
