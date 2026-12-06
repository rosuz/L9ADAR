import { ArrowRight } from "lucide-react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField.jsx";
import { panel, secondaryButton, sectionTitle } from "./profileClasses.js";

export function ProfileHousing({
  sectionRef,
  editing,
  profile,
  housingPhoto,
  update,
  choosePhoto,
  editHousing,
}) {
  const place = [profile.city.trim(), profile.neighborhood.trim()]
    .filter(Boolean)
    .join(", ");

  return (
    <section
      className={`${panel} p-[clamp(.9rem,2.5vw,1.75rem)]`}
      aria-labelledby="housing-title"
      ref={sectionRef}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="housing-title" className={sectionTitle}>
            Housing
          </h2>
          {!editing && (
            <p className="mt-[.4rem] leading-[1.45] text-[#5c6861]">
              {profile.sharesPlace ? "Has a place to share" : "No place shared"}
            </p>
          )}
        </div>
        {editing ? (
          <label className="flex min-h-11 w-fit cursor-pointer items-center gap-[.45rem] text-[.875rem] font-medium">
            <input
              className="size-4 shrink-0 accent-[#2d604b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]"
              type="checkbox"
              checked={profile.sharesPlace}
              onChange={(event) => update("sharesPlace", event.target.checked)}
            />
            I have a place to share
          </label>
        ) : (
          <Button
            className="inline-flex min-h-11 cursor-pointer items-center gap-[.45rem] font-semibold text-[#164737] underline underline-offset-[.18em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158]"
            onClick={editHousing}
          >
            {profile.sharesPlace
              ? "Edit housing details"
              : "Add housing details"}{" "}
            <ArrowRight
              className="size-4.5 shrink-0 stroke-[1.8]"
              aria-hidden="true"
            />
          </Button>
        )}
      </div>
      {profile.sharesPlace && (
        <div className="mt-3">
          {editing ? (
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-4 max-[601px]:grid-cols-1">
                <FormField
                  name="city"
                  label="City"
                  value={profile.city ?? ""}
                  onChange={(event) => update("city", event.target.value)}
                  required={false}
                  showLabel
                  compact
                />
                <FormField
                  name="neighborhood"
                  label="Neighborhood"
                  value={profile.neighborhood ?? ""}
                  onChange={(event) =>
                    update("neighborhood", event.target.value)
                  }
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
                onChange={(event) => update("rent", event.target.value)}
                required={false}
                showLabel
                compact
              >
                <span
                  className="shrink-0 text-[.875rem] whitespace-nowrap text-[#46574f]"
                  aria-hidden="true"
                >
                  MAD
                </span>
              </FormField>
              <FormField
                name="description"
                label="Short description"
                as="textarea"
                rows={2}
                value={profile.description ?? ""}
                onChange={(event) => update("description", event.target.value)}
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
          ) : (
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
          )}
          {housingPhoto && (
            <img
              className="mt-3 block max-h-64 w-[min(100%,20rem)] rounded-[.65rem] object-contain"
              src={housingPhoto}
              alt="Housing photo"
              onError={editing ? () => update("housingPhoto", null) : undefined}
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
