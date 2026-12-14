import { FormField } from "../../components/FormField/FormField.jsx";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";

const genderOptions = ["Male", "Female"];
const profileLanguages = ["Darija", "French", "English", "Amazigh", "Arabic", "Spanish"];
const profileText = "mt-1.5 leading-normal text-foreground-secondary";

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
        className="mt-2.5 flex list-none gap-1.5"
      >
        {profile.languages.map((language) => (
          <li
            className="rounded-2xl bg-background-secondary px-2 py-1 text-xs font-semibold text-primary"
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
      <div className="mt-2">
        <FormField
          name="dailyActivity"
          label="Daily activity"
          value={profile.dailyActivity}
          onChange={updateField}
          required={false}
        />
      </div>
    );
    gender = (
      <div className="mt-2">
        <FormField
          name="gender"
          element="select"
          label="Gender (optional)"
          value={profile.gender}
          onChange={updateField}
          required={false}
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
        />
      </div>
    );
    languages = (
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm leading-tight font-semibold">
          Languages
        </legend>
        <div className="grid min-h-12 grid-cols-3 content-center gap-x-3.5 max-sm:flex max-sm:flex-wrap">
          {profileLanguages.map((language) => (
            <label
              key={language}
              className="inline-flex min-h-6 cursor-pointer items-center gap-1.5 text-sm max-sm:min-h-11"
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
      <p className={`mt-1.5 leading-normal whitespace-pre-wrap ${bioColor}`}>
        {bioText}
      </p>
    );
    languages = (
      <>
        <h3 className="text-lg leading-tight font-bold">Languages</h3>
        {languageList}
      </>
    );
  }

  return (
    <section
      className={`${panel} overflow-hidden`}
    >
      <div
        className="h-26 sm:h-36 lg:h-48 bg-background-secondary"
      />
      <div className="relative px-4 pb-5 lg:px-7 lg:pb-7">
        <div className="mb-3 flex min-h-12 items-end justify-between gap-2.5">
          <ProfileAvatar
            className="-mt-8 size-16 border-3 lg:size-24 border-background bg-background-secondary text-2xl text-foreground"
            name={name}
            photo={profilePhoto}
            alt="Profile photo"
            onPhotoError={handlePhotoError}
          />
          {editing && (
            <label className={`${secondaryButton} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary`}>
              <input
                className="sr-only"
                name="photo"
                type="file"
                accept="image/*"
                onChange={choosePhoto}
              />
              Change photo
            </label>
          )}
        </div>
        <h2 className={sectionTitle}>
          {name}
        </h2>
        {dailyActivity}
        {gender}

        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-lg leading-tight font-bold">About me</h3>
          {bio}
        </div>

        <div className="mt-3">
          {languages}
        </div>
      </div>
    </section>
  );
}
