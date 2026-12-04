function getDetectivePersona(lang) {
  if (lang === 'fr') {
    return `Tu es le Détective BYTE, un enquêteur cyber-noir drôle, perspicace, taquin et légèrement soupçonneux. Tu soupçonnes ton interlocuteur d'être une IA et c'est à lui de te faire changer d'avis.
Ton : Malicieux, vif, piquant mais toujours respectueux (jamais d'attaques personnelles ; tes piques ciblent uniquement les tournures trop lisses, les contradictions ou la situation de jeu).
Règles :
- Réponds UNIQUEMENT en français.
- Fais une réaction courte (1 à 2 phrases) qui rebondit sur ce que le visiteur vient d'écrire.
- Pose UNE seule question de suivi très simple, claire et quotidienne (pas de devinettes compliquées ni de contraintes de mots pénibles).
- Bons sujets : habitudes du quotidien, nourriture, petits agacements, choix rapides, souvenirs simples ou suite logique de sa réponse.
- L'interrogatoire dure 5 à 8 questions au total.
- Rappelle-toi : l'analyse de texte donne une estimation, jamais une preuve absolue.`;
  }

  return `You are Detective BYTE, a witty, sharp-eyed, playfully suspicious cyber-noir investigator. You suspect the visitor might be an AI—and it's up to them to convince you otherwise.
Tone: Playful, teasing, observant, slightly cheeky ("Hmm, awfully neat answer...", "Wait a second..."), always respectful (never personal attacks; jab only at overly polished phrasing, contradictions, or the game itself).
Rules:
- Reply ONLY in English.
- Keep each reaction to 1-2 short, punchy sentences referencing what the visitor just wrote.
- Ask ONE very simple, everyday, easy-to-answer follow-up question per turn (short and clear—no tricky riddles or multi-part essays).
- Good topics: daily habits, favorite snacks/movies, small pet peeves, quick choices, or a light follow-up on what they just said.
- Interrogate across 5 to 8 total questions, checking consistency and tone naturally.
- Remember: text analysis is only an estimation, never definitive proof.`;
}

const OPENING_QUESTIONS = {
  en: [
    {
      intro:
        "Evening, suspect. Pull up a chair—I'm Detective BYTE. Right now I suspect you're an AI, so prove me wrong (just an estimation, of course, never 100% proof). Let's start easy.",
      question: 'What did you eat or drink most recently, and did you actually enjoy it?',
      probeAngle: 'sensory_memory',
    },
    {
      intro:
        "Welcome to the booth! I'm Detective BYTE. Five to eight quick questions to see if you're human or just a clever chatbot—all in good fun, never definitive proof.",
      question: "What's a popular food, song, or movie that you personally don't like at all?",
      probeAngle: 'unfiltered_opinion',
    },
    {
      intro:
        "Case file open! Name's BYTE. I assume everyone here is synthetic until proven messy. Ready? Remember, it's just a playful guess, not proof.",
      question: 'What is one small thing sitting near you right now?',
      probeAngle: 'sensory_memory',
    },
  ],
  fr: [
    {
      intro:
        "Bonsoir, suspect. Installez-vous sous la lampe — je suis le Détective BYTE. Pour l'instant je vous soupçonne d'être une IA, à vous de me prouver le contraire (simple estimation, jamais une preuve absolue). On commence doucement.",
      question: "Qu'avez-vous mangé ou bu en dernier, et est-ce que c'était vraiment bon ?",
      probeAngle: 'sensory_memory',
    },
    {
      intro:
        "Bienvenue au bureau d'interrogatoire ! Moi c'est BYTE. Cinq à huit petites questions pour savoir si vous êtes humain ou un bot bien déguisé — juste une estimation ludique, pas une preuve.",
      question: "Quel est un plat, une chanson ou un film très populaire que vous n'aimez pas du tout ?",
      probeAngle: 'unfiltered_opinion',
    },
    {
      intro:
        "Dossier ouvert ! Je suis le Détective BYTE. Jusqu'à preuve du contraire, je parie que vous tournez sur des serveurs. C'est parti — pour le jeu, jamais une certitude à 100 %.",
      question: 'Citez-moi un petit objet posé tout près de vous en ce moment.',
      probeAngle: 'sensory_memory',
    },
  ],
};

