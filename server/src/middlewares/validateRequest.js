import { ApiError } from '../shared/utils/ApiError.js';

function formatZodIssues(issues, target) {
  return issues.map((issue) => ({
    field: [target, ...issue.path].filter(Boolean).join('.'),
    message: issue.message,
  }));
}

/**
 * Validates request body, query, and/or params using Zod schemas.
 * Accepts `{ body?, query?, params? }`.
 */
export const validateRequest = (schemas = {}) => (req, _res, next) => {
  const errors = [];

  for (const target of ['body', 'query', 'params']) {
    const schema = schemas[target];
    if (!schema) continue;

    const result = schema.safeParse(req[target]);
    if (!result.success) {
      errors.push(...formatZodIssues(result.error.issues, target));
    } else {
      req[target] = result.data;
    }
  }

  if (errors.length > 0) {
    return next(ApiError.badRequest('Validation failed', errors));
  }

  return next();
};
