import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatDate } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { fetchStockMovements, reverseStockMovement } from '../inventoryApi';

const MOVEMENT_LABELS = {
  opening_stock: 'Opening Stock',
  purchase_received: 'Purchase Received',
  sale_completed: 'Sale Completed',
  purchase_return: 'Purchase Return',
  sales_return: 'Sales Return',
  manual_increase: 'Manual Increase',
  manual_decrease: 'Manual Decrease',
  adjustment_reversal: 'Adjustment Reversal',
};

export default function StockMovementsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.INVENTORY_MANAGE);

  const [movements, setMovements] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [movementType, setMovementType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [reversingId, setReversingId] = useState(null);
  const [reverseReason, setReverseReason] = useState('');

  const loadMovements = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 20 };
      if (movementType) params.movementType = movementType;
      const res = await fetchStockMovements(params);
      setMovements(res.data?.movements || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load stock movements');
    } finally {
      setLoading(false);
    }
  }, [page, movementType]);

  useEffect(() => {
    loadMovements();
  }, [loadMovements]);

  const handleConfirmReverse = async (movementId) => {
    if (reverseReason.trim().length < 3) {
      setError('Please enter a reason (at least 3 characters) to reverse a movement.');
      return;
    }
    setError('');
    setFeedback('');
    try {
      await reverseStockMovement(movementId, reverseReason.trim());
      setReversingId(null);
      setReverseReason('');
      setFeedback('Movement reversed with a new adjustment reversal entry.');
      await loadMovements();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to reverse movement');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link to="/inventory" className="text-sm text-primary-600 hover:underline">← Back to Inventory</Link>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900">Stock Movement History</h1>
          <p className="text-sm text-neutral-500">Immutable audit ledger of every inventory change.</p>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-success-500 bg-success-50 px-4 py-3 text-sm text-success-600">
          {feedback}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-4">
        <div className="max-w-xs space-y-1">
          <label htmlFor="mov-type" className="block text-sm font-medium text-neutral-700">
            Filter by Movement Type
          </label>
          <select
            id="mov-type"
            value={movementType}
            onChange={(e) => {
              setPage(1);
              setMovementType(e.target.value);
            }}
            className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
          >
            <option value="">All Types</option>
            {Object.entries(MOVEMENT_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : movements.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">No stock movements recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-3 px-3 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Product</th>
                  <th className="py-3 px-3 font-medium">Type</th>
                  <th className="py-3 px-3 font-medium">Change</th>
                  <th className="py-3 px-3 font-medium">Prev → New</th>
                  <th className="py-3 px-3 font-medium">User</th>
                  <th className="py-3 px-3 font-medium">Reason</th>
                  {canManage && <th className="py-3 px-3 font-medium text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {movements.map((m) => (
                  <React.Fragment key={m.id}>
                    <tr className="hover:bg-neutral-50">
                      <td className="py-3 px-3 whitespace-nowrap text-neutral-600">{formatDate(m.timestamp)}</td>
                      <td className="py-3 px-3 font-medium text-neutral-900">
                        {m.product?.name || m.product}
                      </td>
                      <td className="py-3 px-3 text-neutral-700">
                        {MOVEMENT_LABELS[m.movementType] || m.movementType}
                      </td>
                      <td className={`py-3 px-3 font-semibold ${m.direction === 'in' ? 'text-success-600' : 'text-error-600'}`}>
                        {m.direction === 'in' ? '+' : '-'}{m.quantity}
                      </td>
                      <td className="py-3 px-3 text-neutral-600">
                        {m.previousStock} → {m.newStock}
                      </td>
                      <td className="py-3 px-3 text-neutral-600">{m.performedBy?.name || '—'}</td>
                      <td className="py-3 px-3 text-neutral-600 max-w-xs truncate">{m.reason}</td>
                      {canManage && (
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {m.isReversed ? (
                            <span className="text-xs text-neutral-400">Reversed</span>
                          ) : m.movementType === 'adjustment_reversal' ? (
                            <span className="text-xs text-neutral-400">Reversal</span>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setReversingId(m.id);
                                setReverseReason('');
                              }}
                            >
                              Reverse
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                    {reversingId === m.id && (
                      <tr className="bg-neutral-50">
                        <td colSpan={canManage ? 8 : 7} className="p-3">
                          <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                            <input
                              type="text"
                              placeholder="Reason for reversal (required)..."
                              value={reverseReason}
                              onChange={(e) => setReverseReason(e.target.value)}
                              className="flex-1 w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:ring-2 focus:ring-primary-500 outline-none"
                            />
                            <div className="flex gap-2">
                              <Button size="sm" onClick={() => handleConfirmReverse(m.id)}>Confirm</Button>
                              <Button size="sm" variant="ghost" onClick={() => setReversingId(null)}>Cancel</Button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-sm text-neutral-600">
          <span>Page {meta.page} of {meta.totalPages} ({meta.total} entries)</span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button size="sm" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
