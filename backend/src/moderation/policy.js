// Turn OpenAI category scores into one decision: ALLOW or BLOCK.
// Pure function: the same scores always give the same decision.

const {
  BLOCK_THRESHOLDS,
  DEFAULT_THRESHOLD,
  SELF_HARM_CATEGORIES,
  SELF_HARM_THRESHOLD,
} = require('./moderation.config');

const Decision = Object.freeze({ ALLOW: 'ALLOW', BLOCK: 'BLOCK' });

// Any category at or above its threshold blocks the content.
// Self-harm categories never block: they only set `selfHarm`.
function decide(scores) {
  const reasons = [];
  let selfHarm = false;

  for (const [category, score] of Object.entries(scores)) {
    if (SELF_HARM_CATEGORIES.includes(category)) {
      if (score >= SELF_HARM_THRESHOLD) selfHarm = true;
      continue;
    }
    const limit = Object.hasOwn(BLOCK_THRESHOLDS, category)
      ? BLOCK_THRESHOLDS[category]
      : DEFAULT_THRESHOLD; // categories the provider adds later are still handled
    if (score >= limit) reasons.push({ category, score });
  }

  const decision = reasons.length > 0 ? Decision.BLOCK : Decision.ALLOW;
  return { decision, reasons, selfHarm };
}

module.exports = { Decision, decide };
