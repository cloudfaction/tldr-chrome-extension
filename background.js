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
  description: "Vat samen: %s"
});
chrome.omnibox.onInputEntered.addListener((text, disposition) => {
  const url = summaryUrl(text.trim());
  if (disposition === "currentTab") chrome.tabs.update({ url });
  else chrome.tabs.create({ url, active: disposition === "newForegroundTab" });
});

// Klik op icoon: huidige tab samenvatten in een nieuwe tab ernaast.
// De tekst wordt direct uit die open tab gelezen (zoals jij hem ziet, na cookies/login).
chrome.action.onClicked.addListener((tab) => {
  if (!tab.url || !/^https?:/i.test(tab.url)) return;
  const url = chrome.runtime.getURL("summary.html") + `?tab=${tab.id}&u=` + encodeURIComponent(tab.url);
  chrome.tabs.create({ url, index: tab.index + 1 });
});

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
