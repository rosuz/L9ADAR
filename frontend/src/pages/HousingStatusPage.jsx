import { House, Search } from 'lucide-react';
import { HousingOption } from '../components/HousingOption.jsx';
import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { useProfileEdit, onboardingPaths, profileEditPath, saveDraft } from '../onboarding.js';

const options = [
  { choice: 'found', icon: House, title: 'I have a place', description: 'I’m looking for roommates to share it with.' },
  { choice: 'searching', icon: Search, title: 'I’m looking for a place', description: 'I’d like to join someone who has a place.' },
];

export function HousingStatusPage({ navigate }) {
  const editing = useProfileEdit();

  // Klik 3la carte kaykhtar fin ghadi ymchi l-user.
  function choose(housing) {
    if (!editing) saveDraft('choice', { housing });
    navigate(editing ? profileEditPath(onboardingPaths[housing]) : onboardingPaths[housing]);
  }

  return (
    <OnboardingStep title="Do you already have a place?" backTo={editing ? onboardingPaths.myProfile : onboardingPaths.profile} backLabel={editing ? 'Cancel' : 'Back'}>
      {/* Jouj cartes pour choisir statut dyal logement. */}
      <div className="grid grid-cols-2 gap-[clamp(.85rem,2vw,1.5rem)] max-[521px]:grid-cols-1">
        {options.map(({ choice, ...option }) => (
          <HousingOption key={choice} {...option} onClick={() => choose(choice)} />
        ))}
      </div>
    </OnboardingStep>
  );
}
