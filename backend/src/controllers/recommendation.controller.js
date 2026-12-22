const aiClient = require('../recommendation/ai.client');
const { isUserOnline } = require('../sockets');

const MAX_CITY_LENGTH = 100;

function readCity(query) {
  const city = query.city;

  if (typeof city !== 'string') {
    return null;
  }

  const trimmedCity = city.trim();

  if (trimmedCity === '') {
    return null;
  }

  return trimmedCity;
}

async function getRecommendations(req, res, next) {
  const city = readCity(req.query);

  if (city !== null && city.length > MAX_CITY_LENGTH) {
    return res.status(400).json({ error: 'City must be at most 100 characters' });
  }

  try {
    const users = await aiClient.fetchRecommendations(req.user.userId, city);

    if (users === null) {
      return res.status(404).json({ error: 'User not found' });
    }

    for (let i = 0; i < users.length; i++) {
      users[i].online = isUserOnline(users[i].id);
    }

    return res.status(200).json(users);
  } catch (error) {
    if (error instanceof aiClient.IncompleteProfileError) {
      return res.status(409).json({
        error: 'Complete your city and living preferences to get recommendations',
        missing: error.missing,
      });
    }

    if (error instanceof aiClient.AiServiceUnavailableError) {
      return res.status(503).json({ error: 'Recommendations are temporarily unavailable' });
    }

    return next(error);
  }
}

module.exports = { getRecommendations };
