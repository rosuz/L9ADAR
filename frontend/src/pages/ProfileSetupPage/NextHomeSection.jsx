import { useState } from "react";
import { House, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { HousingFields } from "./HousingFields.jsx";

const housingOptions = [
  { value: "looking", label: "Looking for a place", icon: Search },
  { value: "found", label: "I have a place", icon: House },
];

export function NextHomeSection()
{
  const [searchParams] = useSearchParams();
  let initialHousingSituation = "looking";
  if (searchParams.get("housing") === "found")
    initialHousingSituation = "found";
  const [housingSituation, setHousingSituation] = useState(initialHousingSituation);

  return (
    <section className="grid min-w-0 gap-4" aria-labelledby="next-home-title">
      <h2 id="next-home-title" className="sr-only">
        Your next home
      </h2>

      <fieldset className="grid min-w-0 grid-cols-1 gap-2 min-[401px]:grid-cols-2">
        <legend className="sr-only">Housing situation</legend>
        {housingOptions.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className="flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-[.8rem] border border-line px-3 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-background has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
          >
            <input
              type="radio"
              name="housingSituation"
              value={value}
              className="sr-only"
              checked={housingSituation === value}
              onChange={() => setHousingSituation(value)}
            />
            <Icon className="size-5 shrink-0" aria-hidden="true" />
            {label}
          </label>
        ))}
      </fieldset>

      <HousingFields hasPlace={housingSituation === "found"} />
    </section>
  );
}