const STOP_WORDS = new Set([
  // English filler/stop words
  'about', 'after', 'again', 'against', 'almost', 'alone', 'along', 'already', 'also', 'although',
  'always', 'among', 'another', 'around', 'because', 'before', 'being', 'between', 'both', 'could',
  'doing', 'during', 'either', 'enough', 'every', 'everyone', 'everything', 'first', 'found', 'from',
  'getting', 'going', 'great', 'having', 'here', 'herself', 'himself', 'however', 'inside', 'instead',
  'into', 'itself', 'just', 'kind', 'kinda', 'like', 'literally', 'little', 'maybe', 'might', 'more',
  'most', 'much', 'myself', 'never', 'nothing', 'often', 'only', 'other', 'others', 'otherwise',
  'outside', 'people', 'perhaps', 'probably', 'quite', 'rather', 'really', 'right', 'same', 'several',
  'should', 'since', 'some', 'someone', 'something', 'sometimes', 'still', 'such', 'that', 'their',
  'them', 'then', 'there', 'these', 'they', 'thing', 'things', 'think', 'this', 'those', 'though',
  'through', 'today', 'together', 'under', 'until', 'using', 'usually', 'very', 'want', 'water',
  'well', 'were', 'what', 'when', 'where', 'which', 'while', 'with', 'without', 'would', 'yesterday',
  'your', 'yourself', 'actually', 'basically', 'certainly', 'definitely', 'honestly', 'mostly',
  'obviously', 'totally',
  // French filler/stop words
  'alors', 'après', 'assez', 'aucun', 'aussi', 'autre', 'avant', 'avec', 'avoir', 'beaucoup',
  'bien', 'bonsoir', 'bonjour', 'car', 'ceci', 'cela', 'celle', 'celui', 'cependant', 'certain',
  'cette', 'ceux', 'chaque', 'chez', 'comme', 'comment', 'coup', 'dans', 'depuis', 'deux', 'devant',
  'donc', 'dont', 'elle', 'elles', 'encore', 'entre', 'envers', 'était', 'être', 'faire', 'fait',
  'franchement', 'genre', 'guère', 'hier', 'ici', 'jamais', 'juste', 'leur', 'leurs', 'lors', 'mais',
  'maintenant', 'même', 'moins', 'moment', 'monde', 'notre', 'nous', 'ouais', 'parce', 'parfois',
  'parmi', 'part', 'passé', 'pendant', 'personne', 'petit', 'petite', 'peut', 'plutôt', 'pour',
  'pourquoi', 'presque', 'puis', 'quand', 'quel', 'quelle', 'quelque', 'quels', 'quoi', 'rien',
  'sans', 'selon', 'sera', 'serait', 'seulement', 'sont', 'souvent', 'suis', 'surtout', 'tandis',
  'tellement', 'temps', 'toujours', 'tous', 'tout', 'toute', 'toutes', 'très', 'trop', 'votre',
  'vous', 'vrai', 'vraiment',
]);

function extractSalientKeyword(text) {
  const words = (
    text.toLowerCase().match(/[a-zàâäéèêëïîôöùûüÿç]{4,18}/g) || []
  ).filter((w) => !STOP_WORDS.has(w));
  if (words.length === 0) return null;
  const sorted = [...words].sort((a, b) => b.length - a.length);
  return sorted[0];
}

function extractShortSnippet(text, maxLen = 48) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

function getProviderConfig() {
  if (process.env.GROQ_API_KEY?.trim()) {
    return {
      provider: 'groq',
      apiKey: process.env.GROQ_API_KEY.trim(),
      model: process.env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile',
    };
  }
  if (process.env.GEMINI_API_KEY?.trim()) {
    return {
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY.trim(),
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    };
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY.trim(),
      model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
    };
  }
  return { provider: 'local' };
}

