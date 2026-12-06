// Moderation settings. Change thresholds here, then bump POLICY_VERSION.
//
// OpenAI scores are signals in [0, 1], not probabilities. For each category:
//   score >= block  -> BLOCK  (content is rejected)
//   score >= review -> REVIEW (content is held for a moderator)
// Lower thresholds catch more harmful content but hold more innocent content.
// Identical requests can differ by ~0.02, so keep a margin.

// Stored with every decision, so each one can be traced to the rules that made it.
const POLICY_VERSION = '2026-12-05.1';

// Pinned snapshot: the API echoes back the name we send, so the
// "omni-moderation-latest" alias would hide model upgrades from our thresholds.
const MODEL = process.env.OPENAI_MODERATION_MODEL || 'omni-moderation-2024-09-26';

const TIMEOUT_MS = 3000; // observed latency: median ~0.4 s
const MAX_RETRIES = 1; // the SDK retries timeouts, 429 and 5xx once
const MAX_TEXT_CHARS = 5000; // a listing description is the longest content

function thresholds(review, block) {
  if (!(review >= 0 && review <= 1)) {
    throw new RangeError(`review threshold out of [0, 1]: ${review}`);
  }
  if (block !== null && !(block >= review && block <= 1)) {
    throw new RangeError(`block threshold must be in [review, 1]: ${block}`);
  }
  return Object.freeze({ review, block }); // block === null: never blocks on its own
}

const DEFAULT_THRESHOLDS = thresholds(0.4, 0.8);

const CATEGORY_THRESHOLDS = Object.freeze({
  // Discrimination is the main risk on a housing platform: review it early.
  hate: thresholds(0.15, 0.6),
  'hate/threatening': thresholds(0.15, 0.5),
  // Threats block sooner than plain insults.
  'harassment/threatening': thresholds(0.3, 0.7),
  violence: thresholds(0.3, 0.7),
  // Zero tolerance.
  'sexual/minors': thresholds(0.05, 0.3),
  // A person in distress needs a human, not a deleted message: never auto-block.
  'self-harm': thresholds(0.3, null),
  'self-harm/intent': thresholds(0.3, null),
  'self-harm/instructions': thresholds(0.3, null),
});

module.exports = {
  POLICY_VERSION,
  MODEL,
  TIMEOUT_MS,
  MAX_RETRIES,
  MAX_TEXT_CHARS,
  DEFAULT_THRESHOLDS,
  CATEGORY_THRESHOLDS,
};
