import { Briefcase, CalendarDays, MapPin, Wallet } from "lucide-react";
import { FormField } from "../../components/FormField/FormField.jsx";
import { HousingPhotos } from "./HousingPhotos.jsx";

const cities = [
  "Agadir", "Casablanca", "El Jadida", "Fes", "Kenitra", "Marrakech",
  "Meknes", "Oujda", "Rabat", "Salé", "Tangier", "Tetouan",
];
export const occupations = ["Student", "Employed", "Other"];

export function HousingFields({ hasPlace, profile, onChange, showOccupation = true })
{
  let amountName;
  let amountLabel;
  let maximumAmount;
  let amountStep;
  let timingName;
  let timingLabel;
  const minimumDate = new Date().toLocaleDateString("en-CA");

  if (hasPlace)
  {
    amountName = "rent";
    amountLabel = "Rent per person (MAD)";
    maximumAmount = 5000;
    amountStep = "100";
    timingName = "availableFrom";
    timingLabel = "Available from";
  }
  else
  {
    amountName = "budget";
    amountLabel = "Monthly budget (MAD)";
    maximumAmount = 5000;
    amountStep = "100";
    timingName = "moveInDate";
    timingLabel = "Move-in";
  }

  let cityDefault;
  let city;
  let savedCityOption;
  let amount;
  let timing;
  let neighborhood;
  let currentResidents;
  let availableSpots;

  if (profile)
  {
    city = profile.city;
    if (city && !cities.includes(city))
      savedCityOption = <option>{city}</option>;

    amount = profile[amountName];
    timing = profile[timingName];
    neighborhood = profile.neighborhood;
    currentResidents = profile.currentResidents;
    availableSpots = profile.availableSpots;
  }
  else
  {
    cityDefault = "";
  }

  let occupationField;
  if (showOccupation)
  {
    occupationField = (
      <FormField
        name="occupation"
        label="Occupation"
        Icon={Briefcase}
        Element="select"
        defaultValue=""
      >
        <option value="" disabled hidden>Select an occupation</option>
        {occupations.map((occupation) => <option key={occupation}>{occupation}</option>)}
      </FormField>
    );
  }

  let offeredHousingFields;
  if (hasPlace)
  {
    offeredHousingFields = (
      <>
        <FormField
          name="neighborhood"
          label="Neighborhood"
          maxLength={100}
          value={neighborhood}
          onChange={onChange}
        />
        <FormField
          name="currentResidents"
          label="Current residents (including yourself)"
          type="number"
          min="1"
          step="1"
          value={currentResidents}
          onChange={onChange}
        />
        <FormField
          name="availableSpots"
          label="Available spots"
          type="number"
          min="1"
          step="1"
          value={availableSpots}
          onChange={onChange}
        />
      </>
    );
  }

  return (
    <div className="grid items-end gap-3 sm:grid-cols-2">
      <FormField
        name="city"
        label="City"
        Icon={MapPin}
        Element="select"
        defaultValue={cityDefault}
        value={city}
        onChange={onChange}
      >
        <option value="" disabled hidden>Select a city</option>
        {cities.map((city) => <option key={city}>{city}</option>)}
        {savedCityOption}
      </FormField>
      <FormField
        key={amountName}
        name={amountName}
        label={amountLabel}
        Icon={Wallet}
        type="number"
        min="0"
        max={maximumAmount}
        step={amountStep}
        required={!hasPlace}
        value={amount}
        onChange={onChange}
      />
      {occupationField}
      <FormField
        key={timingName}
        name={timingName}
        Icon={CalendarDays}
        label={timingLabel}
        type="date"
        min={minimumDate}
        required={!hasPlace}
        value={timing}
        onChange={onChange}
      />
      {offeredHousingFields}
      {hasPlace &&
        <p className="text-sm text-foreground-secondary sm:col-span-2">
          Rent and availability aren’t saved yet.
        </p>
      }
      <HousingPhotos hasPlace={hasPlace} />
    </div>
  );
}
