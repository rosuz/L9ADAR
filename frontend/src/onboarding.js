import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

export const onboardingPaths = {
  signup: '/signup',
  profile: '/profile/setup',
  status: '/onboarding/housing-status',
  found: '/onboarding/housing-details',
  searching: '/onboarding/search-preferences',
  living: '/onboarding/living-preferences',
  roommates: '/roommates',
  myProfile: '/profile',
};

export const livingQuestions = [
  { name: 'rhythm', label: 'Daily rhythm', options: ['Early riser', 'Night owl', 'Flexible schedule'] },
  { name: 'quiet', label: 'Quiet at home', options: ['Quiet most of the time', 'Quiet during the week', 'A lively home is fine'] },
  { name: 'cleaning', label: 'Cleaning habits', options: ['Clean as we go', 'Use a shared cleaning schedule', 'Decide together'] },
  { name: 'guests', label: 'Guests', options: ['Rarely have guests', 'Occasional guests with a heads-up', 'Regular guests are fine'] },
];

export const profileLanguages = ['Darija', 'French', 'English', 'Amazigh', 'Arabic', 'Spanish'];
export const genderOptions = ['Male', 'Female'];

export function profileEditPath(path) {
  return `${path}?edit=profile`;
}

export const housingEditPath = `${profileEditPath(onboardingPaths.myProfile)}#housing-title`;

export function useProfileEdit() {
  const [searchParams] = useSearchParams();
  return searchParams.get('edit') === 'profile';
}

export function readDraft(section) {
  const value = window.sessionStorage.getItem(`l9adar.onboarding.${section}`);
  return value ? JSON.parse(value) : {};
}

export function saveDraft(section, values) {
  window.sessionStorage.setItem(`l9adar.onboarding.${section}`, JSON.stringify(values));
}

export function signupChoice(searchParams) {
  const choice = searchParams.get('housing');
  return choice === 'found' || choice === 'searching' ? choice : '';
}

export function useOnboardingDraft(section, { persist = true } = {}) {
  const [values, setValues] = useState(() => readDraft(section));

  function update(name, value) {
    const next = { ...values, [name]: value };
    if (persist) saveDraft(section, next);
    setValues(next);
  }

  return [values, update];
}

function validationError(field) {
  const { validity } = field;
  if (validity.badInput) return 'Enter a valid value.';
  if (validity.valueMissing || (field.required && !field.value.trim())) {
    return field.tagName === 'SELECT' ? 'Choose an option.' : 'Complete this field.';
  }
  if (validity.typeMismatch) return 'Enter a valid email address.';
  if (validity.tooShort) return `Use at least ${field.minLength} characters.`;
  if (validity.rangeUnderflow) return `Enter ${field.min} or more.`;
  if (validity.stepMismatch) return field.step === '1' ? 'Enter a whole number.' : 'Use up to two decimal places.';
  return '';
}

export function useFormValidation() {
  const [errors, setErrors] = useState({});

  function clearError(name) {
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function validate(form, customErrors = {}) {
    const nextErrors = {};
    for (const field of form.elements) {
      if (!field.name || !field.willValidate) continue;
      const error = validationError(field) || customErrors[field.name];
      if (error) nextErrors[field.name] = error;
    }

    setErrors(nextErrors);
    const [first] = Object.keys(nextErrors);
    if (first) requestAnimationFrame(() => form.elements.namedItem(first)?.focus());
    return !first;
  }

  return { errors, clearError, validate };
}

export function useOnboardingForm(section, options) {
  const [values, update] = useOnboardingDraft(section, options);
  const { errors, clearError, validate } = useFormValidation();

  function setValue(name, value) {
    update(name, value);
    clearError(name);
  }

  function field(name) {
    return { name, value: values[name] ?? '', error: errors[name], onChange: (event) => setValue(name, event.target.value) };
  }

  return { values, errors, validate, field, setValue, clearError };
}