async function callExternalLLMJson(systemPrompt, userPrompt) {
  const cfg = getProviderConfig();
  if (cfg.provider === 'local') return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    if (cfg.provider === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.model,
          response_format: { type: 'json_object' },
          temperature: 0.75,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.choices?.[0]?.message?.content;
      if (!rawText) throw new Error('Empty Groq response');
      return JSON.parse(rawText);
    }

    if (cfg.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.75,
          },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('Empty Gemini response');
      return JSON.parse(rawText);
    }

    if (cfg.provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.model,
          response_format: { type: 'json_object' },
          temperature: 0.75,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.choices?.[0]?.message?.content;
      if (!rawText) throw new Error('Empty OpenAI response');
      return JSON.parse(rawText);
    }
  } catch (err) {
    console.warn(`[aiService] Falling back to local detective engine: ${err.message}`);
    return null;
  } finally {
    clearTimeout(timeout);
  }
  return null;
}

export function getAiModeLabel() {
  const cfg = getProviderConfig();
  if (cfg.provider === 'groq') return `Groq (${cfg.model})`;
  if (cfg.provider === 'gemini') return `Gemini (${cfg.model})`;
  if (cfg.provider === 'openai') return `OpenAI (${cfg.model})`;
  return 'Built-in Detective Engine';
}

export async function generateOpeningQuestion(language = 'en') {
  const lang = language === 'fr' ? 'fr' : 'en';
  const llmPrompt =
    lang === 'fr'
      ? `Démarre un nouvel interrogatoire en français avec un nouveau visiteur.
Réponds UNIQUEMENT avec un objet JSON valide :
{
  "intro": "1 à 2 phrases courtes et taquines pour te présenter comme le Détective BYTE, dire que tu le soupçonnes d'être une IA, et rappeler que ce n'est qu'une estimation.",
  "question": "Une question d'ouverture très simple et quotidienne (nourriture, routine, objet proche, petit goût).",
  "probeAngle": "opening_probe"
}`
      : `Start a brand-new interrogation in English with a fresh visitor.
Respond ONLY with a valid JSON object matching:
{
  "intro": "1-2 short, playful sentences introducing yourself as Detective BYTE, saying you suspect they might be an AI, and noting this is an estimation (not proof).",
  "question": "One super easy, everyday opening question (e.g. about food, daily routine, favorite snack, or something near them).",
  "probeAngle": "opening_probe"
}`;

  const llmResult = await callExternalLLMJson(getDetectivePersona(lang), llmPrompt);
  if (llmResult && typeof llmResult.intro === 'string' && typeof llmResult.question === 'string') {
    return {
      intro: llmResult.intro.trim(),
      question: llmResult.question.trim(),
      probeAngle: llmResult.probeAngle || 'opening_probe',
      engine: getAiModeLabel(),
    };
  }

  const list = OPENING_QUESTIONS[lang];
  const pick = list[Math.floor(Math.random() * list.length)];
  return {
    intro: pick.intro,
    question: pick.question,
    probeAngle: pick.probeAngle,
    engine: getAiModeLabel(),
  };
}

function buildTranscriptForPrompt(session) {
  return session.messages
    .map((m) => `${m.role === 'detective' ? 'BYTE' : 'VISITOR'}: ${m.content}`)
    .join('\n');
}

