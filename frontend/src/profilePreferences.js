import { CigaretteOff, MoonStar, PawPrint, Sparkles, UsersRound } from "lucide-react";

export const cities = [
  "Agadir",
  "Casablanca",
  "El Jadida",
  "Fes",
  "Kenitra",
  "Marrakech",
  "Meknes",
  "Oujda",
  "Rabat",
  "Salé",
  "Tangier",
  "Tetouan",
];

export const preferenceSections = [
  {
    id: "living-style",
    title: "Your living style",
    preferences: [
      {
        name: "cleanliness",
        label: "How tidy do you like your home?",
        Icon: Sparkles,
        options: ["Very tidy", "Mostly tidy", "Relaxed about tidiness"],
      },

      {
        name: "sociability",
        label: "What’s your social style?",
        Icon: UsersRound,
        options: ["I mostly keep to myself", "I enjoy a mix of both", "I like spending time together"],
      },

      {
        name: "atmosphere",
        label: "Your ideal home atmosphere?",
        Icon: MoonStar,
        options: ["Quiet most of the time", "Quiet during the week", "A lively home is fine"],
      },
    ],
  },
  {
    id: "living-details",
    title: "A few more details",
    // disabled: true,
    preferences: [
      {
        name: "smoking",
        label: "Smoking at home?",
        Icon: CigaretteOff,
        options: ["Smoke-free home", "Outside only", "Smoking is fine"],
      },

      {
        name: "guests",
        label: "Having guests over?",
        Icon: UsersRound,
        options: ["Rarely have guests", "Occasional guests with a heads-up", "Regular guests are fine"],
      },

      {
        name: "pets",
        label: "Living with pets?",
        Icon: PawPrint,
        options: ["No pets", "Open to pets", "I have a pet"],
      },
    ],
  },
];

export const supportedPreferenceNames = [];

for (let i = 0; i < preferenceSections.length; i++)
{
  const section = preferenceSections[i];
  if (section.disabled)
  {
    continue;
  }

  for (let j = 0; j < section.preferences.length; j++)
  {
    supportedPreferenceNames.push(section.preferences[j].name);
  }
}
