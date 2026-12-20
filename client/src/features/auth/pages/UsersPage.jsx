import React, { useCallback, useEffect, useState } from 'react';
import api from '../../../shared/services/apiClient';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatDate } from '../../../shared/utils';
import { ROLES } from '../../../shared/utils/permissions';
import { useAuth } from '../../../app/providers/AuthContext';
import { useToast } from '../../../app/providers/ToastContext';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 20 };
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/auth/users', { params });
      setUsers(res.data?.data?.users || []);
      setMeta(res.data?.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = setTimeout(loadUsers, 200);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const handleRoleChange = async (userId, role) => {
    try {
      await api.patch(`/auth/users/${userId}/role`, { role });
      showToast('User role updated', 'success');
      await loadUsers();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update role', 'error');
    }
  };

  const handleToggleStatus = async (target) => {
    try {
      await api.patch(`/auth/users/${target.id}/status`, { isActive: !target.isActive });
      showToast(`User ${!target.isActive ? 'activated' : 'deactivated'}`, 'success');
      await loadUsers();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update status', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">User Management</h1>
        <p className="text-sm text-neutral-500">Manage user accounts, role assignments, and active status.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-4">
        <div className="max-w-sm">
          <Input
            label="Search Users"
            placeholder="Name or email..."
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : users.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">No users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-3 px-3 font-medium">Name</th>
                  <th className="py-3 px-3 font-medium">Email</th>
                  <th className="py-3 px-3 font-medium">Role</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium">Joined</th>
                  <th className="py-3 px-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-3 font-medium text-neutral-900">
                        {u.name} {isSelf && <span className="text-xs text-neutral-400">(you)</span>}
                      </td>
                      <td className="py-3 px-3 text-neutral-600">{u.email}</td>
                      <td className="py-3 px-3">
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="px-2 py-1 text-xs border border-neutral-300 rounded-md bg-white disabled:opacity-60"
                        >
                          {Object.values(ROLES).map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${u.isActive ? 'bg-success-50 text-success-600' : 'bg-neutral-100 text-neutral-600'}`}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-neutral-500">{formatDate(u.createdAt)}</td>
                      <td className="py-3 px-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isSelf}
                          onClick={() => handleToggleStatus(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-sm text-neutral-600">
            <span>Page {meta.page} of {meta.totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
