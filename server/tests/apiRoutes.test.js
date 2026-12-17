const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

jest.mock('dns', () => ({
  promises: {
    lookup: jest.fn().mockResolvedValue([{ address: '93.184.216.34', family: 4 }]),
  },
}));
jest.mock('../src/models/User');
jest.mock('../src/models/Service');
jest.mock('../src/models/HealthCheck');
jest.mock('../src/models/Incident');

const User = require('../src/models/User');
const Service = require('../src/models/Service');
const HealthCheck = require('../src/models/HealthCheck');
const Incident = require('../src/models/Incident');
const app = require('../src/app');
const env = require('../src/config/env');
const { errorHandler } = require('../src/middleware/errorHandler');

describe('CloudPulse REST API Integration (Mocked Models)', () => {
  const userAId = '507f1f77bcf86cd799439011';
  const tokenA = jwt.sign({ id: userAId }, env.jwtSecret, { expiresIn: '1h' });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/health returns 200 OK', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('OK');
  });

  test('production 500 responses do not disclose internal error messages', () => {
    const originalNodeEnv = env.nodeEnv;
    env.nodeEnv = 'production';
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    try {
      errorHandler(new Error('Mongo connection string or query details'), {}, res, jest.fn());
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Internal Server Error',
      });
    } finally {
      env.nodeEnv = originalNodeEnv;
    }
  });

  test('POST /api/auth/register creates a user and returns JWT', async () => {
    User.findOne.mockResolvedValueOnce(null);
    User.create.mockResolvedValueOnce({
      _id: userAId,
      name: 'Rushikesh',
      email: 'rushi@example.com',
      createdAt: new Date(),
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Rushikesh',
      email: 'rushi@example.com',
      password: 'password123',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('rushi@example.com');
  });

  test('POST /api/auth/login validates password and returns JWT', async () => {
    const hash = await bcrypt.hash('secret123', 10);
    User.findOne.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({
        _id: userAId,
        name: 'Rushikesh',
        email: 'rushi@example.com',
        passwordHash: hash,
        createdAt: new Date(),
      }),
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'rushi@example.com',
      password: 'secret123',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
  });

  test('GET /api/services rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/services');
    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/services rejects SSRF localhost URL', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });

    const res = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Local Admin',
        url: 'http://127.0.0.1:8080/admin',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(Service.create).not.toHaveBeenCalled();
  });

  test('POST /api/services creates a valid service for authenticated user', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    Service.create.mockResolvedValueOnce({
      _id: 'svc-100',
      userId: userAId,
      name: 'Public API',
      url: 'https://api.example.com/health',
      status: 'UNKNOWN',
      checkInterval: 5,
      enabled: true,
    });

    const res = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Public API',
        url: 'https://api.example.com/health',
        checkInterval: 5,
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.service.name).toBe('Public API');
  });

  test('GET /api/services/:id returns 404 when service belongs to another user', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    Service.findOne.mockResolvedValueOnce(null);

    const res = await request(app)
      .get('/api/services/507f1f77bcf86cd799439099')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(404);
    expect(Service.findOne).toHaveBeenCalledWith({
      _id: '507f1f77bcf86cd799439099',
      userId: userAId,
    });
  });

  test('PUT /api/services/:id updates only supplied valid fields', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    const service = {
      _id: 'svc-101',
      name: 'Old name',
      url: 'https://old.example.com',
      checkInterval: 5,
      enabled: true,
      save: jest.fn().mockResolvedValue(true),
    };
    Service.findOne.mockResolvedValueOnce(service);

    const res = await request(app)
      .put('/api/services/svc-101')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: '  Updated API  ', checkInterval: 10, enabled: false });

    expect(res.statusCode).toBe(200);
    expect(res.body.service.name).toBe('Updated API');
    expect(service.checkInterval).toBe(10);
    expect(service.enabled).toBe(false);
    expect(service.save).toHaveBeenCalledTimes(1);
  });

  test('PUT /api/services/:id rejects an invalid check interval without saving', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    const service = { _id: 'svc-102', checkInterval: 5, save: jest.fn() };
    Service.findOne.mockResolvedValueOnce(service);

    const res = await request(app)
      .put('/api/services/svc-102')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ checkInterval: 0 });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/between 1 and 1440/i);
    expect(service.save).not.toHaveBeenCalled();
  });

  test('PUT and DELETE service endpoints do not allow another user to modify or delete a service', async () => {
    const serviceId = '507f1f77bcf86cd799439099';
    User.findById
      .mockReturnValueOnce({
        select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
      })
      .mockReturnValueOnce({
        select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
      });
    Service.findOne.mockResolvedValueOnce(null);
    Service.findOneAndDelete.mockResolvedValueOnce(null);

    const updateRes = await request(app)
      .put(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Unauthorized rename' });
    const deleteRes = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(updateRes.statusCode).toBe(404);
    expect(deleteRes.statusCode).toBe(404);
    expect(Service.findOne).toHaveBeenCalledWith({ _id: serviceId, userId: userAId });
    expect(Service.findOneAndDelete).toHaveBeenCalledWith({ _id: serviceId, userId: userAId });
    expect(HealthCheck.deleteMany).not.toHaveBeenCalled();
    expect(Incident.deleteMany).not.toHaveBeenCalled();
  });

  test('DELETE /api/services/:id removes the service and its history', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    Service.findOneAndDelete.mockResolvedValueOnce({ _id: 'svc-103' });
    HealthCheck.deleteMany.mockResolvedValueOnce({ deletedCount: 2 });
    Incident.deleteMany.mockResolvedValueOnce({ deletedCount: 1 });

    const res = await request(app)
      .delete('/api/services/svc-103')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(HealthCheck.deleteMany).toHaveBeenCalledWith({ serviceId: 'svc-103' });
    expect(Incident.deleteMany).toHaveBeenCalledWith({ serviceId: 'svc-103', userId: userAId });
  });

  test('POST /api/services rejects missing required fields with a client error', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });

    const res = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Missing URL' });

    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({ success: false, message: 'Service name and URL are required' });
    expect(Service.create).not.toHaveBeenCalled();
  });

  test('GET /api/dashboard/stats returns aggregated metrics', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    Service.find.mockResolvedValueOnce([
      { _id: 's1', status: 'UP' },
      { _id: 's2', status: 'DEGRADED' },
      { _id: 's3', status: 'DOWN' },
      { _id: 's4', status: 'UNKNOWN' },
    ]);
    Incident.countDocuments.mockResolvedValueOnce(1);
    Incident.find.mockReturnValueOnce({
      populate: jest.fn().mockReturnValueOnce({
        sort: jest.fn().mockReturnValueOnce({
          limit: jest.fn().mockResolvedValueOnce([]),
        }),
      }),
    });
    HealthCheck.aggregate.mockResolvedValueOnce([{ total: 10, upCount: 9, avgRt: 142.4 }]);

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.stats.totalServices).toBe(4);
    expect(res.body.stats.operationalServices).toBe(1);
    expect(res.body.stats.degradedServices).toBe(1);
    expect(res.body.stats.unavailableServices).toBe(1);
    expect(res.body.stats.unknownServices).toBe(1);
    expect(res.body.stats.activeIncidents).toBe(1);
    expect(res.body.stats.uptimePercentage).toBe(90);
    expect(res.body.stats.avgResponseTime).toBe(142);
  });

  test('GET /api/dashboard/stats returns stable zero values when the user has no services', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    Service.find.mockResolvedValueOnce([]);
    Incident.countDocuments.mockResolvedValueOnce(0);
    Incident.find.mockReturnValueOnce({
      populate: jest.fn().mockReturnValueOnce({
        sort: jest.fn().mockReturnValueOnce({
          limit: jest.fn().mockResolvedValueOnce([]),
        }),
      }),
    });

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.stats).toMatchObject({
      totalServices: 0,
      operationalServices: 0,
      degradedServices: 0,
      unavailableServices: 0,
      unknownServices: 0,
      activeIncidents: 0,
      avgResponseTime: 0,
      uptimePercentage: 0,
    });
    expect(HealthCheck.aggregate).not.toHaveBeenCalled();
  });

  test('GET /api/analytics/uptime calculates per-service and overall availability and response time', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    Service.find.mockResolvedValueOnce([
      { _id: 'svc-a', name: 'API A', status: 'UP' },
      { _id: 'svc-b', name: 'API B', status: 'DOWN' },
    ]);
    HealthCheck.aggregate.mockResolvedValueOnce([
      { _id: 'svc-a', totalChecks: 3, upChecks: 2, downChecks: 1, avgResponseTime: 150.4 },
      { _id: 'svc-b', totalChecks: 2, upChecks: 0, downChecks: 2, avgResponseTime: 401.4 },
    ]);

    const res = await request(app)
      .get('/api/analytics/uptime')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.overallUptime).toBe(40);
    expect(res.body.uptimeByService).toEqual([
      expect.objectContaining({
        serviceId: 'svc-a',
        totalChecks: 3,
        upChecks: 2,
        downChecks: 1,
        uptime: 66.67,
        avgResponseTime: 150,
      }),
      expect.objectContaining({
        serviceId: 'svc-b',
        totalChecks: 2,
        upChecks: 0,
        downChecks: 2,
        uptime: 0,
        avgResponseTime: 401,
      }),
    ]);
  });

  test('PATCH /api/incidents/:id updates status and timestamps resolution', async () => {
    User.findById.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
    });
    const incident = {
      _id: 'inc-101',
      status: 'Open',
      resolvedAt: null,
      resolutionNotes: '',
      save: jest.fn().mockResolvedValue(true),
      populate: jest.fn().mockResolvedValue(true),
    };
    Incident.findOne.mockResolvedValueOnce(incident);

    const res = await request(app)
      .patch('/api/incidents/inc-101')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'Resolved', resolutionNotes: '  Fixed upstream issue  ' });

    expect(res.statusCode).toBe(200);
    expect(incident.status).toBe('Resolved');
    expect(incident.resolvedAt).toBeInstanceOf(Date);
    expect(incident.resolutionNotes).toBe('Fixed upstream issue');
    expect(incident.save).toHaveBeenCalledTimes(1);
  });

  test('PATCH /api/incidents/:id rejects invalid status and cannot update another user incident', async () => {
    User.findById
      .mockReturnValueOnce({
        select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
      })
      .mockReturnValueOnce({
        select: jest.fn().mockResolvedValueOnce({ _id: userAId, name: 'Rushikesh', email: 'rushi@example.com' }),
      });
    const incident = { _id: 'inc-102', status: 'Open', save: jest.fn() };
    Incident.findOne.mockResolvedValueOnce(incident).mockResolvedValueOnce(null);

    const invalidStatusRes = await request(app)
      .patch('/api/incidents/inc-102')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'Closed' });
    const unauthorizedRes = await request(app)
      .patch('/api/incidents/inc-foreign')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'Resolved' });

    expect(invalidStatusRes.statusCode).toBe(400);
    expect(invalidStatusRes.body.message).toBe('Invalid incident status');
    expect(incident.save).not.toHaveBeenCalled();
    expect(unauthorizedRes.statusCode).toBe(404);
    expect(Incident.findOne).toHaveBeenLastCalledWith({
      _id: 'inc-foreign',
      userId: userAId,
    });
  });
});
