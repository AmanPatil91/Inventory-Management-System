import React, { useCallback, useEffect, useState } from 'react';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import ExportButtons from '../../../shared/components/ui/ExportButtons';
import { formatDate } from '../../../shared/utils';
import { fetchAuditLogs } from '../auditLogsApi';

const MODULES = [
  'auth', 'users', 'categories', 'products', 'inventory', 'suppliers', 'customers', 'purchases', 'sales',
];

const ACTIONS = [
  'LOGIN', 'LOGOUT', 'REGISTER', 'CREATE', 'UPDATE', 'ACTIVATE', 'DEACTIVATE', 'DELETE',
  'OPENING_STOCK', 'ADJUST', 'REVERSE', 'RECEIVE', 'COMPLETE', 'CANCEL',
  'PAYMENT_RECORDED', 'ROLE_CHANGED', 'STATUS_CHANGED',
];

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 25 };
      if (moduleFilter) params.module = moduleFilter;
      if (actionFilter) params.action = actionFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (search.trim()) params.search = search.trim();

      const res = await fetchAuditLogs(params);
      setLogs(res.data?.logs || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [page, moduleFilter, actionFilter, startDate, endDate, search]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 200);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Audit Logs</h1>
          <p className="text-sm text-neutral-500">Immutable system-wide activity ledger (Admin only).</p>
        </div>
        <ExportButtons resource="audit-logs" compact />
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            label="Search"
            placeholder="User, entity, description..."
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          />
          <div className="space-y-1">
            <label htmlFor="audit-module" className="block text-sm font-medium text-neutral-700">Module</label>
            <select
              id="audit-module"
              value={moduleFilter}
              onChange={(e) => { setPage(1); setModuleFilter(e.target.value); }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white text-sm"
            >
              <option value="">All Modules</option>
              {MODULES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="audit-action" className="block text-sm font-medium text-neutral-700">Action</label>
            <select
              id="audit-action"
              value={actionFilter}
              onChange={(e) => { setPage(1); setActionFilter(e.target.value); }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white text-sm"
            >
              <option value="">All Actions</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <Input label="Start Date" type="date" value={startDate} onChange={(e) => { setPage(1); setStartDate(e.target.value); }} />
          <Input label="End Date" type="date" value={endDate} onChange={(e) => { setPage(1); setEndDate(e.target.value); }} />
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : logs.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">No audit records match your filters.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-3 px-3 font-medium">Timestamp</th>
                    <th className="py-3 px-3 font-medium">User</th>
                    <th className="py-3 px-3 font-medium">Module</th>
                    <th className="py-3 px-3 font-medium">Action</th>
                    <th className="py-3 px-3 font-medium">Description</th>
                    <th className="py-3 px-3 font-medium text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-3 whitespace-nowrap text-neutral-600">{formatDate(log.timestamp)}</td>
                      <td className="py-3 px-3 text-neutral-900 font-medium">{log.userName || 'System'}</td>
                      <td className="py-3 px-3 capitalize text-neutral-700">{log.module}</td>
                      <td className="py-3 px-3">
                        <span className="inline-flex rounded bg-primary-50 px-2 py-0.5 text-xs font-mono font-medium text-primary-700">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-neutral-600 max-w-sm truncate">{log.description}</td>
                      <td className="py-3 px-3 text-right">
                        <Button size="sm" variant="ghost" onClick={() => setSelectedLog(log)}>View</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-sm text-neutral-600">
              <span>Page {meta.page} of {meta.totalPages} ({meta.total} total)</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="sm" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Activity Details Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-modal-title"
            className="w-full max-w-2xl rounded-xl border border-neutral-200 bg-white p-6 shadow-xl space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-3">
              <div>
                <h2 id="audit-modal-title" className="text-lg font-semibold text-neutral-900">
                  Audit Event Details
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">{selectedLog.timestamp}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setSelectedLog(null)}>Close</Button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><dt className="text-neutral-500">User</dt><dd className="font-medium text-neutral-900">{selectedLog.userName} {selectedLog.userEmail && `(${selectedLog.userEmail})`}</dd></div>
              <div><dt className="text-neutral-500">IP Address</dt><dd className="font-mono text-xs text-neutral-800">{selectedLog.ipAddress || '—'}</dd></div>
              <div><dt className="text-neutral-500">Module / Action</dt><dd className="font-medium">{selectedLog.module} · {selectedLog.action}</dd></div>
              <div><dt className="text-neutral-500">Entity</dt><dd className="text-neutral-800">{selectedLog.entityName || selectedLog.entityId || '—'}</dd></div>
              <div className="sm:col-span-2"><dt className="text-neutral-500">Description</dt><dd className="text-neutral-800">{selectedLog.description}</dd></div>
            </dl>

            {(selectedLog.previousValues || selectedLog.newValues) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-neutral-100">
                <div>
                  <h3 className="text-xs font-semibold uppercase text-neutral-500 mb-1">Previous Values</h3>
                  <pre className="rounded-lg bg-neutral-50 border border-neutral-200 p-3 text-xs overflow-x-auto">
                    {selectedLog.previousValues ? JSON.stringify(selectedLog.previousValues, null, 2) : '—'}
                  </pre>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase text-neutral-500 mb-1">New Values</h3>
                  <pre className="rounded-lg bg-neutral-50 border border-neutral-200 p-3 text-xs overflow-x-auto">
                    {selectedLog.newValues ? JSON.stringify(selectedLog.newValues, null, 2) : '—'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
