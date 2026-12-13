import { Briefcase, CalendarDays, MapPin, Wallet } from "lucide-react";
import { FormField } from "../../components/FormField/FormField.jsx";

const cities = [
  "Agadir", "Casablanca", "El Jadida", "Fes", "Kenitra", "Marrakech",
  "Meknes", "Oujda", "Rabat", "Salé", "Tangier", "Tetouan",
];
const occupations = ["Student", "Employed", "Self-employed", "Other"];
const timingOptions = ["Immediately", "Within 1 month", "In 1–3 months", "Flexible"];

export function HousingFields({ hasPlace })
{
  let amountName = "budget";
  let amountLabel = "Monthly budget (MAD)";
  let maximumAmount = 5000;
  let timingName = "moveIn";
  let timingLabel = "Move-in";
  if (hasPlace)
  {
    amountName = "rent";
    amountLabel = "Rent per person (MAD)";
    maximumAmount = undefined;
    timingName = "availableFrom";
    timingLabel = "Available from";
  }

  return (
    <div className="grid items-end gap-3 min-[561px]:grid-cols-2 [&_svg]:size-5 [&_svg]:text-primary [&_select:invalid]:text-foreground-secondary">
      <FormField name="city" label="City" icon={MapPin} element="select" defaultValue="">
        <option value="" disabled>Select a city</option>
        {cities.map((city) => <option key={city}>{city}</option>)}
      </FormField>
      <FormField
        key={amountName}
        name={amountName}
        label={amountLabel}
        icon={Wallet}
        type="number"
        min="500"
        max={maximumAmount}
        step="100"
      />
      <FormField name="occupation" label="Occupation" icon={Briefcase} element="select" defaultValue="">
        <option value="" disabled>Select an occupation</option>
        {occupations.map((occupation) => <option key={occupation}>{occupation}</option>)}
      </FormField>
      <FormField key={timingName} name={timingName} label={timingLabel} icon={CalendarDays} element="select" defaultValue="">
        <option value="" disabled>Select timing</option>
        {timingOptions.map((timing) => <option key={timing}>{timing}</option>)}
      </FormField>
      {hasPlace && (
        <>
          <FormField name="neighborhood" label="Neighborhood" />
          <FormField name="currentResidents" label="Current residents (including yourself)" type="number" min="1" step="1" />
          <FormField name="availableSpots" label="Available spots" type="number" min="1" step="1" />
        </>
      )}
    </div>
  );
}
