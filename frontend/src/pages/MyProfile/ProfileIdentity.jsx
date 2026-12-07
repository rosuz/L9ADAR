import { useRef } from "react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
import { genderOptions, profileLanguages } from "../../onboarding.js";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";

export function ProfileIdentity({
  name,
  editing,
  profile,
  profilePhoto,
  update,
  choosePhoto,
}) {
  const photoInput = useRef(null);

  let handlePhotoError;
  let dailyActivity;
  let gender;
  let bio;
  let languages;

  if (editing) {
    handlePhotoError = () => update("photo", null);
    dailyActivity = (
      <div className="mt-[.55rem]">
        <FormField
          name="dailyActivity"
          label="Daily activity"
          value={profile.dailyActivity ?? ""}
          onChange={(event) => update("dailyActivity", event.target.value)}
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
          as="select"
          label="Gender (optional)"
          value={profile.gender ?? ""}
          onChange={(event) => update("gender", event.target.value)}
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
          as="textarea"
          rows={3}
          value={profile.bio ?? ""}
          onChange={(event) => update("bio", event.target.value)}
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
                className="size-4 shrink-0 accent-[#2d604b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]"
                type="checkbox"
                checked={profile.languages.includes(language)}
                onChange={(event) => {
                  let selected;
                  if (event.target.checked) {
                    selected = [...profile.languages, language];
                  } else {
                    selected = profile.languages.filter(
                      (item) => item !== language,
                    );
                  }
                  update("languages", selected);
                }}
              />
              {language}
            </label>
          ))}
        </div>
      </fieldset>
    );
  } else {
    dailyActivity = (
      profile.dailyActivity.trim() && (
        <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">
          {profile.dailyActivity}
        </p>
      )
    );
    gender = (
      profile.gender && (
        <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">
          {profile.gender}
        </p>
      )
    );
    let bioText = "No bio added";
    let bioColor = "text-[#5c6861]";
    if (profile.bio.trim()) {
      bioText = profile.bio;
      bioColor = "";
    }
    bio = (
      <p
        className={`mt-[.4rem] leading-[1.45] whitespace-pre-wrap ${bioColor}`}
      >
        {bioText}
      </p>
    );
    let languageList;
    if (profile.languages.length > 0) {
      languageList = (
        <ul
          className="mt-[.65rem] flex list-none flex-wrap gap-[.4rem]"
          aria-label="Languages"
        >
          {profile.languages.map((language) => (
            <li
              className="rounded-2xl bg-[#e7f4eb] px-[.55rem] py-[.2rem] text-[.8rem] font-semibold text-[#164737]"
              key={language}
            >
              {language}
            </li>
          ))}
        </ul>
      );
    } else {
      languageList = (
        <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">
          No languages added
        </p>
      );
    }

    languages = (
      <>
        <h3 className="text-[1.1rem] leading-tight font-bold">
          Languages
        </h3>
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
        className="h-[clamp(6.5rem,15vw,13rem)] bg-[#eef3e8]"
        aria-hidden="true"
      />
      <div className="relative px-[clamp(.9rem,2.5vw,1.75rem)] pb-[clamp(1.1rem,2.5vw,1.75rem)]">
        <div className="mb-3 flex min-h-12 items-end justify-between gap-[.6rem]">
          <ProfileAvatar
            className="-mt-8 size-[clamp(4rem,9vw,6rem)] border-[.2rem] border-white bg-[#164737] text-[1.5rem] text-white"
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

        <div className="mt-5 border-t border-[#d4e4da] pt-4">
          <h3 className="text-[1.1rem] leading-tight font-bold">About me</h3>
          {bio}
        </div>

        <div className="mt-3">{languages}</div>
      </div>
    </section>
  );
}
