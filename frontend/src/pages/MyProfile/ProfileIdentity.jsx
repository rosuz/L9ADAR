import { FormField } from "../../components/FormField/FormField.jsx";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
import { occupations } from "../ProfileSetupPage/HousingFields.jsx";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";
import { ProfileLanguages } from "./ProfileLanguages.jsx";

const genderOptions = ["Male", "Female"];

export function ProfileIdentity({
  name,
  editing,
  profile,
  profilePhoto,
  update,
  choosePhoto,
})
{
  const hasBio = Boolean(profile.bio.trim());

  let occupationContent;
  let bioContent;
  if (editing)
  {
    occupationContent = (
      <>
        <div className="mt-2">
          <FormField
            name="profession"
            label="Occupation"
            Element="select"
            defaultValue={profile.profession}
          >
            <option value="" disabled>Select an occupation</option>
            {occupations.map((option) => <option key={option}>{option}</option>)}
            {profile.profession && !occupations.includes(profile.profession) &&
              <option>
                {profile.profession}
              </option>
            }
          </FormField>
        </div>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <FormField
            name="age"
            label="Age"
            type="number"
            min="16"
            max="120"
            step="1"
            defaultValue={profile.age}
            required={false}
          />
          <FormField
            name="gender"
            Element="select"
            label="Gender"
            defaultValue={profile.gender}
            required
          >
            <option value="" disabled hidden>Select a gender</option>
            {genderOptions.map((gender) => (
              <option key={gender}>{gender}</option>
            ))}
          </FormField>
        </div>
      </>
    );
    bioContent = (
      <div className="mt-3">
        <FormField
          name="bio"
          label="Short bio"
          Element="textarea"
          rows={3}
          defaultValue={profile.bio}
          required={false}
        />
      </div>
    );
  }
  else
  {
    occupationContent = profile.profession && (
      <p className="mt-2 inline-flex max-w-full rounded-full border border-line bg-background-secondary px-3 py-1 text-sm font-semibold text-foreground">
        {profile.profession}
      </p>
    );
    let bioText = "No bio added";
    let bioColor = "text-foreground-secondary";
    if (hasBio)
    {
      bioColor = "";
      bioText = profile.bio;
    }
    bioContent = (
      <p className={`mt-1.5 leading-normal whitespace-pre-wrap ${bioColor}`}>
        {bioText}
      </p>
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
            className="-mt-8 size-16 rounded-full border-3 lg:size-24 border-background bg-background-secondary text-foreground"
            photo={profilePhoto}
          />
          {editing &&
            <label
              className={`${secondaryButton} relative has-focus-visible:outline-2 has-focus-visible:outline-primary`}
            >
              <input
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={choosePhoto}
              />
              Change photo
            </label>
          }
        </div>
        <h2 className={sectionTitle}>
          {name}
        </h2>
        {occupationContent}
        {!editing && (profile.age || profile.gender) &&
          <dl className="mt-4 grid grid-cols-2 gap-2">
            {profile.age &&
              <div className="rounded-xl border border-line bg-background-secondary/50 px-3 py-2.5">
                <dt className="text-sm text-foreground-secondary">
                  Age
                </dt>
                <dd className="mt-0.5 font-semibold tabular-nums">
                  {profile.age}
                </dd>
              </div>
            }
            {profile.gender &&
              <div className="rounded-xl border border-line bg-background-secondary/50 px-3 py-2.5">
                <dt className="text-sm text-foreground-secondary">
                  Gender
                </dt>
                <dd className="mt-0.5 font-semibold">
                  {profile.gender}
                </dd>
              </div>
            }
          </dl>
        }

        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-lg leading-tight font-bold">About me</h3>
          {bioContent}
        </div>

        <ProfileLanguages
          editing={editing}
          languages={profile.languages}
          onChange={(languages) => update("languages", languages)}
        />
      </div>
    </section>
  );
}
