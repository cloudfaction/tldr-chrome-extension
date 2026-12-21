// TLDR – service worker
// Drie manieren om een samenvatting te starten:
//  1. "tldr/https://site.nl/artikel" in de adresbalk  -> redirect-regel (http://tldr/...)
//  2. Als Chrome dat als zoekopdracht naar Google stuurt -> redirect-regel op google.*/search?q=tldr/...
//  3. "tldr" + spatie/Tab + URL in de adresbalk       -> omnibox-keyword
//  (+ klik op het extensie-icoon = huidige pagina samenvatten)

importScripts("youtube.js"); // youTubeVideoId(), ook gebruikt door summary.js

// Zelfde waarde als BUILD in summary.js. De pagina's leest Chrome bij elk openen vers van schijf, dit
// achtergrondscript pas na herladen van de extensie; summary.js vergelijkt de twee en waarschuwt bij verschil.
const BUILD = "1.4.2";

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

// ---------- Transcript van een YouTube-video uit een tab halen ----------
// Deze functie wordt in de pagina uitgevoerd en moet dus op zichzelf staan.
// Het ondertitelbestand zelf ophalen (timedtext) geeft een lege body; daarom lezen we
// het transcriptpaneel op de pagina uit: openen, wachten op de regels, lezen, weer dichtdoen.
// YouTube wijzigt zijn opmaak zonder aankondiging: alle selectors staan hier bovenaan bij elkaar.
async function extractYouTubeFromPage() {
  const SEL = {
    // Knop "Transcript tonen" bij de beschrijving. Niet op tekst of aria-label zoeken: die is vertaald.
    openButton: [
      "ytd-video-description-transcript-section-renderer button",
      "ytd-video-description-transcript-section-renderer [role=button]"
    ],
    // Beschrijving uitklappen, voor het geval de knop pas daarna in de DOM staat
    expandDescription: [
      "ytd-watch-metadata ytd-text-inline-expander #expand",
      "ytd-text-inline-expander #expand",
      "#description-inline-expander #expand"
    ],
    // Elk paneel waarvan target-id "transcript" bevat:
    // nieuw "PAmodern_transcript_view", oud "engagement-panel-searchable-transcript"
    panel: 'ytd-engagement-panel-section-list-renderer[target-id*="transcript"]',
    panelAny: "ytd-engagement-panel-section-list-renderer",
    panelOpen: "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED",
    // Sluitknop in de kop van het paneel (bewust geen algemene knop: de kop heeft ook een menuknop)
    closeButton: ["#visibility-button button", "#visibility-button [role=button]"],
    // Eén regel van het transcript: nieuwe en oude opmaak
    segment: ["transcript-segment-view-model", "ytd-transcript-segment-renderer"],
    timestamp: [".ytwTranscriptSegmentViewModelTimestamp", ".segment-timestamp"],
    // Voorgelezen tijd ("18 seconden"): niet meenemen
    skip: [".ytwTranscriptSegmentViewModelTimestampA11yLabel"],
    text: ["span.ytAttributedStringHost", ".segment-text"],
    // Kanaal en duur: alleen als ze er eenvoudig staan, anders leeg
    channel: [
      "ytd-watch-metadata ytd-channel-name a",
      "ytd-video-owner-renderer ytd-channel-name a",
      "#owner #channel-name a"
    ],
    duration: ".ytp-time-duration",
    adShowing: ".html5-video-player.ad-showing" // tijdens een advertentie is de duur die van de advertentie
  };
  const POLL_MS = 250;
  const BUTTON_WAIT_MS = 3000;   // knop zoeken (in een achtergrondtab kan YouTube nog bezig zijn)
  const EXPAND_WAIT_MS = 2000;   // knop zoeken na het uitklappen van de beschrijving
  const SEGMENT_WAIT_MS = 8000;  // wachten op de regels na het openen
  const PARAGRAPH_S = 30;        // regels samenvoegen tot alinea's van ongeveer zoveel seconden

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const first = (list, root = document) => {
    for (const s of list) { const el = root.querySelector(s); if (el) return el; }
    return null;
  };
  // Herhaal fn() tot hij iets oplevert of de tijd op is
  const poll = async (fn, ms) => {
    for (let waited = 0; ; waited += POLL_MS) {
      const r = fn();
      if (r) return r;
      if (waited >= ms) return null;
      await wait(POLL_MS);
    }
  };
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  // Het paneel waarin het transcript komt heeft niet altijd een herkenbaar target-id: bij video's met
  // hoofdstukken opent YouTube het paneel "In deze video" zonder target-id. Daarom zoeken we de regels
  // overal op de pagina en leiden we het paneel af van de regels zelf.
  const segSel = SEL.segment.join(",");
  const isOpen = (p) => p.getAttribute("visibility") === SEL.panelOpen;
  const panelOf = (el) => el.closest(SEL.panelAny);
  // Open panelen die transcriptregels bevatten of als transcriptpaneel herkenbaar zijn
  const openPanels = () => [...document.querySelectorAll(SEL.panelAny)]
    .filter((p) => isOpen(p) && (p.matches(SEL.panel) || p.querySelector(segSel)));
  // Regels uit precies één paneel (anders komt de tekst dubbel): bij voorkeur een open paneel, dan het grootste
  const findSegments = () => {
    const groups = new Map();
    for (const seg of document.querySelectorAll(segSel)) {
      const key = panelOf(seg) || document.body;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(seg);
    }
    let best = [], bestOpen = false;
    for (const [panel, segs] of groups) {
      const open = panel !== document.body && isOpen(panel);
      if ((open && !bestOpen) || (open === bestOpen && segs.length > best.length)) { best = segs; bestOpen = open; }
    }
    return best;
  };
  // Tweede leesmethode, los van YouTube's elementnamen: de zichtbare tekst van een open paneel
  // regel voor regel lezen en de tijdcodes (regels als "0:13") als scheiding gebruiken.
  const TS_LINE = /^\d{1,2}:\d{2}(?::\d{2})?$/;
  const A11Y_LINE = /^\d+ [^\d,]+(?:, \d+ [^\d,]+)*$/; // voorgelezen tijd: "13 seconden", "1 minuut, 5 seconden"
  const textItems = () => {
    let best = { items: [], panel: null };
    for (const panel of document.querySelectorAll(SEL.panelAny)) {
      if (!isOpen(panel)) continue;
      const lines = (panel.innerText || "").split("\n").map(clean).filter(Boolean);
      const items = [];
      let cur = null;
      for (let i = 0; i < lines.length; i++) {
        if (TS_LINE.test(lines[i])) {
          cur = { sec: lines[i].split(":").reduce((sum, n) => sum * 60 + Number(n), 0), text: "" };
          items.push(cur);
          if (A11Y_LINE.test(lines[i + 1] || "") && (lines[i + 1] || "").length < 40) i++;
        } else if (cur) {
          cur.text = cur.text ? cur.text + " " + lines[i] : lines[i];
        }
      }
      const filled = items.filter((it) => it.text);
      // Een hoofdstukkenlijst heeft ook tijdcodes, maar korte titels: gemiddeld minstens 40 tekens per regel eisen
      const avg = filled.reduce((n, it) => n + it.text.length, 0) / (filled.length || 1);
      if (filled.length >= 3 && avg >= 40 && filled.length > best.items.length) best = { items: filled, panel };
    }
    return best;
  };
  // Korte diagnose voor als het misgaat (YouTube wijzigt zijn opmaak geregeld)
  const diagnose = (extra) => {
    const open = [...document.querySelectorAll(SEL.panelAny)].filter(isOpen);
    return Object.assign({
      vis: document.visibilityState,
      segsInDoc: document.querySelectorAll(segSel).length,
      openButtons: document.querySelectorAll(SEL.openButton.join(",")).length,
      openPanels: open.map((p) => ({
        id: p.getAttribute("target-id") || "",
        segs: p.querySelectorAll(segSel).length,
        chars: (p.innerText || "").length,
        tsLines: (p.innerText || "").split("\n").filter((l) => TS_LINE.test(l.trim())).length,
        tags: Object.entries([...p.querySelectorAll("*")].reduce((m, e) => {
          const t = e.tagName.toLowerCase(); if (t.includes("-")) m[t] = (m[t] || 0) + 1; return m;
        }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t, n]) => t + ":" + n).join(" ")
      }))
    }, extra);
  };
  const toSeconds = (ts) => {
    if (!/^\d+(?::\d{1,2}){1,2}$/.test(ts)) return NaN;
    return ts.split(":").reduce((sum, n) => sum * 60 + Number(n), 0);
  };
  const formatTime = (sec) => {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  };
  // Titel zonder " - YouTube" en zonder meldingenteller als "(10) ".
  // Eerst document.title: og:title blijft na navigeren binnen YouTube op de vorige video staan.
  const cleanTitle = (s) => clean(s).replace(/^\(\d+\+?\)\s*/, "").replace(/\s+-\s+YouTube(?: Music)?$/i, "").trim();

  const result = {
    kind: "youtube",
    title: cleanTitle(document.title) ||
      cleanTitle(document.querySelector('meta[property="og:title"]')?.content) || location.href,
    url: location.href,
    channel: clean(first(SEL.channel)?.textContent).slice(0, 200),
    duration: "",
    text: "",
    segments: 0,
    hasTranscript: false
  };
  const dur = clean(document.querySelector(SEL.duration)?.textContent);
  if (!document.querySelector(SEL.adShowing) && /^\d+(?::\d{2}){1,2}$/.test(dur) && dur !== "0:00") result.duration = dur;

  // Alleen "was al open" als er ook al regels in een open paneel staan
  const wasOpen = findSegments().some((seg) => { const p = panelOf(seg); return p && isOpen(p); }) ||
    textItems().items.length > 0;
  let opened = false, via = "segments", readPanel = null, btnFound = null;
  try {
    if (!wasOpen) {
      let btn = await poll(() => first(SEL.openButton), BUTTON_WAIT_MS);
      if (!btn) {
        const expand = first(SEL.expandDescription);
        if (expand) {
          expand.click();
          btn = await poll(() => first(SEL.openButton), EXPAND_WAIT_MS);
        }
      }
      btnFound = !!btn;
      if (!btn) return result; // geen knop: deze video heeft (hier) geen transcript
      btn.click();
      opened = true;
    }

    await poll(() => (findSegments().length || textItems().items.length) ? true : null, SEGMENT_WAIT_MS);
    let segs = findSegments();
    // Regels kunnen in delen binnenkomen: wachten tot het aantal niet meer groeit (max. 2 s)
    for (let prev = -1, n = 0; segs.length && segs.length !== prev && n < 8; n++) {
      prev = segs.length;
      await wait(POLL_MS);
      segs = findSegments();
    }

    // Tijdcode en tekst per regel
    const skipSel = SEL.skip.join(","), tsSel = SEL.timestamp.join(",");
    const items = [];
    let lastSec = NaN;
    for (const seg of segs) {
      const tsEl = first(SEL.timestamp, seg);
      let sec = toSeconds((tsEl?.textContent || "").replace(/\s+/g, ""));
      if (isNaN(sec)) sec = lastSec; // geen leesbare tijd: hoort bij de vorige regel
      // Tekst: de tekstelementen buiten tijdcode en voorgelezen tijd; anders de hele regel zonder die twee
      let text = [...seg.querySelectorAll(SEL.text.join(","))]
        .filter((el) => !el.closest(tsSel) && !(skipSel && el.closest(skipSel)))
        .map((el) => el.textContent).join(" ");
      if (!clean(text)) {
        const copy = seg.cloneNode(true);
        copy.querySelectorAll([tsSel, skipSel].filter(Boolean).join(",")).forEach((el) => el.remove());
        text = copy.textContent;
      }
      text = clean(text);
      if (!text) continue;
      items.push({ sec, text });
      lastSec = sec;
    }

    // Alinea's van ongeveer PARAGRAPH_S seconden, elk met de tijdcode van zijn eerste regel
    let fallbackPanel = null;
    if (!items.length) {
      const viaText = textItems();
      if (viaText.items.length) { items.push(...viaText.items); fallbackPanel = viaText.panel; via = "text"; }
    }
    readPanel = fallbackPanel;

    const paras = [];
    let cur = null;
    for (const it of items) {
      if (!cur || (!isNaN(it.sec) && (isNaN(cur.start) || it.sec - cur.start >= PARAGRAPH_S))) {
        cur = { start: it.sec, parts: [] };
        paras.push(cur);
      }
      cur.parts.push(it.text);
    }
    result.text = paras
      .map((p) => (isNaN(p.start) ? "" : `[${formatTime(p.start)}] `) + p.parts.join(" "))
      .join("\n");
    result.segments = items.length;
    result.hasTranscript = items.length > 0;
    return result;
  } finally {
    if (!result.hasTranscript) {
      try { result.debug = diagnose({ wasOpen, opened, btnFound }); } catch { /* diagnose is bijzaak */ }
    } else {
      result.via = via;
    }
    // Paneel weer dicht als het dat was. Geen sluitknop te vinden: open laten, geen fout.
    if (opened) {
      const toClose = new Set(openPanels());
      if (readPanel && isOpen(readPanel)) toClose.add(readPanel);
      for (const p of toClose) {
        try { first(SEL.closeButton, p)?.click(); } catch { /* open laten */ }
      }
    }
  }
}

