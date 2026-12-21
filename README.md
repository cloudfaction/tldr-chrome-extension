# TLDR – Chrome-extensie

Typ `tldr/` voor een URL in de adresbalk en krijg een AI-samenvatting van de pagina. Je gebruikt je eigen API-key van Groq, OpenAI, OpenRouter of een lokale Ollama. De key blijft op je eigen computer.

## Gebruik

- `tldr/https://site.nl/artikel` in de adresbalk, dan Enter
- of `tldr`, dan spatie of Tab, de URL plakken en Enter
- of klik op het TLDR-icoon om de pagina samen te vatten die je open hebt

Bij een klik op het icoon verschijnt de samenvatting als popup over de pagina; sluiten kan met Escape, het kruisje of een klik naast de popup. Via de adresbalk opent de samenvatting in een eigen tabblad. In beide gevallen verschijnt de tekst terwijl het model schrijft.

## Installeren

1. Download deze repo (Code → Download ZIP) en pak hem uit.
2. Ga naar `chrome://extensions` en zet **Ontwikkelaarsmodus** aan.
3. Klik op **Uitgepakte extensie laden** en kies de map.
4. Vul in het instellingenscherm je API-key in, haal de modellen op en klik op **Test verbinding**.

## Instellingen

- Aanbieder: Groq, OpenAI, OpenRouter, Ollama of een ander OpenAI-compatibel adres
- Model: te kiezen uit de lijst die de aanbieder teruggeeft
- Taal en lengte van de samenvatting
- Maximaal aantal tekens dat naar het model gaat

Voor Ollama moet je `OLLAMA_ORIGINS=chrome-extension://*` instellen.

## Privacy en veiligheid

- De API-key staat in `chrome.storage.local` (of alleen in het geheugen als je kiest voor "Alleen deze sessie") en wordt nooit via je Google-account gesynct.
- Websites en andere extensies kunnen de key niet lezen.
- De key en de tekst van de pagina gaan alleen naar het API-adres dat je zelf instelt.
- De key staat onversleuteld in je Chrome-profiel. Gebruik bij voorkeur een aparte key die je makkelijk kunt intrekken.

## Hoe de pagina wordt gelezen

1. Bij een klik op het icoon: rechtstreeks uit het open tabblad.
2. Anders: de pagina ophalen met je eigen cookies.
3. Zit er een cookie- of loginmuur voor, of laadt de inhoud via JavaScript: de pagina kort laden in een tabblad op de achtergrond en daar de tekst uitlezen.

Heb je op een site nog nooit cookies geaccepteerd, open die site dan eerst één keer gewoon in Chrome.

---

Gemaakt door [Cloudfaction](https://cloudfaction.nl).
