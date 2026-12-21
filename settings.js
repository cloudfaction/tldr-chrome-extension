// Gedeelde instellingen. De API-key staat ALLEEN lokaal:
//  - chrome.storage.local   (blijft bewaard, alleen op dit apparaat, nooit gesynct)
//  - chrome.storage.session (alleen in het geheugen, weg zodra Chrome sluit)
// Er wordt nooit chrome.storage.sync gebruikt.

const PRESETS = {
  groq: { label: "Groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  openrouter: { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "" },
  ollama: { label: "Ollama (lokaal)", baseUrl: "http://localhost:11434/v1", model: "llama3.1" },
  custom: { label: "Anders (OpenAI-compatibel)", baseUrl: "", model: "" }
};

const DEFAULTS = {
  provider: "groq",
  baseUrl: PRESETS.groq.baseUrl,
  model: PRESETS.groq.model,
  // Standaard de browsertaal; een eerder opgeslagen keuze wint (loadSettings legt die over DEFAULTS heen)
  language: /^nl\b/i.test(chrome.i18n.getUILanguage()) ? "Nederlands" : "English",
  length: "normaal",
  maxChars: 30000,
  keyStorage: "local" // "local" | "session"
};

async function loadSettings() {
  const s = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const settings = { ...DEFAULTS, ...s };
  const area = settings.keyStorage === "session" ? chrome.storage.session : chrome.storage.local;
  const { apiKey } = await area.get("apiKey");
  settings.apiKey = apiKey || "";
  return settings;
}

async function saveSettings(settings) {
  const { apiKey, ...rest } = settings;
  await chrome.storage.local.set(rest);
  if (settings.keyStorage === "session") {
    await chrome.storage.local.remove("apiKey");
    await chrome.storage.session.set({ apiKey });
  } else {
    await chrome.storage.session.remove("apiKey");
    await chrome.storage.local.set({ apiKey });
  }
}
