const { z } = require('zod');

const signupSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format').trim().toLowerCase(),
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format').trim().toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
});

module.exports = { signupSchema, loginSchema };
