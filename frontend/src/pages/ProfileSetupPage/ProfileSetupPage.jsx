import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FormField } from "../../components/FormField/FormField.jsx";

const housingOptions = [
  { value: "looking", label: "Looking for a place" },
  { value: "found", label: "I have a place" },
];
const cities = [
  "Agadir", "Casablanca", "El Jadida", "Fes", "Kenitra", "Marrakech",
  "Meknes", "Oujda", "Rabat", "Salé", "Tangier", "Tetouan",
];
const occupations = ["Student", "Employed", "Self-employed", "Other"];
const timingOptions = ["Immediately", "Within 1 month", "In 1–3 months", "Flexible"];

export function ProfileSetupPage()
{
  const [searchParams] = useSearchParams();
  let initialHousingSituation = "looking";
  if (searchParams.get("housing") === "found")
    initialHousingSituation = "found";
  const [housingSituation, setHousingSituation] = useState(initialHousingSituation);
  const hasPlace = housingSituation === "found";

  useEffect(() =>
  {
    document.title = "Profile setup — L9aDar";
  }, []);

  let amountName = "budget";
  let amountLabel = "Monthly budget";
  let maximumAmount = 5000;
  let timingName = "moveIn";
  let timingLabel = "Move-in";
  if (hasPlace)
  {
    amountName = "rent";
    amountLabel = "Rent per person";
    maximumAmount = undefined;
    timingName = "availableFrom";
    timingLabel = "Available from";
  }

  return (
    <main className="mx-auto grid w-[min(calc(100%_-_3rem),75rem)] grid-cols-1 gap-10 bg-background py-[clamp(2.5rem,8vw,6rem)] min-[801px]:grid-cols-2 min-[801px]:gap-[clamp(2.5rem,7vw,7rem)]">
      <div className="min-w-0 min-[801px]:pt-12">
        <h1 className="font-display text-[clamp(2.35rem,5vw,4rem)] leading-[1.12] font-medium tracking-[-.04em]">
          Different people.<br />
          Shared spaces.<br />
          <em className="text-primary italic">Better living.</em>
        </h1>
        <p className="mt-5 max-w-[35ch] text-[1.1rem] leading-relaxed text-foreground-secondary">
          Tell us what home looks like for you, so we can match you with the right roommates.
        </p>
      </div>

      <section className="grid min-w-0 content-start gap-5" aria-labelledby="next-home-title">
        <h2 id="next-home-title" className="font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-medium tracking-[-.04em]">
          Your next home
        </h2>

        <fieldset className="grid min-w-0 grid-cols-1 gap-2 min-[401px]:grid-cols-2">
          <legend className="sr-only">Housing situation</legend>
          {housingOptions.map(({ value, label }) => (
            <label
              key={value}
              className="flex min-h-12 cursor-pointer items-center gap-2 rounded-[.8rem] border border-line px-3 text-sm font-medium has-checked:border-primary has-checked:bg-background-secondary"
            >
              <input
                type="radio"
                name="housingSituation"
                value={value}
                className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                checked={housingSituation === value}
                onChange={() => setHousingSituation(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <div className="grid gap-4 min-[561px]:grid-cols-2">
          <FormField name="city" label="City" as="select" defaultValue="" showLabel compact>
            <option value="" disabled>Select a city</option>
            {cities.map((city) => <option key={city}>{city}</option>)}
          </FormField>
          {hasPlace && (
            <FormField name="neighborhood" label="Neighborhood" showLabel compact />
          )}
          <FormField
            key={amountName}
            name={amountName}
            label={amountLabel}
            aria-label={`${amountLabel} (MAD)`}
            type="number"
            min="0.01"
            max={maximumAmount}
            step="0.01"
            showLabel
            compact
          >
            <span className="shrink-0 text-sm" aria-hidden="true">MAD</span>
          </FormField>
          <FormField name="occupation" label="Occupation" as="select" defaultValue="" showLabel compact>
            <option value="" disabled>Select an occupation</option>
            {occupations.map((occupation) => <option key={occupation}>{occupation}</option>)}
          </FormField>
          <FormField key={timingName} name={timingName} label={timingLabel} as="select" defaultValue="" showLabel compact>
            <option value="" disabled>Select a timeframe</option>
            {timingOptions.map((timing) => <option key={timing}>{timing}</option>)}
          </FormField>
          {hasPlace && (
            <>
              <FormField name="currentResidents" label="Current residents (including yourself)" type="number" min="1" step="1" showLabel compact />
              <FormField name="availableSpots" label="Available spots" type="number" min="1" step="1" showLabel compact />
            </>
          )}
        </div>
      </section>
    </main>
  );
}
