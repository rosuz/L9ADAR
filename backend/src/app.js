const express = require('express');
const cors = require('cors');
const multer = require('multer');
const config = require('./config');
const prisma = require('./prisma');

const {
  register,
  httpRequestsTotal,
  httpRequestDurationSeconds,
} = require('./metrics');

const publicRoutes = require('./routes/public.routes');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const friendRoutes = require('./routes/friend.routes');
const messageRoutes = require('./routes/message.routes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(function (req, res, next) {
    if (req.path === '/metrics') {
      return next();
    }

    const startedAt = process.hrtime.bigint();

    res.on('finish', function () {
      let route = 'unmatched';

      if (req.route && req.route.path)
      {
        route = req.route.path;
      }
      const labels = {
        method: req.method,
        route,
        status: String(res.statusCode),
      };

      httpRequestsTotal.inc(labels);
      httpRequestDurationSeconds.observe(
        labels,
        Number(process.hrtime.bigint() - startedAt) / 1e9,
      );
    });

    return next();
  });

  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health/live', function (_req, res) {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/api/health/ready', async function (_req, res) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.status(200).json({ status: 'ready' });
    } catch (_error) {
      return res.status(503).json({ status: 'unavailable' });
    }
  });

  app.get('/metrics', async function (_req, res, next) {
    try {
      res.set('Content-Type', register.contentType);
      res.end(await register.metrics());
    } catch (error) {
      next(error);
    }
  });

  app.use('/media', express.static(config.mediaDir));

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/friends', friendRoutes);
  app.use('/api/messages', messageRoutes);

  app.use('/api/public/v1', publicRoutes);

  app.use(function (_req, res) {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use(function (err, _req, res, _next) {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = createApp;
