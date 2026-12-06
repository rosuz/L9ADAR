import { useEffect, useRef, useState } from 'react';
import { FormField } from '../components/FormField.jsx';
import { OnboardingStep } from '../components/OnboardingStep.jsx';
import { ProfileAvatar } from '../components/ProfileAvatar.jsx';
import { isProfileEdit, onboardingPaths, readDraft, saveDraft, useOnboardingDraft, useOnboardingForm } from '../onboarding.js';
import '../styles/ProfileSetupPage.css';

const languages = ['Darija', 'French', 'English', 'Amazigh', 'Arabic', 'Spanish'];
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function ProfileSetupPage({ navigate }) {
  const photoInput = useRef(null);
  const photoReader = useRef(null);
  const editing = isProfileEdit();
  const [{ url: photoUrl }, updatePhoto] = useOnboardingDraft('photo', { persist: !editing });
  const [photoError, setPhotoError] = useState('');
  const { values, validate, field, setValue } = useOnboardingForm('profile', { persist: !editing });
  const firstName = readDraft('signup').firstName ?? window.sessionStorage.getItem('profileSetupFirstName') ?? '';
  const selectedLanguages = values.languages ?? [];

  useEffect(() => () => photoReader.current?.abort(), []);

  // Verification dyal tswira 9bel ma tban f preview.
  function handlePhotoChange(event) {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    photoReader.current?.abort();

    if (!photoTypes.includes(file.type)) {
      setPhotoError('Choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setPhotoError('Choose a photo that is 1 MB or smaller.');
      return;
    }

    setPhotoError('');
    const reader = new FileReader();
    photoReader.current = reader;
    reader.onload = () => updatePhoto('url', reader.result);
    reader.onerror = () => setPhotoError('This image could not be opened. Choose another photo.');
    reader.readAsDataURL(file);
  }

  // Validation dyal profil w choix dyal page li jaya.
  function handleSubmit(event) {
    event.preventDefault();
    if (!validate(event.currentTarget)) return;
    if (editing) {
      saveDraft('profile', values);
      saveDraft('photo', { url: photoUrl });
      navigate(onboardingPaths.myProfile, { replace: true });
      return;
    }
    const { housing } = readDraft('choice');
    navigate(onboardingPaths[housing] ?? onboardingPaths.status);
  }

  return (
    <OnboardingStep
      title="About you"
      intro="Tell future roommates a little about yourself."
      step={editing ? undefined : 'Step 1 of onboarding'}
      backTo={editing ? onboardingPaths.myProfile : onboardingPaths.signup}
      backLabel={editing ? 'Cancel' : 'Back to sign up'}
      action={editing ? 'Save changes' : 'Continue'}
      onSubmit={handleSubmit}
    >
      {/* Preview dyal tswira w boutons Add, Change w Remove. */}
      <div className="profile-photo">
        <ProfileAvatar className="profile-avatar" name={firstName} photo={photoUrl} alt="Profile photo preview" onPhotoError={() => {
          updatePhoto('url', '');
          setPhotoError('This image could not be opened. Choose another photo.');
        }} />
        <div className="profile-photo-label">
          <strong>Profile photo</strong>
          <span className="onboarding-optional">Optional</span>
        </div>
        <div className="profile-photo-actions">
          <input ref={photoInput} type="file" accept={photoTypes.join(',')} onChange={handlePhotoChange} hidden />
          <button type="button" onClick={() => photoInput.current.click()}>
            {photoUrl ? 'Change photo' : 'Add photo'}
          </button>
          {photoUrl && <button type="button" onClick={() => {
            photoReader.current?.abort();
            updatePhoto('url', '');
            setPhotoError('');
          }}>Remove</button>}
        </div>
        {photoError && <p className="profile-error" role="alert">{photoError}</p>}
      </div>

      <div className="onboarding-fields">
        {/* Activite dyal kol nhar. */}
        <FormField
          {...field('dailyActivity')}
          label={<>What do you do day to day? <span className="onboarding-optional">Optional</span></>}
          type="text"
          placeholder="I work in design"
          required={false}
          showLabel
        />

        {/* Langues li l-user y9der ykhtar menhom aktar mn wa7da. */}
        <fieldset className="profile-languages">
          <legend>Languages you speak <span className="onboarding-optional">Optional</span></legend>
          <div className="profile-language-options">
            {languages.map((language) => (
              <label key={language}>
                <input
                  type="checkbox"
                  name="languages"
                  value={language}
                  checked={selectedLanguages.includes(language)}
                  onChange={(event) => setValue('languages', event.target.checked
                    ? [...selectedLanguages, language]
                    : selectedLanguages.filter((item) => item !== language))}
                />
                {language}
              </label>
            ))}
          </div>
        </fieldset>

        {/* Bio bach l-user y3erref b rasso. */}
        <FormField
          {...field('bio')}
          as="textarea"
          label="What are you like as a roommate?"
          rows={4}
          placeholder="I enjoy cooking for the house on Sundays. During the week, I usually keep evenings quiet."
          showLabel
        />
      </div>
    </OnboardingStep>
  );
}
