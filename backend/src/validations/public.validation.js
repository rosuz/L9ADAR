const { z } = require('zod');

const publicListingIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid listing ID'),
  }),
});

const publicCreateListingSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().max(2000).optional(),
    price: z.coerce.number().positive(),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(3).max(200),
    available: z.boolean().optional(),
    ownerId: z.string().uuid('Invalid owner ID'),
  }),
});

const publicUpdateListingSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().max(2000).optional(),
    price: z.coerce.number().positive(),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(3).max(200),
    available: z.boolean().optional(),
  }),
});

module.exports = {
  publicListingIdSchema,
  publicCreateListingSchema,
  publicUpdateListingSchema,
};
