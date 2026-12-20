import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatCurrency, formatDate } from '../../../shared/utils';
import { fetchProductStock } from '../inventoryApi';

export default function ProductStockDetailsPage() {
  const { productId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProductStock(productId)
      .then(setData)
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load product stock'))
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error || 'Product stock not found'}
        </div>
        <Link to="/inventory" className="text-sm text-primary-600 hover:underline">← Back to Inventory</Link>
      </div>
    );
  }

  const { product, movements } = data;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <Link to="/inventory" className="text-sm text-primary-600 hover:underline">← Back to Inventory</Link>
        <h1 className="mt-1 text-2xl font-bold text-neutral-900">{product.name}</h1>
        <p className="text-sm font-mono text-neutral-500">SKU: {product.sku}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-neutral-500">Current Stock</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">
            {product.currentStock} {product.unit}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-neutral-500">Minimum Stock Level</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">
            {product.minimumStockLevel} {product.unit}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-neutral-500">Stock Valuation</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">{formatCurrency(product.stockValue)}</p>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-neutral-900">Recent Stock Movements</h2>
        {movements.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">No movements recorded for this product yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-2 px-3 font-medium">Date</th>
                  <th className="py-2 px-3 font-medium">Type</th>
                  <th className="py-2 px-3 font-medium">Change</th>
                  <th className="py-2 px-3 font-medium">Prev → New</th>
                  <th className="py-2 px-3 font-medium">User</th>
                  <th className="py-2 px-3 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 px-3 text-neutral-600">{formatDate(m.timestamp)}</td>
                    <td className="py-2 px-3 text-neutral-700">{m.movementType}</td>
                    <td className={`py-2 px-3 font-semibold ${m.direction === 'in' ? 'text-success-600' : 'text-error-600'}`}>
                      {m.direction === 'in' ? '+' : '-'}{m.quantity}
                    </td>
                    <td className="py-2 px-3 text-neutral-600">{m.previousStock} → {m.newStock}</td>
                    <td className="py-2 px-3 text-neutral-600">{m.performedBy?.name || '—'}</td>
                    <td className="py-2 px-3 text-neutral-600">{m.reason}</td>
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
