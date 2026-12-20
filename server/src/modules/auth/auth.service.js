import jwt from 'jsonwebtoken';
import { env } from '../../config/environment.js';
import { ROLES, getPermissionsForRole } from '../../shared/constants/index.js';
import { ApiError } from '../../shared/utils/ApiError.js';
import { User } from './user.model.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

function sanitizeUser(user) {
  const plain = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
  delete plain.password;
  delete plain.__v;
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  return plain;
}

export async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  // Bootstrap rule: only the very first user ever registered receives admin role.
  // All subsequent self-registrations are forced to `staff`.
  const userCount = await User.countDocuments();
  const assignedRole = userCount === 0 ? ROLES.ADMIN : ROLES.STAFF;

  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role: assignedRole,
  });

  const token = signToken(user);
  return {
    user: sanitizeUser(user),
    permissions: getPermissionsForRole(user.role),
    token,
  };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Contact an administrator.');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save({ validateModifiedOnly: true });

  const token = signToken(user);
  return {
    user: sanitizeUser(user),
    permissions: getPermissionsForRole(user.role),
    token,
  };
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId).select('-password');
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists');
  }
  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated');
  }

  return {
    user: sanitizeUser(user),
    permissions: getPermissionsForRole(user.role),
  };
}

export async function listUsers({ page = 1, limit = 20, search = '' }) {
  const filter = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter).select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map(sanitizeUser),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateUserRole(targetUserId, newRole, actorUserId) {
  if (targetUserId === actorUserId && newRole !== ROLES.ADMIN) {
    throw ApiError.badRequest('Administrators cannot remove their own admin role');
  }

  const user = await User.findById(targetUserId).select('-password');
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  user.role = newRole;
  await user.save({ validateModifiedOnly: true });

  return {
    user: sanitizeUser(user),
    permissions: getPermissionsForRole(user.role),
  };
}

export async function updateUserStatus(targetUserId, isActive, actorUserId) {
  if (targetUserId === actorUserId && !isActive) {
    throw ApiError.badRequest('Administrators cannot deactivate their own account');
  }

  const user = await User.findById(targetUserId).select('-password');
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  user.isActive = isActive;
  await user.save({ validateModifiedOnly: true });

  return {
    user: sanitizeUser(user),
  };
}
