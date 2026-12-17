const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');
const { startMonitoringJob, stopMonitoringJob } = require('./jobs/monitorJob');

const startServer = async () => {
  await connectDB();

  const server = app.listen(env.port, () => {
    console.log(`CloudPulse API server running on port ${env.port} (${env.nodeEnv})`);
  });

  startMonitoringJob();

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    stopMonitoringJob();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer();
