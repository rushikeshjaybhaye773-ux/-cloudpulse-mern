const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET;

if (nodeEnv === 'production' && (!jwtSecret || jwtSecret === 'dev_secret_change_in_production')) {
  throw new Error('JWT_SECRET must be explicitly configured in production');
}

const env = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cloudpulse',
  jwtSecret: jwtSecret || 'dev_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  monitorCronSchedule: process.env.MONITOR_CRON_SCHEDULE || '* * * * *',
  monitorRequestTimeoutMs: parseInt(process.env.MONITOR_REQUEST_TIMEOUT_MS, 10) || 5000,
  monitorMaxResponseBytes: parseInt(process.env.MONITOR_MAX_RESPONSE_BYTES, 10) || 1048576,
  monitorDegradedThresholdMs: parseInt(process.env.MONITOR_DEGRADED_THRESHOLD_MS, 10) || 1500,
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX, 10) || 200,
};

module.exports = env;
