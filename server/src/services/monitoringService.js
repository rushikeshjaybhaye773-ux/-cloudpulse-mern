const axios = require('axios');
const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const env = require('../config/env');
const { validateServiceUrlWithDns } = require('../utils/urlValidator');
const { handleServiceFailure, handleServiceRecovery } = require('./incidentService');

let isRunning = false;
const MAX_REDIRECTS = 3;

const performSafeGet = async (initialUrl) => {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validation = await validateServiceUrlWithDns(currentUrl);
    if (!validation.valid) {
      const err = new Error(`Blocked URL (${validation.message})`);
      err.isSsrfBlocked = true;
      throw err;
    }

    const response = await axios.get(validation.url, {
      timeout: env.monitorRequestTimeoutMs,
      maxContentLength: env.monitorMaxResponseBytes,
      maxBodyLength: env.monitorMaxResponseBytes,
      maxRedirects: 0,
      validateStatus: () => true,
    });

    if (response.status >= 300 && response.status < 400 && response.headers.location) {
      const nextUrl = new URL(response.headers.location, validation.url).toString();
      currentUrl = nextUrl;
      continue;
    }

    return response;
  }

  throw new Error('Too many redirects');
};

const checkService = async (service) => {
  const start = Date.now();
  let status = 'DOWN';
  let statusCode = null;
  let errorMessage = null;

  try {
    const response = await performSafeGet(service.url);
    statusCode = response.status;
    const responseTime = Date.now() - start;

    if (response.status >= 200 && response.status < 400) {
      status = responseTime > env.monitorDegradedThresholdMs ? 'DEGRADED' : 'UP';
    } else {
      status = 'DOWN';
      errorMessage = `HTTP ${response.status}`;
    }

    const checkedAt = new Date();
    const healthCheck = await HealthCheck.create({
      serviceId: service._id,
      status,
      statusCode,
      responseTime,
      errorMessage,
      checkedAt,
    });

    await Service.findByIdAndUpdate(service._id, {
      status,
      lastCheckedAt: checkedAt,
      lastResponseTime: responseTime,
    });

    if (status === 'DOWN') {
      await handleServiceFailure(service, healthCheck);
    } else {
      await handleServiceRecovery(service);
    }

    return healthCheck;
  } catch (err) {
    const responseTime = Date.now() - start;
    errorMessage = err.message || 'Request failed';

    const checkedAt = new Date();
    const healthCheck = await HealthCheck.create({
      serviceId: service._id,
      status: 'DOWN',
      statusCode: null,
      responseTime,
      errorMessage,
      checkedAt,
    });

    await Service.findByIdAndUpdate(service._id, {
      status: 'DOWN',
      lastCheckedAt: checkedAt,
      lastResponseTime: responseTime,
    });

    await handleServiceFailure(service, healthCheck);

    return healthCheck;
  }
};

const isServiceDue = (service, nowMs) => {
  if (!service.lastCheckedAt) return true;
  const intervalMs = (service.checkInterval || 1) * 60 * 1000;
  return nowMs - new Date(service.lastCheckedAt).getTime() >= intervalMs - 2000;
};

const runScheduledChecks = async () => {
  if (isRunning) {
    return { skipped: true, checked: 0 };
  }

  isRunning = true;
  try {
    const enabledServices = await Service.find({ enabled: true });
    const nowMs = Date.now();
    const dueServices = enabledServices.filter((svc) => isServiceDue(svc, nowMs));

    if (dueServices.length === 0) {
      return { skipped: false, checked: 0 };
    }

    await Promise.allSettled(dueServices.map((svc) => checkService(svc)));
    return { skipped: false, checked: dueServices.length };
  } finally {
    isRunning = false;
  }
};

module.exports = {
  checkService,
  runScheduledChecks,
  isServiceDue,
};
