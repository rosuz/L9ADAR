import { Moon, Sparkles, UsersRound, Volume2 } from "lucide-react";
import { FormField } from "../../components/FormField.jsx";
import { livingQuestions } from "../../onboarding.js";
import { panel, sectionTitle } from "./profileClasses.js";

const preferenceIcons = {
  rhythm: Moon,
  quiet: Volume2,
  cleaning: Sparkles,
  guests: UsersRound,
};

export function ProfileLivingPreferences({ editing, profile, update }) {
  return (
    <section
      className={`${panel} p-[clamp(.9rem,2.5vw,1.75rem)]`}
      aria-labelledby="preferences-title"
    >
      <h2 id="preferences-title" className={sectionTitle}>
        Living preferences
      </h2>
      <dl className="mt-[.7rem]">
        {livingQuestions.map(({ name: key, label, options }) => {
          const Icon = preferenceIcons[key];
          return (
            <div
              className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-[.85rem] border-[#d4e4da] py-[.65rem] not-first:border-t max-[441px]:has-[select]:grid-cols-1 max-[441px]:has-[select]:gap-[.45rem]"
              key={key}
            >
              <dt className="flex items-center gap-[clamp(.55rem,1.5vw,1rem)]">
                <span className="grid size-[clamp(2.15rem,5vw,2.85rem)] shrink-0 place-items-center rounded-[.65rem] bg-[#e7f4eb] text-[#164737]">
                  <Icon
                    className="size-[1.3rem] stroke-[1.8]"
                    aria-hidden="true"
                  />
                </span>
                {label}
              </dt>
              <dd className="min-w-0">
                {editing ? (
                  <FormField
                    name={key}
                    as="select"
                    label={label}
                    value={profile[key] ?? ""}
                    onChange={(event) => update(key, event.target.value)}
                    required={false}
                    compact
                  >
                    <option value="">No preference</option>
                    {options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </FormField>
                ) : (
                  <span
                    className={
                      profile[key] ? "font-semibold" : "text-[#5c6861]"
                    }
                  >
                    {profile[key] || "Not set"}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
