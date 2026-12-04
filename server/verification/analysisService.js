const AI_CLICHE_PATTERNS = [
  // English AI markers
  {
    pattern: /\bdelv(e|ing|ed)\b/i,
    label: { en: 'AI vocabulary ("delve")', fr: 'Vocabulaire typique IA ("delve")' },
    weight: 10,
  },
  {
    pattern: /\btapestry\b/i,
    label: { en: 'AI metaphor ("tapestry")', fr: 'Métaphore IA ("tapestry")' },
    weight: 10,
  },
  {
    pattern: /\btestament\b/i,
    label: { en: 'AI phrasing ("testament")', fr: 'Tournure IA ("testament")' },
    weight: 8,
  },
  {
    pattern: /\bmultifaceted\b/i,
    label: { en: 'Formal buzzword ("multifaceted")', fr: 'Mot-valise formel ("multifaceted")' },
    weight: 9,
  },
  {
    pattern: /\b(moreover|furthermore|additionally)\b/i,
    label: { en: 'Essay transition marker', fr: 'Connecteur logique académique' },
    weight: 6,
  },
  {
    pattern: /\b(in conclusion|in summary|ultimately)\b/i,
    label: { en: 'Summary transition phrase', fr: 'Formule de conclusion scolaire' },
    weight: 7,
  },
  {
    pattern: /\b(it['’]s worth noting|it is important to note|crucial to remember)\b/i,
    label: { en: 'Didactic framing phrase', fr: 'Tournure didactique IA' },
    weight: 10,
  },
  {
    pattern: /\b(on the one hand|on the other hand|both sides|various factors)\b/i,
    label: { en: 'Balanced diplomatic hedging', fr: 'Prudence diplomatique équilibrée' },
    weight: 8,
  },
  {
    pattern: /\b(navigate|landscape|resonate|underscore|pivotal|foster|holistic|intricate)\b/i,
    label: { en: 'Polished LLM lexicon', fr: 'Lexique IA trop poli' },
    weight: 6,
  },
  {
    pattern: /\b(as an ai|language model)\b/i,
    label: { en: 'Direct synthetic self-reference', fr: 'Aveu direct de modèle IA' },
    weight: 35,
  },
  {
    pattern: /\bnot only\b[\s\S]{1,80}\bbut also\b/i,
    label: { en: 'Symmetrical "not only... but also" syntax', fr: 'Symétrie "non seulement... mais aussi"' },
    weight: 7,
  },

  // French AI markers
  {
    pattern: /\b(il est important de noter|il convient de souligner|il est essentiel de)\b/i,
    label: { en: 'Didactic French LLM phrase', fr: 'Tournure didactique typique IA' },
    weight: 10,
  },
  {
    pattern: /\b(en conclusion|en somme|en définitive|pour conclure)\b/i,
    label: { en: 'Formal French summary marker', fr: 'Formule de conclusion très IA' },
    weight: 8,
  },
  {
    pattern: /\b(par ailleurs|de plus|en outre|néanmoins|toutefois)\b/i,
    label: { en: 'Academic French transition', fr: 'Connecteur logique de dissertation' },
    weight: 6,
  },
  {
    pattern: /\b(d['’]une part|d['’]autre part|plusieurs facteurs|nuancé|multidimensionnel|holistique|tapisserie)\b/i,
    label: { en: 'Balanced French LLM phrasing', fr: 'Nuance équilibrée typique d’un LLM' },
    weight: 8,
  },
  {
    pattern: /\b(en tant qu['’]ia|intelligence artificielle|modèle de langage)\b/i,
    label: { en: 'Direct synthetic self-reference', fr: 'Référence directe à une IA' },
    weight: 30,
  },
  {
    pattern: /\bnon seulement\b[\s\S]{1,80}\bmais (?:aussi|également)\b/i,
    label: { en: 'Symmetrical French syntax', fr: 'Symétrie "non seulement... mais aussi"' },
    weight: 7,
  },
];

const HUMAN_SPONTANEITY_PATTERNS = [
  // English spontaneity
  {
    pattern: /\b(idk|tbh|ngl|imo|lol|lmao|haha|hehe|omg|bruh|kinda|sorta|gonna|wanna|gotta|dunno)\b/i,
    label: { en: 'Casual conversational shorthand', fr: 'Abréviation familière spontanée' },
    weight: -7,
  },
  {
    pattern: /\b(i['’]m|don['’]t|can['’]t|won['’]t|didn['’]t|isn['’]t|it['’]s|that['’]s|i['’]ve|you['’]re|we['’]re)\b/i,
    label: { en: 'Natural contractions', fr: 'Contractions naturelles' },
    weight: -3,
  },
  {
    pattern: /(\.\.\.|!!+|\?!|!\?)/,
    label: { en: 'Expressive informal punctuation', fr: 'Ponctuation expressive spontanée' },
    weight: -5,
  },
  {
    pattern: /\b(honestly|literally|weirdly|actually|ugh|meh|oof|hmm|wait|oh)\b/i,
    label: { en: 'Spontaneous discourse marker', fr: 'Tic de langage spontané' },
    weight: -4,
  },

  // French spontaneity
  {
    pattern: /\b(mdr|ptdr|jsp|tkt|jsuis|chui|j['’]suis|ouais|nan|bah|euh|bof|pff|grave)\b/i,
    label: { en: 'Casual French slang', fr: 'Argot / familier très humain' },
    weight: -7,
  },
  {
    pattern: /\b(du coup|franchement|bref|genre|en vrai|trop|j['’]ai|c['’]est|j['’]me|y['’]a)\b/i,
    label: { en: 'Natural French oral phrasing', fr: 'Tournure orale naturelle ("du coup", "genre"...)' },
    weight: -4,
  },
];

function pickText(obj, lang) {
  return obj[lang === 'fr' ? 'fr' : 'en'];
}

const FRENCH_HINT_WORDS = new Set([
  'je', 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'moi', 'toi',
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'au', 'aux', 'ce', 'cette', 'ces',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'votre',
  'est', 'suis', 'es', 'sommes', 'êtes', 'sont', 'était', 'être', 'avoir', 'ai', 'as', 'avons', 'avez', 'ont',
  'pas', 'plus', 'jamais', 'rien', 'tout', 'tous', 'toute', 'toutes', 'très', 'trop', 'bien', 'mal',
  'mais', 'ou', 'et', 'donc', 'car', 'ni', 'que', 'qui', 'quoi', 'quand', 'comment', 'pourquoi', 'où',
  'avec', 'sans', 'dans', 'sur', 'sous', 'pour', 'par', 'chez', 'entre', 'depuis', 'pendant',
  'oui', 'non', 'ouais', 'nan', 'bah', 'euh', 'bof', 'mdr', 'ptdr', 'jsp', 'tkt', 'jsuis', 'chui',
  'coup', 'franchement', 'genre', 'bref', 'grave', 'vraiment', 'parce', 'alors', 'aussi', 'encore',
  'bonjour', 'bonsoir', 'salut', 'merci', 'hier', 'demain', 'matin', 'soir', 'café', 'thé', 'eau',
]);

const ENGLISH_HINT_WORDS = new Set([
  'i', 'you', 'he', 'she', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'the', 'a', 'an', 'this', 'that', 'these', 'those', 'my', 'your', 'his', 'their', 'our',
  'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
  'not', 'no', 'yes', 'yeah', 'yep', 'nope', 'never', 'always', 'nothing', 'everything', 'very', 'really',
  'but', 'and', 'or', 'so', 'because', 'if', 'when', 'where', 'why', 'how', 'what', 'which', 'who',
  'with', 'without', 'in', 'on', 'at', 'for', 'from', 'to', 'of', 'about', 'into', 'between',
  'would', 'could', 'should', 'can', 'will', 'might', 'just', 'like', 'honestly', 'actually', 'probably',
  'idk', 'tbh', 'ngl', 'imo', 'lol', 'lmao', 'gonna', 'wanna', 'kinda', 'sorta', 'ugh', 'meh',
  'hello', 'hey', 'thanks', 'yesterday', 'today', 'tomorrow', 'morning', 'night', 'coffee', 'tea', 'water',
]);

export function detectLanguage(text, fallbackLang = 'en') {
  const lower = (text || '').toLowerCase();
  if (!lower.trim()) return fallbackLang === 'fr' ? 'fr' : 'en';

  let frScore = 0;
  let enScore = 0;

  // French-specific diacritics & apostrophe contractions
  const frAccents = lower.match(/[àâäéèêëïîôöùûüÿçœæ]/g) || [];
  frScore += frAccents.length * 2;

  if (/\b(?:c['’]est|j['’]ai|j['’]suis|n['’]est|qu['’]|l['’]|d['’]|s['’]|m['’]|t['’])/i.test(lower)) {
    frScore += 3;
  }
  if (/\b(?:i['’]m|don['’]t|didn['’]t|can['’]t|won['’]t|it['’]s|that['’]s|you['’]re|we['’]re|i['’]ve)\b/i.test(lower)) {
    enScore += 3;
  }

  const tokens = lower.match(/[a-zàâäéèêëïîôöùûüÿçœæ]+/g) || [];
  for (const tok of tokens) {
    if (FRENCH_HINT_WORDS.has(tok)) frScore += 2;
    if (ENGLISH_HINT_WORDS.has(tok)) enScore += 2;
  }

  if (frScore > enScore) return 'fr';
  if (enScore > frScore) return 'en';
  return fallbackLang === 'fr' ? 'fr' : 'en';
}

function splitSentences(text) {
  const raw = text
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return raw.length > 0 ? raw : [text.trim()].filter(Boolean);
}

function tokenizeWords(text) {
  return (text.toLowerCase().match(/[a-zàâäéèêëïîôöùûüÿçœæ0-9'’]+/gi) || []).filter(Boolean);
}

function calcStdDev(numbers) {
  if (numbers.length <= 1) return 0;
  const mean = numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
  const variance = numbers.reduce((sum, n) => sum + (n - mean) ** 2, 0) / numbers.length;
  return Math.sqrt(variance);
}

function extractBigramSet(words) {
  const bigrams = new Set();
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.add(`${words[i]} ${words[i + 1]}`);
  }
  return bigrams;
}

function checkCrossTurnPatterns(text, words, session, lang) {
  const signals = [];
  let delta = 0;

  const previousVisitorMessages = session.messages.filter((m) => m.role === 'visitor');
  if (previousVisitorMessages.length === 0) {
    return { signals, delta, repetitionScore: 0 };
  }

  const currentBigrams = extractBigramSet(words);
  let maxOverlapRatio = 0;
  let repeatedPhrase = '';

  for (const prev of previousVisitorMessages) {
    const prevWords = tokenizeWords(prev.content);
    const prevBigrams = extractBigramSet(prevWords);
    if (currentBigrams.size > 2 && prevBigrams.size > 2) {
      let overlap = 0;
      let sample = '';
      for (const bg of currentBigrams) {
        if (prevBigrams.has(bg)) {
          overlap += 1;
          if (!sample) sample = bg;
        }
      }
      const ratio = overlap / Math.min(currentBigrams.size, prevBigrams.size);
      if (ratio > maxOverlapRatio) {
        maxOverlapRatio = ratio;
        repeatedPhrase = sample;
      }
    }
  }

  if (maxOverlapRatio >= 0.35 && words.length >= 6) {
    delta += 9;
    signals.push({
      type: 'pattern',
      label: lang === 'fr' ? 'Répétition de formulations' : 'Repetitive phrasing across turns',
      detail:
        lang === 'fr'
          ? `Réutilisation de tournures précédentes (ex: "${repeatedPhrase}", ${Math.round(maxOverlapRatio * 100)}% de chevauchement).`
          : `Reused earlier phrase patterns (e.g. "${repeatedPhrase}") with ${Math.round(maxOverlapRatio * 100)}% bigram overlap.`,
      weight: 9,
    });
  }

  const prevAvgLengths = previousVisitorMessages
    .map((m) => m.analysis?.summaryStats?.avgSentenceLength)
    .filter((v) => typeof v === 'number' && v > 0);
  if (prevAvgLengths.length >= 2) {
    const historicalAvg = prevAvgLengths.reduce((a, b) => a + b, 0) / prevAvgLengths.length;
    const sentences = splitSentences(text);
    const currentAvg = words.length / Math.max(sentences.length, 1);
    if (Math.abs(currentAvg - historicalAvg) > 14 && words.length >= 15) {
      delta += 6;
      signals.push({
        type: 'consistency',
        label: lang === 'fr' ? 'Changement brutal de rythme' : 'Sudden cadence shift',
        detail:
          lang === 'fr'
            ? `Longueur moyenne passée de ~${historicalAvg.toFixed(1)} à ${currentAvg.toFixed(1)} mots/phrase.`
            : `Sentence length jumped from ~${historicalAvg.toFixed(1)} words/sentence to ${currentAvg.toFixed(1)}.`,
        weight: 6,
      });
    }
  }

  const lower = text.toLowerCase();
  const prevNeverMatches = previousVisitorMessages
    .flatMap((m) => [
      ...m.content
        .toLowerCase()
        .matchAll(/\b(?:never|jamais)\s+(?:have\s+|had\s+|been\s+|tried\s+|liked\s+|used\s+|aimé\s+|essayé\s+|bu\s+|mangé\s+)?([a-zàâäéèêëïîôöùûüÿç]{4,16})\b/g),
    ])
    .map((match) => match[1]);

  for (const subject of prevNeverMatches) {
    if (
      subject &&
      !['really', 'actually', 'thought', 'going', 'would', 'vraiment', 'trop'].includes(subject) &&
      new RegExp(
        `\\b(love|enjoy|tried|yesterday|usually|always|adore|aime|souvent|toujours|hier)\\b[\\s\\S]{0,25}\\b${subject}\\b`,
        'i'
      ).test(lower)
    ) {
      delta += 10;
      signals.push({
        type: 'consistency',
        label:
          lang === 'fr'
            ? `Contradiction possible sur "${subject}"`
            : `Potential contradiction around "${subject}"`,
        detail:
          lang === 'fr'
            ? `Une réponse précédente excluait "${subject}", alors que celle-ci y fait référence positivement.`
            : `Earlier statement ruled out "${subject}", yet current reply references it positively or habitually.`,
        weight: 10,
      });
      break;
    }
  }

  return {
    signals,
    delta,
    repetitionScore: Math.round(maxOverlapRatio * 100),
  };
}

export function analyzeTurn(answerText, session) {
  const lang = session.language === 'fr' ? 'fr' : 'en';
  const trimmed = (answerText || '').trim();
  const sentences = splitSentences(trimmed);
  const words = tokenizeWords(trimmed);
  const wordCount = words.length;
  const sentenceCount = sentences.length;

  const sentenceLengths = sentences.map((s) => tokenizeWords(s).length).filter((n) => n > 0);
  const avgSentenceLength = wordCount / Math.max(sentenceCount, 1);
  const burstiness = calcStdDev(sentenceLengths);
  const uniqueWords = new Set(words);
  const lexicalDiversity = wordCount > 0 ? uniqueWords.size / wordCount : 0;

  let turnDelta = 0;
  const signals = [];

  let aiMarkerHits = 0;
  for (const rule of AI_CLICHE_PATTERNS) {
    if (rule.pattern.test(trimmed)) {
      aiMarkerHits += 1;
      turnDelta += rule.weight;
      const lbl = pickText(rule.label, lang);
      signals.push({
        type: 'ai_cue',
        label: lbl,
        detail:
          lang === 'fr'
            ? `Indice détecté : ${lbl.toLowerCase()}.`
            : `Detected pattern matching ${lbl.toLowerCase()}.`,
        weight: rule.weight,
      });
    }
  }

  const hasMarkdownBullets = /(^|\n)\s*([-*]|\d+\.)\s+\S+/m.test(trimmed);
  const hasMarkdownBold = /\*\*[^*]+\*\*/.test(trimmed);
  const emDashCount = (trimmed.match(/—|--/g) || []).length;

  if (hasMarkdownBullets) {
    turnDelta += 12;
    signals.push({
      type: 'ai_cue',
      label: lang === 'fr' ? 'Liste structurée en puces' : 'Structured list formatting',
      detail:
        lang === 'fr'
          ? 'Utilisation d’une liste à puces ou numérotée dans un chat spontané.'
          : 'Used bulleted or numbered list structure in a conversational chat.',
      weight: 12,
    });
  }
  if (hasMarkdownBold) {
    turnDelta += 11;
    signals.push({
      type: 'ai_cue',
      label: lang === 'fr' ? 'Mise en gras Markdown' : 'Markdown bold emphasis',
      detail:
        lang === 'fr'
          ? 'Utilisation du format "**gras**" typique des sorties de LLM.'
          : 'Used "**bold**" markdown formatting typical of LLM outputs.',
      weight: 11,
    });
  }
  if (emDashCount >= 2) {
    turnDelta += 6;
    signals.push({
      type: 'ai_cue',
      label: lang === 'fr' ? 'Abus de tirets cadratins' : 'Heavy em-dash cadence',
      detail:
        lang === 'fr'
          ? `${emDashCount} tirets longs utilisés pour polir la phrase.`
          : `Included ${emDashCount} em-dashes for parenthetical polish.`,
      weight: 6,
    });
  }

  let humanMarkerHits = 0;
  for (const rule of HUMAN_SPONTANEITY_PATTERNS) {
    if (rule.pattern.test(trimmed)) {
      humanMarkerHits += 1;
      turnDelta += rule.weight;
      const lbl = pickText(rule.label, lang);
      signals.push({
        type: 'human_cue',
        label: lbl,
        detail:
          lang === 'fr'
            ? `Marqueur relevé : ${lbl.toLowerCase()}.`
            : `Observed ${lbl.toLowerCase()}.`,
        weight: rule.weight,
      });
    }
  }

  const startsLowercase = /^[a-zàâäéèêëïîôöùûüÿç]/.test(trimmed);
  const lacksFinalPunctuation = wordCount >= 4 && !/[.!?…]$/.test(trimmed);
  if (startsLowercase || lacksFinalPunctuation) {
    turnDelta -= 5;
    signals.push({
      type: 'human_cue',
      label: lang === 'fr' ? 'Écriture relâchée de chat' : 'Unpolished chat mechanics',
      detail:
        lang === 'fr'
          ? startsLowercase
            ? 'Réponse commencée sans majuscule.'
            : 'Point final omis, style message rapide.'
          : startsLowercase
          ? 'Began response in lowercase without formal capitalization.'
          : 'Skipped trailing period in casual chat style.',
      weight: -5,
    });
  }

  if (sentenceLengths.length >= 3) {
    if (burstiness < 2.6 && avgSentenceLength >= 12) {
      turnDelta += 8;
      signals.push({
        type: 'pattern',
        label: lang === 'fr' ? 'Longueur de phrases trop régulière' : 'Uniform sentence cadence',
        detail:
          lang === 'fr'
            ? `Faible variation (σ=${burstiness.toFixed(1)} mots) sur ${sentenceLengths.length} phrases.`
            : `Low length variance (σ=${burstiness.toFixed(1)} words) across ${sentenceLengths.length} sentences.`,
        weight: 8,
      });
    } else if (burstiness >= 5.5) {
      turnDelta -= 5;
      signals.push({
        type: 'human_cue',
        label: lang === 'fr' ? 'Rythme irrégulier naturel' : 'High rhythmic burstiness',
        detail:
          lang === 'fr'
            ? `Variation naturelle de longueur de phrase (σ=${burstiness.toFixed(1)} mots).`
            : `Natural variation in sentence length (σ=${burstiness.toFixed(1)} words).`,
        weight: -5,
      });
    }
  }

  if (wordCount >= 75 && humanMarkerHits === 0) {
    turnDelta += 7;
    signals.push({
      type: 'ai_cue',
      label: lang === 'fr' ? 'Paragraphe trop rédigé' : 'Unprompted essay-length polish',
      detail:
        lang === 'fr'
          ? `${wordCount} mots sans aucune familiarité ni contraction orale.`
          : `${wordCount} words with zero casual contractions or informal markers.`,
      weight: 7,
    });
  } else if (wordCount <= 3) {
    signals.push({
      type: 'pattern',
      label: lang === 'fr' ? 'Réponse ultra-courte' : 'Ultra-brief evasion',
      detail:
        lang === 'fr'
          ? 'Réponse très courte : peu d’indices linguistiques exploitables.'
          : 'Very short answer leaves limited linguistic fingerprint.',
      weight: 0,
    });
  }

  const crossTurn = checkCrossTurnPatterns(trimmed, words, session, lang);
  turnDelta += crossTurn.delta;
  signals.push(...crossTurn.signals);

  const boundedDelta = Math.max(-18, Math.min(24, Math.round(turnDelta)));
  const previousScore = session.suspicionScore ?? 60;
  const updatedSuspicion = Math.max(6, Math.min(95, previousScore + boundedDelta));

  const formalityScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        50 +
          aiMarkerHits * 14 +
          (hasMarkdownBold ? 15 : 0) -
          humanMarkerHits * 12 -
          (startsLowercase ? 10 : 0)
      )
    )
  );

  return {
    turnSuspicionDelta: boundedDelta,
    updatedSuspicion,
    signals,
    summaryStats: {
      wordCount,
      sentenceCount,
      avgSentenceLength: Number(avgSentenceLength.toFixed(1)),
      burstiness: Number(burstiness.toFixed(1)),
      lexicalDiversity: Number(lexicalDiversity.toFixed(2)),
      aiMarkerHits,
      humanMarkerHits,
      formalityScore,
      repetitionScore: crossTurn.repetitionScore,
    },
  };
}

export function aggregateSessionAnalysis(session) {
  const lang = session.language === 'fr' ? 'fr' : 'en';
  const visitorTurns = session.messages.filter((m) => m.role === 'visitor');
  const allSignals = visitorTurns.flatMap((m) => m.analysis?.signals || []);
  const totalWords = visitorTurns.reduce(
    (sum, m) => sum + (m.analysis?.summaryStats?.wordCount || 0),
    0
  );
  const avgFormality =
    visitorTurns.length > 0
      ? Math.round(
          visitorTurns.reduce(
            (sum, m) => sum + (m.analysis?.summaryStats?.formalityScore || 50),
            0
          ) / visitorTurns.length
        )
      : 50;
  const avgBurstiness =
    visitorTurns.length > 0
      ? Number(
          (
            visitorTurns.reduce(
              (sum, m) => sum + (m.analysis?.summaryStats?.burstiness || 0),
              0
            ) / visitorTurns.length
          ).toFixed(1)
        )
      : 0;
  const totalAiCues = allSignals.filter((s) => s.type === 'ai_cue').length;
  const totalHumanCues = allSignals.filter((s) => s.type === 'human_cue').length;
  const consistencyFlags = allSignals.filter(
    (s) => s.type === 'consistency' || s.type === 'pattern'
  );

  const score = session.suspicionScore;
  let classification =
    lang === 'fr' ? 'Indécis / Signaux mixtes' : 'Inconclusive / Mixed Signals';
  let verdictCode = 'mixed';
  if (score <= 36) {
    classification = lang === 'fr' ? 'Probablement Humain' : 'Likely Human';
    verdictCode = 'human';
  } else if (score >= 64) {
    classification =
      lang === 'fr'
        ? 'Probablement IA ou assisté par IA'
        : 'Likely AI-Generated or AI-Assisted';
    verdictCode = 'ai';
  }

  return {
    score,
    classification,
    verdictCode,
    questionCount: visitorTurns.length,
    totalWords,
    avgFormality,
    avgBurstiness,
    totalAiCues,
    totalHumanCues,
    consistencyFlagsCount: consistencyFlags.length,
    topSignals: deduplicateSignals(allSignals).slice(0, 8),
  };
}

function deduplicateSignals(signals) {
  const seen = new Set();
  const unique = [];
  const sorted = [...signals].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  for (const sig of sorted) {
    if (!seen.has(sig.label)) {
      seen.add(sig.label);
      unique.push(sig);
    }
  }
  return unique;
}
