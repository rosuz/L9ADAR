import { ChevronDown, CigaretteOff, MoonStar, PawPrint, Sparkles, UsersRound } from "lucide-react";

const preferenceSections = [
  {
    id: "living-style",
    title: "Your living style",
    preferences: [
      { name: "cleaning", label: "How tidy do you like your home?", icon: Sparkles, options: ["Very tidy", "Mostly tidy", "Relaxed about tidiness"] },
      { name: "social", label: "What’s your social style?", icon: UsersRound, options: ["I mostly keep to myself", "I enjoy a mix of both", "I like spending time together"] },
      { name: "quiet", label: "Your ideal home atmosphere?", icon: MoonStar, options: ["Quiet most of the time", "Quiet during the week", "A lively home is fine"] },
    ],
  },
  {
    id: "living-details",
    title: "A few more details",
    preferences: [
      { name: "smoking", label: "Smoking at home?", icon: CigaretteOff, options: ["Smoke-free home", "Outside only", "Smoking is fine"] },
      { name: "guests", label: "Having guests over?", icon: UsersRound, options: ["Rarely have guests", "Occasional guests with a heads-up", "Regular guests are fine"] },
      { name: "pets", label: "Living with pets?", icon: PawPrint, options: ["No pets", "Open to pets", "I have a pet"] },
    ],
  },
];

export function SetupLivingPreferences()
{
  return preferenceSections.map(({ id, title, preferences }) => (
    <section key={id} aria-labelledby={id} className="grid gap-2 border-t border-line pt-4">
      <h2 id={id} className="mb-1 text-xl font-bold">{title}</h2>
      {preferences.map(({ name, label, icon: Icon, options }) => (
        <label key={name} className="grid min-w-0 gap-1.5 min-[561px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] min-[561px]:items-center min-[561px]:gap-3">
          <span className="flex items-center gap-3 text-sm font-medium">
            <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
            {label}
          </span>
          <span className="relative min-w-0">
            <select
              name={name}
              defaultValue=""
              className="min-h-11 w-full appearance-none rounded-[.7rem] border border-line bg-background py-2 pr-9 pl-3 text-sm outline-none has-[option:checked[value='']]:text-foreground-secondary focus:border-primary focus:ring-2 focus:ring-line"
            >
              <option value="">Select</option>
              {options.map((option) => <option key={option}>{option}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-foreground-secondary" aria-hidden="true" />
          </span>
        </label>
      ))}
    </section>
  ));
}