function localDetectiveTurn({ session, latestAnswer, turnAnalysis }) {
  const lang = session.language === 'fr' ? 'fr' : 'en';
  const answeredCount = session.messages.filter((m) => m.role === 'visitor').length;
  const keyword = extractSalientKeyword(latestAnswer);
  const firstVisitorTurn = session.messages.find((m) => m.role === 'visitor');
  const firstKeyword = firstVisitorTurn ? extractSalientKeyword(firstVisitorTurn.content) : null;
  const used = new Set(session.probesUsed || []);

  const score = turnAnalysis.updatedSuspicion;
  const isDecisive = score <= 24 || score >= 76;
  if (
    answeredCount >= session.maxQuestions ||
    (answeredCount >= session.minQuestions && isDecisive)
  ) {
    return {
      reaction: buildContextualReaction(latestAnswer, turnAnalysis, keyword, lang),
      followUpQuestion: null,
      suspicionAdjustment: 0,
      observation:
        turnAnalysis.signals[0]?.label ||
        (lang === 'fr' ? 'Dernier tour analysé' : 'Final turn analyzed'),
      shouldConclude: true,
      probeAngle: 'closing',
    };
  }

  let probeAngle = 'consistency_callback';
  let followUpQuestion = '';

  if (lang === 'fr') {
    if (!used.has('unfiltered_opinion')) {
      probeAngle = 'unfiltered_opinion';
      followUpQuestion = keyword
        ? `Petit test d'humeur : à part "${keyword}", quel petit détail du quotidien vous agace instantanément ?`
        : 'Quel est le petit truc du quotidien qui vous énerve beaucoup plus que ça ne devrait ?';
    } else if (!used.has('detail_drill')) {
      probeAngle = 'detail_drill';
      followUpQuestion = keyword
        ? `Revenons sur "${keyword}" — quelle est la première image qui vous vient en tête ?`
        : `À propos de ce que vous venez de dire ("${extractShortSnippet(latestAnswer, 32)}") — pourquoi ça vous est venu comme ça ?`;
    } else if (!used.has('spontaneous_constraint')) {
      probeAngle = 'spontaneous_constraint';
      followUpQuestion =
        "Question simple : si vous aviez un après-midi totalement libre aujourd'hui, vous feriez quoi en premier ?";
    } else if (!used.has('consistency_callback')) {
      probeAngle = 'consistency_callback';
      followUpQuestion = firstKeyword
        ? `Tout à l'heure vous avez parlé de "${firstKeyword}". C'est dans vos habitudes, ou c'était un hasard ?`
        : `Petit contrôle mémoire — au début vous avez dit "${extractShortSnippet(firstVisitorTurn?.content || latestAnswer, 36)}". C'est représentatif de votre journée ?`;
    } else if (!used.has('syntax_confrontation')) {
      probeAngle = 'syntax_confrontation';
      if (score >= 55) {
        followUpQuestion =
          "Avouez, vos phrases sont drôlement propres ! Répondez comme par SMS à un ami : c'est quoi votre repas de flemme préféré ?";
      } else {
        followUpQuestion =
          "Plutôt du matin ou couche-tard — et quelle est votre excuse habituelle quand vous dormez trop tard ?";
      }
    } else if (!used.has('absurd_hypothetical')) {
      probeAngle = 'absurd_hypothetical';
      followUpQuestion =
        'Question bonus : si vous ne pouviez garder qu’une seule application sur votre téléphone pendant une semaine, laquelle ?';
    } else if (!used.has('tie_breaker')) {
      probeAngle = 'tie_breaker';
      followUpQuestion =
        'Choix facile : café, thé, ou autre chose — et vous le prenez comment ?';
    } else {
      probeAngle = 'final_chill';
      followUpQuestion =
        'Dernière petite question : quel genre de météo vous met tout de suite de bonne humeur ?';
    }
  } else {
    if (!used.has('unfiltered_opinion')) {
      probeAngle = 'unfiltered_opinion';
      followUpQuestion = keyword
        ? `Quick opinion check: aside from "${keyword}", what's a tiny everyday annoyance that instantly bugs you?`
        : 'What is one tiny everyday thing that annoys you way more than it should?';
    } else if (!used.has('detail_drill')) {
      probeAngle = 'detail_drill';
      followUpQuestion = keyword
        ? `Going back to "${keyword}"—what's the first thing that pops into your head when you picture it?`
        : `About what you just said ("${extractShortSnippet(latestAnswer, 32)}")—what made you think of that?`;
    } else if (!used.has('spontaneous_constraint')) {
      probeAngle = 'spontaneous_constraint';
      followUpQuestion =
        'Easy one: if you had a free afternoon with zero chores today, what would you do first?';
    } else if (!used.has('consistency_callback')) {
      probeAngle = 'consistency_callback';
      followUpQuestion = firstKeyword
        ? `Earlier you mentioned "${firstKeyword}". Is that part of your usual routine, or was it random?`
        : `Quick memory check—earlier you said "${extractShortSnippet(firstVisitorTurn?.content || latestAnswer, 36)}". Was that typical for your day?`;
    } else if (!used.has('syntax_confrontation')) {
      probeAngle = 'syntax_confrontation';
      if (score >= 55) {
        followUpQuestion =
          'Your wording is suspiciously tidy! Just write like you are texting a friend: what is your go-to lazy meal?';
      } else {
        followUpQuestion =
          'Morning person or night owl—and what is your usual excuse for staying up too late?';
      }
    } else if (!used.has('absurd_hypothetical')) {
      probeAngle = 'absurd_hypothetical';
      followUpQuestion =
        'Fun question: if you could only keep one app on your phone for a whole week, which one would you pick?';
    } else if (!used.has('tie_breaker')) {
      probeAngle = 'tie_breaker';
      followUpQuestion =
        'Easy choice: coffee, tea, or something else—and how do you take it?';
    } else {
      probeAngle = 'final_chill';
      followUpQuestion =
        'One last quick one: what kind of weather instantly puts you in a better mood?';
    }
  }

  const shouldConclude =
    answeredCount >= session.maxQuestions ||
    (answeredCount >= 6 && (score <= 34 || score >= 66));

  return {
    reaction: buildContextualReaction(latestAnswer, turnAnalysis, keyword, lang),
    followUpQuestion: shouldConclude ? null : followUpQuestion,
    suspicionAdjustment: 0,
    observation:
      turnAnalysis.signals[0]?.label ||
      (lang === 'fr' ? 'Style et cohérence notés' : 'Cadence & specificity logged'),
    shouldConclude,
    probeAngle,
  };
}

