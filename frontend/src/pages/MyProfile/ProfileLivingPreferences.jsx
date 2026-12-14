import { Moon, Sparkles } from "lucide-react";
import { FormField } from "../../components/FormField/FormField.jsx";
import { preferenceSections } from "../ProfileSetupPage/SetupLivingPreferences.jsx";
import { panel, sectionTitle } from "./profileClasses.js";

const preferences = [
  ...preferenceSections.flatMap(({ disabled, preferences }) =>
    preferences.map((preference) => ({ ...preference, disabled }))
  ),
  {
    name: "rhythm",
    label: "Daily rhythm",
    icon: Moon,
    options: ["Early riser", "Night owl", "Flexible schedule"],
    disabled: true,
  },
  {
    name: "cleaningHabits",
    label: "Cleaning habits",
    icon: Sparkles,
    options: ["Clean as we go", "Use a shared cleaning schedule", "Decide together"],
    disabled: true,
  },
];

export function ProfileLivingPreferences({ editing, profile })
{
  return (
    <section
      className={`${panel} p-4 lg:p-7`}
    >
      <h2 className={sectionTitle}>
        Living preferences
      </h2>
      {editing ? (
        <div className="mt-3 grid gap-3 xl:grid-cols-2 [&_svg]:size-5 [&_svg]:text-primary">
          {preferences.map(({ name, label, icon, options, disabled }) => (
            <FormField
              key={name}
              name={name}
              element="select"
              label={label}
              icon={icon}
              defaultValue={profile[name] ?? ""}
              disabled={disabled}
              required={false}
            >
              <option value="">{disabled ? "Unavailable" : "No preference"}</option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
              {profile[name] && !options.includes(profile[name]) && <option>{profile[name]}</option>}
            </FormField>
          ))}
        </div>
      ) : (
        <dl className="mt-3">
          {preferences.map(({ name, label, icon: Icon, disabled }) => (
            <div
              className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-3.5 border-line py-2.5 not-first:border-t"
              key={name}
            >
              <dt className="flex items-center gap-2 lg:gap-4">
                <span className="grid size-9 lg:size-11 shrink-0 place-items-center rounded-xl bg-background-secondary text-foreground-secondary">
                  <Icon className="size-5 stroke-[1.8]" />
                </span>
                {label}
              </dt>
              <dd className="min-w-0">
                {profile[name] ? (
                  <span className="font-semibold">{profile[name]}</span>
                ) : (
                  <span className="text-foreground-secondary">{disabled ? "Unavailable" : "Not set"}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
