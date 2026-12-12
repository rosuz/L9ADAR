// Content moderation for user text: chat messages, bios and posts.
// Call moderateContent() BEFORE saving or broadcasting anything.
// Integration example and policy details: README.md in this folder.
//
// Result: { decision, reasons, selfHarm, scores, model, policyVersion }
//   ALLOW -> save and deliver (if selfHarm, also show USER_MESSAGES.SELF_HARM_SUPPORT)
//   BLOCK -> save nothing, show USER_MESSAGES.BLOCKED to the sender
// Throws:
//   ModerationUnavailableError -> save nothing, show USER_MESSAGES.UNAVAILABLE
//   TypeError / RangeError     -> empty or too long input
//
// Unavailability is an exception, not a decision: a caller that forgets to
// handle it fails the request instead of saving unmoderated content.
//
// Supported languages: English, French and Arabic (MSA).
// Known limitation: Moroccan Darija (Arabizi or Arabic script) gets almost no
// signal from the model ("Rak 7mar" scores ~0.001), so it is allowed through.

const { OpenAI } = require('openai');
const {
  BLOCK_THRESHOLDS,
  DEADLINE_MS,
  MAX_RETRIES,
  MAX_TEXT_CHARS,
  MODEL,
  POLICY_VERSION,
  SELF_HARM_CATEGORIES,
  TIMEOUT_MS,
  USER_MESSAGES,
} = require('./moderation.config');
const { Decision, decide } = require('./policy');

class ModerationUnavailableError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'ModerationUnavailableError';
    this.status = status; // provider HTTP status, when there is one
    this.retryable = true;
  }
}

// Every category the policy names must be in the response. Otherwise a
// renamed or missing category would silently count as 0 and be allowed.
const EXPECTED_CATEGORIES = [...Object.keys(BLOCK_THRESHOLDS), ...SELF_HARM_CATEGORIES];

function isValidScores(scores) {
  return (
    scores !== null &&
    typeof scores === 'object' &&
    !Array.isArray(scores) &&
    EXPECTED_CATEGORIES.every((category) => Object.hasOwn(scores, category)) &&
    Object.values(scores).every((score) => Number.isFinite(score) && score >= 0 && score <= 1)
  );
}

// Created on first use, not at import: a missing key must not stop the whole
// backend from starting, only make moderation unavailable.
let client = null;

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new ModerationUnavailableError('OPENAI_API_KEY is not set');
  }
  client ??= new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: TIMEOUT_MS,
    maxRetries: MAX_RETRIES,
  });
  return client;
}

async function moderateContent(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new TypeError('content must be a non-empty string');
  }
  const content = text.trim();
  if (content.length > MAX_TEXT_CHARS) {
    throw new RangeError(`content is longer than ${MAX_TEXT_CHARS} characters`);
  }

  let response;
  try {
    response = await getClient().moderations.create(
      { model: MODEL, input: content },
      { signal: AbortSignal.timeout(DEADLINE_MS) },
    );
  } catch (error) {
    if (error instanceof ModerationUnavailableError) throw error;
    // Log the error type and status only: SDK error messages can contain part
    // of the API key, and user text is never logged.
    const status = error.status ?? null;
    console.error(JSON.stringify({ level: 'error', msg: 'moderation provider failed', error: error.name, status }));
    throw new ModerationUnavailableError('moderation provider failed', status);
  }

  const scores = response?.results?.[0]?.category_scores;
  if (!isValidScores(scores)) {
    throw new ModerationUnavailableError('unexpected response format');
  }

  const { decision, reasons, selfHarm } = decide(scores);
  return { decision, reasons, selfHarm, scores, model: response.model, policyVersion: POLICY_VERSION };
}

module.exports = { moderateContent, ModerationUnavailableError, Decision, USER_MESSAGES };
