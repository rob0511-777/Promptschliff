// Gemini Nano über die Prompt API von Chrome (lokal, kostenlos).
const opts = (lang) => ({
  expectedInputs: [{ type: 'text', languages: [lang] }],
  expectedOutputs: [{ type: 'text', languages: [lang] }]
});

export function nanoSupported() {
  return typeof globalThis.LanguageModel !== 'undefined';
}

export async function nanoAvailability(lang = 'de') {
  if (!nanoSupported()) return 'unsupported';
  try {
    const a = await LanguageModel.availability(opts(lang));
    if (a === 'unavailable' && lang !== 'en') return nanoAvailability('en');
    return a;
  } catch (e) {
    if (lang !== 'en') return nanoAvailability('en');
    return 'unavailable';
  }
}

export async function nanoCreate(system, lang = 'de', onProgress) {
  if (!nanoSupported()) throw new Error('Gemini Nano wird von diesem Chrome nicht angeboten (Chrome 138+ nötig).');
  const base = {
    initialPrompts: system ? [{ role: 'system', content: system }] : [],
    monitor(m) {
      m.addEventListener('downloadprogress', (e) => onProgress && onProgress(e.loaded));
    }
  };
  try {
    return await LanguageModel.create({ ...base, ...opts(lang) });
  } catch (e) {
    if (lang !== 'en') return LanguageModel.create({ ...base, ...opts('en') });
    throw e;
  }
}

export async function nanoPrompt(system, user, lang) {
  const session = await nanoCreate(system, lang);
  try {
    return await session.prompt(user);
  } finally {
    session.destroy();
  }
}
