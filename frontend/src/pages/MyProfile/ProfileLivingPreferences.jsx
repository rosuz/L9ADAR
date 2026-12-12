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
      className={`${panel} p-[clamp(.9rem,2.5vw,1.75rem)]`}
      aria-labelledby="preferences-title"
    >
      <h2 id="preferences-title" className={sectionTitle}>
        Living preferences
      </h2>
      <dl className="mt-[.7rem]">
        {preferences.map(({ name, label, icon: Icon, options }) =>
        {
          let preference;
          if (editing)
          {
            preference = (
              <FormField
                name={name}
                element="select"
                label={label}
                value={profile[name] ?? ""}
                onChange={updateField}
                required={false}
                compact
              >
                <option value="">No preference</option>
                {options.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </FormField>
            );
          }
          else if (profile[name])
            preference = <span className="font-semibold">{profile[name]}</span>;
          else
            preference = <span className="text-foreground-secondary">Not set</span>;

          return (
            <div
              className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-[.85rem] border-line py-[.65rem] not-first:border-t max-[441px]:has-[select]:grid-cols-1 max-[441px]:has-[select]:gap-[.45rem]"
              key={name}
            >
              <dt className="flex items-center gap-[clamp(.55rem,1.5vw,1rem)]">
                <span className="grid size-[clamp(2.15rem,5vw,2.85rem)] shrink-0 place-items-center rounded-[.65rem] bg-background-secondary text-foreground-secondary">
                  <Icon
                    className="size-[1.3rem] stroke-[1.8]"
                    aria-hidden="true"
                  />
                </span>
                {label}
              </dt>
              <dd className="min-w-0">{preference}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