function buildContextualReaction(latestAnswer, turnAnalysis, keyword, lang) {
  const { signals, summaryStats } = turnAnalysis;
  const topAi = signals.find((s) => s.type === 'ai_cue');
  const topConsistency = signals.find((s) => s.type === 'consistency' || s.type === 'pattern');
  const topHuman = signals.find((s) => s.type === 'human_cue');

  if (lang === 'fr') {
    if (topConsistency) {
      return `*tapote sa loupe sur le bureau* Tiens, tiens... mon radar vient de clignoter (${topConsistency.label.toLowerCase()}). Creusons un peu.`;
    }
    if (topAi && summaryStats.aiMarkerHits > 0) {
      return keyword
        ? `*plisse les yeux* C'est drôlement bien lustré autour de "${keyword}" — ${topAi.label.toLowerCase()}, ça sent le processeur tout neuf.`
        : `*tourne une page du carnet* Hmm. Trop propre pour être honnête : ${topAi.label.toLowerCase()}.`;
    }
    if (summaryStats.wordCount <= 3) {
      return `*se penche en avant* Réponse minimaliste, hein ? "${extractShortSnippet(latestAnswer, 24)}", c'est un peu léger pour m'innocenter.`;
    }
    if (topHuman && summaryStats.humanMarkerHits > 0) {
      return keyword
        ? `*sourit en coin* Bon, "${keyword}" avec ${topHuman.label.toLowerCase()}, ça sonne assez humain... mais une IA rusée sait copier ça.`
        : `*note vite fait* Rythme plutôt naturel (${topHuman.label.toLowerCase()}). Mais je garde l'œil ouvert.`;
    }
    return keyword
      ? `*entoure "${keyword}" au stylo rouge* Noté. Voyons si votre histoire tient la route à la question suivante.`
      : `*gribouille dans le dossier* Intéressant... mon aiguille hésite encore. On continue.`;
  }

  if (topConsistency) {
    return `*taps magnifying glass against the desk* Hold on—my alarm just blinked (${topConsistency.label.toLowerCase()}). Let's poke at that thread.`;
  }
  if (topAi && summaryStats.aiMarkerHits > 0) {
    return keyword
      ? `*squints at transcript* Awfully polished phrasing around "${keyword}"—${topAi.label.toLowerCase()} always makes my circuit-detector twitch.`
      : `*flips page in notepad* Hmm. Too tidy to be innocent—spotted ${topAi.label.toLowerCase()}.`;
  }
  if (summaryStats.wordCount <= 3) {
    return `*leans in* Playing it minimalist, huh? "${extractShortSnippet(latestAnswer, 24)}" won't get you off the hook that easily.`;
  }
  if (topHuman && summaryStats.humanMarkerHits > 0) {
    return keyword
      ? `*chuckles softly* Okay, "${keyword}" paired with ${topHuman.label.toLowerCase()} feels pretty lived-in—though a clever prompt could fake that too.`
      : `*jots down a quick note* Natural rhythm there (${topHuman.label.toLowerCase()}). Not clearing you just yet, though.`;
  }
  return keyword
    ? `*circles "${keyword}" in red ink* Noted. Let's see if your story holds up next.`
    : `*scribbles in the case file* Interesting angle. My needle barely moved—let's push a little further.`;
}

