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
});
