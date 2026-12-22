const { z } = require('zod');

const friendParamSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID format'),
  }),
});

module.exports = { friendParamSchema };
