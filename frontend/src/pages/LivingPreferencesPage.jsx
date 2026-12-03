import { FormField } from '../components/FormField.jsx';
import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { isProfileEdit, onboardingPaths, readDraft, saveDraft, useOnboardingForm } from '../onboarding.js';

const questions = [
  { name: 'rhythm', label: 'Daily rhythm', options: ['Early riser', 'Night owl', 'Flexible schedule'] },
  { name: 'quiet', label: 'Quiet at home', options: ['Quiet most of the time', 'Quiet during the week', 'A lively home is fine'] },
  { name: 'cleaning', label: 'Cleaning habits', options: ['Clean as we go', 'Use a shared cleaning schedule', 'Decide together'] },
  { name: 'guests', label: 'Guests', options: ['Rarely have guests', 'Occasional guests with a heads-up', 'Regular guests are fine'] },
];

export function LivingPreferencesPage({ navigate }) {
  const editing = isProfileEdit();
  const { field, validate, values } = useOnboardingForm('living', { persist: !editing });
  const { housing } = readDraft('choice');

  // 7fed preferences w sir l My profile wla Roommates.
  function handleSubmit(event) {
    event.preventDefault();
    if (!validate(event.currentTarget)) return;
    if (editing) {
      saveDraft('living', values);
      navigate(onboardingPaths.myProfile, { replace: true });
    } else {
      navigate(onboardingPaths.roommates);
    }
  }

  return (
    <OnboardingStep
      title="What’s it like to live with you?"
      backTo={editing ? onboardingPaths.myProfile : (onboardingPaths[housing] ?? onboardingPaths.status)}
      backLabel={editing ? 'Cancel' : 'Back'}
      action={editing ? 'Save changes' : 'See roommate matches'}
      onSubmit={handleSubmit}
    >
      {/* Questions 3la rythme, calme, menage w visites. */}
      <div className="onboarding-fields onboarding-field-row">
        {questions.map(({ name, label, options }) => (
          <FormField key={name} {...field(name)} as="select" label={label} showLabel>
            <option value="" disabled>Choose an option</option>
            {options.map((option) => <option key={option}>{option}</option>)}
          </FormField>
        ))}
      </div>
    </OnboardingStep>
  );
}
