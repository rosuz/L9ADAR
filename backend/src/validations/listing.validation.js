const { z } = require('zod');

const listingIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid listing ID format'),
  }),
});

const createListingSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    description: z.string().trim().max(2000).optional(),
    price: z.coerce.number().positive('Price must be positive'),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(3).max(200),
    available: z.boolean().optional(),
  }),
});

const updateListingSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().max(2000).optional(),
      price: z.coerce.number().positive().optional(),
      city: z.string().trim().min(2).max(80).optional(),
      address: z.string().trim().min(3).max(200).optional(),
      available: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

module.exports = {
  listingIdSchema,
  createListingSchema,
  updateListingSchema,
};