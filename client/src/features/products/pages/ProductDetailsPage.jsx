import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatCurrency, formatDate } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { deleteProduct, fetchProduct } from '../productsApi';

const STOCK_BADGES = {
  in_stock: { label: 'In Stock', className: 'bg-success-50 text-success-600' },
  low_stock: { label: 'Low Stock', className: 'bg-warning-50 text-warning-600' },
  out_of_stock: { label: 'Out of Stock', className: 'bg-error-50 text-error-600' },
};

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.PRODUCTS_MANAGE);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchProduct(id);
        if (active) setProduct(data);
      } catch (err) {
        if (active) setError(err?.response?.data?.message || 'Failed to load product');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleDelete = async () => {
    setError('');
    setFeedback('');
    try {
      const res = await deleteProduct(id);
      if (res.data?.action === 'deactivated') {
        setProduct(res.data.product);
        setFeedback(res.message);
      } else {
        navigate('/products', { replace: true });
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete product');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
        <Link to="/products">
          <Button variant="secondary">Back to Products</Button>
        </Link>
      </div>
    );
  }

  const badge = STOCK_BADGES[product.stockStatus] || STOCK_BADGES.out_of_stock;
  const margin = product.sellingPrice - product.purchasePrice;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link to="/products" className="text-sm text-primary-600 hover:underline">
            ← Back to Products
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900">{product.name}</h1>
          <p className="text-sm font-mono text-neutral-500">SKU: {product.sku}</p>
        </div>

        {canManage && (
          <div className="flex gap-2">
            <Link to={`/products/${product.id}/edit`}>
              <Button>Edit Product</Button>
            </Link>
            <Button variant="danger" onClick={handleDelete}>
              {product.hasTransactionHistory ? 'Deactivate' : 'Delete'}
            </Button>
          </div>
        )}
      </div>

      {feedback && (
        <div className="rounded-lg border border-warning-500 bg-warning-50 px-4 py-3 text-sm text-warning-600">
          {feedback}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm flex items-center justify-center min-h-[200px]">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="max-h-56 w-auto rounded-lg object-contain"
            />
          ) : (
            <span className="text-sm text-neutral-400">No image provided</span>
          )}
        </div>

        <div className="md:col-span-2 rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-2">
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
              {badge.label}
            </span>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                product.isActive ? 'bg-success-50 text-success-600' : 'bg-neutral-100 text-neutral-600'
              }`}
            >
              {product.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-neutral-500">Category</dt>
              <dd className="font-medium text-neutral-900">{product.category?.name || '—'}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Barcode</dt>
              <dd className="font-mono text-neutral-900">{product.barcode || '—'}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Purchase Price</dt>
              <dd className="font-medium text-neutral-900">{formatCurrency(product.purchasePrice)}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Selling Price</dt>
              <dd className="font-medium text-neutral-900">{formatCurrency(product.sellingPrice)}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Gross Margin</dt>
              <dd className="font-medium text-neutral-900">{formatCurrency(margin)}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Tax Percentage</dt>
              <dd className="font-medium text-neutral-900">{product.taxPercentage ?? 0}%</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Current Stock</dt>
              <dd className="font-medium text-neutral-900">
                {product.currentStock ?? 0} {product.unit}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Minimum Stock Level</dt>
              <dd className="font-medium text-neutral-900">
                {product.minimumStockLevel ?? 0} {product.unit}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Created</dt>
              <dd className="text-neutral-900">{formatDate(product.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Updated</dt>
              <dd className="text-neutral-900">{formatDate(product.updatedAt)}</dd>
            </div>
          </dl>

          {product.description && (
            <div className="pt-4 border-t border-neutral-100">
              <h2 className="text-sm font-medium text-neutral-500 mb-1">Description</h2>
              <p className="text-sm text-neutral-700 whitespace-pre-line">{product.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
