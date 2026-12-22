import { Briefcase, CalendarDays, MapPin, Wallet } from "lucide-react";
import { FormField } from "../../components/FormField/FormField.jsx";
import { cities } from "../../profilePreferences.js";
import { HousingPhotos } from "./HousingPhotos.jsx";

export const occupations = ["Student", "Employed", "Other"];

export function HousingFields({ hasPlace, profile, onChange, showOccupation = true })
{
  let amountName;
  let amountLabel;
  let timingName;
  let timingLabel;
  const minimumDate = new Date().toLocaleDateString("en-CA");

  if (hasPlace)
  {
    amountName = "rent";
    amountLabel = "Rent per person (MAD)";
    timingName = "availableFrom";
    timingLabel = "Available from (optional)";
  }
  else
  {
    amountName = "budget";
    amountLabel = "Monthly budget (MAD)";
    timingName = "moveInDate";
    timingLabel = "Move-in date (optional)";
  }

  let cityDefault;
  let city;
  let savedCityOption;
  let hasSavedPhotos;
  let roomType;
  let amount;
  let timing;
  let neighborhood;
  let currentResidents;
  let availableSpots;

  if (profile)
  {
    hasSavedPhotos = profile.housingPhotos.length > 0;
    city = profile.city;
    if (city && !cities.includes(city))
    {
      savedCityOption = <option>{city}</option>;
    }

    roomType = profile.roomType;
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
        label="Occupation (optional)"
        required={false}
        Icon={Briefcase}
        Element="select"
        defaultValue=""
      >
        <option value="">Select an occupation</option>
        {occupations.map((occupation) => (
          <option key={occupation}>{occupation}
          </option>
        ))}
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
          label="Neighborhood (optional)"
          required={false}
          maxLength={100}
          value={neighborhood}
          onChange={onChange}
        />
        <FormField
          name="currentResidents"
          label="Current residents including you (optional)"
          required={false}
          type="number"
          min="1"
          step="1"
          value={currentResidents}
          onChange={onChange}
        />
        <FormField
          name="availableSpots"
          label="Available spots (optional)"
          required={false}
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
    <>
      {hasPlace &&
        <FormField
          name="roomType"
          label="Room type (optional)"
          Element="select"
          value={roomType}
          onChange={onChange}
          required={false}
        >
          <option value="">Select a room type</option>
          <option>Private room</option>
          <option>Shared room</option>
        </FormField>
      }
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
          <option
            value=""
            disabled
            hidden>Select a city
          </option>
          {cities.map((city) => (
            <option key={city}>{city}
            </option>
          ))}
          {savedCityOption}
        </FormField>
        <FormField
          key={amountName}
          name={amountName}
          label={amountLabel}
          Icon={Wallet}
          type="number"
          min={50}
          max={5000}
          step={50}
          required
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
          required={false}
          value={timing}
          onChange={onChange}
        />
        {offeredHousingFields}
        {hasPlace &&
          <HousingPhotos hasSavedPhotos={hasSavedPhotos} />
        }
      </div>
    </>
  );
}
