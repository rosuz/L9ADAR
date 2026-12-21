import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { HousingFields } from "../ProfileSetupPage/HousingFields.jsx";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";

const detailLabel = "text-sm text-foreground-secondary";
const detailValue = "mt-1 font-semibold";

export function ProfileHousing({ editing, profile, updateField, editHousing, removeHousingPhoto }) {
  let housingStatus = "Looking for a place";
  let housingActionLabel = "Add housing details";
  if (profile.hasPlace) {
    housingStatus = "I have a place";
    housingActionLabel = "Edit housing details";
  }

  let savedHousingPhotos;
  if (profile.hasPlace && profile.housingPhotos.length) {
    savedHousingPhotos = (
      <div className="grid gap-2">
        {editing &&
          <p className="text-sm font-semibold">
            Saved housing photos
          </p>
        }
        <div className="grid gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {profile.housingPhotos.map((photo) => (
            <div key={photo}>
              <img
                className="aspect-[4/3] w-full rounded-xl border border-line bg-background-secondary/50 object-contain"
                src={photo}
                alt="Housing photo"
              />
              {editing &&
                <Button
                  className="min-h-11 cursor-pointer text-sm font-semibold text-error underline focus-visible:outline-2 focus-visible:outline-primary"
                  onClick={() => removeHousingPhoto(photo)}
                >
                  Remove photo
                </Button>
              }
            </div>
          ))}
        </div>
      </div>
    );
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
        {savedHousingPhotos}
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
        className={`${secondaryButton} text-sm`}
        onClick={editHousing}
      >
        {housingActionLabel} <ArrowRight className="size-4 shrink-0" />
      </Button>
    );

    let housingSummary;
    if (profile.hasPlace) {
      housingSummary = (
        <>
          {profile.rent &&
            <div>
              <dt className={detailLabel}>Rent per person
              </dt>
              <dd className={detailValue}>{profile.rent} MAD
              </dd>
            </div>
          }
          {profile.availableFrom &&
            <div>
              <dt className={detailLabel}>Available from
              </dt>
              <dd className={detailValue}>
                <time dateTime={profile.availableFrom}>
                  {profile.availableFrom}
                </time>
              </dd>
            </div>
          }
          {profile.neighborhood &&
            <div>
              <dt className={detailLabel}>Neighborhood
              </dt>
              <dd className={detailValue}>{profile.neighborhood}
              </dd>
            </div>
          }
          {profile.currentResidents &&
            <div>
              <dt className={detailLabel}>Current residents
              </dt>
              <dd className={detailValue}>{profile.currentResidents}
              </dd>
            </div>
          }
          {profile.availableSpots &&
            <div>
              <dt className={detailLabel}>Available spots
              </dt>
              <dd className={detailValue}>{profile.availableSpots}
              </dd>
            </div>
          }
        </>
      );
    } else {
      housingSummary = (
        <>
          <div>
            <dt className={detailLabel}>Monthly budget
            </dt>
            <dd className={detailValue}>{profile.budget} MAD
            </dd>
          </div>
          <div>
            <dt className={detailLabel}>Move-in
            </dt>
            <dd className={detailValue}>
              <time dateTime={profile.moveInDate}>{profile.moveInDate}
              </time>
            </dd>
          </div>
        </>
      );
    }

    housingDetails = (
      <>
        <dl className="grid gap-x-6 gap-y-4 rounded-xl border border-line bg-background-secondary/50 p-4 tabular-nums min-[400px]:grid-cols-2">
          <div className="border-b border-line pb-3 min-[400px]:col-span-2">
            <dt className={detailLabel}>City
            </dt>
            <dd className={detailValue}>{profile.city}
            </dd>
          </div>
          {housingSummary}
        </dl>
        {savedHousingPhotos}
      </>
    );
  }

  return (
    <section className={`${panel} p-4 lg:p-7`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="housing-title"
            className={sectionTitle}
          >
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
