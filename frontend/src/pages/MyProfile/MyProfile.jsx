import { useEffect } from "react";
import { Pencil } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { ProfileHousing } from "./ProfileHousing.jsx";
import { ProfileIdentity } from "./ProfileIdentity.jsx";
import { ProfileLivingPreferences } from "./ProfileLivingPreferences.jsx";
import { RoommateRequests } from "./RoommateRequests.jsx";
import { primaryButton, secondaryButton } from "./profileClasses.js";
import { useMyProfile } from "./useMyProfile.js";
import { useParams } from "react-router-dom";

export function MyProfile({ member, friendRequests, onAvatarSaved })
{
  const { id } = useParams();
  
  const {
    editing,
    saving,
    profile,
    profilePhoto,
    statusMessage,
    update,
    updateField,
    choosePhoto,
    startEditing,
    save,
    cancel,
  } = useMyProfile(member.email, onAvatarSaved, id);


  useEffect(() =>
  {
    document.title = "My profile — L9aDar";
  }, []);

  let profileVersion;
  if (profile !== null && profile !== undefined)
  {
    profileVersion = profile.updatedAt;
  }



  return (
    <div className="mx-auto w-full max-w-356 px-4 sm:px-8 lg:px-14 pt-7 pb-10 lg:pt-12 lg:pb-16">
      <form
        key={profileVersion}
        className="w-full wrap-anywhere"
        onSubmit={save}
        noValidate
      >
        <header className="mb-6 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <h1 className="font-display text-3xl lg:text-4xl leading-tight font-medium tracking-tight">
            {id ? "Edit user" : "My profile"}
          </h1>
          {profile && !editing &&
            <Button
              className={primaryButton}
              onClick={() => startEditing()}
            >
              <Pencil className="size-5 shrink-0" />{" "}
              Edit profile
            </Button>
          }
        </header>
        <p className="text-sm text-primary not-empty:mb-3">
          {statusMessage || (!profile && "Loading your profile…")}
        </p>
        {profile &&
          <fieldset
            disabled={saving}
            className="grid min-w-0 items-start gap-4 md:grid-cols-[2fr_3fr] lg:gap-6"
          >
            <ProfileIdentity
              name={profile.name}
              editing={editing}
              profile={profile}
              profilePhoto={profilePhoto}
              update={update}
              choosePhoto={choosePhoto}
            />
            <div className="grid min-w-0 gap-4 lg:gap-6">
              {!id && (
                <RoommateRequests requests={friendRequests} />
              )} 
              <ProfileHousing
                editing={editing}
                profile={profile}
                updateField={updateField}
                editHousing={() => startEditing(true)}
                removeHousingPhoto={(photo) => update("housingPhotos", profile.housingPhotos.filter((savedPhoto) => savedPhoto !== photo))}
              />
              <ProfileLivingPreferences
                editing={editing}
                profile={profile}
              />
            </div>
          </fieldset>
        }
        {editing &&
          <footer
            id="profile-actions"
            className="sticky bottom-0 z-1 mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-line bg-background py-3"
          >
            <div className="ml-auto flex flex-wrap gap-2">
              <Button
                className={secondaryButton}
                onClick={cancel}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                className={primaryButton}
                type="submit"
                disabled={saving}
              >
                Save changes
              </Button>
            </div>
          </footer>
        }
      </form>
    </div>
  );
} 