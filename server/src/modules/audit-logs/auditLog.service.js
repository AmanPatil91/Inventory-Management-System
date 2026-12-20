import { ApiError } from '../../shared/utils/ApiError.js';
import { AuditLog } from './auditLog.model.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'currentpassword',
  'confirmpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'jwt',
  'secret',
  'jwt_secret',
  'authorization',
  'cookie',
  'set-cookie',
  'credentials',
  'apikey',
  'privatekey',
]);

/**
 * Recursively strips passwords, JWTs, tokens, cookies, and other sensitive fields
 * before storing audit snapshots.
 */
export function sanitizeAuditData(value, depth = 0) {
  if (value === null || value === undefined || depth > 5) return value ?? null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => sanitizeAuditData(item, depth + 1));
  if (typeof value !== 'object') return value;

  const plain = typeof value.toJSON === 'function' ? value.toJSON() : value;
  const cleaned = {};
  for (const [key, val] of Object.entries(plain)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      cleaned[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      cleaned[key] = sanitizeAuditData(val, depth + 1);
    } else {
      cleaned[key] = val;
    }
  }
  return cleaned;
}

function extractIp(req) {
  if (!req) return '';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
}

/**
 * Centralized reusable audit logging service.
 * When called without a transaction session, errors are logged and swallowed so
 * business operations are never silently broken by transient audit failures.
 */
export async function logAuditEvent({
  req = null,
  user = null,
  action,
  module,
  entityId = null,
  entityName = '',
  previousValues = null,
  newValues = null,
  description,
  session = null,
}) {
  const actor = user || req?.user || null;
  const entry = {
    user: actor?.id || actor?._id || null,
    userName: actor?.name || 'System',
    userEmail: actor?.email || '',
    action: String(action).toUpperCase(),
    module: String(module).toLowerCase(),
    entityId: entityId ? String(entityId) : null,
    entityName: String(entityName || ''),
    previousValues: previousValues !== null ? sanitizeAuditData(previousValues) : null,
    newValues: newValues !== null ? sanitizeAuditData(newValues) : null,
    ipAddress: extractIp(req),
    description: String(description || `${action} on ${module}`),
    timestamp: new Date(),
  };

  try {
    if (session) {
      const [created] = await AuditLog.create([entry], { session });
      return created;
    }
    return await AuditLog.create(entry);
  } catch (err) {
    if (session) throw err;
    console.error('[audit] Failed to record audit log:', err.message);
    return null;
  }
}

export async function listAuditLogs({
  page = 1,
  limit = 25,
  user,
  module,
  action,
  startDate,
  endDate,
  search = '',
} = {}) {
  const filter = {};
  if (user) filter.user = user;
  if (module) filter.module = module.toLowerCase();
  if (action) filter.action = action.toUpperCase();
  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) {
      const s = new Date(startDate);
      s.setHours(0, 0, 0, 0);
      filter.timestamp.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      e.setHours(23, 59, 59, 999);
      filter.timestamp.$lte = e;
    }
  }
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { description: { $regex: escaped, $options: 'i' } },
      { entityName: { $regex: escaped, $options: 'i' } },
      { userName: { $regex: escaped, $options: 'i' } },
      { userEmail: { $regex: escaped, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  return {
    logs: logs.map((l) => {
      const plain = typeof l.toJSON === 'function' ? l.toJSON() : { ...l };
      if (plain._id) {
        plain.id = plain._id.toString();
        delete plain._id;
      }
      return plain;
    }),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getAuditLogById(id) {
  const log = await AuditLog.findById(id);
  if (!log) throw ApiError.notFound('Audit log record not found');
  const plain = typeof log.toJSON === 'function' ? log.toJSON() : { ...log };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  return plain;
}
