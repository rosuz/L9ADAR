import { useEffect } from "react";
import { Pencil } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { ProfileHousing } from "./ProfileHousing.jsx";
import { ProfileIdentity } from "./ProfileIdentity.jsx";
import { ProfileLivingPreferences } from "./ProfileLivingPreferences.jsx";
import { primaryButton, secondaryButton } from "./profileClasses.js";
import { useMyProfile } from "./useMyProfile.js";

export function MyProfile({ member })
{
  const {
    editing,
    saving,
    profile,
    profilePhoto,
    housingPhoto,
    statusMessage,
    update,
    updateField,
    choosePhoto,
    startEditing,
    save,
    cancel,
  } = useMyProfile(member);

  useEffect(() =>
  {
    document.title = "My profile — L9aDar";
  }, []);

  return (
    <main className="mx-auto w-full max-w-356 px-4 sm:px-8 lg:px-14 pt-7 pb-10 lg:pt-12 lg:pb-16">
      <form
        className="w-full wrap-anywhere"
        onSubmit={save}
      >
        <header className="mb-6 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <h1
            className="font-display text-3xl lg:text-4xl leading-tight font-medium tracking-tight"
          >
            My profile
          </h1>
          {!editing && (
            <Button className={primaryButton} onClick={() => startEditing()}>
              <Pencil className="size-4.5 shrink-0 stroke-[1.8]" />{" "}
              Edit profile
            </Button>
          )}
        </header>

        <p
          className="text-sm text-primary not-empty:mb-3"
          role="status"
        >
          {statusMessage}
        </p>

        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,.65fr)_minmax(0,1fr)] lg:gap-6">
          <ProfileIdentity
            name={member.name}
            editing={editing}
            profile={profile}
            profilePhoto={profilePhoto}
            update={update}
            updateField={updateField}
            choosePhoto={choosePhoto}
          />
          <div className="grid min-w-0 gap-4 lg:gap-6">
            <ProfileLivingPreferences
              editing={editing}
              profile={profile}
              updateField={updateField}
            />
            <ProfileHousing
              editing={editing}
              profile={profile}
              housingPhoto={housingPhoto}
              update={update}
              updateField={updateField}
              choosePhoto={choosePhoto}
              editHousing={() => startEditing(true)}
            />
          </div>
        </div>

        {editing && (
          <footer
            id="profile-actions"
            className="sticky bottom-0 z-1 mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-line bg-background py-3"
          >
            <div className="ml-auto flex flex-wrap gap-2">
              <Button className={secondaryButton} onClick={cancel} disabled={saving}>
                Cancel
              </Button>
              <Button className={primaryButton} type="submit" disabled={saving}>
                Save changes
              </Button>
            </div>
          </footer>
        )}
      </form>
    </main>
  );
}
