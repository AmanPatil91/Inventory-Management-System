import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import CsvImportModal from '../../../shared/components/ui/CsvImportModal';
import { formatCurrency, formatDate } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { fetchPurchases } from '../purchasesApi';

const STATUS_BADGES = {
  draft: 'bg-neutral-100 text-neutral-700',
  received: 'bg-success-50 text-success-600',
  cancelled: 'bg-error-50 text-error-600',
};

const PAYMENT_BADGES = {
  unpaid: 'bg-error-50 text-error-600',
  partial: 'bg-warning-50 text-warning-600',
  paid: 'bg-success-50 text-success-600',
};

export default function PurchasesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.PURCHASES_MANAGE);

  const [purchases, setPurchases] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10, status, paymentStatus };
      if (search.trim()) params.search = search.trim();
      const res = await fetchPurchases(params);
      setPurchases(res.data?.purchases || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load purchases');
    } finally {
      setLoading(false);
    }
  }, [page, search, status, paymentStatus]);

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Purchases</h1>
          <p className="text-sm text-neutral-500">Manage purchase orders, goods receiving, and supplier payments.</p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(true)}>Import CSV</Button>
            <Link to="/purchases/new"><Button>Create Purchase</Button></Link>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input
            label="Search PO Number"
            placeholder="e.g. PO-2026..."
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          />
          <div className="space-y-1">
            <label htmlFor="po-status" className="block text-sm font-medium text-neutral-700">Order Status</label>
            <select
              id="po-status"
              value={status}
              onChange={(e) => { setPage(1); setStatus(e.target.value); }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">All</option>
              <option value="draft">Draft</option>
              <option value="received">Received</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="po-pay" className="block text-sm font-medium text-neutral-700">Payment Status</label>
            <select
              id="po-pay"
              value={paymentStatus}
              onChange={(e) => { setPage(1); setPaymentStatus(e.target.value); }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">All</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : purchases.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">No purchase orders found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-3 px-3 font-medium">PO #</th>
                    <th className="py-3 px-3 font-medium">Supplier</th>
                    <th className="py-3 px-3 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium">Total</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-3 font-medium">Payment</th>
                    <th className="py-3 px-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {purchases.map((p) => (
                    <tr key={p.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-3 font-mono text-xs font-medium">
                        <Link to={`/purchases/${p.id}`} className="text-primary-600 hover:underline">{p.purchaseNumber}</Link>
                      </td>
                      <td className="py-3 px-3 text-neutral-700">{p.supplier?.name || '—'}</td>
                      <td className="py-3 px-3 text-neutral-600">{formatDate(p.purchaseDate)}</td>
                      <td className="py-3 px-3 font-medium text-neutral-900">{formatCurrency(p.grandTotal)}</td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_BADGES[p.status] || ''}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${PAYMENT_BADGES[p.paymentStatus] || ''}`}>
                          {p.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <Link to={`/purchases/${p.id}`}><Button size="sm" variant="ghost">View</Button></Link>
                        {canManage && p.status === 'draft' && (
                          <Link to={`/purchases/${p.id}/edit`}><Button size="sm" variant="ghost">Edit</Button></Link>
                        )}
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

      {canManage && (
        <CsvImportModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          module="purchases"
          label="Purchases"
          onImported={load}
        />
      )}
    </div>
  );
}
