const $ = (id) => document.getElementById(id);

function setStatus(msg, ok = true) {
  $("status").textContent = msg;
  $("status").className = ok ? "ok" : "err";
}

function readForm() {
  return {
    provider: $("provider").value,
    baseUrl: $("baseUrl").value.trim().replace(/\/+$/, ""),
    apiKey: $("apiKey").value.trim(),
    keyStorage: document.querySelector('input[name="keyStorage"]:checked').value,
    model: $("model").value.trim(),
    language: $("language").value.trim() || DEFAULTS.language,
    length: $("length").value,
    maxChars: Math.max(2000, parseInt($("maxChars").value, 10) || DEFAULTS.maxChars)
  };
}

// Namen van aanbieders blijven merknamen; alleen de toevoegingen tussen haakjes worden vertaald
const PRESET_LABEL_KEYS = { ollama: "optionsProviderOllama", custom: "optionsProviderCustom" };

async function init() {
  for (const [key, p] of Object.entries(PRESETS)) {
    $("provider").add(new Option(PRESET_LABEL_KEYS[key] ? t(PRESET_LABEL_KEYS[key]) : p.label, key));
  }
  const s = await loadSettings();
  $("provider").value = s.provider;
  $("baseUrl").value = s.baseUrl;
  $("apiKey").value = s.apiKey;
  $("model").value = s.model;
  $("language").value = s.language;
  $("length").value = s.length;
  $("maxChars").value = s.maxChars;
  document.querySelector(`input[name="keyStorage"][value="${s.keyStorage}"]`).checked = true;
}

$("provider").addEventListener("change", () => {
  const p = PRESETS[$("provider").value];
  if (p.baseUrl) $("baseUrl").value = p.baseUrl;
  $("model").value = p.model;
});

$("toggleKey").addEventListener("click", () => {
  const show = $("apiKey").type === "password";
  $("apiKey").type = show ? "text" : "password";
  $("toggleKey").textContent = show ? t("optionsKeyHide") : t("optionsKeyShow");
});

$("save").addEventListener("click", async () => {
  await saveSettings(readForm());
  setStatus(t("optionsSaved"));
});

async function fetchModels(s) {
  const headers = s.apiKey ? { Authorization: `Bearer ${s.apiKey}` } : {};
  const res = await fetch(`${s.baseUrl}/models`, { headers });
  if (!res.ok) throw new Error(t("optionsHttpError", res.status, (await res.text()).slice(0, 200)));
  const data = await res.json();
  return (data.data || []).map((m) => m.id).sort();
}

$("loadModels").addEventListener("click", async () => {
  setStatus(t("optionsLoadingModels"));
  try {
    const ids = await fetchModels(readForm());
    $("models").replaceChildren(...ids.map((id) => new Option(id, id)));
    setStatus(t("optionsModelsFound", ids.length));
  } catch (e) {
    setStatus(t("optionsFailed", e.message), false);
  }
});

$("test").addEventListener("click", async () => {
  const s = readForm();
  setStatus(t("optionsTesting"));
  try {
    const res = await fetch(`${s.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.apiKey}` },
      body: JSON.stringify({
        model: s.model,
        messages: [{ role: "user", content: "Antwoord alleen met: OK" }],
        max_tokens: 5
      })
    });
    if (!res.ok) throw new Error(t("optionsHttpError", res.status, (await res.text()).slice(0, 200)));
    setStatus(t("optionsTestOk"));
  } catch (e) {
    setStatus(t("optionsFailed", e.message), false);
  }
});

init();
