import { useState } from "react";
import { House, Search } from "lucide-react";
import { HousingFields } from "./HousingFields.jsx";

const housingOptions = [
  { value: "looking", label: "Looking for a place", icon: Search },
  { value: "found", label: "I have a place", icon: House },
];

export function NextHomeSection()
{
  const [housingSituation, setHousingSituation] = useState("looking");

  return (
    <div className="grid min-w-0 gap-4">
      <fieldset
        aria-label="Housing situation"
        className="grid min-w-0 grid-cols-1 gap-2 min-[401px]:grid-cols-2"
      >
        {housingOptions.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className="relative flex min-h-13 items-center justify-center gap-2 rounded-xl border border-line px-3 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name="housingSituation"
              value={value}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              checked={housingSituation === value}
              onChange={() => setHousingSituation(value)}
            />
            <Icon className="size-5 shrink-0" />
            {label}
          </label>
        ))}
      </fieldset>

      <HousingFields hasPlace={housingSituation === "found"} />
    </div>
  );
}
