import React, { useCallback, useEffect, useState } from 'react';
import { Button, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatDate, timeAgo } from '../../../shared/utils';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  syncNotifications,
} from '../notificationsApi';

const SEVERITY_STYLES = {
  critical: 'border-l-4 border-l-error-500 bg-error-50/40',
  warning: 'border-l-4 border-l-warning-500 bg-warning-50/40',
  info: 'border-l-4 border-l-primary-500 bg-white',
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchNotifications({ unreadOnly: unreadOnly ? 'true' : 'false', limit: 50 });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => { load(); }, [load]);

  const handleSync = async () => {
    try {
      await syncNotifications();
      await load();
    } catch {
      setError('Failed to refresh alerts');
    }
  };

  const handleMarkRead = async (id) => {
    await markNotificationRead(id);
    await load();
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead();
    await load();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Notifications</h1>
          <p className="text-sm text-neutral-500">
            {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={handleSync}>Check Alerts</Button>
          {unreadCount > 0 && (
            <Button size="sm" onClick={handleMarkAll}>Mark All Read</Button>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setUnreadOnly(false)}
          className={`px-3 py-1.5 rounded-md text-sm font-medium ${!unreadOnly ? 'bg-primary-600 text-white' : 'bg-white border border-neutral-200 text-neutral-700'}`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setUnreadOnly(true)}
          className={`px-3 py-1.5 rounded-md text-sm font-medium ${unreadOnly ? 'bg-primary-600 text-white' : 'bg-white border border-neutral-200 text-neutral-700'}`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><LoadingSpinner /></div>
      ) : notifications.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
          You&apos;re all caught up — no notifications to display.
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-lg border border-neutral-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${SEVERITY_STYLES[n.severity] || 'bg-white'} ${n.isRead ? 'opacity-70' : ''}`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-primary-600" aria-label="Unread" />}
                  <h3 className="text-sm font-semibold text-neutral-900">{n.title}</h3>
                </div>
                <p className="text-sm text-neutral-600 mt-0.5">{n.message}</p>
                <p className="text-xs text-neutral-400 mt-1">
                  {n.createdAt ? `${timeAgo(n.createdAt)} · ${formatDate(n.createdAt)}` : ''}
                </p>
              </div>
              {!n.isRead && (
                <Button size="sm" variant="ghost" onClick={() => handleMarkRead(n.id)}>
                  Mark as read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
