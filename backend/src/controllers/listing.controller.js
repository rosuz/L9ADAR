const prisma = require('../prisma');
const {
  listingIdSchema,
  createListingSchema,
  updateListingSchema,
} = require('../validations/listing.validation');

const ownerSelect = {
  id: true,
  name: true,
  avatar: true,
};

const getListings = async (req, res, next) => {
  try {
    const { city, minPrice, maxPrice } = req.query;
    const where = {};

    if (city && typeof city === 'string') {
      where.city = { contains: city.trim(), mode: 'insensitive' };
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined && !Number.isNaN(Number(minPrice))) {
        where.price.gte = Number(minPrice);
      }
      if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) {
        where.price.lte = Number(maxPrice);
      }
    }

    const listings = await prisma.listing.findMany({
      where,
      include: { owner: { select: ownerSelect } },
      orderBy: { createdAt: 'desc' },
    });

    return res.status(200).json(listings);
  } catch (error) {
    return next(error);
  }
};

const getMyListings = async (req, res, next) => {
  try {
    const listings = await prisma.listing.findMany({
      where: { ownerId: req.user.userId },
      include: { owner: { select: ownerSelect } },
      orderBy: { createdAt: 'desc' },
    });

    return res.status(200).json(listings);
  } catch (error) {
    return next(error);
  }
};

const getListingById = async (req, res, next) => {
  try {
    const parsed = listingIdSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid listing ID' });
    }

    const listing = await prisma.listing.findUnique({
      where: { id: parsed.data.params.id },
      include: { owner: { select: ownerSelect } },
    });

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    return res.status(200).json(listing);
  } catch (error) {
    return next(error);
  }
};

const createListing = async (req, res, next) => {
  try {
    const parsed = createListingSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const listing = await prisma.listing.create({
      data: {
        ...parsed.data.body,
        ownerId: req.user.userId,
      },
      include: { owner: { select: ownerSelect } },
    });

    return res.status(201).json(listing);
  } catch (error) {
    return next(error);
  }
};

const updateListing = async (req, res, next) => {
  try {
    const parsedParams = listingIdSchema.safeParse({ params: req.params });
    if (!parsedParams.success) {
      return res.status(400).json({ error: 'Invalid listing ID' });
    }

    const parsedBody = updateListingSchema.safeParse({ body: req.body });
    if (!parsedBody.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsedBody.error.issues });
    }

    const existing = await prisma.listing.findUnique({
      where: { id: parsedParams.data.params.id },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    const isPrivileged = req.user.role === 'ADMIN';
    if (existing.ownerId !== req.user.userId && !isPrivileged) {
      return res.status(403).json({ error: 'You do not have permission to edit this listing' });
    }

    const updated = await prisma.listing.update({
      where: { id: existing.id },
      data: parsedBody.data.body,
      include: { owner: { select: ownerSelect } },
    });

    return res.status(200).json(updated);
  } catch (error) {
    return next(error);
  }
};

const deleteListing = async (req, res, next) => {
  try {
    const parsed = listingIdSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid listing ID' });
    }

    const existing = await prisma.listing.findUnique({
      where: { id: parsed.data.params.id },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    const isPrivileged = req.user.role === 'ADMIN';
    if (existing.ownerId !== req.user.userId && !isPrivileged) {
      return res.status(403).json({ error: 'You do not have permission to delete this listing' });
    }

    await prisma.listing.delete({ where: { id: existing.id } });
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getListings,
  getMyListings,
  getListingById,
  createListing,
  updateListing,
  deleteListing,
};