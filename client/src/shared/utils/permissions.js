export const ROLES = Object.freeze({
  ADMIN: 'admin',
  MANAGER: 'manager',
  STAFF: 'staff',
});

export const PERMISSIONS = Object.freeze({
  USERS_VIEW: 'users:view',
  USERS_MANAGE: 'users:manage',
  DASHBOARD_VIEW: 'dashboard:view',
  PRODUCTS_VIEW: 'products:view',
  PRODUCTS_MANAGE: 'products:manage',
  CATEGORIES_VIEW: 'categories:view',
  CATEGORIES_MANAGE: 'categories:manage',
  INVENTORY_VIEW: 'inventory:view',
  INVENTORY_MANAGE: 'inventory:manage',
  PURCHASES_VIEW: 'purchases:view',
  PURCHASES_MANAGE: 'purchases:manage',
  SALES_VIEW: 'sales:view',
  SALES_MANAGE: 'sales:manage',
  SUPPLIERS_VIEW: 'suppliers:view',
  SUPPLIERS_MANAGE: 'suppliers:manage',
  CUSTOMERS_VIEW: 'customers:view',
  CUSTOMERS_MANAGE: 'customers:manage',
  REPORTS_VIEW: 'reports:view',
  NOTIFICATIONS_VIEW: 'notifications:view',
});

export function hasPermission(userPermissions, requiredPermission) {
  if (!requiredPermission) return true;
  if (!Array.isArray(userPermissions)) return false;
  return userPermissions.includes(requiredPermission);
}

export function hasRole(user, allowedRoles = []) {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  if (!user?.role) return false;
  return allowedRoles.includes(user.role);
}
