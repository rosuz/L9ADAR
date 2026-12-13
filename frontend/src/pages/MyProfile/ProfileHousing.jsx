import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";

export function ProfileHousing({
  editing,
  profile,
  housingPhoto,
  update,
  updateField,
  choosePhoto,
  editHousing,
})
{
  const place = [profile.city.trim(), profile.neighborhood.trim()]
    .filter(Boolean)
    .join(", ");

  let housingStatus = "No place shared";
  let housingActionLabel = "Add housing details";
  if (profile.sharesPlace)
  {
    housingStatus = "Has a place to share";
    housingActionLabel = "Edit housing details";
  }

  let handlePhotoError;
  let housingAction;
  let housingDetails;

  if (editing)
  {
    handlePhotoError = () => update("housingPhoto", null);
    housingAction = (
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-[.45rem] text-[.875rem] font-medium">
        <input
          className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          type="checkbox"
          name="sharesPlace"
          checked={profile.sharesPlace}
          onChange={updateField}
        />
        I have a place to share
      </label>
    );
    housingDetails = (
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-4 max-[601px]:grid-cols-1">
          <FormField
            name="city"
            label="City"
            value={profile.city ?? ""}
            onChange={updateField}
            required={false}
            showLabel
            compact
          />
          <FormField
            name="neighborhood"
            label="Neighborhood"
            value={profile.neighborhood ?? ""}
            onChange={updateField}
            required={false}
            showLabel
            compact
          />
        </div>
        <FormField
          name="rent"
          label="Monthly rent per person"
          aria-label="Monthly rent per person (MAD)"
          type="number"
          min="0"
          step="0.01"
          value={profile.rent ?? ""}
          onChange={updateField}
          required={false}
          showLabel
          compact
        >
          <span
            className="shrink-0 text-[.875rem] whitespace-nowrap text-foreground-secondary"
            aria-hidden="true"
          >
            MAD
          </span>
        </FormField>
        <FormField
          name="description"
          label="Short description"
          element="textarea"
          rows={2}
          value={profile.description ?? ""}
          onChange={updateField}
          required={false}
          showLabel
          compact
        />
        <FormField
          compact
          name="housingPhoto"
          type="file"
          label="Housing photo (optional)"
          accept="image/*"
          onChange={choosePhoto}
          required={false}
          showLabel
        />
      </div>
    );
  }
  else
  {
    housingAction = (
      <Button
        className="inline-flex min-h-11 cursor-pointer items-center gap-[.45rem] font-semibold text-primary underline underline-offset-[.18em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        onClick={editHousing}
      >
        {housingActionLabel}{" "}
        <ArrowRight
          className="size-4.5 shrink-0 stroke-[1.8]"
          aria-hidden="true"
        />
      </Button>
    );
    housingDetails = (
      <>
        {place && <p className="mt-[.4rem] leading-[1.45]">{place}</p>}
        {profile.rent && (
          <p className="mt-[.4rem] leading-[1.45]">
            {Number(profile.rent).toLocaleString("en")} MAD per
            person/month
          </p>
        )}
        {profile.description.trim() && (
          <p className="mt-[.4rem] leading-[1.45]">
            {profile.description}
          </p>
        )}
      </>
    );
  }

  return (
    <section
      className={`${panel} p-[clamp(.9rem,2.5vw,1.75rem)]`}
      aria-labelledby="housing-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="housing-title" className={sectionTitle}>
            Housing
          </h2>
          {!editing && (
            <p className="mt-[.4rem] leading-[1.45] text-foreground-secondary">
              {housingStatus}
            </p>
          )}
        </div>
        {housingAction}
      </div>
      {profile.sharesPlace && (
        <div className="mt-3">
          {housingDetails}
          {housingPhoto && (
            <img
              className="mt-3 block max-h-64 w-[min(100%,20rem)] rounded-[.65rem] object-contain"
              src={housingPhoto}
              alt="Housing photo"
              onError={handlePhotoError}
            />
          )}
          {editing && profile.housingPhoto && (
            <Button
              className={`${secondaryButton} mt-3`}
              onClick={() => update("housingPhoto", null)}
            >
              Remove housing photo
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
