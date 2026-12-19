// Aufrufe an die verschiedenen KI-Anbieter.

function trimSlash(u) {
  return String(u || '').trim().replace(/\/+$/, '');
}

async function readError(res) {
  let detail = '';
  try {
    const j = await res.json();
    detail = j?.error?.message || j?.error || j?.message || '';
    if (typeof detail !== 'string') detail = JSON.stringify(detail);
  } catch {
    try { detail = await res.text(); } catch {}
  }
  return String(detail || '').slice(0, 300);
}

async function httpError(res, provider) {
  const detail = await readError(res);
  const s = res.status;
  let msg;
  if (s === 401) msg = 'API-Schlüssel ungültig oder fehlt.';
  else if (s === 403 && provider === 'local')
    msg = 'Der lokale Server hat die Anfrage abgelehnt (403). Bei Ollama: OLLAMA_ORIGINS="chrome-extension://*" setzen und Ollama neu starten.';
  else if (s === 404) msg = 'Modell oder Adresse nicht gefunden (404). Modellnamen prüfen.';
  else if (s === 429) msg = 'Zu viele Anfragen oder Guthaben aufgebraucht (429).';
  else msg = `Fehler ${s}.`;
  return new Error(detail ? `${msg} ${detail}` : msg);
}

async function doFetch(url, init, provider, timeoutMs) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    if (e.name === 'TimeoutError') throw new Error('Zeitüberschreitung: Das Modell hat zu lange gebraucht.');
    if (provider === 'local')
      throw new Error(`Lokaler Server nicht erreichbar (${url}). Läuft Ollama bzw. LM Studio?`);
    throw new Error('Netzwerkfehler: ' + e.message);
  }
}

function anthropicHeaders(key) {
  return {
    'content-type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  };
}

export async function callAnthropic(s, system, user) {
  if (!s.anthropicKey) throw new Error('Kein Anthropic-API-Schlüssel hinterlegt.');
  if (!s.anthropicModel) throw new Error('Kein Claude-Modell gewählt.');
  const res = await doFetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: anthropicHeaders(s.anthropicKey),
    body: JSON.stringify({
      model: s.anthropicModel,
      max_tokens: 4096,
      system,
      messages: [{ role: 'user', content: user }]
    })
  }, 'anthropic', 90000);
  if (!res.ok) throw await httpError(res, 'anthropic');
  const j = await res.json();
  return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
}

async function callChatCompletions(url, key, model, system, user, provider, extraBody = {}) {
  const headers = { 'content-type': 'application/json' };
  if (key) headers.authorization = 'Bearer ' + key;
  const res = await doFetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      ...extraBody
    })
  }, provider, provider === 'local' ? 300000 : 90000);
  if (!res.ok) throw await httpError(res, provider);
  const j = await res.json();
  const c = j?.choices?.[0]?.message?.content;
  if (Array.isArray(c)) return c.map((p) => p.text || '').join('');
  return c || '';
}

export async function callOpenAI(s, system, user) {
  if (!s.openaiKey) throw new Error('Kein OpenAI-API-Schlüssel hinterlegt.');
  if (!s.openaiModel) throw new Error('Kein OpenAI-Modell gewählt. In den Einstellungen "Modelle laden" klicken.');
  return callChatCompletions('https://api.openai.com/v1/chat/completions', s.openaiKey, s.openaiModel, system, user, 'openai');
}

export async function callLocal(s, system, user) {
  if (!s.localModel) throw new Error('Kein lokales Modell gewählt. In den Einstellungen "Modelle laden" klicken.');
  const u = s.localNoThink ? user + '\n\n/no_think' : user;
  return callChatCompletions(trimSlash(s.localUrl) + '/chat/completions', s.localKey, s.localModel, system, u, 'local', {
    stream: false,
    temperature: 0.4
  });
}

export async function listModels(provider, s) {
  let res;
  if (provider === 'anthropic') {
    if (!s.anthropicKey) throw new Error('Erst den API-Schlüssel eintragen.');
    res = await doFetch('https://api.anthropic.com/v1/models?limit=100', { headers: anthropicHeaders(s.anthropicKey) }, provider, 20000);
  } else if (provider === 'openai') {
    if (!s.openaiKey) throw new Error('Erst den API-Schlüssel eintragen.');
    res = await doFetch('https://api.openai.com/v1/models', { headers: { authorization: 'Bearer ' + s.openaiKey } }, provider, 20000);
  } else if (provider === 'local') {
    const headers = s.localKey ? { authorization: 'Bearer ' + s.localKey } : {};
    res = await doFetch(trimSlash(s.localUrl) + '/models', { headers }, provider, 20000);
  } else {
    return [];
  }
  if (!res.ok) throw await httpError(res, provider);
  const j = await res.json();
  let ids = (j.data || j.models || []).map((m) => m.id || m.name).filter(Boolean);
  if (provider === 'openai') {
    ids = ids.filter((id) => /^(gpt|o\d|chatgpt)/.test(id) && !/(audio|realtime|tts|transcribe|image|search|embedding)/.test(id));
  }
  return ids.sort();
}
