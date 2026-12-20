import { ZodError } from 'zod';
import { isProduction, isTestEnv } from '../config/environment.js';
import { ApiError } from '../shared/utils/ApiError.js';

function normalizeError(err) {
  if (err instanceof ApiError) {
    return err;
  }

  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return ApiError.badRequest('Validation failed', errors);
  }

  if (err.name === 'ValidationError' && err.errors) {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return ApiError.badRequest('Database validation failed', errors);
  }

  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid ${err.path}: ${err.value}`);
  }

  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const message = fields.length
      ? `Duplicate value for field(s): ${fields.join(', ')}`
      : 'Duplicate key error';
    return ApiError.conflict(message);
  }

  if (err.name === 'JsonWebTokenError') {
    return ApiError.unauthorized('Invalid authentication token');
  }

  if (err.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Authentication token has expired');
  }

  if (err.type === 'entity.parse.failed') {
    return ApiError.badRequest('Malformed JSON request body');
  }

  const statusCode = err.statusCode || err.status || 500;
  const message =
    isProduction && statusCode >= 500 ? 'Internal server error' : err.message || 'Internal server error';

  const apiError = new ApiError(statusCode, message, [], err.stack);
  apiError.isOperational = statusCode < 500;
  return apiError;
}

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, req, res, _next) {
  const normalized = normalizeError(err);

  if (!isTestEnv && normalized.statusCode >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  }

  const payload = {
    success: false,
    statusCode: normalized.statusCode,
    message: normalized.message,
    errors: normalized.errors,
  };

  if (!isProduction && normalized.stack) {
    payload.stack = normalized.stack;
  }

  return res.status(normalized.statusCode).json(payload);
}
