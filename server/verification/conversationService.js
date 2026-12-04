import crypto from 'node:crypto';
import {
  analyzeTurn,
  aggregateSessionAnalysis,
  detectLanguage,
} from './analysisService.js';
import {
  generateOpeningQuestion,
  generateNextTurn,
  generateFinalAssessment,
  getAiModeLabel,
} from './aiService.js';

const sessions = new Map();
const MAX_SESSIONS = 500;
const MIN_QUESTIONS = 5;
const MAX_QUESTIONS = 8;

function pruneOldSessions() {
  if (sessions.size < MAX_SESSIONS) return;
  const oldestKey = sessions.keys().next().value;
  if (oldestKey) sessions.delete(oldestKey);
}

function normalizeLang(language) {
  return language === 'fr' ? 'fr' : 'en';
}

export function getSuspicionLabel(score, language = 'en') {
  const lang = normalizeLang(language);
  if (lang === 'fr') {
    if (score <= 25) return 'Clairement humain';
    if (score <= 42) return 'Plutôt humain';
    if (score <= 58) return 'Difficile à cerner';
    if (score <= 74) return 'Suspectement lisse';
    return 'Très robotique';
  }

  if (score <= 25) return 'Clearly Organic';
  if (score <= 42) return 'Leaning Human';
  if (score <= 58) return 'Hard to Read';
  if (score <= 74) return 'Suspiciously Polished';
  return 'High Synthetic Vibes';
}

function toPublicSession(session) {
  const answeredCount = session.messages.filter((m) => m.role === 'visitor').length;
  return {
    id: session.id,
    language: session.language,
    status: session.status,
    questionNumber: session.currentQuestionNumber,
    answeredCount,
    minQuestions: session.minQuestions,
    maxQuestions: session.maxQuestions,
    suspicionScore: session.suspicionScore,
    suspicionLabel: getSuspicionLabel(session.suspicionScore, session.language),
    suspicionHistory: session.suspicionHistory,
    recentClues: session.recentClues.slice(-6),
    engine: getAiModeLabel(),
    messages: session.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      reaction: m.reaction || null,
      question: m.question || null,
      questionNumber: m.questionNumber || null,
      timestamp: m.timestamp,
      signals: m.analysis?.signals || null,
    })),
    verdict: session.verdict,
    createdAt: session.createdAt,
  };
}

export async function createInvestigation(language = 'en') {
  pruneOldSessions();
  const lang = normalizeLang(language);
  const id = crypto.randomUUID();
  const opening = await generateOpeningQuestion(lang);
  const now = new Date().toISOString();

  const session = {
    id,
    language: lang,
    status: 'active',
    minQuestions: MIN_QUESTIONS,
    maxQuestions: MAX_QUESTIONS,
    currentQuestionNumber: 1,
    suspicionScore: 60,
    suspicionHistory: [{ questionNumber: 0, score: 60, delta: 0 }],
    probesUsed: [opening.probeAngle],
    recentClues: [],
    messages: [
      {
        id: crypto.randomUUID(),
        role: 'detective',
        reaction: opening.intro,
        question: opening.question,
        content: `${opening.intro}\n\n${opening.question}`,
        questionNumber: 1,
        timestamp: now,
      },
    ],
    verdict: null,
    createdAt: now,
  };

  sessions.set(id, session);
  return toPublicSession(session);
}

export function getInvestigation(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) return null;
  return toPublicSession(session);
}

export async function submitVisitorAnswer(sessionId, rawAnswer) {
  const session = sessions.get(sessionId);
  const answer = (rawAnswer || '').trim();
  const detectedLang = detectLanguage(answer, session?.language || 'en');
  const lang = detectedLang;

  if (!session) {
    const err = new Error('Investigation case file not found.');
    err.statusCode = 404;
    throw err;
  }
  if (session.status === 'completed') {
    const err = new Error(
      lang === 'fr' ? 'Cet interrogatoire est déjà terminé.' : 'This investigation is already closed.'
    );
    err.statusCode = 409;
    throw err;
  }

  if (!answer) {
    const err = new Error(
      lang === 'fr'
        ? 'Veuillez écrire une réponse avant de continuer.'
        : 'Please enter an answer before submitting.'
    );
    err.statusCode = 400;
    throw err;
  }
  if (answer.length > 2500) {
    const err = new Error(
      lang === 'fr'
        ? 'Réponse trop longue (maximum 2 500 caractères).'
        : 'Answer is too long (maximum 2,500 characters).'
    );
    err.statusCode = 400;
    throw err;
  }

  // Adapt session language to match the visitor's reply language
  session.language = detectedLang;

  const turnAnalysis = analyzeTurn(answer, session);
  const currentQ = session.currentQuestionNumber;

  session.messages.push({
    id: crypto.randomUUID(),
    role: 'visitor',
    content: answer,
    questionNumber: currentQ,
    timestamp: new Date().toISOString(),
    analysis: turnAnalysis,
  });

  const aiTurn = await generateNextTurn({
    session,
    latestAnswer: answer,
    turnAnalysis,
  });

  const finalTurnScore = Math.max(
    6,
    Math.min(95, turnAnalysis.updatedSuspicion + (aiTurn.suspicionAdjustment || 0))
  );
  const previousScore = session.suspicionScore;
  session.suspicionScore = finalTurnScore;
  session.suspicionHistory.push({
    questionNumber: currentQ,
    score: finalTurnScore,
    delta: finalTurnScore - previousScore,
  });

  if (aiTurn.probeAngle) {
    session.probesUsed.push(aiTurn.probeAngle);
  }
  if (aiTurn.observation) {
    session.recentClues.push({
      questionNumber: currentQ,
      label: aiTurn.observation,
      signals: turnAnalysis.signals.map((s) => ({ type: s.type, label: s.label })),
    });
  }

  const answeredCount = session.messages.filter((m) => m.role === 'visitor').length;
  const shouldConclude =
    answeredCount >= session.maxQuestions ||
    (answeredCount >= session.minQuestions && aiTurn.shouldConclude);

  if (shouldConclude || !aiTurn.followUpQuestion) {
    session.status = 'completed';
    const closingNote =
      aiTurn.reaction ||
      (lang === 'fr'
        ? "J'ai assez d'indices dans mon carnet. Passons au verdict."
        : "That's enough ink for my notebook. Let's review the verdict.");

    session.messages.push({
      id: crypto.randomUUID(),
      role: 'detective',
      reaction: closingNote,
      question: null,
      content: closingNote,
      questionNumber: null,
      timestamp: new Date().toISOString(),
    });

    const aggregate = aggregateSessionAnalysis(session);
    session.verdict = await generateFinalAssessment({
      session,
      aggregateAnalysis: aggregate,
    });
  } else {
    session.currentQuestionNumber = currentQ + 1;
    session.messages.push({
      id: crypto.randomUUID(),
      role: 'detective',
      reaction: aiTurn.reaction,
      question: aiTurn.followUpQuestion,
      content: `${aiTurn.reaction}\n\n${aiTurn.followUpQuestion}`,
      questionNumber: session.currentQuestionNumber,
      timestamp: new Date().toISOString(),
    });
  }

  return toPublicSession(session);
}
