# TLDR – Chrome extension

Type `tldr/` in front of a URL in the address bar and get an AI summary of the page. You use your own API key from Groq, OpenAI, OpenRouter or a local Ollama. The key stays on your own computer.

## Usage

- `tldr/https://site.com/article` in the address bar, then Enter
- or `tldr`, then space or Tab, paste the URL and press Enter
- or click the TLDR icon to summarise the page you have open

When you click the icon, the summary appears as a popup over the page; close it with Escape, the close button or a click next to the popup. From the address bar, the summary opens in its own tab. In both cases the text appears while the model is writing.

Below the summary you can ask questions about the page; the answers use the same provider, key and model.

On a YouTube video the extension summarises the transcript instead of the page text, and timestamps in the summary link to that moment in the video. This only works for videos that have captions.

## Installation

1. Download this repo (Code → Download ZIP) and unpack it.
2. Go to `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder.
4. Enter your API key on the settings page, fetch the models and click **Test connection**.

The interface follows your browser language: English or Dutch.

## Settings

- Provider: Groq, OpenAI, OpenRouter, Ollama or any other OpenAI-compatible address
- Model: picked from the list the provider returns
- Language and length of the summary
- Maximum number of characters sent to the model

For Ollama you have to set `OLLAMA_ORIGINS=chrome-extension://*`.

## Privacy and security

- The API key is stored in `chrome.storage.local` (or only in memory if you choose "This session only") and is never synced through your Google account.
- Websites and other extensions cannot read the key.
- The key and the text of the page are only sent to the API address you set yourself.
- The key is stored unencrypted in your Chrome profile. Preferably use a separate key that you can easily revoke.

## How the page is read

1. On a click on the icon: straight from the open tab.
2. Otherwise: the page is fetched with your own cookies.
3. If there is a cookie or login wall in front of it, or the content loads through JavaScript: the page is loaded briefly in a background tab and the text is read there.

If you have never accepted cookies on a site, open that site once in Chrome the normal way first.

---

Made by [Cloudfaction](https://cloudfaction.nl).
