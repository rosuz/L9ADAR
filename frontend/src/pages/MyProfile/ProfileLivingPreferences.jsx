import { FormField } from "../../components/FormField/FormField.jsx";
import { preferenceSections } from "../../profilePreferences.js";
import { paddedPanel, sectionTitle } from "./profileClasses.js";

function getPreferences()
{
  const preferences = [];

  for (let i = 0; i < preferenceSections.length; i++)
  {
    const section = preferenceSections[i];

    for (let j = 0; j < section.preferences.length; j++)
    {
      preferences.push(section.preferences[j]);
    }
  }

  return preferences;
}

const preferences = getPreferences();

export function ProfileLivingPreferences({ editing, profile })
{
  function renderPreferenceField({ name, label, Icon, options })
  {
    let defaultValue = profile[name];
    if (defaultValue === null || defaultValue === undefined)
    {
      defaultValue = "";
    }
    return (
      <FormField
        key={name}
        name={name}
        Element="select"
        label={label}
        Icon={Icon}
        defaultValue={defaultValue}
      >
        <option
          value=""
          disabled
          hidden>Select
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
  }

  function renderPreference({ name, label, Icon })
  {
    let preferenceValue;
    if (profile[name])
    {
      preferenceValue = (
        <p className="min-w-0 font-semibold">
          {profile[name]}
        </p>
      );
    }
    else
    {
      preferenceValue = (
        <p className="min-w-0 text-foreground-secondary">
          Not set
        </p>
      );
    }

    return (
      <div
        className="grid grid-cols-2 items-center gap-3.5 py-2.5"
        key={name}
      >
        <p className="flex items-center gap-2 lg:gap-4">
          <span className="grid size-9 lg:size-11 shrink-0 place-items-center rounded-xl bg-background-secondary text-foreground-secondary">
            <Icon className="size-5" />
          </span>
          {label}
        </p>
        {preferenceValue}
      </div>
    );
  }

  let preferencesContent;
  if (editing)
  {
    preferencesContent = (
      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        {preferences.map(renderPreferenceField)}
      </div>
    );
  }
  else
  {
    preferencesContent = (
      <div className="mt-3 divide-y divide-line">
        {preferences.map(renderPreference)}
      </div>
    );
  }

  return (
    <section className={paddedPanel}>
      <h2 className={sectionTitle}>
        Living preferences
      </h2>
      {preferencesContent}
    </section>
  );
}
