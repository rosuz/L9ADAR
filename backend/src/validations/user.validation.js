const { z } = require('zod');

const ROLES = ['USER', 'ADMIN'];
const CITY_OPTIONS = [
  'Agadir',
  'Casablanca',
  'El Jadida',
  'Fes',
  'Kenitra',
  'Marrakech',
  'Meknes',
  'Oujda',
  'Rabat',
  'Salé',
  'Tangier',
  'Tetouan',
];
const OCCUPATION_OPTIONS = [
  'Student',
  'Employed',
  'Self-employed',
  'Other',
];
const GENDER_OPTIONS = ['Male', 'Female'];
const ROOM_TYPE_OPTIONS = ['Private room', 'Shared room'];

function optionalText(max) {
  return z.preprocess(
    function (value) {
      if (value === '' || value === null || value === undefined) return null;
      return value;
    },
    z.string().trim().max(max).nullable().optional(),
  );
}

function optionalInt(min, max) {
  return z.preprocess(
    function (value) {
      if (value === null || value === undefined) return null;
      if (typeof value === 'string' && value.trim() === '') return null;
      return Number(value);
    },
    z.number().int().min(min).max(max).nullable().optional(),
  );
}

function optionalPositiveInt(min) {
  return z.preprocess(
    function (value) {
      if (value === null || value === undefined) return null;
      if (typeof value === 'string' && value.trim() === '') return null;
      return Number(value);
    },
    z.number().int().min(min).nullable().optional(),
  );
}

function optionalEnum(values) {
  return z.preprocess(
    function (value) {
      if (value === '' || value === null || value === undefined) return null;
      if (typeof value === 'string') return value.trim();
      return value;
    },
    z.enum(values).nullable().optional(),
  );
}

const optionalDate = z.preprocess(
  function (value) {
    if (value === '' || value === null || value === undefined) return null;
    return new Date(value);
  },
  z.date().nullable().optional(),
);

const preferencesSchema = z.object({
  cleanliness: z.enum([
    'Very tidy',
    'Mostly tidy',
    'Relaxed about tidiness',
  ]),
  sociability: z.enum([
    'I mostly keep to myself',
    'I enjoy a mix of both',
    'I like spending time together',
  ]),
  atmosphere: z.enum([
    'Quiet most of the time',
    'Quiet during the week',
    'A lively home is fine',
  ]),
  smoking: z.enum([
    'Smoke-free home',
    'Outside only',
    'Smoking is fine',
  ]),
  guests: z.enum([
    'Rarely have guests',
    'Occasional guests with a heads-up',
    'Regular guests are fine',
  ]),
  pets: z.enum([
    'No pets',
    'Open to pets',
    'I have a pet',
  ]),
});

const idSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID format'),
  }),
});

const createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format').trim().toLowerCase(),
    name: z.string().trim().min(2).max(50),
    password: z.string().min(8).max(128),
    role: z.enum(ROLES).optional(),
  }),
});

const updateUserSchema = z.object({
  body: z
    .object({
      email: z.string().email('Invalid email format').trim().toLowerCase().optional(),
      name: z.string().trim().min(2).max(50).optional(),
      password: z.string().min(8).max(128).optional(),

      gender: optionalEnum(GENDER_OPTIONS),
      age: optionalInt(16, 120),
      city: optionalEnum(CITY_OPTIONS),
      neighborhood: optionalText(100),
      currentResidents: optionalPositiveInt(1),
      availableSpots: optionalPositiveInt(1),
      profession: optionalEnum(OCCUPATION_OPTIONS),
      bio: optionalText(1000),
      languages: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
      interests: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
      university: optionalText(150),
      hasPlace: z.boolean().optional(),
      roomType: optionalEnum(ROOM_TYPE_OPTIONS),
      housingDescription: optionalText(2000),
      rent: optionalInt(0, 1000000),
      availableFrom: optionalDate,
      budget: optionalInt(0, 1000000),
      minBudget: optionalInt(0, 1000000),
      moveInDate: optionalDate,
      preferences: preferencesSchema.optional(),
    })
    .refine(function (data) { return Object.keys(data).length > 0; }, {
      message: 'At least one field must be provided for update',
    })
    .refine(
      function (data) {
        return data.minBudget == null ||
        data.budget == null ||
        data.minBudget <= data.budget;
      },
      {
        message: 'minBudget cannot be greater than budget',
        path: ['minBudget'],
      },
    ),
});

const updateRoleSchema = z.object({
  body: z.object({
    role: z.enum(ROLES),
  }),
});

module.exports = {
  idSchema,
  createUserSchema,
  updateUserSchema,
  updateRoleSchema,
};
