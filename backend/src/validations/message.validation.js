const { z } = require('zod');

const sendMessageSchema = z.object({
  body: z.object({
    receiverId: z.string().uuid('Invalid receiver ID format'),
    content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
    listingId: z.string().uuid().optional().nullable(),
  }),
});

const getMessagesSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID format'),
  }),
});

module.exports = {
  sendMessageSchema,
  getMessagesSchema,
};