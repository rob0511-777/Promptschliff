import { getSettings } from './lib/settings.js';
import { buildSystemPrompt, buildUserMessage, cleanOutput, detectLanguage, siteName } from './lib/prompts.js';
import { callAnthropic, callOpenAI, callLocal } from './lib/providers.js';
import { nanoSupported, nanoPrompt } from './lib/nano.js';

const MENU_ID = 'promptschliff-optimize';
const MENU_PROFILES = {
  allgemein: 'Als Chat-Prompt (Allgemein)',
  agent: 'Für Agent / Coding (Hermes)',
  video: 'Als Video-Prompt',
  kompakt: 'Kompakt'
};

chrome.runtime.onInstalled.addListener((details) => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'promptschliff-root', title: 'Promptschliff', contexts: ['editable'] });
    chrome.contextMenus.create({
      id: MENU_ID, parentId: 'promptschliff-root', title: 'Optimieren (eingestellter Stil)', contexts: ['editable']
    });
    chrome.contextMenus.create({ id: 'sep', parentId: 'promptschliff-root', type: 'separator', contexts: ['editable'] });
    for (const [p, title] of Object.entries(MENU_PROFILES)) {
      chrome.contextMenus.create({ id: 'profile:' + p, parentId: 'promptschliff-root', title, contexts: ['editable'] });
    }
  });
  if (details.reason === 'install') chrome.runtime.openOptionsPage();
});

// ---------- Gemini Nano (Service Worker oder Offscreen-Dokument) ----------

async function ensureOffscreen() {
  const ctx = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (ctx.length) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['DOM_PARSER'],
    justification: 'Lokales Gemini-Nano-Modell für die Prompt-Optimierung ausführen'
  });
}

async function runNano(system, user, lang) {
  if (nanoSupported()) return nanoPrompt(system, user, lang);
  await ensureOffscreen();
  const r = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'nano', system, user, lang });
  if (!r) throw new Error('Gemini Nano hat nicht geantwortet.');
  if (!r.ok) throw new Error(r.error);
  return r.text;
}

// ---------- Optimierung ----------

async function optimize(text, hostname, profile) {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('Das Eingabefeld ist leer.');
  const s = await getSettings();
  if (profile && MENU_PROFILES[profile]) s.profile = profile;
  const system = buildSystemPrompt(s);
  const user = buildUserMessage(raw, siteName(hostname));
  let out;
  switch (s.provider) {
    case 'anthropic': out = await callAnthropic(s, system, user); break;
    case 'openai': out = await callOpenAI(s, system, user); break;
    case 'local': out = await callLocal(s, system, user); break;
    case 'nano': {
      const lang = s.language === 'auto' ? detectLanguage(raw) : s.language;
      out = await runNano(system, user, lang);
      break;
    }
    default: throw new Error('Unbekannter Anbieter: ' + s.provider);
  }
  const cleaned = cleanOutput(out);
  if (!cleaned) throw new Error('Das Modell hat eine leere Antwort geliefert.');
  return cleaned;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.target === 'offscreen') return false;
  if (msg?.type === 'optimize') {
    optimize(msg.text, msg.hostname, msg.profile)
      .then((text) => sendResponse({ ok: true, text }))
      .catch((e) => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }
  if (msg?.type === 'openOptions') {
    chrome.runtime.openOptionsPage();
    return false;
  }
  return false;
});

// ---------- Kontextmenü und Tastenkürzel ----------

async function triggerInTab(tabId, frameId = 0, profile = null) {
  const msg = { type: 'trigger', profile };
  try {
    await chrome.tabs.sendMessage(tabId, msg, { frameId });
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: ['content.js'] });
      await chrome.tabs.sendMessage(tabId, msg, { frameId });
    } catch (e) {
      console.warn('Promptschliff: Seite nicht erreichbar', e);
    }
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  const id = String(info.menuItemId);
  if (id === MENU_ID) triggerInTab(tab.id, info.frameId || 0);
  else if (id.startsWith('profile:')) triggerInTab(tab.id, info.frameId || 0, id.slice(8));
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'optimize-prompt' && tab?.id) triggerInTab(tab.id, 0);
});
