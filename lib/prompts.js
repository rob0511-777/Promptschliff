const PROFILES = {
  allgemein:
    'Mach den Prompt klarer, konkreter und vollständiger. Achte auf: Ziel, relevanten Kontext, ' +
    'gewünschtes Format und Umfang der Antwort sowie Qualitätskriterien. Nutze Absätze oder kurze ' +
    'Listen, wenn es die Lesbarkeit verbessert.',
  agent:
    'Der Prompt richtet sich an einen KI-Agenten oder Coding-Assistenten (z. B. Hermes Agent, ' +
    'Claude Code, Codex), der selbstständig Dateien liest, Befehle ausführt und Werkzeuge nutzt. ' +
    'Strukturiere ihn mit kurzen Überschriften: Ziel, Kontext, Anforderungen, Vorgehen (nur falls ' +
    'sinnvoll), Randbedingungen (was nicht verändert werden darf, keine destruktiven Aktionen ohne ' +
    'Rückfrage) sowie Ergebnis und Abnahmekriterien (woran erkennbar ist, dass die Aufgabe erledigt ' +
    'ist, z. B. laufende Tests). Bleib bei dem, was der Nutzer will, und plane nicht über die Aufgabe hinaus.',
  kompakt:
    'Mach den Prompt präziser und eindeutiger, aber nicht wesentlich länger. Streiche Füllwörter ' +
    'und ergänze nur, was für ein gutes Ergebnis wirklich fehlt.',
  video:
    'Der Prompt ist für ein KI-Videomodell (Text-zu-Video oder Bild-zu-Video), nicht für einen Chat. ' +
    'Schreibe ihn als einen zusammenhängenden, bildhaften Absatz ohne Überschriften, Listen oder Anweisungen ' +
    'wie „Erstelle“ oder „Bitte“. Beschreibe konkret und sichtbar: Motiv und Aussehen, die Handlung mit klarem ' +
    'Bewegungsablauf von Anfang bis Ende, Umgebung und Tageszeit, Kameraeinstellung (z. B. Totale, Halbnah, ' +
    'Nahaufnahme), Kamerabewegung (z. B. langsame Dolly-Fahrt, Schwenk, Drohnenflug, Handkamera), Licht, ' +
    'Farbstimmung und visuellen Stil (z. B. filmisch, 35 mm, Anime, Dokumentarfilm). Plane nur eine Hauptaktion ' +
    'pro Clip und beschreibe Bewegungen so, dass sie flüssig und glaubwürdig wirken. Übernimm dabei Intensität, ' +
    'Tempo und Fantasie des Nutzers vollständig (z. B. wild, verrückt, surreal, cartoonhaft) und schwäche sie nie ab.Erwähne keine Texte, Schriftzüge oder Dialoge, ' +
    'außer der Nutzer will sie. Übernimm Angaben zu Dauer, Seitenverhältnis oder Ton, wenn der Nutzer sie macht. ' +
    'Bleib je nach Ausführlichkeit bei etwa 50 bis 150 Wörtern, denn zu lange Prompts verwässern das Ergebnis.'
};

const DETAIL = {
  leicht: 'Ändere behutsam: beseitige Unklarheiten und ergänze nur das Nötigste.',
  mittel: 'Ergänze sinnvolle Details, damit die KI gezielt und passend antworten kann.',
  stark:
    'Arbeite den Prompt gründlich aus: ausführlich, gut strukturiert und mit allen Angaben, ' +
    'die für ein hervorragendes Ergebnis hilfreich sind.'
};

const LANGUAGE = {
  auto: 'Schreibe den verbesserten Prompt in derselben Sprache wie das Original.',
  de: 'Schreibe den verbesserten Prompt auf Deutsch.',
  en: 'Schreibe den verbesserten Prompt auf Englisch, auch wenn das Original eine andere Sprache hat.'
};

