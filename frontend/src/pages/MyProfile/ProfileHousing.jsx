import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { HousingFields } from "../ProfileSetupPage/HousingFields.jsx";
import { panel, sectionTitle } from "./profileClasses.js";

export function ProfileHousing({ editing, profile, updateField, editHousing })
{
  let housingStatus = "Looking for a place";
  let housingActionLabel = "Add housing details";
  if (profile.hasPlace)
  {
    housingStatus = "I have a place";
    housingActionLabel = "Edit housing details";
  }

  return (
    <section className={`${panel} p-4 lg:p-7`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="housing-title" className={sectionTitle}>Housing</h2>
          {!editing && (
            <p className="mt-1.5 leading-normal text-foreground-secondary">{housingStatus}</p>
          )}
        </div>
        {editing ? (
          <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              type="checkbox"
              name="hasPlace"
              checked={profile.hasPlace}
              onChange={updateField}
            />
            I have a place
          </label>
        ) : (
          <Button
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-primary underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={editHousing}
          >
            {housingActionLabel}{" "}
            <ArrowRight className="size-4.5 shrink-0 stroke-[1.8]" />
          </Button>
        )}
      </div>

      <div className="mt-3 grid gap-3">
        {editing ? (
          <>
            <HousingFields
              hasPlace={profile.hasPlace}
              profile={profile}
              onChange={updateField}
              showOccupation={false}
            />
            {profile.hasPlace && (
              <>
                <FormField name="description" label="Short description" element="textarea" rows={2} disabled required={false} />
                <FormField name="housingPhoto" type="file" label="Housing photo (optional)" accept="image/*" disabled required={false} />
              </>
            )}
          </>
        ) : (
          <>
            <p>City: {profile.city}</p>
            {!profile.hasPlace && (
              <>
                <p>Monthly budget: {profile.budget} MAD</p>
                <p>Move-in: <time dateTime={profile.moveInDate}>{profile.moveInDate}</time></p>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
