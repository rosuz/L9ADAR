const http = require('http');
const createApp = require('./app');
const config = require('./config');
const { initSocket } = require('./sockets');

const app = createApp();
const server = http.createServer(app);
const io = initSocket(server);

// 0.0.0.0 = accept connections from other containers, not only from this one.
server.listen(config.port, '0.0.0.0', function () {
  console.log(`Server listening on port ${config.port}`);
});

function shutdown() {
  io.close(function () {
    server.close(function () {
      process.exit(0);
    });
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
