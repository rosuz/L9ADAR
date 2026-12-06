export const demoRoommates = [
  {
    id: 'amine', name: 'Amine', city: 'Rabat', gender: 'Male',
    summary: 'Early riser · Enjoys cooking', rhythm: 'Early riser', quiet: 'Quiet during the week',
    languages: ['Darija', 'French'], housing: { neighborhood: 'Agdal', rent: 2000 },
  },
  {
    id: 'lina', name: 'Lina', city: 'Casablanca', gender: 'Female',
    summary: 'Night owl · Quiet on weekdays', rhythm: 'Night owl', quiet: 'Quiet during the week',
    languages: ['Darija', 'English'],
  },
  {
    id: 'salma', name: 'Salma', city: 'Rabat', gender: 'Female',
    summary: 'Tidy · Likes a calm home', rhythm: 'Flexible schedule', quiet: 'Quiet most of the time',
    languages: ['Darija', 'French', 'Arabic'],
  },
  {
    id: 'youssef', name: 'Youssef', city: 'Marrakech', gender: 'Male',
    summary: 'Works from home', rhythm: 'Flexible schedule', quiet: 'A lively home is fine',
    languages: ['Darija', 'Amazigh', 'English'], housing: { neighborhood: 'Guéliz', rent: 1800 },
  },
  {
    id: 'iman', name: 'Iman', city: 'Casablanca', gender: 'Female',
    summary: 'Loves cooking · Early riser', rhythm: 'Early riser', quiet: 'A lively home is fine',
    languages: ['Darija', 'French', 'Spanish'],
  },
  {
    id: 'nabil', name: 'Nabil', city: 'Rabat', gender: 'Male',
    summary: 'Quiet evenings', rhythm: 'Night owl', quiet: 'Quiet most of the time',
    languages: ['Darija', 'Arabic', 'English'],
  },
];

export function describeHousing({ neighborhood, rent }) {
  return `${neighborhood} · ${rent.toLocaleString('en')} MAD per person/month`;
}
