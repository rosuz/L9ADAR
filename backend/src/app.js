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
const listingRoutes = require('./routes/listing.routes');
const friendRoutes = require('./routes/friend.routes');
const messageRoutes = require('./routes/message.routes');

const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    if (req.path === '/metrics') {
      return next();
    }

    const startedAt = process.hrtime.bigint();

    res.on('finish', () => {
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

  // Health checks
  app.get('/api/health/live', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/api/health/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.status(200).json({ status: 'ready' });
    } catch (_error) {
      return res.status(503).json({ status: 'unavailable' });
    }
  });

  app.get('/metrics', async (_req, res, next) => {
    try {
      res.set('Content-Type', register.contentType);
      res.end(await register.metrics());
    } catch (error) {
      next(error);
    }
  });

  // Fallback SVG avatar if /media/default-avatar.png has not been uploaded yet
  app.get('/media/default-avatar.png', (req, res, next) => {
    res.sendFile('default-avatar.png', { root: config.mediaDir }, (err) => {
      if (!err) return;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
        <rect width="128" height="128" fill="#1e293b"/>
        <circle cx="64" cy="48" r="24" fill="#94a3b8"/>
        <path d="M24 118c0-22 18-36 40-36s40 14 40 36" fill="#94a3b8"/>
      </svg>`;
      res.type('image/svg+xml').status(200).send(svg);
    });
  });

  app.use('/media', express.static(config.mediaDir));

  // Feature routers (Auth, Enhanced Users & Listings CRUD, Friends, Messages)
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/listings', listingRoutes);
  app.use('/api/friends', friendRoutes);
  app.use('/api/messages', messageRoutes);

  //Feature routers (Public API)
  app.use('/api/public/v1', publicRoutes);

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  // Global error handler
  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
};

module.exports = createApp;
