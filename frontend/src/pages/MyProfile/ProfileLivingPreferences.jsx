import { Moon, Sparkles, UsersRound, Volume2 } from "lucide-react";
import { FormField } from "../../components/FormField/FormField.jsx";
import { panel, sectionTitle } from "./profileClasses.js";

const preferences = [
  {
    name: "rhythm",
    label: "Daily rhythm",
    icon: Moon,
    options: ["Early riser", "Night owl", "Flexible schedule"],
  },
  {
    name: "quiet",
    label: "Quiet at home",
    icon: Volume2,
    options: ["Quiet most of the time", "Quiet during the week", "A lively home is fine"],
  },
  {
    name: "cleaning",
    label: "Cleaning habits",
    icon: Sparkles,
    options: ["Clean as we go", "Use a shared cleaning schedule", "Decide together"],
  },
  {
    name: "guests",
    label: "Guests",
    icon: UsersRound,
    options: ["Rarely have guests", "Occasional guests with a heads-up", "Regular guests are fine"],
  },
];

export function ProfileLivingPreferences({ editing, profile, updateField })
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
          {preferences.map(({ name, label, icon, options }) => (
            <FormField
              key={name}
              name={name}
              element="select"
              label={label}
              icon={icon}
              value={profile[name] ?? ""}
              onChange={updateField}
              required={false}
            >
              <option value="">No preference</option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </FormField>
          ))}
        </div>
      ) : (
        <dl className="mt-3">
          {preferences.map(({ name, label, icon: Icon }) => (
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
                  <span className="text-foreground-secondary">Not set</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
