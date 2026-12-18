const prisma = require('../prisma');
const { publicListingIdSchema } = require('../validations/public.validation');

const publicListingSelect = {
  id: true,
  title: true,
  description: true,
  price: true,
  city: true,
  address: true,
  available: true,
  createdAt: true,
  updatedAt: true,
  owner: {
    select: {
      id: true,
      name: true,
      avatar: true,
    },
  },
};


async function getPublicListingById(req, res, next) {
  try {
    const parsedParams = publicListingIdSchema.safeParse({
      params: req.params,
    });

    if (!parsedParams.success)
      return res.status(400).json({ error: 'Invalid listing ID' });

    const listing = await prisma.listing.findUnique({
      where: { id: parsedParams.data.params.id },
      select: publicListingSelect,
    });

    if (!listing)
      return res.status(404).json({ error: 'Listing not found' });

    return res.status(200).json(listing);
  } catch (error){
    return next(error);
  }
}

module.exports = { getPublicListingById };
