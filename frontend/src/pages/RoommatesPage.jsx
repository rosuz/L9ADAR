import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { onboardingPaths, readDraft } from '../onboarding.js';

export function RoommatesPage() {
  const { housing } = readDraft('choice');
  const city = housing ? readDraft(housing).city?.trim() : '';

  return (
    <OnboardingStep title="Roommates" backTo={onboardingPaths.living}>
      {/* Message li kayban mlli ma kayninch resultats. */}
      <div className="onboarding-empty">
        <h2>No roommate matches yet</h2>
        <p>{city ? `Matches for ${city} are currently unavailable.` : 'Roommate matches are currently unavailable.'}</p>
      </div>
    </OnboardingStep>
  );
}
