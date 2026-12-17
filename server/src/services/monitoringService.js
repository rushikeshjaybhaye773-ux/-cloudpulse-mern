const axios = require('axios');
const http = require('http');
const https = require('https');
const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const env = require('../config/env');
const { validateServiceUrlWithDns } = require('../utils/urlValidator');
const { handleServiceFailure, handleServiceRecovery } = require('./incidentService');

let isRunning = false;
const inFlightChecks = new Map();
const MAX_REDIRECTS = 3;

const createPinnedAgent = (protocol, hostname, addresses) => {
  const lookup = (requestedHostname, options, callback) => {
    if (requestedHostname.toLowerCase() !== hostname.toLowerCase()) {
      callback(new Error('Unexpected hostname in monitored request'));
      return;
    }

    const candidates = options && options.family
      ? addresses.filter((record) => record.family === options.family)
      : addresses;
    if (candidates.length === 0) {
      callback(new Error('No validated address for requested IP family'));
      return;
    }

    if (options && options.all) {
      callback(null, candidates);
      return;
    }

    callback(null, candidates[0].address, candidates[0].family);
  };

  const Agent = protocol === 'https:' ? https.Agent : http.Agent;
  return new Agent({ lookup });
};

const performSafeGet = async (initialUrl) => {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validation = await validateServiceUrlWithDns(currentUrl);
    if (!validation.valid) {
      const err = new Error(`Blocked URL (${validation.message})`);
      err.isSsrfBlocked = true;
      throw err;
    }

    const agent = createPinnedAgent(validation.url.startsWith('https:') ? 'https:' : 'http:', validation.hostname, validation.addresses);
    let response;
    try {
      response = await axios.get(validation.url, {
        timeout: env.monitorRequestTimeoutMs,
        maxContentLength: env.monitorMaxResponseBytes,
        maxBodyLength: env.monitorMaxResponseBytes,
        maxRedirects: 0,
        validateStatus: () => true,
        proxy: false,
        httpAgent: agent,
        httpsAgent: agent,
      });
    } finally {
      agent.destroy();
    }

    if (response.status >= 300 && response.status < 400 && response.headers.location) {
      const nextUrl = new URL(response.headers.location, validation.url).toString();
      currentUrl = nextUrl;
      continue;
    }

    return response;
  }

  throw new Error('Too many redirects');
};

const performServiceCheck = async (service) => {
  const start = Date.now();
  let status = 'DOWN';
  let statusCode = null;
  let errorMessage = null;
  let responseTime;

  try {
    const response = await performSafeGet(service.url);
    statusCode = response.status;
    responseTime = Date.now() - start;

    if (response.status >= 200 && response.status < 400) {
      status = responseTime > env.monitorDegradedThresholdMs ? 'DEGRADED' : 'UP';
    } else {
      status = 'DOWN';
      errorMessage = `HTTP ${response.status}`;
    }
  } catch (err) {
    responseTime = Date.now() - start;
    errorMessage = err.message || 'Request failed';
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
};

const checkService = (service) => {
  const serviceId = service && service._id;
  if (serviceId === undefined || serviceId === null) {
    return performServiceCheck(service);
  }

  const key = String(serviceId);
  const existingCheck = inFlightChecks.get(key);
  if (existingCheck) {
    return existingCheck;
  }

  const check = performServiceCheck(service).finally(() => {
    inFlightChecks.delete(key);
  });
  inFlightChecks.set(key, check);
  return check;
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

    const results = await Promise.allSettled(dueServices.map((svc) => checkService(svc)));
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        console.error(
          `[MonitoringService] Check failed for ${dueServices[index]._id}:`,
          result.reason && result.reason.message ? result.reason.message : result.reason
        );
      }
    });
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
