import { getSettings } from './lib/settings.js';

const $ = (id) => document.getElementById(id);
const status = (t, cls = '') => { $('status').textContent = t; $('status').className = 'status ' + cls; };
const saveDraft = (obj) => chrome.storage.session.set(obj).catch(() => {});

const s = await getSettings();
$('provider').value = s.provider;
$('profile').value = s.profile;

// Entwurf und letztes Ergebnis wiederherstellen (Popup schließt bei Klick daneben)
try {
  const { popupDraft, popupResult } = await chrome.storage.session.get(['popupDraft', 'popupResult']);
  if (popupDraft) $('input').value = popupDraft;
  if (popupResult) { $('output').value = popupResult; $('copy').disabled = false; }
} catch {}
$('input').focus();

$('provider').addEventListener('change', (e) => chrome.storage.local.set({ provider: e.target.value }));
$('profile').addEventListener('change', (e) => chrome.storage.local.set({ profile: e.target.value }));
$('input').addEventListener('input', (e) => saveDraft({ popupDraft: e.target.value }));
$('output').addEventListener('input', (e) => saveDraft({ popupResult: e.target.value }));
$('openOptions').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });

async function copy() {
  await navigator.clipboard.writeText($('output').value);
}

async function go() {
  const text = $('input').value;
  if (!text.trim()) return status('Erst einen Prompt eingeben.', 'err');
  $('go').disabled = true;
  status('Optimiere …');
  const res = await chrome.runtime.sendMessage({ type: 'optimize', text, hostname: 'eine andere App, in die der Prompt hineinkopiert wird' });
  $('go').disabled = false;
  if (!res?.ok) return status(res?.error || 'Unbekannter Fehler.', 'err');
  $('output').value = res.text;
  $('copy').disabled = false;
  saveDraft({ popupResult: res.text });
  try {
    await copy();
    status('Fertig und schon in der Zwischenablage. Einfach mit Strg+V einfügen.', 'ok');
  } catch {
    status('Fertig. Mit „Kopieren“ in die Zwischenablage übernehmen.', 'ok');
  }
}

$('go').addEventListener('click', go);
$('input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); }
});
$('copy').addEventListener('click', async () => {
  await copy();
  status('In die Zwischenablage kopiert.', 'ok');
});
