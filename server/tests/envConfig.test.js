describe('Production environment security', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalJwtSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }

    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  test.each(['', 'dev_secret_change_in_production'])(
    'refuses a missing or default JWT secret in production',
    (jwtSecret) => {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = jwtSecret;

      jest.isolateModules(() => {
        expect(() => require('../src/config/env')).toThrow(
          'JWT_SECRET must be explicitly configured in production'
        );
      });
    }
  );
});
