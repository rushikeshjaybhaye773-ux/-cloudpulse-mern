jest.mock('axios');
jest.mock('dns', () => ({
  promises: {
    lookup: jest.fn().mockResolvedValue([{ address: '93.184.216.34', family: 4 }]),
  },
}));
jest.mock('../src/models/Service');
jest.mock('../src/models/HealthCheck');
jest.mock('../src/models/Incident');

const axios = require('axios');
const Service = require('../src/models/Service');
const HealthCheck = require('../src/models/HealthCheck');
const Incident = require('../src/models/Incident');
const {
  checkService,
  runScheduledChecks,
  isServiceDue,
} = require('../src/services/monitoringService');
const { handleServiceFailure, handleServiceRecovery } = require('../src/services/incidentService');

describe('Monitoring Engine & Incident Automation', () => {
  const mockService = {
    _id: 'svc-1',
    userId: 'user-1',
    name: 'Auth API',
    url: 'https://api.example.com/health',
    enabled: true,
    checkInterval: 1,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    Service.findByIdAndUpdate.mockResolvedValue(mockService);
    HealthCheck.create.mockImplementation(async (doc) => ({ _id: 'chk-1', ...doc }));
  });

  test('records UP check and resolves active monitoring incidents on 200 OK', async () => {
    axios.get.mockResolvedValueOnce({ status: 200, headers: {} });
    const mockIncident = {
      _id: 'inc-1',
      status: 'Open',
      resolutionNotes: '',
      save: jest.fn().mockResolvedValue(true),
    };
    Incident.find.mockResolvedValueOnce([mockIncident]);

    const result = await checkService(mockService);

    expect(result.status).toBe('UP');
    expect(result.statusCode).toBe(200);
    expect(Service.findByIdAndUpdate).toHaveBeenCalledWith(
      'svc-1',
      expect.objectContaining({ status: 'UP' })
    );
    expect(mockIncident.status).toBe('Resolved');
    expect(mockIncident.resolvedAt).toBeInstanceOf(Date);
    expect(mockIncident.save).toHaveBeenCalled();
  });

  test('records DOWN check and creates incident on 503 error', async () => {
    axios.get.mockResolvedValueOnce({ status: 503, headers: {} });
    Incident.findOne.mockResolvedValueOnce(null);
    Incident.create.mockResolvedValueOnce({ _id: 'inc-new', status: 'Open', severity: 'Critical' });

    const result = await checkService(mockService);

    expect(result.status).toBe('DOWN');
    expect(result.statusCode).toBe(503);
    expect(Incident.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        serviceId: 'svc-1',
        severity: 'Critical',
        source: 'monitoring',
      })
    );
  });

  test('records DOWN check on network timeout/error', async () => {
    axios.get.mockRejectedValueOnce(new Error('timeout of 5000ms exceeded'));
    Incident.findOne.mockResolvedValueOnce(null);
    Incident.create.mockResolvedValueOnce({ _id: 'inc-timeout', status: 'Open' });

    const result = await checkService(mockService);

    expect(result.status).toBe('DOWN');
    expect(result.statusCode).toBeNull();
    expect(result.errorMessage).toMatch(/timeout/i);
    expect(Incident.create).toHaveBeenCalled();
  });

  test('repeated failures reuse the active incident and recovery resolves it', async () => {
    const activeIncident = {
      _id: 'inc-repeated',
      status: 'Open',
      resolutionNotes: '',
      save: jest.fn().mockResolvedValue(true),
    };
    axios.get
      .mockResolvedValueOnce({ status: 503, headers: {} })
      .mockResolvedValueOnce({ status: 500, headers: {} })
      .mockResolvedValueOnce({ status: 200, headers: {} });
    Incident.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(activeIncident);
    Incident.create.mockResolvedValueOnce(activeIncident);
    Incident.find.mockResolvedValueOnce([activeIncident]);

    const firstFailure = await checkService(mockService);
    const repeatedFailure = await checkService(mockService);
    const recovery = await checkService(mockService);

    expect(firstFailure.status).toBe('DOWN');
    expect(repeatedFailure.status).toBe('DOWN');
    expect(recovery.status).toBe('UP');
    expect(Incident.create).toHaveBeenCalledTimes(1);
    expect(activeIncident.status).toBe('Resolved');
    expect(activeIncident.resolvedAt).toBeInstanceOf(Date);
    expect(activeIncident.save).toHaveBeenCalledTimes(1);
  });

  test('coalesces overlapping checks for the same service', async () => {
    axios.get.mockResolvedValueOnce({ status: 200, headers: {} });
    Incident.find.mockResolvedValueOnce([]);

    const firstCheck = checkService(mockService);
    const overlappingCheck = checkService(mockService);

    expect(overlappingCheck).toBe(firstCheck);
    const [firstResult, overlappingResult] = await Promise.all([firstCheck, overlappingCheck]);

    expect(firstResult).toBe(overlappingResult);
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(HealthCheck.create).toHaveBeenCalledTimes(1);
  });

  test('pins the HTTP request to the validated DNS address', async () => {
    axios.get.mockImplementationOnce(async (_url, config) => {
      expect(config.proxy).toBe(false);
      expect(config.maxRedirects).toBe(0);
      expect(config.httpsAgent.options.lookup).toBeInstanceOf(Function);
      await new Promise((resolve, reject) => {
        config.httpsAgent.options.lookup('api.example.com', {}, (error, address, family) => {
          if (error) return reject(error);
          expect(address).toBe('93.184.216.34');
          expect(family).toBe(4);
          resolve();
        });
      });
      return { status: 200, headers: {} };
    });
    Incident.find.mockResolvedValueOnce([]);

    const result = await checkService(mockService);

    expect(result.status).toBe('UP');
  });

  test('validates redirect destinations before making the next request', async () => {
    axios.get.mockResolvedValueOnce({
      status: 302,
      headers: { location: 'http://127.0.0.1/admin' },
    });

    const result = await checkService(mockService);

    expect(result.status).toBe('DOWN');
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(HealthCheck.create).toHaveBeenCalledWith(
      expect.objectContaining({ errorMessage: expect.stringMatching(/blocked url/i) })
    );
  });

  test('does not turn a health-check persistence error into a service failure', async () => {
    axios.get.mockResolvedValueOnce({ status: 200, headers: {} });
    HealthCheck.create.mockRejectedValueOnce(new Error('database unavailable'));

    await expect(checkService(mockService)).rejects.toThrow('database unavailable');

    expect(Service.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(Incident.findOne).not.toHaveBeenCalled();
    expect(Incident.create).not.toHaveBeenCalled();
  });

  test('prevents duplicate incidents when an Open or Investigating incident already exists', async () => {
    const existingIncident = { _id: 'inc-existing', status: 'Investigating' };
    Incident.findOne.mockResolvedValueOnce(existingIncident);

    const outcome = await handleServiceFailure(mockService, {
      statusCode: 500,
      errorMessage: 'HTTP 500',
      checkedAt: new Date(),
    });

    expect(outcome.created).toBe(false);
    expect(outcome.incident).toBe(existingIncident);
    expect(Incident.create).not.toHaveBeenCalled();
  });

  test('handleServiceRecovery resolves multiple active monitoring incidents', async () => {
    const incA = { status: 'Open', resolutionNotes: '', save: jest.fn().mockResolvedValue(true) };
    const incB = { status: 'Investigating', resolutionNotes: 'Checking logs', save: jest.fn().mockResolvedValue(true) };
    Incident.find.mockResolvedValueOnce([incA, incB]);

    const res = await handleServiceRecovery(mockService);

    expect(res.resolvedCount).toBe(2);
    expect(incA.status).toBe('Resolved');
    expect(incB.status).toBe('Resolved');
    expect(incB.resolutionNotes).toContain('Checking logs');
    expect(incB.resolutionNotes).toContain('Automatically resolved');
  });

  test('isServiceDue respects each service interval with the scheduler tolerance', () => {
    const now = 1_000_000;

    expect(isServiceDue({ checkInterval: 1 }, now)).toBe(true);
    expect(isServiceDue({
      checkInterval: 1,
      lastCheckedAt: new Date(now - 57_999),
    }, now)).toBe(false);
    expect(isServiceDue({
      checkInterval: 1,
      lastCheckedAt: new Date(now - 58_000),
    }, now)).toBe(true);
    expect(isServiceDue({
      checkInterval: 5,
      lastCheckedAt: new Date(now - 5 * 60 * 1000),
    }, now)).toBe(true);
  });

  test('runScheduledChecks checks only enabled services whose intervals have elapsed', async () => {
    const now = Date.now();
    const dueService = {
      ...mockService,
      _id: 'svc-due',
      lastCheckedAt: new Date(now - 60_000),
      checkInterval: 1,
    };
    const notDueService = {
      ...mockService,
      _id: 'svc-not-due',
      lastCheckedAt: new Date(now - 30_000),
      checkInterval: 5,
    };
    Service.find.mockResolvedValueOnce([dueService, notDueService]);
    axios.get.mockResolvedValueOnce({ status: 200, headers: {} });
    Incident.find.mockResolvedValueOnce([]);

    const result = await runScheduledChecks();

    expect(result).toEqual({ skipped: false, checked: 1 });
    expect(Service.find).toHaveBeenCalledWith({ enabled: true });
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(HealthCheck.create).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: 'svc-due', status: 'UP' })
    );
    expect(HealthCheck.create).not.toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: 'svc-not-due' })
    );
  });

  test('runScheduledChecks skips overlapping batches', async () => {
    let finishFind;
    Service.find.mockReturnValueOnce(new Promise((resolve) => {
      finishFind = resolve;
    }));

    const firstRun = runScheduledChecks();
    const overlappingRun = await runScheduledChecks();
    finishFind([]);

    await expect(firstRun).resolves.toEqual({ skipped: false, checked: 0 });
    expect(overlappingRun).toEqual({ skipped: true, checked: 0 });
    expect(Service.find).toHaveBeenCalledTimes(1);
  });
});
