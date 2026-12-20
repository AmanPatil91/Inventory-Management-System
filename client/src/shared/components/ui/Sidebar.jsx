import React from 'react';

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: '📊' },
  { path: '/products', label: 'Products', icon: '📦' },
  { path: '/categories', label: 'Categories', icon: '📁' },
  { path: '/inventory', label: 'Inventory', icon: '🔍' },
  { path: '/purchases', label: 'Purchases', icon: '🛒' },
  { path: '/sales', label: 'Sales', icon: '💰' },
  { path: '/suppliers', label: 'Suppliers', icon: '🏭' },
  { path: '/customers', label: 'Customers', icon: '👥' },
  { path: '/reports', label: 'Reports', icon: '📈' },
  { path: '/notifications', label: 'Notifications', icon: '🔔' },
];

export default function Sidebar({ onToggle, isOpen, currentPath }) {
  const isActive = (path) => currentPath === path;

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-md transform transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } md:relative md:translate-x-0`}
    >
      <div className="flex items-center justify-between p-4 border-b border-neutral-200">
        <h2 className="text-lg font-bold text-neutral-900">IMS</h2>
        <button
          onClick={onToggle}
          className="p-1 rounded-md hover:bg-neutral-100 text-neutral-700"
          aria-label="Toggle sidebar"
        >
          {isOpen ? '◀' : '▶'}
        </button>
      </div>
      <nav className="p-2 space-y-1">
        {NAV_ITEMS.map((item) => (
          <a
            key={item.path}
            href={item.path}
            className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isActive(item.path) ? 'bg-primary-100 text-primary-700' : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
    </aside>
  );
}
