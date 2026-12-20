import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, Bell, LogOut, Sun, Moon, Monitor } from 'lucide-react';
import { useAuth } from '../../../app/providers/AuthContext';
import { useTheme } from '../../../app/providers/ThemeContext';
import GlobalSearch from './GlobalSearch';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light theme', Icon: Sun },
  { value: 'dark', label: 'Dark theme', Icon: Moon },
  { value: 'system', label: 'System theme', Icon: Monitor },
];

export default function TopBar({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const displayName = user?.name || 'User';
  const roleLabel = user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : '';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between px-4 md:px-6 bg-white border-b border-neutral-200 print:hidden">
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-2 rounded-lg hover:bg-neutral-100 text-neutral-600 md:hidden"
          aria-label="Toggle sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="hidden lg:block text-base font-semibold text-neutral-900 truncate">
          Inventory Management System
        </h1>
      </div>

      <GlobalSearch />

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Theme switcher: Light / Dark / System */}
        <div
          role="group"
          aria-label="Theme selector"
          className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-100 p-0.5"
        >
          {THEME_OPTIONS.map(({ value, label, Icon }) => {
            const active = theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                aria-label={label}
                aria-pressed={active}
                title={label}
                className={`p-1.5 rounded-md transition-colors ${
                  active
                    ? 'bg-white text-primary-600 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <Link
          to="/notifications"
          className="p-2 rounded-lg hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900 transition-colors"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
        </Link>

        <div className="hidden sm:flex flex-col items-end leading-tight">
          <span className="text-sm font-medium text-neutral-900">{displayName}</span>
          {roleLabel && (
            <span className="text-[11px] font-medium text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded">
              {roleLabel}
            </span>
          )}
        </div>

        <div
          className="w-8 h-8 rounded-full bg-primary-600 text-white text-xs font-semibold flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          {initials || 'U'}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
          aria-label="Logout"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
