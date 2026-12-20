import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';
import { User } from '../modules/auth/user.model.js';
import { getPermissionsForRole } from '../shared/constants/index.js';
import { ApiError } from '../shared/utils/ApiError.js';
import { asyncHandler } from '../shared/utils/asyncHandler.js';

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);

  if (!token) {
    throw ApiError.unauthorized('Authentication token is missing');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Authentication token has expired');
    }
    throw ApiError.unauthorized('Invalid authentication token');
  }

  const user = await User.findById(payload.sub).select('-password');
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists');
  }
  if (!user.isActive) {
    throw ApiError.forbidden('User account is deactivated');
  }

  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    permissions: getPermissionsForRole(user.role),
  };

  next();
});
