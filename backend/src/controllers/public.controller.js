const prisma = require('../prisma');
const {
  publicListingIdSchema,
  publicCreateListingSchema,
  publicUpdateListingSchema,
  publicListingsQuerySchema,
} = require('../validations/public.validation');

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

async function createPublicListing(req, res, next) {
  try {
    const parsedBody = publicCreateListingSchema.safeParse({
      body: req.body,
    });

    if (!parsedBody.success) {
      return res.status(400).json({
        error: 'validation failed',
        details: parsedBody.error.issues,
      })
    }

    const body = parsedBody.data.body;

    const owner = await prisma.user.findUnique({
      where: { id: body.ownerId },
      select: { id: true },
    });
    
    if (!owner)
      return res.status(404).json({ error: 'Owner not found' });

    const listing = await prisma.listing.create({
      data: {
        title: body.title,
        description: body.description ?? null,
        price: body.price,
        city: body.city,
        address: body.address,
        available: body.available ?? true,
        ownerId: body.ownerId,
      },
      select: publicListingSelect,
    });

    return res.status(201).json(listing);
  } catch (error) {
    return next(error);
  }
}


async function updatePublicListing(req, res, next) {
  try {
    const parsedParams = publicListingIdSchema.safeParse({
      params: req.params,
    });

    if (!parsedParams.success)
      return res.status(400).json({ error: 'Invalid listing ID' });
    
    const parsedBody = publicUpdateListingSchema.safeParse({
      body: req.body,
    });
    
    if (!parsedBody.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsedBody.error.issues,
      });
    }

    const listing = await prisma.listing.findUnique({
      where: {id: parsedParams.data.params.id },
      select: {id: true},
    });

    if (!listing)
      return res.status(404).json({ error: 'Listing not found'});

    const body = parsedBody.data.body;

    const updated = await prisma.listing.update({
      where: { id: listing.id },
      data: {
        title: body.title,
        description: body.description ?? null,
        price: body.price,
        city: body.city,
        address: body.address,
        available: body.available ?? true,
      },
      select: publicListingSelect,
    });

    return res.status(200).json(updated);
  } catch (error) {
    return next(error);
  }
}

async function deletePublicListing(req, res, next) {
  try {
    const parsedParams = publicListingIdSchema.safeParse({
      params: req.params,
    });
    
    if (!parsedParams.success) {
      return res.status(400).json({ error: 'validation failed' });
    }

    const listing = await prisma.listing.findUnique({
      where: { id: parsedParams.data.params.id },
      select: { id: true },
    });

    if (!listing)
      return res.status(404).json({ error: 'Listing is missing' });

    await prisma.listing.delete({
      where: { id: listing.id },
    });

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

async function listPublicListings(req, res, next) {
  try {
    const parsedQuery = publicListingsQuerySchema.safeParse({
      query: req.query,
    });

    if (!parsedQuery.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsedQuery.error.issues,
      });
    }

    const { limit, offset } = parsedQuery.data.query;

    const data = await prisma.listing.findMany({
      select: publicListingSelect,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    const total = await prisma.listing.count();

    return res.status(200).json({
      data,
      pagination: {
        limit,
        offset,
        total,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPublicListingById,
  createPublicListing,
  updatePublicListing,
  deletePublicListing,
  listPublicListings,
};
