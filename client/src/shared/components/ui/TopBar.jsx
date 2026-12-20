import React from 'react';

export default function TopBar({ onToggleSidebar }) {
  return (
    <header className="flex items-center justify-between p-4 bg-white border-b border-neutral-200">
      <div className="flex items-center gap-4">
        <button
          onClick={onToggleSidebar}
          className="p-1 rounded-md hover:bg-neutral-100 text-neutral-700 md:hidden"
          aria-label="Toggle sidebar"
        >
          ☰
        </button>
        <h1 className="text-xl font-bold text-neutral-900">Inventory Management System</h1>
      </div>
      <div className="flex items-center gap-4">
        <span className="text-sm text-neutral-500">Admin</span>
        <div className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center">
          A
        </div>
      </div>
    </header>
  );
}
