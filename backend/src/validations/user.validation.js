const { z } = require('zod');

const ROLES = ['USER', 'ADMIN'];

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
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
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