const client = require('@prometheus-io/client');

const register = new client.Registry();

register.setDefaultLabels({ service: 'l9adar-backend' });

client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests handled by the backend.',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds.',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

const loginAttemptsTotal = new client.Counter({
  name: 'login_attempts_total',
  help: 'Login attempts by result.',
  labelNames: ['result'],
  registers: [register],
});

const activeWebSockets = new client.Gauge({
  name: 'active_websockets',
  help: 'Current number of active Socket.IO connections.',
  registers: [register],
});

activeWebSockets.set(0);

module.exports = {
  register,
  httpRequestsTotal,
  httpRequestDurationSeconds,
  loginAttemptsTotal,
  activeWebSockets,
};
