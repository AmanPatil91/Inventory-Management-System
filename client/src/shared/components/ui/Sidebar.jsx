import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  ShoppingCart,
  Receipt,
  Factory,
  Users,
  BarChart3,
  Bell,
  ShieldCheck,
  ClipboardList,
  X,
} from 'lucide-react';
import { useAuth } from '../../../app/providers/AuthContext';
import { PERMISSIONS, ROLES } from '../../utils/permissions';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { path: '/', label: 'Dashboard', Icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_VIEW },
    ],
  },
  {
    label: 'Catalog & Stock',
    items: [
      { path: '/products', label: 'Products', Icon: Package, permission: PERMISSIONS.PRODUCTS_VIEW },
      { path: '/categories', label: 'Categories', Icon: FolderTree, permission: PERMISSIONS.CATEGORIES_VIEW },
      { path: '/inventory', label: 'Inventory', Icon: Boxes, permission: PERMISSIONS.INVENTORY_VIEW },
    ],
  },
  {
    label: 'Operations',
    items: [
      { path: '/purchases', label: 'Purchases', Icon: ShoppingCart, permission: PERMISSIONS.PURCHASES_VIEW },
      { path: '/sales', label: 'Sales', Icon: Receipt, permission: PERMISSIONS.SALES_VIEW },
    ],
  },
  {
    label: 'Parties',
    items: [
      { path: '/suppliers', label: 'Suppliers', Icon: Factory, permission: PERMISSIONS.SUPPLIERS_VIEW },
      { path: '/customers', label: 'Customers', Icon: Users, permission: PERMISSIONS.CUSTOMERS_VIEW },
    ],
  },
  {
    label: 'Analytics & System',
    items: [
      { path: '/reports', label: 'Reports', Icon: BarChart3, permission: PERMISSIONS.REPORTS_VIEW },
      { path: '/notifications', label: 'Notifications', Icon: Bell, permission: PERMISSIONS.NOTIFICATIONS_VIEW },
      { path: '/users', label: 'Users', Icon: ShieldCheck, roles: [ROLES.ADMIN] },
      { path: '/audit-logs', label: 'Audit Logs', Icon: ClipboardList, roles: [ROLES.ADMIN] },
    ],
  },
];

export default function Sidebar({ onToggle, isOpen }) {
  const { hasPermission, hasRole } = useAuth();

  const canSee = (item) => {
    if (item.roles && !hasRole(...item.roles)) return false;
    if (item.permission && !hasPermission(item.permission)) return false;
    return true;
  };

  return (
    <aside
      aria-label="Primary navigation"
      className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-neutral-200 flex flex-col transform transition-transform duration-200 ease-in-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } md:relative md:translate-x-0 shrink-0 print:hidden`}
    >
      <div className="flex h-16 items-center justify-between px-4 border-b border-neutral-200 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-primary-600 text-white flex items-center justify-center font-bold text-sm">
            IM
          </div>
          <div className="leading-tight">
            <h2 className="text-sm font-bold text-neutral-900">Inventory ERP</h2>
            <p className="text-[11px] text-neutral-500">Management Suite</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="p-1.5 rounded-md hover:bg-neutral-100 text-neutral-600 md:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter(canSee);
          if (visible.length === 0) return null;
          return (
            <div key={group.label} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                {group.label}
              </p>
              {visible.map(({ path, label, Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/'}
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth < 768) {
                      onToggle?.();
                    }
                  }}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
