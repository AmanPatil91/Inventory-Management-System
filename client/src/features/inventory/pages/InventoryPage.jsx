import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import ExportButtons from '../../../shared/components/ui/ExportButtons';
import { formatCurrency, formatNumber } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { fetchInventorySummary, fetchStockList } from '../inventoryApi';

const STOCK_BADGES = {
  in_stock: { label: 'In Stock', className: 'bg-success-50 text-success-600' },
  low_stock: { label: 'Low Stock', className: 'bg-warning-50 text-warning-600' },
  out_of_stock: { label: 'Out of Stock', className: 'bg-error-50 text-error-600' },
};

export default function InventoryPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.INVENTORY_MANAGE);

  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 15 };
      if (search.trim()) params.search = search.trim();
      if (stockStatus) params.stockStatus = stockStatus;

      const [sumData, listRes] = await Promise.all([
        fetchInventorySummary(),
        fetchStockList(params),
      ]);
      setSummary(sumData);
      setItems(listRes.data?.items || []);
      setMeta(listRes.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load inventory data');
    } finally {
      setLoading(false);
    }
  }, [page, search, stockStatus]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Inventory</h1>
          <p className="text-sm text-neutral-500">Live stock levels, valuation, alerts, and movement ledger.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButtons resource="inventory" compact />
          <Link to="/inventory/alerts"><Button variant="secondary" size="sm">Low Stock</Button></Link>
          <Link to="/inventory/movements"><Button variant="secondary" size="sm">Movements</Button></Link>
          {canManage && (
            <Link to="/inventory/adjust"><Button size="sm">Adjust Stock</Button></Link>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-neutral-500">Total Units</p>
            <p className="mt-1 text-2xl font-bold text-neutral-900">{formatNumber(summary.totalUnits)}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-neutral-500">Inventory Valuation</p>
            <p className="mt-1 text-2xl font-bold text-neutral-900">{formatCurrency(summary.totalValuation)}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-neutral-500">Low Stock</p>
            <p className="mt-1 text-2xl font-bold text-warning-600">{formatNumber(summary.lowStockCount)}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-neutral-500">Out of Stock</p>
            <p className="mt-1 text-2xl font-bold text-error-600">{formatNumber(summary.outOfStockCount)}</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl">
          <Input
            label="Search Stock"
            placeholder="Product name, SKU, or barcode..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
          <div className="space-y-1">
            <label htmlFor="inv-status-filter" className="block text-sm font-medium text-neutral-700">
              Stock Status
            </label>
            <select
              id="inv-status-filter"
              value={stockStatus}
              onChange={(e) => {
                setPage(1);
                setStockStatus(e.target.value);
              }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
            >
              <option value="">All Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">No inventory items found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-3 px-3 font-medium">Product</th>
                    <th className="py-3 px-3 font-medium">SKU</th>
                    <th className="py-3 px-3 font-medium">Category</th>
                    <th className="py-3 px-3 font-medium">Qty</th>
                    <th className="py-3 px-3 font-medium">Min Level</th>
                    <th className="py-3 px-3 font-medium">Stock Value</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-3 font-medium text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {items.map((item) => {
                    const badge = STOCK_BADGES[item.stockStatus] || STOCK_BADGES.out_of_stock;
                    return (
                      <tr key={item.id} className="hover:bg-neutral-50">
                        <td className="py-3 px-3 font-medium text-neutral-900">{item.name}</td>
                        <td className="py-3 px-3 font-mono text-xs text-neutral-600">{item.sku}</td>
                        <td className="py-3 px-3 text-neutral-600">{item.category?.name || '—'}</td>
                        <td className="py-3 px-3 font-semibold text-neutral-900">
                          {item.currentStock ?? 0} {item.unit}
                        </td>
                        <td className="py-3 px-3 text-neutral-600">{item.minimumStockLevel ?? 0}</td>
                        <td className="py-3 px-3 text-neutral-700">{formatCurrency(item.stockValue)}</td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Link to={`/inventory/products/${item.id}`}>
                            <Button size="sm" variant="ghost">History</Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-sm text-neutral-600">
              <span>Page {meta.page} of {meta.totalPages} ({meta.total} products)</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