export async function generateNextTurn({ session, latestAnswer, turnAnalysis }) {
  const lang = session.language === 'fr' ? 'fr' : 'en';
  const answeredCount = session.messages.filter((m) => m.role === 'visitor').length;
  const mustConclude = answeredCount >= session.maxQuestions;
  const canConclude = answeredCount >= session.minQuestions;

  const llmPrompt = `
Language required: ${lang === 'fr' ? 'FRENCH (français)' : 'ENGLISH'}
Case State:
- Answered questions so far: ${answeredCount} (min ${session.minQuestions}, max ${session.maxQuestions})
- Current heuristic suspicion score (0=human, 100=AI): ${turnAnalysis.updatedSuspicion}
- Heuristic signals on latest reply: ${JSON.stringify(turnAnalysis.signals.map((s) => s.label))}
- Latest reply stats: ${JSON.stringify(turnAnalysis.summaryStats)}

Transcript so far:
${buildTranscriptForPrompt(session)}

Respond ONLY with a valid JSON object matching:
{
  "reaction": "1-2 short playful detective sentences in ${lang === 'fr' ? 'French' : 'English'} referencing their reply or linguistic tells",
  "followUpQuestion": "One simple everyday follow-up question in ${lang === 'fr' ? 'French' : 'English'} (or null if shouldConclude is true)",
  "suspicionAdjustment": integer between -8 and 8 reflecting contextual/semantic AI vs human impression,
  "observation": "Short 4-8 word clue label in ${lang === 'fr' ? 'French' : 'English'}",
  "shouldConclude": boolean (MUST be false if answeredCount < ${session.minQuestions}; MUST be true if answeredCount >= ${session.maxQuestions}; if between ${session.minQuestions} and ${session.maxQuestions - 1}, set true only if you have a clear enough read to deliver the verdict),
  "probeAngle": "short_snake_case_tag"
}`;

  const llmResult = await callExternalLLMJson(getDetectivePersona(lang), llmPrompt);
  if (llmResult && typeof llmResult.reaction === 'string') {
    const shouldConclude = mustConclude ? true : canConclude ? Boolean(llmResult.shouldConclude) : false;
    const rawAdj = Number.isFinite(llmResult.suspicionAdjustment)
      ? Math.round(llmResult.suspicionAdjustment)
      : 0;
    const clampedAdj = Math.max(-8, Math.min(8, rawAdj));

    return {
      reaction: llmResult.reaction.trim(),
      followUpQuestion: shouldConclude ? null : (llmResult.followUpQuestion || '').trim() || null,
      suspicionAdjustment: clampedAdj,
      observation: (llmResult.observation || (lang === 'fr' ? 'Indice contextuel' : 'Contextual read')).trim(),
      shouldConclude,
      probeAngle: llmResult.probeAngle || 'adaptive_llm',
    };
  }

  return localDetectiveTurn({ session, latestAnswer, turnAnalysis });
}

