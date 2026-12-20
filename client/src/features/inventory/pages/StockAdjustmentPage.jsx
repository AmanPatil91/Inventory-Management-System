import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { fetchProducts } from '../../products/productsApi';
import { adjustStock, recordOpeningStock } from '../inventoryApi';

export default function StockAdjustmentPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [mode, setMode] = useState('manual_increase'); // opening_stock | manual_increase | manual_decrease
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchProducts({ limit: 100 })
      .then((res) => setProducts(res.data?.products || []))
      .catch(() => setError('Failed to load products'))
      .finally(() => setLoading(false));
  }, []);

  const selectedProduct = products.find((p) => p.id === productId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    const qty = Number(quantity);
    if (!productId) {
      setError('Please select a product');
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setError('Quantity must be a positive whole number');
      return;
    }
    if (reason.trim().length < 3) {
      setError('Please provide a reason (at least 3 characters)');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'opening_stock') {
        await recordOpeningStock({ productId, quantity: qty, reason: reason.trim() });
      } else {
        await adjustStock({ productId, quantity: qty, type: mode, reason: reason.trim() });
      }
      setFeedback('Stock adjustment recorded successfully.');
      setQuantity('');
      setReason('');
      setTimeout(() => navigate(`/inventory/products/${productId}`), 600);
    } catch (err) {
      setError(err?.response?.data?.message || 'Stock adjustment failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12"><LoadingSpinner /></div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <Link to="/inventory" className="text-sm text-primary-600 hover:underline">← Back to Inventory</Link>
        <h1 className="mt-1 text-2xl font-bold text-neutral-900">Stock Adjustment</h1>
        <p className="text-sm text-neutral-500">
          Every adjustment creates an immutable stock movement record with your user account and reason.
        </p>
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

      <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
        <div className="space-y-1">
          <label htmlFor="adj-mode" className="block text-sm font-medium text-neutral-700">
            Operation Type
          </label>
          <select
            id="adj-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
          >
            <option value="opening_stock">Opening Stock</option>
            <option value="manual_increase">Manual Stock Increase</option>
            <option value="manual_decrease">Manual Stock Decrease</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="adj-product" className="block text-sm font-medium text-neutral-700">
            Product *
          </label>
          <select
            id="adj-product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
          >
            <option value="">Select a product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku}) — Current: {p.currentStock ?? 0} {p.unit}
              </option>
            ))}
          </select>
          {selectedProduct && (
            <p className="text-xs text-neutral-500">
              Current stock: <strong>{selectedProduct.currentStock ?? 0} {selectedProduct.unit}</strong>
            </p>
          )}
        </div>

        <Input
          label="Quantity *"
          type="number"
          min="1"
          step="1"
          placeholder="Enter positive whole number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />

        <div className="space-y-1">
          <label htmlFor="adj-reason" className="block text-sm font-medium text-neutral-700">
            Reason *
          </label>
          <textarea
            id="adj-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe why stock is being adjusted (required for audit trail)..."
            className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-primary-500 outline-none"
          />
        </div>

        <div className="flex gap-3 pt-2 border-t border-neutral-100">
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Recording...' : 'Record Adjustment'}
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/inventory')}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
