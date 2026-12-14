import { ChevronDown, CigaretteOff, MoonStar, PawPrint, Sparkles, UsersRound } from "lucide-react";

export const preferenceSections = [
  {
    id: "living-style",
    title: "Your living style",
    preferences: [
      { name: "cleanliness", label: "How tidy do you like your home?", icon: Sparkles, options: ["Very tidy", "Mostly tidy", "Relaxed about tidiness"] },
      { name: "sociability", label: "What’s your social style?", icon: UsersRound, options: ["I mostly keep to myself", "I enjoy a mix of both", "I like spending time together"] },
      { name: "atmosphere", label: "Your ideal home atmosphere?", icon: MoonStar, options: ["Quiet most of the time", "Quiet during the week", "A lively home is fine"] },
    ],
  },
  {
    id: "living-details",
    title: "A few more details",
    disabled: true,
    preferences: [
      { name: "smoking", label: "Smoking at home?", icon: CigaretteOff, options: ["Smoke-free home", "Outside only", "Smoking is fine"] },
      { name: "guests", label: "Having guests over?", icon: UsersRound, options: ["Rarely have guests", "Occasional guests with a heads-up", "Regular guests are fine"] },
      { name: "pets", label: "Living with pets?", icon: PawPrint, options: ["No pets", "Open to pets", "I have a pet"] },
    ],
  },
];

export const supportedPreferenceNames = preferenceSections
  .filter(({ disabled }) => !disabled)
  .flatMap(({ preferences }) => preferences.map(({ name }) => name));

export function SetupLivingPreferences()
{
  return preferenceSections.map(({ id, title, preferences, disabled }) => (
    <section key={id} className="grid gap-2 border-t border-line pt-4">
      <h2 className="mb-1 text-xl font-bold">{title}</h2>
      {disabled && <p className="text-sm text-foreground-secondary">These preferences cannot be saved yet.</p>}
      {preferences.map(({ name, label, icon: Icon, options }) => (
        <label key={name} className="grid min-w-0 gap-1.5 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] sm:items-center sm:gap-3">
          <span className="flex items-center gap-3 text-sm font-medium">
            <Icon className="size-5 shrink-0 text-primary" />
            {label}
          </span>
          <span className="relative min-w-0">
            <select
              name={name}
              defaultValue=""
              disabled={disabled}
              className="min-h-11 w-full appearance-none rounded-xl border border-line bg-background py-2 pr-9 pl-3 text-sm outline-none has-[option:checked[value='']]:text-foreground-secondary focus:border-primary focus:ring-2 focus:ring-line"
            >
              <option value="">Select</option>
              {options.map((option) => <option key={option}>{option}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-foreground-secondary" />
          </span>
        </label>
      ))}
    </section>
  ));
}