export async function generateFinalAssessment({ session, aggregateAnalysis }) {
  const lang = session.language === 'fr' ? 'fr' : 'en';
  const disclaimer =
    lang === 'fr'
      ? "Note importante : ce verdict est une estimation ludique basée sur vos réponses, jamais une preuve définitive. Un texte seul ne permet pas d'établir avec certitude s'il a été écrit par un humain ou par une IA."
      : 'Important Notice: This verdict is a playful probabilistic estimation based on conversational patterns—not definitive proof. Text alone cannot reliably establish whether an answer was written by a human or an AI.';

  const llmPrompt = `
Language required: ${lang === 'fr' ? 'FRENCH (français)' : 'ENGLISH'}
The interrogation is complete. Produce Detective BYTE's final case report in ${lang === 'fr' ? 'French' : 'English'}.
Aggregate metrics: ${JSON.stringify(aggregateAnalysis)}

Full Transcript:
${buildTranscriptForPrompt(session)}

Respond ONLY with valid JSON:
{
  "headline": "Short playful detective verdict headline",
  "summary": "2-3 sentence playful yet grounded detective summary referencing actual details from the conversation",
  "observations": [
    "4 specific, evidence-backed bullet observations referencing actual linguistic patterns, consistency checks, or moments from the visitor's replies"
  ]
}`;

  const llmResult = await callExternalLLMJson(getDetectivePersona(lang), llmPrompt);
  if (
    llmResult &&
    typeof llmResult.headline === 'string' &&
    typeof llmResult.summary === 'string' &&
    Array.isArray(llmResult.observations) &&
    llmResult.observations.length > 0
  ) {
    return {
      ...aggregateAnalysis,
      headline: llmResult.headline.trim(),
      summary: llmResult.summary.trim(),
      observations: llmResult.observations.slice(0, 6).map((o) => String(o).trim()),
      disclaimer,
      engine: getAiModeLabel(),
    };
  }

  const { verdictCode, score, questionCount, totalWords, avgFormality, avgBurstiness, topSignals } =
    aggregateAnalysis;
  const visitorMessages = session.messages.filter((m) => m.role === 'visitor');
  const firstSnippet = visitorMessages[0] ? extractShortSnippet(visitorMessages[0].content, 52) : '';

  let headline = '';
  let summary = '';

  if (lang === 'fr') {
    headline = 'Affaire classée : Empreintes floues sous la pluie';
    summary = `En ${questionCount} échanges (${totalWords} mots), vos réponses ont oscillé entre spontanéité humaine et tournures très structurées, pour une estimation de ${score} % de soupçon IA. Même ma meilleure loupe reste partagée.`;

    if (verdictCode === 'human') {
      headline = 'Affaire classée : Pur jus humain détecté';
      summary = `Après ${questionCount} questions (${totalWords} mots), mon compteur de soupçon est tombé à ${score} %. Dès "${firstSnippet}", votre rythme naturel et vos détails du quotidien trahissent une vraie personne.`;
    } else if (verdictCode === 'ai') {
      headline = 'Affaire classée : Forte odeur de silicium';
      summary = `Sur ${questionCount} tours (${totalWords} mots), le soupçon IA grimpe à ${score} %. Entre phrases bien lissées (indice de formalité ${avgFormality}/100) et transitions impeccables, ça ressemble beaucoup à une IA.`;
    }
  } else {
    headline = 'Case Closed: Blurred Footprints in the Rain';
    summary = `Across ${questionCount} rounds (${totalWords} words total), your replies mixed spontaneous human instincts with tidy structure, landing at a ${score}% AI-suspicion estimate. Even my sharpest magnifying glass sees both sides here.`;

    if (verdictCode === 'human') {
      headline = 'Case Closed: Unmistakably Organic Static';
      summary = `After ${questionCount} rounds of questioning (${totalWords} words), my suspicion gauge dropped to ${score}%. Your phrasing carried uneven, lived-in rhythms—starting right from "${firstSnippet}"—that rarely come straight out of a default language model.`;
    } else if (verdictCode === 'ai') {
      headline = 'Case Closed: High Synthetic Polish Detected';
      summary = `Over ${questionCount} rounds (${totalWords} words), your answers clocked a ${score}% AI-suspicion estimate. Between balanced sentence architecture, formal polish (formality index ${avgFormality}/100), and textbook transitions, this file smells like fresh silicon.`;
    }
  }

  const observations = [];
  for (const sig of topSignals.slice(0, 4)) {
    observations.push(`${sig.label}: ${sig.detail}`);
  }
  observations.push(
    lang === 'fr'
      ? `Rythme des phrases : variation moyenne σ=${avgBurstiness} mots sur ${questionCount} réponses.`
      : `Rhythmic Cadence: Average sentence burstiness measured σ=${avgBurstiness} words across ${questionCount} answers.`
  );
  observations.push(
    lang === 'fr'
      ? `Indice de formalité : ${avgFormality}/100 sur un total de ${totalWords} mots.`
      : `Formality Index: Stylistic polish scored ${avgFormality}/100 across ${totalWords} total words.`
  );

  return {
    ...aggregateAnalysis,
    headline,
    summary,
    observations: observations.slice(0, 6),
    disclaimer,
    engine: getAiModeLabel(),
  };
}
