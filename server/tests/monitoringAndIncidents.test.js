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
const { checkService } = require('../src/services/monitoringService');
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
});
