import { Briefcase, CalendarDays, MapPin, Wallet } from "lucide-react";
import { FormField } from "../../components/FormField/FormField.jsx";

const cities = [
  "Agadir", "Casablanca", "El Jadida", "Fes", "Kenitra", "Marrakech",
  "Meknes", "Oujda", "Rabat", "Salé", "Tangier", "Tetouan",
];
export const occupations = ["Student", "Employed", "Self-employed", "Other"];

export function HousingFields({ hasPlace, profile, onChange, showOccupation = true })
{
  let amountName = "budget";
  let amountLabel = "Monthly budget (MAD)";
  let maximumAmount = 5000;
  let timingName = "moveInDate";
  let timingLabel ="Move-in";
  const date = new Date();
  const today = date.toLocaleDateString("en-CA");
  if (hasPlace)
  {
    amountName = "rent";
    amountLabel = "Rent per person (MAD)";
    maximumAmount = undefined;
    timingName = "availableFrom";
    timingLabel = "Available from";
  }

  let cityDefault;
  if (!profile)
  {
    cityDefault = "";
  }

  let city;
  let savedCityOption;
  let budget;
  let moveInDate;
  if (profile !== null && profile !== undefined)
  {
    city = profile.city;
    savedCityOption = profile.city && !cities.includes(profile.city) && <option>{profile.city}</option>;
    if (!hasPlace)
    {
      budget = profile.budget;
      moveInDate = profile.moveInDate;
    }
  }

  return (
    <div className="grid items-end gap-3 sm:grid-cols-2">
      <FormField
        name="city"
        label="City"
        icon={MapPin}
        element="select"
        defaultValue={cityDefault}
        value={city}
        onChange={onChange}
      >
        <option value="" disabled>Select a city</option>
        {cities.map((city) => <option key={city}>{city}</option>)}
        {savedCityOption}
      </FormField>
      <FormField
        key={amountName}
        name={amountName}
        label={amountLabel}
        icon={Wallet}
        type="number"
        // min="0"
        max={maximumAmount}
        step="100"
        disabled={hasPlace}
        required={!hasPlace}
        value={budget}
        onChange={onChange}
      />
      {showOccupation && (
        <FormField name="occupation" label="Occupation" icon={Briefcase} element="select" defaultValue="">
          <option value="" disabled>Select an occupation</option>
          {occupations.map((occupation) => <option key={occupation}>{occupation}</option>)}
        </FormField>
      )}
      <FormField
        key={timingName}
        name={timingName}
        icon={CalendarDays}
        label={timingLabel}
        type="date"
        min={today}
        disabled={hasPlace}
        required={!hasPlace}
        value={moveInDate}
        onChange={onChange}
      />
      {hasPlace && (
        <>
          <FormField name="neighborhood" label="Neighborhood" disabled required={false} />
          <FormField name="currentResidents" label="Current residents (including yourself)" type="number" min="1" step="1" disabled required={false} />
          <FormField name="availableSpots" label="Available spots" type="number" min="1" step="1" disabled required={false} />
          <p className="text-sm text-foreground-secondary sm:col-span-2">
            This step saves your city, occupation and housing status. Listing details are unavailable here.
          </p>
        </>
      )}
    </div>
  );
}
