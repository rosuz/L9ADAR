import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { HousingFields } from "../ProfileSetupPage/HousingFields.jsx";
import { panel, sectionTitle } from "./profileClasses.js";

export function ProfileHousing({ editing, profile, updateField, editHousing }) {
  let housingStatus = "Looking for a place";
  let housingActionLabel = "Add housing details";
  if (profile.hasPlace) {
    housingStatus = "I have a place";
    housingActionLabel = "Edit housing details";
  }

  let housingAction;
  let housingDetails;
  if (editing) {
    housingAction = (
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-primary"
          type="checkbox"
          name="hasPlace"
          checked={profile.hasPlace}
          onChange={updateField}
        />
        I have a place
      </label>
    );
    housingDetails = (
      <>
        <HousingFields
          hasPlace={profile.hasPlace}
          profile={profile}
          onChange={updateField}
          showOccupation={false}
        />
        {profile.hasPlace &&
          <>
            <FormField
              name="description"
              label="Short description"
              Element="textarea"
              rows={2}
              // disabled
              required={false}
            />
            <p className="text-sm text-foreground-secondary">
              Housing descriptions aren’t saved yet.
            </p>
          </>
        }
      </>
    );
  } 
  else {
    housingAction = (
      <Button
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-primary underline focus-visible:outline-2 focus-visible:outline-primary"
        onClick={editHousing}
      >
        {housingActionLabel} <ArrowRight className="size-5 shrink-0" />
      </Button>
    );

    let housingSummary;
    if (profile.hasPlace) {
      housingSummary = (
        <>
          {profile.rent &&
            <p>
              Rent per person: {profile.rent} MAD
            </p>
          }
          {profile.availableFrom &&
            <p>
              Available from:{" "}
              <time dateTime={profile.availableFrom}>
                {profile.availableFrom}
              </time>
            </p>
          }
          {profile.neighborhood &&
            <p>
              Neighborhood: {profile.neighborhood}
            </p>
          }
          {profile.currentResidents &&
            <p>
              Current residents: {profile.currentResidents}
            </p>
          }
          {profile.availableSpots &&
            <p>
              Available spots: {profile.availableSpots}
            </p>
          }
          {profile.housingPhoto &&
            <img
              className="mt-2 w-full max-w-xs rounded-xl"
              src={profile.housingPhoto}
              alt="Housing photo"
            />
          }
        </>
      );
    } else {
      housingSummary = (
        <>
          <p>Monthly budget: {profile.budget} MAD</p>
          <p>
            Move-in:{" "}
            <time dateTime={profile.moveInDate}>{profile.moveInDate}</time>
          </p>
        </>
      );
    }

    housingDetails = (
      <>
        <p>City: {profile.city}</p>
        {housingSummary}.
      </>
    );
  }

  return (
    <section className={`${panel} p-4 lg:p-7`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="housing-title" className={sectionTitle}>
            Housing
          </h2>
          {!editing &&
            <p className="mt-1.5 leading-normal text-foreground-secondary">
              {housingStatus}
            </p>
          }
        </div>
        {housingAction}
      </div>

      <div className="mt-3 grid gap-3">{housingDetails}</div>
    </section>
  );
}
