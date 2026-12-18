const { z } = require('zod');

const ROLES = ['USER', 'ADMIN'];

const optionalText = (max) =>
  z.preprocess(
    (value) =>
      value === '' || value === null || value === undefined ? null : value,
    z.string().trim().max(max).nullable().optional(),
  );

const optionalInt = (min, max) =>
  z.preprocess(
    (value) => {
      if (value === null || value === undefined) return null;
      if (typeof value === 'string' && value.trim() === '') return null;
      return Number(value);
    },
    z.number().int().min(min).max(max).nullable().optional(),
  );

const optionalDate = z.preprocess(
  (value) =>
    value === '' || value === null || value === undefined
      ? null
      : new Date(value),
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

      age: optionalInt(16, 120),
      city: optionalText(100),
      profession: optionalText(100),
      bio: optionalText(1000),
      languages: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
      interests: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
      university: optionalText(150),
      hasPlace: z.boolean().optional(),
      budget: optionalInt(0, 1000000),
      minBudget: optionalInt(0, 1000000),
      moveInDate: optionalDate,
      preferences: preferencesSchema.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    })
    .refine(
      (data) =>
        data.minBudget == null ||
        data.budget == null ||
        data.minBudget <= data.budget,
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
