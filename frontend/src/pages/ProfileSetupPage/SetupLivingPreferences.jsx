import { preferenceSections } from "../../profilePreferences.js";

export function SetupLivingPreferences()
{
  return preferenceSections.map(({ id, title, preferences, disabled }) => (
    <section
      key={id}
      className="grid gap-2 border-t border-line pt-4"
    >
      <h2 className="mb-1 text-xl font-bold">
        {title}
      </h2>
      {preferences.map(({ name, label, Icon, options }) => (
        <label
          key={name}
          className="grid min-w-0 gap-2 sm:grid-cols-2 sm:items-center"
        >
          <span className="flex items-center gap-3 text-sm font-medium">
            <Icon className="size-5 shrink-0 text-primary" />
            {label}
          </span>
          <select
            name={name}
            defaultValue=""
            required
            disabled={disabled}
            className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary"
          >
            <option
              value=""
              disabled
              hidden>Select
            </option>
            {options.map((option) => (
              <option key={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      ))}
    </section>
  ));
}
