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
    focusHousing,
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

  useEffect(() =>
  {
    if (editing && focusHousing)
      document.getElementById("city")?.focus();
    else
      document.getElementById("my-profile-title")?.focus({ preventScroll: true });
  }, [editing, focusHousing]);

  return (
    <main className="mx-auto w-[min(calc(100%_-_clamp(2rem,11vw,10rem)),82rem)] pt-[clamp(1.75rem,3.5vw,3.5rem)] pb-[clamp(2.5rem,4vw,4rem)] max-[601px]:w-[calc(100%_-_2rem)]">
      <form
        className="w-full wrap-anywhere"
        onSubmit={save}
        aria-labelledby="my-profile-title"
      >
        <header className="mb-[clamp(1.25rem,3vw,1.75rem)] flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-[.65rem]">
          <h1
            id="my-profile-title"
            className="font-display text-[clamp(1.625rem,3.2vw,2.5rem)] leading-[1.12] font-medium tracking-[-.04em] focus:outline-none"
            tabIndex={-1}
          >
            My profile
          </h1>
          {!editing && (
            <Button className={primaryButton} onClick={() => startEditing()}>
              <Pencil
                className="size-4.5 shrink-0 stroke-[1.8]"
                aria-hidden="true"
              />{" "}
              Edit profile
            </Button>
          )}
        </header>

        <p
          className="text-[.875rem] text-primary not-empty:mb-3"
          role="status"
        >
          {statusMessage}
        </p>

        <div className="grid grid-cols-[minmax(0,.65fr)_minmax(0,1fr)] items-start gap-[clamp(1rem,2vw,1.5rem)] max-[801px]:grid-cols-1">
          <ProfileIdentity
            name={member.name}
            editing={editing}
            profile={profile}
            profilePhoto={profilePhoto}
            update={update}
            updateField={updateField}
            choosePhoto={choosePhoto}
          />
          <div className="grid min-w-0 gap-[clamp(1rem,2vw,1.5rem)]">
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
