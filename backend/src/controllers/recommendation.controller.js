const aiClient = require('../recommendation/ai.client');
const { isUserOnline } = require('../sockets');

const getRecommendations = async (req, res, next) => {
  try {
    const users = await aiClient.fetchRecommendations(req.user.userId);

    if (users === null) {
      return res.status(404).json({ error: 'User not found' });
    }

    for (const user of users) {
      user.online = isUserOnline(user.id);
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
};

module.exports = { getRecommendations };
