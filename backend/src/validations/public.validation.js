const { z } = require('zod');

const publicListingIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid listing ID'),
  }),
});

module.exports = { publicListingIdSchema };
