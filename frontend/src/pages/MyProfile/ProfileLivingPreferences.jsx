import { FormField } from "../../components/FormField/FormField.jsx";
import { preferenceSections } from "../../profilePreferences.js";
import { panel, sectionTitle } from "./profileClasses.js";

const preferences = [];

for (let i = 0; i < preferenceSections.length; i++)
{
  const section = preferenceSections[i];
  for (let j = 0; j < section.preferences.length; j++)
  {
    preferences.push({ ...section.preferences[j], disabled: section.disabled });
  }
}


export function ProfileLivingPreferences({ editing, profile })
{
  let preferencesContent;
  if (editing)
  {
    preferencesContent = (
      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        {preferences.map(({ name, label, Icon, options, disabled }) =>
        {
          let defaultValue = profile[name];
          if (defaultValue === null || defaultValue === undefined)
          {
            defaultValue = "";
          }
          let emptyOptionLabel = "Select";
          if (disabled)
          {
            emptyOptionLabel = "Unavailable";
          }

          return (
            <FormField
              key={name}
              name={name}
              Element="select"
              label={label}
              Icon={Icon}
              defaultValue={defaultValue}
              disabled={disabled}
              required={!disabled}
            >
              <option
                value=""
                disabled
                hidden>{emptyOptionLabel}
              </option>
              {options.map((option) => (
                <option key={option}>{option}
                </option>
              ))}
              {profile[name] && !options.includes(profile[name]) &&
                <option>
                  {profile[name]}
                </option>
              }
            </FormField>
          );
        })}
      </div>
    );
  }
  else
  {
    preferencesContent = (
      <dl className="mt-3 divide-y divide-line">
        {preferences.map(({ name, label, Icon, disabled }) =>
        {
          let preferenceValue;
          if (profile[name])
          {
            preferenceValue = (
              <span className="font-semibold">{profile[name]}
              </span>
            );
          }
          else
          {
            let emptyLabel = "Not set";
            if (disabled)
            {
              emptyLabel = "Unavailable";
            }
            preferenceValue = (
              <span className="text-foreground-secondary">{emptyLabel}
              </span>
            );
          }

          return (
            <div
              className="grid grid-cols-2 items-center gap-3.5 py-2.5"
              key={name}
            >
              <dt className="flex items-center gap-2 lg:gap-4">
                <span className="grid size-9 lg:size-11 shrink-0 place-items-center rounded-xl bg-background-secondary text-foreground-secondary">
                  <Icon className="size-5" />
                </span>
                {label}
              </dt>
              <dd className="min-w-0">{preferenceValue}
              </dd>
            </div>
          );
        })}
      </dl>
    );
  }

  return (
    <section className={`${panel} p-4 lg:p-7`}>
      <h2 className={sectionTitle}>
        Living preferences
      </h2>
      {preferencesContent}
    </section>
  );
}
