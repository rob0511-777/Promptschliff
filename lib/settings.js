export const DEFAULTS = {
  provider: 'anthropic', // anthropic | openai | local | nano

  anthropicKey: '',
  anthropicModel: 'claude-haiku-5-5',

  openaiKey: '',
  openaiModel: '',

  localUrl: 'http://localhost:11434/v1',
  localModel: '',
  localKey: '',
  localNoThink: true,

  profile: 'allgemein', // allgemein | agent | kompakt
  detail: 'mittel',     // leicht | mittel | stark
  language: 'auto',     // auto | de | en
  extra: 'Verwende keine Gedankenstriche (—).',

  showButton: true
};

export const PROVIDER_NAMES = {
  anthropic: 'Claude (Anthropic API)',
  openai: 'OpenAI API',
  local: 'Lokale KI (Ollama / LM Studio)',
  nano: 'Gemini Nano (in Chrome)'
};

export async function getSettings() {
  return chrome.storage.local.get(DEFAULTS);
}
