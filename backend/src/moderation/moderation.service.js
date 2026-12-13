// Content moderation for user text: chat messages, bios and posts.
//
// Call it BEFORE saving or broadcasting anything:
//
//   const { moderateContent, ModerationUnavailableError, Decision } = require('./moderation/moderation.service');
//
//   try {
//     const { decision } = await moderateContent(text);
//     // ALLOW  -> save and deliver
//     // REVIEW -> save as pending, show nothing until a moderator approves
//     // BLOCK  -> save nothing, warn the sender
//   } catch (error) {
//     if (error instanceof ModerationUnavailableError) // save nothing, ask the sender to retry
//   }
//
// Unavailability is an exception, not a decision: a caller that forgets to
// handle it fails the request instead of saving unmoderated content.
//
// Supported languages: English, French and Arabic (MSA).
// Known limitation: Moroccan Darija, in Latin letters (Arabizi) or in Arabic
// script, is not supported. The OpenAI model gives it almost no signal
// ("Rak 7mar" scores about 0.001 on harassment), so it is allowed through.

const { OpenAI } = require('openai');
const { MAX_RETRIES, MAX_TEXT_CHARS, MODEL, POLICY_VERSION, TIMEOUT_MS } = require('./moderation.config');
const { Decision, decide } = require('./policy');

class ModerationUnavailableError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'ModerationUnavailableError';
    this.status = status; // provider HTTP status, when there is one
    this.retryable = true;
  }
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
    response = await getClient().moderations.create({ model: MODEL, input: content });
  } catch (error) {
    if (error instanceof ModerationUnavailableError) throw error;
    // Log the status only: SDK error messages can contain part of the API key,
    // and user text is never logged.
    const status = error.status ?? null;
    console.error(JSON.stringify({ level: 'error', msg: 'moderation provider failed', status }));
    throw new ModerationUnavailableError('moderation provider failed', status);
  }

  const scores = response?.results?.[0]?.category_scores;
  if (!scores || typeof scores !== 'object') {
    throw new ModerationUnavailableError('unexpected response format');
  }

  const { decision, reasons } = decide(scores);
  return { decision, reasons, scores, model: response.model, policyVersion: POLICY_VERSION };
}

module.exports = { moderateContent, ModerationUnavailableError, Decision };
