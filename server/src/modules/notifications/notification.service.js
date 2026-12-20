import { ROLES } from '../../shared/constants/index.js';
import { ApiError } from '../../shared/utils/ApiError.js';
import { Product } from '../products/product.model.js';
import { Customer } from '../customers/customer.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { Notification, NOTIFICATION_TYPES } from './notification.model.js';

/**
 * Idempotently creates a notification using its unique `dedupeKey`.
 * Never creates duplicates for the same underlying event.
 */
export async function createNotificationIfAbsent({
  type,
  title,
  message,
  severity = 'info',
  dedupeKey,
  visibleToRoles = [ROLES.ADMIN, ROLES.MANAGER],
  referenceType = null,
  referenceId = null,
}) {
  if (dedupeKey) {
    const existing = await Notification.findOne({ dedupeKey });
    if (existing) return existing;
  }

  return Notification.create({
    type,
    title,
    message,
    severity,
    dedupeKey,
    visibleToRoles,
    referenceType,
    referenceId: referenceId ? String(referenceId) : null,
  });
}

/**
 * Scans live operational state and emits any missing alert notifications.
 * Uses dedupe keys so repeated calls remain strictly idempotent.
 */
export async function syncOperationalNotifications() {
  const [lowStockProducts, pendingCustomers, pendingSuppliers] = await Promise.all([
    Product.find({ isActive: true, $expr: { $lte: ['$currentStock', '$minimumStockLevel'] } }),
    Customer.find({ outstandingReceivableBalance: { $gt: 0 } }),
    Supplier.find({ outstandingPayableBalance: { $gt: 0 } }),
  ]);

  const created = [];

  for (const p of lowStockProducts) {
    const qty = p.currentStock || 0;
    const isOut = qty <= 0;
    const notif = await createNotificationIfAbsent({
      type: isOut ? NOTIFICATION_TYPES.OUT_OF_STOCK : NOTIFICATION_TYPES.LOW_STOCK,
      title: isOut ? `Out of stock: ${p.name}` : `Low stock: ${p.name}`,
      message: isOut
        ? `${p.name} (${p.sku}) is completely out of stock.`
        : `${p.name} (${p.sku}) has ${qty} left (min: ${p.minimumStockLevel}).`,
      severity: isOut ? 'critical' : 'warning',
      dedupeKey: `${isOut ? 'oos' : 'low'}:${p._id}:${qty}`,
      visibleToRoles: [ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF],
      referenceType: 'product',
      referenceId: p._id,
    });
    if (notif) created.push(notif);
  }

  for (const c of pendingCustomers) {
    const bal = c.outstandingReceivableBalance;
    const notif = await createNotificationIfAbsent({
      type: NOTIFICATION_TYPES.PENDING_CUSTOMER_PAYMENT,
      title: `Pending payment: ${c.name}`,
      message: `Customer ${c.name} has an outstanding receivable of $${bal.toFixed(2)}.`,
      severity: 'warning',
      dedupeKey: `cust-due:${c._id}:${bal.toFixed(2)}`,
      visibleToRoles: [ROLES.ADMIN, ROLES.MANAGER],
      referenceType: 'customer',
      referenceId: c._id,
    });
    if (notif) created.push(notif);
  }

  for (const s of pendingSuppliers) {
    const bal = s.outstandingPayableBalance;
    const notif = await createNotificationIfAbsent({
      type: NOTIFICATION_TYPES.PENDING_SUPPLIER_PAYMENT,
      title: `Supplier payable due: ${s.name}`,
      message: `Supplier ${s.name} has an outstanding payable of $${bal.toFixed(2)}.`,
      severity: 'info',
      dedupeKey: `sup-due:${s._id}:${bal.toFixed(2)}`,
      visibleToRoles: [ROLES.ADMIN, ROLES.MANAGER],
      referenceType: 'supplier',
      referenceId: s._id,
    });
    if (notif) created.push(notif);
  }

  return created.length;
}

export async function listNotificationsForUser(user, { page = 1, limit = 20, unreadOnly = false } = {}) {
  const filter = { visibleToRoles: user.role };
  if (unreadOnly) {
    filter.readBy = { $ne: user.id };
  }

  const skip = (page - 1) * limit;
  const [docs, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ visibleToRoles: user.role, readBy: { $ne: user.id } }),
  ]);

  const notifications = docs.map((n) => {
    const plain = typeof n.toJSON === 'function' ? n.toJSON() : { ...n };
    if (plain._id) {
      plain.id = plain._id.toString();
      delete plain._id;
    }
    const readIds = (plain.readBy || []).map(String);
    return {
      ...plain,
      isRead: readIds.includes(String(user.id)),
    };
  });

  return {
    notifications,
    unreadCount,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function markAsRead(id, user) {
  const notification = await Notification.findById(id);
  if (!notification) throw ApiError.notFound('Notification not found');
  if (!notification.visibleToRoles.includes(user.role)) {
    throw ApiError.forbidden('You do not have permission to access this notification');
  }

  await Notification.updateOne({ _id: notification._id }, { $addToSet: { readBy: user.id } });
  return { id: notification._id.toString(), isRead: true };
}

export async function markAllAsRead(user) {
  await Notification.updateMany(
    { visibleToRoles: user.role, readBy: { $ne: user.id } },
    { $addToSet: { readBy: user.id } }
  );
  return { success: true };
}
