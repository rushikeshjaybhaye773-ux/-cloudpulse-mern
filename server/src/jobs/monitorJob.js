const cron = require('node-cron');
const env = require('../config/env');
const { runScheduledChecks } = require('../services/monitoringService');

let scheduledTask = null;

/**
 * Starts the node-cron monitoring job.
 * TODO (Code0 Task 1): Ensure overlap prevention and graceful shutdown.
 */
const startMonitoringJob = () => {
  if (scheduledTask) {
    return scheduledTask;
  }

  scheduledTask = cron.schedule(env.monitorCronSchedule, async () => {
    try {
      await runScheduledChecks();
    } catch (error) {
      console.error('[MonitorJob] Error during scheduled check:', error.message);
    }
  });

  console.log(`Monitoring cron initialized (${env.monitorCronSchedule})`);
  return scheduledTask;
};

const stopMonitoringJob = () => {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
};

module.exports = { startMonitoringJob, stopMonitoringJob };
