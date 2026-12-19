import { nanoPrompt } from './lib/nano.js';

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.target !== 'offscreen' || msg.type !== 'nano') return false;
  nanoPrompt(msg.system, msg.user, msg.lang)
    .then((text) => sendResponse({ ok: true, text }))
    .catch((e) => sendResponse({ ok: false, error: 'Gemini Nano: ' + (e.message || String(e)) }));
  return true;
});
