import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { fetchLowStockAlerts } from '../inventoryApi';

export default function LowStockPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchLowStockAlerts({ limit: 100 })
      .then((res) => setItems(res.data?.items || []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load low stock alerts'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/inventory" className="text-sm text-primary-600 hover:underline">← Back to Inventory</Link>
        <h1 className="mt-1 text-2xl font-bold text-neutral-900">Low & Out-of-Stock Alerts</h1>
        <p className="text-sm text-neutral-500">Products at or below their minimum stock level.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
        {loading ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">
            All active products are above their minimum stock threshold.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-3 px-3 font-medium">Product</th>
                  <th className="py-3 px-3 font-medium">SKU</th>
                  <th className="py-3 px-3 font-medium">Current Qty</th>
                  <th className="py-3 px-3 font-medium">Min Level</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-neutral-50">
                    <td className="py-3 px-3 font-medium text-neutral-900">{item.name}</td>
                    <td className="py-3 px-3 font-mono text-xs text-neutral-600">{item.sku}</td>
                    <td className="py-3 px-3 font-semibold text-neutral-900">
                      {item.currentStock ?? 0} {item.unit}
                    </td>
                    <td className="py-3 px-3 text-neutral-600">{item.minimumStockLevel ?? 0}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          item.stockStatus === 'out_of_stock'
                            ? 'bg-error-50 text-error-600'
                            : 'bg-warning-50 text-warning-600'
                        }`}
                      >
                        {item.stockStatus === 'out_of_stock' ? 'Out of Stock' : 'Low Stock'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link to={`/inventory/products/${item.id}`}>
                        <Button size="sm" variant="ghost">View Stock</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