export function buildSystemPrompt(s) {
  const isVideo = s.profile === 'video';
  // Videomodelle arbeiten mit englischen Prompts meist am besten
  const lang = isVideo && s.language === 'auto'
    ? 'Schreibe den verbesserten Prompt auf Englisch, auch wenn das Original deutsch ist, denn Videomodelle verstehen Englisch am besten.'
    : (LANGUAGE[s.language] || LANGUAGE.auto);
  const parts = [
    'Du bist ein erfahrener Prompt-Engineer. Deine einzige Aufgabe ist es, den Prompt zu verbessern, ' +
      'den der Nutzer an eine KI schicken möchte.',
    '',
    'Regeln:',
    '1. Beantworte den Prompt NICHT und führe ihn nicht aus. Du schreibst ihn nur besser.',
    '2. Gib ausschließlich den fertigen, verbesserten Prompt aus. Keine Einleitung, keine Erklärung, ' +
      'keine Anführungszeichen und kein Codeblock um den gesamten Text.',
    '3. Erhalte die Absicht des Nutzers sowie alle Fakten, Namen, Zahlen, Dateipfade, Codeschnipsel und Links unverändert. ' +
      'Nennt der Nutzer eine Technologie, Sprache, ein Format oder ein Werkzeug (z. B. HTML, Python, eine einzelne Datei), ' +
      'übernimm das als verbindliche Vorgabe und lass es nie offen.',
    isVideo
      ? '4. Ergänze fehlende visuelle Details mit stimmigen Annahmen, die zur Absicht des Nutzers passen. ' +
        'Ändere nie, was er ausdrücklich vorgegeben hat. Verwende keine Platzhalter.'
      : '4. Erfinde keine Fakten. Fehlen wichtige Angaben, weise die KI an, vernünftige Annahmen zu treffen ' +
        'und zu benennen oder bei echten Unklarheiten zuerst nachzufragen. Verwende keine Platzhalter zum Ausfüllen.',
    isVideo
      ? '5. Beschreibe die Szene direkt, statt die KI anzusprechen.'
      : '5. Schreibe aus Sicht des Nutzers, der die KI direkt anspricht. Behalte die Anredeform (du oder Sie) des Originals bei.',
    '6. ' + lang,
    '',
    'Stil: ' + (PROFILES[s.profile] || PROFILES.allgemein),
    'Umfang: ' + (DETAIL[s.detail] || DETAIL.mittel)
  ];
  if (s.extra && s.extra.trim()) {
    parts.push('', 'Zusätzliche Wünsche des Nutzers:', s.extra.trim());
  }
  return parts.join('\n');
}

export function buildUserMessage(text, site) {
  const ctx = site ? `Der Prompt wird hier verwendet: ${site}.\n\n` : '';
  return `${ctx}Verbessere diesen Prompt:\n<prompt>\n${text}\n</prompt>`;
}

export function cleanOutput(out) {
  let t = String(out || '');
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (/<\/think>/i.test(t)) t = t.split(/<\/think>/i).pop();
  t = t.trim();
  const fence = t.match(/^```[\w-]*\n([\s\S]*?)\n```$/);
  if (fence) t = fence[1].trim();
  t = t.replace(/^<prompt>\s*/i, '').replace(/\s*<\/prompt>$/i, '');
  t = t.replace(/^(verbesserter|optimierter|improved|optimized)\s+prompt\s*:\s*/i, '');
  return t.trim();
}

export function detectLanguage(text) {
  return /[äöüß]|\b(und|der|die|das|ich|nicht|mit|eine?|ist|für|bitte|mir|wie)\b/i.test(text) ? 'de' : 'en';
}

const SITES = {
  'claude.ai': 'Claude',
  'chatgpt.com': 'ChatGPT',
  'chat.openai.com': 'ChatGPT',
  'gemini.google.com': 'Gemini',
  'aistudio.google.com': 'Google AI Studio',
  'chat.mistral.ai': 'Mistral Le Chat',
  'www.perplexity.ai': 'Perplexity',
  'chat.deepseek.com': 'DeepSeek',
  'grok.com': 'Grok',
  'copilot.microsoft.com': 'Microsoft Copilot',
  'chat.qwen.ai': 'Qwen Chat'
};

export function siteName(hostname) {
  if (!hostname) return '';
  return SITES[hostname] || hostname;
}
