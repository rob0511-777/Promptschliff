# Promptschliff

Eigene Chrome-Erweiterung zum Optimieren von Prompts. Ein schwebender ✦-Knopf erscheint an den Eingabefeldern von Claude, ChatGPT, Gemini, Mistral, Perplexity, DeepSeek, Grok, Copilot und Qwen Chat. Ein Klick, und der Prompt wird direkt im Feld ersetzt. „Rückgängig“ stellt das Original wieder her.

Auf allen anderen Seiten: Rechtsklick ins Textfeld, dann „Prompt mit Promptschliff optimieren“, oder `Alt+Shift+O`.
Für Hermes Agent im Terminal: Erweiterungssymbol anklicken, Prompt einfügen, optimieren, kopieren.

## Läuft auf

Linux, Windows und macOS, in allen Chromium-Browsern: Chrome, Brave, Edge, Vivaldi, Opera. Eine eigene Linux-Version ist nicht nötig. Firefox wird nicht unterstützt. Gemini Nano gibt es nur in Chrome.

## Installation

1. Repository klonen (oder auf GitHub „Code“ → „Download ZIP“ und entpacken):

   ```bash
   git clone https://github.com/rob0511-777/promptschliff.git ~/Programme/promptschliff
   ```

   Den Ordner danach nicht mehr verschieben oder löschen, der Browser lädt die Erweiterung direkt von dort.
2. `chrome://extensions` öffnen (in Brave: `brave://extensions`).
3. Oben rechts den **Entwicklermodus** einschalten.
4. **Entpackte Erweiterung laden** und den Ordner wählen (der Ordner, in dem `manifest.json` liegt).
5. Die Einstellungsseite öffnet sich automatisch. Anbieter wählen, Schlüssel eintragen, unten auf **Testen** klicken.
6. Bereits offene Tabs von Claude und ChatGPT einmal neu laden.

Tipp: Promptschliff über das Puzzle-Symbol an die Symbolleiste anpinnen.

## Aktualisieren

```bash
cd ~/Programme/promptschliff
```

```bash
git pull
```

Danach in `chrome://extensions` beim Eintrag auf ↻ klicken und offene Tabs neu laden. Die Einstellungen und Schlüssel bleiben erhalten, solange der Ordner am selben Ort bleibt.

## Mehrere Rechner

Einstellungen und API-Schlüssel liegen nur im jeweiligen Browser, nie im Repository. Auf jedem Rechner und in jedem Browser trägst du sie einmal neu ein. Empfehlung: pro Rechner einen eigenen API-Schlüssel anlegen, dann lässt sich jeder einzeln sperren. Niemals einen Schlüssel in eine Datei in diesem Ordner schreiben und hochladen.

## Anbieter

| Anbieter | Kosten | Hinweis |
|---|---|---|
| Claude (Anthropic API) | wenige Cent im Monat bei gelegentlicher Nutzung | Haiku reicht völlig |
| OpenAI API | ähnlich | ein „mini“- oder „nano“-Modell wählen |
| Lokale KI | kostenlos | Ollama, LM Studio oder llama.cpp |
| Gemini Nano | kostenlos | in Chrome eingebaut, schwächer, Deutsch eingeschränkt |

**Wichtig:** Bei Anthropic und OpenAI im Konto ein monatliches Ausgabenlimit setzen. Die Schlüssel liegen unverschlüsselt im lokalen Speicher der Erweiterung. Den Ordner nicht mit eingetragenem Schlüssel weitergeben.

## Lokale KI mit Ollama (Linux)

```bash
ollama pull qwen3:14b
```

In den Einstellungen „Lokale KI“ wählen, Adresse `http://localhost:11434/v1`, „Modelle laden“, Modell auswählen.

Falls Ollama mit **403** antwortet, Anfragen von Erweiterungen erlauben:

```bash
sudo systemctl edit ollama
```

Einfügen:

```
[Service]
Environment="OLLAMA_ORIGINS=chrome-extension://*"
```

```bash
sudo systemctl restart ollama
```

## Gemini Nano

Einstellungen, „Gemini Nano“, dann „Status prüfen“ und „Modell herunterladen“. Braucht Chrome 138 oder neuer, mehr als 4 GB VRAM und rund 22 GB freien Speicher. Wenn der Status „nicht verfügbar“ meldet, ist das eine Einschränkung von Chrome, nicht der Erweiterung.

## Bekannte Grenzen

* Ändern Claude oder ChatGPT ihre Seite, kann der Knopf falsch sitzen oder das Ersetzen haken. Dann `content.js` anpassen.
* Sehr lange Ergebnisse könnten von manchen Seiten als Anhang statt als Text eingefügt werden.
* Mit `Strg+Z` lässt sich die Ersetzung in den meisten Editoren ebenfalls zurücknehmen.
