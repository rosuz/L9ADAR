import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { HousingFields } from "../ProfileSetupPage/HousingFields.jsx";
import { paddedPanel, secondaryButton, sectionTitle } from "./profileClasses.js";

const detailLabel = "text-sm text-foreground-secondary";
const detailValue = "mt-1 font-semibold";

export function ProfileHousing({
  editing,
  profile,
  updateField,
  editHousing,
})
{
  let housingStatus = "Looking for a place";
  let housingActionLabel = "Add housing details";
  if (profile.hasPlace)
  {
    housingStatus = "I have a place";
    housingActionLabel = "Edit housing details";
  }

  let savedHousingPhotos;
  if (profile.hasPlace && profile.housingPhotos.length)
  {
    savedHousingPhotos = (
      <div className="grid gap-2">
        {editing &&
          <p className="text-sm font-semibold">
            Saved housing photos
          </p>
        }
        <div className="grid gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {profile.housingPhotos.map((photo) => (
            <img
              key={photo}
              className="aspect-[4/3] w-full rounded-xl border border-line bg-background-secondary/50 object-contain"
              src={photo}
              alt="Housing photo"
            />
          ))}
        </div>
      </div>
    );
  }

  let housingAction;
  let housingDetails;
  if (editing)
  {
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
        {savedHousingPhotos}
        {profile.hasPlace &&
          <FormField
            name="housingDescription"
            label="Short description (optional)"
            Element="textarea"
            rows={2}
            maxLength={2000}
            value={profile.housingDescription}
            onChange={updateField}
            required={false}
          />
        }
      </>
    );
  }
  else
  {
    housingAction = (
      <Button
        className={secondaryButton + " text-sm"}
        onClick={editHousing}
      >
        {housingActionLabel} <ArrowRight className="size-4 shrink-0" />
      </Button>
    );

    let housingSummary;
    if (profile.hasPlace)
    {
      housingSummary = (
        <>
          {profile.roomType &&
            <div>
              <p className={detailLabel}>Room type</p>
              <p className={detailValue}>{profile.roomType}</p>
            </div>
          }
          {profile.housingDescription &&
            <div>
              <p className={detailLabel}>Short description</p>
              <p className={detailValue}>{profile.housingDescription}</p>
            </div>
          }
          {profile.rent !== "" &&
            <div>
              <p className={detailLabel}>Rent per person
              </p>
              <p className={detailValue}>{profile.rent} MAD
              </p>
            </div>
          }
          {profile.availableFrom &&
            <div>
              <p className={detailLabel}>Available from
              </p>
              <p className={detailValue}>
                {profile.availableFrom}
              </p>
            </div>
          }
          {profile.neighborhood &&
            <div>
              <p className={detailLabel}>Neighborhood
              </p>
              <p className={detailValue}>{profile.neighborhood}
              </p>
            </div>
          }
          {profile.currentResidents !== "" &&
            <div>
              <p className={detailLabel}>Current residents
              </p>
              <p className={detailValue}>{profile.currentResidents}
              </p>
            </div>
          }
          {profile.availableSpots !== "" &&
            <div>
              <p className={detailLabel}>Available spots
              </p>
              <p className={detailValue}>{profile.availableSpots}
              </p>
            </div>
          }
        </>
      );
    }
    else
    {
      housingSummary = (
        <>
          {profile.budget !== "" &&
            <div>
              <p className={detailLabel}>Monthly budget
              </p>
              <p className={detailValue}>{profile.budget} MAD
              </p>
            </div>
          }
          {profile.moveInDate &&
            <div>
              <p className={detailLabel}>Move-in</p>
              <p className={detailValue}>
                {profile.moveInDate}
              </p>
            </div>
          }
        </>
      );
    }

    housingDetails = (
      <>
        <div className="grid gap-x-6 gap-y-4 rounded-xl border border-line bg-background-secondary/50 p-4 tabular-nums min-[400px]:grid-cols-2">
          <div className="border-b border-line pb-3 min-[400px]:col-span-2">
            <p className={detailLabel}>City
            </p>
            <p className={detailValue}>{profile.city}
            </p>
          </div>
          {housingSummary}
        </div>
        {savedHousingPhotos}
      </>
    );
  }

  return (
    <section className={paddedPanel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={sectionTitle}>
            Housing
          </h2>
          {!editing &&
            <p className="mt-2 inline-flex rounded-full bg-background-secondary px-3 py-1 text-sm font-medium text-foreground-secondary">
              {housingStatus}
            </p>
          }
        </div>
        {housingAction}
      </div>

      <div className="mt-3 grid gap-3">{housingDetails}
      </div>
    </section>
  );
}
