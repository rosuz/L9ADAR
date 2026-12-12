import { useRef } from "react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";

const genderOptions = ["Male", "Female"];
const profileLanguages = ["Darija", "French", "English", "Amazigh", "Arabic", "Spanish"];
const profileText = "mt-[.4rem] leading-[1.45] text-foreground-secondary";

export function ProfileIdentity({
  name,
  editing,
  profile,
  profilePhoto,
  update,
  updateField,
  choosePhoto,
})
{
  const photoInput = useRef(null);

  let bioText = "No bio added";
  let bioColor = "text-foreground-secondary";
  if (profile.bio.trim())
  {
    bioText = profile.bio;
    bioColor = "";
  }
  let languageList = <p className={profileText}>No languages added</p>;

  if (profile.languages.length > 0)
  {
    languageList = (
      <ul
        className="mt-[.65rem] flex list-none flex-wrap gap-[.4rem]"
        aria-label="Languages"
      >
        {profile.languages.map((language) => (
          <li
            className="rounded-2xl bg-background-secondary px-[.55rem] py-[.2rem] text-[.8rem] font-semibold text-primary"
            key={language}
          >
            {language}
          </li>
        ))}
      </ul>
    );
  }

  function changeLanguage(language, checked)
  {
    let languages;
    if (checked)
      languages = [...profile.languages, language];
    else
      languages = profile.languages.filter((selected) => selected !== language);
    update("languages", languages);
  }

  let handlePhotoError;
  let dailyActivity;
  let gender;
  let bio;
  let languages;
  if (editing)
  {
    handlePhotoError = () => update("photo", null);
    dailyActivity = (
      <div className="mt-[.55rem]">
        <FormField
          name="dailyActivity"
          label="Daily activity"
          value={profile.dailyActivity}
          onChange={updateField}
          required={false}
          showLabel
          compact
        />
      </div>
    );
    gender = (
      <div className="mt-[.55rem]">
        <FormField
          name="gender"
          element="select"
          label="Gender (optional)"
          value={profile.gender}
          onChange={updateField}
          required={false}
          showLabel
          compact
        >
          <option value="">Prefer not to say</option>
          {genderOptions.map((gender) => (
            <option key={gender}>{gender}</option>
          ))}
        </FormField>
      </div>
    );
    bio = (
      <div className="mt-3">
        <FormField
          name="bio"
          label="Short bio"
          element="textarea"
          rows={3}
          value={profile.bio}
          onChange={updateField}
          required={false}
          showLabel
          compact
        />
      </div>
    );
    languages = (
      <fieldset className="min-w-0">
        <legend className="mb-2 text-[.875rem] leading-tight font-semibold">
          Languages
        </legend>
        <div className="grid min-h-12 grid-cols-3 content-center gap-x-[.85rem] max-[601px]:flex max-[601px]:flex-wrap">
          {profileLanguages.map((language) => (
            <label
              key={language}
              className="inline-flex min-h-6 cursor-pointer items-center gap-[.4rem] text-[.875rem] max-[601px]:min-h-11"
            >
              <input
                className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                type="checkbox"
                checked={profile.languages.includes(language)}
                onChange={(event) => changeLanguage(language, event.target.checked)}
              />
              {language}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  else
  {
    dailyActivity = (
      profile.dailyActivity.trim() && (
        <p className={profileText}>{profile.dailyActivity}</p>
      )
    );
    gender = (
      profile.gender && <p className={profileText}>{profile.gender}</p>
    );
    bio = (
      <p className={`mt-[.4rem] leading-[1.45] whitespace-pre-wrap ${bioColor}`}>
        {bioText}
      </p>
    );
    languages = (
      <>
        <h3 className="text-[1.1rem] leading-tight font-bold">Languages</h3>
        {languageList}
      </>
    );
  }

  return (
    <section
      className={`${panel} overflow-hidden`}
      aria-labelledby="profile-name"
    >
      <div
        className="h-[clamp(6.5rem,15vw,13rem)] bg-background-secondary"
        aria-hidden="true"
      />
      <div className="relative px-[clamp(.9rem,2.5vw,1.75rem)] pb-[clamp(1.1rem,2.5vw,1.75rem)]">
        <div className="mb-3 flex min-h-12 items-end justify-between gap-[.6rem]">
          <ProfileAvatar
            className="-mt-8 size-[clamp(4rem,9vw,6rem)] border-[.2rem] border-background bg-background-secondary text-[1.5rem] text-foreground"
            name={name}
            photo={profilePhoto}
            alt="Profile photo"
            onPhotoError={handlePhotoError}
          />
          {editing && (
            <>
              <input
                ref={photoInput}
                name="photo"
                type="file"
                accept="image/*"
                onChange={choosePhoto}
                hidden
              />
              <Button
                className={secondaryButton}
                onClick={() => photoInput.current.click()}
              >
                Change photo
              </Button>
            </>
          )}
        </div>
        <h2 id="profile-name" className={sectionTitle}>
          {name}
        </h2>
        {dailyActivity}
        {gender}

        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-[1.1rem] leading-tight font-bold">About me</h3>
          {bio}
        </div>

        <div className="mt-3">
          {languages}
        </div>
      </div>
    </section>
  );
}
