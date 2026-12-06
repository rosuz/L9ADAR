import { FormField } from '../components/FormField.jsx';
import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { useProfileEdit, onboardingPaths, readDraft, saveDraft, useOnboardingForm } from '../onboarding.js';

function HousingPreferencesPage({ navigate, housing }) {
  const found = housing === 'found';
  const editing = useProfileEdit();
  const { values, validate, field, setValue, clearError } = useOnboardingForm(housing, { persist: !editing });
  const previousChoice = readDraft('choice').housing;

  // Validation w 7fed l-choix, mn be3d navigation.
  function handleSubmit(event) {
    event.preventDefault();
    if (!validate(event.currentTarget)) return;
    if (editing) saveDraft(housing, values);
    saveDraft('choice', { housing });
    if (editing) navigate(onboardingPaths.myProfile, { replace: true });
    else navigate(onboardingPaths.living);
  }

  return (
    <OnboardingStep
      title={found ? 'Tell us about your place' : 'What kind of place are you looking for?'}
      backTo={editing ? onboardingPaths.myProfile : (previousChoice ? onboardingPaths.profile : onboardingPaths.status)}
      backLabel={editing ? 'Cancel' : 'Back'}
      action={editing ? 'Save changes' : 'Continue'}
      onSubmit={handleSubmit}
    >
      <div className="my-5 grid gap-[1.1rem]">
        {/* Ville w quartier dyal logement. */}
        <div className="grid grid-cols-2 gap-4 max-[521px]:grid-cols-1">
          <FormField {...field('city')} label={found ? 'City' : 'Preferred city'} placeholder="Rabat" showLabel />
          <FormField
            {...field('neighborhood')}
            label={found ? 'Neighborhood' : <>Preferred neighborhood <span className="text-[.85rem] font-normal text-[#5c6861]">Optional</span></>}
            placeholder="Agdal"
            required={found}
            showLabel
          />
        </div>
        {/* No3 dyal chambre w 3adad l-blayess ila kayn logement. */}
        <div className="grid grid-cols-2 gap-4 max-[521px]:grid-cols-1">
          <FormField {...field('roomType')} as="select" label="Room type" showLabel>
            <option value="" disabled>Choose a room type</option>
            <option value="private">Private room</option>
            <option value="shared">Shared room</option>
            {!found && <option value="either">Either</option>}
          </FormField>
          {found && <FormField {...field('places')} label="Available places" type="number" min="1" step="1" showLabel />}
        </div>
        {/* Loyer wla budget chahri par personne. */}
        <FormField
          {...field('monthlyAmount')}
          label={found ? 'Monthly rent per person (MAD)' : 'Maximum monthly budget per person (MAD)'}
          type="number"
          min="0.01"
          step="0.01"
          aria-describedby={found ? 'rent-hint' : undefined}
          showLabel
        />
        {found && <p className="-mt-[.65rem] text-[.9rem] text-[#5c6861]" id="rent-hint">Enter the monthly amount one roommate pays. The total rent covers the entire home.</p>}
        {/* Date dyal dkhoul w option Flexible ila mazal kay9elleb. */}
        <div className="grid gap-2">
          <FormField
            {...field('moveDate')}
            label={found ? 'Available from' : 'Preferred move-in date'}
            type="date"
            disabled={!found && Boolean(values.flexible)}
            required={found || !values.flexible}
            showLabel
          />
          {!found && (
            <label className="flex min-h-11 w-fit cursor-pointer items-center gap-[.45rem]">
              <input className="accent-[#2d604b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]" type="checkbox" checked={Boolean(values.flexible)} onChange={(event) => {
                setValue('flexible', event.target.checked);
                clearError('moveDate');
              }} />
              I’m flexible
            </label>
          )}
        </div>
      </div>
    </OnboardingStep>
  );
}

export function HousingDetailsPage(props) {
  return <HousingPreferencesPage {...props} housing="found" />;
}

export function SearchPreferencesPage(props) {
  return <HousingPreferencesPage {...props} housing="searching" />;
}
