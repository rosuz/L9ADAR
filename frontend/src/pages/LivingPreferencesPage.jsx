import { FormField } from '../components/FormField.jsx';
import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { useProfileEdit, livingQuestions, onboardingPaths, readDraft, saveDraft, useOnboardingForm } from '../onboarding.js';

export function LivingPreferencesPage({ navigate }) {
  const editing = useProfileEdit();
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
      <div className="my-5 grid grid-cols-2 gap-4 max-[521px]:grid-cols-1">
        {livingQuestions.map(({ name, label, options }) => (
          <FormField key={name} {...field(name)} as="select" label={label} showLabel>
            <option value="" disabled>Choose an option</option>
            {options.map((option) => <option key={option}>{option}</option>)}
          </FormField>
        ))}
      </div>
    </OnboardingStep>
  );
}
