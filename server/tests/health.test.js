import request from 'supertest';
import { z } from 'zod';
import app from '../src/app.js';
import { ApiError } from '../src/shared/utils/ApiError.js';
import { ApiResponse } from '../src/shared/utils/ApiResponse.js';
import { asyncHandler } from '../src/shared/utils/asyncHandler.js';
import { validateRequest } from '../src/middlewares/validateRequest.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';

describe('Backend foundation', () => {
  test('GET /api/health returns 200 with standard ApiResponse envelope', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.statusCode).toBe(200);
    expect(res.body.message).toBe('Server is healthy');
    expect(res.body.data).toMatchObject({
      status: 'ok',
      environment: 'test',
      database: expect.any(String),
    });
  });

  test('Unknown route returns 404 with standard error envelope', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(404);
    expect(res.body.message).toContain('Route not found');
  });

  test('Security headers from Helmet are present', async () => {
    const res = await request(app).get('/api/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('ApiError and ApiResponse construct expected shapes', () => {
    const err = ApiError.badRequest('Invalid input', [{ field: 'name', message: 'Required' }]);
    expect(err.statusCode).toBe(400);
    expect(err.success).toBe(false);
    expect(err.isOperational).toBe(true);
    expect(err.errors).toHaveLength(1);

    const ok = ApiResponse.created({ id: '1' }, 'Created item');
    expect(ok.statusCode).toBe(201);
    expect(ok.success).toBe(true);
    expect(ok.data).toEqual({ id: '1' });
  });

  test('validateRequest rejects invalid body with Zod error details', () => {
    const middleware = validateRequest({
      body: z.object({ name: z.string().min(2) }),
    });

    const req = { body: { name: 'a' }, query: {}, params: {} };
    let capturedError = null;
    middleware(req, {}, (err) => {
      capturedError = err;
    });

    expect(capturedError).toBeInstanceOf(ApiError);
    expect(capturedError.statusCode).toBe(400);
    expect(capturedError.errors[0].field).toBe('body.name');
  });

  test('asyncHandler forwards rejected promises to errorHandler', async () => {
    const handler = asyncHandler(async () => {
      throw ApiError.conflict('Already exists');
    });

    const res = {
      statusCode: null,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };

    await new Promise((resolve) => {
      handler({ method: 'POST', originalUrl: '/test' }, res, (err) => {
        errorHandler(err, { method: 'POST', originalUrl: '/test' }, res, () => {});
        resolve();
      });
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Already exists');
  });
});