// Tekst uit een tab: bij een YouTube-video het transcript, anders de paginatekst.
// fallbackUrl: voor een net geopende tab waarvan de URL nog niet bekend is.
async function extractFromTab(tabId, fallbackUrl = "") {
  let url = "";
  try { url = (await chrome.tabs.get(tabId)).url || ""; } catch { /* tab dicht: executeScript faalt zo meteen */ }
  if (!url) url = fallbackUrl;
  if (youTubeVideoId(url)) {
    try {
      const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: extractYouTubeFromPage });
      if (res?.result?.kind === "youtube") return res.result;
      throw new Error("geen resultaat uit de tab");
    } catch (e) {
      // Niet terugvallen op de paginatekst: dan zou de beschrijving als "de video" worden samengevat
      return {
        kind: "youtube", title: "", url, channel: "", duration: "", text: "", segments: 0,
        hasTranscript: false, error: e?.message || String(e)
      };
    }
  }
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
    return await extractFromTab(tab.id, url);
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
  if (msg.type === "build") { sendResponse({ ok: true, page: BUILD }); return; }
  const job =
    msg.type === "extractTab" ? extractFromTab(msg.tabId) :
    msg.type === "renderAndExtract" ? renderAndExtract(msg.url) : null;
  if (!job) return;
  job.then((r) => sendResponse({ ok: true, page: r }))
     .catch((e) => sendResponse({ ok: false, error: e.message || String(e) }));
  return true; // async antwoord
});
