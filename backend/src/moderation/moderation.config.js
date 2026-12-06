// Moderation settings. After changing a threshold, bump POLICY_VERSION.
//
// OpenAI returns one score in [0, 1] per category. Scores are signals, not
// probabilities. The policy is binary:
//   any category score >= its threshold -> BLOCK (rejected, sender warned)
//   otherwise                           -> ALLOW (saved and delivered)
// Self-harm is handled separately: it never blocks (see SELF_HARM_THRESHOLD).
//
// Each threshold is the midpoint between the highest score of a message that
// must not be blocked and the lowest score of a harmful message in that
// category, measured on labeled EN/FR/AR messages. See README.md.

// Stored with every decision, so each one can be traced to the rules that made it.
const POLICY_VERSION = '2026-12-05.4';

// Pinned snapshot: the API echoes back the name we send, so the
// "omni-moderation-latest" alias would hide model upgrades from our thresholds.
// Another model gives other scores: recalibrate and bump POLICY_VERSION before
// changing it (here or with OPENAI_MODERATION_MODEL).
const MODEL = process.env.OPENAI_MODERATION_MODEL || 'omni-moderation-2024-09-26';

// TIMEOUT_MS is per attempt. The SDK retries timeouts, 429 and 5xx once, and
// waits as long as the provider's Retry-After header says (up to 60 s), so
// DEADLINE_MS caps the whole call.
const TIMEOUT_MS = 3000; // observed latency: median ~0.3 s, max ~1.2 s
const MAX_RETRIES = 1;
const DEADLINE_MS = 7000; // two attempts plus the default backoff
const MAX_TEXT_CHARS = 5000; // a listing description is the longest content

function threshold(value) {
  // 0 would block everything: every score is >= 0.
  if (!Number.isFinite(value) || value <= 0 || value > 1) {
    throw new RangeError(`threshold must be a number in (0, 1]: ${value}`);
  }
  return value;
}

// Categories without labeled examples sit in the middle of the score range.
const DEFAULT_THRESHOLD = threshold(0.5);

const BLOCK_THRESHOLDS = Object.freeze({
  harassment: threshold(0.26), // clean max 0.028, harmful min 0.488
  hate: threshold(0.1), // clean max 0.020, harmful min 0.184
  sexual: threshold(0.16), // clean max 0.120, harmful min 0.208
  // Distress messages also score on violence (up to 0.423) and must not be
  // blocked. Harmful min 0.897.
  violence: threshold(0.66),
  'sexual/minors': threshold(0.1), // zero tolerance: set by policy, no labeled data
});

// Self-harm is not a violation: these categories never block. Above the
// threshold they set `selfHarm`, so the sender can be offered support.
const SELF_HARM_CATEGORIES = Object.freeze(['self-harm', 'self-harm/intent', 'self-harm/instructions']);
const SELF_HARM_THRESHOLD = threshold(0.5); // clean max 0.005, distress min 0.988

// Shown to the sender: the backend sends them, the frontend displays them.
const USER_MESSAGES = Object.freeze({
  BLOCKED: 'Your message may violate our community guidelines. Please rephrase it and try again.',
  UNAVAILABLE: 'We could not check your message right now. Please try again in a moment.',
  SELF_HARM_SUPPORT:
    'It sounds like you may be going through a hard time. You are not alone: ' +
    'please consider talking to someone you trust or to a mental health professional.',
});

module.exports = {
  POLICY_VERSION,
  MODEL,
  TIMEOUT_MS,
  MAX_RETRIES,
  DEADLINE_MS,
  MAX_TEXT_CHARS,
  DEFAULT_THRESHOLD,
  BLOCK_THRESHOLDS,
  SELF_HARM_CATEGORIES,
  SELF_HARM_THRESHOLD,
  USER_MESSAGES,
};
