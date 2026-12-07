// Turn OpenAI category scores into one decision: ALLOW, REVIEW or BLOCK.
// Pure function: the same scores always give the same decision.

const { CATEGORY_THRESHOLDS, DEFAULT_THRESHOLDS } = require('./moderation.config');

const Decision = Object.freeze({ ALLOW: 'ALLOW', REVIEW: 'REVIEW', BLOCK: 'BLOCK' });
const SEVERITY = { ALLOW: 0, REVIEW: 1, BLOCK: 2 };

// Each category proposes a decision. The most severe one wins.
function decide(scores) {
  const reasons = [];

  for (const [category, score] of Object.entries(scores)) {
    const limits = Object.hasOwn(CATEGORY_THRESHOLDS, category)
      ? CATEGORY_THRESHOLDS[category]
      : DEFAULT_THRESHOLDS; // categories the provider adds later are still handled
    if (limits.block !== null && score >= limits.block) {
      reasons.push({ category, score, decision: Decision.BLOCK });
    } else if (score >= limits.review) {
      reasons.push({ category, score, decision: Decision.REVIEW });
    }
  }

  const decision = reasons.reduce(
    (worst, reason) => (SEVERITY[reason.decision] > SEVERITY[worst] ? reason.decision : worst),
    Decision.ALLOW,
  );
  return { decision, reasons };
}

module.exports = { Decision, decide };
