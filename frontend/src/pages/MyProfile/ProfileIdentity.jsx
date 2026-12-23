import { FormField } from "../../components/FormField/FormField.jsx";
import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";
import { occupations } from "../ProfileSetupPage/HousingFields.jsx";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";
import { acceptedPhotoTypes } from "./profileApi.js";
import { ProfileLanguages } from "./ProfileLanguages.jsx";

const genderOptions = ["Male", "Female"];
const detailTile = "rounded-xl border border-line bg-background-secondary/50 px-3 py-2.5";

export function ProfileIdentity({ editing, profile, profilePhoto, photoError, update, choosePhoto })
{
  const hasBio = Boolean(profile.bio.trim());

  let identityDetails;
  let bioContent;
  if (editing)
  {
    identityDetails = (
      <>
        <div className="mt-2">
          <FormField
            name="profession"
            label="Occupation (optional)"
            required={false}
            Element="select"
            defaultValue={profile.profession}
          >
            <option value="">Select an occupation</option>
            {occupations.map((option) => (
              <option key={option}>{option}</option>
            ))}
            {profile.profession && !occupations.includes(profile.profession) &&
              <option>{profile.profession}</option>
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
            defaultValue={profile.age}
          />
          <FormField
            name="gender"
            Element="select"
            label="Gender (optional)"
            defaultValue={profile.gender}
            required={false}
          >
            <option value="">Select a gender</option>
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
          label="Short bio (optional)"
          maxLength={1000}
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
    identityDetails = (profile.profession || profile.age || profile.gender) && (
      <div className="mt-4 grid grid-cols-2 gap-2">
        {profile.profession &&
          <div className={"col-span-2 " + detailTile}>
            <p className="text-sm text-foreground-secondary">Occupation</p>
            <p className="mt-0.5 font-semibold">{profile.profession}</p>
          </div>
        }
        {profile.age &&
          <div className={detailTile}>
            <p className="text-sm text-foreground-secondary">Age</p>
            <p className="mt-0.5 font-semibold tabular-nums">{profile.age}</p>
          </div>
        }
        {profile.gender &&
          <div className={detailTile}>
            <p className="text-sm text-foreground-secondary">Gender</p>
            <p className="mt-0.5 font-semibold">{profile.gender}</p>
          </div>
        }
      </div>
    );
    let bioText = "No bio added";
    let bioColor = "text-foreground-secondary";
    if (hasBio)
    {
      bioColor = "";
      bioText = profile.bio;
    }
    bioContent = (
      <p className={"mt-1.5 leading-normal whitespace-pre-wrap " + bioColor}>
        {bioText}
      </p>
    );
  }

  return (
    <section className={panel + " overflow-hidden"}>
      <div className="h-26 sm:h-36 lg:h-48 bg-background-secondary" />
      <div className="relative px-4 pb-5 lg:px-7 lg:pb-7">
        <div className="mb-3 flex min-h-12 items-end justify-between gap-2.5">
          <ProfileAvatar
            className="-mt-8 size-16 rounded-full border-3 lg:size-24 border-background bg-background-secondary text-foreground"
            photo={profilePhoto}
          />
          <label className={secondaryButton + " relative has-focus-visible:outline-2 has-focus-visible:outline-primary"}>
            <input
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              name="photo"
              type="file"
              accept={acceptedPhotoTypes.join(",")}
              onChange={choosePhoto}
            />
            Edit avatar (optional)
          </label>
        </div>
        <p id="avatar-photo-error" className="text-sm text-error not-empty:mb-3" role="alert">
          {photoError}
        </p>
        <h2 className={sectionTitle}>{profile.name}</h2>
        {identityDetails}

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
