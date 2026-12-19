import { DEFAULTS, getSettings } from './lib/settings.js';
import { listModels } from './lib/providers.js';
import { nanoAvailability, nanoCreate, nanoSupported } from './lib/nano.js';

const $ = (id) => document.getElementById(id);
const FIELDS = ['anthropicKey', 'anthropicModel', 'openaiKey', 'openaiModel', 'localUrl', 'localModel',
  'localKey', 'localNoThink', 'profile', 'detail', 'language', 'extra', 'showButton'];

function setStatus(el, text, cls = '') {
  el.textContent = text;
  el.className = 'status ' + cls;
}

let savedTimer;
async function save(obj) {
  await chrome.storage.local.set(obj);
  $('saved').classList.add('show');
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => $('saved').classList.remove('show'), 1200);
}

function showProviderCards(p) {
  document.querySelectorAll('[data-p]').forEach((c) => c.classList.toggle('hidden', c.dataset.p !== p));
}

const s = await getSettings();
for (const k of FIELDS) {
  const el = $(k);
  if (el.type === 'checkbox') el.checked = !!s[k];
  else el.value = s[k] ?? DEFAULTS[k];
  el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => {
    const v = el.type === 'checkbox' ? el.checked : el.value.trim();
    save({ [k]: k === 'extra' ? el.value : v });
  });
}
document.querySelectorAll('input[name=provider]').forEach((r) => {
  r.checked = r.value === s.provider;
  r.addEventListener('change', () => { save({ provider: r.value }); showProviderCards(r.value); });
});
showProviderCards(s.provider);

// Für entfernte lokale Server (nicht localhost) um Zugriff bitten
async function ensureHostPermission(url) {
  let u;
  try { u = new URL(url); } catch { throw new Error('Ungültige Server-Adresse.'); }
  if (['localhost', '127.0.0.1'].includes(u.hostname)) return;
  const origins = [`${u.protocol}//${u.hostname}/*`];
  if (await chrome.permissions.contains({ origins })) return;
  if (!(await chrome.permissions.request({ origins }))) throw new Error('Zugriff auf diesen Server wurde nicht erlaubt.');
}

document.querySelectorAll('[data-load]').forEach((b) => {
  b.addEventListener('click', async () => {
    const p = b.dataset.load;
    const st = document.querySelector(`[data-status="${p}"]`);
    b.disabled = true;
    setStatus(st, 'Lade Modelle …');
    try {
      if (p === 'local') await ensureHostPermission($('localUrl').value);
      const ids = await listModels(p, await getSettings());
      const dl = $(p + 'Models');
      dl.innerHTML = '';
      ids.forEach((id) => { const o = document.createElement('option'); o.value = id; dl.appendChild(o); });
      const input = $(p + 'Model');
      if (!input.value && ids.length) {
        input.value = ids[0];
        await save({ [p + 'Model']: ids[0] });
      }
      setStatus(st, ids.length
        ? `${ids.length} Modelle gefunden. Klick ins Modellfeld, um eines auszuwählen. Verbindung funktioniert.`
        : 'Verbindung ok, aber keine Modelle gefunden.', 'ok');
    } catch (e) {
      setStatus(st, e.message, 'err');
    } finally {
      b.disabled = false;
    }
  });
});

// Gemini Nano
const NANO_TEXT = {
  unsupported: 'Dieser Chrome bietet die Prompt API nicht an (mindestens Chrome 138 nötig).',
  unavailable: 'Gemini Nano ist auf diesem Gerät nicht verfügbar (Hardware, Speicherplatz oder Sprache).',
  downloadable: 'Verfügbar, aber noch nicht heruntergeladen. Klick auf „Modell herunterladen“.',
  downloading: 'Wird gerade heruntergeladen …',
  available: 'Bereit. Gemini Nano kann genutzt werden.'
};
async function nanoCheck() {
  const a = await nanoAvailability('de');
  setStatus($('nanoStatus'), NANO_TEXT[a] || a, a === 'available' ? 'ok' : a === 'downloadable' || a === 'downloading' ? '' : 'err');
  return a;
}
$('nanoCheck').addEventListener('click', nanoCheck);
$('nanoDownload').addEventListener('click', async () => {
  if (!nanoSupported()) return nanoCheck();
  $('nanoDownload').disabled = true;
  try {
    const session = await nanoCreate('', 'de', (p) => setStatus($('nanoStatus'), `Download: ${Math.round(p * 100)} %`));
    session.destroy();
    await nanoCheck();
  } catch (e) {
    setStatus($('nanoStatus'), 'Fehler: ' + e.message, 'err');
  } finally {
    $('nanoDownload').disabled = false;
  }
});

// Test
$('testGo').addEventListener('click', async () => {
  $('testGo').disabled = true;
  setStatus($('testStatus'), 'Optimiere …');
  const t0 = performance.now();
  const res = await chrome.runtime.sendMessage({ type: 'optimize', text: $('testInput').value, hostname: 'chatgpt.com' });
  $('testGo').disabled = false;
  if (!res?.ok) return setStatus($('testStatus'), res?.error || 'Unbekannter Fehler.', 'err');
  setStatus($('testStatus'), `Fertig in ${((performance.now() - t0) / 1000).toFixed(1)} s.`, 'ok');
  $('testOutput').value = res.text;
  $('testOutput').classList.remove('hidden');
});
